// routes/customerEmails.js
const express = require('express');
const router = express.Router({ mergeParams: true });
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

const isEmail = (s='') => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s).trim());
const isDuplicate = (err) => err && err.code === 'ER_DUP_ENTRY';

// helper: ดึง customer_id จาก customer_code
async function getCustomerIdByCode(customer_code) {
  const [[row]] = await db.promise().query(
    'SELECT id FROM customers WHERE customer_code = ? LIMIT 1',
    [customer_code]
  );
  return row?.id || null;
}

/** GET: รายการอีเมลทั้งหมดของลูกค้า */
router.get('/:customer_code/emails', authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const customerId = await getCustomerIdByCode(customer_code);
    if (!customerId) return res.status(404).json({ error: 'Customer not found' });

    const [rows] = await db.promise().query(
      'SELECT id, email, type, is_primary, is_active, created_at, updated_at FROM customer_emails WHERE customer_id = ? ORDER BY is_primary DESC, id ASC',
      [customerId]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error', details: err.message });
  }
});

/** POST: เพิ่มอีเมลใหม่ */
router.post('/:customer_code/emails', authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const { email, type = 'other', is_primary = 0, is_active = 1 } = req.body;

    if (!email || !isEmail(email)) {
      return res.status(400).json({ error: 'Invalid email' });
    }
    const customerId = await getCustomerIdByCode(customer_code);
    if (!customerId) return res.status(404).json({ error: 'Customer not found' });

    const [result] = await db.promise().query(
      `INSERT INTO customer_emails (customer_id, email, type, is_primary, is_active)
       VALUES (?, ?, ?, ?, ?)`,
      [customerId, email.trim(), type, is_primary ? 1 : 0, is_active ? 1 : 0]
    );

    // Trigger จะดูแล is_primary ให้อัตโนมัติ
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ error: 'Email already exists for this customer' });
    }
    res.status(500).json({ error: 'Insert error', details: err.message });
  }
});

/** PUT: แก้ไขอีเมลตาม emailId */
router.put('/:customer_code/emails/:emailId', authenticateToken, async (req, res) => {
  try {
    const { customer_code, emailId } = req.params;
    const { email, type, is_primary, is_active } = req.body;

    const customerId = await getCustomerIdByCode(customer_code);
    if (!customerId) return res.status(404).json({ error: 'Customer not found' });

    const allowed = ['email', 'type', 'is_primary', 'is_active'];
    const fields = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) fields[k] = req.body[k];
    }

    if (fields.email && !isEmail(fields.email)) {
      return res.status(400).json({ error: 'Invalid email' });
    }

    const keys = Object.keys(fields);
    if (keys.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const setClause = keys.map(k => `${k} = ?`).join(', ');
    const values = keys.map(k => (k === 'email' ? fields[k].trim() : fields[k]));

    // ป้องกันแก้ไขของลูกค้าคนอื่น
    const [result] = await db.promise().query(
      `UPDATE customer_emails SET ${setClause}
       WHERE id = ? AND customer_id = ?`,
      [...values, Number(emailId), customerId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }

    // ถ้ามีการตั้ง is_primary=1 Trigger จะเคลียร์ตัวอื่นให้แล้ว
    res.json({ success: true });
  } catch (err) {
    if (isDuplicate(err)) {
      return res.status(409).json({ error: 'Email already exists for this customer' });
    }
    res.status(500).json({ error: 'Update error', details: err.message });
  }
});

/** DELETE: ลบอีเมล */
router.delete('/:customer_code/emails/:emailId', authenticateToken, async (req, res) => {
  try {
    const { customer_code, emailId } = req.params;
    const customerId = await getCustomerIdByCode(customer_code);
    if (!customerId) return res.status(404).json({ error: 'Customer not found' });

    const [result] = await db.promise().query(
      'DELETE FROM customer_emails WHERE id = ? AND customer_id = ?',
      [Number(emailId), customerId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Email not found' });
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Delete error', details: err.message });
  }
});

module.exports = router;
