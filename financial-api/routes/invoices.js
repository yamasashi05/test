const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// 🔧 ฟังก์ชันตัดเวลาออกให้เหลือ YYYY-MM-DD
const toDateOnly = (dateStr) => {
    if (!dateStr) return null;
    return dateStr.slice(0, 10); // '2025-07-14T17:00:00.000Z' → '2025-07-14'
};

// 📥 PUT: อัปเดตใบแจ้งหนี้
router.put('/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const {
        invoice_date,
        due_date,
        payment_method,
        wht_mode,
        wht_value
    } = req.body;

    try {
        const dateOnlyInvoice = toDateOnly(invoice_date);
        const dateOnlyDue = toDateOnly(due_date);

        // 🔍 ดึง subtotal จากใบเสนอราคา
        const [[quotation]] = await db.promise().query(
            'SELECT subtotal FROM quotations WHERE id = ?',
            [id]
        );
        const subtotal = parseFloat(quotation?.subtotal || 0);

        let withholding_percent = 0;
        let withholding_amount = 0;

        if (wht_mode === 'percent') {
            withholding_percent = parseFloat(wht_value || 0);
            withholding_amount = (subtotal * withholding_percent) / 100;
        } else if (wht_mode === 'amount') {
            withholding_amount = parseFloat(wht_value || 0);
        }

        const sql = `
      UPDATE quotations
      SET 
        invoice_date = ?,
        due_date = ?,
        payment_method = ?,
        wht_mode = ?,
        withholding_percent = ?,
        withholding_amount = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `;

        await db.promise().query(sql, [
            dateOnlyInvoice,
            dateOnlyDue,
            payment_method,
            wht_mode,
            withholding_percent,
            withholding_amount,
            id
        ]);

        res.json({
            success: true,
            message: 'อัปเดตใบแจ้งหนี้สำเร็จ',
            calculated: {
                subtotal,
                withholding_percent,
                withholding_amount
            }
        });
    } catch (err) {
        console.error('Invoice update error:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการอัปเดตใบแจ้งหนี้' });
    }
});



// 📤 GET: ดึงข้อมูลใบแจ้งหนี้
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const [rows] = await db.promise().query('SELECT * FROM quotations WHERE id = ?', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'ไม่พบข้อมูลใบเสนอราคา' });

    const result = rows[0];

    const formatDate = (date) =>
      date instanceof Date ? date.toLocaleDateString('sv-SE') : null;

    result.invoice_date = formatDate(result.invoice_date);
    result.due_date = formatDate(result.due_date);

    res.json(result);
  } catch (err) {
    console.error('Fetch invoice error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึงข้อมูลใบแจ้งหนี้' });
  }
});

module.exports = router;
