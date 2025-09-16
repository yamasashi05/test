// routes/monthlyTaxChecklists.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

/**
 * NOTE (แนะนำให้มี unique key สำหรับ upsert):
 * ALTER TABLE monthly_tax_checklists ADD UNIQUE KEY uq_header_item (header_id, item_type);
 */

// 📌 GET: ดึงข้อมูล checklist แบบรวมตามเดือน (YYYY-MM)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { month } = req.query;
    if (!month || !/^\d{4}-\d{2}$/.test(month)) {
      return res.status(400).json({ error: 'Missing or invalid month (YYYY-MM)' });
    }

    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthNum = parseInt(monthStr, 10);

    const [rows] = await db.promise().query(
      `
      SELECT
        c.*,
        h.id AS header_id, h.company_id, h.year, h.month, h.invoice_by,
        cl.id AS checklist_id,
        cl.item_type,                              -- product_code
        s.product_name AS item_name,               -- ชื่อที่จะแสดง
        cl.amount, cl.prepared_by, cl.prepared_date,
        cl.reviewed_by, cl.reviewed_date,
        cl.payment_type,
        cl.updated_at
      FROM monthly_tax_headers h
      JOIN customers c
        ON c.id = h.company_id
      LEFT JOIN monthly_tax_checklists cl
        ON cl.header_id = h.id
      LEFT JOIN chart_of_accounts_sub s
        ON s.product_code = cl.item_type
       AND s.sub_account_id = 'G3'
      WHERE h.year = ? AND h.month = ?
      ORDER BY c.name, cl.item_type
      `,
      [year, monthNum]
    );

    res.json(rows);
  } catch (err) {
    console.error('DB error (GET /monthly-tax-checklists):', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// 📌 POST: เพิ่มหรืออัปเดต header + checklist
router.post('/', authenticateToken, async (req, res) => {
  const {
    company_id, month: monthString, item_type, // item_type = product_code
    amount, prepared_by, prepared_date,
    reviewed_by, reviewed_date, invoice_by,
    payment_type
  } = req.body;

  try {
    const [yearStr, monthStr] = (monthString || '').split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);

    if (!company_id || !item_type || !year || !month) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // (ทางเลือก) ตรวจว่า item_type อยู่ใน COA: G3 หรือไม่
    // ปิดได้ถ้าไม่ต้องการ strict check
    const [[coa]] = await db.promise().query(
      `SELECT 1 FROM chart_of_accounts_sub WHERE sub_account_id='G3' AND product_code = ? LIMIT 1`,
      [item_type]
    );
    if (!coa) {
      return res.status(400).json({ error: 'Invalid item_type (not in chart_of_accounts_sub G3)' });
    }

    // 🔎 ตรวจสอบ/สร้าง header
    const [[header]] = await db.promise().query(
      `SELECT * FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ?`,
      [company_id, year, month]
    );

    let header_id;
    if (!header) {
      const [result] = await db.promise().query(
        `INSERT INTO monthly_tax_headers (company_id, year, month, invoice_by) VALUES (?, ?, ?, ?)`,
        [company_id, year, month, invoice_by || '']
      );
      header_id = result.insertId;
    } else {
      header_id = header.id;
      if (typeof invoice_by !== 'undefined' && invoice_by !== header.invoice_by) {
        await db.promise().query(
          `UPDATE monthly_tax_headers SET invoice_by = ? WHERE id = ?`,
          [invoice_by || '', header_id]
        );
      }
    }

    // 🔄 เพิ่มหรืออัปเดต checklist (REQUIRES UNIQUE(header_id,item_type))
    await db.promise().query(
      `
      INSERT INTO monthly_tax_checklists
        (header_id, item_type, amount, prepared_by, prepared_date, reviewed_by, reviewed_date, payment_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        amount = VALUES(amount),
        prepared_by = VALUES(prepared_by),
        prepared_date = VALUES(prepared_date),
        reviewed_by = VALUES(reviewed_by),
        reviewed_date = VALUES(reviewed_date),
        payment_type = VALUES(payment_type)
      `,
      [
        header_id,
        item_type,
        amount || 0,
        prepared_by || '',
        prepared_date || null,
        reviewed_by || '',
        reviewed_date || null,
        payment_type || null
      ]
    );

    const io = req.app.get('io');
    io?.emit('checklistUpdated', {
      company_id,
      item_type,
      action: 'add'
    });

    res.json({ success: true, header_id });
  } catch (err) {
    console.error('DB error (POST /monthly-tax-checklists):', err);
    res.status(500).json({ error: 'Database error', detail: err?.message });
  }
});

// 📌 DELETE: ลบ checklist รายการเดียว
router.delete('/', authenticateToken, async (req, res) => {
  const { company_id, item_type, month: monthStr } = req.body;
  try {
    const [yearStr, monthNumStr] = (monthStr || '').split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthNumStr, 10);

    if (!company_id || !item_type || !year || !month) {
      return res.status(400).json({ error: 'Missing or invalid fields' });
    }

    const [[header]] = await db.promise().query(
      `SELECT id FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ?`,
      [company_id, year, month]
    );

    if (!header) {
      return res.status(404).json({ error: 'Header not found' });
    }

    await db.promise().query(
      `DELETE FROM monthly_tax_checklists WHERE header_id = ? AND item_type = ?`,
      [header.id, item_type]
    );

    const io = req.app.get('io');
    io?.emit('checklistUpdated', {
      company_id,
      item_type,
      action: 'remove'
    });

    res.json({ message: 'Deleted' });
  } catch (err) {
    console.error('DB error (DELETE /monthly-tax-checklists):', err);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// 📌 GET: headers ของบริษัท (ประวัติเดือน/ปี)
router.get('/headers/:company_id', authenticateToken, async (req, res) => {
  const { company_id } = req.params;
  try {
    const [rows] = await db.promise().query(
      `
      SELECT id AS header_id, year, month, invoice_by
      FROM monthly_tax_headers
      WHERE company_id = ?
      ORDER BY year DESC, month DESC
      `,
      [company_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('DB error (GET /monthly-tax-checklists/headers/:company_id):', err);
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
