/**
 * routes/reporting/generateFinancialStatement.js  (v2 — refactored)
 * ─────────────────────────────────────────────────────────────
 * ใช้ resolveSection() จาก shared/types ซึ่งอ้างอิง group_code จริงจาก
 * account_groups (A1.x / A2.x / L1.x / L2.x / O1.x / R1-R2 / E1-E5)
 *
 * Mount: app.use("/api/financial", require("./routes/reporting/generateFinancialStatement"));
 *
 * Endpoints:
 *   GET  /api/financial/summary/:fileId   → FS summary (ใช้ preview)
 *   POST /api/financial/pdf/:fileId       → FS JSON payload สำหรับ PDF
 *   POST /api/financial/word/:fileId      → DOCX (ไม่เปลี่ยน)
 * ─────────────────────────────────────────────────────────────
 */

const express = require("express");
const router  = express.Router();
const path    = require("path");
const fs      = require("fs");
const pool    = require("../../db").promise();
const {
  findWorkspaceByLegacyExcelFileId,
  bootstrapWorkspaceFromLegacyExcelFile,
  getWorkspaceReadiness,
  autoAttachUniqueLegacyPriorSource,
  ensureLegacyPriorNormalizationEnqueued,
} = require("../../services/reporting/reportingWorkspaceService");
const {
  generateWorkspaceStatements,
} = require("../../services/reporting/statementGenerationService");

const {
  resolveSection,
  parseRowData,
  apiOk,
  apiErr,
  n,
  fmt,
} = require("../../shared/types");

// ─── helper: ดึง Sum Lead rows ──────────────────────────────
function resolveGroupCodeFromAccountCode(accountCode = '') {
  const c = String(accountCode || '').trim();
  if (!c) return null;

  // แบบจำลองคร่าว ๆ ของโครงสร้าง chart of accounts ธนาคารไทย
  if (c.startsWith('11') || c.startsWith('12') || c.startsWith('13')) return 'A1'; // สินทรัพย์หมุนเวียน
  if (c.startsWith('14') || c.startsWith('15') || c.startsWith('16') || c.startsWith('17')) return 'A2'; // สินทรัพย์ไม่หมุนเวียน
  if (c.startsWith('21') || c.startsWith('22') || c.startsWith('23')) return 'L1'; // หนี้สินหมุนเวียน
  if (c.startsWith('24') || c.startsWith('25') || c.startsWith('26') || c.startsWith('27')) return 'L2'; // หนี้สินไม่หมุนเวียน
  if (c.startsWith('31') || c.startsWith('32') || c.startsWith('33')) return 'O1'; // ส่วนของผู้ถือหุ้น
  if (c.startsWith('41') || c.startsWith('42') || c.startsWith('43') || c.startsWith('44')) return 'R1'; // รายได้
  if (/^[5-7]/.test(c)) return 'E1'; // ค่าใช้จ่าย
  return null;
}

function convertAccountRowsToSumLead(rows = []) {
  const map = new Map();

  for (const r of rows) {
    const d = JSON.parse(typeof r.row_data === 'string' ? r.row_data : JSON.stringify(r.row_data));
    const accountCode = String(d['Account code'] || d['AccountCode'] || d['account_code'] || '').trim();
    const accountName = String(d['Account name'] || d['AccountName'] || d['account_name'] || '').trim();
    const group = String(d['Group'] || d['group'] || resolveGroupCodeFromAccountCode(accountCode) || '').trim();
    if (!group) continue;

    const groupName = String(d['Group Name'] || d['group_name'] || accountName || group).trim();
    const curr = n(d['Current balance'] || d['Current Balance'] || d['balance'] || d['amount'] || 0);
    const prev = n(d['PY(Final)'] || d['PY'] || d['previous_balance'] || d['YP1'] || d['Previous balance'] || 0);

    const key = group;
    if (!map.has(key)) {
      map.set(key, { Group: group, 'Group Name': groupName, 'Sum of YP2': 0, 'Sum of PY(Final)': 0 });
    }
    const aggregated = map.get(key);
    aggregated['Sum of YP2'] += curr;
    aggregated['Sum of PY(Final)'] += prev;
  }

  return Array.from(map.values()).map((item) => ({ row_data: item }));
}

async function fetchSumLeadRows(fileId) {
  // หาชีท Sum Lead (หรือชีทที่เป็น Trial Balance / Input)
  const [[sumLeadSheet]] = await pool.query(
    `SELECT id, sheet_name FROM excel_sheets
     WHERE file_id = ?
       AND (
         LOWER(TRIM(sheet_name)) LIKE '%sum%lead%'
         OR LOWER(REPLACE(TRIM(sheet_name), ' ', '')) = 'sumlead'
         OR LOWER(TRIM(sheet_name)) LIKE '%tb%2567%'
         OR LOWER(TRIM(sheet_name)) LIKE '%trial%balance%'
         OR LOWER(TRIM(sheet_name)) = 'input'
       )
     ORDER BY sheet_index ASC LIMIT 1`,
    [fileId]
  );

  if (sumLeadSheet) {
    const [rows] = await pool.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id = ? ORDER BY row_index ASC`,
      [sumLeadSheet.id]
    );

    // ถ้าเป็น Sum Lead แบบมีคอลัมน์ Group แล้ว return ตรง ๆ
    if (rows.length > 0) {
      const first = rows[0].row_data;
      const obj = typeof first === 'string' ? JSON.parse(first) : first;
      if (obj && (obj['Group'] || obj['Group Name'] || obj['Sum of YP2'])) {
        return { sheetId: sumLeadSheet.id, rows };
      }

      // ถ้าเป็น Account-level ให้ convert
      const converted = convertAccountRowsToSumLead(rows);
      if (converted.length > 0) {
        return { sheetId: sumLeadSheet.id, rows: converted };
      }
    }
  }

  // fallback: หา sheet ไหนมี Account code แล้วแปลง
  const [candidateSheets] = await pool.query(
    `SELECT s.id FROM excel_sheets s
     JOIN excel_rows r ON r.sheet_id = s.id
     WHERE s.file_id = ?
       AND (r.row_data LIKE '%"Account code"%' OR r.row_data LIKE '%"account_code"%')
     GROUP BY s.id
     ORDER BY s.sheet_index ASC
     LIMIT 1`,
    [fileId]
  );

  if (!candidateSheets.length) return null;

  const candidateId = candidateSheets[0].id;
  const [rows] = await pool.query(
    `SELECT row_data FROM excel_rows WHERE sheet_id = ? ORDER BY row_index ASC`,
    [candidateId]
  );

  const converted = convertAccountRowsToSumLead(rows);
  if (converted.length === 0) return null;

  return { sheetId: candidateId, rows: converted };
}

// ─── helper: โหลด account_groups master ─────────────────────
async function fetchAccountGroupsMaster() {
  const [groups] = await pool.query(
    `SELECT group_code, group_name, category FROM account_groups`
  );
  const map = {};
  for (const g of groups) map[g.group_code] = g;
  return map;
}

// ─── helper: แปลง Sum Lead rows → structured FS sections ────
/**
 * buildFSSections(sumLeadRows, accountGroupsMaster)
 * @returns {Object} FinancialStatementSummary sections
 */
function buildFSSections(sumLeadRows, masterMap) {
  // FS structure
  const sections = {
    "assets.current":         [],
    "assets.non_current":     [],
    "liabilities.current":    [],
    "liabilities.non_current":[],
    "equity":                 [],
    "income":                 [],
    "expenses":               [],
    "unknown":                [],
  };

  for (const r of sumLeadRows) {
    const d = parseRowData(r.row_data || r);
    const code = String(d["Group"] || "").trim();
    const name = String(d["Group Name"] || "").trim();
    if (!code) continue;

    const master   = masterMap[code] || {};
    const category = master.category || null;
    const section  = resolveSection(code, category);

    const curr = n(d["Sum of YP2"]       || d["YP2"]       || d["Current balance"] || d["current_balance"] || 0);
    const prev = n(d["Sum of PY(Final)"] || d["PY(Final)"] || d["PY"] || d["previous_balance"] || d["YP1"] || 0);

    sections[section].push({
      code,
      label: name || master.group_name || code,
      curr,
      prev,
      note_ref: null, // TODO: link ไป company_financial_notes.note_number
    });
  }

  // คำนวณ total ทุก section
  const sumSection = (items) => ({
    items,
    total: {
      curr: items.reduce((s, i) => s + i.curr, 0),
      prev: items.reduce((s, i) => s + i.prev, 0),
    },
  });

  const assetsCurrTotal  = sumSection(sections["assets.current"]);
  const assetsNonTotal   = sumSection(sections["assets.non_current"]);
  const liabCurrTotal    = sumSection(sections["liabilities.current"]);
  const liabNonTotal     = sumSection(sections["liabilities.non_current"]);
  const equityTotal      = sumSection(sections["equity"]);
  const incomeTotal      = sumSection(sections["income"]);
  const expensesTotal    = sumSection(sections["expenses"]);

  const totalAssets    = assetsCurrTotal.total.curr  + assetsNonTotal.total.curr;
  const totalAssetsPY  = assetsCurrTotal.total.prev  + assetsNonTotal.total.prev;
  const totalLiab      = liabCurrTotal.total.curr    + liabNonTotal.total.curr;
  const totalLiabPY    = liabCurrTotal.total.prev    + liabNonTotal.total.prev;
  const totalEquity    = equityTotal.total.curr;
  const totalEquityPY  = equityTotal.total.prev;

  const netProfitCurr  = incomeTotal.total.curr   - expensesTotal.total.curr;
  const netProfitPrev  = incomeTotal.total.prev   - expensesTotal.total.prev;

  // ตรวจ balance sheet
  const balanced     = Math.abs(totalAssets - (totalLiab + totalEquity)) < 1;
  const balancedPY   = Math.abs(totalAssetsPY - (totalLiabPY + totalEquityPY)) < 1;
  const issues = [];
  if (!balanced)  issues.push(`งบฐานะการเงินปีปัจจุบันไม่สมดุล: สินทรัพย์ ${fmt(totalAssets)} ≠ หนี้สิน+ทุน ${fmt(totalLiab + totalEquity)}`);
  if (!balancedPY) issues.push(`งบฐานะการเงินปีก่อนไม่สมดุล: สินทรัพย์ ${fmt(totalAssetsPY)} ≠ หนี้สิน+ทุน ${fmt(totalLiabPY + totalEquityPY)}`);
  if (sections["unknown"].length > 0) {
    const codes = sections["unknown"].map(i => i.code).join(", ");
    issues.push(`กลุ่มที่ไม่รู้จัก (ไม่อยู่ใน account_groups): ${codes}`);
  }

  return {
    assets: {
      current:     assetsCurrTotal,
      non_current: assetsNonTotal,
      total: {
        curr: totalAssets,
        prev: totalAssetsPY,
      },
      grand_total: { title: "รวมสินทรัพย์", curr: totalAssets, prev: totalAssetsPY },
    },
    liabilities: {
      current:     liabCurrTotal,
      non_current: liabNonTotal,
      total: {
        curr: totalLiab,
        prev: totalLiabPY,
      },
      grand_total: { title: "รวมหนี้สิน", curr: totalLiab, prev: totalLiabPY },
    },
    equity: equityTotal,
    income: incomeTotal,
    expenses: expensesTotal,
    profit_loss: {
      net_profit_loss: { curr: netProfitCurr, prev: netProfitPrev },
    },
    total_liabilities_equity: {
      title: "รวมหนี้สินและส่วนของผู้ถือหุ้น",
      curr: totalLiab + totalEquity,
      prev: totalLiabPY + totalEquityPY,
    },
    checks: {
      balance_sheet_balanced: balanced && balancedPY,
      issues,
    },
    unknown_groups: sections["unknown"],
  };
}

// ─── helper: ดึง financial notes จาก source เดียวของระบบ ───────
// source of truth: financial_notes (table ที่ excelNote.js ใช้จริง)
async function fetchFinancialNotesForFile(fileId, { customer, cover }) {
  const customerId = customer?.id || null;
  const financialYearRaw = cover?.financial_year ?? null;

  const yearsToTry = [];
  const rawNum = financialYearRaw === null || financialYearRaw === undefined ? null : Number(financialYearRaw);
  if (rawNum !== null && Number.isFinite(rawNum)) {
    yearsToTry.push(rawNum);
    // รองรับกรณี DB เก็บปีเป็น AD (<=2100) หรือ BE (>2100)
    if (rawNum <= 2100) yearsToTry.push(rawNum + 543);
    else if (rawNum >= 2400) yearsToTry.push(rawNum - 543);
  }

  const where = ["fn.file_id = ?"];
  const params = [fileId];
  if (customerId) {
    where.push("fn.company_id = ?");
    params.push(customerId);
  }
  if (yearsToTry.length > 0) {
    const placeholders = yearsToTry.map(() => "?").join(", ");
    where.push(
      `(fn.financial_year IN (${placeholders}) OR fn.financial_year IS NULL OR fn.financial_year = '')`
    );
    params.push(...yearsToTry);
  }

  // ✅ FIX B5: table ที่ excelNote.js เขียนลงคือ financial_notes (ไม่ใช่ company_financial_notes)
  const [rows] = await pool.query(
    `SELECT * FROM financial_notes fn
     WHERE ${where.join(" AND ")}
     ORDER BY fn.note_number ASC, fn.id ASC`,
    params
  ).catch(() => [[]]);

  return (rows || []).map((note) => ({
    ...note,
    table_headers: parseJSON(note.table_headers, []),
    table_rows: parseJSON(note.table_rows, []),
  }));
}

// ─── helper: ดึง company + cover ────────────────────────────
async function fetchCompanyAndCover(fileId) {
  // ✅ FIX: รองรับทั้ง customers table (id) และ sme_company table
  // excel_files.customer_id ใช้ชี้ไป customers เท่านั้น
  // ส่วนข้อมูลบริษัทสำนักงาน/ผู้สอบ ใช้ document_cover.sme_company_id
  const [[customer]] = await pool.query(
    `SELECT c.id,
            ef.customer_id AS file_customer_id,
            ef.financial_year AS file_financial_year,
            ef.original_name AS file_original_name,
            COALESCE(c.prefix, '') AS prefix,
            COALESCE(c.name, c.company_name, '') AS name,
            COALESCE(c.surname, '') AS surname,
            COALESCE(c.short_name, c.company_name, '') AS short_name,
            COALESCE(c.tax_id, '') AS tax_id,
            COALESCE(c.address, '') AS address,
            COALESCE(c.director1_name, '') AS director1_name,
            COALESCE(c.director2_name, '') AS director2_name,
            COALESCE(c.entity_type, '') AS entity_type,
            COALESCE(c.business_type, '') AS business_type,
            COALESCE(c.subdistrict, '') AS subdistrict,
            COALESCE(c.district, '') AS district,
            COALESCE(c.province, '') AS province,
            COALESCE(c.zipcode, '') AS zipcode
     FROM excel_files ef
     LEFT JOIN customers c ON c.id = ef.customer_id
     WHERE ef.id = ? LIMIT 1`,
    [fileId]
  ).catch(() => [[]]);

  // ✅ FIX B5b: ใช้ alias ที่ไม่ชนกับ dc.auditor_company_name และ dc.auditor_address
  // sme_company ที่ JOIN คือบริษัทลูกค้า (customer) ไม่ใช่ผู้สอบบัญชี
  const [[cover]] = await pool.query(
    `SELECT dc.*,
            sc.company_name AS sme_customer_company_name,
            sc.address      AS sme_customer_address,
            sc.tel          AS sme_customer_tel,
            sc.email        AS sme_customer_email
     FROM document_cover dc
     LEFT JOIN sme_company sc ON sc.id = dc.sme_company_id
     WHERE dc.excel_file_id = ? LIMIT 1`,
    [fileId]
  ).catch(() => [[]]);

  return { customer: customer || {}, cover: cover || {} };
}

async function fetchExcelFileMeta(fileId) {
  const [[row]] = await pool.query(
    `SELECT id, customer_id, financial_year, original_name
     FROM excel_files
     WHERE id = ?
     LIMIT 1`,
    [fileId]
  ).catch(() => [[]]);

  return row || {};
}

// ─── helper: สร้างชื่อบริษัทเต็มจาก prefix + name + surname ─────────────
function buildCompanyName(c) {
  if (!c) return "";
  // ลอง short_name ก่อนถ้าชื่อ+นามสกุลว่าง
  const parts = [c.prefix, c.name, c.surname].map(s => (s || "").trim()).filter(Boolean);
  if (parts.length > 0) return parts.join(" ");
  return c.short_name || "";
}

function normalizeFinancialYear(raw) {
  if (raw === null || raw === undefined || raw === "") return null;
  const year = Number(raw);
  if (!Number.isFinite(year)) return null;
  return year;
}

function parseFinancialYearFromFilename(filename) {
  const name = String(filename || "").trim();
  if (!name) return null;

  const explicitMatches = [...name.matchAll(/(?:^|[^0-9])(25\d{2}|20\d{2})(?=[^0-9]|$)/g)];
  if (explicitMatches.length) {
    const year = Number(explicitMatches[explicitMatches.length - 1]?.[1] || 0);
    return Number.isFinite(year) ? year : null;
  }

  const compactMatches = [
    ...name.matchAll(/(?:tb|trial\s*balance|input|fy|f\/y|ปีบัญชี|ปี|งบการเงิน|งบ)(?:\s*|_|-)?(\d{2})(?=[^0-9]|$)/giu),
  ];
  if (compactMatches.length) {
    const shortYear = Number(compactMatches[compactMatches.length - 1]?.[1] || 0);
    if (Number.isFinite(shortYear)) {
      if (shortYear >= 50 && shortYear <= 99) return 2500 + shortYear;
      if (shortYear >= 0 && shortYear <= 49) return 2000 + shortYear;
    }
  }

  return null;
}

function deriveSnapshotCompanyId(customer, cover) {
  return Number(cover?.sme_company_id || 0) || null;
}

function deriveSnapshotFinancialYear(customer, cover) {
  return (
    normalizeFinancialYear(cover?.financial_year) ??
    normalizeFinancialYear(customer?.file_financial_year) ??
    parseFinancialYearFromFilename(customer?.file_original_name)
  );
}

function tokenizeForSnapshotMatch(filename) {
  return String(filename || "")
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, " ")
    .replace(/[_\-]+/g, " ")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => {
      if (!token) return false;
      if (/^\d+$/.test(token)) return false;
      if (token.length <= 1) return false;
      return ![
        "input",
        "tb",
        "all",
        "accounts",
        "xls",
        "xlsx",
        "xlsm",
        "งบ",
        "การเงิน",
        "บริษัท",
      ].includes(token);
    });
}

function computeTokenOverlapScore(sourceName, targetTokens) {
  if (!targetTokens.length) return 0;
  const source = String(sourceName || "").toLowerCase();
  return targetTokens.reduce((score, token) => (
    source.includes(token) ? score + Math.max(token.length, 2) : score
  ), 0);
}

async function inferSnapshotContextFromPipeline(currentFileName, currentFinancialYear) {
  const targetYear = normalizeFinancialYear(currentFinancialYear) != null
    ? normalizeFinancialYear(currentFinancialYear) - 1
    : null;
  const tokens = tokenizeForSnapshotMatch(currentFileName);

  if (!tokens.length) return { companyId: null, priorYear: targetYear };

  const params = [];
  let yearWhere = "";
  if (targetYear != null) {
    yearWhere = "WHERE financial_year = ?";
    params.push(targetYear);
  }

  const [candidates] = await pool.query(
    `SELECT company_id, financial_year, original_name, uploaded_at
     FROM fs_source_files
     ${yearWhere}
     ORDER BY uploaded_at DESC
     LIMIT 100`,
    params
  ).catch(() => [[]]);

  let best = null;
  for (const row of candidates || []) {
    const score = computeTokenOverlapScore(row.original_name, tokens);
    if (!score) continue;
    if (!best || score > best.score) {
      best = { score, row };
    }
  }

  return {
    companyId: best?.row?.company_id || null,
    priorYear: normalizeFinancialYear(best?.row?.financial_year) ?? targetYear,
  };
}

async function mapCustomerIdToSnapshotCompanyId(customerId) {
  const id = Number(customerId || 0);
  if (!id) return null;

  const [[row]] = await pool.query(
    `SELECT mapped.id AS sme_company_id
     FROM customers c
     LEFT JOIN sme_company mapped
       ON mapped.id = (
         SELECT sc.id
         FROM sme_company sc
         WHERE (
           c.tax_id IS NOT NULL
           AND c.tax_id <> ''
           AND sc.tax_id COLLATE utf8mb4_unicode_ci = c.tax_id COLLATE utf8mb4_unicode_ci
         ) OR (
           (c.tax_id IS NULL OR c.tax_id = '')
           AND REPLACE(TRIM(sc.company_name), ' ', '') COLLATE utf8mb4_unicode_ci =
               REPLACE(TRIM(c.name), ' ', '') COLLATE utf8mb4_unicode_ci
         )
         ORDER BY
           CASE
             WHEN c.tax_id IS NOT NULL
              AND c.tax_id <> ''
              AND sc.tax_id COLLATE utf8mb4_unicode_ci = c.tax_id COLLATE utf8mb4_unicode_ci
             THEN 0
             ELSE 1
           END,
           sc.id ASC
         LIMIT 1
       )
     WHERE c.id = ?
     LIMIT 1`,
    [id]
  ).catch(() => [[]]);

  return Number(row?.sme_company_id || 0) || null;
}

function normalizePriorSnapshotSummary(summary, financialYear) {
  if (!summary || typeof summary !== "object") return null;
  return {
    ...summary,
    financial_year:
      normalizeFinancialYear(summary.financial_year) ??
      normalizeFinancialYear(financialYear),
  };
}

function classifyFsSnapshotLine(line = {}) {
  const statementType = String(line.statement_type || "").trim().toUpperCase();
  const sectionCode = String(line.section_code || "").trim().toLowerCase();
  const name = String(line.line_name_th || line.line_name_en || line.line_code || "").trim();
  const text = name.toLowerCase();
  const isCurrent =
    text.includes("หมุนเวียน") ||
    text.includes("current");

  if (statementType === "BS_ASSET") {
    return isCurrent || sectionCode === "current_asset"
      ? "assets.current"
      : "assets.non_current";
  }

  if (statementType === "BS_LIAB_EQUITY") {
    if (
      sectionCode === "equity" ||
      text.includes("ส่วนของผู้ถือหุ้น") ||
      text.includes("ทุน") ||
      text.includes("equity")
    ) {
      return "equity";
    }

    return isCurrent ? "liabilities.current" : "liabilities.non_current";
  }

  if (statementType === "PL") {
    if (sectionCode === "income" || text.includes("รายได้") || text.includes("revenue")) {
      return "income";
    }
    return "expenses";
  }

  return "unknown";
}

function buildPriorYearSummaryFromFsSnapshotLines(lines = [], financialYear) {
  const sections = {
    "assets.current": [],
    "assets.non_current": [],
    "liabilities.current": [],
    "liabilities.non_current": [],
    equity: [],
    income: [],
    expenses: [],
    unknown: [],
  };

  for (const line of lines) {
    const section = classifyFsSnapshotLine(line);
    const curr = n(line.amount || 0);
    sections[section].push({
      code: String(line.line_code || "").trim() || String(line.section_code || "").trim() || `line_${line.id || sections[section].length + 1}`,
      label: String(line.line_name_th || line.line_name_en || line.line_code || "").trim() || "ไม่ระบุรายการ",
      curr,
      prev: 0,
      note_ref: line.note_no || null,
    });
  }

  const sumSection = (items) => ({
    items,
    total: {
      curr: items.reduce((sum, item) => sum + Number(item.curr || 0), 0),
      prev: 0,
    },
  });

  const assetsCurrTotal = sumSection(sections["assets.current"]);
  const assetsNonTotal = sumSection(sections["assets.non_current"]);
  const liabCurrTotal = sumSection(sections["liabilities.current"]);
  const liabNonTotal = sumSection(sections["liabilities.non_current"]);
  const equityTotal = sumSection(sections.equity);
  const incomeTotal = sumSection(sections.income);
  const expensesTotal = sumSection(sections.expenses);

  const totalAssets = assetsCurrTotal.total.curr + assetsNonTotal.total.curr;
  const totalLiab = liabCurrTotal.total.curr + liabNonTotal.total.curr;
  const totalEquity = equityTotal.total.curr;
  const netProfit = incomeTotal.total.curr - expensesTotal.total.curr;
  const balanced = Math.abs(totalAssets - (totalLiab + totalEquity)) < 1;
  const issues = [];

  if (!balanced) {
    issues.push(
      `งบฐานะการเงินงวดเปรียบเทียบไม่สมดุล: สินทรัพย์ ${fmt(totalAssets)} ไม่เท่ากับ หนี้สิน+ทุน ${fmt(totalLiab + totalEquity)}`
    );
  }
  if (sections.unknown.length > 0) {
    issues.push(`มีรายการที่จัดหมวดไม่ได้ ${sections.unknown.length} รายการ`);
  }

  return {
    financial_year: normalizeFinancialYear(financialYear),
    assets: {
      current: assetsCurrTotal,
      non_current: assetsNonTotal,
      total: { curr: totalAssets, prev: 0 },
      grand_total: { title: "รวมสินทรัพย์", curr: totalAssets, prev: 0 },
    },
    liabilities: {
      current: liabCurrTotal,
      non_current: liabNonTotal,
      total: { curr: totalLiab, prev: 0 },
      grand_total: { title: "รวมหนี้สิน", curr: totalLiab, prev: 0 },
    },
    equity: equityTotal,
    income: incomeTotal,
    expenses: expensesTotal,
    profit_loss: {
      net_profit_loss: { curr: netProfit, prev: 0 },
    },
    total_liabilities_equity: {
      title: "รวมหนี้สินและส่วนของผู้ถือหุ้น",
      curr: totalLiab + totalEquity,
      prev: 0,
    },
    checks: {
      balance_sheet_balanced: balanced,
      issues,
    },
    unknown_groups: sections.unknown,
  };
}

function buildPriorYearSummaryFromTbSnapshotLines(lines = [], financialYear) {
  const rows = (lines || []).map((line) => ({
    row_data: {
      "Account code": line.account_code,
      "Account name": line.account_name,
      "Current balance": line.ending_balance,
      amount: line.ending_balance,
    },
  }));
  const sumLeadRows = convertAccountRowsToSumLead(rows);
  const masterMap = {};
  return {
    financial_year: normalizeFinancialYear(financialYear),
    ...buildFSSections(sumLeadRows, masterMap),
  };
}

function buildPriorYearSummaryFromStatementSnapshotLines(lines = [], financialYear) {
  const normalizedLines = (lines || []).map((line) => ({
    id: line.id,
    statement_type: line.statement_type,
    section_code: line.section_code,
    line_code: line.line_code,
    line_name_th: line.line_label || line.line_name_th || null,
    line_name_en: line.line_name_en || null,
    note_no: line.note_ref || line.note_no || null,
    amount: line.amount,
  }));

  return buildPriorYearSummaryFromFsSnapshotLines(normalizedLines, financialYear);
}

async function fetchPriorYearSnapshot(companyId, financialYear, options = {}) {
  if (!companyId || !financialYear) return null;

  const sourceDocumentId = Number(options.sourceDocumentId || 0) || null;
  const approvedStatementSnapshotId = Number(options.approvedStatementSnapshotId || 0) || null;
  const legacySourceFileId = Number(options.legacySourceFileId || 0) || null;

  const rankSnapshot = (status, isActive, sourceType) => {
    const normalized = String(status || "").trim().toLowerCase();
    const active = Number(isActive || 0) === 1;

    let statusRank = 9;
    if (normalized === "approved" && active) statusRank = 0;
    else if (normalized === "approved") statusRank = 1;
    else if (normalized === "review_required") statusRank = 2;
    else if (normalized === "draft") statusRank = 3;

    const sourceRank =
      sourceType === "statement_snapshots_v2" ? 0 :
      sourceType === "financial_statement_snapshots" ? 1 :
      sourceType === "fs_snapshots" ? 2 :
      sourceType === "tb_snapshots" ? 3 :
      9;

    return { statusRank, sourceRank };
  };

  const candidates = [];

  try {
    const where = [
      `company_id = ?`,
      `financial_year = ?`,
      `status IN ('approved', 'review_required', 'draft')`,
    ];
    const params = [companyId, financialYear];

    if (approvedStatementSnapshotId) {
      where.push(`id = ?`);
      params.push(approvedStatementSnapshotId);
    }
    if (sourceDocumentId) {
      where.push(`source_document_id = ?`);
      params.push(sourceDocumentId);
    }

    const [[snapshot]] = await pool.query(
      `SELECT id, workspace_id, source_document_id, company_id, financial_year, snapshot_kind, basis, status, approved_at, created_at
       FROM statement_snapshots
       WHERE ${where.join(" AND ")}
       ORDER BY
         CASE
           WHEN status = 'approved' THEN 0
           WHEN status = 'review_required' THEN 1
           WHEN status = 'draft' THEN 2
           ELSE 9
         END ASC,
         approved_at DESC,
         id DESC
       LIMIT 1`,
      params
    );

    if (snapshot) {
      const [lines] = await pool.query(
        `SELECT id, statement_type, section_code, line_code, line_label, amount, comparative_amount, note_ref
         FROM statement_snapshot_lines
         WHERE snapshot_id = ?
         ORDER BY statement_type ASC, section_code ASC, line_code ASC, id ASC`,
        [snapshot.id]
      );

      candidates.push({
        source_type: "statement_snapshots_v2",
        id: snapshot.id,
        workspace_id: snapshot.workspace_id,
        source_document_id: snapshot.source_document_id,
        company_id: snapshot.company_id,
        financial_year: snapshot.financial_year,
        source_file_id: null,
        status: snapshot.status,
        is_active: 1,
        approved_at: snapshot.approved_at,
        created_at: snapshot.created_at,
        updated_at: null,
        summary: buildPriorYearSummaryFromStatementSnapshotLines(lines || [], snapshot.financial_year),
        cover: null,
        notes: [],
      });
    }
  } catch (err) {
    if (err?.code !== "ER_NO_SUCH_TABLE") throw err;
  }

  try {
    const where = [
      `company_id = ?`,
      `financial_year = ?`,
      `status = 'approved'`,
    ];
    const params = [companyId, financialYear];
    if (legacySourceFileId) {
      where.push(`source_file_id = ?`);
      params.push(legacySourceFileId);
    }

    const [[row]] = await pool.query(
      `SELECT id, company_id, financial_year, source_file_id, status, summary_json, cover_json, notes_json, approved_at, created_at, updated_at
       FROM financial_statement_snapshots
       WHERE ${where.join(" AND ")}
       ORDER BY approved_at DESC, id DESC
       LIMIT 1`,
      params
    );

    if (row) {
      candidates.push({
        source_type: "financial_statement_snapshots",
        is_active: 1,
        id: row.id,
        company_id: row.company_id,
        financial_year: row.financial_year,
        source_file_id: row.source_file_id,
        status: row.status,
        approved_at: row.approved_at,
        created_at: row.created_at,
        updated_at: row.updated_at,
        summary: normalizePriorSnapshotSummary(parseJSON(row.summary_json, null), row.financial_year),
        cover: parseJSON(row.cover_json, null),
        notes: parseJSON(row.notes_json, []),
      });
    }
  } catch (err) {
    if (err?.code !== "ER_NO_SUCH_TABLE") throw err;
  }

  try {
    const where = [
      `company_id = ?`,
      `financial_year = ?`,
      `snapshot_type = 'prev_year_fs'`,
      `statement_set_status IN ('approved', 'review_required', 'draft')`,
    ];
    const params = [companyId, financialYear];
    if (legacySourceFileId) {
      where.push(`source_file_id = ?`);
      params.push(legacySourceFileId);
    }

    const [[snapshot]] = await pool.query(
      `SELECT id, company_id, financial_year, source_file_id, statement_set_status, is_active, approved_at, created_at, updated_at
       FROM fs_snapshots
       WHERE ${where.join(" AND ")}
       ORDER BY
         CASE
           WHEN statement_set_status = 'approved' AND is_active = 1 THEN 0
           WHEN statement_set_status = 'approved' THEN 1
           WHEN statement_set_status = 'review_required' THEN 2
           WHEN statement_set_status = 'draft' THEN 3
           ELSE 9
         END ASC,
         approved_at DESC,
         id DESC
       LIMIT 1`,
      params
    );

    if (snapshot) {
      const [lines] = await pool.query(
        `SELECT id, statement_type, section_code, line_code, line_name_th, line_name_en, note_no, amount, display_order
         FROM fs_snapshot_lines
         WHERE snapshot_id = ?
         ORDER BY statement_type ASC, display_order ASC, id ASC`,
        [snapshot.id]
      );

      candidates.push({
        source_type: "fs_snapshots",
        id: snapshot.id,
        company_id: snapshot.company_id,
        financial_year: snapshot.financial_year,
        source_file_id: snapshot.source_file_id,
        status: snapshot.statement_set_status,
        is_active: snapshot.is_active,
        approved_at: snapshot.approved_at,
        created_at: snapshot.created_at,
        updated_at: snapshot.updated_at,
        summary: buildPriorYearSummaryFromFsSnapshotLines(lines || [], snapshot.financial_year),
        cover: null,
        notes: [],
      });
    }
  } catch (err) {
    if (err?.code !== "ER_NO_SUCH_TABLE") throw err;
  }

  try {
    const where = [
      `company_id = ?`,
      `financial_year = ?`,
      `status IN ('approved', 'review_required')`,
    ];
    const params = [companyId, financialYear];
    if (legacySourceFileId) {
      where.push(`source_file_id = ?`);
      params.push(legacySourceFileId);
    }

    const [[snapshot]] = await pool.query(
      `SELECT id, company_id, financial_year, source_file_id, status, is_active, approved_at, created_at
       FROM tb_snapshots
       WHERE ${where.join(" AND ")}
       ORDER BY
         CASE
           WHEN status = 'approved' AND is_active = 1 THEN 0
           WHEN status = 'approved' THEN 1
           WHEN status = 'review_required' THEN 2
           ELSE 9
         END ASC,
         approved_at DESC,
         id DESC
       LIMIT 1`,
      params
    );

    if (snapshot) {
      const [lines] = await pool.query(
        `SELECT id, account_code, account_name, ending_balance
         FROM tb_snapshot_lines
         WHERE tb_snapshot_id = ?
         ORDER BY id ASC`,
        [snapshot.id]
      );

      candidates.push({
        source_type: "tb_snapshots",
        id: snapshot.id,
        company_id: snapshot.company_id,
        financial_year: snapshot.financial_year,
        source_file_id: snapshot.source_file_id,
        status: snapshot.status,
        is_active: snapshot.is_active,
        approved_at: snapshot.approved_at,
        created_at: snapshot.created_at,
        updated_at: snapshot.created_at,
        summary: buildPriorYearSummaryFromTbSnapshotLines(lines || [], snapshot.financial_year),
        cover: null,
        notes: [],
      });
    }
  } catch (err) {
    if (err?.code === "ER_NO_SUCH_TABLE") return null;
    throw err;
  }

  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    const aRank = rankSnapshot(a.status, a.is_active, a.source_type);
    const bRank = rankSnapshot(b.status, b.is_active, b.source_type);
    if (aRank.statusRank !== bRank.statusRank) return aRank.statusRank - bRank.statusRank;
    if (aRank.sourceRank !== bRank.sourceRank) return aRank.sourceRank - bRank.sourceRank;

    const aTime = new Date(a.approved_at || a.updated_at || a.created_at || 0).getTime();
    const bTime = new Date(b.approved_at || b.updated_at || b.created_at || 0).getTime();
    if (aTime !== bTime) return bTime - aTime;

    return Number(b.id || 0) - Number(a.id || 0);
  });

  return candidates[0] || null;
}

async function upsertFinancialSnapshot({
  companyId,
  financialYear,
  sourceFileId,
  summary,
  cover,
  notes,
  status = "approved",
}) {
  if (!companyId || !financialYear || !summary) {
    return { saved: false, reason: "missing_required_fields" };
  }

  try {
    await pool.query(
      `INSERT INTO financial_statement_snapshots
         (company_id, financial_year, source_file_id, status, summary_json, cover_json, notes_json, approved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         source_file_id = VALUES(source_file_id),
         summary_json = VALUES(summary_json),
         cover_json = VALUES(cover_json),
         notes_json = VALUES(notes_json),
         approved_at = VALUES(approved_at),
         updated_at = NOW()`,
      [
        companyId,
        financialYear,
        sourceFileId || null,
        status,
        JSON.stringify(summary),
        JSON.stringify(cover || {}),
        JSON.stringify(notes || []),
      ]
    );

    return { saved: true };
  } catch (err) {
    if (err?.code === "ER_NO_SUCH_TABLE") {
      return { saved: false, reason: "missing_table" };
    }
    throw err;
  }
}

async function ensureDocumentCoverDefaults(fileId, { companyId, financialYear, cover }) {
  if (!fileId || (!companyId && !financialYear)) return;

  const nextCompanyId = Number(companyId || cover?.sme_company_id || 0) || null;
  const nextFinancialYear =
    normalizeFinancialYear(financialYear) ??
    normalizeFinancialYear(cover?.financial_year);

  const reportDate = cover?.report_date || null;
  const auditorName = cover?.auditor_name || null;
  const auditorLicense = cover?.auditor_license || null;
  const auditorCompanyName = cover?.auditor_company_name || null;
  const auditorAddress = cover?.auditor_address || null;

  const [[existing]] = await pool.query(
    `SELECT id, sme_company_id, financial_year
     FROM document_cover
     WHERE excel_file_id = ?
     LIMIT 1`,
    [fileId]
  ).catch(() => [[]]);

  if (existing?.id) {
    await pool.query(
      `UPDATE document_cover
       SET sme_company_id = COALESCE(sme_company_id, ?),
           financial_year = COALESCE(financial_year, ?),
           report_date = COALESCE(report_date, ?),
           auditor_name = COALESCE(auditor_name, ?),
           auditor_license = COALESCE(auditor_license, ?),
           auditor_company_name = COALESCE(auditor_company_name, ?),
           auditor_address = COALESCE(auditor_address, ?),
           updated_at = NOW()
       WHERE excel_file_id = ?`,
      [
        nextCompanyId,
        nextFinancialYear,
        reportDate,
        auditorName,
        auditorLicense,
        auditorCompanyName,
        auditorAddress,
        fileId,
      ]
    );
    return;
  }

  await pool.query(
    `INSERT INTO document_cover
       (excel_file_id, sme_company_id, financial_year, report_date, auditor_name, auditor_license, auditor_company_name, auditor_address, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
    [
      fileId,
      nextCompanyId,
      nextFinancialYear,
      reportDate,
      auditorName,
      auditorLicense,
      auditorCompanyName,
      auditorAddress,
    ]
  ).catch(() => null);
}

function buildComparativeKey(item = {}, index = 0) {
  const code = String(item?.code || "").trim();
  if (code) return `code:${code}`;

  const label = String(item?.label || "").trim().toLowerCase();
  if (label) return `label:${label}`;

  return `index:${index}`;
}

function mergeComparativeItems(currentItems = [], priorItems = []) {
  const priorMap = new Map();
  for (let index = 0; index < (priorItems || []).length; index += 1) {
    const item = priorItems[index] || {};
    priorMap.set(buildComparativeKey(item, index), item);
  }

  const usedKeys = new Set();
  const merged = (currentItems || []).map((item, index) => {
    const key = buildComparativeKey(item, index);
    const prior = priorMap.get(key);
    if (prior) usedKeys.add(key);

    return {
      ...item,
      prev: prior ? Number(n(prior.curr ?? prior.prev ?? 0)) : Number(n(item.prev || 0)),
    };
  });

  for (let index = 0; index < (priorItems || []).length; index += 1) {
    const item = priorItems[index] || {};
    const key = buildComparativeKey(item, index);
    if (usedKeys.has(key)) continue;

    merged.push({
      ...item,
      curr: 0,
      prev: Number(n(item.curr ?? item.prev ?? 0)),
    });
  }

  return merged;
}

function sectionTotal(items = [], field = "curr") {
  return (items || []).reduce((sum, item) => sum + Number(n(item?.[field] || 0)), 0);
}

function applyPriorSummaryToSections(currentSections, priorSummary) {
  if (!currentSections || !priorSummary) return currentSections;

  const assetsCurrentItems = mergeComparativeItems(
    currentSections.assets?.current?.items || [],
    priorSummary.assets?.current?.items || []
  );
  const assetsNonCurrentItems = mergeComparativeItems(
    currentSections.assets?.non_current?.items || [],
    priorSummary.assets?.non_current?.items || []
  );
  const liabilitiesCurrentItems = mergeComparativeItems(
    currentSections.liabilities?.current?.items || [],
    priorSummary.liabilities?.current?.items || []
  );
  const liabilitiesNonCurrentItems = mergeComparativeItems(
    currentSections.liabilities?.non_current?.items || [],
    priorSummary.liabilities?.non_current?.items || []
  );
  const equityItems = mergeComparativeItems(
    currentSections.equity?.items || [],
    priorSummary.equity?.items || []
  );
  const incomeItems = mergeComparativeItems(
    currentSections.income?.items || [],
    priorSummary.income?.items || []
  );
  const expenseItems = mergeComparativeItems(
    currentSections.expenses?.items || [],
    priorSummary.expenses?.items || []
  );

  const assetsCurrentPrevTotal =
    Number(n(priorSummary.assets?.current?.total?.curr ?? priorSummary.assets?.current?.total?.prev)) ||
    sectionTotal(assetsCurrentItems, "prev");
  const assetsNonCurrentPrevTotal =
    Number(n(priorSummary.assets?.non_current?.total?.curr ?? priorSummary.assets?.non_current?.total?.prev)) ||
    sectionTotal(assetsNonCurrentItems, "prev");
  const liabilitiesCurrentPrevTotal =
    Number(n(priorSummary.liabilities?.current?.total?.curr ?? priorSummary.liabilities?.current?.total?.prev)) ||
    sectionTotal(liabilitiesCurrentItems, "prev");
  const liabilitiesNonCurrentPrevTotal =
    Number(n(priorSummary.liabilities?.non_current?.total?.curr ?? priorSummary.liabilities?.non_current?.total?.prev)) ||
    sectionTotal(liabilitiesNonCurrentItems, "prev");
  const equityPrevTotal =
    Number(n(priorSummary.equity?.total?.curr ?? priorSummary.equity?.total?.prev)) ||
    sectionTotal(equityItems, "prev");
  const incomePrevTotal =
    Number(n(priorSummary.income?.total?.curr ?? priorSummary.income?.total?.prev)) ||
    sectionTotal(incomeItems, "prev");
  const expensePrevTotal =
    Number(n(priorSummary.expenses?.total?.curr ?? priorSummary.expenses?.total?.prev)) ||
    sectionTotal(expenseItems, "prev");

  const totalAssetsCurr = Number(n(currentSections.assets?.total?.curr)) || (sectionTotal(assetsCurrentItems, "curr") + sectionTotal(assetsNonCurrentItems, "curr"));
  const totalAssetsPrev = Number(n(priorSummary.assets?.total?.curr ?? priorSummary.assets?.total?.prev)) || (assetsCurrentPrevTotal + assetsNonCurrentPrevTotal);
  const totalLiabilitiesCurr = Number(n(currentSections.liabilities?.total?.curr)) || (sectionTotal(liabilitiesCurrentItems, "curr") + sectionTotal(liabilitiesNonCurrentItems, "curr"));
  const totalLiabilitiesPrev = Number(n(priorSummary.liabilities?.total?.curr ?? priorSummary.liabilities?.total?.prev)) || (liabilitiesCurrentPrevTotal + liabilitiesNonCurrentPrevTotal);
  const totalEquityCurr = Number(n(currentSections.equity?.total?.curr)) || sectionTotal(equityItems, "curr");
  const totalEquityPrev = Number(n(priorSummary.equity?.total?.curr ?? priorSummary.equity?.total?.prev)) || equityPrevTotal;
  const netProfitCurr = Number(n(currentSections.profit_loss?.net_profit_loss?.curr)) || (sectionTotal(incomeItems, "curr") - sectionTotal(expenseItems, "curr"));
  const netProfitPrev = Number(n(priorSummary.profit_loss?.net_profit_loss?.curr ?? priorSummary.profit_loss?.net_profit_loss?.prev)) || (incomePrevTotal - expensePrevTotal);

  const issues = Array.from(
    new Set([
      ...(currentSections.checks?.issues || []),
      ...(priorSummary.checks?.issues || []),
    ])
  );

  return {
    ...currentSections,
    financial_year: currentSections.financial_year ?? priorSummary.financial_year ?? null,
    assets: {
      current: {
        items: assetsCurrentItems,
        total: {
          curr: Number(n(currentSections.assets?.current?.total?.curr)) || sectionTotal(assetsCurrentItems, "curr"),
          prev: assetsCurrentPrevTotal,
        },
      },
      non_current: {
        items: assetsNonCurrentItems,
        total: {
          curr: Number(n(currentSections.assets?.non_current?.total?.curr)) || sectionTotal(assetsNonCurrentItems, "curr"),
          prev: assetsNonCurrentPrevTotal,
        },
      },
      total: { curr: totalAssetsCurr, prev: totalAssetsPrev },
      grand_total: { title: currentSections.assets?.grand_total?.title || "รวมสินทรัพย์", curr: totalAssetsCurr, prev: totalAssetsPrev },
    },
    liabilities: {
      current: {
        items: liabilitiesCurrentItems,
        total: {
          curr: Number(n(currentSections.liabilities?.current?.total?.curr)) || sectionTotal(liabilitiesCurrentItems, "curr"),
          prev: liabilitiesCurrentPrevTotal,
        },
      },
      non_current: {
        items: liabilitiesNonCurrentItems,
        total: {
          curr: Number(n(currentSections.liabilities?.non_current?.total?.curr)) || sectionTotal(liabilitiesNonCurrentItems, "curr"),
          prev: liabilitiesNonCurrentPrevTotal,
        },
      },
      total: { curr: totalLiabilitiesCurr, prev: totalLiabilitiesPrev },
      grand_total: { title: currentSections.liabilities?.grand_total?.title || "รวมหนี้สิน", curr: totalLiabilitiesCurr, prev: totalLiabilitiesPrev },
    },
    equity: {
      items: equityItems,
      total: { curr: totalEquityCurr, prev: totalEquityPrev },
    },
    income: {
      items: incomeItems,
      total: {
        curr: Number(n(currentSections.income?.total?.curr)) || sectionTotal(incomeItems, "curr"),
        prev: incomePrevTotal,
      },
    },
    expenses: {
      items: expenseItems,
      total: {
        curr: Number(n(currentSections.expenses?.total?.curr)) || sectionTotal(expenseItems, "curr"),
        prev: expensePrevTotal,
      },
    },
    profit_loss: {
      net_profit_loss: { curr: netProfitCurr, prev: netProfitPrev },
    },
    total_liabilities_equity: {
      title: currentSections.total_liabilities_equity?.title || "รวมหนี้สินและส่วนของผู้ถือหุ้น",
      curr: totalLiabilitiesCurr + totalEquityCurr,
      prev: totalLiabilitiesPrev + totalEquityPrev,
    },
    checks: {
      balance_sheet_balanced:
        Math.abs(totalAssetsCurr - (totalLiabilitiesCurr + totalEquityCurr)) < 1 &&
        Math.abs(totalAssetsPrev - (totalLiabilitiesPrev + totalEquityPrev)) < 1,
      issues,
    },
  };
}

function buildGroupArrayFromSections(sections) {
  return [
    ...(sections?.assets?.current?.items || []),
    ...(sections?.assets?.non_current?.items || []),
    ...(sections?.liabilities?.current?.items || []),
    ...(sections?.liabilities?.non_current?.items || []),
    ...(sections?.equity?.items || []),
    ...(sections?.income?.items || []),
    ...(sections?.expenses?.items || []),
  ].map((item) => ({
    code: String(item?.code || "").trim(),
    name: String(item?.label || item?.code || "").trim(),
    curr: Number(n(item?.curr || 0)),
    prev: Number(n(item?.prev || 0)),
  }));
}

async function resolveComparativeContextForFile(fileId, { customer = null, cover = null } = {}) {
  const fileMeta = await fetchExcelFileMeta(fileId);
  const currentFileName = customer?.file_original_name || fileMeta?.original_name || null;

  let snapshotCompanyId = deriveSnapshotCompanyId(customer, cover);
  let currentFinancialYear = deriveSnapshotFinancialYear(customer, cover);

  if (!snapshotCompanyId || (cover?.sme_company_id && Number(snapshotCompanyId) === Number(cover.sme_company_id))) {
    snapshotCompanyId =
      await mapCustomerIdToSnapshotCompanyId(cover?.sme_company_id) ||
      await mapCustomerIdToSnapshotCompanyId(customer?.file_customer_id) ||
      await mapCustomerIdToSnapshotCompanyId(fileMeta?.customer_id);
  }

  if (currentFinancialYear == null) {
    currentFinancialYear =
      normalizeFinancialYear(fileMeta?.financial_year) ??
      parseFinancialYearFromFilename(fileMeta?.original_name);
  }

  const inferredContext = (!snapshotCompanyId || currentFinancialYear == null)
    ? await inferSnapshotContextFromPipeline(currentFileName, currentFinancialYear)
    : null;

  if (!snapshotCompanyId && inferredContext?.companyId) {
    snapshotCompanyId = inferredContext.companyId;
  }
  if (currentFinancialYear == null && inferredContext?.priorYear != null) {
    currentFinancialYear = inferredContext.priorYear + 1;
  }

  let workspace = await findWorkspaceByLegacyExcelFileId(fileId);
  if (!workspace && currentFinancialYear) {
    try {
      const bootstrapPayload = await bootstrapWorkspaceFromLegacyExcelFile({
        legacyExcelFileId: fileId,
        companyId: snapshotCompanyId || null,
        financialYear: currentFinancialYear,
        createdBy: null,
      });
      workspace = bootstrapPayload?.workspace || null;
    } catch (workspaceErr) {
      console.warn("[financial/export] workspace bootstrap warning:", workspaceErr.message);
    }
  }

  if (workspace?.company_id) {
    snapshotCompanyId = Number(workspace.company_id) || snapshotCompanyId;
  }
  if (workspace?.financial_year) {
    currentFinancialYear = normalizeFinancialYear(workspace.financial_year) ?? currentFinancialYear;
  }

  let workspaceReadiness = workspace ? await getWorkspaceReadiness(workspace.id) : null;
  if (
    workspace?.id &&
    !workspaceReadiness?.workspace?.prior_source_document_id &&
    !workspaceReadiness?.workspace?.approved_prior_snapshot_id
  ) {
    try {
      const autoAttached = await autoAttachUniqueLegacyPriorSource({
        workspaceId: workspace.id,
        createdBy: null,
      });
      if (autoAttached?.workspace) {
        workspaceReadiness = autoAttached;
        workspace = autoAttached.workspace;
      }
    } catch (priorAttachErr) {
      console.warn("[financial/export] prior source auto-attach warning:", priorAttachErr.message);
    }
  }

  const sourceDocuments = workspaceReadiness?.sourceDocuments || [];
  const priorSourceDocumentId =
    Number(workspaceReadiness?.workspace?.prior_source_document_id || workspace?.prior_source_document_id || 0) || null;
  const priorSourceDocument =
    (priorSourceDocumentId
      ? sourceDocuments.find((item) => Number(item.id) === priorSourceDocumentId)
      : null) ||
    sourceDocuments.find((item) => ["prev_tb_excel", "prev_tb_xlsx", "prev_fs_xlsx", "prev_fs_pdf"].includes(String(item.source_role || ""))) ||
    null;

  if (
    workspace?.id &&
    (
      (workspaceReadiness?.readiness?.currentCanonicalTbReady && !workspaceReadiness?.readiness?.currentStatementReady) ||
      (workspaceReadiness?.readiness?.priorCanonicalTbReady && !workspaceReadiness?.readiness?.priorStatementReady)
    )
  ) {
    try {
      await generateWorkspaceStatements(workspace.id, {
        scope: "all",
        requestedBy: null,
        currentStatus: "review_required",
        priorStatus: "review_required",
      });
      workspaceReadiness = await getWorkspaceReadiness(workspace.id);
      workspace = workspaceReadiness?.workspace || workspace;
    } catch (statementGenerationErr) {
      console.warn("[financial/export] statement generation warning:", statementGenerationErr.message);
    }
  }

  const previousFinancialYear = currentFinancialYear != null ? currentFinancialYear - 1 : null;
  let previousSnapshot = null;

  if (snapshotCompanyId && previousFinancialYear && (priorSourceDocument || workspaceReadiness?.workspace?.approved_prior_snapshot_id)) {
    previousSnapshot = await fetchPriorYearSnapshot(
      snapshotCompanyId,
      previousFinancialYear,
      {
        sourceDocumentId: priorSourceDocument?.id || null,
        legacySourceFileId: priorSourceDocument?.legacy_fs_source_file_id || null,
        approvedStatementSnapshotId: workspaceReadiness?.workspace?.approved_prior_snapshot_id || null,
      }
    );
  }

  if (!previousSnapshot) {
    previousSnapshot = await fetchPriorYearSnapshot(snapshotCompanyId, previousFinancialYear);
  }

  if (!previousSnapshot && workspace?.id && priorSourceDocument?.legacy_fs_source_file_id) {
    try {
      const priorNormalizationJob = await ensureLegacyPriorNormalizationEnqueued({
        workspaceId: workspace.id,
        requestedBy: null,
      });
      if (["snapshot_exists", "snapshot_repaired"].includes(String(priorNormalizationJob?.state || ""))) {
        previousSnapshot = await fetchPriorYearSnapshot(
          snapshotCompanyId,
          previousFinancialYear,
          {
            sourceDocumentId: priorSourceDocument?.id || null,
            legacySourceFileId: priorSourceDocument?.legacy_fs_source_file_id || null,
            approvedStatementSnapshotId: workspaceReadiness?.workspace?.approved_prior_snapshot_id || null,
          }
        );
      }
    } catch (priorNormalizationErr) {
      console.warn("[financial/export] prior normalization warning:", priorNormalizationErr.message);
    }
  }

  return {
    currentFinancialYear,
    previousFinancialYear,
    previousSnapshot,
    workspace: workspaceReadiness?.workspace || workspace || null,
  };
}

async function buildFinancialPayloadData(fileId) {
  const [sumLeadResult, masterMap, companyAndCover] = await Promise.all([
    fetchSumLeadRows(fileId),
    fetchAccountGroupsMaster(),
    fetchCompanyAndCover(fileId),
  ]);

  if (!sumLeadResult) {
    const error = new Error("ไม่พบ Sum Lead sheet");
    error.statusCode = 404;
    error.errorCode = "NOT_FOUND";
    throw error;
  }

  const { customer, cover } = companyAndCover;
  const comparativeContext = await resolveComparativeContextForFile(fileId, { customer, cover });
  const financialNotes = await fetchFinancialNotesForFile(fileId, { customer, cover });

  const sectionsRaw = buildFSSections(sumLeadResult.rows, masterMap);
  const sectionsWithComparative = comparativeContext?.previousSnapshot?.summary
    ? applyPriorSummaryToSections(sectionsRaw, comparativeContext.previousSnapshot.summary)
    : sectionsRaw;
  const sections = attachNoteRefsToSections(sectionsWithComparative, financialNotes);

  let financialYearRaw =
    comparativeContext?.currentFinancialYear ??
    cover?.financial_year ??
    null;
  if (!Number.isFinite(Number(financialYearRaw)) && Array.isArray(financialNotes) && financialNotes.length > 0) {
    financialYearRaw = financialNotes[0]?.financial_year ?? null;
  }

  const rawNum = financialYearRaw === null || financialYearRaw === undefined ? null : Number(financialYearRaw);
  const yearBE = Number.isFinite(rawNum)
    ? (rawNum <= 2100 ? rawNum + 543 : rawNum)
    : new Date().getFullYear() + 543;
  const prevYearBE = yearBE - 1;
  const companyName = buildCompanyName(customer);

  return {
    customer,
    cover,
    financialNotes,
    sections,
    yearBE,
    prevYearBE,
    companyName,
    previousSnapshot: comparativeContext?.previousSnapshot || null,
    workspace: comparativeContext?.workspace || null,
    groupArr: buildGroupArrayFromSections(sections),
    payload: {
      meta: {
        company_name: companyName,
        company: {
          company_name: companyName,
          name: buildCompanyName(customer),
          address: customer.address || "",
          address_th: [customer.address, customer.subdistrict, customer.district, customer.province, customer.zipcode].filter(Boolean).join(" "),
          tax_id: customer.tax_id || "",
          entity_type: customer.entity_type || "",
          business_type: customer.business_type || "",
          registration_date: null,
        },
        financial_year: yearBE,
        year: yearBE,
        report_date: cover.report_date || null,
        auditor_name: cover.auditor_name || "",
        auditor_license: cover.auditor_license || "",
        auditor_company: cover.auditor_company_name || "",
        auditor_address: cover.auditor_address || "",
        director1_name: customer.director1_name || "",
        director2_name: customer.director2_name || "",
        approval_meeting_no: `1/${yearBE}`,
        approval_date: `30 เมษายน ${yearBE + 1}`,
      },
      ...sections,
      financial_notes: financialNotes,
      previous_snapshot: comparativeContext?.previousSnapshot || null,
      _year_str: String(yearBE),
      _prev_year_str: String(prevYearBE),
    },
  };
}

// ═══════════════════════════════════════════════════════════════
// GET /api/financial/summary/:fileId
// ─── ใช้ preview ก่อน generate (ตรวจ queue + แสดง group list)
// ═══════════════════════════════════════════════════════════════
router.get("/summary/:fileId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    // 1. ตรวจ queue
    const [[queueCheck]] = await pool.query(
      `SELECT
         SUM(CASE WHEN q.status IN ('pending','edited','rejected') THEN 1 ELSE 0 END) AS not_done,
         SUM(CASE WHEN q.status IN ('correct','approved')          THEN 1 ELSE 0 END) AS done
       FROM lead_group_review_queue q
       JOIN lead_group_batch b ON b.batch_id = q.batch_id
       JOIN excel_sheets s     ON s.id = b.excel_sheet_id
       WHERE s.file_id = ?`,
      [fileId]
    );

    if (Number(queueCheck.not_done) > 0) {
      return apiErr(res, 422, "ยังมี queue ที่ยังไม่ผ่าน review", "QUEUE_INCOMPLETE", {
        not_done: queueCheck.not_done,
        done:     queueCheck.done,
      });
    }

    // 2. ดึง Sum Lead
    const sumLead = await fetchSumLeadRows(fileId);
    if (!sumLead) return apiErr(res, 404, "ไม่พบ Sum Lead sheet", "NOT_FOUND");
    const sumLeadRows = sumLead.rows;

    // 3. master
    const masterMap = await fetchAccountGroupsMaster();

    // 4. build sections
    const sections = buildFSSections(sumLeadRows, masterMap);

    // 5. company + cover
    const { customer, cover } = await fetchCompanyAndCover(fileId);
    const fileMeta = await fetchExcelFileMeta(fileId);
    const currentFileName = customer?.file_original_name || fileMeta?.original_name || null;
    let snapshotCompanyId = deriveSnapshotCompanyId(customer, cover);
    let currentFinancialYear = deriveSnapshotFinancialYear(customer, cover);
    if (!snapshotCompanyId || (cover?.sme_company_id && Number(snapshotCompanyId) === Number(cover.sme_company_id))) {
      snapshotCompanyId =
        await mapCustomerIdToSnapshotCompanyId(cover?.sme_company_id) ||
        await mapCustomerIdToSnapshotCompanyId(customer?.file_customer_id) ||
        await mapCustomerIdToSnapshotCompanyId(fileMeta?.customer_id);
    }
    if (currentFinancialYear == null) {
      currentFinancialYear =
        normalizeFinancialYear(fileMeta?.financial_year) ??
        parseFinancialYearFromFilename(fileMeta?.original_name);
    }
    const inferredContext = (!snapshotCompanyId || currentFinancialYear == null)
      ? await inferSnapshotContextFromPipeline(currentFileName, currentFinancialYear)
      : null;

    if (!snapshotCompanyId && inferredContext?.companyId) {
      snapshotCompanyId = inferredContext.companyId;
    }
    if (currentFinancialYear == null && inferredContext?.priorYear != null) {
      currentFinancialYear = inferredContext.priorYear + 1;
    }

    let workspace = await findWorkspaceByLegacyExcelFileId(fileId);
    if (!workspace && currentFinancialYear) {
      try {
        const bootstrapPayload = await bootstrapWorkspaceFromLegacyExcelFile({
          legacyExcelFileId: fileId,
          companyId: snapshotCompanyId || null,
          financialYear: currentFinancialYear,
          createdBy: null,
        });
        workspace = bootstrapPayload?.workspace || null;
      } catch (workspaceErr) {
        console.warn("[financial/summary] workspace bootstrap warning:", workspaceErr.message);
      }
    }

    if (workspace?.company_id) {
      snapshotCompanyId = Number(workspace.company_id) || snapshotCompanyId;
    }
    if (workspace?.financial_year) {
      currentFinancialYear = normalizeFinancialYear(workspace.financial_year) ?? currentFinancialYear;
    }

    let workspaceReadiness = workspace ? await getWorkspaceReadiness(workspace.id) : null;
    if (
      workspace?.id &&
      !workspaceReadiness?.workspace?.prior_source_document_id &&
      !workspaceReadiness?.workspace?.approved_prior_snapshot_id
    ) {
      try {
        const autoAttached = await autoAttachUniqueLegacyPriorSource({
          workspaceId: workspace.id,
          createdBy: null,
        });
        if (autoAttached?.workspace) {
          workspaceReadiness = autoAttached;
          workspace = autoAttached.workspace;
        }
      } catch (priorAttachErr) {
        console.warn("[financial/summary] prior source auto-attach warning:", priorAttachErr.message);
      }
    }
    const sourceDocuments = workspaceReadiness?.sourceDocuments || [];
    const priorSourceDocumentId =
      Number(workspaceReadiness?.workspace?.prior_source_document_id || workspace?.prior_source_document_id || 0) || null;
    const priorSourceDocument =
      (priorSourceDocumentId
        ? sourceDocuments.find((item) => Number(item.id) === priorSourceDocumentId)
        : null) ||
      sourceDocuments.find((item) => ["prev_tb_excel", "prev_tb_xlsx", "prev_fs_xlsx", "prev_fs_pdf"].includes(String(item.source_role || ""))) ||
      null;

    let statementGeneration = null;
    if (
      workspace?.id &&
      (
        (workspaceReadiness?.readiness?.currentCanonicalTbReady && !workspaceReadiness?.readiness?.currentStatementReady) ||
        (workspaceReadiness?.readiness?.priorCanonicalTbReady && !workspaceReadiness?.readiness?.priorStatementReady)
      )
    ) {
      try {
        statementGeneration = await generateWorkspaceStatements(workspace.id, {
          scope: "all",
          requestedBy: null,
          currentStatus: "review_required",
          priorStatus: "review_required",
        });
        workspaceReadiness = await getWorkspaceReadiness(workspace.id);
        workspace = workspaceReadiness?.workspace || workspace;
      } catch (statementGenerationErr) {
        console.warn("[financial/summary] statement generation warning:", statementGenerationErr.message);
      }
    }

    const previousFinancialYear = currentFinancialYear != null ? currentFinancialYear - 1 : null;
    let previousSnapshot = null;
    let priorNormalizationJob = null;
    if (snapshotCompanyId && previousFinancialYear && (priorSourceDocument || workspaceReadiness?.workspace?.approved_prior_snapshot_id)) {
      previousSnapshot = await fetchPriorYearSnapshot(
        snapshotCompanyId,
        previousFinancialYear,
        {
          sourceDocumentId: priorSourceDocument?.id || null,
          legacySourceFileId: priorSourceDocument?.legacy_fs_source_file_id || null,
          approvedStatementSnapshotId: workspaceReadiness?.workspace?.approved_prior_snapshot_id || null,
        }
      );
    }
    if (!previousSnapshot) {
      previousSnapshot = await fetchPriorYearSnapshot(
        snapshotCompanyId,
        previousFinancialYear
      );
    }

    if (!previousSnapshot && workspace?.id && priorSourceDocument?.legacy_fs_source_file_id) {
      try {
        priorNormalizationJob = await ensureLegacyPriorNormalizationEnqueued({
          workspaceId: workspace.id,
          requestedBy: null,
        });
        if (
          !previousSnapshot &&
          ["snapshot_exists", "snapshot_repaired"].includes(String(priorNormalizationJob?.state || ""))
        ) {
          previousSnapshot = await fetchPriorYearSnapshot(
            snapshotCompanyId,
            previousFinancialYear,
            {
              sourceDocumentId: priorSourceDocument?.id || null,
              legacySourceFileId: priorSourceDocument?.legacy_fs_source_file_id || null,
              approvedStatementSnapshotId: workspaceReadiness?.workspace?.approved_prior_snapshot_id || null,
            }
          );
        }
      } catch (priorNormalizationErr) {
        console.warn("[financial/summary] prior normalization enqueue warning:", priorNormalizationErr.message);
      }
    }

    console.log("[financial/summary] previous snapshot lookup", {
      fileId,
      currentFileName,
      inferredContext,
      snapshotCompanyId,
      currentFinancialYear,
      previousFinancialYear,
      workspaceId: workspaceReadiness?.workspace?.id || workspace?.id || null,
      workspacePriorSourceDocumentId: priorSourceDocument?.id || null,
      workspacePriorSourceRole: priorSourceDocument?.source_role || null,
      workspacePriorLegacyFsSourceFileId: priorSourceDocument?.legacy_fs_source_file_id || null,
      approvedPriorSnapshotId: workspaceReadiness?.workspace?.approved_prior_snapshot_id || null,
      previousSnapshotId: previousSnapshot?.id || null,
      previousSnapshotStatus: previousSnapshot?.status || null,
      previousSnapshotSourceType: previousSnapshot?.source_type || null,
      currentStatementSnapshotId: workspaceReadiness?.workspace?.current_statement_snapshot_id || null,
      statementGenerationCurrentId: statementGeneration?.current?.snapshotId || null,
      statementGenerationPriorId: statementGeneration?.prior?.snapshotId || null,
      priorNormalizationJobId: priorNormalizationJob?.enqueuedJobId || null,
      priorNormalizationState: priorNormalizationJob?.state || null,
      hasPreviousSummary: Boolean(previousSnapshot?.summary),
    });

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    return apiOk(res, {
      fileId,
      sum_lead_sheet_id: sumLead.sheetId,
      company_id: snapshotCompanyId,
      financial_year: currentFinancialYear,
      workspace: workspaceReadiness?.workspace || workspace || null,
      workspace_readiness: workspaceReadiness?.readiness || null,
      statement_generation: statementGeneration || null,
      prior_source_document: priorSourceDocument || null,
      prior_source_normalization: priorNormalizationJob || null,
      customer_company_name: buildCompanyName(customer) || null,
      cover,
      previous_snapshot: previousSnapshot,
      ...sections,
      groups: sumLeadRows.map((r) => {
        const d = parseRowData(r.row_data || r);
        return {
          code:     String(d["Group"] || "").trim(),
          name:     String(d["Group Name"] || "").trim(),
          yp2:      n(d["Sum of YP2"]       || 0),
          py_final: n(d["Sum of PY(Final)"] || 0),
        };
      }).filter((g) => g.code),
    });
  } catch (err) {
    console.error("GET /financial/summary error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

// ═══════════════════════════════════════════════════════════════
// POST /api/financial/pdf/:fileId
// ─── คืน JSON payload ที่ FinancialStatementPreview + generateBalanceSheetPDF ใช้ได้โดยตรง
// ═══════════════════════════════════════════════════════════════
router.post("/snapshot/:fileId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    const [sumLead, masterMap, companyAndCover] = await Promise.all([
      fetchSumLeadRows(fileId),
      fetchAccountGroupsMaster(),
      fetchCompanyAndCover(fileId),
    ]);

    if (!sumLead) return apiErr(res, 404, "ไม่พบ Sum Lead sheet", "NOT_FOUND");

    const { customer, cover } = companyAndCover;
    const companyId =
      Number(req.body?.company_id || 0) ||
      await mapCustomerIdToSnapshotCompanyId(cover?.sme_company_id) ||
      deriveSnapshotCompanyId(customer, cover) ||
      await mapCustomerIdToSnapshotCompanyId(customer?.file_customer_id);
    const financialYear =
      normalizeFinancialYear(req.body?.financial_year) ??
      deriveSnapshotFinancialYear(customer, cover);

    if (!companyId || !financialYear) {
      const missing = [];
      if (!companyId) missing.push("company_id");
      if (!financialYear) missing.push("financial_year");

      return apiErr(
        res,
        422,
        `${missing.join(" and ")} are required before saving snapshot`,
        "VALIDATION_ERROR",
        {
          missing_fields: missing,
          derived_company_id: companyId,
          derived_financial_year: financialYear,
          file_customer_id: customer?.file_customer_id || null,
          file_financial_year: customer?.file_financial_year || null,
          file_original_name: customer?.file_original_name || null,
          cover_company_id: cover?.sme_company_id || null,
          cover_financial_year: cover?.financial_year || null,
        }
      );
    }

    const sections = buildFSSections(sumLead.rows, masterMap);
    const financialNotes = await fetchFinancialNotesForFile(fileId, { customer, cover });
    const normalizedCover = {
      ...(cover || {}),
      sme_company_id: companyId,
      financial_year: financialYear,
    };

    await ensureDocumentCoverDefaults(fileId, {
      companyId,
      financialYear,
      cover: normalizedCover,
    });

    const summaryPayload = {
      fileId,
      company_id: companyId,
      financial_year: financialYear,
      customer_company_name: buildCompanyName(customer) || null,
      cover: normalizedCover,
      ...sections,
    };

    const result = await upsertFinancialSnapshot({
      companyId,
      financialYear,
      sourceFileId: fileId,
      summary: summaryPayload,
      cover: normalizedCover,
      notes: financialNotes,
      status: "approved",
    });

    let workspaceStatementGeneration = null;
    try {
      const workspace = await findWorkspaceByLegacyExcelFileId(fileId);
      if (workspace?.id) {
        const readiness = await getWorkspaceReadiness(workspace.id);
        if (readiness?.snapshots?.currentCanonicalTb?.id) {
          workspaceStatementGeneration = await generateWorkspaceStatements(workspace.id, {
            scope: "current",
            requestedBy: req.user?.id || null,
            currentStatus: "approved",
          });
        }
      }
    } catch (statementErr) {
      console.warn("[financial/snapshot] workspace statement sync warning:", statementErr.message);
    }

    return apiOk(res, {
      saved: !!result?.saved,
      reason: result?.reason || null,
      company_id: companyId,
      financial_year: financialYear,
      source_file_id: fileId,
      workspace_statement_generation: workspaceStatementGeneration || null,
    }, "financial_snapshot_saved");
  } catch (err) {
    console.error("POST /financial/snapshot/:fileId error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.post("/pdf/:fileId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    const { payload } = await buildFinancialPayloadData(fileId);
    return apiOk(res, payload);
  } catch (err) {
    if (err?.statusCode) {
      return apiErr(res, err.statusCode, err.message, err.errorCode || "ERROR");
    }
    console.error("POST /financial/pdf error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

// ─── helper สำหรับ JSON parse ────────────────────────────────
function parseJSON(v, fallback) {
  if (!v) return fallback;
  if (typeof v !== "string") return v;
  try { return JSON.parse(v); } catch { return fallback; }
}

function attachNoteRefsToSections(sections, financialNotes) {
  if (!sections || !Array.isArray(financialNotes)) return sections;
  const noteByGroupCode = new Map();
  for (const note of financialNotes) {
    const code = String(note?.mapped_group_code || "").trim();
    if (!code) continue;
    const noteNumber = note?.note_number ?? null;
    if (noteNumber === null || noteNumber === undefined || noteNumber === "") continue;
    if (!noteByGroupCode.has(code)) noteByGroupCode.set(code, noteNumber);
  }

  const withRefs = (items) => (items || []).map((it) => ({
    ...it,
    note_ref: noteByGroupCode.get(String(it.code || "").trim()) ?? it.note_ref ?? null,
  }));

  return {
    ...sections,
    assets: {
      ...sections.assets,
      current: { ...sections.assets.current, items: withRefs(sections.assets.current.items) },
      non_current: { ...sections.assets.non_current, items: withRefs(sections.assets.non_current.items) },
    },
    liabilities: {
      ...sections.liabilities,
      current: { ...sections.liabilities.current, items: withRefs(sections.liabilities.current.items) },
      non_current: { ...sections.liabilities.non_current, items: withRefs(sections.liabilities.non_current.items) },
    },
    equity: { ...sections.equity, items: withRefs(sections.equity.items) },
    income: { ...sections.income, items: withRefs(sections.income.items) },
    expenses: { ...sections.expenses, items: withRefs(sections.expenses.items) },
  };
}

// ═══════════════════════════════════════════════════════════════
// POST /api/financial/word/:fileId  (ไม่เปลี่ยน logic หลัก)
// ─── เปลี่ยนแค่ response format → apiOk/apiErr
// ═══════════════════════════════════════════════════════════════
router.post("/word/:fileId", async (req, res) => {
  const fileId       = Number(req.params.fileId);
  const templateName = req.body?.template || "balance_sheet";
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  let PizZip, Docxtemplater;
  try {
    PizZip        = require("pizzip");
    Docxtemplater = require("docxtemplater");
  } catch {
    return apiErr(res, 500, "ยังไม่ได้ติดตั้ง docxtemplater หรือ pizzip", "MISSING_DEP", {
      hint: "npm install docxtemplater pizzip",
    });
  }

  try {
    // ✅ ค้นหา template หลายที่ รวมถึง templates/ และ template/ (ทั้งใน routes/ และ root)
    const templatePaths = [
      path.join(__dirname, "../templates",  `${templateName}.docx`),
      path.join(__dirname, "../template",   `${templateName}.docx`),
      path.join(process.cwd(), "templates", `${templateName}.docx`),
      path.join(process.cwd(), "template",  `${templateName}.docx`),
      // aliases: cover → 1_ปกงบ, auditor → 2_รายงานผู้สอบ, notes → 4_หมายเหตุ
      ...(templateName === "cover"   ? [path.join(process.cwd(), "templates", "1_cover.docx")]   : []),
      ...(templateName === "auditor" ? [path.join(process.cwd(), "templates", "2_auditor.docx")] : []),
      ...(templateName === "notes"   ? [path.join(process.cwd(), "templates", "4_notes.docx")]   : []),
    ];
    const templatePath = templatePaths.find(p => fs.existsSync(p));

    if (!templatePath) {
      // ✅ แสดง path ที่ต้องวางไฟล์ชัดเจน
      const expectedPath = path.join(process.cwd(), "templates", `${templateName}.docx`);
      return apiErr(res, 404,
        `ไม่พบ template "${templateName}.docx" — กรุณาวางไฟล์ที่: ${expectedPath}`,
        "TEMPLATE_NOT_FOUND",
        {
          template: templateName,
          expected_path: expectedPath,
          tried: templatePaths,
          hint: `สร้างโฟลเดอร์ "templates/" ที่ root ของโปรเจกต์แล้ววาง ${templateName}.docx ไว้ใน`,
        }
      );
    }

    const {
      customer,
      cover,
      financialNotes,
      sections,
      groupArr,
      yearBE,
      companyName,
    } = await buildFinancialPayloadData(fileId);

    const tplData = {
      company_name:      companyName,
      tax_id:            customer.tax_id || "",
      address:           customer.address || "",
      director1_name:    customer.director1_name || "",
      director2_name:    customer.director2_name || "",
      financial_year:    yearBE,
      previous_year:     yearBE - 1,
      report_date:       cover.report_date || "",
      period_text:       `สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม ${yearBE}`,
      auditor_name:      cover.auditor_name || "",
      auditor_license:   cover.auditor_license || "",
      auditor_company:   cover.auditor_company_name || "",
      total_assets_curr: fmt(sections.assets.total.curr),
      total_assets_prev: fmt(sections.assets.total.prev),
      total_liab_curr:   fmt(sections.liabilities.total.curr),
      total_liab_prev:   fmt(sections.liabilities.total.prev),
      total_equity_curr: fmt(sections.equity.total.curr),
      total_equity_prev: fmt(sections.equity.total.prev),
      total_income_curr: fmt(sections.income.total.curr),
      total_income_prev: fmt(sections.income.total.prev),
      total_expenses_curr: fmt(sections.expenses.total.curr),
      total_expenses_prev: fmt(sections.expenses.total.prev),
      net_profit_curr:   fmt(sections.profit_loss.net_profit_loss.curr),
      net_profit_prev:   fmt(sections.profit_loss.net_profit_loss.prev),
      asset_items:       groupArr.filter(g => g.code.startsWith("A")).map(g => ({
        label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev),
      })),
      liability_items:   groupArr.filter(g => g.code.startsWith("L")).map(g => ({
        label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev),
      })),
      equity_items:      groupArr.filter(g => g.code.startsWith("O")).map(g => ({
        label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev),
      })),
      income_items:      groupArr.filter(g => g.code.startsWith("R")).map(g => ({
        label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev),
      })),
      expense_items:     groupArr.filter(g => g.code.startsWith("E")).map(g => ({
        label: g.name, curr_fmt: fmt(g.curr), prev_fmt: fmt(g.prev),
      })),
      // ส่งให้ template สำหรับหมายเหตุประกอบงบ (ถ้า template มีการวนแสดง)
      financial_notes: financialNotes,
      notes_count: financialNotes.length,
    };

    const content = fs.readFileSync(templatePath, "binary");
    const zip     = new PizZip(content);
    const doc     = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true, errorLogging: false });
    doc.render(tplData);
    const buf = doc.getZip().generate({ type: "nodebuffer", compression: "DEFLATE" });

    const safeCompany = (buildCompanyName(customer) || "financial").replace(/[^a-zA-Zก-ฮ\s]/g, "").trim().replace(/\s+/g, "_");
    const filename    = `${safeCompany}_${templateName}_${yearBE}.docx`;

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    res.send(buf);
  } catch (err) {
    console.error("POST /financial/word error:", err);
    if (err.properties?.errors) {
      return apiErr(res, 422, "Template render failed — placeholder ใน template ไม่ตรง", "TEMPLATE_ERROR", {
        details: err.properties.errors.map(e => e.message),
      });
    }
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});


// ✅ FIX B4: GET alias สำหรับ /api/financial/:fileId/pdf-payload
// handleOpenDashboard ใน frontend เรียก GET ไม่ใช่ POST
// Delegate ไปที่ logic เดียวกับ POST /pdf/:fileId
router.get("/:fileId/pdf-payload", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    const { payload } = await buildFinancialPayloadData(fileId);
    return apiOk(res, payload);
  } catch (err) {
    if (err?.statusCode) {
      return apiErr(res, err.statusCode, err.message, err.errorCode || "ERROR");
    }
    console.error("GET /financial/:fileId/pdf-payload error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

module.exports = router;
