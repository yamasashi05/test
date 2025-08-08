const express = require('express');
const router = express.Router();
const db = require('../db'); // แก้ path ให้ตรงกับโปรเจกต์คุณ

// 1. สรุปใบเสนอราคา (ยอด, จำนวน)
router.get('/quotations/summary', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    let sql = `
      SELECT COUNT(*) AS count, COALESCE(SUM(total),0) AS total_amount
      FROM quotations
      WHERE status != 'cancelled'
      ${year ? 'AND YEAR(quotation_date) = ?' : ''}
      ${company_id ? 'AND company_id = ?' : ''}
      ${team_id ? 'AND team_id = ?' : ''}
    `;
    let params = [];
    if (year) params.push(year);
    if (company_id) params.push(company_id);
    if (team_id) params.push(team_id);
    const [rows] = await db.promise().query(sql, params);
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. ใบเสนอราคาพ้นกำหนด
router.get('/quotations/expired', async (req, res) => {
  try {
    const { today = new Date().toISOString().slice(0,10) } = req.query;
    const [rows] = await db.promise().query(
      `SELECT id, quotation_no, quotation_date, customer_name, total, expire_date
       FROM quotations
       WHERE expire_date < ? AND status != 'cancelled'`,
      [today]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. ใบเสนอราคาที่มีใบแจ้งหนี้แล้ว
router.get('/quotations/invoiced', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT id, quotation_no, customer_name, total, invoice_ref, invoice_date
       FROM quotations
       WHERE invoice_ref IS NOT NULL AND invoice_ref != '' OR is_invoice=1`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. ใบเสนอราคาที่ยังไม่มีใบแจ้งหนี้
router.get('/quotations/no-invoice', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT id, quotation_no, customer_name, total
       FROM quotations
       WHERE (invoice_ref IS NULL OR invoice_ref='') AND is_invoice=0`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. สรุปใบแจ้งหนี้ (ยอด, จำนวน)
router.get('/invoices/summary', async (req, res) => {
  try {
    const { year } = req.query;
    const [rows] = await db.promise().query(
      `SELECT COUNT(*) AS count, COALESCE(SUM(total),0) AS total_amount
       FROM quotations
       WHERE is_invoice=1 AND status != 'cancelled'
       ${year ? 'AND YEAR(invoice_date) = ?' : ''}`,
      year ? [year] : []
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. ใบแจ้งหนี้ที่รับชำระแล้ว
router.get('/invoices/paid', async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT q.id, q.invoice_ref, q.invoice_date, q.customer_name, q.total, r.receipt_ref, r.amount as receipt_amount
      FROM quotations q
      JOIN receipts r ON r.invoice_id = q.id
      WHERE q.is_invoice=1 AND q.status != 'cancelled'
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. ใบแจ้งหนี้ที่ยังไม่รับชำระ
router.get('/invoices/unpaid', async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT q.id, q.invoice_ref, q.invoice_date, q.customer_name, q.total
      FROM quotations q
      WHERE q.is_invoice=1 AND q.status != 'cancelled'
      AND NOT EXISTS (SELECT 1 FROM receipts r WHERE r.invoice_id = q.id)
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. ใบแจ้งหนี้ที่พ้นกำหนดชำระ
router.get('/invoices/overdue', async (req, res) => {
  try {
    const { today = new Date().toISOString().slice(0,10) } = req.query;
    const [rows] = await db.promise().query(`
      SELECT id, invoice_ref, customer_name, due_date, total
      FROM quotations
      WHERE is_invoice=1 AND due_date < ? AND status != 'cancelled'
      AND NOT EXISTS (SELECT 1 FROM receipts r WHERE r.invoice_id = quotations.id)
    `, [today]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9. สรุปใบเสร็จ
router.get('/receipts/summary', async (req, res) => {
  try {
    const { year } = req.query;
    const [rows] = await db.promise().query(
      `SELECT COUNT(*) AS count, COALESCE(SUM(amount),0) AS total_amount
       FROM receipts
       ${year ? 'WHERE YEAR(receipt_date) = ?' : ''}`,
      year ? [year] : []
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10. สินค้าที่ใช้บ่อยที่สุด (Top 5)
router.get('/products/top', async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT product_code, description, SUM(quantity) as total_qty, COUNT(*) as count
      FROM quotation_items
      GROUP BY product_code, description
      ORDER BY total_qty DESC
      LIMIT 5
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11. ลูกค้าที่ซื้อเยอะสุด (Top 5)
router.get('/customers/top', async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT customer_name, COUNT(*) as count, SUM(total) as total_amount
      FROM quotations
      WHERE status != 'cancelled'
      GROUP BY customer_name
      ORDER BY total_amount DESC
      LIMIT 5
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 12. สินค้าหรือบริการที่ทำรายได้สูงสุด (Top 5)
router.get('/products/highest-revenue', async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT product_code, description, SUM(total) as total_revenue
      FROM quotation_items
      GROUP BY product_code, description
      ORDER BY total_revenue DESC
      LIMIT 5
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 13. ลูกหนี้ที่ต้องติดตาม (Overdue + ไม่ชำระ)
router.get('/customers/overdue', async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT customer_name, SUM(q.total) as overdue_amount, COUNT(*) as overdue_invoices
      FROM quotations q
      WHERE q.is_invoice=1 AND q.status != 'cancelled' AND q.due_date < CURDATE()
      AND NOT EXISTS (SELECT 1 FROM receipts r WHERE r.invoice_id = q.id)
      GROUP BY customer_name
      ORDER BY overdue_amount DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 14. รายงานสรุปรายเดือน
router.get('/monthly-summary', async (req, res) => {
  try {
    const { year } = req.query;
    const [rows] = await db.promise().query(`
      SELECT 
        MONTH(quotation_date) as month, 
        COUNT(*) as quotations_count, 
        SUM(total) as quotations_total,
        SUM(CASE WHEN is_invoice=1 THEN total ELSE 0 END) as invoices_total,
        SUM(CASE WHEN is_invoice=1 THEN 1 ELSE 0 END) as invoices_count
      FROM quotations
      WHERE YEAR(quotation_date) = ?
      GROUP BY MONTH(quotation_date)
      ORDER BY month ASC
    `, [year]);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
