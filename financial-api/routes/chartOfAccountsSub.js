const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// ดึง sub accounts ทั้งหมด (optionally filter by sub_account_id)
router.get('/', authenticateToken, async (req, res) => {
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
