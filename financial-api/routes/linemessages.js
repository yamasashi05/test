// 📁 routes/lineMessages.js
const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/line-messages
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT id, user_id, message_type, text, file_path, timestamp 
       FROM line_messages 
       ORDER BY timestamp DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error('Error fetching line messages:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
