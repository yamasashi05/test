const express = require('express');
const router = express.Router();
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const db = require('../db').promise();

const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;

// ✅ Mapping MIME type → นามสกุลไฟล์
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

// ✅ ดึงข้อมูลโปรไฟล์จาก LINE
async function getUserProfile(userId) {
  try {
    const res = await axios.get(`https://api.line.me/v2/bot/profile/${userId}`, {
      headers: {
        Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
      },
    });
    return {
      displayName: res.data.displayName,
      pictureUrl: res.data.pictureUrl,
    };
  } catch (err) {
    return null;
  }
}

// ✅ ดาวน์โหลดไฟล์จาก LINE → local
async function downloadLineFile(messageId) {
  const url = `https://api-data.line.me/v2/bot/message/${messageId}/content`;

  const response = await axios.get(url, {
    headers: { Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}` },
    responseType: 'stream',
  });

  const contentType = response.headers['content-type'];
  const ext = getExtensionFromMime(contentType);
  const fileName = `${messageId}.${ext}`;
  const filePath = path.join(__dirname, '..', 'uploads', fileName);

  const writer = fs.createWriteStream(filePath);
  response.data.pipe(writer);

  return new Promise((resolve, reject) => {
    writer.on('finish', () => resolve(`/uploads/${fileName}`));
    writer.on('error', reject);
  });
}

// ✅ รับ webhook
router.post('/', async (req, res) => {
  const events = req.body.events;
  if (!Array.isArray(events)) return res.sendStatus(400);

  for (const event of events) {
    const { type, message, source, replyToken, timestamp } = event;

    if (type === 'message') {
      const userId = source.userId;
      const messageType = message.type;
      const messageText = messageType === 'text' ? message.text : null;
      const messageId = message.id;

      try {
        const profile = await getUserProfile(userId);

        // ✅ บันทึก/อัปเดตผู้ใช้
        await db.query(
          `INSERT INTO line_users (user_id, display_name, picture_url, last_message_at, created_at)
           VALUES (?, ?, ?, NOW(), NOW())
           ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), picture_url = VALUES(picture_url), last_message_at = NOW()`,
          [userId, profile?.displayName || null, profile?.pictureUrl || null]
        );

        let filePath = null;
        if (['image', 'file', 'audio'].includes(messageType)) {
          filePath = await downloadLineFile(messageId);
        }

        // ✅ บันทึกข้อความ
        const [result] = await db.query(
          `INSERT INTO line_messages (
            user_id, message_type, text, file_path, timestamp, direction, reply_token
          ) VALUES (?, ?, ?, ?, FROM_UNIXTIME(? / 1000), ?, ?)`,
          [userId, messageType, messageText, filePath, timestamp, 'in', replyToken]
        );

        // ✅ ส่งข้อความแบบ real-time ไป frontend
        const io = req.app.get('io');
        io.emit('new_message', {
          id: result.insertId,
          user_id: userId,
          text: messageText,
          file_path: filePath,
          message_type: messageType,
          direction: 'in',
          timestamp: new Date().toISOString(),
        });

        // ✅ auto-reply (เลือกเปิดใช้ได้)
        if (messageType === 'text') {
          await axios.post(
            'https://api.line.me/v2/bot/message/reply',
            {
              replyToken,
              messages: [
                // { type: 'text', text: `คุณ ${profile?.displayName || ''} พิมพ์ว่า: ${messageText}` }
              ],
            },
            {
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
              },
            }
          );
        }

      } catch (err) {
        console.error('❌ ERROR:', err.message);
      }
    }
  }

  res.sendStatus(200);
});

module.exports = router;
