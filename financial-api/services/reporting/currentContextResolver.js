"use strict";

const pool = require("../../db").promise();
const {
  ensureSmeCompanyForCustomer,
} = require("./fsPipelineService");
const {
  findWorkspaceByLegacyExcelFileId,
  bootstrapWorkspaceFromLegacyExcelFile,
  getWorkspaceById,
  getWorkspaceReadiness,
} = require("./reportingWorkspaceService");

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

function buildLegacyCompanyName(customer) {
  if (!customer) return "";
  const parts = [customer.prefix, customer.name, customer.surname]
    .map((value) => String(value || "").trim())
    .filter(Boolean);
  if (parts.length) return parts.join(" ");
  return String(customer.short_name || customer.company_name || "").trim();
}

function buildWorkspaceCode(companyId, financialYear) {
  return `WS-${companyId}-${financialYear}`;
}

function pickSourceDocumentByIdOrRole(readiness, fieldName, allowedRoles = []) {
  const sourceDocuments = Array.isArray(readiness?.sourceDocuments) ? readiness.sourceDocuments : [];
  const directId = Number(readiness?.workspace?.[fieldName] || 0) || null;

  if (directId) {
    const direct = sourceDocuments.find((item) => Number(item.id) === directId);
    if (direct) return direct;
  }

  return sourceDocuments.find((item) => allowedRoles.includes(String(item.source_role || ""))) || null;
}

async function fetchLegacyFile(fileId) {
  const [[row]] = await pool.query(
    `SELECT id, customer_id, financial_year, original_name, storage_path
     FROM excel_files
     WHERE id = ?
     LIMIT 1`,
    [Number(fileId)]
  ).catch(() => [[]]);

  return row || null;
}

async function fetchLegacyCover(fileId) {
  const [[row]] = await pool.query(
    `SELECT *
     FROM document_cover
     WHERE excel_file_id = ?
     LIMIT 1`,
    [Number(fileId)]
  ).catch(() => [[]]);

  return row || null;
}

async function fetchLegacyCustomer(customerId) {
  const id = Number(customerId || 0) || null;
  if (!id) return null;

  const [[row]] = await pool.query(
    `SELECT
        id,
        customer_code,
        prefix,
        name,
        surname,
        short_name,
        company_name,
        tax_id,
        address,
        subdistrict,
        district,
        province,
        zipcode,
        director1_name,
        director2_name,
        entity_type,
        business_type,
        contact_name,
        email
     FROM customers
     WHERE id = ?
     LIMIT 1`,
    [id]
  ).catch(() => [[]]);

  return row || null;
}

async function canonicalizeMixedCompanyId(mixedId, { legacyCustomerId = null } = {}) {
  const numericId = Number(mixedId || 0) || null;
  if (!numericId) return null;

  if (legacyCustomerId && numericId === Number(legacyCustomerId)) {
    const mapped = await ensureSmeCompanyForCustomer(numericId);
    return mapped?.smeCompanyId || null;
  }

  const [[smeCompany]] = await pool.query(
    `SELECT id
     FROM sme_company
     WHERE id = ?
     LIMIT 1`,
    [numericId]
  ).catch(() => [[]]);
  if (smeCompany?.id) return Number(smeCompany.id);

  const [[customer]] = await pool.query(
    `SELECT id
     FROM customers
     WHERE id = ?
     LIMIT 1`,
    [numericId]
  ).catch(() => [[]]);
  if (customer?.id) {
    const mapped = await ensureSmeCompanyForCustomer(customer.id);
    return mapped?.smeCompanyId || null;
  }

  return null;
}

async function doesSmeCompanyExist(companyId) {
  const numericId = Number(companyId || 0) || null;
  if (!numericId) return false;

  const [[row]] = await pool.query(
    `SELECT id
     FROM sme_company
     WHERE id = ?
     LIMIT 1`,
    [numericId]
  ).catch(() => [[]]);

  return Boolean(row?.id);
}

async function repairWorkspaceCanonicalCompany({
  workspace,
  canonicalCompanyId,
  createdBy = null,
} = {}) {
  const workspaceId = Number(workspace?.id || 0) || null;
  const targetCompanyId = Number(canonicalCompanyId || 0) || null;
  const financialYear = normalizeFinancialYear(workspace?.financial_year);
  const currentCompanyId = Number(workspace?.company_id || 0) || null;

  if (!workspaceId || !targetCompanyId || !financialYear) {
    return workspace || null;
  }

  const currentCompanyExists = await doesSmeCompanyExist(currentCompanyId);
  if (currentCompanyId === targetCompanyId && currentCompanyExists) {
    return workspace;
  }

  const workspaceCode = buildWorkspaceCode(targetCompanyId, financialYear);
  const [[conflict]] = await pool.query(
    `SELECT id
     FROM reporting_workspaces
     WHERE company_id = ?
       AND financial_year = ?
       AND id <> ?
     ORDER BY id DESC
     LIMIT 1`,
    [targetCompanyId, financialYear, workspaceId]
  ).catch(() => [[]]);

  if (conflict?.id) {
    return workspace;
  }

  await pool.query(
    `UPDATE reporting_workspaces
     SET company_id = ?, workspace_code = ?, updated_by = ?
     WHERE id = ?`,
    [targetCompanyId, workspaceCode, createdBy || null, workspaceId]
  );

  await pool.query(
    `UPDATE source_documents
     SET company_id = ?
     WHERE workspace_id = ?
       AND company_id <> ?`,
    [targetCompanyId, workspaceId, targetCompanyId]
  );

  await pool.query(
    `UPDATE canonical_tb_snapshots
     SET company_id = ?
     WHERE workspace_id = ?
       AND company_id <> ?`,
    [targetCompanyId, workspaceId, targetCompanyId]
  ).catch(() => []);

  await pool.query(
    `UPDATE statement_snapshots
     SET company_id = ?
     WHERE workspace_id = ?
       AND company_id <> ?`,
    [targetCompanyId, workspaceId, targetCompanyId]
  ).catch(() => []);

  return getWorkspaceById(workspaceId);
}

async function findSuggestedLegacyCompareFile({
  currentFileId = null,
  financialYear = null,
  legacyCustomerId = null,
} = {}) {
  const normalizedCurrentFileId = Number(currentFileId || 0) || null;
  const normalizedFinancialYear = normalizeFinancialYear(financialYear);
  const normalizedLegacyCustomerId = Number(legacyCustomerId || 0) || null;

  if (!normalizedCurrentFileId || !normalizedFinancialYear) return null;

  const [rows] = await pool.query(
    `SELECT
        ef.id,
        ef.customer_id,
        ef.financial_year,
        ef.original_name,
        dc.financial_year AS cover_financial_year,
        dc.sme_company_id AS cover_customer_id
     FROM excel_files ef
     LEFT JOIN document_cover dc ON dc.excel_file_id = ef.id
     WHERE ef.id <> ?
       AND (? IS NULL OR ef.customer_id = ? OR dc.sme_company_id = ?)
     ORDER BY ef.id DESC
     LIMIT 500`,
    [
      normalizedCurrentFileId,
      normalizedLegacyCustomerId,
      normalizedLegacyCustomerId,
      normalizedLegacyCustomerId,
    ]
  ).catch(() => [[]]);

  const expectedYear = normalizedFinancialYear - 1;
  const normalizedRows = (rows || []).map((row) => ({
    id: Number(row.id || 0) || null,
    original_name: row.original_name || "",
    financial_year:
      normalizeFinancialYear(row.financial_year) ??
      normalizeFinancialYear(row.cover_financial_year) ??
      parseFinancialYearFromFilename(row.original_name) ??
      null,
    legacy_customer_id:
      Number(row.customer_id || row.cover_customer_id || 0) || null,
  }));

  const sameCustomerMatch = normalizedRows.find((row) => (
    row.id &&
    row.financial_year === expectedYear &&
    normalizedLegacyCustomerId &&
    row.legacy_customer_id === normalizedLegacyCustomerId
  ));
  if (sameCustomerMatch) {
    return {
      ...sameCustomerMatch,
      match_strategy: "same_customer_previous_year",
    };
  }

  const yearOnlyMatch = normalizedRows.find((row) => (
    row.id &&
    row.financial_year === expectedYear
  ));
  if (yearOnlyMatch) {
    return {
      ...yearOnlyMatch,
      match_strategy: "previous_year_only",
    };
  }

  return null;
}

async function resolveCurrentContext({
  legacyExcelFileId = null,
  workspaceId = null,
  companyId = null,
  financialYear = null,
  allowBootstrap = true,
  createdBy = null,
} = {}) {
  const normalizedLegacyExcelFileId = Number(legacyExcelFileId || 0) || null;
  const normalizedWorkspaceId = Number(workspaceId || 0) || null;

  let file = normalizedLegacyExcelFileId ? await fetchLegacyFile(normalizedLegacyExcelFileId) : null;
  let cover = normalizedLegacyExcelFileId ? await fetchLegacyCover(normalizedLegacyExcelFileId) : null;
  const legacyCustomerId =
    Number(file?.customer_id || cover?.sme_company_id || 0) || null;
  const legacyCustomer = await fetchLegacyCustomer(legacyCustomerId);

  let workspace = null;
  if (normalizedWorkspaceId) {
    workspace = await getWorkspaceById(normalizedWorkspaceId);
  } else if (normalizedLegacyExcelFileId) {
    workspace = await findWorkspaceByLegacyExcelFileId(normalizedLegacyExcelFileId);
  }

  let resolvedCompanyId =
    await canonicalizeMixedCompanyId(workspace?.company_id, { legacyCustomerId }) ||
    await canonicalizeMixedCompanyId(companyId, { legacyCustomerId }) ||
    (legacyCustomerId ? (await ensureSmeCompanyForCustomer(legacyCustomerId))?.smeCompanyId : null) ||
    null;

  let resolvedFinancialYear =
    normalizeFinancialYear(workspace?.financial_year) ??
    normalizeFinancialYear(financialYear) ??
    normalizeFinancialYear(file?.financial_year) ??
    normalizeFinancialYear(cover?.financial_year) ??
    parseFinancialYearFromFilename(file?.original_name) ??
    null;

  if (!workspace && allowBootstrap && normalizedLegacyExcelFileId && resolvedCompanyId && resolvedFinancialYear) {
    const bootstrapped = await bootstrapWorkspaceFromLegacyExcelFile({
      legacyExcelFileId: normalizedLegacyExcelFileId,
      companyId: resolvedCompanyId,
      financialYear: resolvedFinancialYear,
      createdBy,
    });
    workspace = bootstrapped?.workspace || null;
  }

  if (workspace?.id && resolvedCompanyId) {
    workspace = await repairWorkspaceCanonicalCompany({
      workspace,
      canonicalCompanyId: resolvedCompanyId,
      createdBy,
    });
  }

  const workspaceReadiness = workspace?.id ? await getWorkspaceReadiness(workspace.id) : null;
  if (workspaceReadiness?.workspace) {
    workspace = workspaceReadiness.workspace;
    resolvedCompanyId = Number(workspace.company_id || 0) || resolvedCompanyId || null;
    resolvedFinancialYear =
      normalizeFinancialYear(workspace.financial_year) ??
      resolvedFinancialYear;
  }

  const currentSourceDocument = pickSourceDocumentByIdOrRole(
    workspaceReadiness,
    "current_source_document_id",
    ["current_tb_excel"]
  );
  const priorSourceDocument = pickSourceDocumentByIdOrRole(
    workspaceReadiness,
    "prior_source_document_id",
    ["prev_tb_excel", "prev_tb_xlsx", "prev_fs_xlsx", "prev_fs_pdf"]
  );

  return {
    legacyExcelFileId: normalizedLegacyExcelFileId,
    workspaceId: workspace?.id || normalizedWorkspaceId || null,
    file,
    cover,
    legacyCustomer,
    legacyCustomerId,
    companyId: resolvedCompanyId,
    financialYear: resolvedFinancialYear,
    workspace,
    workspaceReadiness,
    sourceDocuments: workspaceReadiness?.sourceDocuments || [],
    currentSourceDocument: currentSourceDocument || null,
    priorSourceDocument: priorSourceDocument || null,
    companyName: buildLegacyCompanyName(legacyCustomer),
  };
}

module.exports = {
  normalizeFinancialYear,
  parseFinancialYearFromFilename,
  buildLegacyCompanyName,
  findSuggestedLegacyCompareFile,
  resolveCurrentContext,
};
