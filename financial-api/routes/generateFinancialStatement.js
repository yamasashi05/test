/**
 * generateFinancialStatement.js
 * ─────────────────────────────────────────────────────────────
 * Route สำหรับสร้างรายงานงบการเงินจาก Sum Lead ที่ผ่าน approve แล้ว
 *
 * Mount ใน server.js:
 *   const genFin = require('./routes/generateFinancialStatement');
 *   app.use('/api/generate-financial', genFin);
 *
 * Install deps ก่อนใช้:
 *   npm install docxtemplater pizzip
 * ─────────────────────────────────────────────────────────────
 */

const express = require('express');
const router  = express.Router();
const path    = require('path');
const fs      = require('fs');

const pool = require('../db').promise();

// ─── helper: แปลงตัวเลขให้แสดงแบบบัญชีไทย ────────────────────
const fmt = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num)) return '-';
  return num.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const fmtOrZero = (n) => fmt(Number(n) || 0);

// ─── helper: ดึงค่าจาก row_data (JSON string หรือ object) ───────
function parseRowData(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

/* ═══════════════════════════════════════════════════════════════
 * GET /api/generate-financial/summary/:fileId
 * ดึงข้อมูลสรุปงบการเงินจาก Sum Lead (สำหรับ preview ก่อน generate)
 * ═══════════════════════════════════════════════════════════════ */
router.get('/summary/:fileId', async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ error: 'Invalid fileId' });

  try {
    // 1. ตรวจสอบว่า queue ผ่าน approve ครบหรือยัง
    const [[queueCheck]] = await pool.query(
      `SELECT
         SUM(CASE WHEN q.status IN ('pending','edited','rejected') THEN 1 ELSE 0 END) AS not_done,
         SUM(CASE WHEN q.status IN ('correct','approved') THEN 1 ELSE 0 END)          AS done
       FROM lead_group_review_queue q
       JOIN lead_group_batch b ON b.batch_id = q.batch_id
       JOIN excel_sheets s     ON s.id = b.excel_sheet_id
       WHERE s.file_id = ?`,
      [fileId]
    );

    if (Number(queueCheck.not_done) > 0) {
      return res.status(422).json({
        error: 'ยังมี queue ที่ยังไม่ผ่าน review',
        not_done: queueCheck.not_done,
        done: queueCheck.done,
      });
    }

    // 2. ดึง Sum Lead sheet
    const [[sumLeadSheet]] = await pool.query(
      `SELECT id FROM excel_sheets
       WHERE file_id = ? AND LOWER(TRIM(sheet_name)) LIKE '%sum%lead%'
       ORDER BY sheet_index ASC LIMIT 1`,
      [fileId]
    );

    if (!sumLeadSheet) {
      return res.status(404).json({ error: 'ไม่พบ Sum Lead sheet' });
    }

    const [sumRows] = await pool.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id = ? ORDER BY row_index ASC`,
      [sumLeadSheet.id]
    );

    // 3. สร้าง summary แยกตาม group_code
    const groups = {};
    for (const r of sumRows) {
      const d = parseRowData(r.row_data);
      const code     = String(d['Group'] || d['group_code'] || '').trim();
      const name     = String(d['Group Name'] || d['group_name'] || '').trim();
      const yp2      = Number(d['Sum of YP2'] || d['yp2'] || d['YP2'] || 0);
      const py_final = Number(d['Sum of PY(Final)'] || d['py_final'] || d['PY(Final)'] || 0);

      if (!code) continue;
      if (!groups[code]) groups[code] = { code, name, yp2: 0, py_final: 0 };
      groups[code].yp2      += yp2;
      groups[code].py_final += py_final;
    }

    // 4. ดึง document_cover
    const [[cover]] = await pool.query(
      `SELECT dc.*, sc.company_name, sc.address, sc.tel, sc.email
       FROM document_cover dc
       LEFT JOIN sme_company sc ON sc.id = dc.sme_company_id
       WHERE dc.excel_file_id = ? LIMIT 1`,
      [fileId]
    ).catch(() => [[]]);

    res.json({
      fileId,
      cover: cover || null,
      groups: Object.values(groups),
      sum_lead_sheet_id: sumLeadSheet.id,
    });
  } catch (err) {
    console.error('GET /generate-financial/summary error:', err);
    res.status(500).json({ error: err.message });
  }
});

/* ═══════════════════════════════════════════════════════════════
 * POST /api/generate-financial/pdf/:fileId
 * สร้าง JSON data สำหรับส่งให้ FinancialStatementPreview generate PDF
 * (frontend เรียก endpoint นี้แล้วเอาข้อมูลไปใส่ใน generateBalanceSheetPDF)
 * ═══════════════════════════════════════════════════════════════ */
router.post('/pdf/:fileId', async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ error: 'Invalid fileId' });

  try {
    // ── ดึงข้อมูลทั้งหมด ──────────────────────────────────────────
    const [[cover]] = await pool.query(
      `SELECT dc.*, sc.company_name, sc.address, sc.tax_id,
              sc.registration_date, sc.business_type
       FROM document_cover dc
       LEFT JOIN sme_company sc ON sc.id = dc.sme_company_id
       WHERE dc.excel_file_id = ? LIMIT 1`,
      [fileId]
    ).catch(() => [[]]);

    const [[sumLeadSheet]] = await pool.query(
      `SELECT id FROM excel_sheets
       WHERE file_id = ? AND LOWER(TRIM(sheet_name)) LIKE '%sum%lead%'
       ORDER BY sheet_index ASC LIMIT 1`,
      [fileId]
    );
    if (!sumLeadSheet) return res.status(404).json({ error: 'ไม่พบ Sum Lead sheet' });

    const [sumRows] = await pool.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id = ? ORDER BY row_index ASC`,
      [sumLeadSheet.id]
    );

    // ── จัดกลุ่มตาม group_code → sum yp2 / py_final ───────────────
    const grouped = {};
    for (const r of sumRows) {
      const d    = parseRowData(r.row_data);
      const code = String(d['Group'] || '').trim();
      const name = String(d['Group Name'] || '').trim();
      if (!code) continue;
      if (!grouped[code]) grouped[code] = { code, name, curr: 0, prev: 0 };
      grouped[code].curr += Number(d['Sum of YP2']       || d['YP2']      || 0);
      grouped[code].prev += Number(d['Sum of PY(Final)'] || d['PY(Final)']|| 0);
    }

    // ── แปลงเป็น structure ที่ FinancialStatementPreview รับ ────────
    //    (สอดคล้องกับ generateBalanceSheetPDF ที่มีอยู่แล้ว)
    const groupArr = Object.values(grouped);

    const pickGroups = (codes) =>
      groupArr
        .filter(g => codes.some(c => g.code.startsWith(c)))
        .map(g => ({ label: g.name, curr: g.curr, prev: g.prev }));

    const sumCurr = (codes) =>
      pickGroups(codes).reduce((s, g) => s + g.curr, 0);
    const sumPrev = (codes) =>
      pickGroups(codes).reduce((s, g) => s + g.prev, 0);

    // ── สร้าง financial data object ───────────────────────────────
    // group_code ตาม DBD: 1xx=สินทรัพย์, 2xx=หนี้สิน, 3xx=ส่วนทุน, 4xx=รายได้, 5xx=ค่าใช้จ่าย
    const data = {
      meta: {
        company_name  : cover?.company_name  || '',
        tax_id        : cover?.tax_id        || '',
        address       : cover?.address       || '',
        financial_year: cover?.financial_year || '',
        report_date   : cover?.report_date   || '',
        auditor_name  : cover?.auditor_name  || '',
        auditor_license: cover?.auditor_license || '',
        registration_date: cover?.registration_date || '',
        business_type : cover?.business_type || '',
      },

      // งบแสดงฐานะการเงิน
      assets: {
        current: {
          items: pickGroups(['11']),
          total: { curr: sumCurr(['11']), prev: sumPrev(['11']) },
        },
        non_current: {
          items: pickGroups(['12', '13', '14', '15', '16', '17', '18', '19']),
          total: { curr: sumCurr(['12','13','14','15','16','17','18','19']), prev: sumPrev(['12','13','14','15','16','17','18','19']) },
        },
        total: { curr: sumCurr(['1']), prev: sumPrev(['1']) },
      },

      liabilities: {
        current: {
          items: pickGroups(['21']),
          total: { curr: sumCurr(['21']), prev: sumPrev(['21']) },
        },
        non_current: {
          items: pickGroups(['22', '23', '24', '25', '26', '27', '28', '29']),
          total: { curr: sumCurr(['22','23','24','25','26','27','28','29']), prev: sumPrev(['22','23','24','25','26','27','28','29']) },
        },
        total: { curr: sumCurr(['2']), prev: sumPrev(['2']) },
      },

      equity: {
        items: pickGroups(['3']),
        total: { curr: sumCurr(['3']), prev: sumPrev(['3']) },
      },

      // งบกำไรขาดทุน
      income: {
        items: pickGroups(['4']),
        total: { curr: sumCurr(['4']), prev: sumPrev(['4']) },
      },

      expenses: {
        items: pickGroups(['5']),
        total: { curr: sumCurr(['5']), prev: sumPrev(['5']) },
      },

      profit_loss: {
        net_profit_loss: {
          curr: sumCurr(['4']) - sumCurr(['5']),
          prev: sumPrev(['4']) - sumPrev(['5']),
        },
      },

      // raw groups สำหรับ debug / custom render
      all_groups: groupArr,
    };

    res.json({ success: true, data });
  } catch (err) {
    console.error('POST /generate-financial/pdf error:', err);
    res.status(500).json({ error: err.message });
  }
});

/* ═══════════════════════════════════════════════════════════════
 * POST /api/generate-financial/word/:fileId
 * สร้าง Word (.docx) จาก template โดยใช้ docxtemplater
 *
 * ต้องวาง template ไว้ที่:
 *   /templates/balance_sheet.docx
 *   /templates/income_statement.docx
 *   /templates/cover.docx
 *
 * ตัวแปรใน template ใช้ {variable_name} syntax
 * ═══════════════════════════════════════════════════════════════ */
router.post('/word/:fileId', async (req, res) => {
  const fileId       = Number(req.params.fileId);
  const templateName = req.body?.template || 'balance_sheet'; // cover | balance_sheet | income_statement | notes
  if (!fileId) return res.status(400).json({ error: 'Invalid fileId' });

  // ── ตรวจสอบ deps ──────────────────────────────────────────────
  let PizZip, Docxtemplater;
  try {
    PizZip        = require('pizzip');
    Docxtemplater = require('docxtemplater');
  } catch {
    return res.status(500).json({
      error: 'ยังไม่ได้ติดตั้ง docxtemplater หรือ pizzip',
      hint: 'รัน: npm install docxtemplater pizzip',
    });
  }

  try {
    // ── โหลด template ─────────────────────────────────────────────
    const templatePath = path.join(__dirname, '../templates', `${templateName}.docx`);
    if (!fs.existsSync(templatePath)) {
      return res.status(404).json({
        error: `ไม่พบ template: ${templateName}.docx`,
        hint: `วางไฟล์ template ที่ ${templatePath}`,
      });
    }

    // ── ดึงข้อมูล (เรียก logic เดียวกับ /pdf) ─────────────────────
    const pdfRes = await new Promise((resolve, reject) => {
      // Reuse the pdf data building logic inline
      pool.query(
        `SELECT dc.*, sc.company_name, sc.address, sc.tax_id,
                sc.registration_date, sc.business_type
         FROM document_cover dc
         LEFT JOIN sme_company sc ON sc.id = dc.sme_company_id
         WHERE dc.excel_file_id = ? LIMIT 1`,
        [fileId]
      ).then(([[cover]]) => resolve(cover || {})).catch(reject);
    });

    const [[sumLeadSheet]] = await pool.query(
      `SELECT id FROM excel_sheets
       WHERE file_id = ? AND LOWER(TRIM(sheet_name)) LIKE '%sum%lead%'
       ORDER BY sheet_index ASC LIMIT 1`,
      [fileId]
    );
    if (!sumLeadSheet) return res.status(404).json({ error: 'ไม่พบ Sum Lead sheet' });

    const [sumRows] = await pool.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id = ? ORDER BY row_index ASC`,
      [sumLeadSheet.id]
    );

    // ── Build grouped data ─────────────────────────────────────────
    const grouped = {};
    for (const r of sumRows) {
      const d    = parseRowData(r.row_data);
      const code = String(d['Group'] || '').trim();
      const name = String(d['Group Name'] || '').trim();
      if (!code) continue;
      if (!grouped[code]) grouped[code] = { code, name, curr: 0, prev: 0 };
      grouped[code].curr += Number(d['Sum of YP2']       || d['YP2']      || 0);
      grouped[code].prev += Number(d['Sum of PY(Final)'] || d['PY(Final)']|| 0);
    }

    const groupArr = Object.values(grouped);
    const sumCodes = (codes) => groupArr
      .filter(g => codes.some(c => g.code.startsWith(c)))
      .reduce((s, g) => ({ curr: s.curr + g.curr, prev: s.prev + g.prev }), { curr: 0, prev: 0 });

    const cover      = pdfRes;
    const totalAssets = sumCodes(['1']);
    const totalLiab   = sumCodes(['2']);
    const totalEquity = sumCodes(['3']);
    const totalIncome = sumCodes(['4']);
    const totalExpenses = sumCodes(['5']);
    const netProfit = {
      curr: totalIncome.curr - totalExpenses.curr,
      prev: totalIncome.prev - totalExpenses.prev,
    };

    // ── สร้าง template variables ────────────────────────────────────
    const tplData = {
      // header
      company_name    : cover.company_name    || '',
      tax_id          : cover.tax_id          || '',
      address         : cover.address         || '',
      financial_year  : cover.financial_year  || '',
      report_date     : cover.report_date     || '',
      auditor_name    : cover.auditor_name    || '',
      auditor_license : cover.auditor_license || '',

      // งบแสดงฐานะการเงิน
      total_assets_curr    : fmt(totalAssets.curr),
      total_assets_prev    : fmt(totalAssets.prev),
      total_liab_curr      : fmt(totalLiab.curr),
      total_liab_prev      : fmt(totalLiab.prev),
      total_equity_curr    : fmt(totalEquity.curr),
      total_equity_prev    : fmt(totalEquity.prev),
      total_liab_eq_curr   : fmt(totalLiab.curr + totalEquity.curr),
      total_liab_eq_prev   : fmt(totalLiab.prev + totalEquity.prev),

      // งบกำไรขาดทุน
      total_income_curr    : fmt(totalIncome.curr),
      total_income_prev    : fmt(totalIncome.prev),
      total_expenses_curr  : fmt(totalExpenses.curr),
      total_expenses_prev  : fmt(totalExpenses.prev),
      net_profit_curr      : fmt(netProfit.curr),
      net_profit_prev      : fmt(netProfit.prev),

      // รายการย่อยสำหรับ loop ใน template
      // ใช้ {#asset_items}{label} {curr_fmt} {prev_fmt}{/asset_items}
      asset_items: groupArr
        .filter(g => g.code.startsWith('1'))
        .map(g => ({ label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev) })),

      liability_items: groupArr
        .filter(g => g.code.startsWith('2'))
        .map(g => ({ label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev) })),

      equity_items: groupArr
        .filter(g => g.code.startsWith('3'))
        .map(g => ({ label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev) })),

      income_items: groupArr
        .filter(g => g.code.startsWith('4'))
        .map(g => ({ label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev) })),

      expense_items: groupArr
        .filter(g => g.code.startsWith('5'))
        .map(g => ({ label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev) })),
    };

    // ── Merge template ─────────────────────────────────────────────
    const content = fs.readFileSync(templatePath, 'binary');
    const zip = new PizZip(content);
    const doc = new Docxtemplater(zip, {
      paragraphLoop : true,
      linebreaks    : true,
      errorLogging  : false,
    });

    doc.render(tplData);

    const buf = doc.getZip().generate({ type: 'nodebuffer', compression: 'DEFLATE' });

    const safeCompany = (cover.company_name || 'financial').replace(/[^a-zA-Z0-9ก-ฮ\s]/g, '').trim().replace(/\s+/g, '_');
    const filename    = `${safeCompany}_${templateName}_${cover.financial_year || 'draft'}.docx`;

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.send(buf);
  } catch (err) {
    console.error('POST /generate-financial/word error:', err);
    // docxtemplater จะ throw RenderingError ถ้า placeholder ไม่ตรง
    if (err.properties?.errors) {
      return res.status(422).json({
        error  : 'Template render failed',
        details: err.properties.errors.map(e => e.message),
      });
    }
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
