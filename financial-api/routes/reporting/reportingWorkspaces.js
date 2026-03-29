const express = require("express");
const authenticateToken = require("../../middleware/authenticateToken");
const {
  listWorkspaces,
  getWorkspaceById,
  createWorkspace,
  registerSourceDocument,
  listWorkspaceSourceDocuments,
  getSourceDocumentById,
  reclassifySourceDocument,
  attachWorkspaceSource,
  getWorkspaceReadiness,
  findWorkspaceByLegacyExcelFileId,
  bootstrapWorkspaceFromLegacyExcelFile,
  registerLegacyPriorSource,
} = require("../../services/reporting/reportingWorkspaceService");
const { classifySourceFile } = require("../../services/reporting/sourceDocumentClassifier");
const { listParserRegistry } = require("../../services/reporting/parserRegistry");
const {
  normalizeSourceDocument,
  normalizeWorkspaceSources,
} = require("../../services/reporting/sourceNormalizationService");
const {
  generateWorkspaceStatements,
} = require("../../services/reporting/statementGenerationService");

const router = express.Router();

router.use(authenticateToken);

router.get("/parsers", async (_req, res) => {
  try {
    return res.json({ ok: true, rows: listParserRegistry() });
  } catch (err) {
    console.error("GET /api/reporting/parsers error:", err);
    return res.status(500).json({ ok: false, message: "Cannot list parsers", error: err.message });
  }
});

router.post("/classify", async (req, res) => {
  try {
    const classification = await classifySourceFile({
      filePath: req.body.storage_path || null,
      originalName: req.body.original_name || null,
      mimeType: req.body.mime_type || null,
      explicitSourceRole: req.body.source_role || null,
    });
    return res.json({ ok: true, classification });
  } catch (err) {
    console.error("POST /api/reporting/classify error:", err);
    return res.status(500).json({ ok: false, message: "Cannot classify source", error: err.message });
  }
});

router.get("/workspaces", async (req, res) => {
  try {
    const rows = await listWorkspaces({
      companyId: req.query.company_id ? Number(req.query.company_id) : null,
      financialYear: req.query.financial_year ? Number(req.query.financial_year) : null,
      status: req.query.status || null,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });
    return res.json({ ok: true, rows });
  } catch (err) {
    console.error("GET /api/reporting/workspaces error:", err);
    return res.status(500).json({ ok: false, message: "Cannot list reporting workspaces", error: err.message });
  }
});

router.post("/workspaces", async (req, res) => {
  try {
    const workspace = await createWorkspace({
      workspaceName: req.body.workspace_name || null,
      companyId: Number(req.body.company_id || 0),
      financialYear: Number(req.body.financial_year || 0),
      periodEnd: req.body.period_end || null,
      createdBy: req.user?.id || null,
      currentLegacyExcelFileId: req.body.current_legacy_excel_file_id ? Number(req.body.current_legacy_excel_file_id) : null,
    });
    return res.status(201).json({ ok: true, workspace });
  } catch (err) {
    console.error("POST /api/reporting/workspaces error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot create reporting workspace",
      code: err.code || "WORKSPACE_CREATE_FAILED",
    });
  }
});

router.get("/workspaces/:id", async (req, res) => {
  try {
    const payload = await getWorkspaceReadiness(Number(req.params.id));
    if (!payload) return res.status(404).json({ ok: false, message: "Workspace not found" });
    return res.json({ ok: true, ...payload });
  } catch (err) {
    console.error("GET /api/reporting/workspaces/:id error:", err);
    return res.status(500).json({ ok: false, message: "Cannot load reporting workspace", error: err.message });
  }
});

router.get("/legacy/current-excel/:fileId", async (req, res) => {
  try {
    const workspace = await findWorkspaceByLegacyExcelFileId(Number(req.params.fileId));
    if (!workspace) {
      return res.status(404).json({
        ok: false,
        message: "Workspace not found for legacy excel file",
        code: "WORKSPACE_NOT_FOUND",
      });
    }

    const payload = await getWorkspaceReadiness(workspace.id);
    return res.json({ ok: true, ...payload });
  } catch (err) {
    console.error("GET /api/reporting/legacy/current-excel/:fileId error:", err);
    return res.status(500).json({
      ok: false,
      message: "Cannot load workspace for legacy excel file",
      error: err.message,
    });
  }
});

router.get("/workspaces/:id/source-documents", async (req, res) => {
  try {
    const rows = await listWorkspaceSourceDocuments(Number(req.params.id));
    return res.json({ ok: true, rows });
  } catch (err) {
    console.error("GET /api/reporting/workspaces/:id/source-documents error:", err);
    return res.status(500).json({ ok: false, message: "Cannot load workspace source documents", error: err.message });
  }
});

router.get("/source-documents/:id", async (req, res) => {
  try {
    const row = await getSourceDocumentById(Number(req.params.id));
    if (!row) return res.status(404).json({ ok: false, message: "Source document not found" });
    return res.json({ ok: true, source_document: row });
  } catch (err) {
    console.error("GET /api/reporting/source-documents/:id error:", err);
    return res.status(500).json({ ok: false, message: "Cannot load source document", error: err.message });
  }
});

router.post("/workspaces/:id/source-documents", async (req, res) => {
  try {
    const workspace = await getWorkspaceById(Number(req.params.id));
    if (!workspace) return res.status(404).json({ ok: false, message: "Workspace not found" });

    const sourceDocument = await registerSourceDocument({
      workspaceId: workspace.id,
      companyId: workspace.company_id,
      financialYear: workspace.financial_year,
      sourceRole: req.body.source_role || null,
      sourceKind: req.body.source_kind || null,
      originalName: req.body.original_name || null,
      storagePath: req.body.storage_path || null,
      mimeType: req.body.mime_type || null,
      parserStatus: req.body.parser_status || "uploaded",
      reviewStatus: req.body.review_status || "pending",
      legacyExcelFileId: req.body.legacy_excel_file_id ? Number(req.body.legacy_excel_file_id) : null,
      legacyFsSourceFileId: req.body.legacy_fs_source_file_id ? Number(req.body.legacy_fs_source_file_id) : null,
      metadata: req.body.metadata || null,
      createdBy: req.user?.id || null,
    });

    return res.status(201).json({ ok: true, source_document: sourceDocument });
  } catch (err) {
    console.error("POST /api/reporting/workspaces/:id/source-documents error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot register source document",
      code: err.code || "SOURCE_DOCUMENT_CREATE_FAILED",
    });
  }
});

router.post("/source-documents/:id/reclassify", async (req, res) => {
  try {
    const sourceDocument = await reclassifySourceDocument(Number(req.params.id));
    return res.json({ ok: true, source_document: sourceDocument });
  } catch (err) {
    console.error("POST /api/reporting/source-documents/:id/reclassify error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot reclassify source document",
      code: err.code || "SOURCE_DOCUMENT_RECLASSIFY_FAILED",
    });
  }
});

router.post("/source-documents/:id/normalize", async (req, res) => {
  try {
    const result = await normalizeSourceDocument(Number(req.params.id), {
      requestedBy: req.user?.id || null,
    });
    return res.json({ ok: true, result });
  } catch (err) {
    console.error("POST /api/reporting/source-documents/:id/normalize error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot normalize source document",
      code: err.code || "SOURCE_DOCUMENT_NORMALIZE_FAILED",
    });
  }
});

router.post("/workspaces/:id/normalize", async (req, res) => {
  try {
    const results = await normalizeWorkspaceSources(Number(req.params.id), {
      scope: req.body.scope || "all",
      requestedBy: req.user?.id || null,
    });
    return res.json({ ok: true, results });
  } catch (err) {
    console.error("POST /api/reporting/workspaces/:id/normalize error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot normalize workspace sources",
      code: err.code || "WORKSPACE_NORMALIZE_FAILED",
    });
  }
});

router.post("/workspaces/:id/attach-source", async (req, res) => {
  try {
    const workspace = await attachWorkspaceSource(Number(req.params.id), {
      sourceDocumentId: Number(req.body.source_document_id || 0),
      fieldName: req.body.field_name,
      updatedBy: req.user?.id || null,
    });
    return res.json({ ok: true, workspace });
  } catch (err) {
    console.error("POST /api/reporting/workspaces/:id/attach-source error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot attach source document to workspace",
      code: err.code || "ATTACH_SOURCE_FAILED",
    });
  }
});

router.post("/bootstrap/current-excel/:fileId", async (req, res) => {
  try {
    const payload = await bootstrapWorkspaceFromLegacyExcelFile({
      legacyExcelFileId: Number(req.params.fileId),
      companyId: req.body.company_id ? Number(req.body.company_id) : null,
      financialYear: req.body.financial_year ? Number(req.body.financial_year) : null,
      createdBy: req.user?.id || null,
    });
    return res.status(201).json({ ok: true, ...payload });
  } catch (err) {
    console.error("POST /api/reporting/bootstrap/current-excel/:fileId error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot bootstrap workspace from legacy excel file",
      code: err.code || "BOOTSTRAP_WORKSPACE_FAILED",
    });
  }
});

router.post("/workspaces/:id/register-legacy-prior", async (req, res) => {
  try {
    const payload = await registerLegacyPriorSource({
      workspaceId: Number(req.params.id),
      legacyFsSourceFileId: Number(req.body.legacy_fs_source_file_id || 0),
      createdBy: req.user?.id || null,
    });
    return res.status(201).json({ ok: true, ...payload });
  } catch (err) {
    console.error("POST /api/reporting/workspaces/:id/register-legacy-prior error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot register legacy prior source",
      code: err.code || "REGISTER_LEGACY_PRIOR_FAILED",
    });
  }
});

router.post("/workspaces/:id/generate-statements", async (req, res) => {
  try {
    const workspaceId = Number(req.params.id);
    const generation = await generateWorkspaceStatements(workspaceId, {
      scope: req.body.scope || "all",
      requestedBy: req.user?.id || null,
      currentStatus: req.body.current_status || "review_required",
      priorStatus: req.body.prior_status || "review_required",
    });
    const payload = await getWorkspaceReadiness(workspaceId);
    return res.json({ ok: true, generation, ...payload });
  } catch (err) {
    console.error("POST /api/reporting/workspaces/:id/generate-statements error:", err);
    return res.status(err.status || 500).json({
      ok: false,
      message: err.message || "Cannot generate workspace statements",
      code: err.code || "WORKSPACE_STATEMENT_GENERATE_FAILED",
    });
  }
});

module.exports = router;
