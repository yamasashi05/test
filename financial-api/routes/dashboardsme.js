// dashboardsme.js
const express = require('express');
const router = express.Router();
const db = require('../db');

/* -------------------------------------------------------
 * Helper: WHERE + params ให้สอดคล้องทุก endpoint (ตาราง quotations)
 *   - ใช้กับตาราง quotations เป็นหลัก (มี status/company_id/team_id)
 *   - dateCol: ชื่อคอลัมน์วันที่ที่ใช้กรองปี
 *   - alias: prefix ของตาราง (เช่น 'q.'), เว้นว่าง '' ถ้าไม่ใช้ alias
 * -----------------------------------------------------*/
function buildFilters({ year, company_id, team_id }, dateCol = null, alias = '') {
  const a = alias || '';
  const wh = [`${a}status <> "cancelled"`];
  const params = [];
  const _y = Number(year);
  const _cid = Number(company_id);
  const _tid = Number(team_id);
  if (dateCol && Number.isFinite(_y)) { wh.push(`YEAR(${a}${dateCol}) = ?`); params.push(_y); }
  if (Number.isFinite(_cid))          { wh.push(`${a}company_id = ?`);        params.push(_cid); }
  if (Number.isFinite(_tid))          { wh.push(`${a}team_id = ?`);           params.push(_tid); }
  return { whereSql: wh.length ? `WHERE ${wh.join(' AND ')}` : '', params };
}

/* -------------------------------------------------------
 * 1) สรุปใบเสนอราคา (ยอด, จำนวน)
 * -----------------------------------------------------*/
router.get('/quotations/summary', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'quotation_date');

    const [rows] = await db.promise().query(
      `
      SELECT COUNT(*) AS count, COALESCE(SUM(total),0) AS total_amount
      FROM quotations
      ${whereSql}
      `,
      params
    );
    res.json(rows[0] || { count: 0, total_amount: 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 2) ใบเสนอราคาพ้นกำหนด (expire_date < วันนี้)
 * -----------------------------------------------------*/
router.get('/quotations/expired', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'quotation_date');

    const [rows] = await db.promise().query(
      `
      SELECT id, quotation_no, quotation_date, customer_name, total, expire_date
      FROM quotations
      ${whereSql ? whereSql + ' AND' : 'WHERE'} expire_date < CURDATE()
      `,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 3) ใบเสนอราคาที่มีใบแจ้งหนี้แล้ว
 * -----------------------------------------------------*/
router.get('/quotations/invoiced', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'invoice_date');

    const [rows] = await db.promise().query(
      `
      SELECT id, quotation_no, customer_name, total, invoice_ref, invoice_date
      FROM quotations
      ${whereSql ? whereSql + ' AND' : 'WHERE'}
        ( (invoice_ref IS NOT NULL AND invoice_ref <> '') OR is_invoice = 1 )
      `,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 4) ใบเสนอราคาที่ยังไม่มีใบแจ้งหนี้
 *   ✅ เพิ่ม quotation_date เพื่อให้ฝั่ง UI filter ตามเดือน/ปีได้
 * -----------------------------------------------------*/
router.get('/quotations/no-invoice', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'quotation_date');

    const [rows] = await db.promise().query(
      `
      SELECT id, quotation_no, customer_name, total, quotation_date
      FROM quotations
      ${whereSql ? whereSql + ' AND' : 'WHERE'}
        (invoice_ref IS NULL OR invoice_ref = '')
        AND is_invoice = 0
      `,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 5) สรุปใบแจ้งหนี้ (ยอด, จำนวน) - จาก quotations ที่ is_invoice = 1
 * -----------------------------------------------------*/
router.get('/invoices/summary', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'invoice_date');

    const [rows] = await db.promise().query(
      `
      SELECT COUNT(*) AS count, COALESCE(SUM(total),0) AS total_amount
      FROM quotations
      ${whereSql ? whereSql + ' AND' : 'WHERE'} is_invoice = 1
      `,
      params
    );
    res.json(rows[0] || { count: 0, total_amount: 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * Utility: ยอดรับชำระต่อใบแจ้งหนี้ (นับเฉพาะใบเสร็จ RE/NULL)
 * -----------------------------------------------------*/
const PAID_SUBQUERY = `
  SELECT invoice_id,
         SUM(CASE WHEN receipt_type = 'RE' OR receipt_type IS NULL THEN amount ELSE 0 END) AS paid_amount
  FROM receipts
  GROUP BY invoice_id
`;

/* -------------------------------------------------------
 * 6) ใบแจ้งหนี้ที่รับชำระแล้ว (ครบ)
 * -----------------------------------------------------*/
router.get('/invoices/paid', async (req, res) => {
  try {
    const { year, company_id, team_id, limit } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'invoice_date', 'q.');
    const limitValue = Number(limit);
    const limitSql = Number.isFinite(limitValue) && limitValue > 0 ? ' LIMIT ?' : '';
    const queryParams = limitSql ? [...params, limitValue] : params;

    const [rows] = await db.promise().query(
      `
      SELECT q.id, q.invoice_ref, q.invoice_date, q.customer_name, q.total,
             COALESCE(rs.paid_amount,0) AS paid_amount
      FROM quotations q
      LEFT JOIN (${PAID_SUBQUERY}) rs ON rs.invoice_id = q.id
      ${whereSql ? whereSql + ' AND' : 'WHERE'} q.is_invoice = 1
        AND COALESCE(rs.paid_amount,0) >= q.total
      ORDER BY q.invoice_date DESC
      ${limitSql}
      `,
      queryParams
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 7) ใบแจ้งหนี้ที่ยังไม่รับชำระครบ (ยังไม่จ่าย/จ่ายบางส่วน)
 * -----------------------------------------------------*/
router.get('/invoices/unpaid', async (req, res) => {
  try {
    const { year, company_id, team_id, limit } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'invoice_date', 'q.');
    const limitValue = Number(limit);
    const limitSql = Number.isFinite(limitValue) && limitValue > 0 ? ' LIMIT ?' : '';
    const queryParams = limitSql ? [...params, limitValue] : params;

    const [rows] = await db.promise().query(
      `
      SELECT q.id, q.invoice_ref, q.invoice_date, q.customer_name, q.total,
             COALESCE(rs.paid_amount,0) AS paid_amount
      FROM quotations q
      LEFT JOIN (${PAID_SUBQUERY}) rs ON rs.invoice_id = q.id
      ${whereSql ? whereSql + ' AND' : 'WHERE'} q.is_invoice = 1
        AND COALESCE(rs.paid_amount,0) < q.total
      ORDER BY q.invoice_date DESC
      ${limitSql}
      `,
      queryParams
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 8) ใบแจ้งหนี้ที่พ้นกำหนด (ยังไม่ครบ + due_date < วันนี้)
 * -----------------------------------------------------*/
router.get('/invoices/overdue', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'invoice_date', 'q.');

    const [rows] = await db.promise().query(
      `
      SELECT q.id, q.invoice_ref, q.customer_name, q.due_date, q.total,
             COALESCE(rs.paid_amount,0) AS paid_amount
      FROM quotations q
      LEFT JOIN (${PAID_SUBQUERY}) rs ON rs.invoice_id = q.id
      ${whereSql ? whereSql + ' AND' : 'WHERE'} q.is_invoice = 1
        AND q.due_date < CURDATE()
        AND COALESCE(rs.paid_amount,0) < q.total
      `,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 9) สรุปใบเสร็จ (จำนวน/ยอดรวม)
 *   - กรองปีจาก r.receipt_date
 *   - ถ้ามี company_id/team_id ให้ JOIN quotations
 *   - นับเฉพาะใบเสร็จ RE/NULL เป็นค่า default
 * -----------------------------------------------------*/
router.get('/receipts/summary', async (req, res) => {
  try {
    const { year, company_id, team_id, receipt_type } = req.query;

    const _y = Number(year);
    const yearSql = Number.isFinite(_y) ? ' AND YEAR(r.receipt_date) = ?' : '';
    const yearParam = Number.isFinite(_y) ? [_y] : [];

    // filter receipt_type (default: RE/NULL)
    const rtSql = receipt_type
      ? ' AND r.receipt_type = ?'
      : " AND (r.receipt_type = 'RE' OR r.receipt_type IS NULL)";
    const rtParam = receipt_type ? [receipt_type] : [];

    if (company_id || team_id) {
      const wh = ['q.status <> "cancelled"'];
      const params = [];
      const _cid = Number(company_id);
      const _tid = Number(team_id);
      if (Number.isFinite(_cid)) { wh.push('q.company_id = ?'); params.push(_cid); }
      if (Number.isFinite(_tid)) { wh.push('q.team_id = ?');    params.push(_tid); }

      const [rows] = await db.promise().query(
        `
        SELECT COUNT(*) AS count, COALESCE(SUM(r.amount),0) AS total_amount
        FROM receipts r
        JOIN quotations q ON q.id = r.invoice_id
        WHERE ${wh.join(' AND ')}${yearSql}${rtSql}
        `,
        [...params, ...yearParam, ...rtParam]
      );
      return res.json(rows[0] || { count: 0, total_amount: 0 });
    }

    const [rows] = await db.promise().query(
      `
      SELECT COUNT(*) AS count, COALESCE(SUM(r.amount),0) AS total_amount
      FROM receipts r
      WHERE 1=1${yearSql}${rtSql}
      `,
      [...yearParam, ...rtParam]
    );
    res.json(rows[0] || { count: 0, total_amount: 0 });

  } catch (err) {
    console.error('[/receipts/summary] error:', err);
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 10) สินค้าที่ใช้บ่อยที่สุด (Top 5 ตามจำนวน)
 * -----------------------------------------------------*/
router.get('/products/top', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'quotation_date', 'q.');

    const [rows] = await db.promise().query(
      `
      SELECT i.product_code, i.description,
             SUM(i.quantity) AS total_qty,
             COUNT(*) AS count
      FROM quotation_items i
      JOIN quotations q ON q.id = i.quotation_id
      ${whereSql}
      GROUP BY i.product_code, i.description
      ORDER BY total_qty DESC
      LIMIT 5
      `,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 11) ลูกค้าที่ซื้อเยอะสุด (Top 5 ตามยอดรวม)
 * -----------------------------------------------------*/
router.get('/customers/top', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'quotation_date');

    const [rows] = await db.promise().query(
      `
      SELECT customer_name, COUNT(*) AS count, SUM(total) AS total_amount
      FROM quotations
      ${whereSql}
      GROUP BY customer_name
      ORDER BY total_amount DESC
      LIMIT 5
      `,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 12) สินค้าหรือบริการที่ทำรายได้สูงสุด (Top 5 ตามรายได้)
 * -----------------------------------------------------*/
router.get('/products/highest-revenue', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'quotation_date', 'q.');

    const [rows] = await db.promise().query(
      `
      SELECT i.product_code, i.description,
             SUM( (COALESCE(i.quantity,0) * COALESCE(i.unit_price,0)) - COALESCE(i.item_discount,0) ) AS total_revenue
      FROM quotation_items i
      JOIN quotations q ON q.id = i.quotation_id
      ${whereSql}
      GROUP BY i.product_code, i.description
      ORDER BY total_revenue DESC
      LIMIT 5
      `,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 13) ลูกหนี้ที่ต้องติดตาม (ยอด overdue ต่อชื่อลูกค้า)
 * -----------------------------------------------------*/
router.get('/customers/overdue', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;
    const { whereSql, params } = buildFilters({ year, company_id, team_id }, 'invoice_date', 'q.');

    const [rows] = await db.promise().query(
      `
      SELECT q.customer_name,
             SUM(q.total - COALESCE(rs.paid_amount,0)) AS overdue_amount,
             COUNT(*) AS overdue_invoices
      FROM quotations q
      LEFT JOIN (${PAID_SUBQUERY}) rs ON rs.invoice_id = q.id
      ${whereSql ? whereSql + ' AND' : 'WHERE'} q.is_invoice = 1
        AND q.due_date < CURDATE()
        AND COALESCE(rs.paid_amount,0) < q.total
      GROUP BY q.customer_name
      ORDER BY overdue_amount DESC
      `,
      params
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 14) รายงานสรุปรายเดือน (ใบเสนอราคา/ใบแจ้งหนี้)
 * -----------------------------------------------------*/
router.get('/monthly-summary', async (req, res) => {
  try {
    const { year, company_id, team_id } = req.query;

    const { whereSql: whQ, params: pQ } = buildFilters({ year, company_id, team_id }, 'quotation_date');
    const { whereSql: whI, params: pI } = buildFilters({ year, company_id, team_id }, 'invoice_date');

    const [qRows] = await db.promise().query(
      `
      SELECT MONTH(quotation_date) AS mth,
             COUNT(*) AS quotations_count,
             COALESCE(SUM(total),0) AS quotations_total
      FROM quotations
      ${whQ}
      GROUP BY MONTH(quotation_date)
      `,
      pQ
    );

    const [iRows] = await db.promise().query(
      `
      SELECT MONTH(invoice_date) AS mth,
             COUNT(*) AS invoices_count,
             COALESCE(SUM(total),0) AS invoices_total
      FROM quotations
      ${whI ? whI + ' AND' : 'WHERE'} is_invoice = 1
      GROUP BY MONTH(invoice_date)
      `,
      pI
    );

    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    const mapQ = Object.fromEntries(qRows.map(r => [r.mth, r]));
    const mapI = Object.fromEntries(iRows.map(r => [r.mth, r]));

    const result = months.map(m => ({
      month: m,
      quotations_count: Number(mapQ[m]?.quotations_count || 0),
      quotations_total: Number(mapQ[m]?.quotations_total || 0),
      invoices_count:   Number(mapI[m]?.invoices_count || 0),
      invoices_total:   Number(mapI[m]?.invoices_total || 0),
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 15) รายการใบเสร็จ (list + filter + pagination + sum)
 *   - JOIN quotations เพื่อนำ customer_name/company_id/team_id มาใช้กรอง
 *   - รองรับ search/ช่วงวันที่/ยอดเงิน/วิธีชำระ/ประเภทใบเสร็จ
 *   - ตัดใบแจ้งหนี้ยกเลิกออกเสมอ (q.status <> "cancelled")
 * -----------------------------------------------------*/
router.get('/receipts', async (req, res) => {
  try {
    const {
      company_id,
      team_id,
      year,
      date_from, date_to,
      payment_method,
      receipt_type,           // ถ้าไม่ส่ง จะใช้ RE/NULL โดยปริยาย
      min_amount, max_amount,
      search,
      page = 1, page_size = 50,
      sort_by = 'receipt_date',
      sort_dir = 'DESC'
    } = req.query;

    // where (receipts)
    const whR = ['1=1'];
    const pR = [];
    const __year = Number(year);
    if (Number.isFinite(__year)) { whR.push('YEAR(r.receipt_date) = ?'); pR.push(__year); }
    if (date_from)   { whR.push('r.receipt_date >= ?');      pR.push(date_from); }
    if (date_to)     { whR.push('r.receipt_date <= ?');      pR.push(date_to); }
    if (payment_method) { whR.push('r.payment_method = ?');  pR.push(payment_method); }

    // default นับเฉพาะ RE/NULL
    if (receipt_type) { whR.push('r.receipt_type = ?'); pR.push(receipt_type); }
    else { whR.push("(r.receipt_type = 'RE' OR r.receipt_type IS NULL)"); }

    const __min = Number(min_amount);
    const __max = Number(max_amount);
    if (Number.isFinite(__min))  { whR.push('r.amount >= ?'); pR.push(__min); }
    if (Number.isFinite(__max))  { whR.push('r.amount <= ?'); pR.push(__max); }

    // where (quotations) สำหรับกรองบริษัท/ทีม + ตัด cancelled
    const whQ = ['q.status <> "cancelled"'];
    const pQ = [];
    const __cid = Number(company_id);
    const __tid = Number(team_id);
    if (Number.isFinite(__cid)) { whQ.push('q.company_id = ?'); pQ.push(__cid); }
    if (Number.isFinite(__tid)) { whQ.push('q.team_id = ?');    pQ.push(__tid); }

    // search fields
    const whS = [];
    const pS = [];
    if (search) {
      whS.push(`
        (
          r.receipt_ref      LIKE CONCAT('%',?,'%')
          OR q.customer_name LIKE CONCAT('%',?,'%')
          OR q.invoice_ref   LIKE CONCAT('%',?,'%')
          OR r.bank_account  LIKE CONCAT('%',?,'%')
        )
      `);
      pS.push(search, search, search, search);
    }

    const whereSql = [
      whR.join(' AND '),
      whQ.length ? whQ.join(' AND ') : null,
      whS.length ? whS.join(' AND ') : null,
    ].filter(Boolean).join(' AND ');

    const sortAllow = new Set(['receipt_date', 'receipt_ref', 'amount', 'created_at', 'customer_name']);
    const orderCol = sortAllow.has(String(sort_by)) ? String(sort_by) : 'receipt_date';
    const orderDir = String(sort_dir).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const limit = Math.max(1, Math.min(200, Number(page_size)));
    const offset = (Math.max(1, Number(page)) - 1) * limit;

    const listSql = `
      SELECT
        r.id, r.receipt_ref, r.receipt_date, r.amount, r.payment_method,
        r.bank_account, r.attachment, r.receipt_note, r.created_by, r.created_at,
        r.receipt_type,
        q.id AS invoice_id, q.invoice_ref, q.invoice_date, q.customer_name, q.company_id, q.team_id
      FROM receipts r
      JOIN quotations q ON q.id = r.invoice_id
      WHERE ${whereSql}
      ORDER BY ${orderCol === 'customer_name' ? 'q.customer_name' : `r.${orderCol}`} ${orderDir}, r.id ${orderDir}
      LIMIT ? OFFSET ?
    `;
    const paramsList = [...pR, ...pQ, ...pS, limit, offset];
    const [rows] = await db.promise().query(listSql, paramsList);

    const sumSql = `
      SELECT COUNT(*) AS total, COALESCE(SUM(r.amount),0) AS sum_amount
      FROM receipts r
      JOIN quotations q ON q.id = r.invoice_id
      WHERE ${whereSql}
    `;
    const paramsSum = [...pR, ...pQ, ...pS];
    const [[sumRow]] = await db.promise().query(sumSql, paramsSum);

    res.json({
      data: rows,
      total: Number(sumRow?.total || 0),
      page: Number(page),
      page_size: limit,
      sum_amount: Number(sumRow?.sum_amount || 0),
    });
  } catch (err) {
    console.error('[/receipts] error:', err);
    res.status(500).json({ error: err.message });
  }
});

/* -------------------------------------------------------
 * 16) ใบเสร็จรายเดือน (feed กราฟได้โดยตรง)
 * -----------------------------------------------------*/
router.get('/receipts/monthly', async (req, res) => {
  try {
    const { year, company_id, team_id, receipt_type } = req.query;

    // base filter receipts
    const whR = ['1=1'];
    const pR = [];
    const _y_m = Number(year);
    if (Number.isFinite(_y_m)) { whR.push('YEAR(r.receipt_date) = ?'); pR.push(_y_m); }
    // default RE/NULL
    if (receipt_type) { whR.push('r.receipt_type = ?'); pR.push(receipt_type); }
    else { whR.push("(r.receipt_type = 'RE' OR r.receipt_type IS NULL)"); }

    // company/team via quotations
    const whQ = ['q.status <> "cancelled"'];
    const pQ = [];
    const _cid_m = Number(company_id);
    const _tid_m = Number(team_id);
    if (Number.isFinite(_cid_m)) { whQ.push('q.company_id = ?'); pQ.push(_cid_m); }
    if (Number.isFinite(_tid_m)) { whQ.push('q.team_id = ?');    pQ.push(_tid_m); }

    const whereSql = [
      whR.join(' AND '),
      whQ.length ? whQ.join(' AND ') : null,
    ].filter(Boolean).join(' AND ');

    const [rows] = await db.promise().query(
      `
      SELECT MONTH(r.receipt_date) AS mth,
             COUNT(*) AS receipts_count,
             COALESCE(SUM(r.amount),0) AS receipts_total
      FROM receipts r
      JOIN quotations q ON q.id = r.invoice_id
      WHERE ${whereSql}
      GROUP BY MONTH(r.receipt_date)
      `,
      [...pR, ...pQ]
    );

    const months = Array.from({ length: 12 }, (_, i) => i + 1);
    const mapR = Object.fromEntries(rows.map(r => [r.mth, r]));
    const result = months.map(m => ({
      month: m,
      receipts_count: Number(mapR[m]?.receipts_count || 0),
      receipts_total: Number(mapR[m]?.receipts_total || 0),
    }));

    res.json(result);
  } catch (err) {
    console.error('[/receipts/monthly] error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
