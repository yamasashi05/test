const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken'); // ต้องมี middleware ตรวจ token

router.get('/', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(`SELECT id, username, role, team_id FROM users WHERE id = ?`, [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('GET /profile failed', err);
    res.status(500).json({ error: 'get profile failed' });
  }
});

module.exports = router;
