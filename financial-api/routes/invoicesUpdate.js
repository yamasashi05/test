const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const { generateInvoiceNoPerCompanyTeam } = require('../utils/sequenceGenerator');
const { formatCustomerName } = require('../utils/customerName');
// ⬇️ เพิ่ม import และ config สำหรับอีเมล + multer
const mailer = require('../utils/mailer'); // ปรับ path ให้ตรงโปรเจคคุณ
const lineNotifier = require('../utils/lineNotifier');

const multer = require('multer');

// เก็บไฟล์ไว้ในหน่วยความจำ (เหมาะกับการแนบไฟล์ส่งอีเมล)
const storage = multer.memoryStorage();

// กรองชนิดไฟล์แบบเบื้องต้น (อนุญาต pdf, รูป, และไฟล์ทั่วไป)
function fileFilter(req, file, cb) {
  // ถ้าอยากเข้มงวดกว่านี้ ให้จำกัด mimetype/นามสกุล
  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB ต่อไฟล์
    files: 12                    // รวมได้มากสุด 12 ไฟล์
  }
});

/* ────────────────────────────────────────────────────────────
 * Utils & Helpers
 * ──────────────────────────────────────────────────────────── */

// คืน YYYY-MM-DD จากสตริงวันที่ (หรือ null)
const toDateOnly = (dateStr) => {
  if (!dateStr) return null;
  return String(dateStr).slice(0, 10);
};

// จัดรูปแบบที่อยู่ภาษาไทย
function formatThaiAddress({ address, subdistrict, district, province, country, zipcode } = {}) {
  const isBKK = String(province || '').trim().match(/^(กรุงเทพมหานคร|Bangkok|กทม\.?)$/i);
  const parts = [];

  if (address) parts.push(String(address).trim());
  if (subdistrict) parts.push(`${isBKK ? 'แขวง' : 'ตำบล'} ${String(subdistrict).trim()}`);
  if (district) parts.push(`${isBKK ? 'เขต' : 'อำเภอ'} ${String(district).trim()}`);
  if (province) parts.push(`จังหวัด ${String(province).trim()}`);
  if (zipcode) parts.push(String(zipcode).trim());

  // ถ้ามีประเทศและไม่ใช่ไทย ค่อยต่อท้าย
  if (country && !/ไทย|Thailand/i.test(String(country))) {
    parts.push(String(country).trim());
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

const LINE_ATTACHMENT_BUTTON_LIMIT = 20;
const LINE_INVOICE_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'line', 'invoices');
const HTTPS_URL_REGEX = /^https:\/\//i;

function sanitizeFilenameSegment(value, fallback = 'invoice') {
  if (!value) return fallback;
  try {
    const normalized = String(value)
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim();
    const collapsed = normalized.replace(/\s+/g, '-');
    const cleaned = collapsed.replace(/-+/g, '-').replace(/^-|-$/g, '');
    return (cleaned || fallback).slice(0, 64) || fallback;
  } catch {
    return fallback;
  }
}

function buildLineAttachmentLabels(invoiceRef) {
  const base = invoiceRef ? `ดาวน์โหลด ${invoiceRef}` : 'ดาวน์โหลดใบแจ้งหนี้';
  const buttonLabel = base.length > LINE_ATTACHMENT_BUTTON_LIMIT
    ? `${base.slice(0, LINE_ATTACHMENT_BUTTON_LIMIT - 1)}…`
    : base;
  return { label: base, buttonLabel };
}


// คำนวณยอดจากรายการ: ส่วนลดต่อรายการก่อน VAT/WHT
function summarizeItems(items = []) {
  let subtotal = 0;
  let vat = 0;
  let totalDiscount = 0;
  let withholding_amount = 0;
  let withholding_percent = 0; // เก็บค่า % ล่าสุดที่เจอ (เพื่อบันทึกหัวเอกสาร)
  let vat_percent = null;      // ถ้า rate เดียวทั้งเอกสารจะเป็นเลขนั้น มิฉะนั้นเป็น null
  const vatRates = new Set();

  for (const it of items) {
    const qty = Number(it.quantity || 0);
    const price = Number(it.unit_price || 0);
    const itemDiscount = Number(it.item_discount || 0);

    const base = Math.max(0, (qty * price) - itemDiscount);
    subtotal += base;
    totalDiscount += itemDiscount;

    const iv = Number(it.item_vat_percent || 0);
    vatRates.add(iv);
    vat += base * (iv / 100);

    let item_wht = 0;
    const mode = it.item_wht_mode || 'none';
    if (mode === 'percent') {
      const p = Number(it.item_wht_value || 0);
      item_wht = base * (p / 100);
      withholding_percent = p;
    } else if (mode === 'amount') {
      item_wht = Number(it.item_wht_value || 0);
    }
    withholding_amount += item_wht;
  }

  if (vatRates.size === 1) vat_percent = [...vatRates][0];

  const total = subtotal + vat - withholding_amount; // ส่วนลดถูกหักใน base แล้ว
  return {
    subtotal,
    totalDiscount,
    vat,
    vat_percent,
    withholding_amount,
    withholding_percent,
    total
  };
}

function createHttpError(status, message, meta) {
  const error = new Error(message || '');
  error.status = status;
  if (meta && typeof meta === 'object') {
    error.meta = meta;
  }
  return error;
}

// ตรวจสิทธิ์เข้าถึงใบแจ้งหนี้ (อยู่ทีมเดียวกัน)
async function ensureInvoiceAccess(req, res, next) {
  try {
    const id = Number(req.params.id || 0);
    if (!id) return res.status(400).json({ error: 'invalid id' });

    const [[q]] = await db.promise().query('SELECT team_id FROM quotations WHERE id = ? AND is_invoice = 1', [id]);
    if (!q) return res.status(404).json({ error: 'not found' });

    const [[tu]] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [req.user.id, q.team_id]
    );
    if (!tu) return res.status(403).json({ error: 'forbidden' });

    next();
  } catch (e) {
    console.error('[ensureInvoiceAccess] error:', e);
    return res.status(500).json({ error: 'internal error' });
  }
}

async function cancelInvoiceById({ invoiceId, reason = null, userId = null, io = null }) {
  const id = Number(invoiceId);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'invalid id');
  }

  const connection = await db.promise().getConnection();
  let transactionStarted = false;

  try {
    const [[chk]] = await connection.query(
      `SELECT (SELECT COUNT(*) FROM receipts r WHERE r.invoice_id = q.id) AS rc
         FROM quotations q WHERE q.id = ? AND q.is_invoice = 1`,
      [id]
    );
    if (!chk) throw createHttpError(404, 'ไม่พบใบแจ้งหนี้');
    if (Number(chk.rc) > 0) {
      throw createHttpError(400, 'มีใบเสร็จผูกอยู่ ไม่สามารถยกเลิกใบแจ้งหนี้ได้');
    }

    await connection.beginTransaction();
    transactionStarted = true;

    const [[inv]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [id]
    );
    if (!inv) {
      throw createHttpError(404, 'ไม่พบใบแจ้งหนี้');
    }

    const cancelled_reason = reason ? String(reason).slice(0, 255) : null;
    const cancelled_by = userId || null;

    const [insArch] = await connection.query(
      `INSERT INTO cancelled_invoices (
         orig_invoice_id, company_id, team_id,
         invoice_ref, invoice_date, due_date, payment_method,
         customer_name, customer_tax_id, customer_address,
         contact_name, contact_phone, project_name,
         sales_channel, sales_person,
         notes, subtotal, discount, vat_percent, vat, total,
         wht_mode, withholding_percent, withholding_amount,
         quotation_status, invoice_status, is_invoice,
         created_by, approveIVBy, original_created_at,
         cancelled_by, cancelled_reason
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        inv.id, inv.company_id, inv.team_id,
        inv.invoice_ref, inv.invoice_date, inv.due_date, inv.payment_method || '',
        inv.customer_name, inv.customer_tax_id || '', inv.customer_address || '',
        inv.contact_name || '', inv.contact_phone || '', inv.project_name || '',
        inv.sales_channel || '', inv.sales_person || '',
        inv.notes || '', inv.subtotal || 0, inv.discount || 0, inv.vat_percent, inv.vat || 0, inv.total || 0,
        inv.wht_mode || 'none', inv.withholding_percent || 0, inv.withholding_amount || 0,
        inv.quotation_status || 'approved', 'cancelled', 1,
        inv.created_by || null, inv.approveIVBy || null, inv.created_at || null,
        cancelled_by, cancelled_reason
      ]
    );
    const cancelledInvoiceId = insArch.insertId;

    const [items] = await connection.query(
      'SELECT * FROM quotation_items WHERE quotation_id = ?',
      [id]
    );
    for (const it of items) {
      await connection.query(
        `INSERT INTO cancelled_invoice_items (
           cancelled_invoice_id, product_code, description, quantity, unit_price, remark,
           item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cancelledInvoiceId, it.product_code || '', it.description || '',
          it.quantity || 0, it.unit_price || 0, it.remark || '',
          it.item_discount || 0, it.item_wht_mode || 'none', it.item_wht_value || 0,
          it.item_vat_percent || 0, it.item_vat_amount || 0
        ]
      );
    }

    await connection.query(
      'UPDATE quotations SET invoice_status = ?, updated_at = NOW() WHERE id = ? AND is_invoice = 1',
      ['cancelled', id]
    );

    await connection.commit();
    transactionStarted = false;

    if (io && typeof io.emit === 'function') {
      io.emit('invoiceStatusUpdated', { id, status: 'cancelled' });
    }

    return {
      message: '🚫 ยกเลิกใบแจ้งหนี้แล้ว',
      cancelledInvoiceId,
      invoice: inv
    };
  } catch (err) {
    if (transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackErr) {
        console.error('Rollback failed:', rollbackErr);
      }
    }
    throw err;
  } finally {
    connection.release();
  }
}

async function restoreInvoiceById({ invoiceId, userId = null, io = null }) {
  const id = Number(invoiceId);
  if (!Number.isInteger(id) || id <= 0) {
    throw createHttpError(400, 'invalid id');
  }

  const connection = await db.promise().getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    const [[invoice]] = await connection.query(
      'SELECT id, invoice_status FROM quotations WHERE id = ? AND is_invoice = 1',
      [id]
    );
    if (!invoice) {
      throw createHttpError(404, 'Invoice not found');
    }

    const statusNow = String(invoice.invoice_status || '').toLowerCase();

    if (statusNow === 'issued') {
      const [[current]] = await connection.query(
        'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
        [id]
      );
      await connection.commit();
      transactionStarted = false;
      if (io && typeof io.emit === 'function') {
        io.emit('invoiceStatusUpdated', { id, status: 'issued' });
      }
      return { invoice: current || invoice, alreadyIssued: true };
    }

    await connection.query(
      'UPDATE quotations SET invoice_status = ?, quotation_status = ?, approveIVBy = ?, updated_at = NOW() WHERE id = ? AND is_invoice = 1',
      ['issued', 'approved', userId || null, id]
    );

    const [archived] = await connection.query(
      'SELECT id FROM cancelled_invoices WHERE orig_invoice_id = ?',
      [id]
    );
    if (archived.length) {
      const ids = archived.map((row) => row.id);
      await connection.query(
        'DELETE FROM cancelled_invoice_items WHERE cancelled_invoice_id IN (?)',
        [ids]
      );
      await connection.query(
        'DELETE FROM cancelled_invoices WHERE id IN (?)',
        [ids]
      );
    }

    const [[updated]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [id]
    );

    await connection.commit();
    transactionStarted = false;

    if (io && typeof io.emit === 'function') {
      io.emit('invoiceStatusUpdated', { id, status: 'issued' });
    }

    return { invoice: updated, alreadyIssued: false };
  } catch (err) {
    if (transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackErr) {
        console.error('Rollback failed:', rollbackErr);
      }
    }
    throw err;
  } finally {
    connection.release();
  }
}

/* ────────────────────────────────────────────────────────────
 * Insert Invoice with per-company sequence (retry on dup)
 * ──────────────────────────────────────────────────────────── */

async function insertInvoiceWithRetry(connection, data, maxRetries = 5) {
  let attempt = 0;
  while (attempt < maxRetries) {
    const invoiceRef = await generateInvoiceNoPerCompanyTeam(connection, data.company_id, data.team_id);
    try {
      const [result] = await connection.query(
        `INSERT INTO quotations (
          company_id, team_id, quotation_no, quotation_date,
          invoice_date, due_date, invoice_ref, quotation_status, invoice_status, is_invoice,
          customer_id, customer_name, customer_tax_id, customer_address,
          contact_name, contact_phone, project_name, payment_method,
          sales_channel, sales_person,
          subtotal, discount, vat, vat_percent, total,
          withholding_percent, withholding_amount, wht_mode,
          notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.company_id,
          data.team_id,
          null,                               // quotation_no (ไม่ใช้สำหรับ invoice ตรง)
          toDateOnly(data.invoice_date),      // quotation_date = invoice_date
          toDateOnly(data.invoice_date),
          toDateOnly(data.due_date),
          invoiceRef,
          'approved',                         // quotation_status
          'issued',                           // invoice_status
          1,                                  // is_invoice = 1
          data.customer_id || null,            // customer_id (ถ้ามี)
          data.customer_name,
          data.customer_tax_id || '',
          data.customer_address || '',
          data.contact_name || '',
          data.contact_phone || '',
          data.project_name || '',
          data.payment_method || 'เต็มจำนวน',
          data.sales_channel || '',
          data.sales_person || '',
          data.subtotal || 0,
          data.discount || 0,
          data.vat || 0,
          data.vat_percent,                   // อนุญาต null ถ้า multi-rate
          data.total || 0,
          data.withholding_percent || 0,
          data.withholding_amount || 0,
          data.wht_mode || 'none',
          data.notes || '',
          data.created_by                     // <-- ตัวนี้จะ bind กับ ? ตัวสุดท้าย
        ]
      );
      return { invoice_id: result.insertId, invoice_ref: invoiceRef };
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        console.warn(`🔁 Duplicate (company_id, team_id, invoice_ref) ${data.company_id}/${data.team_id}/${invoiceRef}, retrying... (#${attempt + 1})`);
        attempt++;
      } else {
        throw err;
      }
    }
  }
  throw new Error('Exceeded retry limit for generating unique (company_id, team_id, invoice_ref)');
}


/* ────────────────────────────────────────────────────────────
 * Routes
 * ──────────────────────────────────────────────────────────── */

// ➕ POST /api/invoices — สร้างใบแจ้งหนี้ + รายการ
router.post('/', authenticateToken, async (req, res) => {
  const {
    company_id, team_id, invoice_date, due_date,
    customer_id, customer_name, customer_tax_id, customer_address,
    contact_name, contact_phone, project_name, payment_method,
    sales_channel, sales_person,
    wht_mode, notes,
    items = []
  } = req.body;

  if (!company_id || !team_id || !invoice_date || !customer_id) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Items are required' });
  }

  // คำนวณยอด
  const {
    subtotal, totalDiscount, vat, vat_percent,
    withholding_amount, withholding_percent, total
  } = summarizeItems(items);

  const connection = await db.promise().getConnection();
  const created_by = req.user.id;

  try {
    // ตรวจสิทธิ์ว่า user อยู่ทีมนี้จริง
    const [[tu]] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [created_by, team_id]
    );
    if (!tu) {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ในทีมนี้' });
    }

    await connection.beginTransaction();

    const [[cust]] = await connection.query(
      'SELECT name, tax_id, address FROM customers WHERE id = ?',
      [customer_id]
    );
    if (!cust) {
      await connection.rollback();
      return res.status(400).json({ error: 'Customer not found' });
    }

    // INSERT หัว invoice
    const { invoice_id, invoice_ref } = await insertInvoiceWithRetry(connection, {
      company_id, team_id, invoice_date, due_date,
      customer_id, customer_name: cust.name, customer_tax_id: cust.tax_id, customer_address: cust.address,
      contact_name, contact_phone, project_name, payment_method,
      sales_channel, sales_person,
      subtotal,
      discount: totalDiscount,
      vat_percent,
      vat,
      total,
      withholding_percent,
      withholding_amount,
      wht_mode,
      notes,
      created_by
    });

    // INSERT รายการสินค้าตาม base หลังหักส่วนลดต่อรายการ
    for (const item of items) {
      const {
        product_code, description, quantity, unit_price, remark,
        item_discount = 0, item_wht_mode = 'none', item_wht_value = 0,
        item_vat_percent = 7
      } = item;

      const qty = Number(quantity || 0);
      const price = Number(unit_price || 0);
      const discountItem = Number(item_discount || 0);
      const base = Math.max(0, (qty * price) - discountItem);

      let item_wht = 0;
      if (item_wht_mode === 'percent') {
        item_wht = base * (Number(item_wht_value || 0) / 100);
      } else if (item_wht_mode === 'amount') {
        item_wht = Number(item_wht_value || 0);
      }
      const item_vat_amount = base * (Number(item_vat_percent || 0) / 100);

      await connection.query(
        `INSERT INTO quotation_items (
          quotation_id, product_code, description, quantity, unit_price, remark,
          item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          invoice_id, product_code || '', description || '', qty, price, remark || '',
          discountItem, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ]
      );
    }

    await connection.commit();

    const [[newInvoice]] = await connection.query('SELECT * FROM quotations WHERE id = ?', [invoice_id]);
    const io = req.app.get('io');
    io.emit('invoiceCreated', newInvoice);

    res.json({ success: true, id: invoice_id, invoice_ref });
  } catch (err) {
    await connection.rollback();
    console.error('❌ POST invoice error:', err);
    res.status(500).json({ error: 'Failed to create invoice' });
  } finally {
    connection.release();
  }
});

router.post('/:id/email-preview', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const connection = await db.promise().getConnection();

  try {
    // Load invoice
    const [[invoice]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [id]
    );
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    // Load customer-email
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

    // Ask Gemini to generate subject + body
    const gen = await mailer.generateWithGemini({
      docType: 'invoice',
      companyName: companyRow.company_name,
      customerName: customerRow.name,
      invoiceRef: invoice.invoice_ref,
      invoiceDate: invoice.invoice_date,
      dueDate: invoice.due_date,
      total: invoice.total,
      company: companyRow,
    });

    if (!gen) {
      return res.status(500).json({ error: 'Failed to generate email preview' });
    }

    res.json({
      subject: gen.subject,
      body: gen.body,
    });
  } catch (err) {
    console.error('❌ Email preview error:', err.message);
    res.status(500).json({ error: 'Failed to generate preview', details: err.message });
  } finally {
    connection.release();
  }
});

router.post('/:id/line-preview', authenticateToken, async (req, res) => {
  if (typeof lineNotifier.isEnabled === 'function' && !lineNotifier.isEnabled()) {
    return res.status(503).json({ error: 'LINE messaging is not configured' });
  }

  const { id } = req.params;
  const connection = await db.promise().getConnection();

  try {
    const [[invoice]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [id]
    );
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const [[customerRow]] = await connection.query(
      `SELECT c.id, c.name, c.tax_id, c.customer_code
         FROM customers c
        WHERE c.id = ?`,
      [invoice.customer_id]
    );
    if (!customerRow) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const [[companyRow]] = await connection.query(
      'SELECT company_name, email, address, tax_id, tel, website, bank, account_name, account_id, qr_code \
       FROM sme_company WHERE id = ?',
      [invoice.company_id]
    );
    if (!companyRow) {
      return res.status(404).json({ error: 'Company not found' });
    }

    const peerLookup = await lineNotifier.lookupPeers(connection, {
      customer: customerRow,
      company: { ...companyRow, id: invoice.company_id }
    });

    const gen = await mailer.generateWithGemini({
      docType: 'invoice',
      companyName: companyRow.company_name,
      customerName: customerRow.name,
      invoiceRef: invoice.invoice_ref,
      invoiceDate: invoice.invoice_date,
      dueDate: invoice.due_date,
      total: invoice.total,
      company: companyRow,
    });

    if (!gen?.body) {
      return res.status(500).json({ error: 'Failed to generate LINE preview' });
    }

    const invoiceLabel = invoice.invoice_ref || invoice.quotation_no || `INV-${invoice.id}`;
    const safeBase = sanitizeFilenameSegment(invoiceLabel, 'invoice');
    const { label, buttonLabel } = buildLineAttachmentLabels(invoiceLabel);
    const attachments = [{
      source: 'invoice',
      willGenerate: true,
      label,
      buttonLabel,
      displayName: `${invoiceLabel || 'invoice'}.pdf`,
      fileName: `${safeBase}.pdf`,
      mimeType: 'application/pdf'
    }];

    res.json({
      message: gen.body,
      lineEnabled: true,
      targets: peerLookup?.peers || [],
      lookup: peerLookup?.logs || [],
      attachments
    });
  } catch (err) {
    console.error('❌ LINE preview error:', err.message);
    res.status(500).json({ error: 'Failed to generate LINE preview', details: err.message });
  } finally {
    connection.release();
  }
});

// POST /api/invoices/:id/send-email
router.post(
    '/:id/send-email',
    authenticateToken,
    upload.fields([
        { name: 'invoice_pdf', maxCount: 1 }, // Expect one invoice_pdf file
        { name: 'attachments', maxCount: 10 } // Allow up to 10 additional attachments
    ]),
    async (req, res) => {
        const { id } = req.params;
        const connection = await db.promise().getConnection();

        try {
            // Get invoice
            const [[invoice]] = await connection.query(
                'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
                [id]
            );
            if (!invoice) {
                return res.status(404).json({ error: 'Invoice not found' });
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
            // Allow FE to provide an override recipient via body.to
            const bodyTo = (req.body.to) ? String(req.body.to).trim() : '';
            const customerEmail = customerRow.email ? String(customerRow.email).trim() : '';

            // Get company info
            const [[companyRow]] = await connection.query(
                'SELECT company_name, email, address, tax_id, tel, website, bank, account_name, account_id, qr_code \
                 FROM sme_company WHERE id = ?',
                [invoice.company_id]
            );
            if (!companyRow) {
                return res.status(404).json({ error: 'Company not found' });
            }

            // Get items
            const [itemsRows] = await connection.query(
                'SELECT * FROM quotation_items WHERE quotation_id = ?',
                [id]
            );

            // Determine final recipient: prefer FE-supplied 'to', then customer email
            const targetEmail = bodyTo || customerEmail;
            if (!targetEmail) {
                return res.status(400).json({ error: 'No recipient email', code: 'NO_EMAIL', hint: 'Provide "to" in request body.' });
            }

            // Prepare email attachments
            const attachments = [];
            if (req.files['invoice_pdf'] && req.files['invoice_pdf'].length > 0) {
                attachments.push({
                    filename: `${invoice.invoice_ref || invoice.quotation_no || 'invoice'}.pdf`,
                    content: req.files['invoice_pdf'][0].buffer, // Raw buffer from multer
                    contentType: 'application/pdf'
                });
            }
            if (req.files['attachments']) {
                req.files['attachments'].forEach((file) => {
                    attachments.push({
                        filename: file.originalname || `attachment_${attachments.length + 1}`,
                        content: file.buffer,
                        contentType: file.mimetype || 'application/octet-stream'
                    });
                });
            }

            // Prepare email body (use body from frontend)
            const emailBody = req.body.body || '';
            console.log('email body: ',emailBody);

            const emailSubject = req.body.subject || `Invoice ${invoice.invoice_ref || invoice.quotation_no || ''}`;

            // Send email
            await mailer.sendInvoiceEmail({
                to: targetEmail,
                subject: emailSubject,
                body: emailBody,
                quotation: invoice,
                company: companyRow,
                items: itemsRows,
                copyType: 'ต้นฉบับ',
                attachments: attachments // Pass attachments to mailer
            });

            let lineDelivery = { attempted: false, ok: false, reason: 'not_attempted' };
            try {
                lineDelivery = await lineNotifier.sendInvoiceNotification({
                    connection,
                    invoice,
                    customer: customerRow,
                    company: { ...companyRow, id: invoice.company_id }
                });
                if (lineDelivery.attempted && !lineDelivery.ok) {
                    console.error('⚠️ LINE invoice notification failed', {
                        invoiceId: invoice.id,
                        invoiceRef: invoice.invoice_ref,
                        results: lineDelivery.results
                    });
                }
            } catch (lineErr) {
                console.error('❌ LINE invoice notification error:', lineErr);
                lineDelivery = {
                    attempted: true,
                    ok: false,
                    error: lineErr.message || 'unknown_error'
                };
            }

            res.json({
                success: true,
                message: 'Invoice email sent',
                email: {
                    to: targetEmail,
                    subject: emailSubject
                },
                line: lineDelivery
            });
        } catch (err) {
            console.error('❌ Send invoice email error:', err.message);
            res.status(500).json({ error: 'Failed to send invoice email', details: err.message });
        } finally {
            connection.release();
        }
    }
);



router.post(
  '/:id/send-line',
  authenticateToken,
  upload.single('invoice_pdf'),
  async (req, res) => {
    if (typeof lineNotifier.isEnabled === 'function' && !lineNotifier.isEnabled()) {
      return res.status(503).json({ error: 'LINE messaging is not configured' });
    }

    const { id } = req.params;
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    if (!req.file || !req.file.buffer || !req.file.buffer.length) {
      return res.status(400).json({ error: 'Invoice PDF is required', code: 'NO_PDF' });
    }

    const baseUrl = (process.env.BASE_URL || '').trim().replace(/\/$/, '');
    if (!baseUrl) {
      return res.status(400).json({ error: 'BASE_URL is not configured; cannot attach invoice PDF to LINE message.' });
    }
    if (!HTTPS_URL_REGEX.test(baseUrl)) {
      return res.status(400).json({ error: 'BASE_URL must be HTTPS to deliver files via LINE.' });
    }

    const connection = await db.promise().getConnection();
    try {
      const [[invoice]] = await connection.query(
        'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
        [id]
      );
      if (!invoice) {
        return res.status(404).json({ error: 'Invoice not found' });
      }

      const [[customerRow]] = await connection.query(
        `SELECT c.id, c.name, c.tax_id, c.customer_code
           FROM customers c
          WHERE c.id = ?`,
        [invoice.customer_id]
      );
      if (!customerRow) {
        return res.status(404).json({ error: 'Customer not found' });
      }

      const [[companyRow]] = await connection.query(
        'SELECT id, company_name, tax_id, email, address, tel, website, bank, account_name, account_id, qr_code \
         FROM sme_company WHERE id = ?',
        [invoice.company_id]
      );
      if (!companyRow) {
        return res.status(404).json({ error: 'Company not found' });
      }

      await fs.promises.mkdir(LINE_INVOICE_UPLOAD_DIR, { recursive: true });
      const invoiceLabel = invoice.invoice_ref || invoice.quotation_no || `INV-${invoice.id}`;
      const safeBase = sanitizeFilenameSegment(invoiceLabel, 'invoice');
      const timeSuffix = Date.now();
      const fileName = `${safeBase}-${timeSuffix}.pdf`;
      const absolutePath = path.join(LINE_INVOICE_UPLOAD_DIR, fileName);
      await fs.promises.writeFile(absolutePath, req.file.buffer);

      const publicUrl = `${baseUrl}/uploads/line/invoices/${encodeURIComponent(fileName)}`;
      const { label, buttonLabel } = buildLineAttachmentLabels(invoiceLabel);
      const originalUploadName = (() => {
        const raw = req.file?.originalname ? String(req.file.originalname).trim() : '';
        if (!raw) return null;
        return path.basename(raw).replace(/[<>:"/\\|?*\x00-\x1F]/g, '').slice(0, 180) || null;
      })();
      const attachments = [{
        url: publicUrl,
        label,
        buttonLabel,
        fileName,
        displayName: originalUploadName || `${safeBase}.pdf`,
        size: req.file.size || req.file.buffer.length || 0,
        mimeType: req.file.mimetype || 'application/pdf',
      }];

      let manualPeerIds = [];
      if (req.body?.manual_line_ids) {
        try {
          if (Array.isArray(req.body.manual_line_ids)) {
            manualPeerIds = req.body.manual_line_ids;
          } else {
            manualPeerIds = JSON.parse(req.body.manual_line_ids);
          }
        } catch {
          manualPeerIds = String(req.body.manual_line_ids)
            .split(/[\n,]/)
            .map(s => s.trim())
            .filter(Boolean);
        }
      }

      let lineDelivery = { attempted: false, ok: false, reason: 'not_attempted' };
      try {
        lineDelivery = await lineNotifier.sendInvoiceNotification({
          connection,
          invoice,
          customer: customerRow,
          company: { ...companyRow, id: invoice.company_id },
          attachments,
          customMessage: message,
          manualPeerIds,
        });

        if (lineDelivery.attempted && !lineDelivery.ok) {
          console.error('⚠️ LINE invoice notification failed', {
            invoiceId: invoice.id,
            invoiceRef: invoice.invoice_ref,
            results: lineDelivery.results
          });
        }
      } catch (lineErr) {
        console.error('❌ LINE send error:', lineErr);
        lineDelivery = {
          attempted: true,
          ok: false,
          error: lineErr.message || 'unknown_error'
        };
      }

      res.json({
        success: lineDelivery.ok,
        message: lineDelivery.ok ? 'LINE notification sent' : 'LINE notification attempted',
        line: lineDelivery,
        attachment: {
          url: publicUrl,
          fileName,
        },
        manual: manualPeerIds,
      });
    } catch (err) {
      console.error('❌ Send LINE invoice error:', err.message);
      res.status(500).json({ error: 'Failed to send LINE invoice', details: err.message });
    } finally {
      connection.release();
    }
  }
);



// ✏️ PUT /api/invoices/:id — อัปเดตใบแจ้งหนี้ + รายการ (กันสิทธิ์)
router.put('/:id', authenticateToken, ensureInvoiceAccess, async (req, res) => {
  const { id } = req.params;
  const {
    invoice_date, due_date, payment_method, wht_mode,
    notes, customer_id, customer_name, customer_address, customer_tax_id,
    contact_name, contact_phone, project_name,
    sales_channel, sales_person,
    items = []
  } = req.body;

  if (!invoice_date || !customer_name || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'ข้อมูลไม่ครบ' });
  }

  // คำนวณยอดใหม่
  const {
    subtotal, totalDiscount, vat, vat_percent,
    withholding_amount, withholding_percent, total
  } = summarizeItems(items);

  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();

    // อัปเดตหัว invoice (ไม่แก้ invoice_ref ที่นี่)
    await connection.query(
      `UPDATE quotations SET 
        invoice_date=?, due_date=?, payment_method=?, wht_mode=?,
        withholding_percent=?, withholding_amount=?, vat_percent=?, vat=?, discount=?,
        total=?, notes=?, customer_id=?, customer_name=?, customer_address=?, customer_tax_id=?,
        contact_name=?, contact_phone=?, project_name=?, sales_channel=?, sales_person=?,
        subtotal=?, updated_at=CURRENT_TIMESTAMP
       WHERE id=? AND is_invoice=1`,
      [
        toDateOnly(invoice_date), toDateOnly(due_date), payment_method || '', wht_mode || 'none',
        withholding_percent, withholding_amount, vat_percent, vat, totalDiscount,
        total, notes || '', customer_id, customer_name, customer_address || '', customer_tax_id || '',
        contact_name || '', contact_phone || '', project_name || '', sales_channel || '', sales_person || '',
        subtotal, id
      ]
    );

    // ลบ items เดิม
    await connection.query('DELETE FROM quotation_items WHERE quotation_id = ?', [id]);

    // เพิ่ม items ใหม่
    for (const it of items) {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unit_price || 0);
      const discountItem = Number(it.item_discount || 0);
      const base = Math.max(0, (qty * price) - discountItem);

      let item_wht = 0;
      if (it.item_wht_mode === 'percent') {
        item_wht = base * (Number(it.item_wht_value || 0) / 100);
      } else if (it.item_wht_mode === 'amount') {
        item_wht = Number(it.item_wht_value || 0);
      }
      const item_vat_amount = base * (Number(it.item_vat_percent || 0) / 100);

      await connection.query(
        `INSERT INTO quotation_items (
          quotation_id, product_code, description, quantity, unit_price, remark,
          item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, it.product_code || '', it.description || '', qty, price, it.remark || '',
          discountItem, it.item_wht_mode || 'none', it.item_wht_value || 0, it.item_vat_percent || 0, item_vat_amount
        ]
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: '✅ อัปเดตใบแจ้งหนี้เรียบร้อย',
      calculated: { subtotal, vat, wht: withholding_amount, discount: totalDiscount, total }
    });
  } catch (err) {
    await connection.rollback();
    console.error('❌ Invoice update error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการอัปเดตใบแจ้งหนี้' });
  } finally {
    connection.release();
  }
});

async function createInvoiceFromMonthlyTax({
  headerId,
  teamId,
  invoiceDate,
  dueDate,
  includeContracts = false,
  contractCodes,
  createdBy,
  io = null,
  skipTeamCheck = false,
} = {}) {
  const WHT_MODE = 'percent';
  const WHT_RATE = 3;

  if (!headerId || !invoiceDate) {
    throw createHttpError(400, 'header_id และ invoice_date จำเป็น');
  }
  if (!createdBy) {
    throw createHttpError(401, 'ไม่พบผู้ใช้งานสำหรับการสร้างใบแจ้งหนี้');
  }

  const conn = await db.promise().getConnection();
  let transactionActive = false;

  try {
    await conn.beginTransaction();
    transactionActive = true;

    const [[hdr]] = await conn.query(
      `SELECT
         h.*,
         c.name                  AS raw_name,
         c.business_type         AS business_type,
         c.prefix                AS prefix,
         c.surname               AS surname,
         COALESCE(c.tax_id, '')  AS customer_tax_id,
         COALESCE(c.address, '') AS addr_line,
         c.subdistrict,
         c.district,
         c.province,
         c.country,
         c.zipcode
       FROM monthly_tax_headers h
       JOIN customers c ON c.id = h.company_id
      WHERE h.id = ?
      FOR UPDATE`,
      [headerId]
    );
    if (!hdr) {
      throw createHttpError(404, 'ไม่พบ monthly tax header');
    }
    if (!hdr.sme_company_id) {
      throw createHttpError(400, 'ยังไม่ได้เชื่อมบริษัท SME ผู้ออกบิล');
    }

    if (hdr.invoice_ref) {
      const [[existingInvoice]] = await conn.query(
        `SELECT id FROM quotations WHERE invoice_ref = ? LIMIT 1`,
        [hdr.invoice_ref]
      );

      if (existingInvoice) {
        await conn.commit();
        transactionActive = false;
        return { success: true, id: existingInvoice.id, invoice_ref: hdr.invoice_ref, already_exists: true };
      }

      await conn.query(
        `UPDATE monthly_tax_headers
         SET invoice_id = NULL, invoice_ref = NULL, invoice_date = NULL, due_date = NULL
         WHERE id = ?`,
        [headerId]
      );

      hdr.invoice_ref = null;
      hdr.invoice_id = null;
      hdr.invoice_date = null;
      hdr.due_date = null;
    }

    let resolvedTeamId = teamId;
    if (!skipTeamCheck) {
      if (!resolvedTeamId) {
        const [tu] = await conn.query(`SELECT team_id FROM teams_users WHERE user_id = ?`, [createdBy]);
        if (tu.length === 0) {
          throw createHttpError(403, 'ไม่มีสิทธิ์ทีม');
        }
        if (tu.length > 1) {
          throw createHttpError(400, 'พบหลายทีม โปรดระบุ team_id');
        }
        resolvedTeamId = tu[0].team_id;
      } else {
        const [[ok]] = await conn.query(
          `SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?`,
          [createdBy, resolvedTeamId]
        );
        if (!ok) {
          throw createHttpError(403, 'ไม่มีสิทธิ์ในทีมนี้');
        }
      }
    } else if (!resolvedTeamId) {
      throw createHttpError(400, 'team_id จำเป็นสำหรับการทำงานอัตโนมัติ');
    }

    const [depositRows] = await conn.query(
      `SELECT cl.item_type, cl.amount, s.product_name
         FROM monthly_tax_checklists cl
    LEFT JOIN chart_of_accounts_sub s
           ON s.product_code = cl.item_type AND s.sub_account_id = 'G3'
        WHERE cl.header_id = ? AND cl.payment_type = 'ฝากจ่าย' AND cl.amount > 0`,
      [headerId]
    );

    let contractRows = [];
    if (includeContracts) {
      const codes = Array.isArray(contractCodes)
        ? [...new Set(contractCodes.map(c => String(c || '').trim()).filter(Boolean))]
        : null;

      if (codes && codes.length === 0) {
        contractRows = [];
      } else if (codes && codes.length > 0) {
        const [rows] = await conn.query(
          `SELECT cc.product_code, cc.amount, s.product_name, s.sub_account_id
         FROM company_contract_items cc
    LEFT JOIN chart_of_accounts_sub s ON s.product_code = cc.product_code
        WHERE cc.company_id = ?
          AND cc.amount > 0
          AND s.sub_account_id IN ('G1','G2')
          AND cc.product_code IN (?)
      ORDER BY s.sub_account_id, COALESCE(s.product_name, s.product_code)`,
          [hdr.company_id, codes]
        );
        contractRows = rows;
      } else {
        const [rows] = await conn.query(
          `SELECT cc.product_code, cc.amount, s.product_name, s.sub_account_id
         FROM company_contract_items cc
    LEFT JOIN chart_of_accounts_sub s ON s.product_code = cc.product_code
        WHERE cc.company_id = ?
          AND cc.amount > 0
          AND s.sub_account_id IN ('G1','G2')
      ORDER BY s.sub_account_id, COALESCE(s.product_name, s.product_code)`,
          [hdr.company_id]
        );
        contractRows = rows;
      }
    }

    const ym = `${hdr.year}-${String(hdr.month).padStart(2, '0')}`;

    const depositItems = (depositRows || []).map(r => ({
      product_code: r.item_type,
      description: `${r.product_name || r.item_type} (${ym})`,
      quantity: 1,
      unit_price: Number(r.amount || 0),
      remark: 'จาก Monthly Tax (ฝากจ่าย)',
      item_discount: 0,
      item_wht_mode: WHT_MODE,
      item_wht_value: WHT_RATE,
      item_vat_percent: 0,
    }));

    const contractItems = (contractRows || []).map(r => ({
      product_code: r.product_code,
      description: `${r.product_name || r.product_code} (สัญญาจ้าง ${ym})`,
      quantity: 1,
      unit_price: Number(r.amount || 0),
      remark: 'สัญญาจ้าง',
      item_discount: 0,
      item_wht_mode: WHT_MODE,
      item_wht_value: WHT_RATE,
      item_vat_percent: 0,
    }));

    const items = [...contractItems, ...depositItems];
    if (items.length === 0) {
      throw createHttpError(400, 'ไม่มีรายการสัญญาจ้าง/ฝากจ่ายที่เป็นจำนวนเงิน');
    }

    const displayName = formatCustomerName({
      business_type: hdr.business_type,
      name: hdr.raw_name,
      prefix: hdr.prefix,
      surname: hdr.surname
    });
    const customerAddress = formatThaiAddress({
      address: hdr.addr_line,
      subdistrict: hdr.subdistrict,
      district: hdr.district,
      province: hdr.province,
      country: hdr.country,
      zipcode: hdr.zipcode
    });

    const summary = summarizeItems(items);

    const totalWithholding = items.reduce((sum, it) => {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unit_price || 0);
      const base = Math.max(0, (qty * price) - Number(it.item_discount || 0));
      return sum + (base * (WHT_RATE / 100));
    }, 0);

    const hasContract = contractItems.length > 0;
    const hasDeposit = depositItems.length > 0;
    const projectLabel = [hasContract ? 'สัญญาจ้างรายเดือน' : null, hasDeposit ? 'ภาษีฝากจ่าย' : null]
      .filter(Boolean).join(' & ');

    const [[hdrCheck]] = await conn.query(
      `SELECT invoice_ref FROM monthly_tax_headers WHERE id = ? FOR UPDATE`,
      [headerId]
    );
    if (hdrCheck?.invoice_ref) {
      await conn.commit();
      transactionActive = false;
      return { success: true, id: hdr.invoice_id || null, invoice_ref: hdrCheck.invoice_ref, already_exists: true };
    }

    const { invoice_id, invoice_ref } = await insertInvoiceWithRetry(conn, {
      company_id: hdr.sme_company_id,
      team_id: resolvedTeamId,
      invoice_date: invoiceDate,
      due_date: dueDate || null,
      customer_id: hdr.company_id,
      customer_name: displayName,
      customer_tax_id: hdr.customer_tax_id || '',
      customer_address: customerAddress,
      contact_name: '',
      contact_phone: '',
      project_name: `${projectLabel} ${ym}`,
      payment_method: 'เต็มจำนวน',
      sales_channel: '',
      sales_person: '',
      subtotal: summary.subtotal,
      discount: summary.totalDiscount,
      vat_percent: summary.vat_percent,
      vat: summary.vat,
      total: summary.total,
      withholding_percent: WHT_RATE,
      withholding_amount: totalWithholding,
      wht_mode: WHT_MODE,
      notes: `สร้างจาก Monthly Tax (header_id=${headerId}); Invoice By: ${hdr.invoice_by || ''}; รวม: ${projectLabel}`,
      created_by: createdBy
    });

    for (const it of items) {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unit_price || 0);
      const base = Math.max(0, (qty * price) - Number(it.item_discount || 0));
      const item_vat_amount = base * (Number(it.item_vat_percent || 0) / 100);

      await conn.query(
        `INSERT INTO quotation_items (
          quotation_id, product_code, description, quantity, unit_price, remark,
          item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          invoice_id, it.product_code || '', it.description || '', qty, price, it.remark || '',
          it.item_discount || 0, it.item_wht_mode || WHT_MODE, it.item_wht_value ?? WHT_RATE,
          it.item_vat_percent || 0, item_vat_amount
        ]
      );
    }

    await conn.query(
      `UPDATE monthly_tax_headers
      SET invoice_id = ?, invoice_ref = ?, invoice_date = ?, due_date = ?, updated_by = ?
    WHERE id = ?`,
      [invoice_id || null, invoice_ref || null, invoiceDate, (dueDate || null), createdBy || null, headerId]
    );

    await conn.commit();
    transactionActive = false;

    io?.emit?.('invoiceCreated', { id: invoice_id, invoice_ref });

    return { success: true, id: invoice_id, invoice_ref, already_exists: false };
  } catch (error) {
    if (transactionActive) {
      try { await conn.rollback(); } catch (_) { /* noop */ }
    }

    if (error?.code === 'ER_DUP_ENTRY') {
      try {
        const [[dup]] = await conn.query(
          `SELECT invoice_id, invoice_ref FROM monthly_tax_headers WHERE id = ?`,
          [headerId]
        );
        if (dup?.invoice_ref) {
          return { success: true, id: dup.invoice_id || null, invoice_ref: dup.invoice_ref, already_exists: true };
        }
      } catch (_) { /* noop */ }
    }

    if (error?.status) {
      throw error;
    }

    const wrapped = createHttpError(500, 'Failed to create invoice');
    wrapped.cause = error;
    throw wrapped;
  } finally {
    conn.release();
  }
}

// ➕ POST /api/invoices/from-monthly-tax — สร้างใบแจ้งหนี้จาก Monthly Tax รวม "ฝากจ่าย (G3)" + "สัญญาจ้าง (G1/G2)"
router.post('/from-monthly-tax', authenticateToken, async (req, res) => {
  const { header_id, team_id, invoice_date, due_date, include_contracts = false, contract_codes } = req.body;

  try {
    const result = await createInvoiceFromMonthlyTax({
      headerId: header_id,
      teamId: team_id,
      invoiceDate: invoice_date,
      dueDate: due_date,
      includeContracts: include_contracts,
      contractCodes: contract_codes,
      createdBy: req.user.id,
      io: req.app.get('io'),
    });
    res.json(result);
  } catch (error) {
    if (error?.status) {
      return res.status(error.status).json({ error: error.message, ...(error.meta ? { meta: error.meta } : {}) });
    }
    console.error('❌ from-monthly-tax error:', error);
    res.status(500).json({ error: 'Failed to create invoice' });
  }
});





// 📄 GET /api/invoices — รายการใบแจ้งหนี้ของทีม (aggregate receipts กันซ้ำแถว)
router.get('/', authenticateToken, async (req, res) => {
  const { company_id, team_id, page = 1, limit = 25 } = req.query;
  const userId = req.user.id;

  if (!company_id) return res.status(400).json({ error: 'company_id is required' });
  if (!team_id) return res.status(400).json({ error: 'team_id is required' });

  try {
    // ตรวจสอบสิทธิ์ทีม
    const [check] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [userId, team_id]
    );
    if (check.length === 0) {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดูทีมนี้' });
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const sql = `
      SELECT 
        q.*,
        u.username AS created_by_username,
        qi.description,
        qi.product_code,
        r.receipt_refs
      FROM quotations q
      LEFT JOIN users u ON q.created_by = u.id
      LEFT JOIN (
        SELECT quotation_id, description, product_code
        FROM quotation_items
        WHERE id IN (SELECT MIN(id) FROM quotation_items GROUP BY quotation_id)
      ) qi ON qi.quotation_id = q.id
      LEFT JOIN (
        SELECT invoice_id, GROUP_CONCAT(receipt_ref ORDER BY receipt_date ASC SEPARATOR ', ') AS receipt_refs
        FROM receipts
        GROUP BY invoice_id
      ) r ON r.invoice_id = q.id
      WHERE q.company_id = ?
        AND q.team_id = ?
        AND q.is_invoice = 1
        AND q.invoice_ref IS NOT NULL AND q.invoice_ref != ''
      ORDER BY q.created_at DESC
      LIMIT ? OFFSET ?;
    `;

    const params = [company_id, team_id, parseInt(limit), (parseInt(page) - 1) * parseInt(limit)];
    const [rows] = await db.promise().query(sql, params);

    const [countRes] = await db.promise().query(
      `
      SELECT COUNT(*) AS total
      FROM quotations 
      WHERE company_id = ? AND team_id = ? 
        AND is_invoice = 1
        AND invoice_ref IS NOT NULL AND invoice_ref != ''
      `,
      [company_id, team_id]
    );

    res.json({
      data: rows,
      total: countRes[0].total,
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) {
    console.error('❌ GET invoices error:', err);
    res.status(500).json({ error: 'Failed to fetch invoices' });
  }
});

// 📤 GET /api/invoices/:id — ดึงใบแจ้งหนี้ (กันสิทธิ์)
router.get('/:id', authenticateToken, ensureInvoiceAccess, async (req, res) => {
  const { id } = req.params;

  try {
    const [[row]] = await db.promise().query('SELECT * FROM quotations WHERE id = ? AND is_invoice = 1', [id]);
    if (!row) return res.status(404).json({ error: 'ไม่พบข้อมูลใบแจ้งหนี้' });

    const fmt = (d) => (d instanceof Date ? d.toLocaleDateString('sv-SE') : toDateOnly(d));
    row.invoice_date = fmt(row.invoice_date);
    row.due_date = fmt(row.due_date);

    const [items] = await db.promise().query('SELECT * FROM quotation_items WHERE quotation_id = ?', [id]);
    row.items = items;

    res.json(row);
  } catch (err) {
    console.error('Fetch invoice error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึงข้อมูลใบแจ้งหนี้' });
  }
});

// 📊 GET /api/invoices/outstanding — ดึงยอดค้างต่อบริษัท
router.get('/outstanding', authenticateToken, async (req, res) => {
  const { company_id, team_id } = req.query;
  const userId = req.user.id;

  if (!company_id) return res.status(400).json({ error: 'company_id is required' });
  if (!team_id) return res.status(400).json({ error: 'team_id is required' });

  try {
    // ✅ ตรวจสอบสิทธิ์ทีม
    const [check] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [userId, team_id]
    );
    if (check.length === 0) {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดูทีมนี้' });
    }

    // ✅ Query ยอดค้าง
    const sql = `
      SELECT 
        q.company_id,
        SUM(q.total) AS total_invoices,
        COALESCE(SUM(r.amount),0) AS total_paid,
        GREATEST(SUM(q.total) - COALESCE(SUM(r.amount),0), 0) AS outstanding
      FROM quotations q
      LEFT JOIN receipts r ON r.invoice_id = q.id
      WHERE q.company_id = ?
        AND q.team_id = ?
        AND q.is_invoice = 1
        AND q.invoice_ref IS NOT NULL
      GROUP BY q.company_id
    `;
    const [rows] = await db.promise().query(sql, [company_id, team_id]);

    if (rows.length === 0) {
      return res.json({
        company_id,
        total_invoices: 0,
        total_paid: 0,
        outstanding: 0
      });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('❌ GET invoices/outstanding error:', err);
    res.status(500).json({ error: 'Failed to fetch outstanding' });
  }
});


// 🔁 PUT /api/invoices/:id/status — เปลี่ยนสถานะใบแจ้งหนี้ (approve / cancel)
router.put('/:id/status', authenticateToken, ensureInvoiceAccess, async (req, res) => {
  const { id } = req.params;
  const targetStatus = String(req.body?.status || '').trim().toLowerCase();
  const io = req.app.get('io');

  try {
    if (targetStatus === 'issued') {
      const result = await restoreInvoiceById({
        invoiceId: id,
        userId: req.user?.id || null,
        io
      });
      return res.json({
        success: true,
        status: 'issued',
        data: result.invoice,
        alreadyIssued: Boolean(result.alreadyIssued)
      });
    }

    if (targetStatus === 'cancelled') {
      const result = await cancelInvoiceById({
        invoiceId: id,
        reason: req.body?.reason || null,
        userId: req.user?.id || null,
        io
      });
      return res.json({
        success: true,
        status: 'cancelled',
        message: result.message,
        cancelled_invoice_id: result.cancelledInvoiceId
      });
    }

    return res.status(400).json({ error: 'Invalid status' });
  } catch (err) {
    if (err?.status) {
      return res.status(err.status).json({ error: err.message || 'Failed to update invoice status' });
    }
    console.error('❌ Update invoice status error:', err);
    return res.status(500).json({ error: 'Failed to update invoice status' });
  }
});

// 🗑️ DELETE /api/invoices/:id — ยกเลิกใบแจ้งหนี้ (Soft-cancel)
router.delete('/:id', authenticateToken, ensureInvoiceAccess, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await cancelInvoiceById({
      invoiceId: id,
      reason: req.body?.reason || null,
      userId: req.user?.id || null,
      io: req.app.get('io')
    });

    res.json({
      success: true,
      message: result.message,
      cancelled_invoice_id: result.cancelledInvoiceId
    });
  } catch (err) {
    if (err?.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('❌ Cancel invoice error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการยกเลิกใบแจ้งหนี้' });
  }
});

// 🗑️ DELETE /api/invoices/:id/items/:itemId — ลบ item เดี่ยว (กันสิทธิ์)
router.delete('/:id/items/:itemId', authenticateToken, ensureInvoiceAccess, async (req, res) => {
  const { id, itemId } = req.params;

  try {
    const [result] = await db.promise().query(
      'DELETE FROM quotation_items WHERE quotation_id = ? AND id = ?',
      [id, itemId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'ไม่พบรายการสินค้านี้' });
    }
    res.json({ success: true, message: '🗑️ ลบรายการสินค้าสำเร็จ' });
  } catch (err) {
    console.error('❌ Delete invoice item error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการลบรายการสินค้า' });
  }
});

module.exports = router;
module.exports.createInvoiceFromMonthlyTax = createInvoiceFromMonthlyTax;
