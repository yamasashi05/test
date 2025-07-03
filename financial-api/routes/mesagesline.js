const express = require('express');
const router = express.Router();
const db = require('../db').promise();

// GET /api/line-messages?userId=Uxxxxxx
router.get('/', async (req, res) => {
  const { userId } = req.query;
  if (!userId) return res.status(400).json({ error: 'Missing userId' });

  try {
    const [messages] = await db.query(
      `SELECT id, message_type, text, file_path, timestamp, direction
       FROM line_messages
       WHERE user_id = ?
       ORDER BY timestamp ASC`,
      [userId]
    );

    res.json(messages);
  } catch (err) {
    console.error('❌ Error fetching messages:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
