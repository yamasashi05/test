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
// 📌 สร้างเลขที่ใบเสร็จ: REYYMMxxx (เช่น RE2507001) - แยกตามบริษัท
function buildReceiptPrefix(receipt_type = 'RE', date = new Date()) {
  const yy = ('' + date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return { prefix: `${receipt_type}${yy}${mm}`, yymm: `${yy}${mm}` };
}

// สร้าง/จองเลขลำดับรายเดือน-รายบริษัทแบบ atomic ผ่านตาราง seq_company_month สำหรับใบเสร็จ
async function nextCompanyMonthlySeqReceipt(connection, companyId, receipt_type = 'RE') {
  const { yymm } = buildReceiptPrefix(receipt_type);

  await connection.beginTransaction();
  try {
    // ensure row
    await connection.query(
      `INSERT INTO seq_company_month (doc_type, company_id, yymm, current)
       VALUES (?, ?, ?, 0)
       ON DUPLICATE KEY UPDATE current = current`,
      [receipt_type, companyId, yymm]
    );

    // atomic increment
    await connection.query(
      `UPDATE seq_company_month
         SET current = LAST_INSERT_ID(current + 1)
       WHERE doc_type = ? AND company_id = ? AND yymm = ?`,
      [receipt_type, companyId, yymm]
    );

    const [[row]] = await connection.query(`SELECT LAST_INSERT_ID() AS seq`);
    await connection.commit();
    return { seq: row.seq, yymm };
  } catch (e) {
    await connection.rollback();
    throw e;
  }
}

// ได้เลขใบเสร็จแบบแยกตามบริษัท: REYYMM + running (001…)
async function generateReceiptRefPerCompany(connection, companyId, receipt_type = 'RE') {
  const { prefix } = buildReceiptPrefix(receipt_type);
  const { seq } = await nextCompanyMonthlySeqReceipt(connection, companyId, receipt_type);
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

// Company-specific numbering only (per doc_type, per company, per month)
const generateReceiptRef = async (receipt_type = 'RE', companyId) => {
    if (!companyId) {
        throw new Error('company_id is required for receipt numbering');
    }

    const pool = db.promise();
    const connection = await pool.getConnection();
    try {
        return await generateReceiptRefPerCompany(connection, companyId, receipt_type);
    } finally {
        connection.release();
    }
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
        receipt_type = 'RE'   // <---- รับค่ามาจาก client
    } = req.body;

    const created_by = req.user.id;

    try {
        if (!invoice_id) {
            return res.status(400).json({ error: 'invoice_id is required' });
        }
        // Get company_id from the invoice/quotation
        const [invoiceRows] = await db.promise().query(
            'SELECT company_id FROM quotations WHERE id = ?',
            [invoice_id]
        );

        if (invoiceRows.length === 0) {
            return res.status(404).json({ error: 'ไม่พบใบแจ้งหนี้ที่ระบุ' });
        }

        const company_id = invoiceRows[0].company_id;
        const receipt_ref = await generateReceiptRef(receipt_type, company_id); // ใช้ prefix ตามประเภทและบริษัท

        const sql = `
        INSERT INTO receipts
        (invoice_id, receipt_ref, receipt_type, receipt_date, payment_method, bank_account, amount, payment_date, attachment, receipt_note, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const [result] = await db.promise().query(sql, [
            invoice_id,
            receipt_ref,
            receipt_type, // <--- เพิ่มเข้า insert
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
        res.status(500).json({ error: 'ไม่สามารถบันทึกใบเสร็จได้', detail: err.message });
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
