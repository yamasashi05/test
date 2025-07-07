// routes/logs.js
const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

router.get('/', async (req, res) => {
  const logPath = path.join(__dirname, '../logs.txt');
  try {
    if (!fs.existsSync(logPath)) return res.json([]);
    const content = fs.readFileSync(logPath, 'utf8');
    const lines = content.trim().split('\n').reverse().slice(0, 200); // ล่าสุด 200 บรรทัด
    res.json(lines);
  } catch (err) {
    res.status(500).json({ error: 'ไม่สามารถอ่าน log ได้' });
  }
});

module.exports = router;
