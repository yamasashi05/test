const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// ✅ สร้างเลขใบเสนอราคาแบบ YYMMxxx
async function generateQuotationNo(connection) {
  const today = new Date();
  const yy = String(today.getFullYear()).slice(-2);
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const prefix = `QT${yy}${mm}`;

  const [rows] = await connection.query(
    `SELECT quotation_no FROM quotations WHERE quotation_no LIKE ? ORDER BY quotation_no DESC LIMIT 1`,
    [`${prefix}%`]
  );

  if (rows.length > 0) {
    const last = rows[0].quotation_no;
    const num = parseInt(last.slice(prefix.length)) + 1;
    return `${prefix}${String(num).padStart(3, '0')}`;
  } else {
    return `${prefix}001`;
  }
}

// ✅ เพิ่มใบเสนอราคาพร้อม Retry หากเลขซ้ำ
async function insertQuotationWithRetry(connection, data, maxRetries = 5) {
  let attempt = 0;
  while (attempt < maxRetries) {
    const quotation_no = await generateQuotationNo(connection);
    try {
      const [result] = await connection.query(
        `INSERT INTO quotations (
          company_id, team_id, quotation_no, quotation_date, expire_date, customer_name,
          customer_tax_id, customer_address, project_name, notes, discount,
          subtotal, vat, total, wht_mode, withholding_percent, withholding_amount, status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.company_id,
          data.team_id,
          quotation_no,
          data.quotation_date,
          data.expire_date || null,
          data.customer_name,
          data.customer_tax_id || '',
          data.customer_address || '',
          data.project_name || '',
          data.notes || '',
          data.discount || 0,
          data.subtotal || 0,
          data.vat || 0,
          data.total || 0,
          data.wht_mode || 'none',
          data.withholding_percent || 0,
          data.withholding_amount || 0,
          data.status || 'draft',
          data.created_by || null   // <<== ส่ง id ของ user ที่ login
        ]
      );
      return { quotation_id: result.insertId, quotation_no };
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        console.warn(`🔁 Duplicate quotation_no ${quotation_no}, retrying...`);
        attempt++;
      } else {
        throw err;
      }
    }
  }
  throw new Error('Exceeded retry limit for generating unique quotation_no');
}

router.get('/my-teams', authenticateToken, async (req, res) => {
  const [rows] = await db.promise().query(
    'SELECT t.id, t.name, tu.role FROM teams t JOIN teams_users tu ON t.id = tu.team_id WHERE tu.user_id = ?',
    [req.user.id]
  );
  res.json(rows);
});


// 📄 GET: ใบเสนอราคาทั้งหมดของทีม
router.get('/', authenticateToken, async (req, res) => {
  const { company_id, team_id, page = 1, limit = 25, is_invoice } = req.query;
  const userId = req.user.id;

  if (!company_id) {
    return res.status(400).json({ error: 'company_id is required' });
  }
  if (!team_id) {
    // ต้องเลือกทีมเท่านั้น (ห้ามรวม)
    return res.status(400).json({ error: 'team_id is required' });
  }

  try {
    // ตรวจสอบว่า user สังกัด team_id นี้จริง
    const [check] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [userId, team_id]
    );
    if (check.length === 0) {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์ดูทีมนี้' });
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    let sql = `
      SELECT 
        q.*, 
        u.username AS created_by_username,
        qi.description, 
        qi.product_code,
        r.receipt_ref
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
      WHERE q.company_id = ?
        AND q.team_id = ?
    `;
    const params = [company_id, team_id];

    if (typeof is_invoice !== 'undefined') {
      sql += ' AND q.is_invoice = ?';
      params.push(Number(is_invoice));
    }

    sql += ' ORDER BY q.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [rows] = await db.promise().query(sql, params);

    // ==== COUNT ====
    let countSql = `
      SELECT COUNT(*) as total 
      FROM quotations 
      WHERE company_id = ? AND team_id = ?
    `;
    const countParams = [company_id, team_id];
    if (typeof is_invoice !== 'undefined') {
      countSql += ' AND is_invoice = ?';
      countParams.push(Number(is_invoice));
    }
    const [countRes] = await db.promise().query(countSql, countParams);

    res.json({
      data: rows,
      total: countRes[0].total,
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) {
    console.error('❌ GET quotations error:', err);
    res.status(500).json({ error: 'Failed to fetch quotations' });
  }
});




// ➕ POST: เพิ่มใบเสนอราคา
// POST /api/quotations
router.post('/', authenticateToken, async (req, res) => {
  const {
    company_id, team_id, quotation_date, expire_date,
    customer_name, customer_tax_id, customer_address,
    contact_name, contact_phone, project_name, payment_term,
    sales_channel, sales_person, notes,
    items = []
  } = req.body;

  if (!company_id || !team_id || !quotation_date || !customer_name) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // ====== คำนวณ summary ======
  let subtotal = 0;
  let vat = 0;
  let totalDiscount = 0;
  let withholding_amount = 0;
  let withholding_percent = 0;
  let vat_percent = 0;
  let wht_mode = 'none';

  for (const it of items) {
    const qty = Number(it.quantity || 0);
    const price = Number(it.unit_price || 0);
    const itemDiscount = Number(it.item_discount || 0);
    const afterDiscount = (price * qty);
    subtotal += afterDiscount;
    totalDiscount += itemDiscount;

    const itemVatPercent = Number(it.item_vat_percent || 0);
    vat += afterDiscount * (itemVatPercent / 100);
    if (itemVatPercent > 0) vat_percent = itemVatPercent; // เก็บ vat_percent สุดท้ายที่เจอ

    let item_wht = 0;
    if (it.item_wht_mode === 'percent') {
      item_wht = afterDiscount * (Number(it.item_wht_value || 0) / 100);
      withholding_percent = Number(it.item_wht_value || 0);
      wht_mode = 'percent';
    } else if (it.item_wht_mode === 'amount') {
      item_wht = Number(it.item_wht_value || 0);
      wht_mode = 'amount';
    }
    withholding_amount += item_wht;
  }

  const total = subtotal + vat - withholding_amount - totalDiscount;

  const connection = await db.promise().getConnection();
  const created_by = req.user.id;

  try {
    await connection.beginTransaction();

    // ⬇️ INSERT quotations
    const { quotation_id, quotation_no } = await insertQuotationWithRetry(connection, {
      company_id, team_id, quotation_date, expire_date,
      customer_name, customer_tax_id, customer_address,
      contact_name, contact_phone, project_name, payment_term,
      sales_channel, sales_person, notes,
      subtotal,
      discount: totalDiscount,
      vat_percent,
      vat,
      total,
      withholding_percent,
      withholding_amount,
      wht_mode,
      created_by
    });

    // ⬇️ INSERT quotation_items
    for (const item of items) {
      const {
        product_code, description, quantity, unit_price, remark,
        item_discount = 0, item_wht_mode = 'none', item_wht_value = 0, item_vat_percent = 7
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
          quotation_id, product_code || '', description || '', qty, price, remark || '',
          discountItem, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ]
      );
    }

    await connection.commit();

    const [[newQuotation]] = await connection.query('SELECT * FROM quotations WHERE id = ?', [quotation_id]);
    const io = req.app.get('io');
    io.emit('quotationCreated', newQuotation);

    res.json({ success: true, id: quotation_id, quotation_no });

  } catch (err) {
    await connection.rollback();
    console.error('❌ POST quotation error:', err);
    res.status(500).json({ error: 'Failed to create quotation' });
  } finally {
    connection.release();
  }
});



// ❌ DELETE: ลบใบเสนอราคา
router.delete('/:id', authenticateToken, async (req, res) => {
  const quotationId = req.params.id;
  const connection = await db.promise().getConnection();

  try {
    await connection.beginTransaction();

    // ลบ items ก่อน
    await connection.query('DELETE FROM quotation_items WHERE quotation_id = ?', [quotationId]);

    // ลบ quotation หลัก
    await connection.query('DELETE FROM quotations WHERE id = ?', [quotationId]);

    await connection.commit();

    // 🔔 แจ้ง frontend
    const io = req.app.get('io');
    io.emit('quotationDeleted', { id: parseInt(quotationId) }); // ✅ ส่ง id กลับ

    res.json({ success: true });
  } catch (err) {
    await connection.rollback();
    console.error('❌ DELETE quotation error:', err);
    res.status(500).json({ error: 'Failed to delete quotation' });
  } finally {
    connection.release();
  }
});



router.get('/summary', authenticateToken, async (req, res) => {
  const { team_id, company_id } = req.query;

  if (!team_id || !company_id) {
    return res.status(400).json({ error: 'team_id and company_id are required' });
  }

  try {
    // สรุปยอดรวม
    const [[summary]] = await db.promise().query(`
      SELECT 
        COUNT(*) AS total_quotations,
        COALESCE(SUM(total), 0) AS total_amount,
        COALESCE(SUM(discount), 0) AS total_discount,
        COALESCE(SUM(vat), 0) AS total_vat,
        COALESCE(SUM(withholding_amount), 0) AS total_wht
      FROM quotations
      WHERE team_id = ? AND company_id = ?
    `, [team_id, company_id]);

    // ยอดเดือนนี้
    const [[month]] = await db.promise().query(`
      SELECT COALESCE(SUM(total), 0) AS this_month_total
      FROM quotations
      WHERE team_id = ? AND company_id = ?
      AND MONTH(quotation_date) = MONTH(CURRENT_DATE())
      AND YEAR(quotation_date) = YEAR(CURRENT_DATE())
    `, [team_id, company_id]);

    // จำนวนตามสถานะ
    const [statusCountsRows] = await db.promise().query(`
      SELECT status, COUNT(*) AS count
      FROM quotations
      WHERE team_id = ? AND company_id = ?
      GROUP BY status
    `, [team_id, company_id]);

    // เพิ่ม default status ที่ไม่มีใน DB ก็ให้ค่า 0
    const status_counts = {
      draft: 0,
      approved: 0,
      sent: 0,
      cancelled: 0
    };
    for (const row of statusCountsRows) {
      status_counts[row.status] = row.count;
    }


    res.json({
      ...summary,
      this_month_total: month.this_month_total,
      status_counts
    });

  } catch (err) {
    console.error('❌ /summary error:', err);
    res.status(500).json({ error: 'Failed to fetch quotation summary' });
  }
});


router.post('/export-details', authenticateToken, async (req, res) => {
  const { ids } = req.body;
  console.log('📥 รับข้อมูล ids จาก frontend:', ids); // ✅ เช็คว่ามี ID อะไรบ้าง

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Missing quotation IDs' });
  }

  try {
    const placeholders = ids.map(() => '?').join(','); // เพื่อใช้กับ IN (?, ?, ...)
    const [rows] = await db.promise().query(
      `
   SELECT 
    q.id AS quotation_id,
    q.company_id,
    q.team_id,
    q.quotation_no,
    DATE_FORMAT(DATE_ADD(q.quotation_date, INTERVAL 7 HOUR), '%d/%m/%Y') AS quotation_date,
    q.status,
    q.invoice_ref,
    q.customer_name,
    q.customer_address,
    q.customer_tax_id,
    q.contact_name,
    q.contact_phone,
    q.project_name,
    q.sales_channel,
    q.sales_person,
    q.subtotal,
    q.discount,
    q.vat_percent, 
    q.vat,
    q.total AS total,
    q.withholding_percent,
    q.withholding_amount,
    q.notes,
    q.created_by,
    DATE_FORMAT(DATE_ADD(q.created_at, INTERVAL 7 HOUR), '%d/%m/%Y %H:%i:%s') AS created_at,
    DATE_FORMAT(DATE_ADD(q.updated_at, INTERVAL 7 HOUR), '%d/%m/%Y %H:%i:%s') AS updated_at,

    qi.id AS item_id,
    qi.quotation_id AS item_quotation_id,
    qi.product_code,
    qi.description,
    qi.quantity,
    qi.unit_price,
    (qi.quantity * qi.unit_price) AS item_total,
    qi.remark

  FROM quotations q
  LEFT JOIN quotation_items qi ON q.id = qi.quotation_id
  WHERE q.id IN (${placeholders})
  ORDER BY q.id ASC
  `,
      ids
    );

    console.log('🟢 จำนวนแถวที่ดึงได้:', rows.length);
    console.log('🧾 ตัวอย่างแถวแรก:', rows[0]); // ดูโครงสร้าง object
    res.json(rows);
  } catch (err) {
    console.error('❌ Export fetch error:', err);
    res.status(500).json({ error: 'Failed to export quotation details' });
  }
});

// GET /api/quotations/:id
router.get('/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    const [[quotation]] = await db.promise().query(
      `SELECT q.*, u.username AS created_by_username
   FROM quotations q
   LEFT JOIN users u ON q.created_by = u.id
   WHERE q.id = ?`,
      [id]
    );


    // console.log('📄 GET quotation:', quotation);

    if (!quotation) {
      return res.status(404).json({ error: 'ไม่พบใบเสนอราคา' });
    }

    const [items] = await db.promise().query(
      'SELECT * FROM quotation_items WHERE quotation_id = ?',
      [id]
    );

    quotation.items = items;
    res.json(quotation);

  } catch (err) {
    console.error('❌ GET quotation error:', err);
    res.status(500).json({ error: 'Failed to fetch quotation' });
  }
});

// ✏️ PUT: อัปเดตใบเสนอราคา
router.put('/:id', authenticateToken, async (req, res) => {
  const quotationId = req.params.id;
  const {
    quotation_date, expire_date,
    invoice_ref, customer_name, customer_tax_id, customer_address,
    contact_name, contact_phone, project_name,
    sales_channel, sales_person, notes,
    items = []
  } = req.body;

  // ===== คำนวณ summary =====
  let subtotal = 0;
  let vat = 0;
  let totalDiscount = 0;
  let withholding_amount = 0;
  let withholding_percent = 0;
  let vat_percent = 0;
  let wht_mode = 'none';

  for (const it of items) {
    const qty = Number(it.quantity || 0);
    const price = Number(it.unit_price || 0);
    const itemDiscount = Number(it.item_discount || 0);
    const afterDiscount = (price * qty);
    subtotal += afterDiscount;
    totalDiscount += itemDiscount;

    const itemVatPercent = Number(it.item_vat_percent || 0);
    vat += afterDiscount * (itemVatPercent / 100);
    if (itemVatPercent > 0) vat_percent = itemVatPercent;

    let item_wht = 0;
    if (it.item_wht_mode === 'percent') {
      item_wht = afterDiscount * (Number(it.item_wht_value || 0) / 100);
      withholding_percent = Number(it.item_wht_value || 0);
      wht_mode = 'percent';
    } else if (it.item_wht_mode === 'amount') {
      item_wht = Number(it.item_wht_value || 0);
      wht_mode = 'amount';
    }
    withholding_amount += item_wht;
  }

  const total = subtotal + vat - withholding_amount - totalDiscount;

  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();

    // 1. อัปเดตใบเสนอราคาหลัก (ลบ payment_term)
    await connection.query(`
      UPDATE quotations SET 
        quotation_date = ?, 
        expire_date = ?, 
        invoice_ref = ?, customer_name = ?, customer_tax_id = ?, customer_address = ?,
        contact_name = ?, contact_phone = ?, project_name = ?,
        sales_channel = ?, sales_person = ?, subtotal = ?, discount = ?, vat_percent = ?, vat = ?, total = ?,
        withholding_percent = ?, withholding_amount = ?, wht_mode = ?, notes = ?, updated_at = NOW()
      WHERE id = ?
    `, [
      quotation_date, expire_date,
      invoice_ref, customer_name, customer_tax_id, customer_address,
      contact_name, contact_phone, project_name,
      sales_channel, sales_person,
      subtotal, totalDiscount, vat_percent, vat, total,
      withholding_percent, withholding_amount, wht_mode, notes, quotationId
    ]);

    // 2. ลบ items เดิม
    await connection.query('DELETE FROM quotation_items WHERE quotation_id = ?', [quotationId]);

    // 3. เพิ่ม items ใหม่
    for (const item of items) {
      const {
        product_code, description, quantity, unit_price, remark,
        item_discount = 0, item_wht_mode = 'none', item_wht_value = 0, item_vat_percent = 7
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
          quotationId, product_code || '', description || '', qty, price, remark || '',
          discountItem, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ]
      );
    }

    await connection.commit();

    // ✅ ดึงข้อมูลใหม่ล่าสุด (ใบเสนอราคา + field ที่ frontend ต้องการ)
    const [[updatedQuotation]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ?',
      [quotationId]
    );

    // ✅ Emit แบบ full object
    const io = req.app.get('io');
    io.emit('quotationUpdated', updatedQuotation);

    // ✅ ตอบกลับ client
    res.json({ success: true });

  } catch (err) {
    await connection.rollback();
    console.error('❌ PUT quotation error:', err);
    res.status(500).json({ error: 'Failed to update quotation' });
  } finally {
    connection.release();
  }
});





// ✅ PUT /api/quotations/:id/status → เปลี่ยนสถานะและจัดการเลข invoice_ref และ is_invoice
router.put('/:id/status', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!['draft', 'sent', 'approved', 'cancelled'].includes(status)) {
    return res.status(400).json({ error: 'สถานะไม่ถูกต้อง' });
  }

  try {
    let invoice_ref = null;
    let approveIVBy = null;
    let is_invoice = 0;

    if (status === 'approved') {
      // --- Generate invoice_ref ---
      const today = new Date();
      const yy = String(today.getFullYear()).slice(-2);
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const prefix = `IV${yy}${mm}`;

      const [rows] = await db.promise().query(
        `SELECT invoice_ref FROM quotations WHERE invoice_ref LIKE ? ORDER BY invoice_ref DESC LIMIT 1`,
        [`${prefix}%`]
      );

      if (rows.length > 0) {
        const last = rows[0].invoice_ref;
        const num = parseInt(last.slice(prefix.length)) + 1;
        invoice_ref = `${prefix}${String(num).padStart(3, '0')}`;
      } else {
        invoice_ref = `${prefix}001`;
      }

      approveIVBy = req.user.id;
      is_invoice = 1; // ✅ ถ้าอนุมัติ ให้ตั้ง is_invoice = 1
    }

    if (status === 'draft') {
      invoice_ref = null;   // กลับเป็น draft, ไม่ให้มี invoice_ref
      approveIVBy = null;   // ล้างคน approve
      is_invoice = 0;       // ย้อนกลับ ไม่ถือเป็น invoice แล้ว
    }

    // 📝 SQL ที่อัปเดตสถานะ + ref + approveIVBy + is_invoice
    await db.promise().query(
      `UPDATE quotations 
       SET status = ?, 
           invoice_ref = ?, 
           approveIVBy = ?, 
           is_invoice = ?, 
           updated_at = NOW() 
       WHERE id = ?`,
      [
        status,
        invoice_ref,
        approveIVBy,
        is_invoice,
        id
      ]
    );

    res.json({ success: true, invoice_ref, is_invoice });

    // ✅ Emit event ไปยัง client
    const io = req.app.get('io');
    io.emit('quotationStatusUpdated', {
      id: parseInt(id),
      newStatus: status,
      invoice_ref,
      is_invoice
    });

  } catch (err) {
    console.error('❌ PUT /:id/status error:', err);
    res.status(500).json({ error: 'เปลี่ยนสถานะไม่สำเร็จ' });
  }
});





module.exports = router;
