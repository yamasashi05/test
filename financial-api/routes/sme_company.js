const express = require('express');
const router = express.Router();
const db = require('../db');

// GET: รายชื่อบริษัททั้งหมด
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM sme_company ORDER BY id DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error('GET /sme_company error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST: เพิ่มบริษัทใหม่
router.post('/', async (req, res) => {
  // รับทุก field (ใช้ destructure)
  const {
    company_name, tax_id, name_en, address, branch, tel, email,
    account_name, bank, account_id, qr_code, website
  } = req.body;
  try {
    const [result] = await db.promise().query(
      `INSERT INTO sme_company 
        (company_name, prefix, tax_id, name_en, address, branch, tel, email, 
         account_name, bank, account_id, qr_code, website)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        company_name, prefix, tax_id, name_en, address, branch, tel, email,
        account_name, bank, account_id, qr_code, website
      ]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error('POST /sme_company error:', err);
    res.status(500).json({ error: 'Insert failed' });
  }
});

// PUT: แก้ไขบริษัท (by id)
router.put('/:id', async (req, res) => {
  const {
    company_name, tax_id, name_en, address, branch, tel, email,
    account_name, bank, account_id, qr_code, website
  } = req.body;
  try {
    await db.promise().query(
      `UPDATE sme_company SET 
        company_name = ?, prefix = ?, tax_id = ?, name_en = ?, address = ?, branch = ?, tel = ?, email = ?,
        account_name = ?, bank = ?, account_id = ?, qr_code = ?, website = ?
       WHERE id = ?`,
      [
        company_name, prefix, tax_id, name_en, address, branch, tel, email,
        account_name, bank, account_id, qr_code, website, req.params.id
      ]
    );
    res.json({ message: 'Updated' });
  } catch (err) {
    console.error('PUT /sme_company error:', err);
    res.status(500).json({ error: 'Update failed' });
  }
});

// DELETE: ลบบริษัท
router.delete('/:id', async (req, res) => {
  try {
    await db.promise().query('DELETE FROM sme_company WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('DELETE /sme_company error:', err);
    res.status(500).json({ error: 'Delete failed' });
  }
});
// routes/sme_company.js
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM sme_company WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
