const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// GET: ดึงบัญชีหลัก + บัญชีย่อย
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT 
        id, 
        account_code, 
        sub_account_code, 
        account_name_th, 
        account_name_en 
      FROM chart_of_accounts
      ORDER BY account_code, sub_account_code`
    );
    res.json(rows);
  } catch (err) {
    console.error('❌ Error fetching chart of accounts:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

// POST: เพิ่มบัญชีใหม่
router.post('/', authenticateToken, async (req, res) => {
  const { account_code, sub_account_code, account_name_th, account_name_en } = req.body;
  try {
    const [result] = await db.promise().query(
      `INSERT INTO chart_of_accounts (account_code, sub_account_code, account_name_th, account_name_en)
      VALUES (?, ?, ?, ?)`,
      [account_code, sub_account_code || null, account_name_th, account_name_en]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error('❌ Insert error:', err);
    res.status(500).json({ error: 'Insert failed', details: err.sqlMessage });
  }
});

// PUT: แก้ไขบัญชี
router.put('/:id', authenticateToken, async (req, res) => {
  const { account_code, sub_account_code, account_name_th, account_name_en } = req.body;
  try {
    await db.promise().query(
      `UPDATE chart_of_accounts 
      SET account_code=?, sub_account_code=?, account_name_th=?, account_name_en=?
      WHERE id=?`,
      [account_code, sub_account_code || null, account_name_th, account_name_en, req.params.id]
    );
    res.json({ message: 'Updated' });
  } catch (err) {
    console.error('❌ Update error:', err);
    res.status(500).json({ error: 'Update failed' });
  }
});

// DELETE: ลบบัญชี
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    await db.promise().query('DELETE FROM chart_of_accounts WHERE id=?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('❌ Delete error:', err);
    res.status(500).json({ error: 'Delete failed' });
  }
});

// GET: ดึง sub_account ทั้งหมด (optionally filter by sub_account_id)
router.get('/sub', authenticateToken, async (req, res) => {
  const { sub_account_id } = req.query;
  let sql = 'SELECT * FROM chart_of_accounts_sub';
  let params = [];
  if (sub_account_id) {
    sql += ' WHERE sub_account_id = ?';
    params.push(sub_account_id);
  }
  sql += ' ORDER BY sub_account_id, product_code';
  try {
    const [rows] = await db.promise().query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('❌ Error fetching sub accounts:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

module.exports = router;
