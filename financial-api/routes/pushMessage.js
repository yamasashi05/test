const express = require('express');
const router = express.Router();
const axios = require('axios');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db').promise();

const CHANNEL_ACCESS_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;

// setup multer
const upload = multer({
  dest: path.join(__dirname, '..', 'uploads'),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

router.post('/', upload.single('file'), async (req, res) => {
  const { userId, text } = req.body;
  const file = req.file;

  if (!userId) return res.status(400).json({ error: 'userId is required' });

  try {
    let messages = [];
    let filePath = null;
    let messageType = 'text';

    if (file) {
      const ext = path.extname(file.originalname).toLowerCase();
      const newFileName = `${file.filename}${ext}`;
      const newPath = path.join(file.destination, newFileName);
      fs.renameSync(file.path, newPath);
      filePath = `/uploads/${newFileName}`;

      if (ext.match(/\.(jpg|jpeg|png|gif)$/)) {
        messageType = 'image';
        messages.push({
          type: 'image',
          originalContentUrl: `${process.env.BASE_URL}${filePath}`,
          previewImageUrl: `${process.env.BASE_URL}${filePath}`,
        });
      } else if (ext.match(/\.(m4a|mp3|aac)$/)) {
        messageType = 'audio';
        messages.push({
          type: 'audio',
          originalContentUrl: `${process.env.BASE_URL}${filePath}`,
          duration: 2000, // หรือดึงจาก metadata จริง
        });
      } else {
        messageType = 'file';
        messages.push({
          type: 'text',
          text: `📎 ไฟล์แนบ: ${process.env.BASE_URL}${filePath}`
        });
      }

    }

    if (text) {
      messages.unshift({
        type: 'text',
        text: text
      });
    }

    // ส่งข้อความ
    await axios.post(
      'https://api.line.me/v2/bot/message/push',
      { to: userId, messages },
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${CHANNEL_ACCESS_TOKEN}`,
        },
      }
    );

    // บันทึกข้อความลงฐานข้อมูล
    const [result] = await db.query(
      `INSERT INTO line_messages (
        user_id, message_type, text, file_path, direction, timestamp, created_at
      ) VALUES (?, ?, ?, ?, 'out', NOW(), NOW())`,
      [userId, messageType, text || null, filePath]
    );

    // ส่ง real-time ไปยัง frontend
    const io = req.app.get('io');
    io.emit('new_message', {
      id: result.insertId,
      user_id: userId,
      message_type: messageType,
      text,
      file_path: filePath,
      direction: 'out',
      timestamp: new Date().toISOString()
    });

    res.json({ success: true });
  } catch (err) {
    console.error('❌ Error in pushMessage:', err.message);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

module.exports = router;
