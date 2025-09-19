// routes/payment_receipts.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');
// routes/payment_receipts.js (เฉพาะส่วน POST /)
const authenticateToken = require('../middleware/authenticateToken');
const { ensureReceiptsForInvoice } = require('../services/receiptsService');
// ---------- Config: Upload ----------
const UPLOAD_DIR = path.join(__dirname, '../uploads/payment_receipts');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, `receipt-${unique}${path.extname(file.originalname)}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB/ไฟล์
  fileFilter: (req, file, cb) => {
    const ok = file.mimetype === 'application/pdf' || file.mimetype.startsWith('image/');
    cb(ok ? null : new Error('Invalid file type (pdf,image only)'), ok);
  }
});

// ---------- Helpers ----------
const toThaiDateOnly = (dateStr) => {
  if (!dateStr) return new Date().toISOString().split('T')[0];
  const d = new Date(dateStr);
  const th = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return th.toISOString().split('T')[0];
};

// ตรวจ header_id ต้องเป็นของ company_id เดียวกัน
async function assertHeaderMatchesCompany(conn, header_id, company_id) {
  const [rows] = await conn.query(
    'SELECT id, company_id FROM monthly_tax_headers WHERE id = ? LIMIT 1',
    [header_id]
  );
  if (!rows.length) throw new Error('Header not found');
  if (String(rows[0].company_id) !== String(company_id)) {
    throw new Error('header/company mismatch');
  }
}

// คืน path ที่ FE เปิดได้
const toPublicPath = (absPath) => {
  // เก็บเป็น path แบบเสิร์ฟได้จาก static: `/uploads/payment_receipts/filename.ext`
  const fname = path.basename(absPath);
  return `/uploads/payment_receipts/${fname}`;
};

router.post('/', authenticateToken, upload.array('files'), async (req, res) => {
  const conn = await db.promise().getConnection();
  try {
    const {
      company_id,
      header_id,
      amount_received,
      received_at,
      note,
      payment_method,   // <— รับเพิ่มได้จาก FE (optional)
      bank_account      // <— รับเพิ่มได้จาก FE (optional)
    } = req.body;

    const amount = Number(amount_received);
    if (!company_id || !header_id || !Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Missing or invalid data' });
    }

    // ตรวจ header ↔ company
    const [hdr] = await conn.query(
      'SELECT id, company_id, invoice_ref, invoice_id FROM monthly_tax_headers WHERE id = ? LIMIT 1',
      [header_id]
    );
    if (!hdr.length) return res.status(400).json({ error: 'Header not found' });
    if (String(hdr[0].company_id) !== String(company_id)) {
      return res.status(400).json({ error: 'header/company mismatch' });
    }

    // เก็บไฟล์
    const files = (req.files || []).map(f => `/uploads/payment_receipts/${path.basename(f.path)}`);
    const fileCsv = files.join(',') || null;

    const receivedDate = toThaiDateOnly(received_at || new Date());
    const created_by = req.user?.id || null;

    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO payment_receipts
        (company_id, header_id, amount_received, file_path, received_at, note, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [company_id, header_id, amount, fileCsv, receivedDate, note || null, created_by]
    );
    await conn.commit();

    // --- 🔗 Auto create receipts (RI/RE/TAX) ตาม invoice ของ header นี้ ---
    // 1) หา invoice_id
    let invoiceId = hdr[0].invoice_id || null;
    if (!invoiceId && hdr[0].invoice_ref) {
      const [q] = await db.promise().query(
        'SELECT id FROM quotations WHERE invoice_ref = ? LIMIT 1',
        [hdr[0].invoice_ref]
      );
      invoiceId = q.length ? q[0].id : null;
    }

    if (invoiceId) {
      try {
        await ensureReceiptsForInvoice(Number(invoiceId), {
          userId: created_by || 0,
          receiptDate: receivedDate,
          paymentDate: receivedDate,
          amount: amount,                 // 👈 ใส่ยอดรับครั้งนี้ลงในใบเสร็จ
          paymentMethod: payment_method || null,
          bankAccount: bank_account || null,
          note: note ? `Auto from tax payment #${ins.insertId}: ${note}` : `Auto from tax payment #${ins.insertId}`,
          attachmentPath: null            // แนบไฟล์ของ payment_receipts แยก; ถ้าต้องการแชร์ไฟล์เดียวกันค่อยส่ง path
        });
      } catch (e) {
        // ไม่ fail ทั้ง transaction หากสร้างใบเสร็จไม่สำเร็จ — แค่ log
        console.error('Auto-create receipts failed:', e);
      }
    }

    // Socket
    try {
      const io = req.app.get('io');
      if (io) io.emit('paymentReceived', { company_id: Number(company_id), amount_received: amount });
    } catch (_) {}

    return res.json({
      success: true,
      payment: {
        id: ins.insertId,
        company_id: Number(company_id),
        header_id: Number(header_id),
        amount_received: amount,
        received_at: receivedDate,
        note: note || null,
        file_path: fileCsv
      },
      // แจ้งด้วยว่าได้พยายามสร้างใบเสร็จแล้ว
      receipts_auto_created_for_invoice: !!invoiceId
    });
  } catch (err) {
    try { await conn.rollback(); } catch (_) {}
    console.error('❌ payment create error:', err);
    return res.status(500).json({ error: 'Server error', detail: err.message });
  } finally {
    try { conn.release(); } catch (_) {}
  }
});

// ---------- GET: summary (ตาม month/year หรือ header_id) ----------
router.get('/summary', authenticateToken, async (req, res) => {
  try {
    const { month, year, header_id } = req.query;
    const headerIdNum = parseInt(header_id, 10);
    const yearNum = parseInt(year, 10);
    const monthNum = parseInt(month, 10);

    let rows = [];
    if (!isNaN(yearNum) && !isNaN(monthNum)) {
      const [r] = await db.promise().query(
        `SELECT pr.company_id, SUM(pr.amount_received) AS total_received
           FROM payment_receipts pr
           JOIN monthly_tax_headers h ON pr.header_id = h.id
          WHERE h.year = ? AND h.month = ?
          GROUP BY pr.company_id`,
        [yearNum, monthNum]
      );
      rows = r;
    } else if (!isNaN(headerIdNum)) {
      const [r] = await db.promise().query(
        `SELECT company_id, SUM(amount_received) AS total_received
           FROM payment_receipts
          WHERE header_id = ?
          GROUP BY company_id`,
        [headerIdNum]
      );
      rows = r;
    } else {
      const [r] = await db.promise().query(
        `SELECT company_id, SUM(amount_received) AS total_received
           FROM payment_receipts
          GROUP BY company_id`
      );
      rows = r;
    }

    const summary = {};
    rows.forEach(row => { summary[row.company_id] = Number(row.total_received || 0); });
    res.json(summary);
  } catch (err) {
    console.error('❌ summary error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------- GET: ประวัติบริษัท (ตาม header_id ได้) ----------
router.get('/company/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { header_id } = req.query;
    let rows;

    if (header_id) {
      [rows] = await db.promise().query(
        `SELECT id, amount_received, file_path, received_at, note
           FROM payment_receipts
          WHERE company_id = ? AND header_id = ?
          ORDER BY received_at DESC, id DESC`,
        [id, header_id]
      );
    } else {
      [rows] = await db.promise().query(
        `SELECT id, amount_received, file_path, received_at, note
           FROM payment_receipts
          WHERE company_id = ?
          ORDER BY received_at DESC, id DESC`,
        [id]
      );
    }

    // ปรับวันที่เป็น Thai-date-only ให้สอดคล้องกับ receiptsUpdate.js
    const data = rows.map(r => ({
      ...r,
      received_at: toThaiDateOnly(r.received_at)
    }));
    res.json(data);
  } catch (err) {
    console.error('❌ company history error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ---------- DELETE: ลบรายการ + ลบไฟล์จริง ----------
router.delete('/:id', authenticateToken, async (req, res) => {
  const conn = await db.promise().getConnection();
  try {
    const { id } = req.params;

    const [rows] = await conn.query(
      'SELECT file_path FROM payment_receipts WHERE id = ? LIMIT 1',
      [id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });

    const fileCsv = rows[0].file_path || '';
    const files = fileCsv ? fileCsv.split(',').map(s => s.trim()).filter(Boolean) : [];

    await conn.beginTransaction();
    await conn.query('DELETE FROM payment_receipts WHERE id = ?', [id]);
    await conn.commit();

    // ลบไฟล์บนดิสก์ (best-effort)
    for (const rel of files) {
      const abs = path.join(__dirname, '..', rel);
      fs.unlink(abs, () => {});
    }

    res.json({ success: true });
  } catch (err) {
    try { await conn.rollback(); } catch (_) {}
    console.error('❌ delete error:', err);
    res.status(500).json({ error: 'Server error' });
  } finally {
    conn.release();
  }
});

module.exports = router;
