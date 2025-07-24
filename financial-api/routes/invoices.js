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
      // ปรับให้รองรับ field ใหม่ทั้งหมด
      const {
        product_code, description, quantity, unit_price, remark,
        item_discount = 0, item_wht_mode = 'none', item_wht_value = 0,
        item_vat_percent = 7
      } = item;

      // ✅ คำนวณ amount ต่าง ๆ ใน backend
      const afterDiscount = (unit_price * quantity) - (item_discount || 0);
      let item_wht = 0;
      if (item_wht_mode === 'percent') {
        item_wht = (afterDiscount * (item_wht_value || 0)) / 100;
      } else if (item_wht_mode === 'amount') {
        item_wht = item_wht_value || 0;
      }
      const item_vat_amount = (afterDiscount * (item_vat_percent || 0)) / 100;
      console.log('==== Invoice POST Payload ====');
      console.log({
        subtotal, discount, vat_percent, vat, total,
        withholding_percent, withholding_amount, wht_mode,
        // เพิ่ม field อื่นๆที่สำคัญด้วย
      });

      await connection.query(
        `INSERT INTO quotation_items (
          quotation_id, product_code, description, quantity, unit_price, remark,
          item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          invoice_id, product_code || '', description || '', quantity || 0, unit_price || 0, remark || '',
          item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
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

// 📥 PUT: อัปเดตใบแจ้งหนี้ (ยังไม่รวม logic อัปเดต item ทีละรายการ ถ้าต้องการบอกได้)
router.put('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const {
    invoice_date, due_date, payment_method, wht_mode, wht_value,
    vat_percent, notes, discount, customer_name, customer_address,
    customer_tax_id, contact_name, contact_phone, project_name,
    items = []
  } = req.body;

  const connection = await db.promise().getConnection();

  try {
    await connection.beginTransaction();

    const dateOnlyInvoice = toDateOnly(invoice_date);
    const dateOnlyDue = toDateOnly(due_date);

    // 1. ======= สรุปยอดจาก items จริง ========
    // subtotal = ผลรวม (unit_price * quantity - item_discount) ทุกแถว
    // vat = ผลรวม vat ทุกรายการ (คิดตามแต่ละ item)
    // wht = ผลรวม wht ทุกรายการ (คิดตามแต่ละ item)
    let subtotal = 0, vat = 0, wht = 0;
    for (const it of items) {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unit_price || 0);
      const discountItem = Number(it.item_discount || 0);
      const afterDiscount = (price * qty) - discountItem;
      subtotal += afterDiscount;
      vat += afterDiscount * (Number(it.item_vat_percent || 0) / 100);
      if (it.item_wht_mode === 'percent') wht += afterDiscount * (Number(it.item_wht_value || 0) / 100);
      if (it.item_wht_mode === 'amount') wht += Number(it.item_wht_value || 0);
    }

    // สรุปรวม (รวมทั้งบิล)
    const discountValue = Number(discount || 0);
    const total = subtotal + vat - wht - discountValue;

    // 2. อัปเดต table quotations
    await connection.query(
      `UPDATE quotations SET 
        invoice_date=?, due_date=?, payment_method=?, wht_mode=?, 
        withholding_percent=?, withholding_amount=?, vat_percent=?, vat=?, discount=?, 
        total=?, notes=?, customer_name=?, customer_address=?, customer_tax_id=?, 
        contact_name=?, contact_phone=?, project_name=?, updated_at=CURRENT_TIMESTAMP 
        WHERE id=?`,
      [
        dateOnlyInvoice, dateOnlyDue, wht_mode, wht_mode,
        0, 0, 0, vat, discountValue,
        total, notes, customer_name, customer_address, customer_tax_id,
        contact_name, contact_phone, project_name, id
      ]
    );

    // 3. ลบรายการสินค้าเดิมทั้งหมดของ invoice นี้
    await connection.query(
      'DELETE FROM quotation_items WHERE quotation_id = ?', [id]
    );

    // 4. Insert รายการสินค้าใหม่ตาม items ที่ส่งมา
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

    // ========== LOG ==============
    console.log('=== PUT /invoices/:id Debug (CALC from items) ===');
    console.log({
      subtotal, vat, wht, discount: discountValue, total,
      itemsCount: items.length
    });

    await connection.commit();

    res.json({
      success: true,
      message: '✅ อัปเดตใบแจ้งหนี้และรายการสินค้าเรียบร้อย',
      calculated: { subtotal, vat, wht, discount: discountValue, total }
    });
  } catch (err) {
    await connection.rollback();
    console.error('❌ Invoice update error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการอัปเดตใบแจ้งหนี้' });
  } finally {
    connection.release();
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

module.exports = router;
