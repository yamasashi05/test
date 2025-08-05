const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// 📥 POST: เพิ่ม receipt item หลายรายการใน 1 receipt
router.post('/', authenticateToken, async (req, res) => {
  const { receipt_id, items } = req.body;
  // items = [{ quotation_item_id, amount, note }]
  if (!receipt_id || !Array.isArray(items)) {
    return res.status(400).json({ error: 'ข้อมูลไม่ครบ' });
  }
  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();
    // ลบรายการเดิมทั้งหมด (ถ้าจะแก้ไข receipt เดิม)
    await connection.query('DELETE FROM receipt_items WHERE receipt_id = ?', [receipt_id]);
    // ใส่ใหม่ทั้งหมด
    for (const item of items) {
      await connection.query(
        `INSERT INTO receipt_items (receipt_id, quotation_item_id, amount, note)
         VALUES (?, ?, ?, ?)`,
        [receipt_id, item.quotation_item_id, item.amount, item.note || null]
      );
    }
    await connection.commit();
    res.json({ success: true });
  } catch (err) {
    await connection.rollback();
    console.error('Error saving receipt items:', err);
    res.status(500).json({ error: 'บันทึกรายการสินค้าล้มเหลว' });
  } finally {
    connection.release();
  }
});

// 📤 GET: ดึงรายการสินค้า (รวมข้อมูลสินค้า) ของใบเสร็จนี้
router.get('/by-receipt/:receipt_id', authenticateToken, async (req, res) => {
  const { receipt_id } = req.params;
  try {
    const [rows] = await db.promise().query(
      `SELECT ri.*, qi.description, qi.unit_price, qi.quantity
         FROM receipt_items ri
         LEFT JOIN quotation_items qi ON ri.quotation_item_id = qi.id
         WHERE ri.receipt_id = ?`,
      [receipt_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('Error getting receipt items:', err);
    res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลได้' });
  }
});

// 📤 GET: ดึงยอดที่จ่ายไปแล้วทั้งหมด (ในทุกใบเสร็จ) ของสินค้าแต่ละชิ้นใน invoice
// ใช้สำหรับแสดงยอดคงเหลือต่อสินค้า
router.get('/by-invoice/:invoice_id', authenticateToken, async (req, res) => {
  const { invoice_id } = req.params;
  try {
    const [rows] = await db.promise().query(
      `SELECT
         ri.quotation_item_id,
         SUM(ri.amount) AS total_paid,
         qi.description,
         qi.unit_price,
         qi.quantity
       FROM receipt_items ri
       LEFT JOIN receipts r ON ri.receipt_id = r.id
       LEFT JOIN quotation_items qi ON ri.quotation_item_id = qi.id
       WHERE r.invoice_id = ?
       GROUP BY ri.quotation_item_id`,
      [invoice_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('Error getting paid by item:', err);
    res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลยอดจ่ายได้' });
  }
});

// 📤 GET: ดึง receipt_items ทั้งหมด (option สำหรับ admin)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      `SELECT ri.*, qi.description
         FROM receipt_items ri
         LEFT JOIN quotation_items qi ON ri.quotation_item_id = qi.id`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลทั้งหมดได้' });
  }
});

// ❌ DELETE: ลบ receipt item เดียว
router.delete('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    await db.promise().query('DELETE FROM receipt_items WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'ลบไม่สำเร็จ' });
  }
});

module.exports = router;
