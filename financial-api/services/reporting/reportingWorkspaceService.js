const fs = require("fs");
const path = require("path");

const pool = require("../../db").promise();
const {
  ensureSmeCompanyForCustomer,
  createImportJob,
  PIPELINE_UPLOAD_DIR,
  ensureUploadDir,
  registerSourceFile,
} = require("./fsPipelineService");
const {
  classifySourceFile,
  inferSourceKind,
  mergeMetadataWithClassification,
} = require("./sourceDocumentClassifier");

function normalizeStatus(status) {
  const allowed = new Set(["draft", "ready_for_grouping", "grouping_in_review", "ready_for_statement", "ready_for_prior", "ready_for_notes", "approved", "archived"]);
  const value = String(status || "draft").trim().toLowerCase();
  return allowed.has(value) ? value : "draft";
}

function buildWorkspaceCode(companyId, financialYear) {
  return `WS-${companyId}-${financialYear}`;
}

function resolveWorkspaceFieldForSourceRole(sourceRole) {
  const role = String(sourceRole || "").trim().toLowerCase();
  if (!role) return null;
  if (role === "current_tb_excel") return "current_source_document_id";
  if (role.startsWith("prev_")) return "prior_source_document_id";
  if (role === "cover_template_docx") return "cover_template_document_id";
  if (role === "auditor_report_template_docx") return "auditor_template_document_id";
  if (role === "notes_template_docx") return "notes_template_document_id";
  return null;
}

function parseJsonColumn(value) {
  if (value == null) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function hydrateSourceDocument(row) {
  if (!row) return row;
  return {
    ...row,
    metadata_json: parseJsonColumn(row.metadata_json),
  };
}

function extractPossibleYears(value) {
  const raw = String(value || "");
  const matches = raw.match(/(?:25\d{2}|20\d{2}|\b6[0-9]\b|\b5[0-9]\b)/g) || [];
  const years = new Set();

  for (const match of matches) {
    const year = Number(match);
    if (!Number.isFinite(year)) continue;
    if (year >= 2500) {
      years.add(year);
      continue;
    }
    if (year >= 2000) {
      years.add(year + 543);
      continue;
    }
    if (year >= 50 && year <= 99) {
      years.add(2500 + year);
    }
  }

  return Array.from(years).sort((a, b) => a - b);
}

function pickFinancialYear(years = []) {
  const currentBeYear = new Date().getFullYear() + 543;
  const candidates = Array.from(
    new Set(
      (years || [])
        .map((value) => Number(value))
        .filter((value) => Number.isFinite(value) && value >= 2500 && value <= currentBeYear + 2)
    )
  ).sort((a, b) => b - a);

  return candidates[0] || null;
}

function normalizeCompanyNameForMatch(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .replace(/[0-9๐-๙]/g, "")
    .replace(/[()_.\-,'"`]/g, "")
    .replace(/\s+/g, "");
}

function extractCompanyNameFromFilename(originalName) {
  let baseName = path.basename(String(originalName || ""), path.extname(String(originalName || "")));
  baseName = baseName.replace(/^\s*\d+\s*\.\s*/, "").trim();

  const markers = [
    /(?:^|\s)(?:1\.)?\s*ปก.*$/i,
    /(?:^|\s)(?:2\.)?\s*รายงานผู้สอบ.*$/i,
    /(?:^|\s)(?:4\.)?\s*หมายเหตุ.*$/i,
    /(?:^|\s)(?:3\.)?\s*งบการเงิน.*$/i,
    /\s*งบการเงิน.*$/i,
    /\s*งบ.*$/i,
    /\s*รายงาน.*$/i,
    /\s*หมายเหตุ.*$/i,
    /\s*note.*$/i,
  ];

  for (const marker of markers) {
    baseName = baseName.replace(marker, "").trim();
  }

  baseName = baseName.replace(/\s*[1-4]\.\s*$/g, "").trim();

  return baseName.trim();
}

function guessMimeTypeFromFileName(fileName) {
  const ext = String(path.extname(fileName || "") || "").toLowerCase();
  if (ext === ".xlsx") return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if (ext === ".xlsm") return "application/vnd.ms-excel.sheet.macroEnabled.12";
  if (ext === ".xls") return "application/vnd.ms-excel";
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".docx") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (ext === ".doc") return "application/msword";
  return null;
}

function buildPipelineUploadFilename(originalName) {
  const ext = path.extname(originalName || "");
  const safeBase = path
    .basename(originalName || "upload", ext)
    .replace(/[^\wก-๙.-]+/g, "_")
    .slice(0, 120);
  return `${Date.now()}_${safeBase || "upload"}${ext}`;
}

async function listCompanyDirectory() {
  const [rows] = await pool.query(
    `SELECT id, company_name, tax_id
     FROM sme_company
     ORDER BY id ASC`
  );

  return rows.map((row) => ({
    ...row,
    normalized_name: normalizeCompanyNameForMatch(row.company_name),
  }));
}

function matchCompanyByName(companyName, companyDirectory = []) {
  const target = normalizeCompanyNameForMatch(companyName);
  if (!target) return null;

  const exactMatches = companyDirectory.filter((item) => item.normalized_name === target);
  if (exactMatches.length === 1) return exactMatches[0];

  const containsMatches = companyDirectory
    .filter(
      (item) =>
        item.normalized_name &&
        (item.normalized_name.includes(target) || target.includes(item.normalized_name))
    )
    .sort((a, b) => Math.abs(a.normalized_name.length - target.length) - Math.abs(b.normalized_name.length - target.length));

  return containsMatches[0] || null;
}

async function findLatestWorkspaceByCompanyYear(companyId, financialYear) {
  if (!companyId || !financialYear) return null;
  const [[row]] = await pool.query(
    `SELECT id
     FROM reporting_workspaces
     WHERE company_id = ? AND financial_year = ?
     ORDER BY id DESC
     LIMIT 1`,
    [Number(companyId), Number(financialYear)]
  );
  return row || null;
}

async function findExistingLegacySourceFile({
  companyId,
  financialYear,
  fileRole,
  originalName,
}) {
  const [[row]] = await pool.query(
    `SELECT id
     FROM fs_source_files
     WHERE company_id = ?
       AND financial_year = ?
       AND file_role = ?
       AND original_name = ?
     ORDER BY id DESC
     LIMIT 1`,
    [Number(companyId), Number(financialYear), String(fileRole), String(originalName)]
  );
  return row || null;
}

async function findExistingSourceDocumentByLegacySource({
  legacyFsSourceFileId,
  workspaceId = null,
}) {
  const [[row]] = await pool.query(
    `SELECT id
     FROM source_documents
     WHERE legacy_fs_source_file_id = ?
       AND ${workspaceId ? "workspace_id = ?" : "workspace_id IS NULL"}
     ORDER BY id DESC
     LIMIT 1`,
    workspaceId ? [Number(legacyFsSourceFileId), Number(workspaceId)] : [Number(legacyFsSourceFileId)]
  );
  return row || null;
}

async function listWorkspaces({ companyId, financialYear, status, limit = 100 }) {
  const where = [];
  const params = [];

  if (companyId) {
    where.push("w.company_id = ?");
    params.push(Number(companyId));
  }
  if (financialYear) {
    where.push("w.financial_year = ?");
    params.push(Number(financialYear));
  }
  if (status) {
    where.push("w.status = ?");
    params.push(normalizeStatus(status));
  }

  params.push(Math.max(1, Math.min(500, Number(limit || 100))));

  const [rows] = await pool.query(
    `SELECT
        w.*,
        sc.company_name AS company_name,
        sc.tax_id AS company_tax_id
     FROM reporting_workspaces w
     LEFT JOIN sme_company sc ON sc.id = w.company_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY w.id DESC
     LIMIT ?`,
    params
  );
  return rows;
}

async function getWorkspaceById(id) {
  const [[row]] = await pool.query(
    `SELECT
        w.*,
        sc.company_name AS company_name,
        sc.tax_id AS company_tax_id
     FROM reporting_workspaces w
     LEFT JOIN sme_company sc ON sc.id = w.company_id
     WHERE w.id = ?
     LIMIT 1`,
    [Number(id)]
  );
  return row || null;
}

async function createWorkspace({
  workspaceName,
  companyId,
  financialYear,
  periodEnd,
  createdBy,
  currentLegacyExcelFileId = null,
}) {
  if (!companyId) {
    const err = new Error("company_id is required");
    err.status = 422;
    err.code = "MISSING_COMPANY_ID";
    throw err;
  }
  if (!financialYear) {
    const err = new Error("financial_year is required");
    err.status = 422;
    err.code = "MISSING_FINANCIAL_YEAR";
    throw err;
  }

  const workspaceCode = buildWorkspaceCode(companyId, financialYear);
  const [result] = await pool.query(
    `INSERT INTO reporting_workspaces
      (workspace_code, workspace_name, company_id, financial_year, period_end, status, created_by, updated_by)
     VALUES (?, ?, ?, ?, ?, 'draft', ?, ?)`,
    [
      workspaceCode,
      workspaceName || null,
      Number(companyId),
      Number(financialYear),
      periodEnd || null,
      createdBy || null,
      createdBy || null,
    ]
  );

  const workspaceId = result.insertId;

  if (currentLegacyExcelFileId) {
    await registerSourceDocument({
      workspaceId,
      companyId,
      financialYear,
      sourceRole: "current_tb_excel",
      sourceKind: "excel_workbook",
      originalName: null,
      parserStatus: "uploaded",
      legacyExcelFileId: currentLegacyExcelFileId,
      createdBy,
    });
  }

  return getWorkspaceById(workspaceId);
}

async function registerSourceDocument({
  workspaceId = null,
  companyId,
  financialYear,
  sourceRole,
  sourceKind,
  originalName = null,
  storagePath = null,
  mimeType = null,
  parserStatus = "uploaded",
  reviewStatus = "pending",
  legacyExcelFileId = null,
  legacyFsSourceFileId = null,
  metadata = null,
  createdBy = null,
}) {
  if (!companyId) {
    const err = new Error("company_id is required");
    err.status = 422;
    err.code = "MISSING_COMPANY_ID";
    throw err;
  }
  if (!financialYear) {
    const err = new Error("financial_year is required");
    err.status = 422;
    err.code = "MISSING_FINANCIAL_YEAR";
    throw err;
  }

  let effectiveSourceRole = sourceRole ? String(sourceRole) : null;
  let effectiveSourceKind = sourceKind ? String(sourceKind) : null;
  let effectiveMetadata =
    metadata && typeof metadata === "object" && !Array.isArray(metadata) ? { ...metadata } : {};

  if (storagePath || originalName) {
    try {
      const classification = await classifySourceFile({
        filePath: storagePath || null,
        originalName: originalName || null,
        mimeType: mimeType || null,
        explicitSourceRole: effectiveSourceRole,
      });
      effectiveMetadata = mergeMetadataWithClassification(effectiveMetadata, classification);
      if (!effectiveSourceKind) {
        effectiveSourceKind =
          classification.source_kind ||
          inferSourceKind({ filePath: storagePath || null, mimeType, originalName });
      }
      if (!effectiveSourceRole && classification.compatibility_source_role) {
        effectiveSourceRole = classification.compatibility_source_role;
      }
    } catch (classificationErr) {
      effectiveMetadata = {
        ...effectiveMetadata,
        source_classification_error: classificationErr.message,
      };
    }
  }

  if (!effectiveSourceRole || !effectiveSourceKind) {
    const err = new Error("source_role and source_kind are required");
    err.status = 422;
    err.code = "MISSING_SOURCE_ROLE";
    throw err;
  }

  const [result] = await pool.query(
    `INSERT INTO source_documents
      (workspace_id, company_id, financial_year, source_role, source_kind, original_name, storage_path, mime_type,
       parser_status, review_status, legacy_excel_file_id, legacy_fs_source_file_id, metadata_json, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      workspaceId || null,
      Number(companyId),
      Number(financialYear),
      String(effectiveSourceRole),
      String(effectiveSourceKind),
      originalName || null,
      storagePath || null,
      mimeType || null,
      parserStatus || "uploaded",
      reviewStatus || "pending",
      legacyExcelFileId || null,
      legacyFsSourceFileId || null,
      effectiveMetadata ? JSON.stringify(effectiveMetadata) : null,
      createdBy || null,
    ]
  );

  const sourceDocument = await getSourceDocumentById(result.insertId);
  const workspaceField = workspaceId ? resolveWorkspaceFieldForSourceRole(sourceDocument?.source_role) : null;

  if (workspaceId && workspaceField) {
    await pool.query(
      `UPDATE reporting_workspaces
       SET ${workspaceField} = ?, updated_by = ?
       WHERE id = ?`,
      [result.insertId, createdBy || null, Number(workspaceId)]
    );
  }

  return sourceDocument;
}

async function getSourceDocumentById(id) {
  const [[row]] = await pool.query(
    `SELECT sd.*
     FROM source_documents sd
     WHERE sd.id = ?
     LIMIT 1`,
    [Number(id)]
  );
  return hydrateSourceDocument(row || null);
}

async function listWorkspaceSourceDocuments(workspaceId) {
  const [rows] = await pool.query(
    `SELECT *
     FROM source_documents
     WHERE workspace_id = ?
     ORDER BY id DESC`,
    [Number(workspaceId)]
  );
  return rows.map(hydrateSourceDocument);
}

async function reclassifySourceDocument(sourceDocumentId) {
  const sourceDocument = await getSourceDocumentById(sourceDocumentId);
  if (!sourceDocument) {
    const err = new Error("Source document not found");
    err.status = 404;
    err.code = "SOURCE_DOCUMENT_NOT_FOUND";
    throw err;
  }

  const classification = await classifySourceFile({
    filePath: sourceDocument.storage_path || null,
    originalName: sourceDocument.original_name || null,
    mimeType: sourceDocument.mime_type || null,
    explicitSourceRole: sourceDocument.source_role || null,
  });

  const nextMetadata = mergeMetadataWithClassification(sourceDocument.metadata_json, classification);
  await pool.query(
    `UPDATE source_documents
     SET metadata_json = ?
     WHERE id = ?`,
    [JSON.stringify(nextMetadata), Number(sourceDocumentId)]
  );

  return getSourceDocumentById(sourceDocumentId);
}

async function attachWorkspaceSource(workspaceId, {
  sourceDocumentId,
  fieldName,
  updatedBy,
}) {
  const allowed = new Set([
    "current_source_document_id",
    "prior_source_document_id",
    "cover_template_document_id",
    "auditor_template_document_id",
    "notes_template_document_id",
  ]);

  if (!allowed.has(fieldName)) {
    const err = new Error("invalid fieldName");
    err.status = 422;
    err.code = "INVALID_FIELD_NAME";
    throw err;
  }

  await pool.query(
    `UPDATE reporting_workspaces
     SET ${fieldName} = ?, updated_by = ?
     WHERE id = ?`,
    [Number(sourceDocumentId), updatedBy || null, Number(workspaceId)]
  );

  return getWorkspaceById(workspaceId);
}

async function getWorkspaceReadiness(workspaceId) {
  const workspace = await getWorkspaceById(workspaceId);
  if (!workspace) return null;

  const sourceDocuments = await listWorkspaceSourceDocuments(workspaceId);
  const [[currentCanonicalTb]] = await pool.query(
    `SELECT id, source_document_id, status, parser_name, financial_year
     FROM canonical_tb_snapshots
     WHERE workspace_id = ?
       AND basis = 'current'
     ORDER BY id DESC
     LIMIT 1`,
    [Number(workspaceId)]
  );
  const [[priorCanonicalTb]] = await pool.query(
    `SELECT id, source_document_id, status, parser_name, financial_year
     FROM canonical_tb_snapshots
     WHERE workspace_id = ?
       AND basis = 'prior'
     ORDER BY id DESC
     LIMIT 1`,
    [Number(workspaceId)]
  );
  const [[currentStatementSnapshot]] = await pool.query(
    `SELECT id, source_document_id, status, basis, snapshot_kind
     FROM statement_snapshots
     WHERE workspace_id = ?
       AND snapshot_kind = 'current'
     ORDER BY id DESC
     LIMIT 1`,
    [Number(workspaceId)]
  );
  const [[priorStatementSnapshot]] = await pool.query(
    `SELECT id, source_document_id, status, basis, snapshot_kind
     FROM statement_snapshots
     WHERE workspace_id = ?
       AND snapshot_kind = 'prior'
     ORDER BY
       CASE
         WHEN status = 'approved' THEN 0
         WHEN status = 'review_required' THEN 1
         WHEN status = 'draft' THEN 2
         ELSE 9
       END ASC,
       id DESC
     LIMIT 1`,
    [Number(workspaceId)]
  );

  const byRole = Object.fromEntries(sourceDocuments.map((item) => [item.source_role, item]));

  return {
    workspace,
    readiness: {
      hasCompanyId: !!workspace.company_id,
      hasFinancialYear: !!workspace.financial_year,
      hasCurrentSource: !!workspace.current_source_document_id || !!byRole.current_tb_excel,
      hasPriorSource:
        !!workspace.prior_source_document_id ||
        !!byRole.prev_tb_excel ||
        !!byRole.prev_tb_xlsx ||
        !!byRole.prev_fs_xlsx ||
        !!byRole.prev_fs_pdf,
      hasCoverTemplate: !!workspace.cover_template_document_id || !!byRole.cover_template_docx,
      hasAuditorTemplate: !!workspace.auditor_template_document_id || !!byRole.auditor_report_template_docx,
      hasNotesTemplate: !!workspace.notes_template_document_id || !!byRole.notes_template_docx,
      currentCanonicalTbReady: !!currentCanonicalTb?.id,
      priorCanonicalTbReady: !!priorCanonicalTb?.id,
      currentStatementReady: !!workspace.current_statement_snapshot_id || !!currentStatementSnapshot?.id,
      priorApprovedReady: !!workspace.approved_prior_snapshot_id,
      priorStatementReady: !!priorStatementSnapshot?.id,
    },
    snapshots: {
      currentCanonicalTb: currentCanonicalTb || null,
      priorCanonicalTb: priorCanonicalTb || null,
      currentStatement: currentStatementSnapshot || null,
      priorStatement: priorStatementSnapshot || null,
    },
    sourceDocuments,
  };
}

async function getCurrentSourceDocumentByWorkspaceId(workspaceId) {
  const [[row]] = await pool.query(
    `SELECT *
     FROM source_documents
     WHERE workspace_id = ?
       AND source_role = 'current_tb_excel'
     ORDER BY id DESC
     LIMIT 1`,
    [Number(workspaceId)]
  );
  return row || null;
}

async function findWorkspaceByLegacyExcelFileId(legacyExcelFileId) {
  const [[row]] = await pool.query(
    `SELECT w.*
     FROM reporting_workspaces w
     JOIN source_documents sd
       ON sd.workspace_id = w.id
      AND sd.source_role = 'current_tb_excel'
     WHERE sd.legacy_excel_file_id = ?
     ORDER BY w.id DESC
     LIMIT 1`,
    [Number(legacyExcelFileId)]
  );

  if (!row) return null;
  return getWorkspaceById(row.id);
}

async function bootstrapWorkspaceFromLegacyExcelFile({
  legacyExcelFileId,
  companyId = null,
  financialYear = null,
  createdBy = null,
}) {
  const [[file]] = await pool.query(
    `SELECT
        ef.id,
        ef.customer_id,
        ef.financial_year,
        ef.original_name,
        ef.storage_path,
        dc.sme_company_id AS cover_customer_id,
        dc.financial_year AS cover_financial_year
     FROM excel_files ef
     LEFT JOIN document_cover dc ON dc.excel_file_id = ef.id
     WHERE ef.id = ?
     LIMIT 1`,
    [Number(legacyExcelFileId)]
  );

  if (!file) {
    const err = new Error(`legacy excel_file ${legacyExcelFileId} not found`);
    err.status = 404;
    err.code = "LEGACY_EXCEL_FILE_NOT_FOUND";
    throw err;
  }

  let resolvedCompanyId = Number(companyId || 0) || null;
  const sourceCustomerId = Number(file.customer_id || file.cover_customer_id || 0) || null;
  if (!resolvedCompanyId && sourceCustomerId) {
    const mapped = await ensureSmeCompanyForCustomer(sourceCustomerId);
    resolvedCompanyId = mapped?.smeCompanyId || null;
  }

  const resolvedYear =
    Number(financialYear || 0) ||
    Number(file.financial_year || 0) ||
    Number(file.cover_financial_year || 0) ||
    null;
  if (!resolvedCompanyId) {
    const err = new Error("Cannot bootstrap workspace: company_id is required");
    err.status = 422;
    err.code = "MISSING_COMPANY_ID";
    throw err;
  }
  if (!resolvedYear) {
    const err = new Error("Cannot bootstrap workspace: financial_year is required");
    err.status = 422;
    err.code = "MISSING_FINANCIAL_YEAR";
    throw err;
  }

  const workspaceCode = buildWorkspaceCode(resolvedCompanyId, resolvedYear);
  const [[existingWorkspace]] = await pool.query(
    `SELECT *
     FROM reporting_workspaces
     WHERE workspace_code = ?
     LIMIT 1`,
    [workspaceCode]
  );

  let workspaceId = existingWorkspace?.id || null;
  if (!workspaceId) {
    const [insertWorkspace] = await pool.query(
      `INSERT INTO reporting_workspaces
        (workspace_code, workspace_name, company_id, financial_year, status, created_by, updated_by)
       VALUES (?, ?, ?, ?, 'draft', ?, ?)`,
      [workspaceCode, file.original_name || workspaceCode, resolvedCompanyId, resolvedYear, createdBy || null, createdBy || null]
    );
    workspaceId = insertWorkspace.insertId;
  }

  let sourceDocument = await getCurrentSourceDocumentByWorkspaceId(workspaceId);
  if (!sourceDocument || Number(sourceDocument.legacy_excel_file_id || 0) !== Number(file.id)) {
    sourceDocument = await registerSourceDocument({
      workspaceId,
      companyId: resolvedCompanyId,
      financialYear: resolvedYear,
      sourceRole: "current_tb_excel",
      sourceKind: "excel_workbook",
      originalName: file.original_name || null,
      storagePath: file.storage_path || null,
      parserStatus: "parsed",
      reviewStatus: "pending",
      legacyExcelFileId: file.id,
      metadata: {
        legacy_customer_id: file.customer_id || null,
        legacy_cover_customer_id: file.cover_customer_id || null,
      },
      createdBy,
    });
  }

  await pool.query(
    `UPDATE reporting_workspaces
     SET current_source_document_id = ?, updated_by = ?
     WHERE id = ?`,
    [sourceDocument.id, createdBy || null, workspaceId]
  );

  return getWorkspaceReadiness(workspaceId);
}

function rankLegacyPriorRole(fileRole = "") {
  switch (String(fileRole || "").trim().toLowerCase()) {
    case "prev_tb_xlsx":
      return 0;
    case "prev_tb_excel":
      return 1;
    case "prev_fs_xlsx":
      return 2;
    case "prev_fs_pdf":
      return 3;
    default:
      return 9;
  }
}

async function autoAttachUniqueLegacyPriorSource({
  workspaceId,
  createdBy = null,
}) {
  const workspace = await getWorkspaceById(workspaceId);
  if (!workspace) {
    const err = new Error("Workspace not found");
    err.status = 404;
    err.code = "WORKSPACE_NOT_FOUND";
    throw err;
  }

  if (workspace.prior_source_document_id || workspace.approved_prior_snapshot_id) {
    return getWorkspaceReadiness(workspace.id);
  }

  const desiredPriorYear =
    Number(workspace.financial_year || 0) > 0 ? Number(workspace.financial_year) - 1 : null;

  const [exactYearSourceFiles] = await pool.query(
    `SELECT id, company_id, financial_year, file_role, original_name, storage_path, mime_type, parser_status
     FROM fs_source_files
     WHERE company_id = ?
       AND (? IS NULL OR financial_year = ?)
       AND file_role IN ('prev_tb_excel', 'prev_tb_xlsx', 'prev_fs_xlsx', 'prev_fs_pdf')
     ORDER BY id DESC`,
    [Number(workspace.company_id), desiredPriorYear, desiredPriorYear]
  );

  let sourceFiles = exactYearSourceFiles || [];

  if (!sourceFiles.length) {
    const [fallbackSourceFiles] = await pool.query(
      `SELECT id, company_id, financial_year, file_role, original_name, storage_path, mime_type, parser_status
       FROM fs_source_files
       WHERE company_id = ?
         AND file_role IN ('prev_tb_excel', 'prev_tb_xlsx', 'prev_fs_xlsx', 'prev_fs_pdf')
       ORDER BY id DESC`,
      [Number(workspace.company_id)]
    );
    sourceFiles = fallbackSourceFiles || [];
  }

  if (!sourceFiles.length) return getWorkspaceReadiness(workspace.id);

  sourceFiles.sort((a, b) => {
    const aYearPenalty = desiredPriorYear != null && Number(a.financial_year || 0) === desiredPriorYear ? 0 : 1;
    const bYearPenalty = desiredPriorYear != null && Number(b.financial_year || 0) === desiredPriorYear ? 0 : 1;
    if (aYearPenalty !== bYearPenalty) return aYearPenalty - bYearPenalty;

    const aRoleRank = rankLegacyPriorRole(a.file_role);
    const bRoleRank = rankLegacyPriorRole(b.file_role);
    if (aRoleRank !== bRoleRank) return aRoleRank - bRoleRank;

    return Number(b.id || 0) - Number(a.id || 0);
  });

  return registerLegacyPriorSource({
    workspaceId: workspace.id,
    legacyFsSourceFileId: sourceFiles[0].id,
    createdBy,
  });
}

async function ensureLegacyPriorNormalizationEnqueued({
  workspaceId,
  requestedBy = null,
}) {
  const readiness = await getWorkspaceReadiness(workspaceId);
  if (!readiness?.workspace) {
    const err = new Error("Workspace not found");
    err.status = 404;
    err.code = "WORKSPACE_NOT_FOUND";
    throw err;
  }

  const priorSourceDocumentId =
    Number(readiness.workspace.prior_source_document_id || 0) || null;
  const priorSourceDocument =
    (priorSourceDocumentId
      ? readiness.sourceDocuments.find((item) => Number(item.id) === priorSourceDocumentId)
      : null) ||
    readiness.sourceDocuments.find((item) =>
      ["prev_tb_excel", "prev_tb_xlsx", "prev_fs_xlsx", "prev_fs_pdf"].includes(
        String(item.source_role || "")
      )
    ) ||
    null;

  if (!priorSourceDocument?.legacy_fs_source_file_id) {
    return {
      workspace: readiness.workspace,
      sourceDocument: priorSourceDocument || null,
      enqueuedJobId: null,
      state: "no_prior_source",
    };
  }

  const legacySourceFileId = Number(priorSourceDocument.legacy_fs_source_file_id);
  const desiredCompanyId =
    Number(priorSourceDocument.company_id || readiness.workspace.company_id || 0) || null;
  const desiredFinancialYear =
    Number(
      priorSourceDocument.financial_year ||
      (readiness.workspace.financial_year ? readiness.workspace.financial_year - 1 : 0)
    ) || null;
  if (desiredCompanyId && desiredFinancialYear) {
    await pool.query(
      `UPDATE fs_source_files
       SET company_id = ?, financial_year = ?
       WHERE id = ?
         AND (company_id <> ? OR financial_year <> ?)`,
      [
        desiredCompanyId,
        desiredFinancialYear,
        legacySourceFileId,
        desiredCompanyId,
        desiredFinancialYear,
      ]
    );
    await pool.query(
      `UPDATE import_job_items
       SET company_id = ?, financial_year = ?
       WHERE source_file_id = ?
         AND (company_id <> ? OR financial_year <> ?)`,
      [
        desiredCompanyId,
        desiredFinancialYear,
        legacySourceFileId,
        desiredCompanyId,
        desiredFinancialYear,
      ]
    );
  }

  const role = String(priorSourceDocument.source_role || "").toLowerCase();
  const snapshotTable = role.includes("tb") ? "tb_snapshots" : "fs_snapshots";
  const [[existingSnapshot]] = await pool.query(
    `SELECT id, company_id, financial_year
     FROM ${snapshotTable}
     WHERE source_file_id = ?
     ORDER BY id DESC
     LIMIT 1`,
    [legacySourceFileId]
  );

  if (existingSnapshot?.id) {
    if (
      desiredCompanyId &&
      desiredFinancialYear &&
      (Number(existingSnapshot.company_id || 0) !== desiredCompanyId ||
        Number(existingSnapshot.financial_year || 0) !== desiredFinancialYear)
    ) {
      await pool.query(
        `UPDATE ${snapshotTable}
         SET company_id = ?, financial_year = ?
         WHERE id = ?`,
        [desiredCompanyId, desiredFinancialYear, existingSnapshot.id]
      );
      return {
        workspace: readiness.workspace,
        sourceDocument: priorSourceDocument,
        enqueuedJobId: null,
        state: "snapshot_repaired",
        snapshotId: existingSnapshot.id,
      };
    }

    return {
      workspace: readiness.workspace,
      sourceDocument: priorSourceDocument,
      enqueuedJobId: null,
      state: "snapshot_exists",
      snapshotId: existingSnapshot.id,
    };
  }

  const [[existingJob]] = await pool.query(
    `SELECT iji.job_id, iji.id AS job_item_id, iji.status
     FROM import_job_items iji
     WHERE iji.source_file_id = ?
       AND iji.status IN ('queued', 'running')
     ORDER BY iji.id DESC
     LIMIT 1`,
    [legacySourceFileId]
  );

  if (existingJob?.job_id) {
    return {
      workspace: readiness.workspace,
      sourceDocument: priorSourceDocument,
      enqueuedJobId: existingJob.job_id,
      state: "job_already_pending",
    };
  }

  const jobId = await createImportJob({
    jobType: "import_prev_source",
    requestedBy,
    sourceFileIds: [legacySourceFileId],
  });

  return {
    workspace: readiness.workspace,
    sourceDocument: priorSourceDocument,
    enqueuedJobId: jobId,
    state: "job_enqueued",
  };
}

async function registerLegacyPriorSource({
  workspaceId,
  legacyFsSourceFileId,
  createdBy = null,
}) {
  const workspace = await getWorkspaceById(workspaceId);
  if (!workspace) {
    const err = new Error("Workspace not found");
    err.status = 404;
    err.code = "WORKSPACE_NOT_FOUND";
    throw err;
  }

  const [[sourceFile]] = await pool.query(
    `SELECT id, company_id, financial_year, file_role, original_name, storage_path, mime_type, parser_status
     FROM fs_source_files
     WHERE id = ?
     LIMIT 1`,
    [Number(legacyFsSourceFileId)]
  );

  if (!sourceFile) {
    const err = new Error(`legacy fs_source_file ${legacyFsSourceFileId} not found`);
    err.status = 404;
    err.code = "LEGACY_FS_SOURCE_FILE_NOT_FOUND";
    throw err;
  }

  const targetFinancialYear = Number(workspace.financial_year || 0) ? Number(workspace.financial_year) - 1 : null;
  if (
    targetFinancialYear &&
    (Number(sourceFile.company_id || 0) !== Number(workspace.company_id) ||
      Number(sourceFile.financial_year || 0) !== targetFinancialYear)
  ) {
    await pool.query(
      `UPDATE fs_source_files
       SET company_id = ?, financial_year = ?
       WHERE id = ?`,
      [workspace.company_id, targetFinancialYear, sourceFile.id]
    );
    sourceFile.company_id = workspace.company_id;
    sourceFile.financial_year = targetFinancialYear;
  }

  const sourceDocument = await registerSourceDocument({
    workspaceId: workspace.id,
    companyId: workspace.company_id,
    financialYear: workspace.financial_year - 1,
    sourceRole: sourceFile.file_role || "prev_fs_xlsx",
    sourceKind: "pipeline_source_file",
    originalName: sourceFile.original_name || null,
    storagePath: sourceFile.storage_path || null,
    mimeType: sourceFile.mime_type || null,
    parserStatus: sourceFile.parser_status || "uploaded",
    reviewStatus: "pending",
    legacyFsSourceFileId: sourceFile.id,
    metadata: {
      legacy_company_id: sourceFile.company_id,
      legacy_financial_year: sourceFile.financial_year,
    },
    createdBy,
  });

  await pool.query(
    `UPDATE reporting_workspaces
     SET prior_source_document_id = ?, updated_by = ?
     WHERE id = ?`,
    [sourceDocument.id, createdBy || null, workspace.id]
  );

  return getWorkspaceReadiness(workspace.id);
}

async function importPriorSourceFolder({
  folderPath,
  attachToWorkspaces = true,
  createUnattachedSourceDocuments = true,
  skipExisting = true,
  dryRun = false,
  createdBy = null,
}) {
  if (!folderPath) {
    const err = new Error("folder_path is required");
    err.status = 422;
    err.code = "MISSING_FOLDER_PATH";
    throw err;
  }

  const resolvedFolderPath = path.resolve(String(folderPath));
  const folderStat = await fs.promises.stat(resolvedFolderPath).catch(() => null);
  if (!folderStat?.isDirectory?.()) {
    const err = new Error(`Folder not found: ${resolvedFolderPath}`);
    err.status = 404;
    err.code = "FOLDER_NOT_FOUND";
    throw err;
  }

  ensureUploadDir();

  const companyDirectory = await listCompanyDirectory();
  const entries = (await fs.promises.readdir(resolvedFolderPath, { withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .sort((a, b) => String(a.name).localeCompare(String(b.name), "th"));

  const results = [];
  const importedSourceFileIds = [];

  for (const entry of entries) {
    const sourcePath = path.join(resolvedFolderPath, entry.name);
    const mimeType = guessMimeTypeFromFileName(entry.name);
    const fileNameYears = extractPossibleYears(entry.name);
    const classification = await classifySourceFile({
      filePath: sourcePath,
      originalName: entry.name,
      mimeType,
    });

    const fileRole = classification.compatibility_source_role || null;
    const inferredCompanyName = extractCompanyNameFromFilename(entry.name);
    const matchedCompany = matchCompanyByName(inferredCompanyName, companyDirectory);
    const financialYear = pickFinancialYear(
      fileNameYears.length ? fileNameYears : classification.detected_years
    );

    const item = {
      original_name: entry.name,
      file_path: sourcePath,
      classification,
      file_role: fileRole,
      inferred_company_name: inferredCompanyName || null,
      matched_company_id: matchedCompany?.id || null,
      matched_company_name: matchedCompany?.company_name || null,
      financial_year: financialYear || null,
      workspace_id: null,
      source_file_id: null,
      source_document_id: null,
      action: "skipped",
      reason: null,
    };

    if (!fileRole || !String(fileRole).toLowerCase().startsWith("prev_")) {
      item.reason = "unsupported_prior_role";
      results.push(item);
      continue;
    }

    if (!financialYear) {
      item.reason = "financial_year_not_detected";
      results.push(item);
      continue;
    }

    if (!matchedCompany?.id) {
      item.reason = "company_not_matched";
      results.push(item);
      continue;
    }

    const targetWorkspace = attachToWorkspaces
      ? await findLatestWorkspaceByCompanyYear(matchedCompany.id, Number(financialYear) + 1)
      : null;
    item.workspace_id = targetWorkspace?.id || null;

    const existingSourceFile = skipExisting
      ? await findExistingLegacySourceFile({
          companyId: matchedCompany.id,
          financialYear,
          fileRole,
          originalName: entry.name,
        })
      : null;

    if (dryRun) {
      item.action = existingSourceFile?.id ? "would_reuse_existing" : "would_import";
      item.source_file_id = existingSourceFile?.id || null;
      item.reason = targetWorkspace?.id ? "workspace_match_found" : "no_workspace_match";
      results.push(item);
      continue;
    }

    let sourceFileId = existingSourceFile?.id || null;
    let storedPath = sourcePath;

    if (!sourceFileId) {
      const uploadName = buildPipelineUploadFilename(entry.name);
      storedPath = path.join(PIPELINE_UPLOAD_DIR, uploadName);
      await fs.promises.copyFile(sourcePath, storedPath);

      sourceFileId = await registerSourceFile({
        companyId: matchedCompany.id,
        financialYear,
        fileRole,
        originalName: entry.name,
        storagePath: storedPath,
        mimeType,
        uploadedBy: createdBy,
      });
      importedSourceFileIds.push(sourceFileId);
    }

    item.source_file_id = sourceFileId;

    if (targetWorkspace?.id) {
      const existingWorkspaceSource = await findExistingSourceDocumentByLegacySource({
        legacyFsSourceFileId: sourceFileId,
        workspaceId: targetWorkspace.id,
      });

      if (existingWorkspaceSource?.id) {
        await pool.query(
          `UPDATE reporting_workspaces
           SET prior_source_document_id = ?, updated_by = ?
           WHERE id = ?`,
          [existingWorkspaceSource.id, createdBy || null, targetWorkspace.id]
        );
        item.source_document_id = existingWorkspaceSource.id;
        item.action = existingSourceFile?.id ? "reused_existing_and_attached" : "attached_existing_document";
        item.reason = "workspace_prior_source_updated";
        results.push(item);
        continue;
      }

      const payload = await registerLegacyPriorSource({
        workspaceId: targetWorkspace.id,
        legacyFsSourceFileId: sourceFileId,
        createdBy,
      });
      item.workspace_id = payload?.workspace?.id || targetWorkspace.id;
      item.source_document_id = payload?.workspace?.prior_source_document_id || null;
      item.action = existingSourceFile?.id ? "reused_existing_and_attached" : "imported_and_attached";
      item.reason = "workspace_prior_source_registered";
      results.push(item);
      continue;
    }

    if (createUnattachedSourceDocuments) {
      const existingUnattachedSource = await findExistingSourceDocumentByLegacySource({
        legacyFsSourceFileId: sourceFileId,
      });

      if (existingUnattachedSource?.id) {
        item.source_document_id = existingUnattachedSource.id;
        item.action = existingSourceFile?.id ? "reused_existing" : "imported_reused_unattached_document";
        item.reason = "unattached_source_document_exists";
        results.push(item);
        continue;
      }

      const sourceDocument = await registerSourceDocument({
        workspaceId: null,
        companyId: matchedCompany.id,
        financialYear,
        sourceRole: fileRole,
        sourceKind: classification.source_kind || inferSourceKind({ filePath: sourcePath, mimeType, originalName: entry.name }),
        originalName: entry.name,
        storagePath: storedPath,
        mimeType,
        parserStatus: "uploaded",
        reviewStatus: classification.needs_review ? "pending" : "approved",
        legacyFsSourceFileId: sourceFileId,
        metadata: mergeMetadataWithClassification(
          {
            batch_import_folder: resolvedFolderPath,
            inferred_company_name: inferredCompanyName || null,
            matched_company_name: matchedCompany.company_name || null,
          },
          classification
        ),
        createdBy,
      });

      item.source_document_id = sourceDocument?.id || null;
      item.action = existingSourceFile?.id ? "reused_existing" : "imported_unattached";
      item.reason = "no_matching_workspace";
      results.push(item);
      continue;
    }

    item.action = existingSourceFile?.id ? "reused_existing" : "imported_only";
    item.reason = "source_file_registered_without_workspace";
    results.push(item);
  }

  const summary = results.reduce(
    (acc, item) => {
      acc.total += 1;
      acc.byAction[item.action] = (acc.byAction[item.action] || 0) + 1;
      if (item.workspace_id) acc.attached += 1;
      if (item.source_file_id) acc.registered += 1;
      if (item.reason) acc.byReason[item.reason] = (acc.byReason[item.reason] || 0) + 1;
      return acc;
    },
    { total: 0, attached: 0, registered: 0, byAction: {}, byReason: {} }
  );

  return {
    folder_path: resolvedFolderPath,
    dry_run: dryRun,
    imported_source_file_ids: importedSourceFileIds,
    summary,
    results,
  };
}

module.exports = {
  listWorkspaces,
  getWorkspaceById,
  createWorkspace,
  registerSourceDocument,
  getSourceDocumentById,
  listWorkspaceSourceDocuments,
  reclassifySourceDocument,
  attachWorkspaceSource,
  getWorkspaceReadiness,
  findWorkspaceByLegacyExcelFileId,
  bootstrapWorkspaceFromLegacyExcelFile,
  autoAttachUniqueLegacyPriorSource,
  ensureLegacyPriorNormalizationEnqueued,
  registerLegacyPriorSource,
  importPriorSourceFolder,
};
