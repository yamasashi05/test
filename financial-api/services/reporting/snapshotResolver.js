"use strict";

const {
  autoAttachUniqueLegacyPriorSource,
  ensureLegacyPriorNormalizationEnqueued,
} = require("./reportingWorkspaceService");
const {
  generateWorkspaceStatements,
} = require("./statementGenerationService");
const {
  resolveCurrentContext,
} = require("./currentContextResolver");

async function ensureCurrentStatementForContext(
  context,
  {
    requestedBy = null,
    status = "review_required",
  } = {}
) {
  if (!context?.workspace?.id) {
    return {
      context,
      generation: null,
    };
  }

  if (!context?.workspaceReadiness?.readiness?.currentCanonicalTbReady) {
    return {
      context,
      generation: null,
    };
  }

  if (context?.workspaceReadiness?.readiness?.currentStatementReady) {
    return {
      context,
      generation: null,
    };
  }

  const generation = await generateWorkspaceStatements(context.workspace.id, {
    scope: "current",
    requestedBy,
    currentStatus: status,
  });

  const nextContext = await resolveCurrentContext({
    legacyExcelFileId: context.legacyExcelFileId,
    workspaceId: context.workspace.id,
    allowBootstrap: false,
  });

  return {
    context: nextContext,
    generation,
  };
}

async function resolvePriorSnapshotForContext(
  context,
  {
    requestedBy = null,
    status = "review_required",
    autoAttachPrior = true,
    autoNormalizePrior = true,
    fetchPriorSnapshot,
  } = {}
) {
  let nextContext = context;
  let generation = null;
  let priorNormalizationJob = null;
  const previousFinancialYear =
    Number(context?.financialYear || 0) > 0 ? Number(context.financialYear) - 1 : null;

  if (
    autoAttachPrior &&
    context?.workspace?.id &&
    !context?.priorSourceDocument &&
    !Number(context?.workspace?.approved_prior_snapshot_id || 0)
  ) {
    const autoAttached = await autoAttachUniqueLegacyPriorSource({
      workspaceId: context.workspace.id,
      createdBy: requestedBy,
    });

    if (autoAttached?.workspace?.id) {
      nextContext = await resolveCurrentContext({
        legacyExcelFileId: context.legacyExcelFileId,
        workspaceId: autoAttached.workspace.id,
        allowBootstrap: false,
      });
    }
  }

  if (
    nextContext?.workspace?.id &&
    nextContext?.workspaceReadiness?.readiness?.priorCanonicalTbReady &&
    !nextContext?.workspaceReadiness?.readiness?.priorStatementReady
  ) {
    generation = await generateWorkspaceStatements(nextContext.workspace.id, {
      scope: "prior",
      requestedBy,
      priorStatus: status,
    });

    nextContext = await resolveCurrentContext({
      legacyExcelFileId: nextContext.legacyExcelFileId,
      workspaceId: nextContext.workspace.id,
      allowBootstrap: false,
    });
  }

  let previousSnapshot = null;
  if (typeof fetchPriorSnapshot === "function" && nextContext?.companyId && previousFinancialYear) {
    previousSnapshot = await fetchPriorSnapshot(nextContext.companyId, previousFinancialYear, {
      sourceDocumentId: nextContext?.priorSourceDocument?.id || null,
      legacySourceFileId: nextContext?.priorSourceDocument?.legacy_fs_source_file_id || null,
      approvedStatementSnapshotId: nextContext?.workspace?.approved_prior_snapshot_id || null,
    });

    if (!previousSnapshot) {
      previousSnapshot = await fetchPriorSnapshot(nextContext.companyId, previousFinancialYear);
    }
  }

  if (
    !previousSnapshot &&
    autoNormalizePrior &&
    nextContext?.workspace?.id &&
    nextContext?.priorSourceDocument?.legacy_fs_source_file_id
  ) {
    priorNormalizationJob = await ensureLegacyPriorNormalizationEnqueued({
      workspaceId: nextContext.workspace.id,
      requestedBy,
    });

    if (
      typeof fetchPriorSnapshot === "function" &&
      nextContext?.companyId &&
      previousFinancialYear &&
      ["snapshot_exists", "snapshot_repaired"].includes(String(priorNormalizationJob?.state || ""))
    ) {
      previousSnapshot = await fetchPriorSnapshot(nextContext.companyId, previousFinancialYear, {
        sourceDocumentId: nextContext?.priorSourceDocument?.id || null,
        legacySourceFileId: nextContext?.priorSourceDocument?.legacy_fs_source_file_id || null,
        approvedStatementSnapshotId: nextContext?.workspace?.approved_prior_snapshot_id || null,
      });
    }
  }

  return {
    context: nextContext,
    generation,
    previousFinancialYear,
    previousSnapshot: previousSnapshot || null,
    priorNormalizationJob: priorNormalizationJob || null,
  };
}

module.exports = {
  ensureCurrentStatementForContext,
  resolvePriorSnapshotForContext,
};
