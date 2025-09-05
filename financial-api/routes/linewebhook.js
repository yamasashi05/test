// routes/linewebhook.js
'use strict';

const express = require('express');
const router = express.Router();
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// NOTE: db ของคุณ export เป็น mysql2.createPool (callback)
// ใช้ Promise API ได้ด้วย .promise()
const db = require('../db').promise();

const CHANNEL_ACCESS_TOKEN = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
const CHANNEL_SECRET       = (process.env.LINE_CHANNEL_SECRET || '').trim();

// ---------- Uploads ----------
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'line');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}
const publicPath = (name) => `/uploads/line/${encodeURIComponent(name)}`;

// ---------- MIME helpers ----------
const EXT_MAP = new Map(Object.entries({
  'image/jpeg': 'jpg',
  'image/jpg' : 'jpg',
  'image/png' : 'png',
  'image/gif' : 'gif',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'video/mp4' : 'mp4',
  'video/quicktime': 'mov',
  'audio/m4a' : 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac' : 'm4a',
  'audio/mpeg': 'mp3',
  'audio/mp3' : 'mp3',
  'audio/wav' : 'wav',
  'application/pdf': 'pdf',
  'application/zip': 'zip',
  'text/csv': 'csv',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/octet-stream': 'bin'
}));

function guessExt(mime, fallbackName = '') {
  const m = (mime || '').toLowerCase();
  if (EXT_MAP.has(m)) return EXT_MAP.get(m);
  // เดาจากชื่อไฟล์ ถ้า LINE ส่ง fileName มา
  const dot = fallbackName.lastIndexOf('.');
  if (dot > -1 && dot < fallbackName.length - 1) {
    return fallbackName.slice(dot + 1).toLowerCase();
  }
  // บาง provider ใส่ ;charset=utf-8
  const semi = m.split(';')[0];
  if (EXT_MAP.has(semi)) return EXT_MAP.get(semi);
  return 'bin';
}

function kindFromMime(mime = '') {
  const m = (mime || '').toLowerCase();
  if (m.startsWith('image/')) return 'image';
  if (m.startsWith('audio/')) return 'audio';
  if (m.startsWith('video/')) return 'video';
  return 'file';
}

// ---------- Signature verify ----------
function verifySignature(req) {
  try {
    if (!CHANNEL_SECRET) return true; // dev fallback
    const sigHeader = String(req.headers['x-line-signature'] || '');
    const raw = Buffer.isBuffer(req.rawBody)
      ? req.rawBody
      : Buffer.from(req.rawBody || JSON.stringify(req.body || {}), 'utf8');

    const expected = crypto.createHmac('sha256', CHANNEL_SECRET).update(raw).digest('base64');

    const a = Buffer.from(sigHeader, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// ---------- LINE APIs ----------
async function getUserProfile(userId) {
  try {
    const res = await axios.get(`https://api.line.me/v2/bot/profile/${userId}`, {
      headers: { Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}` },
    });
    return { displayName: res.data.displayName, pictureUrl: res.data.pictureUrl };
  } catch { return null; }
}

async function getGroupSummary(groupId) {
  try {
    const res = await axios.get(`https://api.line.me/v2/bot/group/${groupId}/summary`, {
      headers: { Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}` },
    });
    return { groupName: res.data.groupName, pictureUrl: res.data.pictureUrl };
  } catch { return null; }
}

async function downloadLineContent(messageId) {
  const url = `https://api-data.line.me/v2/bot/message/${messageId}/content`;
  const res = await axios.get(url, {
    headers: { Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}` },
    responseType: 'arraybuffer',
    // บางโหนดหลัง proxy ต้องตั้ง timeout เผื่อ
    timeout: 30000,
  });
  const mime = res.headers['content-type'] || 'application/octet-stream';
  return { buffer: Buffer.from(res.data), mime };
}

async function saveBuffer(buf, mime, originalName = '') {
  const ext = guessExt(mime, originalName);
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const full = path.join(UPLOAD_DIR, name);
  await fs.promises.writeFile(full, buf);
  return { filePath: publicPath(name), absolute: full, kind: kindFromMime(mime), mime };
}

// ---------- DB helpers ----------
function inferPeerType(sourceType) {
  if (sourceType === 'user') return 'user';
  if (sourceType === 'group') return 'group';
  if (sourceType === 'room') return 'room';
  return 'unknown';
}

async function upsertLineGroupPeer(id, label = null, type = 'unknown', pictureUrl = null) {
  await db.query(
    `INSERT INTO line_group_peers (id, label, type, picture_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, NOW(), NOW())
     ON DUPLICATE KEY UPDATE
       label = COALESCE(NULLIF(VALUES(label),''), label),
       type  = COALESCE(VALUES(type), type),
       picture_url = COALESCE(NULLIF(VALUES(picture_url),''), picture_url),
       updated_at = NOW()`,
    [id, label, type, pictureUrl]
  );
}

async function insertGroupMessage({
  peerId, dir, text, status, atMs, messageType = 'text', filePath = null,
}) {
  await db.query(
    `INSERT INTO line_group_messages
       (peer_id, dir, text, status, created_at_ms, created_at, read_at, message_type, file_path)
     VALUES
       (?, ?, ?, ?, ?, FROM_UNIXTIME(?/1000), NULL, ?, ?)`,
    [peerId, dir, text, status, atMs, atMs, messageType, filePath]
  );
}

// (ถ้าระบบเดิมยังใช้อยู่) เก็บซ้ำใน line_messages ไว้ด้วย
async function insertLegacyMessage({
  userId, messageType, text, filePath, timestamp, direction, replyToken,
}) {
  await db.query(
    `INSERT INTO line_messages
       (user_id, message_type, text, file_path, timestamp, direction, reply_token)
     VALUES (?, ?, ?, ?, FROM_UNIXTIME(?/1000), ?, ?)`,
    [userId, messageType, text, filePath, timestamp, direction, replyToken]
  );
}

// ---------- Webhook ----------
router.post('/', async (req, res) => {
  // ตรวจลายเซ็นก่อน
  if (!verifySignature(req)) {
    return res.status(401).send('invalid signature');
  }

  const events = Array.isArray(req.body?.events) ? req.body.events : [];
  if (!events.length) return res.sendStatus(200);

  for (const ev of events) {
    try {
      if (ev.type !== 'message') continue;

      const { source = {}, message = {}, replyToken, timestamp } = ev;
      const srcType = source.type;                   // 'user' | 'group' | 'room'
      const userId  = source.userId || null;
      const groupId = source.groupId || null;

      // ระบุ peerId สำหรับระบบใหม่
      let peerId = null;
      let peerType = inferPeerType(srcType);
      if (srcType === 'user' && userId) peerId = userId;
      else if (srcType === 'group' && groupId) peerId = groupId;
      else if (srcType === 'room' && source.roomId) peerId = source.roomId; // รองรับ room ด้วย
      const atMs = Number(timestamp) || Date.now();

      // ดึงชื่อ/รูปไว้ upsert peer
      let peerLabel = null, peerPic = null, profile = null;
      if (peerType === 'user' && userId) {
        profile = await getUserProfile(userId);
        peerLabel = profile?.displayName || null;
        peerPic   = profile?.pictureUrl  || null;

        // legacy: line_users
        await db.query(
          `INSERT INTO line_users (user_id, display_name, picture_url, last_message_at, created_at)
           VALUES (?, ?, ?, NOW(), NOW())
           ON DUPLICATE KEY UPDATE
             display_name = VALUES(display_name),
             picture_url  = VALUES(picture_url),
             last_message_at = NOW()`,
          [userId, peerLabel, peerPic]
        );
      } else if (peerType === 'group' && groupId) {
        const g = await getGroupSummary(groupId);
        peerLabel = g?.groupName || null;
        peerPic   = g?.pictureUrl || null;
      }

      if (peerId) await upsertLineGroupPeer(peerId, peerLabel, peerType, peerPic);

      // จัดการ message type
      const mType = message.type; // text | image | video | audio | file | sticker | location ...
      let text = '';
      let savedPath = null;
      let savedKind = 'text';

      if (mType === 'text') {
        text = message.text || '';
        savedKind = 'text';
      } else if (['image', 'video', 'audio', 'file'].includes(mType)) {
        // ดาวน์โหลดจาก LINE
        const { buffer, mime } = await downloadLineContent(String(message.id));
        const originalName = mType === 'file' ? (message.fileName || '') : '';
        const { filePath } = await saveBuffer(buffer, mime, originalName);
        savedPath = filePath;
        savedKind = kindFromMime(mime);

        // เก็บชื่อไฟล์ไว้ที่ text เฉพาะกรณี "file" (ค้นหาง่าย)
        text = (mType === 'file' && originalName) ? originalName : '';
      } else {
        // ประเภทอื่น ๆ
        text = `[${mType}]`;
        savedKind = 'text';
      }

      // บันทึกลง schema ใหม่ (group inbox)
      if (peerId) {
        await insertGroupMessage({
          peerId, dir: 'in', text, status: 'received',
          atMs, messageType: savedKind, filePath: savedPath
        });
      }

      // legacy เก็บซ้ำ (ถ้าตารางนี้ยังใช้งาน)
      if (userId) {
        await insertLegacyMessage({
          userId,
          messageType: mType,
          text,
          filePath: savedPath,
          timestamp: atMs,
          direction: 'in',
          replyToken: replyToken || null,
        });
      }

      // realtime emit ไป FE
      const io = req.app.get('io');
      if (io && peerId) {
        io.emit('new_message', {
          id: `in-${atMs}-${Math.random().toString(36).slice(2,8)}`,
          user_id: peerId,       // ใช้เป็นตัวเดียวกับ peerId
          text,
          file_path: savedPath,  // /uploads/line/xxxx.ext
          message_type: savedKind, // image|audio|video|file|text
          direction: 'in',
          timestamp: new Date(atMs).toISOString(),
        });
      }

      // (ถ้าจะ reply อัตโนมัติ ให้ใช้ reply API ที่นี่)
    } catch (err) {
      console.error('❌ webhook handler error:', err?.message || err);
      // อย่าตอบ 500 ทั้ง batch; เก็บ log แล้วไปอันถัดไป
    }
  }

  // ต้องตอบ 200 เสมอเมื่อประมวลผลสำเร็จ
  res.sendStatus(200);
});

module.exports = router;
