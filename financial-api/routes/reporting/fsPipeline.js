"use strict";

const express = require("express");
const multer = require("multer");
const path = require("path");
const authenticateToken = require("../../middleware/authenticateToken");
const { apiOk, apiErr } = require("../../shared/types");
const { classifySourceFile } = require("../../services/reporting/sourceDocumentClassifier");
const {
  resolveCurrentContext,
} = require("../../services/reporting/currentContextResolver");
const {
  getWorkspaceById,
  registerSourceDocument,
  registerLegacyPriorSource,
} = require("../../services/reporting/reportingWorkspaceService");
const {
  PIPELINE_UPLOAD_DIR,
  ensureUploadDir,
  TEMPLATE_UPLOAD_DIR,
  ensureTemplateUploadDir,
  listPipelineCompanies,
  getSmeCompanyById,
  ensureSmeCompanyForCustomer,
  normalizeFsSourceFileRole,
  registerSourceFile,
  listSourceFiles,
  getSourceFileDetail,
  registerDocumentTemplate,
  listDocumentTemplates,
  getDocumentTemplateDetail,
  activateDocumentTemplate,
  createImportJob,
  listImportJobs,
  getImportJob,
  getImportJobTimeline,
  listReviewQueue,
  exportReviewQueueCsv,
  getParserHealthSummary,
  listSnapshots,
  getSnapshotDetail,
  buildSnapshotRenderPayload,
  updateReviewQueueItem,
  bulkUpdateReviewQueueItems,
  approveFsSnapshot,
  rejectFsSnapshot,
  enqueueRebuild,
  bulkApproveFsSnapshots,
  bulkRejectFsSnapshots,
  bulkRebuildFsSnapshots,
  claimQueuedJobItem,
  processImportJobItem,
} = require("../../services/reporting/fsPipelineService");

ensureUploadDir();
ensureTemplateUploadDir();

const router = express.Router();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, PIPELINE_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    const safeBase = path
      .basename(file.originalname || "upload", ext)
      .replace(/[^\wก-๙.-]+/g, "_")
      .slice(0, 120);
    cb(null, `${Date.now()}_${safeBase || "upload"}${ext}`);
  },
});

const upload = multer({ storage });
const templateStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, TEMPLATE_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "");
    const safeBase = path
      .basename(file.originalname || "template", ext)
      .replace(/[^\wเธ-เน.-]+/g, "_")
      .slice(0, 120);
    cb(null, `${Date.now()}_${safeBase || "template"}${ext}`);
  },
});
const templateUpload = multer({ storage: templateStorage });

function isMissingTableError(err) {
  return err?.code === "ER_NO_SUCH_TABLE";
}

router.use(authenticateToken);

router.get("/company-options", async (req, res) => {
  try {
    const rows = await listPipelineCompanies({
      limit: req.query.limit ? Number(req.query.limit) : 500,
    });
    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /fs-pipeline/company-options error:", err);
    return apiErr(res, 500, "Cannot load pipeline company options", "DB_ERROR", err.message);
  }
});

router.post("/source-files", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    const explicitCompanyId = Number(req.body.company_id || 0);
    const customerId = Number(req.body.customer_id || 0);
    const requestedFinancialYear = Number(req.body.financial_year || 0);
    let fileRole = String(req.body.file_role || "").trim();
    const workspaceId = Number(req.body.workspace_id || 0) || null;
    const legacyExcelFileId = Number(req.body.legacy_excel_file_id || 0) || null;

    if (!file) return apiErr(res, 400, "No file uploaded", "INVALID_PARAM");

    const originalName = (() => {
      try {
        return Buffer.from(file.originalname, "latin1").toString("utf8");
      } catch {
        return file.originalname;
      }
    })();

    const classification = await classifySourceFile({
      filePath: file.path,
      originalName,
      mimeType: file.mimetype,
      explicitSourceRole: fileRole || null,
    });

    if (!fileRole && classification.compatibility_source_role) {
      fileRole = classification.compatibility_source_role;
    }

    if ((!explicitCompanyId && !customerId && !workspaceId && !legacyExcelFileId) || (!requestedFinancialYear && !workspaceId && !legacyExcelFileId)) {
      return apiErr(
        res,
        422,
        "company_id or customer_id, financial_year are required unless workspace_id or legacy_excel_file_id is provided",
        "VALIDATION_ERROR"
      );
    }

    let workspace = null;
    if (workspaceId) {
      workspace = await getWorkspaceById(workspaceId);
      if (!workspace) {
        return apiErr(res, 404, "Workspace not found", "WORKSPACE_NOT_FOUND");
      }
    }

    let currentContext = null;
    if (!workspace && legacyExcelFileId) {
      currentContext = await resolveCurrentContext({
        legacyExcelFileId,
        allowBootstrap: true,
        createdBy: req.user?.id || null,
      });
      workspace = currentContext?.workspace || null;
      if (!workspace?.id) {
        return apiErr(
          res,
          422,
          "Cannot resolve workspace from legacy_excel_file_id. Please set company/year first or use advanced mode.",
          "WORKSPACE_RESOLUTION_FAILED"
        );
      }
    }

    if (!fileRole && classification.compatibility_source_role) {
      fileRole = classification.compatibility_source_role;
    }

    const prefersPriorRole = Boolean(legacyExcelFileId || (workspace?.id && !workspaceId));
    const normalizedFsSourceFileRole = normalizeFsSourceFileRole(fileRole, {
      preferPrior: prefersPriorRole,
    });
    if (normalizedFsSourceFileRole) {
      fileRole = normalizedFsSourceFileRole;
    }

    if (!fileRole) {
      return apiErr(
        res,
        422,
        "Cannot determine file_role automatically. Please use advanced mode and choose file role.",
        "FILE_ROLE_INFERENCE_FAILED"
      );
    }

    let companyId =
      Number(currentContext?.companyId || 0) ||
      Number(workspace?.company_id || 0) ||
      explicitCompanyId;
    if (companyId) {
      const company = await getSmeCompanyById(companyId);
      if (!company) {
        return apiErr(
          res,
          422,
          `company_id ${companyId} not found in sme_company`,
          "INVALID_COMPANY_ID"
        );
      }
    } else {
      try {
        const resolved = await ensureSmeCompanyForCustomer(customerId);
        companyId = resolved.smeCompanyId;
      } catch (resolveErr) {
        if (resolveErr?.code === "CUSTOMER_NOT_FOUND") {
          return apiErr(res, 422, resolveErr.message, "INVALID_CUSTOMER_ID");
        }
        if (resolveErr?.code === "ER_BAD_NULL_ERROR") {
          return apiErr(
            res,
            422,
            "Cannot create sme_company from selected customer because required company fields are missing",
            "SME_COMPANY_CREATE_FAILED",
            resolveErr.message
          );
        }
        throw resolveErr;
      }
    }

    const financialYear = (() => {
      const workspaceYear = Number(workspace?.financial_year || 0) || null;
      const normalizedRole = String(fileRole || "").toLowerCase();
      if (workspaceYear && normalizedRole.startsWith("prev_")) {
        return workspaceYear - 1;
      }
      return workspaceYear || Number(currentContext?.financialYear || 0) || requestedFinancialYear;
    })();

    if (!financialYear) {
      return apiErr(res, 422, "financial_year could not be resolved", "VALIDATION_ERROR");
    }

    const id = await registerSourceFile({
      companyId,
      financialYear,
      fileRole,
      originalName,
      storagePath: file.path,
      mimeType: file.mimetype,
      uploadedBy: req.user?.id || null,
    });

    let workspacePayload = null;
    if (workspace?.id && String(fileRole).toLowerCase().startsWith("prev_")) {
      workspacePayload = await registerLegacyPriorSource({
        workspaceId: workspace.id,
        legacyFsSourceFileId: id,
        createdBy: req.user?.id || null,
      });
    }

    return apiOk(res, {
      id,
      company_id: companyId,
      customer_id: customerId || null,
      financial_year: financialYear,
      file_role: fileRole,
      original_name: originalName,
      storage_path: file.path,
      classification,
      legacy_excel_file_id: legacyExcelFileId,
      workspace: workspacePayload?.workspace || workspace || null,
    }, "source_file_registered");
  } catch (err) {
    console.error("POST /fs-pipeline/source-files error:", err);
    return apiErr(
      res,
      err.status || 500,
      err.message || "Cannot register source file",
      err.code || "DB_ERROR",
      err.message
    );
  }
});

router.post("/templates", templateUpload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    const companyId = req.body.company_id ? Number(req.body.company_id) : null;
    let templateRole = String(req.body.template_role || "").trim();
    const templateName = String(req.body.template_name || file?.originalname || "").trim();
    const workspaceId = Number(req.body.workspace_id || 0) || null;

    if (!file) return apiErr(res, 400, "No template uploaded", "INVALID_PARAM");

    const originalName = (() => {
      try {
        return Buffer.from(file.originalname, "latin1").toString("utf8");
      } catch {
        return file.originalname;
      }
    })();

    const classification = await classifySourceFile({
      filePath: file.path,
      originalName,
      mimeType: file.mimetype,
      explicitSourceRole: templateRole || null,
    });

    if (!templateRole && ["cover_template_docx", "auditor_report_template_docx", "notes_template_docx"].includes(classification.compatibility_source_role || "")) {
      templateRole = classification.compatibility_source_role;
    }

    if (!templateRole || !templateName) {
      return apiErr(res, 422, "template_role and template_name are required", "VALIDATION_ERROR");
    }
    let workspace = null;
    if (workspaceId) {
      workspace = await getWorkspaceById(workspaceId);
      if (!workspace) {
        return apiErr(res, 404, "Workspace not found", "WORKSPACE_NOT_FOUND");
      }
    }
    if (companyId) {
      const company = await getSmeCompanyById(companyId);
      if (!company) {
        return apiErr(
          res,
          422,
          `company_id ${companyId} not found in sme_company`,
          "INVALID_COMPANY_ID"
        );
      }
    }

    const id = await registerDocumentTemplate({
      companyId,
      templateRole,
      templateName,
      originalName,
      storagePath: file.path,
      mimeType: file.mimetype,
      uploadedBy: req.user?.id || null,
    });

    let sourceDocument = null;
    if (workspaceId) {
      sourceDocument = await registerSourceDocument({
        workspaceId: workspace.id,
        companyId: workspace.company_id,
        financialYear: workspace.financial_year,
        sourceRole: templateRole,
        sourceKind: classification.source_kind || "docx_template",
        originalName,
        storagePath: file.path,
        mimeType: file.mimetype,
        parserStatus: "uploaded",
        reviewStatus: "pending",
        metadata: {
          pipeline_template_id: id,
        },
        createdBy: req.user?.id || null,
      });
    }

    return apiOk(res, {
      id,
      classification,
      source_document_id: sourceDocument?.id || null,
      workspace_id: workspaceId,
    }, "template_registered");
  } catch (err) {
    console.error("POST /fs-pipeline/templates error:", err);
    return apiErr(res, 500, "Cannot register template", "DB_ERROR", err.message);
  }
});

router.get("/templates", async (req, res) => {
  try {
    const rows = await listDocumentTemplates({
      companyId: req.query.company_id ? Number(req.query.company_id) : null,
      templateRole: req.query.template_role || null,
      activeOnly: req.query.active_only === "1",
      limit: req.query.limit ? Number(req.query.limit) : 200,
    });
    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /fs-pipeline/templates error:", err);
    if (isMissingTableError(err)) {
      return apiOk(res, [], "fs_pipeline_templates_table_missing");
    }
    return apiErr(res, 500, "Cannot load templates", "DB_ERROR", err.message);
  }
});

router.get("/templates/:id", async (req, res) => {
  try {
    const row = await getDocumentTemplateDetail(Number(req.params.id));
    if (!row) return apiErr(res, 404, "Template not found", "NOT_FOUND");
    return apiOk(res, row);
  } catch (err) {
    console.error("GET /fs-pipeline/templates/:id error:", err);
    return apiErr(res, 500, "Cannot load template detail", "DB_ERROR", err.message);
  }
});

router.post("/templates/:id/activate", async (req, res) => {
  try {
    const id = await activateDocumentTemplate(Number(req.params.id));
    return apiOk(res, { id }, "template_activated");
  } catch (err) {
    console.error("POST /fs-pipeline/templates/:id/activate error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.get("/source-files", async (req, res) => {
  try {
    const rows = await listSourceFiles({
      companyId: req.query.company_id ? Number(req.query.company_id) : null,
      financialYear: req.query.financial_year ? Number(req.query.financial_year) : null,
      fileRole: req.query.file_role || null,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });
    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /fs-pipeline/source-files error:", err);
    if (isMissingTableError(err)) {
      return apiOk(res, [], "fs_pipeline_source_files_table_missing");
    }
    return apiErr(res, 500, "Cannot load source files", "DB_ERROR", err.message);
  }
});

router.get("/source-files/:id", async (req, res) => {
  try {
    const row = await getSourceFileDetail(Number(req.params.id));
    if (!row) return apiErr(res, 404, "Source file not found", "NOT_FOUND");
    return apiOk(res, row);
  } catch (err) {
    console.error("GET /fs-pipeline/source-files/:id error:", err);
    return apiErr(res, 500, "Cannot load source file detail", "DB_ERROR", err.message);
  }
});

router.post("/import-jobs", async (req, res) => {
  try {
    const jobId = await createImportJob({
      jobType: req.body.job_type || "backfill_prev_fs",
      requestedBy: req.user?.id || null,
      sourceFileIds: Array.isArray(req.body.source_file_ids) ? req.body.source_file_ids.map(Number).filter(Boolean) : [],
    });
    return apiOk(res, { id: jobId }, "import_job_created");
  } catch (err) {
    console.error("POST /fs-pipeline/import-jobs error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.get("/import-jobs", async (req, res) => {
  try {
    const rows = await listImportJobs(req.query.limit ? Number(req.query.limit) : 50);
    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /fs-pipeline/import-jobs error:", err);
    if (isMissingTableError(err)) {
      return apiOk(res, [], "fs_pipeline_import_jobs_table_missing");
    }
    return apiErr(res, 500, "Cannot load import jobs", "DB_ERROR", err.message);
  }
});

router.get("/import-jobs/:id", async (req, res) => {
  try {
    const data = await getImportJob(Number(req.params.id));
    if (!data) return apiErr(res, 404, "Import job not found", "NOT_FOUND");
    return apiOk(res, data);
  } catch (err) {
    console.error("GET /fs-pipeline/import-jobs/:id error:", err);
    return apiErr(res, 500, "Cannot load import job", "DB_ERROR", err.message);
  }
});

router.get("/import-jobs/:id/timeline", async (req, res) => {
  try {
    const data = await getImportJobTimeline(Number(req.params.id));
    if (!data) return apiErr(res, 404, "Import job not found", "NOT_FOUND");
    return apiOk(res, data);
  } catch (err) {
    console.error("GET /fs-pipeline/import-jobs/:id/timeline error:", err);
    return apiErr(res, 500, "Cannot load import job timeline", "DB_ERROR", err.message);
  }
});

router.post("/workers/run-once", async (_req, res) => {
  try {
    const jobItemId = await claimQueuedJobItem();
    if (!jobItemId) return apiOk(res, { processed: false, reason: "no_queued_items" });
    const result = await processImportJobItem(jobItemId);
    return apiOk(res, { processed: true, job_item_id: jobItemId, result }, "worker_processed_one_item");
  } catch (err) {
    console.error("POST /fs-pipeline/workers/run-once error:", err);
    if (isMissingTableError(err)) {
      return apiOk(res, { processed: false, reason: "pipeline_tables_missing" }, "fs_pipeline_tables_missing");
    }
    return apiErr(res, 500, "Worker failed", "DB_ERROR", err.message);
  }
});

router.get("/review-queue", async (req, res) => {
  try {
    const rows = await listReviewQueue({
      companyId: req.query.company_id ? Number(req.query.company_id) : null,
      financialYear: req.query.financial_year ? Number(req.query.financial_year) : null,
      status: req.query.review_status || "open",
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });
    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /fs-pipeline/review-queue error:", err);
    if (isMissingTableError(err)) {
      return apiOk(res, [], "fs_pipeline_review_queue_table_missing");
    }
    return apiErr(res, 500, "Cannot load review queue", "DB_ERROR", err.message);
  }
});

router.get("/review-queue/export.csv", async (req, res) => {
  try {
    const csv = await exportReviewQueueCsv({
      companyId: req.query.company_id ? Number(req.query.company_id) : null,
      financialYear: req.query.financial_year ? Number(req.query.financial_year) : null,
      status: req.query.review_status || "",
    });
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="review-queue-${stamp}.csv"`);
    return res.send(csv);
  } catch (err) {
    console.error("GET /fs-pipeline/review-queue/export.csv error:", err);
    return apiErr(res, 500, "Cannot export review queue", "DB_ERROR", err.message);
  }
});

router.get("/health", async (req, res) => {
  try {
    const rows = await getParserHealthSummary({
      companyId: req.query.company_id ? Number(req.query.company_id) : null,
      financialYear: req.query.financial_year ? Number(req.query.financial_year) : null,
    });
    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /fs-pipeline/health error:", err);
    if (isMissingTableError(err)) {
      return apiOk(res, {
        totals: {
          total_files: 0,
          uploaded: 0,
          queued: 0,
          processing: 0,
          parsed: 0,
          failed: 0,
          success_items: 0,
          review_items: 0,
          failed_items: 0,
          fail_rate: 0,
          parsed_rate: 0,
          success_rate: 0,
        },
        by_role: [],
      }, "fs_pipeline_health_tables_missing");
    }
    return apiErr(res, 500, "Cannot load parser health", "DB_ERROR", err.message);
  }
});

router.post("/review-queue/:id/resolve", async (req, res) => {
  try {
    const row = await updateReviewQueueItem(Number(req.params.id), {
      assignedTo: req.body?.assigned_to,
      reviewStatus: req.body?.review_status,
      resolutionNote: req.body?.resolution_note,
    });
    return apiOk(res, row, "review_queue_updated");
  } catch (err) {
    console.error("POST /fs-pipeline/review-queue/:id/resolve error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.post("/review-queue/bulk-resolve", async (req, res) => {
  try {
    const rows = await bulkUpdateReviewQueueItems(req.body?.review_queue_ids, {
      assignedTo: req.body?.assigned_to,
      reviewStatus: req.body?.review_status,
      resolutionNote: req.body?.resolution_note,
    });
    return apiOk(res, rows, "review_queue_bulk_updated");
  } catch (err) {
    console.error("POST /fs-pipeline/review-queue/bulk-resolve error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.get("/snapshots", async (req, res) => {
  try {
    const rows = await listSnapshots({
      companyId: req.query.company_id ? Number(req.query.company_id) : null,
      financialYear: req.query.financial_year ? Number(req.query.financial_year) : null,
      snapshotType: req.query.snapshot_type || null,
      limit: req.query.limit ? Number(req.query.limit) : 100,
    });
    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /fs-pipeline/snapshots error:", err);
    if (isMissingTableError(err)) {
      return apiOk(res, [], "fs_pipeline_snapshots_table_missing");
    }
    return apiErr(res, 500, "Cannot load snapshots", "DB_ERROR", err.message);
  }
});

router.get("/snapshots/:id", async (req, res) => {
  try {
    const row = await getSnapshotDetail(Number(req.params.id));
    if (!row) return apiErr(res, 404, "Snapshot not found", "NOT_FOUND");
    return apiOk(res, row);
  } catch (err) {
    console.error("GET /fs-pipeline/snapshots/:id error:", err);
    return apiErr(res, 500, "Cannot load snapshot detail", "DB_ERROR", err.message);
  }
});

router.get("/render-payload", async (req, res) => {
  try {
    const snapshotId = Number(req.query.snapshot_id || 0);
    if (!snapshotId) return apiErr(res, 422, "snapshot_id is required", "VALIDATION_ERROR");
    const row = await buildSnapshotRenderPayload(snapshotId);
    if (!row) return apiErr(res, 404, "Snapshot not found", "NOT_FOUND");
    return apiOk(res, row);
  } catch (err) {
    console.error("GET /fs-pipeline/render-payload error:", err);
    return apiErr(res, 500, "Cannot build render payload", "DB_ERROR", err.message);
  }
});

router.post("/snapshots/bulk-approve", async (req, res) => {
  try {
    const ids = await bulkApproveFsSnapshots(req.body?.snapshot_ids, req.user?.id || null);
    return apiOk(res, { snapshot_ids: ids }, "snapshots_bulk_approved");
  } catch (err) {
    console.error("POST /fs-pipeline/snapshots/bulk-approve error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.post("/snapshots/bulk-reject", async (req, res) => {
  try {
    const ids = await bulkRejectFsSnapshots(req.body?.snapshot_ids, req.user?.id || null, req.body?.resolution_note || null);
    return apiOk(res, { snapshot_ids: ids }, "snapshots_bulk_rejected");
  } catch (err) {
    console.error("POST /fs-pipeline/snapshots/bulk-reject error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.post("/snapshots/bulk-rebuild", async (req, res) => {
  try {
    const jobIds = await bulkRebuildFsSnapshots(req.body?.snapshot_ids, req.user?.id || null);
    return apiOk(res, { job_ids: jobIds }, "snapshots_bulk_rebuild_enqueued");
  } catch (err) {
    console.error("POST /fs-pipeline/snapshots/bulk-rebuild error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.post("/snapshots/:id/approve", async (req, res) => {
  try {
    await approveFsSnapshot(Number(req.params.id), req.user?.id || null);
    return apiOk(res, { id: Number(req.params.id) }, "snapshot_approved");
  } catch (err) {
    console.error("POST /fs-pipeline/snapshots/:id/approve error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.post("/snapshots/:id/reject", async (req, res) => {
  try {
    await rejectFsSnapshot(Number(req.params.id), req.user?.id || null, req.body?.resolution_note || null);
    return apiOk(res, { id: Number(req.params.id) }, "snapshot_rejected");
  } catch (err) {
    console.error("POST /fs-pipeline/snapshots/:id/reject error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

router.post("/snapshots/:id/rebuild", async (req, res) => {
  try {
    const jobId = await enqueueRebuild(Number(req.params.id), req.user?.id || null);
    return apiOk(res, { job_id: jobId }, "snapshot_rebuild_enqueued");
  } catch (err) {
    console.error("POST /fs-pipeline/snapshots/:id/rebuild error:", err);
    return apiErr(res, 500, err.message, "DB_ERROR");
  }
});

module.exports = router;
