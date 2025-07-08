const express = require('express');
const router = express.Router();
const db = require('../db'); // ต้องเชื่อมต่อ MySQL ผ่าน db.js
const authenticateToken = require('../middleware/authenticateToken');

// GET: ดึงผังบัญชีทั้งหมด
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT id, account_name, account_number FROM chart_of_accounts ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// POST: เพิ่มบัญชีใหม่
router.post('/', async (req, res) => {
  const { account_name, account_number } = req.body;
  try {
    const [result] = await db.promise().query(
      'INSERT INTO chart_of_accounts (account_name, account_number) VALUES (?, ?)',
      [account_name, account_number]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Insert failed' });
  }
});

// PUT: แก้ไขบัญชี
router.put('/:id', async (req, res) => {
  const { account_name, account_number } = req.body;
  try {
    await db.promise().query(
      'UPDATE chart_of_accounts SET account_name = ?, account_number = ? WHERE id = ?',
      [account_name, account_number, req.params.id]
    );
    res.json({ message: 'Updated' });
  } catch (err) {
    res.status(500).json({ error: 'Update failed' });
  }
});

// DELETE: ลบบัญชี
router.delete('/:id', async (req, res) => {
  try {
    await db.promise().query('DELETE FROM chart_of_accounts WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Delete failed' });
  }
});


router.get('/', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT account_number, account_name FROM chart_of_accounts ORDER BY account_number'
    );
    res.json(rows);
  } catch (err) {
    console.error('❌ Error fetching chart of accounts:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

module.exports = router;
