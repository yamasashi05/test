const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// 🔧 ฟังก์ชันตัดเวลาออกให้เหลือ YYYY-MM-DD
const toDateOnly = (dateStr) => {
  if (!dateStr) return null;
  return dateStr.slice(0, 10);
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
          null,
          data.invoice_date,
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
// POST /api/invoices
router.post('/', authenticateToken, async (req, res) => {
  const {
    company_id, team_id, invoice_date, due_date,
    customer_name, customer_tax_id, customer_address,
    contact_name, contact_phone, project_name, payment_method,
    sales_channel, sales_person,
    wht_mode, notes,
    items = []
  } = req.body;

  if (!company_id || !team_id || !invoice_date || !customer_name) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // ====== คำนวณ discount, subtotal, vat, total, WHT ======
  let subtotal = 0;
  let vat = 0;
  let totalDiscount = 0;
  let withholding_amount = 0;
  let withholding_percent = 0; // เอาจากรายการแรกหรือมากสุดก็ได้
  let vat_percent = 0;

  for (const it of items) {
    const qty = Number(it.quantity || 0);
    const price = Number(it.unit_price || 0);
    const itemDiscount = Number(it.item_discount || 0);
    const afterDiscount = (price * qty);
    subtotal += afterDiscount;
    totalDiscount += itemDiscount;
    const itemVatPercent = Number(it.item_vat_percent || 0);
    vat += afterDiscount * (itemVatPercent / 100);
    vat_percent = itemVatPercent || vat_percent;

    let item_wht = 0;
    if (it.item_wht_mode === 'percent') {
      item_wht = afterDiscount * (Number(it.item_wht_value || 0) / 100);
      withholding_percent = Number(it.item_wht_value || 0);
    } else if (it.item_wht_mode === 'amount') {
      item_wht = Number(it.item_wht_value || 0);
    }
    withholding_amount += item_wht;
  }

  const total = subtotal + vat - withholding_amount - totalDiscount;

  const connection = await db.promise().getConnection();
  const created_by = req.user.id;

  try {
    await connection.beginTransaction();

    const { invoice_id, invoice_ref } = await insertInvoiceWithRetry(connection, {
      company_id, team_id, invoice_date, due_date,
      customer_name, customer_tax_id, customer_address,
      contact_name, contact_phone, project_name, payment_method,
      sales_channel, sales_person,
      subtotal,
      discount: totalDiscount,  // <<<<<< ใช้ที่คำนวณเอง
      vat_percent,
      vat,
      total,
      withholding_percent,
      withholding_amount,
      wht_mode,
      notes,
      created_by
    });

    for (const item of items) {
      const {
        product_code, description, quantity, unit_price, remark,
        item_discount = 0, item_wht_mode = 'none', item_wht_value = 0,
        item_vat_percent = 7
      } = item;

      const qty = Number(quantity || 0);
      const price = Number(unit_price || 0);
      const discountItem = Number(item_discount || 0);
      const afterDiscount = (price * qty);
      let item_wht = 0;
      if (item_wht_mode === 'percent') {
        item_wht = afterDiscount * (Number(item_wht_value || 0) / 100);
      } else if (item_wht_mode === 'amount') {
        item_wht = Number(item_wht_value || 0);
      }
      const item_vat_amount = afterDiscount * (Number(item_vat_percent || 0) / 100);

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




// 📥 PUT: อัปเดตใบแจ้งหนี้และรายการสินค้า
// 📥 PUT: อัปเดตใบแจ้งหนี้และรายการสินค้า
router.put('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const {
    invoice_date, due_date, payment_method, wht_mode,
    notes, customer_name, customer_address, customer_tax_id,
    contact_name, contact_phone, project_name,
    sales_channel, sales_person,
    items = []
  } = req.body;

  if (!invoice_date || !customer_name || !items || items.length === 0) {
    return res.status(400).json({ error: 'ข้อมูลไม่ครบ' });
  }

  const connection = await db.promise().getConnection();

  try {
    await connection.beginTransaction();

    // ==== คำนวณยอดรวมใหม่ ====
    let subtotal = 0, vat = 0, wht = 0, vat_percent = 0;
    let withholding_percent = 0, withholding_amount = 0;
    let totalDiscount = 0; // <<<<<<<<<<<<<<<<<<<

    for (const it of items) {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unit_price || 0);
      const itemDiscount = Number(it.item_discount || 0);
      const afterDisc = (price * qty) - itemDiscount;
      subtotal += afterDisc;
      vat += afterDisc * (Number(it.item_vat_percent || 0) / 100);

      vat_percent = Number(it.item_vat_percent || vat_percent);

      let item_wht = 0;
      if (it.item_wht_mode === 'percent') {
        item_wht = afterDisc * (Number(it.item_wht_value || 0) / 100);
        withholding_percent = Number(it.item_wht_value || 0);
      }
      if (it.item_wht_mode === 'amount') {
        item_wht = Number(it.item_wht_value || 0);
      }
      wht += item_wht;

      totalDiscount += itemDiscount; // <<<<<<<<<<<<<<<<<<<
    }
    withholding_amount = wht; // <<<<<< สำคัญ!
    const total = subtotal + vat - wht - totalDiscount;

    // 1. อัปเดต table quotations
    await connection.query(
      `UPDATE quotations SET 
    invoice_date=?, due_date=?, payment_method=?, wht_mode=?, 
    withholding_percent=?, withholding_amount=?, vat_percent=?, vat=?, discount=?, 
    total=?, notes=?, customer_name=?, customer_address=?, customer_tax_id=?, 
    contact_name=?, contact_phone=?, project_name=?, sales_channel=?, sales_person=?,
    subtotal=?,                  -- <<<< เพิ่มบรรทัดนี้
    updated_at=CURRENT_TIMESTAMP 
    WHERE id=?`,
      [
        toDateOnly(invoice_date), toDateOnly(due_date), payment_method || '', wht_mode || 'none',
        withholding_percent, withholding_amount, vat_percent, vat, totalDiscount,
        total, notes || '', customer_name, customer_address || '', customer_tax_id || '',
        contact_name || '', contact_phone || '', project_name || '', sales_channel || '', sales_person || '',
        subtotal,                   // <<<< เพิ่มบรรทัดนี้
        id
      ]
    );


    // 2. ลบสินค้าเดิมทั้งหมด
    await connection.query('DELETE FROM quotation_items WHERE quotation_id = ?', [id]);

    // 3. Insert รายการสินค้าใหม่
    for (const it of items) {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unit_price || 0);
      const discountItem = Number(it.item_discount || 0);
      const afterDiscountItem = (price * qty) - discountItem;
      let item_wht = 0;
      if (it.item_wht_mode === 'percent') {
        item_wht = afterDiscountItem * (Number(it.item_wht_value || 0) / 100);
      } else if (it.item_wht_mode === 'amount') {
        item_wht = Number(it.item_wht_value || 0);
      }
      const item_vat_amount = afterDiscountItem * (Number(it.item_vat_percent || 0) / 100);

      await connection.query(
        `INSERT INTO quotation_items (
          quotation_id, product_code, description, quantity, unit_price, remark,
          item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, it.product_code || '', it.description || '', qty, price, it.remark || '',
          discountItem, it.item_wht_mode, it.item_wht_value, it.item_vat_percent, item_vat_amount
        ]
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: '✅ อัปเดตใบแจ้งหนี้และรายการสินค้าเรียบร้อย',
      calculated: { subtotal, vat, wht, discount: totalDiscount, total }
    });
  } catch (err) {
    await connection.rollback();
    console.error('❌ Invoice update error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการอัปเดตใบแจ้งหนี้' });
  } finally {
    connection.release();
  }
});


// 📄 GET: ใบแจ้งหนี้ทั้งหมดของทีม
// GET /api/invoices?company_id=...&team_id=...
router.get('/', authenticateToken, async (req, res) => {
  const { company_id, team_id, page = 1, limit = 25 } = req.query;
  const userId = req.user.id;

  if (!company_id) return res.status(400).json({ error: 'company_id is required' });
  if (!team_id) return res.status(400).json({ error: 'team_id is required' });

  try {
    // check team member
    const [check] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [userId, team_id]
    );
    if (check.length === 0) {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดูทีมนี้' });
    }
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let sql = `
SELECT q.*, u.username AS created_by_username,
       MIN(qi.description) AS description,
       MIN(qi.product_code) AS product_code,
       GROUP_CONCAT(r.receipt_ref ORDER BY r.receipt_date ASC SEPARATOR ', ') as receipt_refs
  FROM quotations q
  LEFT JOIN users u ON q.created_by = u.id
  LEFT JOIN (
    SELECT quotation_id, description, product_code
    FROM quotation_items
    WHERE id IN (
      SELECT MIN(id) FROM quotation_items GROUP BY quotation_id
    )
  ) qi ON qi.quotation_id = q.id
  LEFT JOIN receipts r ON r.invoice_id = q.id
  WHERE q.company_id = ? AND q.team_id = ? AND q.is_invoice = 1
    AND q.invoice_ref IS NOT NULL AND q.invoice_ref != ''
  GROUP BY q.id
  ORDER BY q.created_at DESC LIMIT ? OFFSET ?
`;

    const params = [company_id, team_id, parseInt(limit), offset];
    const [rows] = await db.promise().query(sql, params);

    // COUNT
    let countSql = `
      SELECT COUNT(*) as total 
      FROM quotations 
      WHERE company_id = ? AND team_id = ? AND is_invoice = 1
        AND invoice_ref IS NOT NULL AND invoice_ref != ''
    `;
    const countParams = [company_id, team_id];
    const [countRes] = await db.promise().query(countSql, countParams);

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
// ... [ส่วน import และฟังก์ชันข้างบน เหมือนเดิม] ...



// 📤 DELETE: ใบแจ้งหนี้ทั้งใบ (รวมรายการ)
router.delete('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const connection = await db.promise().getConnection();

  try {
    await connection.beginTransaction();
    // ลบ items ก่อน (foreign key constraint)
    await connection.query('DELETE FROM quotation_items WHERE quotation_id = ?', [id]);
    // ลบหัว invoice
    const [result] = await connection.query('DELETE FROM quotations WHERE id = ?', [id]);
    await connection.commit();

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'ไม่พบใบแจ้งหนี้ที่ต้องการลบ' });
    }

    res.json({ success: true, message: '🗑️ ลบใบแจ้งหนี้สำเร็จ' });
  } catch (err) {
    await connection.rollback();
    console.error('❌ Delete invoice error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการลบใบแจ้งหนี้' });
  } finally {
    connection.release();
  }
});

// 📤 DELETE: เฉพาะ item เดียว (optional)
router.delete('/:id/items/:itemId', authenticateToken, async (req, res) => {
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
