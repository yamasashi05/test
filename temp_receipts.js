const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const { generateReceiptNo } = require('../utils/sequenceGenerator');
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
// Company-specific numbering only (per doc_type, per company, per month)
const generateReceiptRef = async (receipt_type, companyId, teamId) => {
    if (!companyId || !teamId) {
        throw new Error('company_id and team_id are required for receipt numbering');
    }

    return await generateReceiptNo(companyId, teamId, receipt_type);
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
        receipt_note,
        receipt_type   // <---- รับค่ามาจาก client
    } = req.body;

    const created_by = req.user.id;

    try {
        if (!invoice_id) {
            return res.status(400).json({ error: 'invoice_id is required' });
        }
        // Get company_id from the invoice/quotation
        const [invoiceRows] = await db.promise().query(
            'SELECT id, company_id, team_id, vat, vat_percent FROM quotations WHERE id = ? LIMIT 1',
            [invoice_id]
        );

        if (invoiceRows.length === 0) {
            return res.status(404).json({ error: 'ไม่พบใบแจ้งหนี้ที่ระบุ' });
        }

        const {company_id, team_id} = invoiceRows[0];

        // Determine whether invoice has VAT (fallback to items if needed)
        let hasVat = Number(invoiceRows[0].vat || 0) > 0 || Number(invoiceRows[0].vat_percent || 0) > 0;
        // Also detect mixed VAT status at item level (some items with VAT, some without)
        let isMixedVatItems = false;
        {
            const [mixRows] = await db.promise().query(
                `SELECT 
                    COUNT(*) AS cnt_all,
                    SUM(CASE WHEN COALESCE(item_vat_percent,0) > 0 THEN 1 ELSE 0 END) AS cnt_vat,
                    SUM(CASE WHEN COALESCE(item_vat_percent,0) = 0 THEN 1 ELSE 0 END) AS cnt_no_vat
                 FROM quotation_items WHERE quotation_id = ?`,
                [invoice_id]
            );
            const mr = mixRows && mixRows[0] ? mixRows[0] : { cnt_all: 0, cnt_vat: 0, cnt_no_vat: 0 };
            if (!hasVat) {
                hasVat = Number(mr.cnt_vat || 0) > 0; // fallback to item-level VAT presence
            }
            isMixedVatItems = Number(mr.cnt_all || 0) >= 2 && Number(mr.cnt_vat || 0) > 0 && Number(mr.cnt_no_vat || 0) > 0;
        }

        // Always auto-select and ensure creation of the correct pair based on VAT
        // If mixed VAT across items (>=2 items with both VAT and non-VAT), create all three
        const baseTypes = isMixedVatItems ? ['RI', 'RE', 'TAX'] : (hasVat ? ['RI', 'TAX'] : ['RI', 'RE']);
        // Skip types already created for this invoice
        const [existing] = await db.promise().query(
            'SELECT DISTINCT receipt_type FROM receipts WHERE invoice_id = ?',
            [invoice_id]
        );
        const existingSet = new Set(existing.map(r => r.receipt_type));
        const typesToCreate = baseTypes.filter(t => !existingSet.has(t));

        if (typesToCreate.length === 0) {
            return res.json({ success: true, created: [] });
        }

        const connection = await db.promise().getConnection();
        try {
            await connection.beginTransaction();
            const created = [];
            for (const t of typesToCreate) {
                const receipt_ref = await generateReceiptRef(t, company_id, team_id);
                const sql = `
                    INSERT INTO receipts
                    (invoice_id, company_id, team_id, receipt_ref, receipt_type, receipt_date, payment_method, bank_account, amount, payment_date, attachment, receipt_note, created_by)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `;
                const [result] = await connection.query(sql, [
                    invoice_id,
                    company_id,
                    team_id,
                    receipt_ref,
                    t,
                    toThaiDateOnly(receipt_date),
                    payment_method,
                    bank_account,
                    amount,
                    toThaiDateOnly(payment_date),
                    req.file ? req.file.path : null,
                    receipt_note,
                    created_by
                ]);
                created.push({ id: result.insertId, receipt_ref, receipt_type: t });
            }
            await connection.commit();
            connection.release();
            return res.json({ success: true, created });
        } catch (e) {
            // rollback and rethrow
            try { await connection.rollback(); } catch(_) {}
            try { connection.release(); } catch(_) {}
            throw e;
        }
        // Manual single-type creation path is no longer used because we always auto-create the correct pair above.
        // Keeping old logic removed to enforce consistent RI+TAX or RI+RE behavior.
    } catch (err) {
        console.error('Insert receipt error:', err);  // already here
        res.status(500).json({
            error: 'ไม่สามารถบันทึกใบเสร็จได้',
            detail: err.message,
            stack: err.stack,  // <---- add this temporarily
            body: req.body,    // <---- log input
            file: req.file     // <---- log file info
        });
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

// module.exports = router;
// ✏️ PUT: อัปเดต
router.put('/:id', authenticateToken, upload.single('attachment'), async (req, res) => {
    const { id } = req.params;
    const {
        receipt_date,
        payment_method,
        bank_account,
        amount,
        payment_date,
        receipt_note,
        receipt_type = 'RE'
    } = req.body;

    try {
        const [rows] = await db.promise().query(
            `UPDATE receipts SET receipt_date=?, payment_method=?, bank_account=?, amount=?, payment_date=?, receipt_note=?, receipt_type=?${req.file ? ', attachment=?' : ''} WHERE id=?`,
            req.file
                ? [
                    toThaiDateOnly(receipt_date),
                    payment_method,
                    bank_account,
                    amount,
                    toThaiDateOnly(payment_date),
                    receipt_note,
                    receipt_type,
                    req.file.path,
                    id
                ]
                : [
                    toThaiDateOnly(receipt_date),
                    payment_method,
                    bank_account,
                    amount,
                    toThaiDateOnly(payment_date),
                    receipt_note,
                    receipt_type,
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


// routes/receipt.js
router.get('/by-invoice/:id', async (req, res) => {
  const { id } = req.params;
  const sql = `
    SELECT 
      r.*, 
      q.quotation_no, q.quotation_date, q.customer_name, q.customer_address, q.customer_tax_id,
      q.subtotal, q.discount, q.vat, q.vat_percent, q.total, q.withholding_percent, q.withholding_amount,
      q.notes, q.project_name, q.sales_person
    FROM 
      receipts r
    LEFT JOIN 
      quotations q ON r.invoice_id = q.id
    WHERE 
      r.invoice_id = ?
    ORDER BY r.id DESC
    LIMIT 1
  `;
  const [rows] = await db.promise().query(sql, [id]);
  console.log("SQL result:", rows);
  if (!rows.length) return res.status(404).json({ error: "ไม่พบใบเสร็จ" });
  res.json({ receipt: rows[0] });
});




module.exports = router;

