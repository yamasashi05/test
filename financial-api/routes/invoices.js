const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// 🔧 ฟังก์ชันตัดเวลาออกให้เหลือ YYYY-MM-DD
const toDateOnly = (dateStr) => {
  if (!dateStr) return null;
  return dateStr.slice(0, 10); // '2025-07-14T17:00:00.000Z' → '2025-07-14'
};
// Generate IVYYMMxxx
async function generateInvoiceNo(connection) {
  const today = new Date();
  const yy = String(today.getFullYear()).slice(-2);
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const prefix = `IV${yy}${mm}`;

  const [rows] = await connection.query(
    `SELECT invoice_ref FROM quotations WHERE invoice_ref LIKE ? ORDER BY invoice_ref DESC LIMIT 1`,
    [`${prefix}%`]
  );

  if (rows.length > 0) {
    const last = rows[0].invoice_ref;
    const num = parseInt(last.slice(prefix.length)) + 1;
    return `${prefix}${String(num).padStart(3, '0')}`;
  } else {
    return `${prefix}001`;
  }
}

// Insert invoice
// Insert invoice (quotation with is_invoice=true)
async function insertInvoiceWithRetry(connection, data, maxRetries = 5) {
  let attempt = 0;
  while (attempt < maxRetries) {
    const invoiceRef = await generateInvoiceNo(connection);
    console.log(`📝 Attempting insert with invoice_ref: ${invoiceRef}`);
    try {
      const [result] = await connection.query(
        `INSERT INTO quotations (
          company_id, team_id, quotation_no, quotation_date,
          invoice_date, due_date, invoice_ref, status, is_invoice,
          customer_name, customer_tax_id, customer_address,
          contact_name, contact_phone, project_name, payment_method,
          sales_channel, sales_person,
          subtotal, discount, vat, vat_percent, total,
          withholding_percent, withholding_amount, wht_mode,
          notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.company_id,
          data.team_id,
          null, // 👈 ชัดเจนว่าไม่ใช้ quotation_no สำหรับ invoice
          data.invoice_date,         // ใช้ invoice_date เป็น quotation_date ด้วย
          data.invoice_date,
          data.due_date,
          invoiceRef,
          'approved',
          true,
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
          data.vat_percent || 0,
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
        console.warn(`🔁 Duplicate invoice_ref ${invoiceRef}, retrying... (attempt ${attempt + 1})`);
        attempt++;
      } else {
        throw err;
      }
    }
  }

  throw new Error('Exceeded retry limit for generating unique invoice_ref');
}


// POST /api/invoices
router.post('/', authenticateToken, async (req, res) => {
  const {
    company_id, team_id, invoice_date, due_date,
    customer_name, customer_tax_id, customer_address,
    contact_name, contact_phone, project_name, payment_method,
    sales_channel, sales_person,
    subtotal, discount, vat_percent, vat, total,
    withholding_percent, withholding_amount, wht_mode, notes,
    items = []
  } = req.body;

  if (!company_id || !team_id || !invoice_date || !customer_name) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const connection = await db.promise().getConnection();
  const created_by = req.user.id;

  try {
    await connection.beginTransaction();

    const { invoice_id, invoice_ref } = await insertInvoiceWithRetry(connection, {
      company_id, team_id, invoice_date, due_date,
      customer_name, customer_tax_id, customer_address,
      contact_name, contact_phone, project_name, payment_method,
      sales_channel, sales_person,
      subtotal, discount, vat_percent, vat, total,
      withholding_percent, withholding_amount, wht_mode, notes,
      created_by
    });

    for (const item of items) {
      const { product_code, description, quantity, unit_price, remark } = item;
      await connection.query(
        `INSERT INTO quotation_items (quotation_id, product_code, description, quantity, unit_price, remark)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [invoice_id, product_code || '', description || '', quantity || 0, unit_price || 0, remark || '']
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
// 📥 PUT: อัปเดตใบแจ้งหนี้
router.put('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const {
    invoice_date,
    due_date,
    payment_method,
    wht_mode,
    wht_value,
    vat_percent,
    notes,
    discount,
    customer_name,
    customer_address,
    customer_tax_id,
    contact_name,
    contact_phone,
    project_name
  } = req.body;

  try {
    const dateOnlyInvoice = toDateOnly(invoice_date);
    const dateOnlyDue = toDateOnly(due_date);

    // 🔍 ดึง subtotal จาก quotations
    const [[quotation]] = await db.promise().query(
      'SELECT subtotal FROM quotations WHERE id = ?',
      [id]
    );

    const subtotal = parseFloat(quotation?.subtotal || 0);
    const afterDiscount = subtotal - (parseFloat(discount) || 0);
    const vat = (afterDiscount * parseFloat(vat_percent || 0)) / 100;

    let withholding_percent = 0;
    let withholding_amount = 0;

    if (wht_mode === 'percent') {
      withholding_percent = parseFloat(wht_value || 0);
      withholding_amount = (afterDiscount * withholding_percent) / 100;
    } else if (wht_mode === 'amount') {
      withholding_amount = parseFloat(wht_value || 0);
    }

    const total = afterDiscount + vat - withholding_amount;

    const sql = `
      UPDATE quotations
      SET 
        invoice_date = ?,
        due_date = ?,
        payment_method = ?,
        wht_mode = ?,
        withholding_percent = ?,
        withholding_amount = ?,
        vat_percent = ?,
        vat = ?,
        discount = ?,
        total = ?,
        notes = ?,
        customer_name = ?,
        customer_address = ?,
        customer_tax_id = ?,
        contact_name = ?,
        contact_phone = ?,
        project_name = ?,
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
      vat_percent,
      vat,
      discount,
      total,
      notes,
      customer_name,
      customer_address,
      customer_tax_id,
      contact_name,
      contact_phone,
      project_name,
      id
    ]);

    res.json({
      success: true,
      message: '✅ อัปเดตใบแจ้งหนี้สำเร็จ',
      calculated: {
        subtotal,
        afterDiscount,
        vat,
        withholding_percent,
        withholding_amount,
        total
      }
    });
  } catch (err) {
    console.error('❌ Invoice update error:', err);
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
