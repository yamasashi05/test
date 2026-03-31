"use strict";

const pool = require("../../db").promise();
const { generateJson, resolveProvider } = require("../geminiClient");
const { resolveCurrentContext } = require("./currentContextResolver");
const {
  autoAttachUniqueLegacyPriorSource,
  getWorkspaceReadiness,
} = require("./reportingWorkspaceService");
const { normalizeSourceDocument } = require("./sourceNormalizationService");
const { generateWorkspaceStatements } = require("./statementGenerationService");

const PROMPT_VERSION = "prior-statement-grouping-v1";

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFC")
    .replace(/[()\-_/.,'"`]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactText(value) {
  return normalizeText(value).replace(/\s+/g, "");
}

function tokenizeText(value) {
  return normalizeText(value)
    .split(" ")
    .map((item) => item.trim())
    .filter(Boolean);
}

function clampConfidence(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  if (numeric < 0) return 0;
  if (numeric > 1) return 1;
  return Math.round(numeric * 1000) / 1000;
}

function buildModelName() {
  const provider = String(resolveProvider() || "unknown").trim().toLowerCase();
  if (provider === "openai") {
    return `openai:${process.env.OPENAI_TEXT_MODEL || "gpt-4o-mini"}`;
  }
  return `gemini:${process.env.GEMINI_MODEL || "gemini-2.5-flash"}`;
}

function buildAssistModelName({ usedLlm = false, usedFallback = false } = {}) {
  if (usedLlm && usedFallback) {
    try {
      return `hybrid:${buildModelName()}+local:prior_statement_heuristic_v1`;
    } catch {
      return "hybrid:llm+local:prior_statement_heuristic_v1";
    }
  }

  if (usedLlm) {
    try {
      return buildModelName();
    } catch {
      return "llm:unknown";
    }
  }

  return "local:prior_statement_heuristic_v1";
}

function isAiProviderFailure(err) {
  const code = String(err?.code || "").trim().toLowerCase();
  const status = Number(err?.status || 0) || 0;

  return (
    status === 401 ||
    status === 403 ||
    status === 429 ||
    code === "invalid_api_key" ||
    code === "insufficient_quota" ||
    code === "rate_limit_exceeded" ||
    code === "ai_missing_key" ||
    code === "openai_missing_key" ||
    code === "gemini_missing_key"
  );
}

function rootHintsFromAccountCode(accountCode = "") {
  const code = String(accountCode || "").trim();
  if (!code) return [];
  if (code.startsWith("11") || code.startsWith("12") || code.startsWith("13")) return ["A1", "A2"];
  if (code.startsWith("14") || code.startsWith("15") || code.startsWith("16") || code.startsWith("17")) return ["A2", "A1"];
  if (code.startsWith("21") || code.startsWith("22") || code.startsWith("23")) return ["L1", "L2"];
  if (code.startsWith("24") || code.startsWith("25") || code.startsWith("26") || code.startsWith("27")) return ["L2", "L1"];
  if (code.startsWith("31") || code.startsWith("32") || code.startsWith("33")) return ["O1"];
  if (code.startsWith("41") || code.startsWith("42") || code.startsWith("43") || code.startsWith("44")) return ["R1", "R2"];
  if (/^[5-7]/.test(code)) return ["E1", "E2", "E3", "E4", "E5"];
  return [];
}

async function fetchAccountGroupCatalog() {
  const [rows] = await pool.query(
    `SELECT id, group_code, group_name, category, sequence_type, mapping_keywords
     FROM account_groups
     ORDER BY group_code ASC`
  );

  return (rows || []).map((row) => ({
    id: Number(row.id || 0) || null,
    group_code: String(row.group_code || "").trim(),
    group_name: String(row.group_name || "").trim(),
    category: String(row.category || "").trim(),
    sequence_type: String(row.sequence_type || "").trim() || null,
    sub_groups: String(row.mapping_keywords || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean),
  }));
}

async function fetchQueueRowsForAssist({ excelFileId, queueIds = [], maxRows = 25 }) {
  const normalizedFileId = Number(excelFileId || 0) || null;
  if (!normalizedFileId) {
    const err = new Error("excel_file_id is required");
    err.status = 422;
    err.code = "MISSING_EXCEL_FILE_ID";
    throw err;
  }

  const filteredQueueIds = Array.from(
    new Set(
      (Array.isArray(queueIds) ? queueIds : [])
        .map((value) => Number(value || 0))
        .filter((value) => Number.isFinite(value) && value > 0)
    )
  );

  const where = ["s.file_id = ?", "q.status <> 'correct'"];
  const params = [normalizedFileId];

  if (filteredQueueIds.length) {
    where.push(`q.queue_id IN (${filteredQueueIds.map(() => "?").join(", ")})`);
    params.push(...filteredQueueIds);
  }

  params.push(Math.max(1, Math.min(50, Number(maxRows || 25))));

  const [rows] = await pool.query(
    `SELECT
        q.queue_id,
        q.batch_id,
        q.sheet_row_index,
        q.excel_row_id,
        q.account_code,
        q.account_name,
        q.suggested_group_id,
        q.suggested_group_code,
        q.suggested_group_name,
        q.reason,
        q.confidence,
        q.status,
        JSON_UNQUOTE(JSON_EXTRACT(er.row_data, '$."Sub Group"')) AS suggested_sub_group
     FROM lead_group_review_queue q
     JOIN lead_group_batch b ON b.batch_id = q.batch_id
     JOIN excel_sheets s ON s.id = b.excel_sheet_id
     LEFT JOIN excel_rows er ON er.id = q.excel_row_id
     WHERE ${where.join(" AND ")}
     ORDER BY q.sheet_row_index ASC, q.queue_id ASC
     LIMIT ?`,
    params
  );

  return rows || [];
}

async function fetchV2PriorStatementSnapshot(workspaceId, approvedPriorSnapshotId = null) {
  const params = [];
  let where = "workspace_id = ? AND snapshot_kind = 'prior'";
  params.push(Number(workspaceId));

  if (approvedPriorSnapshotId) {
    where += " AND id = ?";
    params.push(Number(approvedPriorSnapshotId));
  }

  const [[snapshot]] = await pool.query(
    `SELECT id, workspace_id, company_id, financial_year, snapshot_kind, status, approved_at, created_at
     FROM statement_snapshots
     WHERE ${where}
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

  if (!snapshot) return null;

  const [lines] = await pool.query(
    `SELECT id, statement_type, section_code, line_code, line_label, amount, comparative_amount, note_ref, source_ref_json
     FROM statement_snapshot_lines
     WHERE snapshot_id = ?
     ORDER BY statement_type ASC, section_code ASC, line_code ASC, id ASC`,
    [snapshot.id]
  );

  return {
    source_type: "statement_snapshots_v2",
    snapshot,
    lines: lines || [],
  };
}

async function fetchLegacyPriorFsSnapshot(companyId, financialYear, legacySourceFileId = null) {
  const where = [
    "company_id = ?",
    "financial_year = ?",
    "snapshot_type = 'prev_year_fs'",
    "statement_set_status IN ('approved', 'review_required', 'draft')",
  ];
  const params = [Number(companyId), Number(financialYear)];

  if (legacySourceFileId) {
    where.push("source_file_id = ?");
    params.push(Number(legacySourceFileId));
  }

  const [[snapshot]] = await pool.query(
    `SELECT id, company_id, financial_year, source_file_id, statement_set_status, is_active, approved_at, created_at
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
  ).catch((err) => {
    if (err?.code === "ER_NO_SUCH_TABLE") return [[]];
    throw err;
  });

  if (!snapshot) return null;

  const [lines] = await pool.query(
    `SELECT id, statement_type, section_code, line_code, line_name_th, line_name_en, note_no, amount
     FROM fs_snapshot_lines
     WHERE snapshot_id = ?
     ORDER BY statement_type ASC, display_order ASC, id ASC`,
    [snapshot.id]
  ).catch((err) => {
    if (err?.code === "ER_NO_SUCH_TABLE") return [[]];
    throw err;
  });

  return {
    source_type: "fs_snapshots",
    snapshot,
    lines: (lines || []).map((line) => ({
      id: line.id,
      statement_type: line.statement_type,
      section_code: line.section_code,
      line_code: line.line_code,
      line_label: line.line_name_th || line.line_name_en || line.line_code || null,
      amount: line.amount,
      source_ref_json: null,
    })),
  };
}

function normalizePriorReferenceLines(lines = [], groupCodeSet = new Set()) {
  return (lines || [])
    .map((line) => {
      let sourceRefJson = null;
      if (line?.source_ref_json) {
        try {
          sourceRefJson =
            typeof line.source_ref_json === "string"
              ? JSON.parse(line.source_ref_json)
              : line.source_ref_json;
        } catch {
          sourceRefJson = null;
        }
      }

      const canonicalTbLines = Array.isArray(sourceRefJson?.canonical_tb_lines)
        ? sourceRefJson.canonical_tb_lines.slice(0, 6)
        : [];

      const aliases = canonicalTbLines
        .flatMap((item) => [
          String(item?.account_code || "").trim(),
          String(item?.account_name || "").trim(),
        ])
        .filter(Boolean);

      const lineCode = String(line?.line_code || "").trim();
      const lineLabel = String(line?.line_label || "").trim();

      return {
        line_code: lineCode || null,
        line_label: lineLabel || lineCode || null,
        statement_type: String(line?.statement_type || "").trim() || null,
        section_code: String(line?.section_code || "").trim() || null,
        amount: Number(line?.amount || 0) || 0,
        group_code_hint: groupCodeSet.has(lineCode) ? lineCode : null,
        aliases,
      };
    })
    .filter((line) => line.line_label);
}

function buildPriorMatchesForRow(row, priorLines = []) {
  const accountName = String(row?.account_name || "").trim();
  const accountCode = String(row?.account_code || "").trim();
  const accountNameCompact = compactText(accountName);
  const accountTokens = tokenizeText(accountName);

  const matches = [];
  for (const priorLine of priorLines) {
    const labelCompact = compactText(priorLine.line_label);
    const aliasCompacts = (priorLine.aliases || []).map(compactText).filter(Boolean);
    const labelTokens = tokenizeText(priorLine.line_label);

    let score = 0;
    if (accountCode && (priorLine.aliases || []).includes(accountCode)) score += 120;
    if (accountNameCompact && labelCompact && (accountNameCompact.includes(labelCompact) || labelCompact.includes(accountNameCompact))) {
      score += 80;
    }
    if (accountNameCompact && aliasCompacts.some((alias) => alias && (accountNameCompact.includes(alias) || alias.includes(accountNameCompact)))) {
      score += 70;
    }

    const tokenMatches = labelTokens.filter((token) => token.length >= 2 && accountTokens.includes(token)).length;
    score += tokenMatches * 10;

    if (priorLine.group_code_hint) score += 5;

    if (score <= 0) continue;

    matches.push({
      score,
      line_code: priorLine.line_code,
      line_label: priorLine.line_label,
      group_code_hint: priorLine.group_code_hint,
      aliases: priorLine.aliases || [],
    });
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 5);
}

function buildCandidateGroupsForRow(row, groupCatalog = [], priorMatches = []) {
  const accountName = String(row?.account_name || "").trim();
  const accountCompact = compactText(accountName);
  const accountTokens = tokenizeText(accountName);
  const rootHints = rootHintsFromAccountCode(row?.account_code);

  const ranked = [];
  for (const group of groupCatalog) {
    const groupCompact = compactText(group.group_name);
    const keywordTokens = (group.sub_groups || []).flatMap((item) => tokenizeText(item));
    let score = 0;

    if (rootHints.some((hint) => group.group_code === hint || group.group_code.startsWith(`${hint}.`))) {
      score += 20;
    }

    if (accountCompact && groupCompact && (accountCompact.includes(groupCompact) || groupCompact.includes(accountCompact))) {
      score += 40;
    }

    score += keywordTokens.filter((token) => token.length >= 2 && accountTokens.includes(token)).length * 8;
    score += priorMatches.filter((item) => item.group_code_hint === group.group_code).length * 50;

    if (score <= 0) continue;
    ranked.push({
      score,
      group_code: group.group_code,
      group_name: group.group_name,
      category: group.category || null,
      sub_groups: group.sub_groups || [],
    });
  }

  if (!ranked.length) {
    const hinted = groupCatalog
      .filter((group) => rootHints.some((hint) => group.group_code === hint || group.group_code.startsWith(`${hint}.`)))
      .slice(0, 10)
      .map((group) => ({
        score: 1,
        group_code: group.group_code,
        group_name: group.group_name,
        category: group.category || null,
        sub_groups: group.sub_groups || [],
      }));

    return hinted;
  }

  return ranked.sort((a, b) => b.score - a.score).slice(0, 10);
}

function scoreTextOverlap(sourceValue, targetValue) {
  const sourceTokens = new Set(tokenizeText(sourceValue));
  const targetTokens = new Set(tokenizeText(targetValue));
  if (!sourceTokens.size || !targetTokens.size) return 0;

  let score = 0;
  for (const token of sourceTokens) {
    if (targetTokens.has(token)) score += 1;
  }
  return score;
}

function chooseSubGroupHeuristic(subGroups = [], accountName = "", aliases = []) {
  const normalizedAccount = normalizeText(accountName);
  if (!normalizedAccount) return null;

  let bestCandidate = null;
  let bestScore = 0;

  for (const subGroup of subGroups) {
    const candidate = String(subGroup || "").trim();
    if (!candidate) continue;

    const score = Math.max(
      scoreTextOverlap(candidate, normalizedAccount),
      ...aliases.map((alias) => scoreTextOverlap(candidate, alias))
    );

    if (score > bestScore) {
      bestCandidate = candidate;
      bestScore = score;
    }
  }

  return bestScore > 0 ? bestCandidate : null;
}

function buildHeuristicSuggestionForRow(row) {
  const accountName = String(row?.account_name || "").trim();
  const normalizedAccount = normalizeText(accountName);
  const compactAccount = compactText(accountName);
  const candidateGroups = Array.isArray(row?.candidate_groups) ? row.candidate_groups : [];
  const candidateGroupMap = new Map(
    candidateGroups.map((group) => [String(group.group_code || "").trim(), group])
  );
  const priorMatches = Array.isArray(row?.prior_matches) ? row.prior_matches : [];

  let bestMatch = null;
  let bestTier = -1;
  let bestScore = -1;

  for (const match of priorMatches) {
    const hintedGroupCode = String(match?.group_code_hint || "").trim();
    if (!candidateGroupMap.has(hintedGroupCode)) continue;

    const aliases = Array.isArray(match?.aliases) ? match.aliases : [];
    const compactAliases = aliases.map((alias) => compactText(alias)).filter(Boolean);

    if (compactAccount && compactAliases.includes(compactAccount)) {
      if (3 > bestTier) {
        bestMatch = match;
        bestTier = 3;
        bestScore = 999;
      }
      continue;
    }

    const containsScore = Math.max(
      0,
      ...aliases.map((alias) => {
        const compactAlias = compactText(alias);
        if (!compactAlias || !compactAccount) return 0;
        if (compactAccount.includes(compactAlias) || compactAlias.includes(compactAccount)) {
          return Math.max(compactAlias.length, compactAccount.length);
        }
        return 0;
      })
    );

    if (containsScore > 0) {
      if (2 > bestTier || (2 === bestTier && containsScore > bestScore)) {
        bestMatch = match;
        bestTier = 2;
        bestScore = containsScore;
      }
      continue;
    }

    const overlapScore = Math.max(
      0,
      ...aliases.map((alias) => scoreTextOverlap(alias, normalizedAccount))
    );

    if (overlapScore > 0) {
      if (1 > bestTier || (1 === bestTier && overlapScore > bestScore)) {
        bestMatch = match;
        bestTier = 1;
        bestScore = overlapScore;
      }
    }
  }

  if (!bestMatch) return null;

  const groupCode = String(bestMatch.group_code_hint || "").trim();
  const group = candidateGroupMap.get(groupCode);
  if (!group) return null;

  const aliases = Array.isArray(bestMatch.aliases) ? bestMatch.aliases : [];
  const suggestedSubGroup = chooseSubGroupHeuristic(group.sub_groups, accountName, aliases);

  let confidence = 0.74;
  if (bestTier >= 3) confidence = 0.92;
  else if (bestTier === 2) confidence = 0.87;
  else if (bestTier === 1 && bestScore >= 2) confidence = 0.83;
  else if (bestTier === 1) confidence = 0.78;

  return {
    queue_id: row.queue_id,
    group_code: groupCode,
    sub_group: suggestedSubGroup,
    confidence,
    matched_prior_line_label: bestMatch.line_label || null,
    reason: "Prior-year heuristic match from existing statement reference",
  };
}

function buildHeuristicSuggestions(rows = []) {
  return (rows || [])
    .map((row) => buildHeuristicSuggestionForRow(row))
    .filter(Boolean);
}

function chunkItems(items = [], chunkSize = 10) {
  const result = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    result.push(items.slice(index, index + chunkSize));
  }
  return result;
}

function buildPrompt({
  companyName,
  financialYear,
  previousFinancialYear,
  priorReference,
  rows,
}) {
  return [
    "You are an accounting classification assistant for Thai financial statements.",
    "Map each current-year trial balance account to the best account group code from the provided candidate groups.",
    "",
    "Important rules:",
    "1. Use only the provided candidate group codes for each row.",
    "2. Prefer prior-year statement evidence when it clearly matches the account meaning.",
    "3. If the match is weak or ambiguous, return group_code as null and keep confidence at 0.55 or lower.",
    "4. sub_group must be null or one of the sub_groups listed under the chosen candidate group.",
    "5. Return valid JSON only in the form {\"suggestions\": [...]}",
    "",
    `Current company: ${companyName || "Unknown company"}`,
    `Current financial year (BE): ${financialYear || "Unknown"}`,
    `Prior financial year (BE): ${previousFinancialYear || "Unknown"}`,
    `Prior reference source: ${priorReference?.source_type || "unknown"}`,
    "",
    "Rows to classify:",
    JSON.stringify(rows, null, 2),
    "",
    "Return JSON schema:",
    JSON.stringify(
      {
        suggestions: [
          {
            queue_id: 123,
            group_code: "A1.1",
            sub_group: "เงินสด",
            confidence: 0.91,
            reason: "Matched prior-year cash line and keyword evidence.",
            matched_prior_line_label: "เงินสดและรายการเทียบเท่าเงินสด",
          },
        ],
      },
      null,
      2
    ),
  ].join("\n");
}

async function resolvePriorReferenceForContext(context, requestedBy = null, groupCodeSet = new Set()) {
  let nextContext = context;

  if (
    nextContext?.workspace?.id &&
    !nextContext?.priorSourceDocument &&
    !Number(nextContext?.workspace?.approved_prior_snapshot_id || 0)
  ) {
    await autoAttachUniqueLegacyPriorSource({
      workspaceId: nextContext.workspace.id,
      createdBy: requestedBy,
    });

    nextContext = await resolveCurrentContext({
      legacyExcelFileId: nextContext.legacyExcelFileId,
      workspaceId: nextContext.workspace.id,
      allowBootstrap: false,
    });
  }

  const priorSourceDocumentId = Number(nextContext?.priorSourceDocument?.id || 0) || null;
  if (
    priorSourceDocumentId &&
    !nextContext?.workspaceReadiness?.readiness?.priorCanonicalTbReady
  ) {
    await normalizeSourceDocument(priorSourceDocumentId, { requestedBy });

    nextContext = await resolveCurrentContext({
      legacyExcelFileId: nextContext.legacyExcelFileId,
      workspaceId: nextContext.workspace.id,
      allowBootstrap: false,
    });
  }

  if (
    nextContext?.workspace?.id &&
    nextContext?.workspaceReadiness?.readiness?.priorCanonicalTbReady &&
    !nextContext?.workspaceReadiness?.readiness?.priorStatementReady
  ) {
    await generateWorkspaceStatements(nextContext.workspace.id, {
      scope: "prior",
      requestedBy,
      priorStatus: "review_required",
    });

    nextContext = await resolveCurrentContext({
      legacyExcelFileId: nextContext.legacyExcelFileId,
      workspaceId: nextContext.workspace.id,
      allowBootstrap: false,
    });
  }

  const workspace = nextContext?.workspace || null;
  const readiness = nextContext?.workspaceReadiness || null;
  const priorSnapshotId =
    Number(workspace?.approved_prior_snapshot_id || 0) ||
    Number(readiness?.snapshots?.priorStatement?.id || 0) ||
    null;

  let reference = null;
  if (workspace?.id) {
    reference = await fetchV2PriorStatementSnapshot(workspace.id, priorSnapshotId);
  }

  if (!reference && nextContext?.companyId && nextContext?.financialYear) {
    reference = await fetchLegacyPriorFsSnapshot(
      nextContext.companyId,
      Number(nextContext.financialYear) - 1,
      nextContext?.priorSourceDocument?.legacy_fs_source_file_id || null
    );
  }

  if (!reference) {
    const err = new Error("Prior-year statement reference is not ready. Import or normalize the prior source first.");
    err.status = 422;
    err.code = "PRIOR_REFERENCE_NOT_READY";
    throw err;
  }

  return {
    context: nextContext,
    priorReference: {
      source_type: reference.source_type,
      snapshot_id: Number(reference.snapshot?.id || 0) || null,
      financial_year: Number(reference.snapshot?.financial_year || 0) || null,
      lines: normalizePriorReferenceLines(reference.lines || [], groupCodeSet),
    },
  };
}

async function resolveExcelRowId(row) {
  const directId = Number(row?.excel_row_id || 0) || null;
  if (directId) return directId;

  const batchId = Number(row?.batch_id || 0) || null;
  const accountCode = String(row?.account_code || "").trim();
  if (!batchId || !accountCode) return null;

  const [[matched]] = await pool.query(
    `SELECT r.id
     FROM lead_group_batch b
     JOIN excel_rows r
       ON r.sheet_id = b.excel_sheet_id
     WHERE b.batch_id = ?
       AND TRIM(JSON_UNQUOTE(JSON_EXTRACT(r.row_data, '$."Account code"'))) = TRIM(?)
     LIMIT 1`,
    [batchId, accountCode]
  );

  return Number(matched?.id || 0) || null;
}

async function applySuggestion({
  row,
  suggestion,
  groupMap,
  resetStatusToPending = false,
  modelName,
}) {
  const groupCode = String(suggestion?.group_code || "").trim();
  const group = groupMap.get(groupCode) || null;
  if (!group) {
    return {
      queue_id: row.queue_id,
      applied: false,
      reason: "invalid_group_code",
    };
  }

  const allowedSubGroups = Array.isArray(group.sub_groups) ? group.sub_groups : [];
  const requestedSubGroup = String(suggestion?.sub_group || "").trim();
  const subGroup = allowedSubGroups.includes(requestedSubGroup) ? requestedSubGroup : null;
  const reasonParts = [String(suggestion?.reason || "").trim()];
  if (String(suggestion?.matched_prior_line_label || "").trim()) {
    reasonParts.push(`Prior: ${String(suggestion.matched_prior_line_label).trim()}`);
  }
  const finalReason = reasonParts.filter(Boolean).join(" | ").slice(0, 2000) || null;
  const confidence = clampConfidence(suggestion?.confidence);

  await pool.query(
    `UPDATE lead_group_review_queue
     SET
       suggested_group_id = ?,
       suggested_group_code = ?,
       suggested_group_name = ?,
       reason = ?,
       confidence = ?,
       model_name = ?,
       prompt_version = ?,
       status = CASE
         WHEN ? = 1 AND status <> 'correct' THEN 'pending'
         ELSE status
       END
     WHERE queue_id = ?`,
    [
      group.id,
      group.group_code,
      group.group_name,
      finalReason,
      confidence,
      modelName,
      PROMPT_VERSION,
      resetStatusToPending ? 1 : 0,
      Number(row.queue_id),
    ]
  );

  const excelRowId = await resolveExcelRowId(row);
  if (excelRowId) {
    await pool.query(
      `UPDATE excel_rows
       SET row_data = JSON_SET(
         COALESCE(row_data, JSON_OBJECT()),
         '$."Group"', ?,
         '$."Group Name"', ?,
         '$."Sub Group"', ?
       )
       WHERE id = ?`,
      [group.group_code, group.group_name, subGroup || null, excelRowId]
    );
  }

  return {
    queue_id: row.queue_id,
    applied: true,
    group_code: group.group_code,
    group_name: group.group_name,
    suggested_sub_group: subGroup,
    confidence,
    reason: finalReason,
  };
}

async function assistQueueGroupingWithPriorStatement({
  excelFileId,
  queueIds = [],
  maxRows = 25,
  requestedBy = null,
  resetStatusToPending = false,
}) {
  const queueRows = await fetchQueueRowsForAssist({
    excelFileId,
    queueIds,
    maxRows,
  });

  if (!queueRows.length) {
    const err = new Error("No review queue rows found for this file");
    err.status = 404;
    err.code = "QUEUE_ROWS_NOT_FOUND";
    throw err;
  }

  const groupCatalog = await fetchAccountGroupCatalog();
  const groupMap = new Map(groupCatalog.map((item) => [item.group_code, item]));
  const groupCodeSet = new Set(groupCatalog.map((item) => item.group_code));

  const baseContext = await resolveCurrentContext({
    legacyExcelFileId: excelFileId,
    allowBootstrap: true,
    createdBy: requestedBy,
  });

  const { context, priorReference } = await resolvePriorReferenceForContext(
    baseContext,
    requestedBy,
    groupCodeSet
  );

  const preparedRows = queueRows.map((row) => {
    const priorMatches = buildPriorMatchesForRow(row, priorReference.lines);
    const candidateGroups = buildCandidateGroupsForRow(row, groupCatalog, priorMatches);
    return {
      queue_id: Number(row.queue_id),
      account_code: String(row.account_code || "").trim() || null,
      account_name: String(row.account_name || "").trim() || null,
      existing_suggestion: row.suggested_group_code
        ? {
            group_code: String(row.suggested_group_code || "").trim(),
            group_name: String(row.suggested_group_name || "").trim() || null,
            sub_group: String(row.suggested_sub_group || "").trim() || null,
            confidence: row.confidence != null ? Number(row.confidence) : null,
          }
        : null,
      candidate_groups: candidateGroups.map((group) => ({
        group_code: group.group_code,
        group_name: group.group_name,
        category: group.category,
        sub_groups: group.sub_groups,
      })),
      prior_matches: priorMatches.map((match) => ({
        line_code: match.line_code,
        line_label: match.line_label,
        group_code_hint: match.group_code_hint,
        aliases: match.aliases,
      })),
    };
  });

  const batches = chunkItems(preparedRows, 10);
  const allSuggestions = [];
  let usedLlm = false;
  let usedFallback = false;
  let providerWarning = null;
  let canUseLlm = true;

  for (const batch of batches) {
    if (canUseLlm) {
      const prompt = buildPrompt({
        companyName: context?.companyName,
        financialYear: context?.financialYear,
        previousFinancialYear: Number(context?.financialYear || 0) > 0 ? Number(context.financialYear) - 1 : null,
        priorReference,
        rows: batch,
      });

      try {
        const payload = await generateJson(prompt, {
          system:
            "Return JSON only. Use accounting meaning plus prior-year references to choose the best group_code. Never invent group codes.",
          temperature: 0.1,
          maxOutputTokens: 4000,
        });

        const suggestions = Array.isArray(payload?.suggestions) ? payload.suggestions : [];
        allSuggestions.push(...suggestions);
        usedLlm = true;
        continue;
      } catch (err) {
        if (!isAiProviderFailure(err)) {
          throw err;
        }
        canUseLlm = false;
        usedFallback = true;
        providerWarning = providerWarning || String(err?.message || err?.code || "AI provider unavailable");
      }
    }

    allSuggestions.push(...buildHeuristicSuggestions(batch));
  }

  const suggestionMap = new Map();
  for (const suggestion of allSuggestions) {
    const queueId = Number(suggestion?.queue_id || 0) || null;
    if (!queueId) continue;
    suggestionMap.set(queueId, suggestion);
  }

  const modelName = buildAssistModelName({ usedLlm, usedFallback });
  const applied = [];
  const skipped = [];

  for (const row of queueRows) {
    const suggestion = suggestionMap.get(Number(row.queue_id));
    if (!suggestion || !String(suggestion.group_code || "").trim()) {
      skipped.push({
        queue_id: row.queue_id,
        applied: false,
        reason: "no_valid_suggestion",
      });
      continue;
    }

    const result = await applySuggestion({
      row,
      suggestion,
      groupMap,
      resetStatusToPending,
      modelName,
    });

    if (result.applied) applied.push(result);
    else skipped.push(result);
  }

  return {
    assist_mode: usedLlm ? (usedFallback ? "mixed" : "llm") : "heuristic_fallback",
    provider_warning: providerWarning,
    workspace_id: context?.workspace?.id || null,
    company_id: context?.companyId || null,
    financial_year: context?.financialYear || null,
    prior_reference: {
      source_type: priorReference.source_type,
      snapshot_id: priorReference.snapshot_id,
      financial_year: priorReference.financial_year,
      line_count: priorReference.lines.length,
    },
    totals: {
      requested: queueRows.length,
      suggested: suggestionMap.size,
      applied: applied.length,
      skipped: skipped.length,
    },
    applied,
    skipped,
  };
}

module.exports = {
  PROMPT_VERSION,
  assistQueueGroupingWithPriorStatement,
};
