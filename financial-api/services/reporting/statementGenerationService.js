"use strict";

const pool = require("../../db").promise();
const { resolveSection, n } = require("../../shared/types");
const {
  getStatementSnapshotMetadataField,
  serializeStatementSnapshotMetadata,
} = require("./statementSnapshotStorage");

const GENERATOR_VERSION = "2026-03-27.1";

function isTotalLikeValue(value) {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

  if (!normalized) return false;

  return [
    "รวมทั้งสิ้น",
    "รวม",
    "รวมย่อย",
    "total",
    "grandtotal",
    "subtotal",
  ].includes(normalized);
}

function isTotalLikeLine(line) {
  if (!line || typeof line !== "object") return false;
  return isTotalLikeValue(line.account_code) || isTotalLikeValue(line.account_name);
}

function resolveGroupCodeFromAccountCode(accountCode = "") {
  const code = String(accountCode || "").trim();
  if (!code) return null;

  if (code.startsWith("11") || code.startsWith("12") || code.startsWith("13")) return "A1";
  if (code.startsWith("14") || code.startsWith("15") || code.startsWith("16") || code.startsWith("17")) return "A2";
  if (code.startsWith("21") || code.startsWith("22") || code.startsWith("23")) return "L1";
  if (code.startsWith("24") || code.startsWith("25") || code.startsWith("26") || code.startsWith("27")) return "L2";
  if (code.startsWith("31") || code.startsWith("32") || code.startsWith("33")) return "O1";
  if (code.startsWith("41") || code.startsWith("42") || code.startsWith("43") || code.startsWith("44")) return "R1";
  if (/^[5-7]/.test(code)) return "E1";
  return null;
}

function createEmptySections() {
  return {
    "assets.current": [],
    "assets.non_current": [],
    "liabilities.current": [],
    "liabilities.non_current": [],
    equity: [],
    income: [],
    expenses: [],
    unknown: [],
  };
}

function normalizeStatementAmount(section, amount) {
  const numericAmount = Number(n(amount));
  if (
    section === "liabilities.current" ||
    section === "liabilities.non_current" ||
    section === "equity" ||
    section === "income"
  ) {
    return -numericAmount;
  }
  return numericAmount;
}

function mapSectionToStatement(section) {
  switch (section) {
    case "assets.current":
      return { statement_type: "BS_ASSET", section_code: "current_asset" };
    case "assets.non_current":
      return { statement_type: "BS_ASSET", section_code: "non_current_asset" };
    case "liabilities.current":
      return { statement_type: "BS_LIAB_EQUITY", section_code: "current_liability" };
    case "liabilities.non_current":
      return { statement_type: "BS_LIAB_EQUITY", section_code: "non_current_liability" };
    case "equity":
      return { statement_type: "BS_LIAB_EQUITY", section_code: "equity" };
    case "income":
      return { statement_type: "PL", section_code: "income" };
    case "expenses":
      return { statement_type: "PL", section_code: "expense" };
    default:
      return { statement_type: "UNKNOWN", section_code: "unknown" };
  }
}

function sumSection(items = []) {
  return {
    items,
    total: {
      curr: items.reduce((sum, item) => sum + Number(item.curr || 0), 0),
      prev: items.reduce((sum, item) => sum + Number(item.prev || 0), 0),
    },
  };
}

function buildSummaryFromBuckets(buckets, financialYear) {
  const assetsCurrent = sumSection(buckets["assets.current"]);
  const assetsNonCurrent = sumSection(buckets["assets.non_current"]);
  const liabilitiesCurrent = sumSection(buckets["liabilities.current"]);
  const liabilitiesNonCurrent = sumSection(buckets["liabilities.non_current"]);
  const equity = sumSection(buckets.equity);
  const income = sumSection(buckets.income);
  const expenses = sumSection(buckets.expenses);

  const totalAssetsCurr = assetsCurrent.total.curr + assetsNonCurrent.total.curr;
  const totalAssetsPrev = assetsCurrent.total.prev + assetsNonCurrent.total.prev;
  const totalLiabilitiesCurr = liabilitiesCurrent.total.curr + liabilitiesNonCurrent.total.curr;
  const totalLiabilitiesPrev = liabilitiesCurrent.total.prev + liabilitiesNonCurrent.total.prev;
  const totalEquityCurr = equity.total.curr;
  const totalEquityPrev = equity.total.prev;
  const netProfitCurr = income.total.curr - expenses.total.curr;
  const netProfitPrev = income.total.prev - expenses.total.prev;

  const issues = [];
  const balancedCurrent = Math.abs(totalAssetsCurr - (totalLiabilitiesCurr + totalEquityCurr)) < 1;
  const balancedPrevious = Math.abs(totalAssetsPrev - (totalLiabilitiesPrev + totalEquityPrev)) < 1;

  if (!balancedCurrent) {
    issues.push(
      `งบฐานะการเงินปีปัจจุบันไม่สมดุล: สินทรัพย์ ${totalAssetsCurr.toFixed(2)} != หนี้สิน+ทุน ${(totalLiabilitiesCurr + totalEquityCurr).toFixed(2)}`
    );
  }
  if (totalAssetsPrev || totalLiabilitiesPrev || totalEquityPrev) {
    if (!balancedPrevious) {
      issues.push(
        `งบฐานะการเงินปีเปรียบเทียบไม่สมดุล: สินทรัพย์ ${totalAssetsPrev.toFixed(2)} != หนี้สิน+ทุน ${(totalLiabilitiesPrev + totalEquityPrev).toFixed(2)}`
      );
    }
  }
  if (buckets.unknown.length) {
    issues.push(`มีรายการที่จัดหมวดไม่ได้ ${buckets.unknown.length} รายการ`);
  }

  return {
    financial_year: financialYear || null,
    assets: {
      current: assetsCurrent,
      non_current: assetsNonCurrent,
      total: { curr: totalAssetsCurr, prev: totalAssetsPrev },
      grand_total: { title: "รวมสินทรัพย์", curr: totalAssetsCurr, prev: totalAssetsPrev },
    },
    liabilities: {
      current: liabilitiesCurrent,
      non_current: liabilitiesNonCurrent,
      total: { curr: totalLiabilitiesCurr, prev: totalLiabilitiesPrev },
      grand_total: { title: "รวมหนี้สิน", curr: totalLiabilitiesCurr, prev: totalLiabilitiesPrev },
    },
    equity,
    income,
    expenses,
    profit_loss: {
      net_profit_loss: { curr: netProfitCurr, prev: netProfitPrev },
    },
    total_liabilities_equity: {
      title: "รวมหนี้สินและส่วนของผู้ถือหุ้น",
      curr: totalLiabilitiesCurr + totalEquityCurr,
      prev: totalLiabilitiesPrev + totalEquityPrev,
    },
    checks: {
      balance_sheet_balanced: balancedCurrent && (balancedPrevious || !(totalAssetsPrev || totalLiabilitiesPrev || totalEquityPrev)),
      issues,
    },
    unknown_groups: buckets.unknown,
  };
}

async function fetchAccountGroupMasterMap() {
  const [rows] = await pool.query(
    `SELECT group_code, group_name, category
     FROM account_groups`
  );

  const map = {};
  for (const row of rows || []) {
    map[String(row.group_code || "").trim()] = row;
  }
  return map;
}

async function getCanonicalTbSnapshotById(snapshotId) {
  const [[snapshot]] = await pool.query(
    `SELECT *
     FROM canonical_tb_snapshots
     WHERE id = ?
     LIMIT 1`,
    [Number(snapshotId)]
  );
  return snapshot || null;
}

async function getCanonicalTbLines(snapshotId) {
  const [rows] = await pool.query(
    `SELECT *
     FROM canonical_tb_lines
     WHERE snapshot_id = ?
     ORDER BY line_no ASC, id ASC`,
    [Number(snapshotId)]
  );
  return rows || [];
}

async function findWorkspaceCanonicalTbSnapshot(workspaceId, basis) {
  const [[snapshot]] = await pool.query(
    `SELECT *
     FROM canonical_tb_snapshots
     WHERE workspace_id = ?
       AND basis = ?
     ORDER BY id DESC
     LIMIT 1`,
    [Number(workspaceId), String(basis)]
  );
  return snapshot || null;
}

function aggregateCanonicalTbLines(lines, masterMap, comparativeMap = new Map()) {
  const buckets = createEmptySections();
  const grouped = new Map();

  for (const line of lines || []) {
    if (isTotalLikeLine(line)) continue;

    const groupCode =
      String(line.group_code || "").trim() ||
      resolveGroupCodeFromAccountCode(line.account_code) ||
      null;
    if (!groupCode) {
      buckets.unknown.push({
        code: line.account_code || null,
        label: line.account_name || "Unknown account",
        curr: Number(n(line.normalized_balance)),
        prev: 0,
        note_ref: null,
      });
      continue;
    }

    const master = masterMap[groupCode] || {};
    const section = resolveSection(groupCode, master.category || null);
    const comparativeAmount = Number(comparativeMap.get(groupCode) || 0);
    const currentAmount = normalizeStatementAmount(section, line.normalized_balance);
    const label =
      String(line.group_name || "").trim() ||
      String(master.group_name || "").trim() ||
      String(line.account_name || "").trim() ||
      groupCode;

    if (!grouped.has(groupCode)) {
      grouped.set(groupCode, {
        section,
        code: groupCode,
        label,
        curr: 0,
        prev: normalizeStatementAmount(section, comparativeAmount),
        sourceRefs: [],
      });
    }

    const bucket = grouped.get(groupCode);
    bucket.curr += currentAmount;
    bucket.sourceRefs.push({
      canonical_tb_line_id: line.id,
      account_code: line.account_code || null,
      account_name: line.account_name || null,
    });
  }

  for (const bucket of grouped.values()) {
    const targetSection = buckets[bucket.section] ? bucket.section : "unknown";
    buckets[targetSection].push({
      code: bucket.code,
      label: bucket.label,
      curr: bucket.curr,
      prev: bucket.prev,
      note_ref: null,
      source_refs: bucket.sourceRefs,
    });
  }

  for (const key of Object.keys(buckets)) {
    buckets[key] = buckets[key].sort((a, b) => {
      const codeA = String(a.code || "");
      const codeB = String(b.code || "");
      return codeA.localeCompare(codeB, "th");
    });
  }

  return buckets;
}

function buildComparativeMap(lines) {
  const map = new Map();

  for (const line of lines || []) {
    if (isTotalLikeLine(line)) continue;

    const groupCode =
      String(line.group_code || "").trim() ||
      resolveGroupCodeFromAccountCode(line.account_code) ||
      null;
    if (!groupCode) continue;

    const nextAmount = Number(map.get(groupCode) || 0) + Number(n(line.normalized_balance));
    map.set(groupCode, nextAmount);
  }

  return map;
}

function flattenBucketsToStatementLines(buckets) {
  const statementLines = [];
  const sectionsInOrder = [
    "assets.current",
    "assets.non_current",
    "liabilities.current",
    "liabilities.non_current",
    "equity",
    "income",
    "expenses",
    "unknown",
  ];

  for (const section of sectionsInOrder) {
    for (const item of buckets[section] || []) {
      const mapped = mapSectionToStatement(section);
      statementLines.push({
        statement_type: mapped.statement_type,
        section_code: mapped.section_code,
        line_code: item.code || null,
        line_label: item.label || item.code || null,
        amount: Number(item.curr || 0),
        comparative_amount: Number(item.prev || 0),
        note_ref: item.note_ref || null,
        source_ref_json: item.source_refs ? { canonical_tb_lines: item.source_refs } : null,
      });
    }
  }

  return statementLines;
}

async function upsertGeneratedStatementSnapshot({
  workspaceId = null,
  sourceDocumentId = null,
  derivedFromTbSnapshotId,
  companyId,
  financialYear,
  snapshotKind,
  basis = "tb",
  status = "review_required",
  diagnostics = null,
  createdBy = null,
  approvedBy = null,
  approvedAt = null,
  lines = [],
}) {
  const metadataField = await getStatementSnapshotMetadataField();
  const serializedDiagnostics = serializeStatementSnapshotMetadata(diagnostics);
  const [[existing]] = await pool.query(
    `SELECT id
     FROM statement_snapshots
     WHERE derived_from_tb_snapshot_id = ?
       AND snapshot_kind = ?
     ORDER BY id DESC
     LIMIT 1`,
    [Number(derivedFromTbSnapshotId), String(snapshotKind)]
  );

  let snapshotId = existing?.id || null;
  if (!snapshotId) {
    const insertColumns = [
      "workspace_id",
      "source_document_id",
      "derived_from_tb_snapshot_id",
      "company_id",
      "financial_year",
      "snapshot_kind",
      "basis",
      "status",
      ...(metadataField ? [metadataField] : []),
      "created_by",
      "approved_by",
      "approved_at",
    ];
    const insertValues = [
      workspaceId || null,
      sourceDocumentId || null,
      Number(derivedFromTbSnapshotId),
      Number(companyId),
      Number(financialYear),
      snapshotKind,
      basis,
      status,
      ...(metadataField ? [serializedDiagnostics] : []),
      createdBy || null,
      approvedBy || null,
      approvedAt || null,
    ];
    const placeholders = insertColumns.map(() => "?").join(", ");

    const [result] = await pool.query(
      `INSERT INTO statement_snapshots
        (${insertColumns.join(", ")})
       VALUES (${placeholders})`,
      insertValues
    );
    snapshotId = result.insertId;
  } else {
    const updateSets = [
      "workspace_id = ?",
      "source_document_id = ?",
      "company_id = ?",
      "financial_year = ?",
      "snapshot_kind = ?",
      "basis = ?",
      "status = ?",
      ...(metadataField ? [`${metadataField} = ?`] : []),
      "approved_by = ?",
      "approved_at = ?",
    ];
    const updateValues = [
      workspaceId || null,
      sourceDocumentId || null,
      Number(companyId),
      Number(financialYear),
      snapshotKind,
      basis,
      status,
      ...(metadataField ? [serializedDiagnostics] : []),
      approvedBy || null,
      approvedAt || null,
      snapshotId,
    ];
    await pool.query(
      `UPDATE statement_snapshots
       SET ${updateSets.join(",\n           ")}
       WHERE id = ?`,
      updateValues
    );
    await pool.query(`DELETE FROM statement_snapshot_lines WHERE snapshot_id = ?`, [snapshotId]);
  }

  for (const line of lines) {
    await pool.query(
      `INSERT INTO statement_snapshot_lines
        (snapshot_id, statement_type, section_code, line_code, line_label, amount, comparative_amount, note_ref, source_ref_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        snapshotId,
        line.statement_type || "UNKNOWN",
        line.section_code || null,
        line.line_code || null,
        line.line_label || line.line_code || "Unknown line",
        line.amount != null ? Number(line.amount) : 0,
        line.comparative_amount != null ? Number(line.comparative_amount) : null,
        line.note_ref || null,
        line.source_ref_json ? JSON.stringify(line.source_ref_json) : null,
      ]
    );
  }

  return snapshotId;
}

async function generateStatementSnapshotFromCanonicalTb({
  tbSnapshotId,
  comparativeTbSnapshotId = null,
  snapshotKind = "current",
  status = "review_required",
  requestedBy = null,
}) {
  const tbSnapshot = await getCanonicalTbSnapshotById(tbSnapshotId);
  if (!tbSnapshot) {
    const err = new Error("canonical tb snapshot not found");
    err.status = 404;
    err.code = "CANONICAL_TB_SNAPSHOT_NOT_FOUND";
    throw err;
  }

  const lines = await getCanonicalTbLines(tbSnapshot.id);
  if (!lines.length) {
    const err = new Error("canonical tb snapshot has no lines");
    err.status = 422;
    err.code = "CANONICAL_TB_LINES_EMPTY";
    throw err;
  }

  let comparativeSnapshot = null;
  let comparativeLines = [];
  if (comparativeTbSnapshotId) {
    comparativeSnapshot = await getCanonicalTbSnapshotById(comparativeTbSnapshotId);
    if (comparativeSnapshot?.id) {
      comparativeLines = await getCanonicalTbLines(comparativeSnapshot.id);
    }
  }

  const masterMap = await fetchAccountGroupMasterMap();
  const comparativeMap = buildComparativeMap(comparativeLines);
  const buckets = aggregateCanonicalTbLines(lines, masterMap, comparativeMap);
  const statementLines = flattenBucketsToStatementLines(buckets);
  const summary = buildSummaryFromBuckets(buckets, tbSnapshot.financial_year);

  const approvedAt = status === "approved" ? new Date() : null;
  const approvedBy = status === "approved" ? requestedBy || null : null;
  const snapshotId = await upsertGeneratedStatementSnapshot({
    workspaceId: tbSnapshot.workspace_id || null,
    sourceDocumentId: tbSnapshot.source_document_id || null,
    derivedFromTbSnapshotId: tbSnapshot.id,
    companyId: tbSnapshot.company_id,
    financialYear: tbSnapshot.financial_year,
    snapshotKind,
    basis: "tb",
    status,
    diagnostics: {
      generator_version: GENERATOR_VERSION,
      canonical_tb_snapshot_id: tbSnapshot.id,
      comparative_tb_snapshot_id: comparativeSnapshot?.id || null,
      comparative_financial_year: comparativeSnapshot?.financial_year || null,
      line_count: statementLines.length,
      unknown_count: buckets.unknown.length,
    },
    createdBy: requestedBy,
    approvedBy,
    approvedAt,
    lines: statementLines,
  });

  if (tbSnapshot.workspace_id && snapshotKind === "current") {
    await pool.query(
      `UPDATE reporting_workspaces
       SET current_statement_snapshot_id = ?, updated_by = ?
       WHERE id = ?`,
      [snapshotId, requestedBy || null, tbSnapshot.workspace_id]
    );
  }

  if (tbSnapshot.workspace_id && snapshotKind === "prior" && status === "approved") {
    await pool.query(
      `UPDATE reporting_workspaces
       SET approved_prior_snapshot_id = ?, updated_by = ?
       WHERE id = ?`,
      [snapshotId, requestedBy || null, tbSnapshot.workspace_id]
    );
  }

  return {
    snapshotId,
    summary,
    lineCount: statementLines.length,
    unknownCount: buckets.unknown.length,
    sourceTbSnapshotId: tbSnapshot.id,
    comparativeTbSnapshotId: comparativeSnapshot?.id || null,
    status,
    snapshotKind,
  };
}

async function generateWorkspaceStatements(
  workspaceId,
  {
    scope = "all",
    requestedBy = null,
    currentStatus = "review_required",
    priorStatus = "review_required",
  } = {}
) {
  const normalizedScope = String(scope || "all").toLowerCase();
  const includeCurrent = normalizedScope === "all" || normalizedScope === "current";
  const includePrior = normalizedScope === "all" || normalizedScope === "prior";

  const currentTb = includeCurrent ? await findWorkspaceCanonicalTbSnapshot(workspaceId, "current") : null;
  const priorTb = (includeCurrent || includePrior) ? await findWorkspaceCanonicalTbSnapshot(workspaceId, "prior") : null;

  const result = {
    workspaceId: Number(workspaceId),
    current: null,
    prior: null,
  };

  if (includeCurrent && currentTb?.id) {
    result.current = await generateStatementSnapshotFromCanonicalTb({
      tbSnapshotId: currentTb.id,
      comparativeTbSnapshotId: priorTb?.id || null,
      snapshotKind: "current",
      status: currentStatus,
      requestedBy,
    });
  }

  if (includePrior && priorTb?.id) {
    result.prior = await generateStatementSnapshotFromCanonicalTb({
      tbSnapshotId: priorTb.id,
      comparativeTbSnapshotId: null,
      snapshotKind: "prior",
      status: priorStatus,
      requestedBy,
    });
  }

  return result;
}

async function getStatementSnapshotById(snapshotId) {
  const [[snapshot]] = await pool.query(
    `SELECT *
     FROM statement_snapshots
     WHERE id = ?
     LIMIT 1`,
    [Number(snapshotId)]
  );
  if (!snapshot) return null;

  const [lines] = await pool.query(
    `SELECT *
     FROM statement_snapshot_lines
     WHERE snapshot_id = ?
     ORDER BY statement_type ASC, section_code ASC, line_code ASC, id ASC`,
    [Number(snapshotId)]
  );

  return {
    ...snapshot,
    lines,
  };
}

module.exports = {
  GENERATOR_VERSION,
  generateStatementSnapshotFromCanonicalTb,
  generateWorkspaceStatements,
  getStatementSnapshotById,
};
