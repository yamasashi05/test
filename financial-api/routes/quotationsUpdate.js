const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const { generateQuotationNoPerCompanyTeam } = require('../utils/sequenceGenerator');
const { generateInvoiceNo } = require('../utils/sequenceGenerator');
const ExcelJS = require('exceljs');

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
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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

    const headerRow = 10; // ตารางจริงจะเริ่มแถวนี้

    // แถวหัวรายงาน 1–9
    const thNow = new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
    const rangeText = (from || to)
      ? `ช่วงวันที่: ${from || '-'} ถึง ${to || '-'}`
      : 'ช่วงวันที่: ทั้งหมด';

    const mergeToCol = 'T'; // ให้ครอบคลุมจำนวนคอลัมน์ของตาราง
    const merge = (rowNumber) => ws.mergeCells(`A${rowNumber}:${mergeToCol}${rowNumber}`);

    ws.getCell('A1').value = 'รายงาน Quotation'; merge(1);
    ws.getCell('A1').font = { bold: true, size: 14 };
    ws.getCell('A1').alignment = { vertical: 'middle' };

    ws.getCell('A2').value = `ผู้ส่งออกรายงาน: ${exporterUsername}`; merge(2);
    ws.getCell('A3').value = `บริษัท: ${companyName}`; merge(3);
    ws.getCell('A4').value = `เลขผู้เสียภาษี (Tax ID): ${companyTaxId}`; merge(4);
    ws.getCell('A5').value = `สาขา (Branch): ${companyBranch}`; merge(5);
    ws.getCell('A6').value = `ที่อยู่: ${companyAddress}`; merge(6);
    ws.getCell('A7').value = `วันที่ออกรายงาน: ${thNow}`; merge(7);
    ws.getCell('A8').value = rangeText; merge(8);
    ws.getCell('A9').value = 'แสดงข้อมูลพื้นฐาน'; merge(9);
    ws.getCell('A9').font = { bold: true };

    // คอลัมน์ตารางข้อมูลจริง (เริ่มแถว 10)
    ws.columns = [
      { header: 'ID', key: 'id', width: 8 },
      { header: 'เลขที่ใบเสนอราคา (No.)', key: 'quotation_no', width: 20 },
      { header: 'วันที่เสนอราคา (Date)', key: 'quotation_date', width: 16 },
      { header: 'สถานะ (Status)', key: 'status', width: 12 },
      { header: 'ลูกค้า (Customer)', key: 'customer_name', width: 28 },
      { header: 'โครงการ (Project)', key: 'project_name', width: 22 },
      { header: 'ยอดก่อนส่วนลด (Subtotal)', key: 'subtotal', width: 16, style: { numFmt: '#,##0.00' } },
      { header: 'ส่วนลด (Discount)', key: 'discount', width: 14, style: { numFmt: '#,##0.00' } },
      { header: 'VAT %', key: 'vat_percent', width: 10, style: { numFmt: '0.00' } },
      { header: 'VAT', key: 'vat', width: 14, style: { numFmt: '#,##0.00' } },
      { header: 'ยอดสุทธิ (Total)', key: 'total', width: 16, style: { numFmt: '#,##0.00' } },
      { header: 'WHT Mode', key: 'wht_mode', width: 10 },
      { header: 'WHT %', key: 'withholding_percent', width: 10, style: { numFmt: '0.00' } },
      { header: 'WHT Amount', key: 'withholding_amount', width: 14, style: { numFmt: '#,##0.00' } },
      { header: 'วันครบกำหนด (Due)', key: 'due_date', width: 16 },
      // ★ แก้ให้เป็นจำนวนเต็ม
      { header: 'เกินกำหนด (วัน)', key: 'overdue_days', width: 14, style: { numFmt: '0' } },
      { header: 'ออกใบแจ้งหนี้หรือยัง', key: 'is_invoice', width: 16 },
      { header: 'Invoice Ref', key: 'invoice_ref', width: 20 },
      { header: 'Invoice Status', key: 'invoice_status', width: 14 },
      { header: 'ผู้สร้าง (Created By)', key: 'created_by_username', width: 18 },
      { header: 'สร้างเมื่อ (Created At)', key: 'created_at', width: 20 },
      { header: 'หมายเหตุ (Notes)', key: 'notes', width: 40 },
    ];

    // วางหัวคอลัมน์เองที่แถว 10
    const tableHeaders = ws.columns.map(c => c.header);
    ws.spliceRows(headerRow, 0, tableHeaders);

    // สไตล์หัวคอลัมน์ + freeze panes
    ws.getRow(headerRow).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: headerRow }];

    const toJSDate = (d) => {
      if (!d) return null;
      const dt = new Date(d);
      return new Date(dt.getTime() + 7 * 60 * 60 * 1000); // Asia/Bangkok
    };
    const firstDataRow = headerRow + 1;

    // เพิ่มแถวข้อมูล
    for (const r of rows) {
      ws.addRow({
        id: r.id,
        quotation_no: r.quotation_no || '',
        quotation_date: toJSDate(r.quotation_date),
        status: r.quotation_status || '',
        customer_name: r.customer_name || '',
        project_name: r.project_name || '',
        subtotal: Number(r.subtotal || 0),
        discount: Number(r.discount || 0),
        vat_percent: r.vat_percent != null ? Number(r.vat_percent) : null,
        vat: Number(r.vat || 0),
        total: Number(r.total || 0),
        wht_mode: r.wht_mode || '',
        withholding_percent: r.withholding_percent != null ? Number(r.withholding_percent) : null,
        withholding_amount: r.withholding_amount != null ? Number(r.withholding_amount) : null,
        due_date: toJSDate(r.due_date),
        is_invoice: r.is_invoice ? 'Yes' : 'No',
        invoice_ref: r.invoice_ref || '',
        invoice_status: r.invoice_status || '',
        created_by_username: r.created_by_username || '',
        created_at: toJSDate(r.created_at),
        notes: r.notes || '',
      });
    }

    // จัดรูปแบบวันที่
    const dateCols = ['quotation_date', 'due_date', 'created_at'];
    for (let i = firstDataRow; i <= ws.rowCount; i++) {
      for (const k of dateCols) {
        const cell = ws.getCell(i, ws.getColumn(k).number);
        if (cell.value instanceof Date) {
          cell.numFmt = (k === 'created_at') ? 'dd/mm/yyyy hh:mm' : 'dd/mm/yyyy';
        }
      }
    }

    // ★ สูตร Overdue: INT(TODAY()) - INT(due_date) เพื่อไม่ให้มีเศษทศนิยมจากเวลา
    const overdueCol = ws.getColumn('overdue_days').number;
    const dueCol = ws.getColumn('due_date').number;
    for (let i = firstDataRow; i <= ws.rowCount; i++) {
      const dueAddr = ws.getCell(i, dueCol).address;
      ws.getCell(i, overdueCol).value = {
        formula: `IF(${dueAddr}="","",MAX(0,INT(TODAY())-INT(${dueAddr})))`
        // หรือใช้เวอร์ชัน DATEDIF ก็ได้:
        // formula: `IF(${dueAddr}="","",MAX(0,DATEDIF(INT(${dueAddr}),TODAY(),"D")))`
      };
    }

    // AutoFilter
    ws.autoFilter = {
      from: { row: headerRow, column: 1 },
      to: { row: headerRow, column: ws.columnCount },
    };

    // แถวสรุปด้านล่าง (SUBTOTAL)
    const last = ws.rowCount;
    ws.addRow([]);
    ws.addRow(['', '', '', 'รวม (Total):', '', '',
      { formula: `SUBTOTAL(9, ${ws.getCell(firstDataRow, ws.getColumn('subtotal').number).address}:${ws.getCell(last, ws.getColumn('subtotal').number).address})` },
      { formula: `SUBTOTAL(9, ${ws.getCell(firstDataRow, ws.getColumn('discount').number).address}:${ws.getCell(last, ws.getColumn('discount').number).address})` },
      '',
      { formula: `SUBTOTAL(9, ${ws.getCell(firstDataRow, ws.getColumn('vat').number).address}:${ws.getCell(last, ws.getColumn('vat').number).address})` },
      { formula: `SUBTOTAL(9, ${ws.getCell(firstDataRow, ws.getColumn('total').number).address}:${ws.getCell(last, ws.getColumn('total').number).address})` },
    ]);
    ws.getRow(ws.rowCount).font = { bold: true };

    // ตอบเป็นไฟล์ .xlsx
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

      // Preserve cancelled invoice before regenerating a new one
      const reissuingCancelledInvoice =
        next.quotation_status === 'approved' &&
        Number(row.is_invoice) === 1 &&
        row.invoice_status === 'cancelled' &&
        row.invoice_ref;

      let cancelledInvoiceSnapshot = null;
      let cancelledInvoiceItems = [];
      let shouldCloneCancelledRow = false;

      if (reissuingCancelledInvoice) {
        const [[snapshot]] = await connection.query('SELECT * FROM quotations WHERE id = ?', [id]);
        if (snapshot) {
          cancelledInvoiceSnapshot = snapshot;
          const [itemsSnapshot] = await connection.query('SELECT * FROM quotation_items WHERE quotation_id = ?', [id]);
          cancelledInvoiceItems = itemsSnapshot;

          const [[existingClone]] = await connection.query(
            'SELECT id FROM quotations WHERE company_id = ? AND team_id = ? AND invoice_ref = ? AND is_invoice = 1 AND id <> ? LIMIT 1',
            [snapshot.company_id, snapshot.team_id, snapshot.invoice_ref, id]
          );
          shouldCloneCancelledRow = !existingClone;

          const [[existsInv]] = await connection.query(
            'SELECT id FROM cancelled_invoices WHERE orig_invoice_id = ? AND invoice_ref = ? LIMIT 1',
            [id, snapshot.invoice_ref]
          );
          if (!existsInv) {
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
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)` ,
              [
                snapshot.id, snapshot.company_id, snapshot.team_id,
                snapshot.invoice_ref, snapshot.invoice_date, snapshot.due_date, snapshot.payment_method || '',
                snapshot.customer_name, snapshot.customer_tax_id || '', snapshot.customer_address || '',
                snapshot.contact_name || '', snapshot.contact_phone || '', snapshot.project_name || '',
                snapshot.sales_channel || '', snapshot.sales_person || '',
                snapshot.notes || '', snapshot.subtotal || 0, snapshot.discount || 0, snapshot.vat_percent, snapshot.vat || 0, snapshot.total || 0,
                snapshot.wht_mode || 'none', snapshot.withholding_percent || 0, snapshot.withholding_amount || 0,
                snapshot.quotation_status || 'approved', 'cancelled', 1,
                snapshot.created_by || null, snapshot.approveIVBy || null, snapshot.created_at || null,
                req.user?.id || null, 'Re-approve quotation: preserve old cancelled invoice'
              ]
            );
            const cancelled_invoice_id = insArch.insertId;
            for (const it of cancelledInvoiceItems) {
              await connection.query(
                `INSERT INTO cancelled_invoice_items (
                   cancelled_invoice_id, product_code, description, quantity, unit_price, remark,
                   item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
                 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)` ,
                [
                  cancelled_invoice_id,
                  it.product_code || '', it.description || '', it.quantity || 0, it.unit_price || 0, it.remark || '',
                  it.item_discount || 0, it.item_wht_mode || 'none', it.item_wht_value || 0,
                  it.item_vat_percent || 0, it.item_vat_amount || 0
                ]
              );
            }
          }
        }
      }
      // If moving back to draft and there is a cancelled invoice present, archive a snapshot
      // before clearing invoice fields (in case it was never archived via the invoice route).
      if (next.quotation_status === 'draft' && Number(row.is_invoice) === 1 && row.invoice_status === 'cancelled' && row.invoice_ref) {
        const [[existsInv2]] = await connection.query(
          'SELECT id FROM cancelled_invoices WHERE orig_invoice_id = ? AND invoice_ref = ? LIMIT 1',
          [id, row.invoice_ref]
        );
        if (!existsInv2) {
          const [[inv2]] = await connection.query('SELECT * FROM quotations WHERE id = ?', [id]);
          if (inv2) {
            const [insArch2] = await connection.query(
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
                inv2.id, inv2.company_id, inv2.team_id,
                inv2.invoice_ref, inv2.invoice_date, inv2.due_date, inv2.payment_method || '',
                inv2.customer_name, inv2.customer_tax_id || '', inv2.customer_address || '',
                inv2.contact_name || '', inv2.contact_phone || '', inv2.project_name || '',
                inv2.sales_channel || '', inv2.sales_person || '',
                inv2.notes || '', inv2.subtotal || 0, inv2.discount || 0, inv2.vat_percent, inv2.vat || 0, inv2.total || 0,
                inv2.wht_mode || 'none', inv2.withholding_percent || 0, inv2.withholding_amount || 0,
                inv2.quotation_status || 'approved', 'cancelled', 1,
                inv2.created_by || null, inv2.approveIVBy || null, inv2.created_at || null,
                req.user?.id || null, 'Revert quotation to draft: preserve cancelled invoice'
              ]
            );
            const cancelled_invoice_id2 = insArch2.insertId;
            const [itemsInv2] = await connection.query('SELECT * FROM quotation_items WHERE quotation_id = ?', [id]);
            for (const it2 of itemsInv2) {
              await connection.query(
                `INSERT INTO cancelled_invoice_items (
                   cancelled_invoice_id, product_code, description, quantity, unit_price, remark,
                   item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
                 ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                  cancelled_invoice_id2,
                  it2.product_code || '', it2.description || '', it2.quantity || 0, it2.unit_price || 0, it2.remark || '',
                  it2.item_discount || 0, it2.item_wht_mode || 'none', it2.item_wht_value || 0,
                  it2.item_vat_percent || 0, it2.item_vat_amount || 0
                ]
              );
            }
          }
        }
      }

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

      if (reissuingCancelledInvoice && shouldCloneCancelledRow && cancelledInvoiceSnapshot) {
        const [cloneRes] = await connection.query(
          `INSERT INTO quotations (
             company_id, team_id, quotation_no, quotation_date,
             invoice_date, due_date, invoice_ref, quotation_status, invoice_status, is_invoice,
             customer_name, customer_tax_id, customer_address,
             contact_name, contact_phone, project_name, payment_method,
             sales_channel, sales_person,
             subtotal, discount, vat, vat_percent, total,
             withholding_percent, withholding_amount, wht_mode,
             notes, created_by, approveIVBy
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)` ,
          [
            cancelledInvoiceSnapshot.company_id,
            cancelledInvoiceSnapshot.team_id,
            cancelledInvoiceSnapshot.quotation_no,
            cancelledInvoiceSnapshot.quotation_date,
            cancelledInvoiceSnapshot.invoice_date,
            cancelledInvoiceSnapshot.due_date,
            cancelledInvoiceSnapshot.invoice_ref,
            cancelledInvoiceSnapshot.quotation_status || 'approved',
            'cancelled',
            1,
            cancelledInvoiceSnapshot.customer_name,
            cancelledInvoiceSnapshot.customer_tax_id || '',
            cancelledInvoiceSnapshot.customer_address || '',
            cancelledInvoiceSnapshot.contact_name || '',
            cancelledInvoiceSnapshot.contact_phone || '',
            cancelledInvoiceSnapshot.project_name || '',
            cancelledInvoiceSnapshot.payment_method || '',
            cancelledInvoiceSnapshot.sales_channel || '',
            cancelledInvoiceSnapshot.sales_person || '',
            cancelledInvoiceSnapshot.subtotal || 0,
            cancelledInvoiceSnapshot.discount || 0,
            cancelledInvoiceSnapshot.vat || 0,
            cancelledInvoiceSnapshot.vat_percent,
            cancelledInvoiceSnapshot.total || 0,
            cancelledInvoiceSnapshot.withholding_percent || 0,
            cancelledInvoiceSnapshot.withholding_amount || 0,
            cancelledInvoiceSnapshot.wht_mode || 'none',
            cancelledInvoiceSnapshot.notes || '',
            cancelledInvoiceSnapshot.created_by || null,
            cancelledInvoiceSnapshot.approveIVBy || null
          ]
        );
        const cancelledCloneId = cloneRes.insertId;
        for (const item of cancelledInvoiceItems) {
          await connection.query(
            `INSERT INTO quotation_items (
               quotation_id, product_code, description, quantity, unit_price, remark,
               item_discount, item_wht_mode, item_wht_value, item_vat_percent, item_vat_amount
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)` ,
            [
              cancelledCloneId,
              item.product_code || '',
              item.description || '',
              item.quantity || 0,
              item.unit_price || 0,
              item.remark || '',
              item.item_discount || 0,
              item.item_wht_mode || 'none',
              item.item_wht_value || 0,
              item.item_vat_percent || 0,
              item.item_vat_amount || 0
            ]
          );
        }
      }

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
      WHERE q.invoice_ref = ? OR q.quotation_no = ?
      ORDER BY 
        (q.invoice_ref = ?) DESC,        -- ให้ match invoice_ref สำคัญกว่า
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


module.exports = router;
