// routes/linewebhook.js
'use strict';

const express = require('express');
const router = express.Router();
const axios = require('axios');
const fs = require('fs');
const path = require('path');

// NOTE: db ของคุณ export เป็น mysql2.createPool (callback)
// ที่นี่เราเรียก .promise() เพื่อใช้ Promise API ได้โดยไม่ต้องแก้ไฟล์ db เดิม
const db = require('../db').promise();

const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;

// ---------- Ensure uploads dir ----------
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// ---------- Helpers ----------
function getExtensionFromMime(mimeType) {
  const map = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'application/pdf': 'pdf',
    'application/zip': 'zip',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.ms-excel': 'xls',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'audio/m4a': 'm4a',
    'audio/mp4': 'mp4',
    'application/octet-stream': 'bin'
  };
  return map[mimeType] || 'bin';
}

const inferGroupType = (srcType) => {
  if (srcType === 'user') return 'user';
  if (srcType === 'group') return 'group';
  // room หรืออื่น ๆ ใส่ unknown ไปก่อน (schema ใหม่รองรับ 'unknown')
  return 'unknown';
};

// ---------- LINE Profile ----------
async function getUserProfile(userId) {
  try {
    const res = await axios.get(`https://api.line.me/v2/bot/profile/${userId}`, {
      headers: { Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}` },
    });
    return { displayName: res.data.displayName, pictureUrl: res.data.pictureUrl };
  } catch {
    return null;
  }
}

async function getGroupSummary(groupId) {
  try {
    const res = await axios.get(`https://api.line.me/v2/bot/group/${groupId}/summary`, {
      headers: { Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}` },
    });
    // { groupId, groupName, pictureUrl }
    return { groupName: res.data.groupName, pictureUrl: res.data.pictureUrl };
  } catch {
    return null;
  }
}

// ---------- Download file from LINE ----------
async function downloadLineFile(messageId) {
  const url = `https://api-data.line.me/v2/bot/message/${messageId}/content`;
  const response = await axios.get(url, {
    headers: { Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}` },
    responseType: 'stream',
  });

  const contentType = response.headers['content-type'];
  const ext = getExtensionFromMime(contentType);
  const fileName = `${messageId}.${ext}`;
  const filePath = path.join(UPLOAD_DIR, fileName);

  const writer = fs.createWriteStream(filePath);
  response.data.pipe(writer);

  return new Promise((resolve, reject) => {
    writer.on('finish', () => resolve(`/uploads/${fileName}`));
    writer.on('error', reject);
  });
}

// ---------- Upserts (NEW TABLES) ----------
async function upsertLineGroupPeer(id, label = null, type = 'unknown', pictureUrl = null) {
  // ใช้ ON DUPLICATE KEY UPDATE เพื่อลดรอบ query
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

async function insertLineGroupInMessage(peerId, text, createdAtMs, status = 'recv') {
  await db.query(
    `INSERT INTO line_group_messages
       (peer_id, dir, text, status, created_at_ms, created_at, read_at)
     VALUES
       (?, 'in', ?, ?, ?, FROM_UNIXTIME(?/1000), NULL)`,
    [peerId, text, status, createdAtMs, createdAtMs]
  );
}

// ---------- Webhook ----------
router.post('/', async (req, res) => {
  const events = req.body?.events;
  if (!Array.isArray(events)) return res.sendStatus(400);

  for (const event of events) {
    const { type, message, source, replyToken, timestamp } = event;
    // source: { type: 'user'|'group'|'room', userId?, groupId?, roomId? }
    const srcType = source?.type;
    const userId = source?.userId || null;
    const groupId = source?.groupId || null;
    // NOTE: roomId ไม่รวมในระบบใหม่ (schema) — จะเก็บเป็น unknown/ข้าม

    if (type !== 'message') continue;

    const messageType = message?.type; // 'text'|'image'|'file'|'audio'|...
    const messageText = messageType === 'text' ? message.text : null;
    const messageId = message?.id;

    try {
      // ----- เดิม: เก็บ user profile -> line_users (เฉพาะเมื่อมี userId) -----
      let profile = null;
      if (userId) {
        profile = await getUserProfile(userId);
        await db.query(
          `INSERT INTO line_users (user_id, display_name, picture_url, last_message_at, created_at)
           VALUES (?, ?, ?, NOW(), NOW())
           ON DUPLICATE KEY UPDATE
             display_name = VALUES(display_name),
             picture_url  = VALUES(picture_url),
             last_message_at = NOW()`,
          [userId, profile?.displayName || null, profile?.pictureUrl || null]
        );
      }

      // ----- เดิม: ดาวน์โหลดไฟล์ (ถ้ามี) -----
      let filePath = null;
      if (['image', 'file', 'audio'].includes(messageType) && messageId) {
        filePath = await downloadLineFile(messageId);
      }

      // ----- เดิม: เก็บข้อความเข้า -> line_messages -----
      const [ins] = await db.query(
        `INSERT INTO line_messages
           (user_id, message_type, text, file_path, timestamp, direction, reply_token)
         VALUES
           (?, ?, ?, ?, FROM_UNIXTIME(?/1000), ?, ?)`,
        [userId, messageType, messageText, filePath, timestamp || Date.now(), 'in', replyToken || null]
      );

      // ----- ใหม่: ระบุ peer (บทสนทนา) สำหรับ schema line_group_* -----
      //  - 1:1 ใช้ userId (U...)
      //  - group ใช้ groupId (C...)
      //  - (room ข้าม/unknown)
      let peerId = null;
      let peerType = inferGroupType(srcType); // 'user'|'group'|'unknown'
      if (srcType === 'user' && userId) {
        peerId = userId;
      } else if (srcType === 'group' && groupId) {
        peerId = groupId;
      } else {
        peerId = null; // room/unknown -> ไม่เก็บเพื่อไม่ให้ชนกับ FE/ระบบใหม่
      }

      if (peerId) {
        // ดึงชื่อ/รูปของ peer เพื่อ upsert
        let peerLabel = null;
        let peerPic = null;

        if (peerType === 'user' && userId) {
          // ใช้ profile ที่เพิ่งดึง
          peerLabel = profile?.displayName || null;
          peerPic = profile?.pictureUrl || null;
        } else if (peerType === 'group' && groupId) {
          const g = await getGroupSummary(groupId);
          peerLabel = g?.groupName || null;
          peerPic = g?.pictureUrl || null;
        }

        await upsertLineGroupPeer(peerId, peerLabel, peerType, peerPic);

        // เตรียมข้อความสำหรับ line_group_messages.text
        let lgmText = messageText || '';
        if (!lgmText) {
          // สร้างโน้ตสำหรับ non-text
          if (messageType === 'image') lgmText = '[image]' + (filePath ? ` ${path.basename(filePath)}` : '');
          else if (messageType === 'audio') lgmText = '[audio]' + (filePath ? ` ${path.basename(filePath)}` : '');
          else if (messageType === 'file') lgmText = '[file]' + (filePath ? ` ${path.basename(filePath)}` : '');
          else lgmText = `[${messageType || 'message'}]`;
        }

        await insertLineGroupInMessage(peerId, lgmText, timestamp || Date.now(), 'recv');
      }

      // ----- เดิม: realtime emit ไป FE เก่า -----
      const io = req.app.get('io');
      if (io) {
        io.emit('new_message', {
          id: ins.insertId,
          user_id: userId,
          text: messageText,
          file_path: filePath,
          message_type: messageType,
          direction: 'in',
          timestamp: new Date().toISOString(),
        });
      }

      // ----- เดิม: Auto-reply (ปิด/เปิดได้) -----
      if (messageType === 'text') {
        // เปิดใช้งานหากต้องการ
        // await axios.post(
        //   'https://api.line.me/v2/bot/message/reply',
        //   {
        //     replyToken,
        //     messages: [{ type: 'text', text: `คุณ ${profile?.displayName || ''} พิมพ์ว่า: ${messageText}` }],
        //   },
        //   {
        //     headers: {
        //       'Content-Type': 'application/json',
        //       Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
        //     },
        //   }
        // );
      }
    } catch (err) {
      console.error('❌ webhook error:', err?.message || err);
      // อย่าตอบ 500 ทั้ง batch เพื่อไม่ให้ LINE ตีซ้ำทั้งหมด
      // เก็บ log แล้วไปต่อ event ถัดไป
    }
  }

  res.sendStatus(200);
});

module.exports = router;
