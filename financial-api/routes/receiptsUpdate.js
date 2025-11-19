const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const { generateReceiptNo } = require('../utils/sequenceGenerator');
const { ensureReceiptsForInvoice } = require('../services/receiptsService');
const mailer = require('../utils/mailer');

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

// In-memory uploader for email attachments (separate from disk uploads)
const emailStorage = multer.memoryStorage();
function emailFileFilter(_req, _file, cb) { cb(null, true); }
const emailUpload = multer({
  storage: emailStorage,
  fileFilter: emailFileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 12 }
});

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
  try {
    const {
      invoice_id,
      receipt_date,
      payment_method,
      bank_account,
      amount,
      payment_date,
      receipt_note
    } = req.body;

    if (!invoice_id) {
      return res.status(400).json({ error: 'invoice_id is required' });
    }

    const result = await ensureReceiptsForInvoice(Number(invoice_id), {
      userId: req.user.id,
      receiptDate: receipt_date,
      paymentDate: payment_date,
      amount: amount,
      paymentMethod: payment_method,
      bankAccount: bank_account,
      note: receipt_note,
      attachmentPath: req.file ? req.file.path : null
    });

    return res.json({ success: true, created: result.created });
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


// 🔍 GET: ใบเสร็จเดียว (สาธารณะ: เฉพาะการดู)
router.get('/public/:id', async (req, res) => {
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

// ✅ GET /api/receipts/public/invoice/:invoiceId → ดึงใบเสร็จทั้งหมดของ invoice_id นั้น (สาธารณะ: เฉพาะการดู)
router.get('/public/invoice/:invoiceId', async (req, res) => {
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

// 🔍 GET: ใบเสร็จเดียว (กันสิทธิ์)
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

// ✅ GET /api/receipts/invoice/:invoiceId → ดึงใบเสร็จทั้งหมดของ invoice_id นั้น (กันสิทธิ์)
router.get('/invoice/:invoiceId', authenticateToken, async (req, res) => {
    const { invoiceId } = req.params;

    try {
        const [rows] = await db.promise().query(
            'SELECT * FROM receipts WHERE invoice_id = ? ORDER BY receipt_date ASC, id ASC',
            [invoiceId]
        );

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
// ✏️ PUT: อัปเดตใบเสร็จ (รองรับ JSON หรือ multipart + แนบไฟล์)
router.put('/:id', authenticateToken, upload.single('attachment'), async (req, res) => {
  const { id } = req.params;
  const {
    receipt_date,
    payment_method,
    bank_account,
    amount,
    payment_date,
    receipt_note,
    receipt_type,
    receipt_ref,
    regenerate_ref,
    regenerateRef,
    remove_attachment,
    removeAttachment
  } = req.body || {};

  const connection = await db.promise().getConnection();
  const shouldRemoveAttachment =
    String(remove_attachment ?? removeAttachment ?? '').toLowerCase() === 'true';

  try {
    const [[existing]] = await connection.query('SELECT * FROM receipts WHERE id = ?', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Receipt not found' });
    }

    const updates = [];
    const params = [];
    const attachmentCleanupTargets = [];

    if (receipt_date !== undefined) {
      updates.push('receipt_date = ?');
      params.push(toThaiDateOnly(receipt_date));
    }

    if (payment_method !== undefined) {
      updates.push('payment_method = ?');
      params.push(payment_method || null);
    }

    if (bank_account !== undefined) {
      updates.push('bank_account = ?');
      params.push(bank_account || null);
    }

    if (amount !== undefined) {
      const normalizedAmount =
        amount === '' || amount === null || typeof amount === 'undefined'
          ? null
          : Number(amount);
      if (normalizedAmount !== null && !Number.isFinite(normalizedAmount)) {
        return res.status(400).json({ error: 'Amount must be a valid number' });
      }
      updates.push('amount = ?');
      params.push(normalizedAmount);
    }

    if (payment_date !== undefined) {
      updates.push('payment_date = ?');
      params.push(toThaiDateOnly(payment_date));
    }

    if (receipt_note !== undefined) {
      updates.push('receipt_note = ?');
      params.push(receipt_note || null);
    }

    let nextReceiptType = existing.receipt_type;
    if (receipt_type !== undefined) {
      updates.push('receipt_type = ?');
      params.push(receipt_type);
      nextReceiptType = receipt_type;
    }

    const requestRef = receipt_ref !== undefined ? receipt_ref : undefined;
    const wantsRegenerate =
      String(regenerate_ref ?? regenerateRef ?? '').toLowerCase() === 'true';

    if (requestRef !== undefined) {
      updates.push('receipt_ref = ?');
      params.push(requestRef || null);
    } else if (wantsRegenerate && nextReceiptType && existing.company_id && existing.team_id) {
      const newRef = await generateReceiptRef(nextReceiptType, existing.company_id, existing.team_id);
      updates.push('receipt_ref = ?');
      params.push(newRef);
    }

    if (req.file) {
      updates.push('attachment = ?');
      params.push(req.file.path);
      if (existing.attachment) {
        attachmentCleanupTargets.push(existing.attachment);
      }
    } else if (shouldRemoveAttachment) {
      updates.push('attachment = ?');
      params.push(null);
      if (existing.attachment) {
        attachmentCleanupTargets.push(existing.attachment);
      }
    }

    if (!updates.length) {
      return res.status(400).json({ error: 'No changes to apply' });
    }

    const sql = `UPDATE receipts SET ${updates.join(', ')} WHERE id = ?`;
    params.push(id);
    await connection.query(sql, params);

    const [[updated]] = await connection.query('SELECT * FROM receipts WHERE id = ?', [id]);

    res.json({ success: true, receipt: updated });

    attachmentCleanupTargets.forEach((filePath) => {
      fs.unlink(filePath, (err) => {
        if (err && err.code !== 'ENOENT') {
          console.warn('Attachment cleanup failed:', err.message);
        }
      });
    });
  } catch (err) {
    console.error('Update receipt error:', err);
    if (req.file?.path) {
      fs.unlink(req.file.path, (unlinkErr) => {
        if (unlinkErr && unlinkErr.code !== 'ENOENT') {
          console.warn('Uploaded attachment cleanup failed:', unlinkErr.message);
        }
      });
    }
    res.status(500).json({ error: 'Update failed', details: err.message });
  } finally {
    connection.release();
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

// POST /api/receipts/:id/email-preview
router.post('/:id/email-preview', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const connection = await db.promise().getConnection();

  try {
    // Load receipt
    const [[receipt]] = await connection.query(
      'SELECT * FROM receipts WHERE id = ?',
      [id]
    );
    if (!receipt) {
      return res.status(404).json({ error: 'Receipt not found' });
    }

    // Load invoice (quotation row with is_invoice = 1)
    const [[invoice]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [receipt.invoice_id]
    );
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found for this receipt' });
    }

    // Load customer + primary email
    const [[customerRow]] = await connection.query(
      `SELECT c.id, c.name, ce.email
       FROM customers c
       LEFT JOIN customer_emails ce ON ce.customer_id = c.id AND ce.is_primary = 1
       WHERE c.id = ?`,
      [invoice.customer_id]
    );
    if (!customerRow) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Load company
    const [[companyRow]] = await connection.query(
      'SELECT company_name, email, address, tax_id, tel, website, bank, account_name, account_id, qr_code \
       FROM sme_company WHERE id = ?',
      [invoice.company_id]
    );
    if (!companyRow) {
      return res.status(404).json({ error: 'Company not found' });
    }

    const gen = await mailer.generateWithGemini({
      docType: 'receipt',
      companyName: companyRow.company_name,
      customerName: customerRow.name,
      receiptRef: receipt.receipt_ref,
      receiptDate: receipt.receipt_date,
      paidAmount: receipt.amount,
      paymentMethod: receipt.payment_method,
      invoiceRef: invoice.invoice_ref,
      company: companyRow,
    });

    if (!gen) {
      return res.status(500).json({ error: 'Failed to generate email preview' });
    }

    res.json({ subject: gen.subject, body: gen.body });
  } catch (err) {
    console.error('❌ Email preview error (RECEIPT):', err.message);
    res.status(500).json({ error: 'Failed to generate preview', details: err.message });
  } finally {
    connection.release();
  }
});

// POST /api/receipts/:id/send-email
router.post(
  '/:id/send-email',
  authenticateToken,
  upload.fields([
    { name: 'receipt_pdf', maxCount: 1 },
    { name: 'attachments', maxCount: 10 },
  ]),
  async (req, res) => {
    const { id } = req.params;
    const connection = await db.promise().getConnection();

    try {
      // Load receipt
      const [[receipt]] = await connection.query(
        'SELECT * FROM receipts WHERE id = ?',
        [id]
      );
      if (!receipt) {
        return res.status(404).json({ error: 'Receipt not found' });
      }

      // Load invoice row
      const [[invoice]] = await connection.query(
        'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
        [receipt.invoice_id]
      );
      if (!invoice) {
        return res.status(404).json({ error: 'Invoice not found for this receipt' });
      }

      // Load customer (with primary email if any)
      const [[customerRow]] = await connection.query(
        `SELECT c.id, c.name, ce.email
        FROM customers c
        LEFT JOIN customer_emails ce ON ce.customer_id = c.id AND ce.is_primary = 1
        WHERE c.id = ?`,
        [invoice.customer_id]
      );
      if (!customerRow) {
        return res.status(404).json({ error: 'Customer not found' });
      }   

      const bodyTo = req.body.to ? String(req.body.to).trim() : '';
      const customerEmail = customerRow.email ? String(customerRow.email).trim() : '';

      // Company
      const [[companyRow]] = await connection.query(
        'SELECT company_name, email, address, tax_id, tel, website, bank, account_name, account_id, qr_code \
         FROM sme_company WHERE id = ?',
        [invoice.company_id]
      );
      if (!companyRow) {
        return res.status(404).json({ error: 'Company not found' });
      }

      // Items (from invoice)
      const [itemsRows] = await connection.query(
        'SELECT * FROM quotation_items WHERE quotation_id = ?',
        [invoice.id]
      );

      const targetEmail = bodyTo || customerEmail;
      if (!targetEmail) {
        return res.status(400).json({ error: 'No recipient email', code: 'NO_EMAIL', hint: 'Provide "to" in request body.' });
      }

      // Prepare attachments
      const attachments = [];
      const mainPdf = (req.files['receipt_pdf'] && req.files['receipt_pdf'][0]) || null;
      if (mainPdf) {
        attachments.push({
          filename: `${receipt.receipt_ref || 'receipt'}.pdf`,
          content: mainPdf.buffer,
          contentType: 'application/pdf',
        });
      }
      if (req.files['attachments']) {
        req.files['attachments'].forEach((file) => {
          attachments.push({
            filename: file.originalname || `attachment_${attachments.length + 1}`,
            content: file.buffer,
            contentType: file.mimetype || 'application/octet-stream',
          });
        });
      }

      const emailBody = req.body.body || '';
      const subject = req.body.subject || `Receipt ${receipt.receipt_ref}`;
      const cc = req.body.cc ? String(req.body.cc).trim() : '';
      const bcc = req.body.bcc ? String(req.body.bcc).trim() : '';

      await mailer.sendReceiptEmail({
        to: targetEmail,
        cc: cc || undefined,
        bcc: bcc || undefined,
        subject: subject,
        body: emailBody,
        quotation: invoice,
        company: companyRow,
        items: itemsRows,
        copyType: 'ต้นฉบับ',
        attachments,
      });

      res.json({ success: true, message: 'Receipt email sent' });
    } catch (err) {
      console.error('❌ Send receipt email error:', err.message);
      res.status(500).json({ error: 'Failed to send receipt email', details: err.message });
    } finally {
      connection.release();
    }
  }
);

module.exports = router;
