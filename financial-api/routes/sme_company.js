const express = require('express');
const router = express.Router();
const db = require('../db');

// ✅ GET: รายชื่อบริษัททั้งหมด (ไม่มี JOIN แล้ว)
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

// ✅ POST: เพิ่มบริษัทใหม่ (ไม่มี team_id)
router.post('/', async (req, res) => {
  const { company_name, tax_id } = req.body;
  try {
    const [result] = await db.promise().query(
      'INSERT INTO sme_company (company_name, tax_id) VALUES (?, ?)',
      [company_name, tax_id]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error('POST /sme_company error:', err);
    res.status(500).json({ error: 'Insert failed' });
  }
});

// ✅ PUT: แก้ไขบริษัท (ไม่มี team_id)
router.put('/:id', async (req, res) => {
  const { company_name, tax_id } = req.body;
  try {
    await db.promise().query(
      'UPDATE sme_company SET company_name = ?, tax_id = ? WHERE id = ?',
      [company_name, tax_id, req.params.id]
    );
    res.json({ message: 'Updated' });
  } catch (err) {
    console.error('PUT /sme_company error:', err);
    res.status(500).json({ error: 'Update failed' });
  }
});

// ✅ DELETE: ลบบริษัท
router.delete('/:id', async (req, res) => {
  try {
    await db.promise().query('DELETE FROM sme_company WHERE id = ?', [req.params.id]);
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('DELETE /sme_company error:', err);
    res.status(500).json({ error: 'Delete failed' });
  }
});

module.exports = router;
