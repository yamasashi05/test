const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const { generateQuotationNoPerCompanyTeam } = require('../utils/sequenceGenerator');
const { generateInvoiceNo } = require('../utils/sequenceGenerator');
const { sendQuotationNotification } = require('../utils/lineNotifier');
const ExcelJS = require('exceljs');
// Email + upload (memory) for preview/send
const mailer = require('../utils/mailer');
const { getCompanyWithDefaultBank } = require('../utils/companyBank');
const multer = require('multer');

// Keep attachments in memory for emailing
const emailStorage = multer.memoryStorage();
function emailFileFilter(_req, _file, cb) { cb(null, true); }
const upload = multer({
  storage: emailStorage,
  fileFilter: emailFileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 12 }
});

/* ────────────────────────────────────────────────────────────
 * Helpers
 * ──────────────────────────────────────────────────────────── */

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
    const quotation_no = await generateQuotationNoPerCompanyTeam(connection, data.company_id, data.team_id);
    try {
      const [result] = await connection.query(
        `INSERT INTO quotations (
          company_id, team_id,
          quotation_no, quotation_date, expire_date,
          customer_id, customer_name, customer_tax_id, customer_address,
          contact_name, contact_phone,
          project_name,
          sales_channel, sales_person,
          notes, discount, subtotal, vat_percent, vat, total,
          wht_mode, withholding_percent, withholding_amount,
          quotation_status, invoice_status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.company_id, data.team_id,
          quotation_no, data.quotation_date, data.expire_date || null,
          data.customer_id || null, data.customer_name, data.customer_tax_id || '', data.customer_address || '',
          data.contact_name || '', data.contact_phone || '',
          data.project_name || '',
          data.sales_channel || '', data.sales_person || '',
          data.notes || '', data.discount || 0, data.subtotal || 0, data.vat_percent, data.vat || 0, data.total || 0,
          data.wht_mode || 'none', data.withholding_percent || 0, data.withholding_amount || 0,
          data.quotation_status || 'draft', data.invoice_status || null, data.created_by || null
        ]
      );
      return { quotation_id: result.insertId, quotation_no };
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        console.warn(`🔁 Duplicate (company_id, team_id, quotation_no) ${data.company_id}/${data.team_id}, retrying...`);
        attempt++;
      } else {
        throw err;
      }
    }
  }
  throw new Error('Exceeded retry limit for generating unique (company_id, team_id, quotation_no)');
}

async function ensureCancelledInvoiceSnapshot(connection, invoiceId, invoiceRef, cancelledBy) {
  if (!invoiceId || !invoiceRef) return null;

  const [[existing]] = await connection.query(
    'SELECT id FROM cancelled_invoices WHERE (orig_invoice_id = ? OR invoice_ref = ?) LIMIT 1',
    [invoiceId, invoiceRef]
  );
  if (existing) {
    return existing.id;
  }

  const [[invoiceRow]] = await connection.query(
    'SELECT * FROM quotations WHERE id = ?',
    [invoiceId]
  );
  if (!invoiceRow) {
    return null;
  }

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
      invoiceRow.id, invoiceRow.company_id, invoiceRow.team_id,
      invoiceRow.invoice_ref, invoiceRow.invoice_date, invoiceRow.due_date, invoiceRow.payment_method || '',
      invoiceRow.customer_name, invoiceRow.customer_tax_id || '', invoiceRow.customer_address || '',
      invoiceRow.contact_name || '', invoiceRow.contact_phone || '', invoiceRow.project_name || '',
      invoiceRow.sales_channel || '', invoiceRow.sales_person || '',
      invoiceRow.notes || '', invoiceRow.subtotal || 0, invoiceRow.discount || 0, invoiceRow.vat_percent, invoiceRow.vat || 0, invoiceRow.total || 0,
      invoiceRow.wht_mode || 'none', invoiceRow.withholding_percent || 0, invoiceRow.withholding_amount || 0,
      invoiceRow.quotation_status || 'approved', invoiceRow.invoice_status || 'cancelled', invoiceRow.is_invoice || 1,
      invoiceRow.created_by || null, invoiceRow.approveIVBy || null, invoiceRow.created_at || null,
      cancelledBy || null, 'Reissued from quotation approval'
    ]
  );
  const cancelledInvoiceId = insArch.insertId;

  const [items] = await connection.query(
    'SELECT * FROM quotation_items WHERE quotation_id = ?',
    [invoiceId]
  );
  for (const item of items) {
    await connection.query(
      `INSERT INTO cancelled_invoice_items (
         cancelled_invoice_id, product_code, description, quantity, unit_price, remark,
         item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cancelledInvoiceId,
        item.product_code || '', item.description || '', item.quantity || 0, item.unit_price || 0, item.remark || '',
        item.item_discount || 0, item.item_wht_mode || 'none', item.item_wht_value || 0,
        item.item_vat_percent || 0, item.item_vat_amount || 0
      ]
    );
  }

  return cancelledInvoiceId;
}


/* ────────────────────────────────────────────────────────────
 * Routes
 * ──────────────────────────────────────────────────────────── */

router.get('/export-excel', authenticateToken, async (req, res) => {
  try {
    const { company_id, from, to, status, ids } = req.query;
    if (!company_id || isNaN(Number(company_id))) {
      return res.status(400).json({ error: 'company_id ต้องเป็นตัวเลขและต้องระบุ' });
    }

    // parse ids ได้ทั้ง CSV และ JSON
    let selectedIds = [];
    if (ids) {
      try {
        if (ids.trim().startsWith('[')) {
          selectedIds = JSON.parse(ids).map(Number).filter(n => !isNaN(n));
        } else {
          selectedIds = ids.split(',').map(s => Number(s.trim())).filter(n => !isNaN(n));
        }
      } catch {
        return res.status(400).json({ error: 'รูปแบบ ids ไม่ถูกต้อง' });
      }
    }

    // ----------- ดึงข้อมูลผู้ส่งออก (username) + บริษัทจาก sme_company -----------
    const [[me]] = await db.promise().query(
      `SELECT username FROM users WHERE id = ? LIMIT 1`,
      [req.user.id]
    );
    const [[co]] = await db.promise().query(
      `SELECT company_name, tax_id, branch, address
       FROM sme_company
       WHERE id = ? LIMIT 1`,
      [Number(company_id)]
    );
    const exporterUsername = me?.username || '';
    const companyName = co?.company_name || '';
    const companyTaxId = co?.tax_id || '';
    const companyBranch = co?.branch || '';
    const companyAddress = (co?.address || '').toString().trim();

    // ----------- SQL + params -----------
    const params = [Number(company_id)];
    let sql = `
      SELECT
        q.id,
        q.company_id,
        q.team_id,
        q.quotation_no,
        q.quotation_date,
        q.quotation_status,
        q.invoice_status,
        q.invoice_date,
        q.due_date,
        q.payment_method,
        q.invoice_ref,
        q.customer_name,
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
        q.total,
        q.withholding_percent,
        q.withholding_amount,
        q.wht_mode,
        q.notes,
        q.created_by,
        q.created_at,
        q.updated_at,
        q.customer_address,
        q.approveIVBy,
        q.is_invoice,
        q.expire_date,
        u.username AS created_by_username
      FROM quotations q
      LEFT JOIN users u ON q.created_by = u.id
      WHERE q.company_id = ?
    `;

    if (from) { sql += ` AND q.quotation_date >= ?`; params.push(from); }
    if (to) { sql += ` AND q.quotation_date <= ?`; params.push(to); }
    if (status) { sql += ` AND q.quotation_status = ?`; params.push(status); }
    if (selectedIds.length > 0) {
      sql += ` AND q.id IN (${selectedIds.map(() => '?').join(',')})`;
      params.push(...selectedIds);
    }
    sql += ` ORDER BY q.quotation_date DESC, q.id DESC`;

    const [rows] = await db.promise().query(sql, params);
    
    // ----------- สร้าง Excel -----------
    const wb = new ExcelJS.Workbook();
    wb.creator = 'OAoffice';
    wb.created = new Date();
    const ws = wb.addWorksheet('Quotations');

    // helper
    const toJSDate = (d) => {
      if (!d) return null;
      const dt = new Date(d);
      return new Date(dt.getTime() + 7 * 60 * 60 * 1000); // Asia/Bangkok
    };

    // ✅ ซ่อน gridlines ให้ขาวเหมือน PEAK
    ws.views = [{ showGridLines: false }];

    // สี/เส้น
    const FILL_GROUP = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } };
    const FILL_HEADER = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };

    const BORDER_MED = {
      top: { style: 'medium', color: { argb: 'FF000000' } },
      left: { style: 'medium', color: { argb: 'FF000000' } },
      bottom: { style: 'medium', color: { argb: 'FF000000' } },
      right: { style: 'medium', color: { argb: 'FF000000' } },
    };

    const BORDER_THIN = {
      top: { style: 'thin', color: { argb: 'FF000000' } },
      left: { style: 'thin', color: { argb: 'FF000000' } },
      bottom: { style: 'thin', color: { argb: 'FF000000' } },
      right: { style: 'thin', color: { argb: 'FF000000' } },
    };

    // ===============================
    // 1) Columns
    //    ✅ Notes ต่อท้าย “มูลค่า (บาท)” + ✅ เพิ่มความกว้าง Notes
    // ===============================
    ws.columns = [
      // ข้อมูลทั่วไป
      { header: 'ID', key: 'id', width: 8 },
      { header: 'เลขที่ใบเสนอราคา\n(No.)', key: 'quotation_no', width: 20 },
      { header: 'วันที่เสนอราคา\n(Date)', key: 'quotation_date', width: 16 },
      { header: 'สถานะ\n(Status)', key: 'status', width: 12 },

      // ข้อมูลลูกค้า
      { header: 'ลูกค้า\n(Customer)', key: 'customer_name', width: 28 },
      { header: 'โครงการ\n(Project)', key: 'project_name', width: 22 },

      // หัก ณ ที่จ่าย
      { header: 'WHT\nMode', key: 'wht_mode', width: 10 },
      { header: 'WHT\n%', key: 'withholding_percent', width: 10, style: { numFmt: '0.00' } },
      { header: 'WHT\nAmount', key: 'withholding_amount', width: 14, style: { numFmt: '#,##0.00' } },

      // กำหนดชำระ
      { header: 'วันครบกำหนด\n(Due)', key: 'due_date', width: 16 },
      { header: 'เกินกำหนด\n(วัน)', key: 'overdue_days', width: 12, style: { numFmt: '0' } },

      // ข้อมูล Invoice
      { header: 'ออกใบแจ้งหนี้\nหรือยัง', key: 'is_invoice', width: 14 },
      { header: 'Invoice Ref', key: 'invoice_ref', width: 18 },

      // สถานะระบบ
      { header: 'Invoice\nStatus', key: 'invoice_status', width: 12 },
      { header: 'ผู้สร้าง\n(Created By)', key: 'created_by_username', width: 16 },
      { header: 'สร้างเมื่อ\n(Created At)', key: 'created_at', width: 18 },

      // ✅ มูลค่า (บาท)
      { header: 'ยอดก่อน\nส่วนลด', key: 'subtotal', width: 14, style: { numFmt: '#,##0.00' } },
      { header: 'ส่วนลด\n(Discount)', key: 'discount', width: 12, style: { numFmt: '#,##0.00' } },
      { header: 'VAT %', key: 'vat_percent', width: 8, style: { numFmt: '0.00' } },
      { header: 'VAT', key: 'vat', width: 12, style: { numFmt: '#,##0.00' } },
      { header: 'ยอดสุทธิ\n(Total)', key: 'total', width: 14, style: { numFmt: '#,##0.00' } },

      // ✅ เพิ่มความยาว Notes ตรงนี้
      { header: 'หมายเหตุ\n(Notes)', key: 'notes', width: 80 },
    ];

    const lastColLetter = ws.getColumn(ws.columnCount).letter;
    const mergeFullRow = (r) => ws.mergeCells(`A${r}:${lastColLetter}${r}`);

    // ===============================
    // 2) Report Header + แถว 9 ว่าง
    // ===============================
    const thNow = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
    const rangeText = (from || to) ? `${from || '-'} ถึง ${to || '-'}` : 'ทั้งหมด';

    ws.getCell('A1').value = 'รายงาน Quotation';
    mergeFullRow(1);
    ws.getCell('A1').font = { bold: true, size: 18 };
    ws.getCell('A1').alignment = { vertical: 'middle', horizontal: 'left' };
    ws.getCell('A1').fill = FILL_GROUP;
    ws.getRow(1).height = 30;

    ws.getCell('A2').value = `ผู้ส่งออกรายงาน: ${exporterUsername}`; mergeFullRow(2);
    ws.getCell('A3').value = `บริษัท: ${companyName}`; mergeFullRow(3);
    ws.getCell('A4').value = `เลขผู้เสียภาษี: ${companyTaxId}`; mergeFullRow(4);
    ws.getCell('A5').value = `สาขา: ${companyBranch}`; mergeFullRow(5);
    ws.getCell('A6').value = `ที่อยู่: ${companyAddress}`; mergeFullRow(6);
    ws.getCell('A7').value = `วันที่ออกรายงาน: ${thNow}`; mergeFullRow(7);
    ws.getCell('A8').value = `ช่วงวันที่: ${rangeText}`; mergeFullRow(8);

    for (let r = 2; r <= 8; r++) {
      ws.getCell(`A${r}`).font = { bold: true, size: 13 };
      ws.getCell(`A${r}`).alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    }
    ws.getRow(6).height = 34;

    // แถว 9 ว่าง
    mergeFullRow(9);
    ws.getRow(9).height = 12;

    // ===============================
    // 3) หัวตาราง 2 ชั้น (Grouped header) — ใช้ key กันหลุด
    // ===============================
    const groupHeaderRow = 10;
    const headerRow = 11;
    const firstDataRow = 12;

    // หา col number จาก key
    const cID = ws.getColumn('id').number;
    const cStatus = ws.getColumn('status').number;

    const cCustomer = ws.getColumn('customer_name').number;
    const cProject = ws.getColumn('project_name').number;

    const cWhtMode = ws.getColumn('wht_mode').number;
    const cWhtAmount = ws.getColumn('withholding_amount').number;

    const cDue = ws.getColumn('due_date').number;
    const cOverdue = ws.getColumn('overdue_days').number;

    const cIsInv = ws.getColumn('is_invoice').number;
    const cInvRef = ws.getColumn('invoice_ref').number;

    const cInvStatus = ws.getColumn('invoice_status').number;
    const cCreatedAt = ws.getColumn('created_at').number;

    const cSubtotal = ws.getColumn('subtotal').number;
    const cNotes = ws.getColumn('notes').number;

    const mergeByCols = (row, c1, c2, title) => {
      const L1 = ws.getColumn(c1).letter;
      const L2 = ws.getColumn(c2).letter;
      ws.mergeCells(`${L1}${row}:${L2}${row}`);
      const cell = ws.getCell(`${L1}${row}`);
      cell.value = title;
      cell.font = { bold: true, size: 13 };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.fill = FILL_GROUP;
      cell.border = BORDER_MED;
    };

    mergeByCols(groupHeaderRow, cID, cStatus, 'ข้อมูลทั่วไป');
    mergeByCols(groupHeaderRow, cCustomer, cProject, 'ข้อมูลลูกค้า');
    mergeByCols(groupHeaderRow, cWhtMode, cWhtAmount, 'หัก ณ ที่จ่าย');
    mergeByCols(groupHeaderRow, cDue, cOverdue, 'กำหนดชำระ');
    mergeByCols(groupHeaderRow, cIsInv, cInvRef, 'ข้อมูล Invoice');
    mergeByCols(groupHeaderRow, cInvStatus, cCreatedAt, 'สถานะระบบ');

    // ✅ มูลค่า (บาท) ครอบคลุม subtotal..notes (รวม Notes)
    mergeByCols(groupHeaderRow, cSubtotal, cNotes, 'มูลค่า (บาท)');

    ws.getRow(groupHeaderRow).height = 24;

    // Header row (ย่อย) — ✅ ลดขนาดตัวหนังสือให้อ่านง่ายขึ้น
    const tableHeaders = ws.columns.map(c => c.header);
    ws.spliceRows(headerRow, 0, tableHeaders);

    ws.getRow(headerRow).height = 34;
    ws.getRow(headerRow).font = { bold: true, size: 10 }; // ✅ ลดจาก 12 → 10
    ws.getRow(headerRow).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    for (let c = 1; c <= ws.columnCount; c++) {
      const cell = ws.getCell(headerRow, c);
      cell.fill = FILL_HEADER;
      cell.border = BORDER_MED;
    }

    // Freeze หัวตาราง 2 ชั้น + ซ่อน gridlines
    ws.views = [{ state: 'frozen', ySplit: headerRow, showGridLines: false }];

    // ✅ Filter ยังอยู่ (ไม่เอาออก)
    ws.autoFilter = {
      from: { row: headerRow, column: 1 },
      to: { row: headerRow, column: ws.columnCount },
    };

    // ===============================
    // 4) Data (ไม่ยุ่งข้อมูลเดิม)
    // ===============================
    for (const r of rows) {
      ws.addRow({
        id: r.id,
        quotation_no: r.quotation_no || '',
        quotation_date: toJSDate(r.quotation_date),
        status: r.quotation_status || '',

        customer_name: r.customer_name || '',
        project_name: r.project_name || '',

        wht_mode: r.wht_mode || '',
        withholding_percent: r.withholding_percent != null ? Number(r.withholding_percent) : null,
        withholding_amount: r.withholding_amount != null ? Number(r.withholding_amount) : null,

        due_date: toJSDate(r.due_date),
        overdue_days: null,

        is_invoice: r.is_invoice ? 'Yes' : 'No',
        invoice_ref: r.invoice_ref || '',

        invoice_status: r.invoice_status || '',
        created_by_username: r.created_by_username || '',
        created_at: toJSDate(r.created_at),

        subtotal: Number(r.subtotal || 0),
        discount: Number(r.discount || 0),
        vat_percent: r.vat_percent != null ? Number(r.vat_percent) : null,
        vat: Number(r.vat || 0),
        total: Number(r.total || 0),
        notes: r.notes || '',
      });
    }

    // ===============================
    // 5) เส้นตารางเฉพาะช่วงตารางจริง
    // ===============================
    const lastTableCol = ws.columnCount;

    for (let r = firstDataRow; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      row.height = 20;

      for (let c = 1; c <= lastTableCol; c++) {
        const cell = ws.getCell(r, c);
        cell.border = BORDER_THIN;

        // ตัวเลขชิดขวา / Notes ชิดซ้าย
        if (typeof cell.value === 'number') {
          cell.alignment = { vertical: 'middle', horizontal: 'right' };
        } else if (ws.getColumn(c).key === 'notes') {
          cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: false };
        } else {
          cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        }

        // ตัวหนังสือข้อมูล
        cell.font = { size: 11 };
      }
    }

    // ===============================
    // 6) Format วันที่
    // ===============================
    const dateCols = ['quotation_date', 'due_date', 'created_at'];
    for (let i = firstDataRow; i <= ws.rowCount; i++) {
      for (const k of dateCols) {
        const cell = ws.getCell(i, ws.getColumn(k).number);
        if (cell.value instanceof Date) {
          cell.numFmt = (k === 'created_at') ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy';
        }
      }
    }

    // ===============================
    // 7) สูตร Overdue
    // ===============================
    const overdueCol = ws.getColumn('overdue_days').number;
    const dueCol = ws.getColumn('due_date').number;

    for (let i = firstDataRow; i <= ws.rowCount; i++) {
      const dueAddr = ws.getCell(i, dueCol).address;
      ws.getCell(i, overdueCol).value = {
        formula: `IF(${dueAddr}="","",MAX(0,INT(TODAY())-INT(${dueAddr})))`
      };
    }

    // ===============================
    // 8) Total row — แบบ PEAK
    // ===============================
    const lastDataRow = ws.rowCount;

    const totalRow = ws.addRow(new Array(ws.columnCount).fill(''));
    const totalRowIdx = totalRow.number;

    const colSubtotal = ws.getColumn('subtotal').number;
    const colDiscount = ws.getColumn('discount').number;
    const colVatPercent = ws.getColumn('vat_percent').number;
    const colVat = ws.getColumn('vat').number;
    const colTotal = ws.getColumn('total').number;

    const addr = (r, c) => ws.getCell(r, c).address;

    // label อยู่ก่อน subtotal 1 ช่อง
    const labelCol = colSubtotal - 1;
    const labelCell = ws.getCell(totalRowIdx, labelCol);
    labelCell.value = 'รวม (Total):';
    labelCell.font = { bold: true, size: 11 };
    labelCell.alignment = { horizontal: 'right', vertical: 'middle' };

    // SUBTOTAL เฉพาะคอลัมน์มูลค่า
    ws.getCell(totalRowIdx, colSubtotal).value = { formula: `SUBTOTAL(9,${addr(firstDataRow, colSubtotal)}:${addr(lastDataRow, colSubtotal)})` };
    ws.getCell(totalRowIdx, colDiscount).value = { formula: `SUBTOTAL(9,${addr(firstDataRow, colDiscount)}:${addr(lastDataRow, colDiscount)})` };
    ws.getCell(totalRowIdx, colVatPercent).value = ''; // ไม่รวม VAT%
    ws.getCell(totalRowIdx, colVat).value = { formula: `SUBTOTAL(9,${addr(firstDataRow, colVat)}:${addr(lastDataRow, colVat)})` };
    ws.getCell(totalRowIdx, colTotal).value = { formula: `SUBTOTAL(9,${addr(firstDataRow, colTotal)}:${addr(lastDataRow, colTotal)})` };

    // เส้น/ตัวหนาเฉพาะช่วง label..total
    for (let c = labelCol; c <= colTotal; c++) {
      const cell = ws.getCell(totalRowIdx, c);
      cell.font = { bold: true, size: 11 };
      cell.border = BORDER_THIN;
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    }

    // เส้นบนหนา
    for (let c = labelCol; c <= colTotal; c++) {
      const cell = ws.getCell(totalRowIdx, c);
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF000000' } },
        left: cell.border.left,
        right: cell.border.right,
        bottom: cell.border.bottom,
      };
    }

    // ===============================
    // 9) ส่งไฟล์
    // ===============================
    const fileName = `quotations_company_${company_id}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    await wb.xlsx.write(res);
    res.end();

  } catch (err) {
    console.error('Export Excel error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการส่งออก Excel' });
  }
});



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
        r.receipt_ref
      FROM quotations q
      LEFT JOIN users u ON q.created_by = u.id
      LEFT JOIN (
        SELECT quotation_id, description, product_code
        FROM quotation_items
        WHERE id IN (SELECT MIN(id) FROM quotation_items GROUP BY quotation_id)
      ) qi ON qi.quotation_id = q.id
      LEFT JOIN (
        SELECT invoice_id, MAX(receipt_ref) AS receipt_ref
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
    customer_id,
    contact_name, contact_phone, project_name,
    sales_channel, sales_person, notes,
    items = []
  } = req.body;

  if (!company_id || !team_id || !quotation_date || !customer_id) {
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

  // Optional statuses from client; normalize and restrict for creation
  const rawQ = String((req.body.quotation_status || '')).trim().toLowerCase();
  const rawI = String((req.body.invoice_status || '')).trim().toLowerCase();
  const allowQOnCreate = ['draft', 'sent']; // approved/cancelled handled by status endpoints
  const quotation_status = allowQOnCreate.includes(rawQ) ? rawQ : 'draft';
  const invoice_status = ['issued', 'cancelled'].includes(rawI) ? rawI : null; // usually null on create

  try {
    await connection.beginTransaction();

    // INSERT quotations
    // Snapshot customer data by id
    const [[cust]] = await connection.query(
      'SELECT name, tax_id, address FROM customers WHERE id = ?',
      [customer_id]
    );
    if (!cust) {
      await connection.rollback();
      return res.status(400).json({ error: 'Customer not found' });
    }

    const { quotation_id, quotation_no } = await insertQuotationWithRetry(connection, {
      company_id, team_id, quotation_date, expire_date,
      customer_id,
      customer_name: cust.name,
      customer_tax_id: cust.tax_id,
      customer_address: cust.address,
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
      quotation_status,
      invoice_status,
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

// ❌ DELETE: ยกเลิกใบเสนอราคา (Soft-cancel แทนการลบ)
router.delete('/:id', authenticateToken, ensureQuotationAccess, async (req, res) => {
  const quotationId = Number(req.params.id);
  const connection = await db.promise().getConnection();

  try {
    // กติกา: ไม่ยกเลิกได้ถ้ามีใบเสร็จแล้ว หรือเป็นใบแจ้งหนี้ที่ยังไม่ถูกยกเลิก
    const [[chk]] = await connection.query(
      `SELECT q.quotation_status, q.is_invoice, q.invoice_status,
              (SELECT COUNT(*) FROM receipts r WHERE r.invoice_id = q.id) AS rc
       FROM quotations q WHERE q.id = ?`,
      [quotationId]
    );
    if (!chk) return res.status(404).json({ error: 'not found' });
    if (Number(chk.rc) > 0 || (Number(chk.is_invoice) === 1 && chk.invoice_status !== 'cancelled')) {
      return res.status(400).json({ error: 'ไม่อนุญาตให้ยกเลิก: มีใบเสร็จหรือใบแจ้งหนี้ยังไม่ยกเลิก' });
    }

    await connection.beginTransaction();

    // Load original quotation
    const [[q]] = await connection.query('SELECT * FROM quotations WHERE id = ?', [quotationId]);
    if (!q) {
      await connection.rollback();
      return res.status(404).json({ error: 'not found' });
    }

    // Insert into cancelled_quotations
    const cancelled_reason = (req.body && req.body.reason) ? String(req.body.reason).slice(0, 255) : null;
    const cancelled_by = req.user && req.user.id ? req.user.id : null;

    const [insArch] = await connection.query(
      `INSERT INTO cancelled_quotations (
             orig_quotation_id, company_id, team_id,
             quotation_no, quotation_date, expire_date,
             customer_name, customer_tax_id, customer_address,
             contact_name, contact_phone, project_name,
             sales_channel, sales_person,
             notes, subtotal, discount, vat_percent, vat, total,
             wht_mode, withholding_percent, withholding_amount,
             quotation_status, invoice_status, is_invoice, invoice_ref,
             created_by, approveIVBy, original_created_at, original_updated_at,
             cancelled_by, cancelled_reason
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        q.id, q.company_id, q.team_id,
        q.quotation_no, q.quotation_date, q.expire_date,
        q.customer_name, q.customer_tax_id || '', q.customer_address || '',
        q.contact_name || '', q.contact_phone || '', q.project_name || '',
        q.sales_channel || '', q.sales_person || '',
        q.notes || '', q.subtotal || 0, q.discount || 0, q.vat_percent, q.vat || 0, q.total || 0,
        q.wht_mode || 'none', q.withholding_percent || 0, q.withholding_amount || 0,
        'cancelled', q.invoice_status || null, q.is_invoice || 0, q.invoice_ref || null,
        q.created_by || null, q.approveIVBy || null, q.created_at || null, q.updated_at || null,
        cancelled_by, cancelled_reason
      ]
    );

    const cancelled_quotation_id = insArch.insertId;

    // Copy items
    const [items] = await connection.query('SELECT * FROM quotation_items WHERE quotation_id = ?', [quotationId]);
    for (const it of items) {
      await connection.query(
        `INSERT INTO cancelled_quotation_items (
               cancelled_quotation_id, product_code, description, quantity, unit_price, remark,
               item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cancelled_quotation_id, it.product_code || '', it.description || '',
          it.quantity || 0, it.unit_price || 0, it.remark || '',
          it.item_discount || 0, it.item_wht_mode || 'none', it.item_wht_value || 0,
          it.item_vat_percent || 0, it.item_vat_amount || 0
        ]
      );
    }

    // Update live quotation status
    await connection.query(
      `UPDATE quotations SET quotation_status = 'cancelled', updated_at = NOW() WHERE id = ?`,
      [quotationId]
    );
    await connection.commit();

    const io = req.app.get('io');
    io.emit('quotationStatusUpdated', { id: quotationId, newStatus: 'cancelled' });

    res.json({ success: true, quotation_status: 'cancelled' });
  } catch (err) {
    await connection.rollback();
    console.error('❌ CANCEL quotation error:', err);
    res.status(500).json({ error: 'Failed to cancel quotation' });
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
      SELECT quotation_status AS status, COUNT(*) AS count
      FROM quotations
      WHERE team_id = ? AND company_id = ?
      GROUP BY quotation_status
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
        q.quotation_status AS quotation_status,
        q.invoice_status AS invoice_status,
        q.invoice_ref,
        r.receipt_refs,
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
      LEFT JOIN (
        SELECT invoice_id, GROUP_CONCAT(receipt_ref ORDER BY receipt_date ASC SEPARATOR ', ') AS receipt_refs
        FROM receipts
        GROUP BY invoice_id
      ) r ON r.invoice_id = q.id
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
      `SELECT q.*, u.username AS created_by_username
         FROM quotations q
         LEFT JOIN users u ON q.created_by = u.id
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
    customer_id, customer_name, customer_tax_id, customer_address,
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
    // If customer_id provided, refresh snapshot from customers table
    let snap = { name: customer_name, tax_id: customer_tax_id, address: customer_address };
    if (customer_id) {
      const [[c]] = await connection.query('SELECT name, tax_id, address FROM customers WHERE id = ?', [customer_id]);
      if (c) snap = { name: c.name, tax_id: c.tax_id, address: c.address };
    }

    await connection.query(`
      UPDATE quotations SET 
        quotation_date = ?, 
        expire_date = ?, 
        customer_id = ?, customer_name = ?, customer_tax_id = ?, customer_address = ?,
        contact_name = ?, contact_phone = ?, project_name = ?,
        sales_channel = ?, sales_person = ?, subtotal = ?, discount = ?, vat_percent = ?, vat = ?, total = ?,
        withholding_percent = ?, withholding_amount = ?, wht_mode = ?, notes = ?, updated_at = NOW()
      WHERE id = ?
    `, [
      quotation_date, expire_date,
      customer_id || null, snap.name || '', snap.tax_id || '', snap.address || '',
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
    // Fetch current row
    const [[row]] = await db.promise().query(
      'SELECT id, company_id, team_id, is_invoice, invoice_status, invoice_ref, quotation_status FROM quotations WHERE id = ?',
      [id]
    );
    if (!row) return res.status(404).json({ error: 'ไม่พบใบเสนอราคานี้' });

    let next = {
      quotation_status: row.quotation_status,
      invoice_status: row.invoice_status,
      is_invoice: row.is_invoice,
      invoice_ref: row.invoice_ref,
      approveIVBy: null,
    };

    if (status === 'approved') {
      // Approve quotation => become invoice (issued)
      const newRef = await generateInvoiceNo(row.company_id, row.team_id);
      next.quotation_status = 'approved';
      next.invoice_status = 'issued';
      next.is_invoice = 1;
      next.invoice_ref = newRef;
      next.approveIVBy = req.user.id;
    } else if (status === 'sent') {
      next.quotation_status = 'sent';
    } else if (status === 'cancelled') {
      // Cannot cancel approved quotation while invoice active
      if (Number(row.is_invoice) === 1 && row.invoice_status !== 'cancelled') {
        return res.status(400).json({ error: 'ยกเลิกไม่ได้: กรุณายกเลิกใบแจ้งหนี้ก่อน' });
      }
      next.quotation_status = 'cancelled';
    } else if (status === 'draft') {
      // Only back to draft if invoice not active
      if (Number(row.is_invoice) === 1 && row.invoice_status !== 'cancelled') {
        return res.status(400).json({ error: 'เปลี่ยนเป็นฉบับร่างไม่ได้: กรุณายกเลิกใบแจ้งหนี้ก่อน' });
      }
      next.quotation_status = 'draft';
      // Optionally clear invoice info if was cancelled
      next.is_invoice = 0;
      next.invoice_status = null;
      next.invoice_ref = null;
      next.approveIVBy = null;
    }

    // Start transaction for status update and archiving
    const connection = await db.promise().getConnection();
    try {
      await connection.beginTransaction();

      // Archive quotation data if cancelling
      if (next.quotation_status === 'cancelled') {
        const [[qrow]] = await connection.query('SELECT * FROM quotations WHERE id = ?', [id]);
        if (qrow) {
          const [archQ] = await connection.query(
            `INSERT INTO cancelled_quotations (
              orig_quotation_id, company_id, team_id, quotation_no, quotation_date, expire_date,
              customer_name, customer_tax_id, customer_address, contact_name, contact_phone,
              project_name, sales_channel, sales_person, notes,
              subtotal, discount, vat_percent, vat, total,
              wht_mode, withholding_percent, withholding_amount,
              quotation_status, invoice_status, is_invoice, invoice_ref,
              created_by, approveIVBy, original_created_at, original_updated_at,
              cancelled_by, cancelled_reason
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              qrow.id, qrow.company_id, qrow.team_id, qrow.quotation_no, qrow.quotation_date, qrow.expire_date,
              qrow.customer_name, qrow.customer_tax_id || '', qrow.customer_address || '', qrow.contact_name || '', qrow.contact_phone || '',
              qrow.project_name || '', qrow.sales_channel || '', qrow.sales_person || '', qrow.notes || '',
              qrow.subtotal || 0, qrow.discount || 0, qrow.vat_percent, qrow.vat || 0, qrow.total || 0,
              qrow.wht_mode || 'none', qrow.withholding_percent || 0, qrow.withholding_amount || 0,
              qrow.quotation_status || 'draft', qrow.invoice_status || null, qrow.is_invoice || 0, qrow.invoice_ref || null,
              qrow.created_by || null, qrow.approveIVBy || null, qrow.created_at || null, qrow.updated_at || null,
              req.user?.id || null, null
            ]
          );
          const cancelledQuotationId = archQ.insertId;

          // Archive quotation items
          const [items] = await connection.query('SELECT * FROM quotation_items WHERE quotation_id = ?', [id]);
          for (const it of items) {
            await connection.query(
              `INSERT INTO cancelled_quotation_items (
                cancelled_quotation_id, product_code, description, quantity, unit_price, remark,
                item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                cancelledQuotationId, it.product_code || '', it.description || '', it.quantity || 0, it.unit_price || 0, it.remark || '',
                it.item_discount || 0, it.item_wht_mode || 'none', it.item_wht_value || 0, it.item_vat_percent || 0, it.item_vat_amount || 0
              ]
            );
          }
        }
      }

      // Update quotation status
      await connection.query(
        `UPDATE quotations 
           SET quotation_status = ?, invoice_status = ?, is_invoice = ?, invoice_ref = ?, approveIVBy = ?, updated_at = NOW()
         WHERE id = ?`,
        [next.quotation_status, next.invoice_status, next.is_invoice, next.invoice_ref, next.approveIVBy, id]
      );

      await connection.commit();
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }

    res.json({ success: true, invoice_ref: next.invoice_ref, is_invoice: next.is_invoice });

    const io = req.app.get('io');
    io.emit('quotationStatusUpdated', {
      id: parseInt(id),
      newStatus: next.quotation_status,
      invoice_ref: next.invoice_ref,
      is_invoice: next.is_invoice
    });

  } catch (err) {
    console.error('❌ PUT /:id/status error:', err);
    res.status(500).json({ error: 'เปลี่ยนสถานะไม่สำเร็จ' });
  }
});



// 🔎 GET /api/quotations/by-ref/:ref  → หาใบเสนอราคา/ใบแจ้งหนี้จากเลขเอกสาร (invoice_ref หรือ quotation_no)
// ใช้ใน FE: เปิด ReceiptForm ด้วยเลข IV
router.get('/by-ref/:ref', authenticateToken, async (req, res) => {
  try {
    const ref = String(req.params.ref || '').trim();
    if (!ref) return res.status(400).json({ error: 'missing ref' });

    // หาให้ครอบคลุม: ก่อนอื่นลอง invoice_ref (เลข IV), ถ้าไม่เจอลอง quotation_no
    const [rows] = await db.promise().query(
      `
      SELECT 
        q.id, q.company_id, q.team_id,
        q.is_invoice, q.invoice_ref, q.invoice_status,
        q.quotation_no, q.quotation_status
      FROM quotations q
      WHERE UPPER(TRIM(q.invoice_ref)) = UPPER(TRIM(?))
         OR UPPER(TRIM(q.quotation_no)) = UPPER(TRIM(?))
      ORDER BY 
        (UPPER(TRIM(q.invoice_ref)) = UPPER(TRIM(?))) DESC, -- ให้ match invoice_ref สำคัญกว่า
        q.updated_at DESC
      LIMIT 1
      `,
      [ref, ref, ref]
    );

    const q = rows[0];
    if (!q) return res.status(404).json({ error: 'not found' });

    // ตรวจสิทธิ์ทีม (user ต้องอยู่ทีมของเอกสารนี้)
    const [[tu]] = await db.promise().query(
      'SELECT 1 FROM teams_users WHERE user_id = ? AND team_id = ?',
      [req.user.id, q.team_id]
    );
    if (!tu) return res.status(403).json({ error: 'forbidden' });

    // รูปแบบผลลัพธ์ให้ FE ใช้ setReceiptInvoiceId()
    // (FE ต้องการอย่างน้อย id; ที่เหลือส่งเผื่อ debug/UI)
    res.json({
      id: q.id,
      invoice_ref: q.invoice_ref,
      is_invoice: !!q.is_invoice,
      invoice_status: q.invoice_status,
      quotation_no: q.quotation_no,
      quotation_status: q.quotation_status,
      company_id: q.company_id,
      team_id: q.team_id
    });
  } catch (e) {
    console.error('GET /api/quotations/by-ref error:', e);
    res.status(500).json({ error: 'internal error' });
  }
});


// POST /api/quotations/:id/email-preview
router.post('/:id/email-preview', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const connection = await db.promise().getConnection();

  try {
    // Load quotation (not invoice)
    const [[quotation]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ?',
      [id]
    );
    if (!quotation) {
      return res.status(404).json({ error: 'Quotation not found' });
    }

    // Load customer (with primary email if any)
    const [[customerRow]] = await connection.query(
      `SELECT c.id, c.name, ce.email
       FROM customers c
       LEFT JOIN customer_emails ce ON ce.customer_id = c.id AND ce.is_primary = 1
       WHERE c.id = ?`,
      [quotation.customer_id]
    );
    if (!customerRow) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    // Load company
    const companyRow = await getCompanyWithDefaultBank(connection, quotation.company_id);
    if (!companyRow) {
      return res.status(404).json({ error: 'Company not found' });
    }

    // Use Gemini to generate subject + body for quotation
    const gen = await mailer.generateWithGemini({
      docType: 'quotation',
      companyName: companyRow.company_name,
      customerName: customerRow.name,
      quotationRef: quotation.quotation_no,
      quotationDate: quotation.quotation_date,
      expireDate: quotation.expire_date,
      total: quotation.total,
      company: companyRow,
    });

    if (!gen) {
      return res.status(500).json({ error: 'Failed to generate email preview' });
    }

    res.json({ subject: gen.subject, body: gen.body });
  } catch (err) {
    console.error('❌ Email preview error (QTN):', err.message);
    res.status(500).json({ error: 'Failed to generate preview', details: err.message });
  } finally {
    connection.release();
  }
});

// POST /api/quotations/:id/send-email
router.post(
  '/:id/send-email',
  authenticateToken,
  upload.fields([
    { name: 'invoice_pdf', maxCount: 1 },
    { name: 'attachments', maxCount: 10 },
  ]),
  async (req, res) => {
    const { id } = req.params;
    const connection = await db.promise().getConnection();

    try {
      // Get quotation (not invoice)
      const [[quotation]] = await connection.query(
        'SELECT * FROM quotations WHERE id = ?',
        [id]
      );
      if (!quotation) {
        return res.status(404).json({ error: 'Quotation not found' });
      }

      // Load customer (with primary email if any)
      const [[customerRow]] = await connection.query(
        `SELECT c.id, c.name, ce.email
        FROM customers c
        LEFT JOIN customer_emails ce ON ce.customer_id = c.id AND ce.is_primary = 1
        WHERE c.id = ?`,
        [quotation.customer_id]
      );
      if (!customerRow) {
        return res.status(404).json({ error: 'Customer not found' });
      }

      // Allow FE to override recipient
      const bodyTo = req.body.to ? String(req.body.to).trim() : '';
      const customerEmail = customerRow.email ? String(customerRow.email).trim() : '';

      // Company info
      const companyRow = await getCompanyWithDefaultBank(connection, quotation.company_id);
      if (!companyRow) {
        return res.status(404).json({ error: 'Company not found' });
      }

      // Items
      const [itemsRows] = await connection.query(
        'SELECT * FROM quotation_items WHERE quotation_id = ?',
        [id]
      );

      // Determine recipient
      const targetEmail = bodyTo || customerEmail;
      if (!targetEmail) {
        return res.status(400).json({ error: 'No recipient email', code: 'NO_EMAIL', hint: 'Provide "to" in request body.' });
      }

      // Prepare attachments
      const attachments = [];
      if (req.files['invoice_pdf'] && req.files['invoice_pdf'].length > 0) {
        attachments.push({
          filename: `${quotation.quotation_no || 'quotation'}.pdf`,
          content: req.files['invoice_pdf'][0].buffer,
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

      // Email body and subject
      const emailBody = req.body.body || '';
      const subject = req.body.subject || `Quotation ${quotation.quotation_no || ''}`;
      // Optional cc/bcc from frontend
      const cc = req.body.cc ? String(req.body.cc).trim() : '';
      const bcc = req.body.bcc ? String(req.body.bcc).trim() : '';

      // Send email
      await mailer.sendInvoiceEmail({
        to: targetEmail,
        cc: cc || undefined,
        bcc: bcc || undefined,
        subject: subject,
        body: emailBody,
        quotation,
        company: companyRow,
        items: itemsRows,
        copyType: 'ต้นฉบับ',
        attachments,
      });

      res.json({ success: true, message: 'Quotation email sent' });
      sendQuotationNotification({
        connection,
        quotation,
        customer: customerRow,
        company: companyRow,
      })
        .then((result) => {
          if (!result.ok) {
            console.warn(
              `⚠️ LINE quotation notify failed for ${quotation.quotation_no}:`,
              result.reason || JSON.stringify(result)
            );
          } else {
            console.log(
              `✅ LINE quotation notify sent to ${result.results
                .map((r) => r.label)
                .join(', ')}`
            );
          }
        })
        .catch((err) => {
          console.error('❌ LINE quotation notify error:', err.message);
        });
    } catch (err) {
      console.error('❌ Send quotation email error:', err.message);
      res.status(500).json({ error: 'Failed to send quotation email', details: err.message });
    } finally {
      connection.release();
    }
  }
);


module.exports = router;
