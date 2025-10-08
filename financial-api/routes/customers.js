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

// GET รายเดียวโดยรหัสลูกค้า (customer_code)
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

// GET รายเดียวโดย id (primary key)
router.get('/id/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await db.promise().query(
      'SELECT email FROM customers WHERE id = ? LIMIT 1',
      [id]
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
      (customer_code, nationality, tax_id, branch, entity_type, business_type, prefix, name, surname, contact_name, email, address, subdistrict, district, province, country, zipcode)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [customer_code, nationality, tax_id, branch, entity_type, business_type,
        prefix, name, surname, contact_name, email, address,
        subdistrict, district, province, country, zipcode]
    );
    res.json({ id: result.insertId, customer_code });
  } catch (err) {
    res.status(500).json({ error: 'Insert error', details: err.message });
  }
});

router.put('/:customer_code', authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const fields = req.body;

    // ✅ whitelist columns ที่มีในตาราง customers
    const allowed = [
      'nationality', 'tax_id', 'branch', 'entity_type', 'business_type',
      'prefix', 'name', 'surname', 'contact_name', 'address', 'subdistrict',
      'district', 'province', 'country', 'zipcode'
    ];

    const keys = Object.keys(fields).filter(k => allowed.includes(k));
    if (keys.length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    const values = keys.map(k => fields[k] ?? null); // undefined → null
    const setClause = keys.map(k => `${k} = ?`).join(', ');

    const sql = `UPDATE customers SET ${setClause} WHERE customer_code = ?`;

    console.log("Executing SQL:", sql, [...values, customer_code]);

    const [result] = await db.promise().query(sql, [...values, customer_code]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('PUT /customers error:', err);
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
