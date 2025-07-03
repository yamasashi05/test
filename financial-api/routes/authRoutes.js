const express = require('express');
const router = express.Router();
const db = require('../db');

// ✅ ฟังก์ชันแปลงเวลาไทยให้เป็นรูปแบบที่ MySQL รองรับ (YYYY-MM-DD HH:MM:SS)
function getThaiDatetime(jsDateString) {
  const dateInThai = new Date(new Date(jsDateString).toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));
  return dateInThai.toISOString().slice(0, 19).replace('T', ' ');
}

// ✅ POST /api/auth/log
router.post('/log', async (req, res) => {
  const { username, action, role, timestamp } = req.body;

  if (!username || !action || !timestamp) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const formattedTimestamp = getThaiDatetime(timestamp);

  console.log('📥 Raw timestamp:', timestamp);
  console.log('🇹🇭 Thai timestamp (formatted):', formattedTimestamp);

  try {
    await db.promise().query(
      `INSERT INTO auth_logs (username, action, role, timestamp) VALUES (?, ?, ?, ?)`,
      [username, action, role || null, formattedTimestamp]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('❌ Failed to insert auth log:', err);
    res.status(500).json({ error: 'Failed to insert log' });
  }
});

module.exports = router;
