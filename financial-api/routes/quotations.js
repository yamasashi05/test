'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

/* ────────────────────────────────────────────────────────────
 * Helpers
 * ──────────────────────────────────────────────────────────── */

// สร้าง prefix QT + YYMM (ค.ศ.)
function buildQTPrefix(date = new Date()) {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return { prefix: `QT${yy}${mm}`, yymm: `${yy}${mm}` };
}

// สร้าง/จองเลขลำดับรายเดือน-รายบริษัทแบบ atomic ผ่านตาราง seq_company_month
async function nextCompanyMonthlySeq(connection, companyId) {
  const { yymm } = buildQTPrefix();

  await connection.beginTransaction();
  try {
    // ensure row
    await connection.query(
      `INSERT INTO seq_company_month (doc_type, company_id, yymm, current)
       VALUES ('QT', ?, ?, 0)
       ON DUPLICATE KEY UPDATE current = current`,
      [companyId, yymm]
    );

    // atomic increment
    await connection.query(
      `UPDATE seq_company_month
         SET current = LAST_INSERT_ID(current + 1)
       WHERE doc_type = 'QT' AND company_id = ? AND yymm = ?`,
      [companyId, yymm]
    );

    const [[row]] = await connection.query(`SELECT LAST_INSERT_ID() AS seq`);
    await connection.commit();
    return { seq: row.seq, yymm };
  } catch (e) {
    await connection.rollback();
    throw e;
  }
}

// ได้เลขใบเสนอราคาแบบแยกตามบริษัท: QTYYMM + running (001…)
async function generateQuotationNoPerCompany(connection, companyId) {
  const { prefix } = buildQTPrefix();
  const { seq } = await nextCompanyMonthlySeq(connection, companyId);
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

// คำนวณยอดต่าง ๆ จาก items — คิดเป็น “ฐานหลังหักส่วนลดต่อรายการ”
function summarizeItems(items = []) {
  let subtotal = 0;
  let vat = 0;
  let totalDiscount = 0;
  let withholding_amount = 0;
  let withholding_percent = 0; // เอกสาร-level (ใส่ค่าล่าสุดถ้าต้องการ)
  let wht_mode = 'none';
  let vat_percent = null; // ถ้า rate เดียวจะเป็นเลขนั้น ถ้าหลาย rate ให้เป็น null
  const vatRates = new Set();

  for (const it of items) {
    const qty = Number(it.quantity || 0);
    const price = Number(it.unit_price || 0);
    const disc = Number(it.item_discount || 0);

    let base = (qty * price) - disc;
    if (base < 0) base = 0;

    subtotal += base;
    totalDiscount += disc;

    const itemVatPercent = Number(it.item_vat_percent || 0);
    vatRates.add(itemVatPercent);
    vat += base * (itemVatPercent / 100);

    let item_wht = 0;
    const mode = it.item_wht_mode || 'none';
    if (mode === 'percent') {
      const p = Number(it.item_wht_value || 0);
      item_wht = base * (p / 100);
      withholding_percent = p;
      wht_mode = 'percent';
    } else if (mode === 'amount') {
      item_wht = Number(it.item_wht_value || 0);
      wht_mode = 'amount';
    }
    withholding_amount += item_wht;
  }

  if (vatRates.size === 1) vat_percent = [...vatRates][0];

  const total = subtotal + vat - withholding_amount; // ส่วนลดถูกหักใน base ไปแล้ว

  return {
    subtotal,
    vat,
    total,
    totalDiscount,
    withholding_amount,
    withholding_percent,
    vat_percent,
    wht_mode,
  };
}

// ตรวจสิทธิ์เข้าถึงใบเสนอราคาตามทีม
async function ensureQuotationAccess(req, res, next) {
  try {
    const id = Number(req.params.id || 0);
    if (!id) return res.status(400).json({ error: 'invalid id' });

    const [[q]] = await db.promise().query('SELECT team_id FROM quotations WHERE id = ?', [id]);
    if (!q) return res.status(404).json({ error: 'not found' });

    const [[tu]] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [req.user.id, q.team_id]
    );
    if (!tu) return res.status(403).json({ error: 'forbidden' });

    next();
  } catch (e) {
    console.error('[ensureQuotationAccess] error:', e);
    return res.status(500).json({ error: 'internal error' });
  }
}

/* ────────────────────────────────────────────────────────────
 * Create quotation with per-company sequence (retry on dup)
 * ──────────────────────────────────────────────────────────── */

async function insertQuotationWithRetry(connection, data, maxRetries = 5) {
  let attempt = 0;
  while (attempt < maxRetries) {
    const quotation_no = await generateQuotationNoPerCompany(connection, data.company_id);
    try {
      const [result] = await connection.query(
        `INSERT INTO quotations (
          company_id, team_id,
          quotation_no, quotation_date, expire_date,
          customer_name, customer_tax_id, customer_address,
          contact_name, contact_phone,
          project_name, 
          sales_channel, sales_person,
          notes, discount, subtotal, vat_percent, vat, total,
          wht_mode, withholding_percent, withholding_amount,
          status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.company_id, data.team_id,
          quotation_no, data.quotation_date, data.expire_date || null,
          data.customer_name, data.customer_tax_id || '', data.customer_address || '',
          data.contact_name || '', data.contact_phone || '',
          data.project_name || '', 
          data.sales_channel || '', data.sales_person || '',
          data.notes || '', data.discount || 0, data.subtotal || 0, data.vat_percent, data.vat || 0, data.total || 0,
          data.wht_mode || 'none', data.withholding_percent || 0, data.withholding_amount || 0,
          data.status || 'draft', data.created_by || null
        ]
      );
      return { quotation_id: result.insertId, quotation_no };
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        console.warn(`🔁 Duplicate (company_id, quotation_no) ${data.company_id}, retrying...`);
        attempt++;
      } else {
        throw err;
      }
    }
  }
  throw new Error('Exceeded retry limit for generating unique (company_id, quotation_no)');
}

/* ────────────────────────────────────────────────────────────
 * Routes
 * ──────────────────────────────────────────────────────────── */

router.get('/my-teams', authenticateToken, async (req, res) => {
  const [rows] = await db.promise().query(
    'SELECT t.id, t.name, tu.role FROM teams t JOIN teams_users tu ON t.id = tu.team_id WHERE tu.user_id = ?',
    [req.user.id]
  );
  res.json(rows);
});

// 📄 GET: ใบเสนอราคาทั้งหมดของทีม (กันซ้ำ receipts)
router.get('/', authenticateToken, async (req, res) => {
  const { company_id, team_id, page = 1, limit = 25, is_invoice } = req.query;
  const userId = req.user.id;

  if (!company_id) return res.status(400).json({ error: 'company_id is required' });
  if (!team_id) return res.status(400).json({ error: 'team_id is required' });

  try {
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
    `;
    const params = [company_id, team_id];

    if (typeof is_invoice !== 'undefined') {
      sql += ' AND q.is_invoice = ?';
      params.push(Number(is_invoice));
    }

    sql += ' ORDER BY q.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const [rows] = await db.promise().query(sql, params);

    // COUNT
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

// ➕ POST: เพิ่มใบเสนอราคา (เลขแยกบริษัท + คำนวณต่อรายการ)
router.post('/', authenticateToken, async (req, res) => {
  const {
    company_id, team_id, quotation_date, expire_date,
    customer_name, customer_tax_id, customer_address,
    contact_name, contact_phone, project_name,
    sales_channel, sales_person, notes,
    items = []
  } = req.body;

  if (!company_id || !team_id || !quotation_date || !customer_name) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Items are required' });
  }

  const {
    subtotal, vat, total, totalDiscount,
    withholding_amount, withholding_percent, vat_percent, wht_mode
  } = summarizeItems(items);

  const connection = await db.promise().getConnection();
  const created_by = req.user.id;

  try {
    await connection.beginTransaction();

    // INSERT quotations
    const { quotation_id, quotation_no } = await insertQuotationWithRetry(connection, {
      company_id, team_id, quotation_date, expire_date,
      customer_name, customer_tax_id, customer_address,
      contact_name, contact_phone, project_name,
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

    // INSERT quotation_items (ฐานหลังส่วนลด)
    for (const item of items) {
      const {
        product_code, description, quantity, unit_price, remark,
        item_discount = 0, item_wht_mode = 'none', item_wht_value = 0, item_vat_percent = 7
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

// ❌ DELETE: ลบใบเสนอราคา (บล็อกถ้าอนุมัติหรือมีใบเสร็จ)
router.delete('/:id', authenticateToken, ensureQuotationAccess, async (req, res) => {
  const quotationId = Number(req.params.id);
  const connection = await db.promise().getConnection();

  try {
    // ห้ามลบถ้า approved หรือมี receipt
    const [[chk]] = await connection.query(
      `SELECT q.status, 
              (SELECT COUNT(*) FROM receipts r WHERE r.invoice_id = q.id) AS rc
       FROM quotations q WHERE q.id = ?`,
      [quotationId]
    );
    if (!chk) return res.status(404).json({ error: 'not found' });
    if (chk.status === 'approved' || Number(chk.rc) > 0) {
      return res.status(400).json({ error: 'ไม่อนุญาตให้ลบ: เอกสารถูกอนุมัติหรือมีใบเสร็จแล้ว' });
    }

    await connection.beginTransaction();
    await connection.query('DELETE FROM quotation_items WHERE quotation_id = ?', [quotationId]);
    await connection.query('DELETE FROM quotations WHERE id = ?', [quotationId]);
    await connection.commit();

    const io = req.app.get('io');
    io.emit('quotationDeleted', { id: quotationId });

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

    const [[month]] = await db.promise().query(`
      SELECT COALESCE(SUM(total), 0) AS this_month_total
      FROM quotations
      WHERE team_id = ? AND company_id = ?
        AND MONTH(quotation_date) = MONTH(CURRENT_DATE())
        AND YEAR(quotation_date) = YEAR(CURRENT_DATE())
    `, [team_id, company_id]);

    const [statusCountsRows] = await db.promise().query(`
      SELECT status, COUNT(*) AS count
      FROM quotations
      WHERE team_id = ? AND company_id = ?
      GROUP BY status
    `, [team_id, company_id]);

    const status_counts = { draft: 0, approved: 0, sent: 0, cancelled: 0 };
    for (const row of statusCountsRows) status_counts[row.status] = row.count;

    res.json({ ...summary, this_month_total: month.this_month_total, status_counts });
  } catch (err) {
    console.error('❌ /summary error:', err);
    res.status(500).json({ error: 'Failed to fetch quotation summary' });
  }
});

router.post('/export-details', authenticateToken, async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Missing quotation IDs' });
  }

  try {
    const placeholders = ids.map(() => '?').join(',');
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
        u.username AS created_by_username,
        sc.company_name,
        sc.tax_id AS company_tax_id,
        sc.branch AS company_branch,
        sc.address AS company_address,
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
        (GREATEST(qi.quantity * qi.unit_price - qi.item_discount, 0)) AS item_total_base,
        qi.item_discount,
        qi.item_vat_percent,
        qi.item_vat_amount,
        qi.remark

      FROM quotations q
      LEFT JOIN users u ON q.created_by = u.id
      LEFT JOIN sme_company sc ON sc.id = q.company_id
      LEFT JOIN quotation_items qi ON q.id = qi.quotation_id
      WHERE q.id IN (${placeholders})
      ORDER BY q.id ASC
      `,
      ids
    );

    res.json(rows);
  } catch (err) {
    console.error('❌ Export fetch error:', err);
    res.status(500).json({ error: 'Failed to export quotation details' });
  }
});

// GET /api/quotations/:id
router.get('/:id', authenticateToken, ensureQuotationAccess, async (req, res) => {
  const { id } = req.params;

  try {
    const [[quotation]] = await db.promise().query(
      `SELECT 
         q.*, 
         u.username AS created_by_username,
         sc.vat AS issuer_vat_rate,
         sc.wht AS issuer_wht_rate
       FROM quotations q
       LEFT JOIN users u ON q.created_by = u.id
       LEFT JOIN sme_company sc ON sc.id = q.company_id
       WHERE q.id = ?`,
      [id]
    );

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

// ✏️ PUT: อัปเดตใบเสนอราคา (ไม่อนุญาตแก้ invoice_ref ตรง ๆ)
router.put('/:id', authenticateToken, ensureQuotationAccess, async (req, res) => {
  const quotationId = Number(req.params.id);
  const {
    quotation_date, expire_date,
    /* invoice_ref, */ // ❌ ห้ามแก้ทางนี้
    customer_name, customer_tax_id, customer_address,
    contact_name, contact_phone, project_name,
    sales_channel, sales_person, notes,
    items = []
  } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Items are required' });
  }

  const {
    subtotal, vat, total, totalDiscount,
    withholding_amount, withholding_percent, vat_percent, wht_mode
  } = summarizeItems(items);

  const connection = await db.promise().getConnection();
  try {
    await connection.beginTransaction();

    // อัปเดตใบเสนอราคาหลัก (ไม่มี invoice_ref)
    await connection.query(`
      UPDATE quotations SET 
        quotation_date = ?, 
        expire_date = ?, 
        customer_name = ?, customer_tax_id = ?, customer_address = ?,
        contact_name = ?, contact_phone = ?, project_name = ?,
        sales_channel = ?, sales_person = ?, subtotal = ?, discount = ?, vat_percent = ?, vat = ?, total = ?,
        withholding_percent = ?, withholding_amount = ?, wht_mode = ?, notes = ?, updated_at = NOW()
      WHERE id = ?
    `, [
      quotation_date, expire_date,
      customer_name, customer_tax_id, customer_address,
      contact_name, contact_phone, project_name,
      sales_channel, sales_person,
      subtotal, totalDiscount, vat_percent, vat, total,
      withholding_percent, withholding_amount, wht_mode, notes, quotationId
    ]);

    // ลบ items เดิม
    await connection.query('DELETE FROM quotation_items WHERE quotation_id = ?', [quotationId]);

    // เพิ่ม items ใหม่
    for (const item of items) {
      const {
        product_code, description, quantity, unit_price, remark,
        item_discount = 0, item_wht_mode = 'none', item_wht_value = 0, item_vat_percent = 7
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
          quotationId, product_code || '', description || '', qty, price, remark || '',
          discountItem, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
        ]
      );
    }

    await connection.commit();

    const [[updatedQuotation]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ?',
      [quotationId]
    );

    const io = req.app.get('io');
    io.emit('quotationUpdated', updatedQuotation);

    res.json({ success: true });

  } catch (err) {
    await connection.rollback();
    console.error('❌ PUT quotation error:', err);
    res.status(500).json({ error: 'Failed to update quotation' });
  } finally {
    connection.release();
  }
});

// ✅ เปลี่ยนสถานะ + จัดการเลข invoice_ref/is_invoice (ยังเป็นเลขรวมทั้งระบบตามเดิม)
router.put('/:id/status', authenticateToken, ensureQuotationAccess, async (req, res) => {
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
      is_invoice = 1;
    }

    if (status === 'draft') {
      invoice_ref = null;
      approveIVBy = null;
      is_invoice = 0;
    }

    await db.promise().query(
      `UPDATE quotations 
         SET status = ?, invoice_ref = ?, approveIVBy = ?, is_invoice = ?, updated_at = NOW()
       WHERE id = ?`,
      [status, invoice_ref, approveIVBy, is_invoice, id]
    );

    res.json({ success: true, invoice_ref, is_invoice });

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
