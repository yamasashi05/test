const express = require('express');
const router = express.Router();
const db = require('../db'); // เชื่อม MySQL

// ✅ GET note by date
router.get('/:date', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM daily_notes WHERE note_date = ?',
      [req.params.date]
    );
    res.json(rows[0] || {});
  } catch (err) {
    console.error('❌ GET /notes/:date failed', err);
    res.status(500).json({ error: 'Failed to get note' });
  }
});

// ✅ POST/UPDATE note
router.post('/', async (req, res) => {
  const { note_date, note_text } = req.body;
  try {
    await db.promise().query(
      `
      INSERT INTO daily_notes (note_date, note_text)
      VALUES (?, ?)
      ON DUPLICATE KEY UPDATE note_text = VALUES(note_text)
      `,
      [note_date, note_text]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('❌ POST /notes failed', err);
    res.status(500).json({ error: 'Failed to save note' });
  }
});

module.exports = router;
