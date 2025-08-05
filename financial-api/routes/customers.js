const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken'); // <<== เพิ่มตรงนี้

// GET ทั้งหมด
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM customers');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// GET รายเดียว
router.get('/:customer_code', authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const [rows] = await db.promise().query(
      'SELECT * FROM customers WHERE customer_code = ? LIMIT 1',
      [customer_code]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

// POST (เพิ่มใหม่)
router.post('/', authenticateToken, async (req, res) => {
  try {
    const {
      customer_code, nationality, tax_id, branch, entity_type, business_type,
      prefix, name, surname, contact_name, address,
      subdistrict, district, province, country, zipcode
    } = req.body;
    const [result] = await db.promise().query(
      `INSERT INTO customers
      (customer_code, nationality, tax_id, branch, entity_type, business_type, prefix, name, surname, contact_name, address, subdistrict, district, province, country, zipcode)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [customer_code, nationality, tax_id, branch, entity_type, business_type,
        prefix, name, surname, contact_name, address,
        subdistrict, district, province, country, zipcode]
    );
    res.json({ id: result.insertId, customer_code });
  } catch (err) {
    res.status(500).json({ error: 'Insert error', details: err.message });
  }
});

// PUT (แก้ไข)
router.put('/:customer_code', authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const fields = req.body;
    const keys = Object.keys(fields);
    const values = Object.values(fields);
    if (keys.length === 0) return res.status(400).json({ error: 'No fields to update' });
    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const sql = `UPDATE customers SET ${setClause} WHERE customer_code = ?`;
    await db.promise().query(sql, [...values, customer_code]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Update error', details: err.message });
  }
});

// DELETE
router.delete('/:customer_code', authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    await db.promise().query('DELETE FROM customers WHERE customer_code = ?', [customer_code]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Delete error', details: err.message });
  }
});

module.exports = router;
