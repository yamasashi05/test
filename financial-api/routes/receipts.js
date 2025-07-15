const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
// 🔸 Multer สำหรับแนบไฟล์
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = 'uploads/receipts';
        fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e6);
        cb(null, unique + path.extname(file.originalname));
    }
});
const upload = multer({ storage });

const toThaiDateOnly = (dateStr) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const thTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
    return thTime.toISOString().split('T')[0];
};
// ⏰ ช่วยสร้างเลขใบเสร็จแบบ REYYMMDDxxx
// 📌 สร้างเลขที่ใบเสร็จ: REYYMMxxx (เช่น RE2507001)
const generateReceiptRef = async () => {
    const now = new Date();
    const thaiYear = now.getFullYear();
    const yy = ('' + thaiYear).slice(-2); // 2 หลักท้ายของ พ.ศ.
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `RE${yy}${mm}`;

    // 🔍 ตรวจสอบเลขล่าสุดของเดือนนั้น
    const [rows] = await db.promise().query(
        'SELECT receipt_ref FROM receipts WHERE receipt_ref LIKE ? ORDER BY receipt_ref DESC LIMIT 1',
        [`${prefix}%`]
    );

    let nextNumber = 1;
    if (rows.length > 0) {
        const lastRef = rows[0].receipt_ref;
        const lastNumber = parseInt(lastRef.slice(-3)); // xxx
        nextNumber = lastNumber + 1;
    }

    const suffix = String(nextNumber).padStart(3, '0');
    return `${prefix}${suffix}`; // EX: RE2507001
};


// 📥 POST: สร้างใบเสร็จ
router.post('/', authenticateToken, upload.single('attachment'), async (req, res) => {
    const {
        invoice_id,
        receipt_date,
        payment_method,
        bank_account,
        amount,
        payment_date,
        receipt_note
    } = req.body;

    const receipt_ref = await generateReceiptRef(); // 👈 เปลี่ยนจาก Date.now()
    const created_by = req.user.id;

    try {
        const sql = `
      INSERT INTO receipts
      (invoice_id, receipt_ref, receipt_date, payment_method, bank_account, amount, payment_date, attachment, receipt_note, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

        const [result] = await db.promise().query(sql, [
            invoice_id,
            receipt_ref,
            toThaiDateOnly(receipt_date),
            payment_method,
            bank_account,
            amount,
            toThaiDateOnly(payment_date),
            req.file ? req.file.path : null,
            receipt_note,
            created_by
        ]);

        res.json({ success: true, id: result.insertId, receipt_ref });
    } catch (err) {
        console.error('Insert receipt error:', err);
        res.status(500).json({ error: 'ไม่สามารถบันทึกใบเสร็จได้' });
    }
});

// 📤 GET: ทั้งหมด (เลือกตาม invoice_id ได้)
router.get('/', authenticateToken, async (req, res) => {
    const { invoice_id } = req.query;

    try {
        let sql = 'SELECT * FROM receipts WHERE 1=1';
        const params = [];

        if (invoice_id) {
            sql += ' AND invoice_id = ?';
            params.push(invoice_id);
        }

        const [rows] = await db.promise().query(sql, params);
        res.json(rows);
    } catch (err) {
        console.error('Get receipts error:', err);
        res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลใบเสร็จได้' });
    }
});

// routes/receipts.js
router.get('/table', authenticateToken, async (req, res) => {
  const { team_id, company_id, limit = 100 } = req.query;

  try {
    const [rows] = await db.promise().query(
      `SELECT 
         r.*, 
         q.customer_name, 
         q.description,
         q.invoice_ref, 
         q.subtotal, 
         q.total, 
         q.invoice_date
       FROM receipts r
       LEFT JOIN quotations q ON r.invoice_id = q.id
       WHERE q.team_id = ? AND q.company_id = ?
       ORDER BY r.receipt_date DESC
       LIMIT ?`,
      [team_id, company_id, parseInt(limit)]
    );
    res.json({ data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลใบเสร็จได้' });
  }
});


// 🔍 GET: ใบเสร็จเดียว
router.get('/:id', authenticateToken, async (req, res) => {
    try {
        const [rows] = await db.promise().query('SELECT * FROM receipts WHERE id = ?', [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ error: 'ไม่พบใบเสร็จ' });
        res.json(rows[0]);
    } catch (err) {
        console.error('Get receipt error:', err);
        res.status(500).json({ error: 'ไม่สามารถดึงใบเสร็จได้' });
    }
});

// ✅ ฟังก์ชันแปลงวันที่ให้เป็นเวลาไทย (YYYY-MM-DD)
const adjustToThaiDateOnly = (dateStr) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const th = new Date(date.getTime() + 7 * 60 * 60 * 1000);
    return th.toISOString().split('T')[0];
};

// ✅ GET /api/receipts/invoice/:invoiceId → ดึงใบเสร็จทั้งหมดของ invoice_id นั้น
router.get('/invoice/:invoiceId', authenticateToken, async (req, res) => {
    const { invoiceId } = req.params;

    try {
        const [rows] = await db.promise().query(
            'SELECT * FROM receipts WHERE invoice_id = ? ORDER BY receipt_date ASC, id ASC',
            [invoiceId]
        );

        // ✅ ปรับวันที่ให้เป็นเวลาไทย
        const adjustedRows = rows.map(row => ({
            ...row,
            receipt_date: adjustToThaiDateOnly(row.receipt_date),
            payment_date: adjustToThaiDateOnly(row.payment_date),
        }));

        res.json(adjustedRows);
    } catch (err) {
        console.error('❌ Error fetching receipts by invoice_id:', err);
        res.status(500).json({ error: 'ไม่สามารถดึงข้อมูลใบเสร็จได้' });
    }
});

module.exports = router;
// ✏️ PUT: อัปเดต
router.put('/:id', authenticateToken, upload.single('attachment'), async (req, res) => {
    const { id } = req.params;
    const {
        receipt_date,
        payment_method,
        bank_account,
        amount,
        payment_date,
        receipt_note
    } = req.body;

    try {
        const [rows] = await db.promise().query(
            `UPDATE receipts SET receipt_date=?, payment_method=?, bank_account=?, amount=?, payment_date=?, receipt_note=?${req.file ? ', attachment=?' : ''} WHERE id=?`,
            req.file
                ? [
                    toThaiDateOnly(receipt_date),
                    payment_method,
                    bank_account,
                    amount,
                    toThaiDateOnly(payment_date),
                    receipt_note,
                    req.file.path, // เปลี่ยนเป็น path ไม่ใช่แค่ filename
                    id
                ]
                : [
                    toThaiDateOnly(receipt_date),
                    payment_method,
                    bank_account,
                    amount,
                    toThaiDateOnly(payment_date),
                    receipt_note,
                    id
                ]
        );

        res.json({ message: 'updated' });
    } catch (err) {
        console.error('Update RE error:', err);
        res.status(500).json({ error: 'Update failed' });
    }
});


// ❌ DELETE
router.delete('/:id', authenticateToken, async (req, res) => {
    const { id } = req.params;
    try {
        await db.promise().query('DELETE FROM receipts WHERE id = ?', [id]);
        res.json({ message: 'deleted' });
    } catch (err) {
        console.error('Delete RE error:', err);
        res.status(500).json({ error: 'Delete failed' });
    }
});


module.exports = router;
