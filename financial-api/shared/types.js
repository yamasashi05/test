"use strict";

// ═══════════════════════════════════════════════════════════════
// 1. CATEGORY → SECTION MAPPING
// ═══════════════════════════════════════════════════════════════
const CATEGORY_TO_SECTION = {
  "สินทรัพย์หมุนเวียน":    "assets.current",
  "สินทรัพย์ไม่หมุนเวียน": "assets.non_current",
  "หนี้สินหมุนเวียน":      "liabilities.current",
  "หนี้สินไม่หมุนเวียน":   "liabilities.non_current",
  "ส่วนของผู้ถือหุ้น":     "equity",
  "รายได้":                 "income",
  "ค่าใช้จ่าย":             "expenses",
};

// ═══════════════════════════════════════════════════════════════
// 2. GROUP_CODE PREFIX → SECTION
// ═══════════════════════════════════════════════════════════════
const GROUP_CODE_PREFIX_MAP = [
  { prefix: "A1", section: "assets.current"          },
  { prefix: "A2", section: "assets.non_current"      },
  { prefix: "L1", section: "liabilities.current"     },
  { prefix: "L2", section: "liabilities.non_current" },
  { prefix: "A",  section: "assets.current"          },
  { prefix: "L",  section: "liabilities.current"     },
  { prefix: "O",  section: "equity"                  },
  { prefix: "R",  section: "income"                  },
  { prefix: "E",  section: "expenses"                },
];

// ═══════════════════════════════════════════════════════════════
// 3. resolveSection(group_code, category?)
// ═══════════════════════════════════════════════════════════════
function resolveSection(group_code, category) {
  if (category && CATEGORY_TO_SECTION[category]) {
    return CATEGORY_TO_SECTION[category];
  }
  const code = String(group_code || "").trim();
  for (const { prefix, section } of GROUP_CODE_PREFIX_MAP) {
    if (code.startsWith(prefix)) return section;
  }
  return "unknown";
}

// ═══════════════════════════════════════════════════════════════
// 4. NUMBER HELPERS
// ═══════════════════════════════════════════════════════════════
function n(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = String(v).replace(/,/g, "").trim();
  if (!s || s === "-" || s === "–" || s === "") return 0;
  const num = Number(s);
  return Number.isFinite(num) ? num : 0;
}

function fmt(v) {
  const num = n(v);
  if (num === 0) return "-";
  const abs = Math.abs(num).toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `(${abs})` : abs;
}

function fmtPlain(v) {
  const num = n(v);
  return num.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// ═══════════════════════════════════════════════════════════════
// 5. DATA HELPERS
// ═══════════════════════════════════════════════════════════════
function parseRowData(raw) {
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

function sanitizeDate(val) {
  if (!val) return null;
  if (typeof val === "string" && val.includes("T")) return val.split("T")[0];
  if (val instanceof Date) return val.toISOString().split("T")[0];
  return val;
}

function getField(obj, ...keys) {
  if (!obj) return undefined;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}

// ═══════════════════════════════════════════════════════════════
// 6. API RESPONSE HELPERS
// ═══════════════════════════════════════════════════════════════
function apiOk(res, data, message) {
  return res.json({
    ok: true,
    data,
    ...(message ? { message } : {}),
  });
}

/**
 * code conventions:
 *   "INVALID_PARAM"    — ค่า input ไม่ถูกต้อง
 *   "NOT_FOUND"        — ไม่พบข้อมูล
 *   "VALIDATION_ERROR" — validation ไม่ผ่าน
 *   "DB_ERROR"         — database error
 *   "N8N_ERROR"        — n8n webhook error
 *   "QUEUE_INCOMPLETE" — queue ยังไม่ผ่าน review
 *   "TEMPLATE_NOT_FOUND" — ไม่พบ template DOCX
 *   "TEMPLATE_ERROR"   — template render failed
 *   "MISSING_DEP"      — ขาด npm dependency
 */
function apiErr(res, httpStatus, error, code, details) {
  return res.status(httpStatus).json({
    ok: false,
    error,
    ...(code    ? { code }    : {}),
    ...(details ? { details } : {}),
  });
}

// ═══════════════════════════════════════════════════════════════
// 7. FINANCIAL SUMMARY BUILDER
// ═══════════════════════════════════════════════════════════════
function emptySection() {
  return { items: [], total: { curr: 0, prev: 0 } };
}

function emptyFinancialSummary(fileId, financialYear) {
  return {
    file_id:        fileId        || null,
    financial_year: financialYear || null,
    company:  { name: "", tax_id: "", address: "", director1_name: "", director2_name: "" },
    cover:    null,
    assets: {
      current:     emptySection(),
      non_current: emptySection(),
      total:       { curr: 0, prev: 0 },
    },
    liabilities: {
      current:     emptySection(),
      non_current: emptySection(),
      total:       { curr: 0, prev: 0 },
    },
    equity:   emptySection(),
    income:   emptySection(),
    expenses: emptySection(),
    profit_loss: {
      net_profit_loss: { curr: 0, prev: 0 },
    },
    all_groups: [],
    checks: {
      balance_sheet_balanced: false,
      issues: [],
    },
  };
}

function buildFinancialSummary(sumLeadRows, groupMeta, cover, company, fileId) {
  const summary = emptyFinancialSummary(fileId, cover?.financial_year);
  summary.cover   = cover   || null;
  summary.company = company || summary.company;
  summary.all_groups = sumLeadRows || [];

  const groupLookup = new Map(
    (groupMeta || []).map((g) => [String(g.group_code).trim(), g])
  );

  const pushTo = {
    "assets.current":          (i) => summary.assets.current.items.push(i),
    "assets.non_current":      (i) => summary.assets.non_current.items.push(i),
    "liabilities.current":     (i) => summary.liabilities.current.items.push(i),
    "liabilities.non_current": (i) => summary.liabilities.non_current.items.push(i),
    "equity":                  (i) => summary.equity.items.push(i),
    "income":                  (i) => summary.income.items.push(i),
    "expenses":                (i) => summary.expenses.items.push(i),
  };

  for (const row of (sumLeadRows || [])) {
    const code    = String(row["Group"] || row["group_code"] || "").trim();
    const meta    = groupLookup.get(code);
    const label   = row["Group Name"] || row["group_name"] || meta?.group_name || code;
    const section = resolveSection(code, meta?.category);

    const curr = n(getField(row, "Sum of YP2", "sum_yp2", "YP2"));
    const prev = n(getField(row, "Sum of PY(Final)", "sum_py_final", "PY(Final)"));

    const item = { code, label, curr, prev, note_ref: row.note_ref || null };

    if (pushTo[section]) pushTo[section](item);
  }

  const sumT = (items) => ({
    curr: items.reduce((s, i) => s + i.curr, 0),
    prev: items.reduce((s, i) => s + i.prev, 0),
  });

  summary.assets.current.total     = sumT(summary.assets.current.items);
  summary.assets.non_current.total = sumT(summary.assets.non_current.items);
  summary.assets.total = {
    curr: summary.assets.current.total.curr + summary.assets.non_current.total.curr,
    prev: summary.assets.current.total.prev + summary.assets.non_current.total.prev,
  };

  summary.liabilities.current.total     = sumT(summary.liabilities.current.items);
  summary.liabilities.non_current.total = sumT(summary.liabilities.non_current.items);
  summary.liabilities.total = {
    curr: summary.liabilities.current.total.curr + summary.liabilities.non_current.total.curr,
    prev: summary.liabilities.current.total.prev + summary.liabilities.non_current.total.prev,
  };

  summary.equity.total   = sumT(summary.equity.items);
  summary.income.total   = sumT(summary.income.items);
  summary.expenses.total = sumT(summary.expenses.items);

  summary.profit_loss.net_profit_loss = {
    curr: summary.income.total.curr - summary.expenses.total.curr,
    prev: summary.income.total.prev - summary.expenses.total.prev,
  };

  const issues = [];
  const TOLERANCE = 0.02;

  const checkBalance = (label, assets, liab, eq) => {
    if (Math.abs(assets - (liab + eq)) > TOLERANCE) {
      issues.push(
        `${label}: สินทรัพย์ (${fmt(assets)}) ≠ หนี้สิน (${fmt(liab)}) + ทุน (${fmt(eq)})`
      );
    }
  };

  checkBalance("ปีปัจจุบัน",
    summary.assets.total.curr,
    summary.liabilities.total.curr,
    summary.equity.total.curr
  );
  checkBalance("ปีก่อน",
    summary.assets.total.prev,
    summary.liabilities.total.prev,
    summary.equity.total.prev
  );

  summary.checks = {
    balance_sheet_balanced: issues.length === 0,
    issues,
  };

  return summary;
}

// ═══════════════════════════════════════════════════════════════
// 8. EXPORTS
// ═══════════════════════════════════════════════════════════════
module.exports = {
  CATEGORY_TO_SECTION,
  GROUP_CODE_PREFIX_MAP,
  resolveSection,
  n,
  fmt,
  fmtPlain,
  parseRowData,
  sanitizeDate,
  getField,
  apiOk,
  apiErr,
  emptySection,
  emptyFinancialSummary,
  buildFinancialSummary,
};