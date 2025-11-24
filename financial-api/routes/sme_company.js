const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const { getCompanyWithDefaultBank } = require('../utils/companyBank');

// small helper กัน undefined ให้เป็น null (หลีกเลี่ยง ReferenceError/SQL error)
const norm = (v) => (v === undefined ? null : v);

// ใช้ bank แรกของบริษัทเป็นค่า default (เพื่อความเข้ากันได้กับฟรอนต์เก่า)
async function upsertDefaultBank(connection, smeCompanyId, {
  account_name,
  bank,
  account_id,
  qr_code,
}) {
  if (!smeCompanyId) return null;

  const [existing] = await connection.query(
    'SELECT id FROM sme_banks WHERE sme_company_id = ? ORDER BY id ASC LIMIT 1',
    [smeCompanyId]
  );

  if (existing && existing[0]?.id) {
    const bankId = existing[0].id;
    await connection.query(
      `UPDATE sme_banks
          SET account_name = ?, bank = ?, account_id = ?, qr_code = ?
        WHERE id = ?`,
      [norm(account_name), norm(bank), norm(account_id), norm(qr_code), bankId]
    );
    return bankId;
  }

  const [inserted] = await connection.query(
    `INSERT INTO sme_banks (sme_company_id, account_name, bank, account_id, qr_code)
     VALUES (?, ?, ?, ?, ?)`,
    [smeCompanyId, norm(account_name), norm(bank), norm(account_id), norm(qr_code)]
  );
  return inserted.insertId;
}

const hasBankPayload = (body) => (
  ['account_name', 'bank', 'account_id', 'qr_code'].some((k) => body[k] !== undefined)
);

// ────────────────────────────────────────────────────────────
// GET: รายชื่อบริษัททั้งหมด
// ────────────────────────────────────────────────────────────
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT sc.*,
              sb.bank,
              sb.account_name,
              sb.account_id,
              sb.qr_code
         FROM sme_company sc
         LEFT JOIN sme_banks sb
           ON sb.sme_company_id = sc.id
          AND sb.id = (SELECT MIN(id) FROM sme_banks WHERE sme_company_id = sc.id)
        ORDER BY sc.id DESC`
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
    website,
    vat,
    wht,
    account_name,
    bank,
    account_id,
    qr_code
  } = req.body;

  if (!company_name) {
    return res.status(400).json({ error: 'company_name is required' });
  }

  const connection = await db.promise().getConnection();

  try {
    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO sme_company 
        (company_name, prefix, tax_id, name_en, address, branch, tel, email, 
         website, vat, wht)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        norm(company_name), norm(prefix), norm(tax_id), norm(name_en), norm(address),
        norm(branch), norm(tel), norm(email),
        norm(website), norm(vat), norm(wht)
      ]
    );
    const companyId = result.insertId;

    if (hasBankPayload(req.body)) {
      await upsertDefaultBank(connection, companyId, { account_name, bank, account_id, qr_code });
    }

    await connection.commit();
    res.status(201).json({ id: companyId });
  } catch (err) {
    await connection.rollback();
    console.error('POST /sme_company error:', err);
    res.status(500).json({ error: 'Insert failed' });
  } finally {
    connection.release();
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
    website,
    vat,
    wht,
    account_name,
    bank,
    account_id,
    qr_code
  } = req.body;

  const connection = await db.promise().getConnection();

  try {
    await connection.beginTransaction();

    const [result] = await connection.query(
      `UPDATE sme_company SET 
        company_name = ?, prefix = ?, tax_id = ?, name_en = ?, address = ?, branch = ?, tel = ?, email = ?,
        website = ?, vat = ?, wht = ?
       WHERE id = ?`,
      [
        norm(company_name), norm(prefix), norm(tax_id), norm(name_en), norm(address),
        norm(branch), norm(tel), norm(email), norm(website), norm(vat), norm(wht), req.params.id
      ]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Not found' });
    }

    if (hasBankPayload(req.body)) {
      await upsertDefaultBank(connection, req.params.id, { account_name, bank, account_id, qr_code });
    }

    await connection.commit();
    res.json({ message: 'Updated' });
  } catch (err) {
    await connection.rollback();
    console.error('PUT /sme_company error:', err);
    res.status(500).json({ error: 'Update failed' });
  } finally {
    connection.release();
  }
});

// ────────────────────────────────────────────────────────────
// DELETE: ลบบริษัท
// ────────────────────────────────────────────────────────────
router.delete('/:id', authenticateToken, async (req, res) => {
  const connection = await db.promise().getConnection();

  try {
    await connection.beginTransaction();

    await connection.query('DELETE FROM sme_banks WHERE sme_company_id = ?', [req.params.id]);
    const [result] = await connection.query('DELETE FROM sme_company WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Not found' });
    }

    await connection.commit();
    res.json({ message: 'Deleted' });
  } catch (err) {
    await connection.rollback();
    console.error('DELETE /sme_company error:', err);
    res.status(500).json({ error: 'Delete failed' });
  } finally {
    connection.release();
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
// GET: บัญชีธนาคารทั้งหมดของบริษัทตาม id
// ────────────────────────────────────────────────────────────
router.get('/:id/banks', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM sme_banks WHERE sme_company_id = ? ORDER BY id ASC',
      [req.params.id]
    );
    res.json(rows);
  } catch (err) {
    console.error('GET /sme_company/:id/banks error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// ────────────────────────────────────────────────────────────
// GET: บริษัทตาม id
// ────────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const company = await getCompanyWithDefaultBank(db.promise(), req.params.id);
    if (!company) return res.status(404).json({ error: 'Not found' });
    res.json(company);
  } catch (err) {
    console.error('GET /sme_company/:id error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
