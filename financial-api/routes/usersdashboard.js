const express = require('express');
const router = express.Router();
const db = require('../db');

// GET: ผู้ใช้ทั้งหมด
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM users ORDER BY id DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// PUT: อัปเดต team_id ของผู้ใช้ (เพิ่มเข้าทีม)
router.put('/:id', async (req, res) => {
  const { team_id } = req.body;
  try {
    await db.promise().query(
      'UPDATE users SET team_id = ? WHERE id = ?',
      [team_id || null, req.params.id]
    );
    res.json({ message: 'User updated' });
  } catch (err) {
    res.status(500).json({ error: 'Update failed' });
  }
});

module.exports = router;
