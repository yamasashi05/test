const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const { generateInvoiceNoPerCompanyTeam } = require('../utils/sequenceGenerator');
const mailer = require('../utils/mailer');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });


/* ────────────────────────────────────────────────────────────
 * Utils & Helpers
 * ──────────────────────────────────────────────────────────── */

// คืน YYYY-MM-DD จากสตริงวันที่ (หรือ null)
const toDateOnly = (dateStr) => {
  if (!dateStr) return null;
  return String(dateStr).slice(0, 10);
};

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
          null,                      // quotation_no (ไม่ใช้สำหรับ invoice ตรง)
          toDateOnly(data.invoice_date),
          toDateOnly(data.invoice_date),
          toDateOnly(data.due_date),
          invoiceRef,
          'approved',                // quotation_status
          'issued',                  // invoice_status
          1,                         // is_invoice = 1
          data.customer_id || null,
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
          data.vat_percent,          // อนุญาต null ถ้า multi-rate
          data.total || 0,
          data.withholding_percent || 0,
          data.withholding_amount || 0,
          data.wht_mode || 'none',
          data.notes || '',
          data.created_by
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
    customer_id,   // ✅ new field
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

  // Look up customer info
  const [[cust]] = await db.promise().query(
    'SELECT name, tax_id, address FROM customers WHERE id = ?',
    [customer_id]
  );
  if (!cust) {
    return res.status(400).json({ error: 'Customer not found' });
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

    // INSERT หัว invoice
    const { invoice_id, invoice_ref } = await insertInvoiceWithRetry(connection, {
      company_id, team_id, invoice_date, due_date,
      customer_id,                  // ✅
      customer_name: cust.name,     // snapshot
      customer_tax_id: cust.tax_id, // snapshot
      customer_address: cust.address, // snapshot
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

    // Load customer
    const [[customerRow]] = await connection.query(
      'SELECT id, name, email FROM customers WHERE id = ?',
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

            // Get customer by id
            const [[customerRow]] = await connection.query(
                'SELECT id, name, email, tax_id, address FROM customers WHERE id = ?',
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

            // Send email
            await mailer.sendInvoiceEmail({
                to: targetEmail,
                subject: req.body.subject || `Invoice ${invoice.invoice_ref || invoice.quotation_no || ''}`,
                body: emailBody,
                quotation: invoice,
                company: companyRow,
                items: itemsRows,
                copyType: 'ต้นฉบับ',
                attachments: attachments // Pass attachments to mailer
            });

            res.json({ success: true, message: 'Invoice email sent' });
        } catch (err) {
            console.error('❌ Send invoice email error:', err.message);
            res.status(500).json({ error: 'Failed to send invoice email', details: err.message });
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
    notes, customer_name, customer_address, customer_tax_id,
    contact_name, contact_phone, project_name,
    sales_channel, sales_person, customer_id,
    items = []
  } = req.body;

  if (!invoice_date || !customer_name || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'ข้อมูลไม่ครบ' });
  }

  const [[cust]] = await db.promise().query(
    'SELECT name, tax_id, address FROM customers WHERE id = ?',
    [customer_id]
  );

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
        total=?, notes=?,
        customer_id=?, customer_name=?, customer_address=?, customer_tax_id=?,
        contact_name=?, contact_phone=?, project_name=?, sales_channel=?, sales_person=?,
        subtotal=?, updated_at=CURRENT_TIMESTAMP
      WHERE id=? AND is_invoice=1`,
      [
        toDateOnly(invoice_date), toDateOnly(due_date), payment_method || '', wht_mode || 'none',
        withholding_percent, withholding_amount, vat_percent, vat, totalDiscount,
        total, notes || '',
        customer_id, cust?.name || '', cust?.address || '', cust?.tax_id || '',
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

// PUT /api/invoices/:id/status -- restore a cancelled invoice without cloning
router.put('/:id/status', authenticateToken, ensureInvoiceAccess, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};
  const targetStatus = String(status || '').toLowerCase();

  if (!['issued', 'cancelled'].includes(targetStatus)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();

    const [[invoice]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [id]
    );
    if (!invoice) {
      await connection.rollback();
      return res.status(404).json({ error: 'Invoice not found' });
    }

    // Already issued? short-circuit
    if (targetStatus === 'issued' && invoice.invoice_status === 'issued') {
      await connection.rollback();
      return res.json({ success: true });
    }

    if (targetStatus === 'issued') {
      // ✅ Approve/issue invoice
      await connection.query(
        `UPDATE quotations
           SET invoice_status = 'issued',
               quotation_status = 'approved',
               approveIVBy = ?,
               updated_at = NOW()
         WHERE id = ? AND is_invoice = 1`,
        [req.user.id || null, id]
      );

      // Clean up any previously archived cancelled invoices by matching cancelled invoice_ref (not orig_invoice_id)
      if (invoice.invoice_ref) {
        const [archived] = await connection.query(
          'SELECT id FROM cancelled_invoices WHERE invoice_ref = ?',
          [invoice.invoice_ref]
        );
        if (archived.length) {
          const ids = archived.map(r => r.id);
          await connection.query('DELETE FROM cancelled_invoice_items WHERE cancelled_invoice_id IN (?)', [ids]);
          await connection.query('DELETE FROM cancelled_invoices WHERE id IN (?)', [ids]);
        }
      }
    }

    if (targetStatus === 'cancelled') {
      // ✅ Archive invoice first
      const [arch] = await connection.query(
        `INSERT INTO cancelled_invoices (
           orig_invoice_id, company_id, team_id, invoice_ref,
           invoice_date, due_date, payment_method,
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
          invoice.id, invoice.company_id, invoice.team_id, invoice.invoice_ref,
          invoice.invoice_date, invoice.due_date, invoice.payment_method || '',
          invoice.customer_name, invoice.customer_tax_id || '', invoice.customer_address || '',
          invoice.contact_name || '', invoice.contact_phone || '', invoice.project_name || '',
          invoice.sales_channel || '', invoice.sales_person || '',
          invoice.notes || '', invoice.subtotal || 0, invoice.discount || 0, invoice.vat_percent, invoice.vat || 0, invoice.total || 0,
          invoice.wht_mode || 'none', invoice.withholding_percent || 0, invoice.withholding_amount || 0,
          invoice.quotation_status || 'approved', 'cancelled', 1,
          invoice.created_by || null, invoice.approveIVBy || null, invoice.created_at || null,
          req.user?.id || null, 'Cancelled via API'
        ]
      );
      const cancelledInvoiceId = arch.insertId;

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
            cancelledInvoiceId,
            it.product_code || '', it.description || '', it.quantity || 0, it.unit_price || 0, it.remark || '',
            it.item_discount || 0, it.item_wht_mode || 'none', it.item_wht_value || 0,
            it.item_vat_percent || 0, it.item_vat_amount || 0
          ]
        );
      }

      // Update original invoice
      await connection.query(
        `UPDATE quotations
           SET invoice_status = 'cancelled',
               quotation_status = 'approved',
               updated_at = NOW()
         WHERE id = ? AND is_invoice = 1`,
        [id]
      );
    }

    await connection.commit();

    const [[updated]] = await db.promise().query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [id]
    );

    const io = req.app.get('io');
    io.emit('invoiceStatusUpdated', { id: Number(id), status: targetStatus });

    return res.json({ success: true, data: updated });
  } catch (err) {
    await connection.rollback();
    console.error('PUT /api/invoices/:id/status error:', err);
    return res.status(500).json({ error: 'Failed to change invoice status' });
  } finally {
    connection.release();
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

// 🗑️ DELETE /api/invoices/:id — ยกเลิกใบแจ้งหนี้ (Soft-cancel)
router.delete('/:id', authenticateToken, ensureInvoiceAccess, async (req, res) => {
  const { id } = req.params;
  const connection = await db.promise().getConnection();

  try {
    // ถ้ามีใบเสร็จแล้ว ไม่อนุญาตให้ยกเลิก (คงกติกาเดิม)
    const [[chk]] = await connection.query(
      `SELECT (SELECT COUNT(*) FROM receipts r WHERE r.invoice_id = q.id) AS rc
         FROM quotations q WHERE q.id = ? AND q.is_invoice = 1`,
      [id]
    );
    if (!chk) return res.status(404).json({ error: 'ไม่พบใบแจ้งหนี้' });
    if (Number(chk.rc) > 0) {
      return res.status(400).json({ error: 'มีใบเสร็จผูกอยู่ ไม่สามารถยกเลิกใบแจ้งหนี้ได้' });
    }

    await connection.beginTransaction();
    await connection.query('UPDATE quotations SET invoice_status = ? WHERE id = ? AND is_invoice = 1', ['cancelled', id]);
    await connection.commit();
    res.json({ success: true, message: '🚫 ยกเลิกใบแจ้งหนี้แล้ว' });
  } catch (err) {
    await connection.rollback();
    console.error('❌ Cancel invoice error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการยกเลิกใบแจ้งหนี้' });
  } finally {
    connection.release();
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
