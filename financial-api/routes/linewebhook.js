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
const REMINDER_HMAC_SECRET = (process.env.REMINDER_HMAC_SECRET || '').trim(); // ← ใช้ตรวจปุ่ม postback แบบปลอดภัย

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
  const dot = fallbackName.lastIndexOf('.');
  if (dot > -1 && dot < fallbackName.length - 1) {
    return fallbackName.slice(dot + 1).toLowerCase();
  }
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
    timeout: 30000,
  });
  const mime = res.headers['content-type'] || 'application/octet-stream';
  return { buffer: Buffer.from(res.data), mime };
}

async function replyMessage(replyToken, messages) {
  try {
    await axios.post('https://api.line.me/v2/bot/message/reply', {
      replyToken,
      messages,
    }, {
      headers: {
        Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      }
    });
    return true;
  } catch (e) {
    console.error('[LINE][reply] error:', e?.response?.status, e?.response?.data || e?.message);
    return false;
  }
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

// ---------- Reminder helpers ----------
function parseKV(str='') {
  // รองรับ a=done&id=123&days=1&h=...&exp=... แบบ querystring
  const out = {};
  String(str || '').split('&').forEach(p => {
    const [k, v] = p.split('=');
    if (!k) return;
    out[decodeURIComponent(k)] = v != null ? decodeURIComponent(v) : '';
  });
  return out;
}

function safeJsonParse(s, fb=null) { try { return JSON.parse(s); } catch { return fb; } }

function jsonIncludesPeer(jsonStr, peerId) {
  const arr = safeJsonParse(jsonStr, []);
  return Array.isArray(arr) && peerId ? arr.includes(peerId) : false;
}

function timingSafeEq(a, b) {
  const A = Buffer.from(String(a || ''), 'utf8');
  const B = Buffer.from(String(b || ''), 'utf8');
  if (A.length !== B.length) return false;
  return crypto.timingSafeEqual(A, B);
}

/**
 * ตรวจ HMAC ของ postback (ถ้ามี)
 * canonical = "a=<a>&id=<id>&peer=<peerId>&days=<days|0>&exp=<exp>"
 * h = hex(HMAC-SHA256(canonical, REMINDER_HMAC_SECRET))
 */
function verifyPostbackSignature(obj, peerId) {
  if (!REMINDER_HMAC_SECRET) return true; // dev mode: ยอมให้ผ่าน
  const a   = String(obj.a || '');
  const id  = String(obj.id || '');
  const exp = Number(obj.exp || 0);
  const days= Number(obj.days || 0);
  const h   = String(obj.h || '');

  if (!a || !id || !h || !exp) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (exp < nowSec - 60) return false; // กัน replay: หมดอายุแล้ว (เผื่อ clock skew 60s)

  const canonical = `a=${a}&id=${id}&peer=${peerId || ''}&days=${Number.isFinite(days)?days:0}&exp=${exp}`;
  const mac = crypto.createHmac('sha256', REMINDER_HMAC_SECRET).update(canonical).digest('hex');
  return timingSafeEq(mac, h);
}

// ---------- Webhook ----------
router.post('/', async (req, res) => {
  if (!verifySignature(req)) {
    return res.status(401).send('invalid signature');
  }

  const events = Array.isArray(req.body?.events) ? req.body.events : [];
  if (!events.length) return res.sendStatus(200);

  for (const ev of events) { 
    try {
      const { source = {}, replyToken, timestamp } = ev;
      const srcType = source.type;                   // 'user' | 'group' | 'room'
      const userId  = source.userId || null;
      const groupId = source.groupId || null;
      const roomId  = source.roomId  || null;

      let peerId = null;
      let peerType = inferPeerType(srcType);
      if (srcType === 'user' && userId) peerId = userId;
      else if (srcType === 'group' && groupId) peerId = groupId;
      else if (srcType === 'room' && roomId) peerId = roomId;
      const atMs = Number(timestamp) || Date.now();

      // upsert peer name/picture (best-effort)
      try {
        let peerLabel = null, peerPic = null;
        if (peerType === 'user' && userId) {
          const p = await getUserProfile(userId);
          peerLabel = p?.displayName || null;
          peerPic   = p?.pictureUrl  || null;
          await db.query(
            `INSERT INTO line_users (user_id, display_name, picture_url, last_message_at, created_at)
             VALUES (?, ?, ?, NOW(), NOW())
             ON DUPLICATE KEY UPDATE display_name=VALUES(display_name), picture_url=VALUES(picture_url), last_message_at=NOW()`,
            [userId, peerLabel, peerPic]
          );
        } else if (peerType === 'group' && groupId) {
          const g = await getGroupSummary(groupId);
          peerLabel = g?.groupName || null;
          peerPic   = g?.pictureUrl || null;
        }
        if (peerId) await upsertLineGroupPeer(peerId, peerLabel, peerType, peerPic);
      } catch {}

      // ====== MESSAGE EVENT (ของเดิม) ======
      if (ev.type === 'message') {
        const { message = {} } = ev;
        const mType = message.type; // text | image | video | audio | file | sticker | location ...
        let text = '';
        let savedPath = null;
        let savedKind = 'text';

        if (mType === 'text') {
          text = message.text || '';
          savedKind = 'text';
        } else if (['image', 'video', 'audio', 'file'].includes(mType)) {
          const { buffer, mime } = await downloadLineContent(String(message.id));
          const originalName = mType === 'file' ? (message.fileName || '') : '';
          const { filePath } = await saveBuffer(buffer, mime, originalName);
          savedPath = filePath;
          savedKind = kindFromMime(mime);
          text = (mType === 'file' && originalName) ? originalName : '';
        } else {
          text = `[${mType}]`;
          savedKind = 'text';
        }

        if (peerId) {
          await insertGroupMessage({
            peerId, dir: 'in', text, status: 'received',
            atMs, messageType: savedKind, filePath: savedPath
          });
        }
        if (userId) {
          await insertLegacyMessage({
            userId, messageType: mType, text, filePath: savedPath,
            timestamp: atMs, direction: 'in', replyToken: replyToken || null,
          });
        }

        // realtime emit
        const io = req.app.get('io');
        if (io && peerId) {
          io.emit('new_message', {
            id: `in-${atMs}-${Math.random().toString(36).slice(2,8)}`,
            user_id: peerId,
            text,
            file_path: savedPath,
            message_type: savedKind,
            direction: 'in',
            timestamp: new Date(atMs).toISOString(),
          });
        }
        continue;
      }

      // ====== POSTBACK EVENT (สำหรับ Reminder buttons) ======
      if (ev.type === 'postback') {
        const dataStr = String(ev.postback?.data || '');
        const kv = parseKV(dataStr);     // a=done&id=123&days=1&h=...&exp=...
        const action = String(kv.a || '');
        const taskId = parseInt(kv.id, 10);
        const days   = Number(kv.days || 1);

        if (!action || !Number.isFinite(taskId) || !peerId) {
          // ignore silently
          continue;
        }

        // ตรวจ HMAC ถ้าตั้ง REMINDER_HMAC_SECRET ไว้
        const hmacOk = verifyPostbackSignature(kv, peerId);
        if (!hmacOk) {
          // ไม่ตอบ error to user (security) — แค่ log
          console.warn('[Reminder][postback] HMAC invalid or expired', { taskId, peerId, action });
          // ตอบกลับสั้น ๆ เพื่อให้ UX ไม่ค้าง (ไม่บอกเหตุผลเชิงเทคนิค)
          if (replyToken) await replyMessage(replyToken, [{ type: 'text', text: 'ไม่สามารถดำเนินการได้ (ลิงก์หมดอายุ)' }]);
          continue;
        }

        // ดึง task
        const [[task]] = await db.query(`SELECT * FROM line_tasks WHERE id = ? LIMIT 1`, [taskId]);
        if (!task) {
          if (replyToken) await replyMessage(replyToken, [{ type: 'text', text: 'ไม่พบงานนี้แล้ว' }]);
          continue;
        }
        // ตรวจสิทธิ์ peer: ต้องอยู่ใน target_peer_ids
        const allowed = jsonIncludesPeer(task.target_peer_ids, peerId);
        if (!allowed) {
          if (replyToken) await replyMessage(replyToken, [{ type: 'text', text: 'คุณไม่ได้อยู่ในรายชื่อผู้รับแจ้งเตือนของงานนี้' }]);
          continue;
        }

        // ดำเนินการ
        let textConfirm = '';
        if (action === 'done') {
          if (task.status === 'done') {
            textConfirm = 'งานนี้ถูกปิดไปก่อนแล้ว ✅';
          } else {
            await db.query(
              `UPDATE line_tasks SET status='done', done_at=NOW(), updated_at=NOW() WHERE id=? LIMIT 1`,
              [taskId]
            );
            await db.query(
              `INSERT INTO line_task_events (task_id, event_type, actor, meta, created_at)
               VALUES (?, 'complete', ?, ?, NOW())`,
              [taskId, peerId, JSON.stringify({ via: 'postback' })]
            );
            textConfirm = 'บันทึกแล้ว: งานเสร็จสิ้น ✅';
          }
        } else if (action === 'snooze') {
          const n = (Number.isFinite(days) && days >= 1 && days <= 365) ? days : 1;
          await db.query(
            `UPDATE line_tasks SET snooze_until = DATE_ADD(NOW(), INTERVAL ? DAY), updated_at=NOW() WHERE id=? LIMIT 1`,
            [n, taskId]
          );
          await db.query(
            `INSERT INTO line_task_events (task_id, event_type, actor, meta, created_at)
             VALUES (?, 'snooze', ?, ?, NOW())`,
            [taskId, peerId, JSON.stringify({ days: n, via: 'postback' })]
          );
          textConfirm = `เลื่อนแจ้งเตือนแล้ว ⏰ +${n} วัน`;
        } else {
          // ไม่รู้จัก action
          if (replyToken) await replyMessage(replyToken, [{ type: 'text', text: 'คำสั่งไม่ถูกต้อง' }]);
          continue;
        }

        // ตอบกลับผู้ใช้
        if (replyToken) {
          await replyMessage(replyToken, [{ type: 'text', text: textConfirm }]);
        }

        // บันทึกในกล่อง out (optional แต่ช่วยให้ FE เห็นทันที)
        if (peerId && textConfirm) {
          await insertGroupMessage({
            peerId, dir: 'out', text: textConfirm, status: 'sent',
            atMs: Date.now(), messageType: 'text', filePath: null
          });
          const io = req.app.get('io');
          if (io) {
            io.emit('new_message', {
              id: `out-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
              user_id: peerId,
              text: textConfirm,
              file_path: null,
              message_type: 'text',
              direction: 'out',
              timestamp: new Date().toISOString(),
            });
          }
        }
        continue;
      }

      // (อื่น ๆ: follow, unfollow, join, leave ... ข้าม)
    } catch (err) {
      console.error('❌ webhook handler error:', err?.message || err);
      // อย่าตอบ 500 ทั้ง batch; เก็บ log แล้วไปอันถัดไป
    }
  }

  // ต้องตอบ 200 เสมอเมื่อประมวลผลสำเร็จ
  res.sendStatus(200);
});

module.exports = router;
