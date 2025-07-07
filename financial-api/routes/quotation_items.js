// routes/quotation_items.js
const express = require('express');
const router = express.Router();
const db = require('../db');

// ✅ GET: รายการสินค้าทั้งหมดในใบเสนอราคา
router.get('/quotations/:id/items', async (req, res) => {
  const quotation_id = req.params.id;
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM quotation_items WHERE quotation_id = ?`,
      [quotation_id]
    );
    res.json(rows);
  } catch (err) {
    console.error('GET items failed', err);
    res.status(500).json({ error: 'get items failed' });
  }
});

// ✅ POST: เพิ่มรายการสินค้า
router.post('/quotations/:id/items', async (req, res) => {
  const quotation_id = req.params.id;
  const { product_code, description, quantity = 1, unit_price = 0.00 } = req.body;
  try {
    await db.promise().query(
      `INSERT INTO quotation_items (quotation_id, product_code, description, quantity, unit_price) 
       VALUES (?, ?, ?, ?, ?)`,
      [quotation_id, product_code, description, quantity, unit_price]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('POST item failed', err);
    res.status(500).json({ error: 'add item failed' });
  }
});

// ✅ PUT: แก้ไขรายการสินค้า
router.put('/quotation-items/:item_id', async (req, res) => {
  const item_id = req.params.item_id;
  const { product_code, description, quantity, unit_price } = req.body;
  try {
    await db.promise().query(
      `UPDATE quotation_items 
       SET product_code=?, description=?, quantity=?, unit_price=? 
       WHERE id=?`,
      [product_code, description, quantity, unit_price, item_id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('PUT item failed', err);
    res.status(500).json({ error: 'update item failed' });
  }
});

// ✅ DELETE: ลบรายการสินค้า
router.delete('/quotation-items/:item_id', async (req, res) => {
  const item_id = req.params.item_id;
  try {
    await db.promise().query(
      `DELETE FROM quotation_items WHERE id = ?`,
      [item_id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE item failed', err);
    res.status(500).json({ error: 'delete item failed' });
  }
});

module.exports = router;
