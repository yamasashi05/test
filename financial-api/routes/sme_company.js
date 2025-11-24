const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// small helper กัน undefined ให้เป็น null (หลีกเลี่ยง ReferenceError/SQL error)
const norm = (v) => (v === undefined ? null : v);

// ────────────────────────────────────────────────────────────
// GET: รายชื่อบริษัททั้งหมด
// ────────────────────────────────────────────────────────────
router.get('/', authenticateToken, async (req, res) => {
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

// ────────────────────────────────────────────────────────────
/* POST: เพิ่มบริษัทใหม่
   ต้องส่งอย่างน้อย company_name (field อื่น ๆ ส่งมาก็ได้)
*/
// ────────────────────────────────────────────────────────────
router.post('/', authenticateToken, async (req, res) => {
  const {
    company_name,
    prefix,            // ⬅️ เพิ่มตัวนี้
    tax_id,
    name_en,
    address,
    branch,
    tel,
    email,
    account_name,
    bank,
    account_id,
    qr_code,
    website,
    vat,
    wht
  } = req.body;

  if (!company_name) {
    return res.status(400).json({ error: 'company_name is required' });
  }

  try {
    const [result] = await db.promise().query(
      `INSERT INTO sme_company 
        (company_name, prefix, tax_id, name_en, address, branch, tel, email, 
         account_name, bank, account_id, qr_code, website, vat, wht)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        norm(company_name), norm(prefix), norm(tax_id), norm(name_en), norm(address),
        norm(branch), norm(tel), norm(email), norm(account_name), norm(bank),
        norm(account_id), norm(qr_code), norm(website), norm(vat), norm(wht)
      ]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error('POST /sme_company error:', err);
    res.status(500).json({ error: 'Insert failed' });
  }
});

// ────────────────────────────────────────────────────────────
/* PUT: แก้ไขบริษัทตาม id
   ต้องแน่ใจว่า body มี prefix ด้วยถ้าจะอัปเดตคอลัมน์นี้
*/
// ────────────────────────────────────────────────────────────
router.put('/:id', authenticateToken, async (req, res) => {
  // console.log('[sme_company PUT] user=', req.user); // ดู id/role

  const {
    company_name,
    prefix,            // ⬅️ เพิ่มตัวนี้
    tax_id,
    name_en,
    address,
    branch,
    tel,
    email,
    account_name,
    bank,
    account_id,
    qr_code,
    website,
    vat,
    wht
  } = req.body;

  try {
    const [result] = await db.promise().query(
      `UPDATE sme_company SET 
        company_name = ?, prefix = ?, tax_id = ?, name_en = ?, address = ?, branch = ?, tel = ?, email = ?,
        account_name = ?, bank = ?, account_id = ?, qr_code = ?, website = ?, vat = ?, wht = ?
       WHERE id = ?`,
      [
        norm(company_name), norm(prefix), norm(tax_id), norm(name_en), norm(address),
        norm(branch), norm(tel), norm(email), norm(account_name), norm(bank),
        norm(account_id), norm(qr_code), norm(website), norm(vat), norm(wht), req.params.id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.json({ message: 'Updated' });
  } catch (err) {
    console.error('PUT /sme_company error:', err);
    res.status(500).json({ error: 'Update failed' });
  }
});

// ────────────────────────────────────────────────────────────
// DELETE: ลบบริษัท
// ────────────────────────────────────────────────────────────
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const [result] = await db.promise().query('DELETE FROM sme_company WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('DELETE /sme_company error:', err);
    res.status(500).json({ error: 'Delete failed' });
  }
});

// ────────────────────────────────────────────────────────────
// GET: รายชื่อบริษัททั้งหมด (ไม่ต้องล็อกอิน)
// ──────────────────────────────────────────────────────────── 
router.get('/all', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM sme_company ORDER BY id ASC');
    res.json(rows);
  } catch (err) {
    console.error('GET /sme_company/all error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// ────────────────────────────────────────────────────────────
// GET: บริษัทตาม id
// ────────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM sme_company WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('GET /sme_company/:id error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
