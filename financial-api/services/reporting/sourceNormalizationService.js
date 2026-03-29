const pool = require("../../db").promise();
const {
  getStatementSnapshotMetadataField,
  serializeStatementSnapshotMetadata,
} = require("./statementSnapshotStorage");

const NORMALIZER_VERSION = "2026-03-27.1";

function parseJson(value) {
  if (value == null) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function toNumber(value) {
  if (value == null || value === "") return null;
  const numeric = Number(String(value).replace(/,/g, "").trim());
  return Number.isFinite(numeric) ? numeric : null;
}

function normalizeKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙]+/g, "");
}

function getFieldValue(row, matchers = []) {
  if (!row || typeof row !== "object") return null;
  const entries = Object.entries(row);

  for (const matcher of matchers) {
    for (const [key, value] of entries) {
      const normalized = normalizeKey(key);
      if (typeof matcher === "string" && normalized === normalizeKey(matcher)) {
        return value;
      }
      if (matcher instanceof RegExp && matcher.test(normalized)) {
        return value;
      }
    }
  }

  return null;
}

function cleanQuotedText(value) {
  return String(value || "")
    .trim()
    .replace(/^"+|"+$/g, "");
}

function extractTbAccount(row) {
  if (!row || typeof row !== "object") return null;

  const code = String(
    getFieldValue(row, [
      "accountcode",
      "เลขผังบัญชี",
      /account.*code/,
      /^code$/,
    ]) || ""
  ).trim();
  const name = String(
    getFieldValue(row, [
      "accountname",
      "ชื่อบัญชี",
      /account.*name/,
      /^name$/,
    ]) || ""
  ).trim();

  const rawBalance =
    toNumber(
      getFieldValue(row, [
        "currentbalance",
        "endingbalance",
        "balance",
        "ยอดคงเหลือ",
        "คงเหลือ",
        /.*balance$/,
      ])
    ) ??
    null;
  const rawDebit = toNumber(
    getFieldValue(row, [
      "debit",
      "เดบิต",
      /.*debit$/,
    ])
  );
  const rawCredit = toNumber(
    getFieldValue(row, [
      "credit",
      "เครดิต",
      /.*credit$/,
    ])
  );

  const normalizedBalance =
    rawBalance != null
      ? rawBalance
      : rawDebit != null || rawCredit != null
        ? Number((rawDebit || 0) - (rawCredit || 0))
        : null;
  const groupCode = String(
    getFieldValue(row, [
      "group",
      "groupcode",
      /^group$/,
      /group.*code/,
    ]) || ""
  ).trim();
  const groupName = String(
    getFieldValue(row, [
      "groupname",
      /group.*name/,
    ]) || ""
  ).trim();

  const normalizedCode = String(code || "").trim().toLowerCase();
  const normalizedName = String(name || "").trim().toLowerCase();
  if (
    ["total", "grandtotal", "subtotal"].includes(normalizedCode) ||
    normalizedName === "รวมทั้งสิ้น" ||
    normalizedName === "รวม" ||
    normalizedName === "รวมย่อย" ||
    normalizedName === "total" ||
    normalizedName === "grand total" ||
    normalizedName === "subtotal"
  ) {
    return null;
  }

  if (!code && !name) return null;
  if (normalizedBalance == null && rawDebit == null && rawCredit == null) return null;

  return {
    account_code: code || null,
    account_name: cleanQuotedText(name) || code || "Unknown account",
    raw_debit: rawDebit,
    raw_credit: rawCredit,
    raw_balance: rawBalance,
    normalized_balance: normalizedBalance,
    sign_type:
      normalizedBalance == null
        ? null
        : normalizedBalance < 0
          ? "credit"
          : "debit",
    group_code: groupCode || null,
    group_name: groupName || null,
  };
}

function buildGroupingLookupKey(accountCode, accountName) {
  const code = String(accountCode || "").trim();
  if (code) return `code:${code}`;

  const normalizedName = normalizeKey(cleanQuotedText(accountName));
  return normalizedName ? `name:${normalizedName}` : null;
}

async function findLeadLikeSheet(fileId) {
  const [[exact]] = await pool.query(
    `SELECT id, sheet_name
     FROM excel_sheets
     WHERE file_id = ?
       AND LOWER(TRIM(sheet_name)) = 'lead'
     LIMIT 1`,
    [Number(fileId)]
  );
  if (exact) return exact;

  const [[partial]] = await pool.query(
    `SELECT id, sheet_name
     FROM excel_sheets
     WHERE file_id = ?
       AND LOWER(sheet_name) LIKE '%lead%'
     ORDER BY sheet_index ASC, id ASC
     LIMIT 1`,
    [Number(fileId)]
  );
  return partial || null;
}

async function buildLeadGroupingMap(fileId) {
  const leadSheet = await findLeadLikeSheet(fileId);
  if (!leadSheet?.id) return new Map();

  const [rows] = await pool.query(
    `SELECT row_index, row_data
     FROM excel_rows
     WHERE sheet_id = ?
     ORDER BY row_index ASC`,
    [leadSheet.id]
  );

  const map = new Map();
  for (const row of rows || []) {
    const rowData = parseJson(row.row_data);
    const accountCode = String(
      getFieldValue(rowData, [
        "accountcode",
        /account.*code/,
        /^code$/,
      ]) || ""
    ).trim();
    const accountName = cleanQuotedText(
      getFieldValue(rowData, [
        "accountname",
        /account.*name/,
        /^name$/,
      ])
    );
    const groupCode = String(
      getFieldValue(rowData, [
        "group",
        "groupcode",
        /^group$/,
        /group.*code/,
      ]) || ""
    ).trim();
    const groupName = cleanQuotedText(
      getFieldValue(rowData, [
        "groupname",
        /group.*name/,
      ])
    );
    const subGroup = cleanQuotedText(
      getFieldValue(rowData, [
        "subgroup",
        /sub.*group/,
      ])
    );

    if (!groupCode && !groupName && !subGroup) continue;

    const key = buildGroupingLookupKey(accountCode, accountName);
    if (!key) continue;

    map.set(key, {
      group_code: groupCode || null,
      group_name: groupName || null,
      sub_group: subGroup || null,
      sheet_id: leadSheet.id,
      sheet_name: leadSheet.sheet_name,
      row_index: row.row_index,
    });
  }

  return map;
}

function resolveGroupingFromMap(groupingMap, account) {
  if (!groupingMap || !account) return null;

  const codeKey = buildGroupingLookupKey(account.account_code, null);
  if (codeKey && groupingMap.has(codeKey)) return groupingMap.get(codeKey);

  const nameKey = buildGroupingLookupKey(null, account.account_name);
  if (nameKey && groupingMap.has(nameKey)) return groupingMap.get(nameKey);

  return null;
}

async function buildWorkspaceCurrentGroupingMap(workspaceId) {
  if (!workspaceId) return new Map();

  const [[row]] = await pool.query(
    `SELECT sd.legacy_excel_file_id
     FROM reporting_workspaces rw
     LEFT JOIN source_documents sd ON sd.id = rw.current_source_document_id
     WHERE rw.id = ?
     LIMIT 1`,
    [Number(workspaceId)]
  );

  if (!row?.legacy_excel_file_id) return new Map();
  return buildLeadGroupingMap(row.legacy_excel_file_id);
}

async function createOrUpdateReviewTask({
  workspaceId = null,
  sourceDocumentId = null,
  taskType,
  title,
  severity = "medium",
  payload = null,
}) {
  const [[existing]] = await pool.query(
    `SELECT id
     FROM review_tasks_v2
     WHERE workspace_id <=> ?
       AND target_type = 'source_document'
       AND target_id <=> ?
       AND domain_name = ?
       AND status = 'open'
     ORDER BY id DESC
     LIMIT 1`,
    [workspaceId || null, sourceDocumentId || null, taskType]
  );

  if (existing?.id) {
    await pool.query(
      `UPDATE review_tasks_v2
       SET title = ?, severity = ?, detail_json = ?
       WHERE id = ?`,
      [title, severity, payload ? JSON.stringify(payload) : null, existing.id]
    );
    return existing.id;
  }

  const [result] = await pool.query(
    `INSERT INTO review_tasks_v2
      (workspace_id, domain_name, target_type, target_id, status, severity, title, detail_json)
     VALUES (?, ?, 'source_document', ?, 'open', ?, ?, ?)`,
    [
      workspaceId || null,
      taskType,
      sourceDocumentId || null,
      severity,
      title,
      payload ? JSON.stringify(payload) : null,
    ]
  );

  return result.insertId;
}

async function updateSourceDocumentState(sourceDocumentId, parserStatus, reviewStatus = null, metadataPatch = null) {
  const [[row]] = await pool.query(
    `SELECT metadata_json
     FROM source_documents
     WHERE id = ?
     LIMIT 1`,
    [Number(sourceDocumentId)]
  );

  const metadata = parseJson(row?.metadata_json) || {};
  const nextMetadata =
    metadataPatch && typeof metadataPatch === "object"
      ? { ...metadata, ...metadataPatch }
      : metadata;

  await pool.query(
    `UPDATE source_documents
     SET parser_status = ?,
         review_status = COALESCE(?, review_status),
         metadata_json = ?
     WHERE id = ?`,
    [
      parserStatus,
      reviewStatus,
      JSON.stringify(nextMetadata),
      Number(sourceDocumentId),
    ]
  );
}

async function findInputLikeSheet(fileId) {
  const [[exact]] = await pool.query(
    `SELECT id, sheet_name
     FROM excel_sheets
     WHERE file_id = ?
       AND LOWER(TRIM(sheet_name)) = 'input'
     LIMIT 1`,
    [Number(fileId)]
  );
  if (exact) return exact;

  const [sheets] = await pool.query(
    `SELECT id, sheet_name, sheet_index
     FROM excel_sheets
     WHERE file_id = ?
     ORDER BY sheet_index ASC, id ASC`,
    [Number(fileId)]
  );

  let best = null;
  for (const sheet of sheets) {
    const [rows] = await pool.query(
      `SELECT row_data
       FROM excel_rows
       WHERE sheet_id = ?
       ORDER BY row_index ASC
       LIMIT 50`,
      [sheet.id]
    );

    let accountRows = 0;
    for (const row of rows) {
      if (extractTbAccount(parseJson(row.row_data))) accountRows += 1;
    }

    const normalizedSheetName = normalizeKey(sheet.sheet_name);
    const score =
      accountRows * 10 +
      (normalizedSheetName.includes("input") ? 30 : 0) +
      (normalizedSheetName.includes("lead") ? 12 : 0) +
      (normalizedSheetName.includes("tb") ? 10 : 0);

    if (!best || score > best.score) {
      best = {
        id: sheet.id,
        sheet_name: sheet.sheet_name,
        score,
        accountRows,
      };
    }
  }

  return best && best.accountRows >= 2
    ? { id: best.id, sheet_name: best.sheet_name }
    : null;
}

async function upsertCanonicalTbSnapshot({
  workspaceId = null,
  sourceDocumentId,
  companyId,
  financialYear,
  basis,
  parserName,
  parserVersion = NORMALIZER_VERSION,
  diagnostics = null,
  lines,
  createdBy = null,
}) {
  const [[existing]] = await pool.query(
    `SELECT id
     FROM canonical_tb_snapshots
     WHERE source_document_id = ?
     ORDER BY id DESC
     LIMIT 1`,
    [Number(sourceDocumentId)]
  );

  let snapshotId = existing?.id || null;
  if (!snapshotId) {
    const [insertResult] = await pool.query(
      `INSERT INTO canonical_tb_snapshots
        (workspace_id, source_document_id, company_id, financial_year, basis, status, parser_name, parser_version, diagnostics_json, created_by)
       VALUES (?, ?, ?, ?, ?, 'normalized', ?, ?, ?, ?)`,
      [
        workspaceId || null,
        Number(sourceDocumentId),
        Number(companyId),
        Number(financialYear),
        basis,
        parserName || null,
        parserVersion,
        diagnostics ? JSON.stringify(diagnostics) : null,
        createdBy || null,
      ]
    );
    snapshotId = insertResult.insertId;
  } else {
    await pool.query(
      `UPDATE canonical_tb_snapshots
       SET workspace_id = ?,
           company_id = ?,
           financial_year = ?,
           basis = ?,
           status = 'normalized',
           parser_name = ?,
           parser_version = ?,
           diagnostics_json = ?
       WHERE id = ?`,
      [
        workspaceId || null,
        Number(companyId),
        Number(financialYear),
        basis,
        parserName || null,
        parserVersion,
        diagnostics ? JSON.stringify(diagnostics) : null,
        snapshotId,
      ]
    );
    await pool.query(`DELETE FROM canonical_tb_lines WHERE snapshot_id = ?`, [snapshotId]);
  }

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    await pool.query(
      `INSERT INTO canonical_tb_lines
        (snapshot_id, line_no, account_code, account_name, raw_debit, raw_credit, raw_balance, normalized_balance, sign_type, group_code, group_name, source_ref_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        snapshotId,
        index + 1,
        line.account_code || null,
        line.account_name || null,
        line.raw_debit != null ? Number(line.raw_debit) : 0,
        line.raw_credit != null ? Number(line.raw_credit) : 0,
        line.raw_balance != null ? Number(line.raw_balance) : 0,
        line.normalized_balance != null ? Number(line.normalized_balance) : 0,
        line.sign_type || null,
        line.group_code || null,
        line.group_name || null,
        line.source_ref_json ? JSON.stringify(line.source_ref_json) : null,
      ]
    );
  }

  return snapshotId;
}

async function upsertStatementSnapshot({
  workspaceId = null,
  sourceDocumentId,
  companyId,
  financialYear,
  snapshotKind,
  basis,
  status,
  diagnostics = null,
  createdBy = null,
  approvedAt = null,
  approvedBy = null,
  lines,
}) {
  const metadataField = await getStatementSnapshotMetadataField();
  const serializedDiagnostics = serializeStatementSnapshotMetadata(diagnostics);
  const [[existing]] = await pool.query(
    `SELECT id
     FROM statement_snapshots
     WHERE source_document_id = ?
     ORDER BY id DESC
     LIMIT 1`,
    [Number(sourceDocumentId)]
  );

  let snapshotId = existing?.id || null;
  if (!snapshotId) {
    const insertColumns = [
      "workspace_id",
      "source_document_id",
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
      Number(sourceDocumentId),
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

    const [insertResult] = await pool.query(
      `INSERT INTO statement_snapshots
        (${insertColumns.join(", ")})
       VALUES (${placeholders})`,
      insertValues
    );
    snapshotId = insertResult.insertId;
  } else {
    const updateSets = [
      "workspace_id = ?",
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

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    await pool.query(
      `INSERT INTO statement_snapshot_lines
        (snapshot_id, statement_type, section_code, line_code, line_label, amount, comparative_amount, note_ref, source_ref_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        snapshotId,
        line.statement_type || "BS",
        line.section_code || null,
        line.line_code || `line_${index + 1}`,
        line.line_label || line.line_code || `line_${index + 1}`,
        line.amount != null ? Number(line.amount) : 0,
        line.comparative_amount != null ? Number(line.comparative_amount) : null,
        line.note_ref || null,
        line.source_ref_json ? JSON.stringify(line.source_ref_json) : null,
      ]
    );
  }

  return snapshotId;
}

async function normalizeLegacyExcelSource(sourceDocument, requestedBy = null) {
  const legacyExcelFileId = Number(sourceDocument.legacy_excel_file_id || 0);
  const sheet = await findInputLikeSheet(legacyExcelFileId);
  const groupingMap = await buildLeadGroupingMap(legacyExcelFileId);
  if (!sheet?.id) {
    const taskId = await createOrUpdateReviewTask({
      workspaceId: sourceDocument.workspace_id,
      sourceDocumentId: sourceDocument.id,
      taskType: "SOURCE_NORMALIZATION_FAILED",
      title: "Current workbook has no Input-like sheet to normalize",
      severity: "high",
      payload: {
        legacy_excel_file_id: legacyExcelFileId,
      },
    });
    await updateSourceDocumentState(sourceDocument.id, "needs_review", "open", {
      normalization_error: "input_like_sheet_not_found",
      review_task_id: taskId,
    });
    return { ok: false, kind: "tb", reviewTaskId: taskId, state: "needs_review" };
  }

  const [rows] = await pool.query(
    `SELECT row_index, row_data
     FROM excel_rows
     WHERE sheet_id = ?
     ORDER BY row_index ASC`,
    [sheet.id]
  );

  const lines = rows
    .map((row) => {
      const account = extractTbAccount(parseJson(row.row_data));
      if (!account) return null;
      const grouping = resolveGroupingFromMap(groupingMap, account);
      return {
        ...account,
        group_code: account.group_code || grouping?.group_code || null,
        group_name: account.group_name || grouping?.group_name || null,
        source_ref_json: {
          legacy_excel_file_id: legacyExcelFileId,
          sheet_id: sheet.id,
          sheet_name: sheet.sheet_name,
          row_index: row.row_index,
          row_data: parseJson(row.row_data),
          lead_grouping: grouping
            ? {
                group_code: grouping.group_code,
                group_name: grouping.group_name,
                sub_group: grouping.sub_group,
                sheet_id: grouping.sheet_id,
                sheet_name: grouping.sheet_name,
                row_index: grouping.row_index,
              }
            : null,
        },
      };
    })
    .filter(Boolean);

  if (!lines.length) {
    const taskId = await createOrUpdateReviewTask({
      workspaceId: sourceDocument.workspace_id,
      sourceDocumentId: sourceDocument.id,
      taskType: "SOURCE_NORMALIZATION_FAILED",
      title: "Current workbook did not yield any canonical TB lines",
      severity: "high",
      payload: {
        legacy_excel_file_id: legacyExcelFileId,
        sheet_id: sheet.id,
      },
    });
    await updateSourceDocumentState(sourceDocument.id, "needs_review", "open", {
      normalization_error: "canonical_tb_lines_empty",
      review_task_id: taskId,
    });
    return { ok: false, kind: "tb", reviewTaskId: taskId, state: "needs_review" };
  }

  const basis = String(sourceDocument.source_role || "").startsWith("prev_") ? "prior" : "current";
  const snapshotId = await upsertCanonicalTbSnapshot({
    workspaceId: sourceDocument.workspace_id,
    sourceDocumentId: sourceDocument.id,
    companyId: sourceDocument.company_id,
    financialYear: sourceDocument.financial_year,
    basis,
    parserName: "legacy_excel_input_normalizer",
    diagnostics: {
      normalizer_version: NORMALIZER_VERSION,
      legacy_excel_file_id: legacyExcelFileId,
      source_sheet_name: sheet.sheet_name,
      source_sheet_id: sheet.id,
      line_count: lines.length,
      lead_grouping_matches: lines.filter((line) => line.group_code || line.group_name).length,
    },
    lines,
    createdBy: requestedBy,
  });

  if (sourceDocument.workspace_id && basis === "current") {
    await pool.query(
      `UPDATE reporting_workspaces
       SET current_tb_snapshot_id = ?
       WHERE id = ?`,
      [snapshotId, sourceDocument.workspace_id]
    );
  }

  await updateSourceDocumentState(sourceDocument.id, "normalized", "approved", {
    canonical_tb_snapshot_id: snapshotId,
  });

  return { ok: true, kind: "tb", snapshotId, state: "normalized" };
}

async function normalizeLegacyTbSource(sourceDocument, requestedBy = null) {
  const legacySourceFileId = Number(sourceDocument.legacy_fs_source_file_id || 0);
  const workspaceGroupingMap = await buildWorkspaceCurrentGroupingMap(sourceDocument.workspace_id);
  const [[legacySnapshot]] = await pool.query(
    `SELECT *
     FROM tb_snapshots
     WHERE source_file_id = ?
     ORDER BY
       CASE
         WHEN status = 'approved' THEN 0
         WHEN status = 'review_required' THEN 1
         WHEN status = 'draft' THEN 2
         ELSE 9
       END ASC,
       is_active DESC,
       approved_at DESC,
       id DESC
     LIMIT 1`,
    [legacySourceFileId]
  );

  if (!legacySnapshot?.id) {
    const taskId = await createOrUpdateReviewTask({
      workspaceId: sourceDocument.workspace_id,
      sourceDocumentId: sourceDocument.id,
      taskType: "LEGACY_TB_SNAPSHOT_MISSING",
      title: "Prior TB source has no legacy tb_snapshot to mirror",
      severity: "high",
      payload: {
        legacy_fs_source_file_id: legacySourceFileId,
      },
    });
    await updateSourceDocumentState(sourceDocument.id, "needs_review", "open", {
      normalization_error: "legacy_tb_snapshot_missing",
      review_task_id: taskId,
    });
    return { ok: false, kind: "tb", reviewTaskId: taskId, state: "needs_review" };
  }

  const [legacyLines] = await pool.query(
    `SELECT *
     FROM tb_snapshot_lines
     WHERE tb_snapshot_id = ?
     ORDER BY id ASC`,
    [legacySnapshot.id]
  );

  const lines = legacyLines.map((line) => {
    const grouping = resolveGroupingFromMap(workspaceGroupingMap, {
      account_code: line.account_code || null,
      account_name: line.account_name || null,
    });

    return {
      account_code: line.account_code || null,
      account_name: line.account_name || null,
      raw_debit: toNumber(line.debit),
      raw_credit: toNumber(line.credit),
      raw_balance: toNumber(line.ending_balance),
      normalized_balance: toNumber(line.ending_balance),
      sign_type:
        Number(line.ending_balance || 0) < 0
          ? "credit"
          : "debit",
      group_code: line.mapped_line_code || grouping?.group_code || null,
      group_name: grouping?.group_name || null,
      source_ref_json: {
        legacy_tb_snapshot_id: legacySnapshot.id,
        legacy_tb_snapshot_line_id: line.id,
        mapped_statement_type: line.mapped_statement_type || null,
        mapped_line_code: line.mapped_line_code || null,
        mapping_confidence: line.mapping_confidence || null,
        raw_row_json: parseJson(line.raw_row_json),
        workspace_grouping_fallback: grouping
          ? {
              group_code: grouping.group_code,
              group_name: grouping.group_name,
              sub_group: grouping.sub_group,
              sheet_id: grouping.sheet_id,
              sheet_name: grouping.sheet_name,
              row_index: grouping.row_index,
            }
          : null,
      },
    };
  });

  const snapshotId = await upsertCanonicalTbSnapshot({
    workspaceId: sourceDocument.workspace_id,
    sourceDocumentId: sourceDocument.id,
    companyId: sourceDocument.company_id,
    financialYear: sourceDocument.financial_year,
    basis: "prior",
    parserName: "legacy_tb_snapshot_mirror",
    diagnostics: {
      normalizer_version: NORMALIZER_VERSION,
      legacy_tb_snapshot_id: legacySnapshot.id,
      legacy_status: legacySnapshot.status,
      line_count: lines.length,
      workspace_grouping_matches: lines.filter((line) => line.group_code || line.group_name).length,
    },
    lines,
    createdBy: requestedBy,
  });

  await updateSourceDocumentState(sourceDocument.id, "normalized", "approved", {
    canonical_tb_snapshot_id: snapshotId,
    legacy_tb_snapshot_id: legacySnapshot.id,
  });

  return { ok: true, kind: "tb", snapshotId, state: "normalized" };
}

async function normalizeLegacyFsSource(sourceDocument, requestedBy = null) {
  const legacySourceFileId = Number(sourceDocument.legacy_fs_source_file_id || 0);
  const [[legacySnapshot]] = await pool.query(
    `SELECT *
     FROM fs_snapshots
     WHERE source_file_id = ?
     ORDER BY
       CASE
         WHEN statement_set_status = 'approved' THEN 0
         WHEN statement_set_status = 'review_required' THEN 1
         WHEN statement_set_status = 'draft' THEN 2
         ELSE 9
       END ASC,
       is_active DESC,
       approved_at DESC,
       id DESC
     LIMIT 1`,
    [legacySourceFileId]
  );

  if (!legacySnapshot?.id) {
    const taskId = await createOrUpdateReviewTask({
      workspaceId: sourceDocument.workspace_id,
      sourceDocumentId: sourceDocument.id,
      taskType: "LEGACY_FS_SNAPSHOT_MISSING",
      title: "Prior FS source has no legacy fs_snapshot to mirror",
      severity: "high",
      payload: {
        legacy_fs_source_file_id: legacySourceFileId,
      },
    });
    await updateSourceDocumentState(sourceDocument.id, "needs_review", "open", {
      normalization_error: "legacy_fs_snapshot_missing",
      review_task_id: taskId,
    });
    return { ok: false, kind: "statement", reviewTaskId: taskId, state: "needs_review" };
  }

  const [legacyLines] = await pool.query(
    `SELECT *
     FROM fs_snapshot_lines
     WHERE snapshot_id = ?
     ORDER BY display_order ASC, id ASC`,
    [legacySnapshot.id]
  );

  const lines = legacyLines.map((line) => ({
    statement_type: line.statement_type || "BS",
    section_code: line.section_code || null,
    line_code: line.line_code || null,
    line_label: line.line_name_th || line.line_name_en || null,
    amount: toNumber(line.amount),
    note_ref: line.note_no || null,
    source_ref_json: {
      legacy_fs_snapshot_id: legacySnapshot.id,
      legacy_fs_snapshot_line_id: line.id,
      parent_line_code: line.parent_line_code || null,
      line_name_en: line.line_name_en || null,
      sign_hint: line.sign_hint || null,
      source_page: line.source_page || null,
      confidence_score: line.confidence_score || null,
      raw_text_json: parseJson(line.raw_text_json),
    },
  }));

  const statusMap = {
    approved: "approved",
    review_required: "review_required",
    draft: "draft",
    rejected: "rejected",
    superseded: "superseded",
  };
  const snapshotId = await upsertStatementSnapshot({
    workspaceId: sourceDocument.workspace_id,
    sourceDocumentId: sourceDocument.id,
    companyId: sourceDocument.company_id,
    financialYear: sourceDocument.financial_year,
    snapshotKind: sourceDocument.workspace_id ? "prior" : "prior",
    basis: "fs",
    status: statusMap[legacySnapshot.statement_set_status] || "draft",
    diagnostics: {
      normalizer_version: NORMALIZER_VERSION,
      legacy_fs_snapshot_id: legacySnapshot.id,
      legacy_status: legacySnapshot.statement_set_status,
      snapshot_type: legacySnapshot.snapshot_type,
      line_count: lines.length,
    },
    approvedAt: legacySnapshot.approved_at || null,
    approvedBy: legacySnapshot.approval_user_id || null,
    createdBy: requestedBy,
    lines,
  });

  if (sourceDocument.workspace_id && legacySnapshot.statement_set_status === "approved") {
    await pool.query(
      `UPDATE reporting_workspaces
       SET approved_prior_snapshot_id = ?
       WHERE id = ?`,
      [snapshotId, sourceDocument.workspace_id]
    );
  }

  await updateSourceDocumentState(sourceDocument.id, "normalized", "approved", {
    statement_snapshot_id: snapshotId,
    legacy_fs_snapshot_id: legacySnapshot.id,
  });

  return { ok: true, kind: "statement", snapshotId, state: "normalized" };
}

async function normalizeSourceDocument(sourceDocumentId, { requestedBy = null } = {}) {
  const [[sourceDocumentRow]] = await pool.query(
    `SELECT *
     FROM source_documents
     WHERE id = ?
     LIMIT 1`,
    [Number(sourceDocumentId)]
  );

  if (!sourceDocumentRow) {
    const err = new Error("Source document not found");
    err.status = 404;
    err.code = "SOURCE_DOCUMENT_NOT_FOUND";
    throw err;
  }

  const sourceDocument = {
    ...sourceDocumentRow,
    metadata_json: parseJson(sourceDocumentRow.metadata_json),
  };
  const role = String(sourceDocument.source_role || "").toLowerCase();
  const classifiedRole = String(
    sourceDocument.metadata_json?.source_classification?.canonical_role || ""
  ).toLowerCase();
  const shouldUseTbPath =
    role.includes("prev_tb") ||
    role === "current_tb_excel" ||
    ["current_lead_workbook", "prior_tb_workbook"].includes(classifiedRole);
  const shouldUseFsPath =
    role.includes("prev_fs") ||
    role === "prev_statement_pdf" ||
    [
      "prior_fs_workbook",
      "prior_statement_pdf_text",
      "prior_statement_pdf_ocr",
      "current_or_prior_combined_workbook",
    ].includes(classifiedRole);

  if (sourceDocument.legacy_excel_file_id) {
    return normalizeLegacyExcelSource(sourceDocument, requestedBy);
  }

  if (shouldUseTbPath && sourceDocument.legacy_fs_source_file_id) {
    return normalizeLegacyTbSource(sourceDocument, requestedBy);
  }

  if (shouldUseFsPath && sourceDocument.legacy_fs_source_file_id) {
    return normalizeLegacyFsSource(sourceDocument, requestedBy);
  }

  if (role.endsWith("_template_docx")) {
    await updateSourceDocumentState(sourceDocument.id, "template_ready", "approved", {
      template_normalized_at: new Date().toISOString(),
    });
    return { ok: true, kind: "template", state: "template_ready" };
  }

  const taskId = await createOrUpdateReviewTask({
    workspaceId: sourceDocument.workspace_id,
    sourceDocumentId: sourceDocument.id,
    taskType: "SOURCE_NORMALIZATION_UNSUPPORTED",
    title: "Source document cannot be normalized automatically yet",
    severity: "medium",
    payload: {
      source_role: sourceDocument.source_role,
      source_kind: sourceDocument.source_kind,
    },
  });

  await updateSourceDocumentState(sourceDocument.id, "needs_review", "open", {
    normalization_error: "unsupported_source_role",
    review_task_id: taskId,
  });

  return { ok: false, kind: "unsupported", reviewTaskId: taskId, state: "needs_review" };
}

async function normalizeWorkspaceSources(workspaceId, { scope = "all", requestedBy = null } = {}) {
  const [sourceDocuments] = await pool.query(
    `SELECT *
     FROM source_documents
     WHERE workspace_id = ?
     ORDER BY id ASC`,
    [Number(workspaceId)]
  );

  const scopeValue = String(scope || "all").toLowerCase();
  const targets = sourceDocuments.filter((item) => {
    const role = String(item.source_role || "").toLowerCase();
    if (scopeValue === "current") return role === "current_tb_excel";
    if (scopeValue === "prior") return role.startsWith("prev_");
    if (scopeValue === "templates") return role.endsWith("_template_docx");
    return true;
  });

  const results = [];
  for (const target of targets) {
    // Sequential on purpose so diagnostics are easier to audit.
    // We can parallelize later when parser side effects are isolated.
    // eslint-disable-next-line no-await-in-loop
    const result = await normalizeSourceDocument(target.id, { requestedBy });
    results.push({
      source_document_id: target.id,
      source_role: target.source_role,
      ...result,
    });
  }

  return results;
}

module.exports = {
  NORMALIZER_VERSION,
  normalizeSourceDocument,
  normalizeWorkspaceSources,
};
