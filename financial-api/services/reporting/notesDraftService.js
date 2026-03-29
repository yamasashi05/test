"use strict";

const pool = require("../../db").promise();
const { getWorkspaceReadiness } = require("./reportingWorkspaceService");
const { getStatementSnapshotById } = require("./statementGenerationService");

function parseJson(value) {
  if (value == null) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function normalizeText(value) {
  return String(value == null ? "" : value)
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toNumber(value) {
  const numeric = Number(value || 0);
  return Number.isFinite(numeric) ? numeric : 0;
}

function cleanTemplateHeading(text) {
  return normalizeText(text).replace(/^\d+(\.\d+)*[\.)]?\s*/, "").trim();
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

async function fetchAccountGroupMasterMap() {
  const [rows] = await pool.query(
    `SELECT group_code, group_name, category
     FROM account_groups`
  );

  const map = new Map();
  for (const row of rows || []) {
    map.set(String(row.group_code || "").trim(), row);
  }
  return map;
}

async function getCanonicalTbSnapshotLines(workspaceId, basis) {
  const [[snapshot]] = await pool.query(
    `SELECT id, financial_year
     FROM canonical_tb_snapshots
     WHERE workspace_id = ?
       AND basis = ?
     ORDER BY id DESC
     LIMIT 1`,
    [Number(workspaceId), String(basis)]
  );

  if (!snapshot?.id) {
    return { snapshot: null, lines: [] };
  }

  const [lines] = await pool.query(
    `SELECT *
     FROM canonical_tb_lines
     WHERE snapshot_id = ?
     ORDER BY line_no ASC, id ASC`,
    [snapshot.id]
  );

  return { snapshot, lines: lines || [] };
}

function groupTemplateBlocks(blocks = []) {
  const sections = [];
  let current = null;

  for (const block of blocks || []) {
    const text = normalizeText(block?.text);
    if (!text) continue;

    if (block?.block_type === "heading") {
      current = {
        heading: text,
        heading_clean: cleanTemplateHeading(text),
        body: [],
      };
      sections.push(current);
      continue;
    }

    if (!current) {
      current = {
        heading: "",
        heading_clean: "",
        body: [],
      };
      sections.push(current);
    }
    current.body.push(text);
  }

  return sections;
}

function buildIntroSections(templateSections, workspace, currentStatement, priorStatement) {
  const prioritized = [];
  const candidates = templateSections.filter((section) => section.heading_clean);

  const wanted = [
    "ข้อมูลทั่วไป",
    "เกณฑ์การจัดทำงบการเงิน",
    "นโยบายการบัญชีที่สำคัญ",
  ];

  for (const wantedTitle of wanted) {
    const match = candidates.find((section) => section.heading_clean.includes(wantedTitle));
    if (match) prioritized.push(match);
  }

  if (!prioritized.length) {
    prioritized.push(...candidates.slice(0, 3));
  }

  const currentYear = Number(currentStatement?.financial_year || workspace?.financial_year || 0) || null;
  const priorYear = Number(priorStatement?.financial_year || (currentYear ? currentYear - 1 : 0)) || null;

  return prioritized.map((section, index) => {
    const sectionNo = index + 1;
    const fallbackBody = (() => {
      if (sectionNo === 1) {
        return [
          `กิจการจัดทำงบการเงินสำหรับปีสิ้นสุดวันที่ 31 ธันวาคม ${currentYear || ""} โดยอ้างอิงข้อมูลของบริษัทใน workspace นี้`,
        ];
      }
      if (sectionNo === 2) {
        return [
          `งบการเงินจัดทำขึ้นจากข้อมูลบัญชีปี ${currentYear || ""} และข้อมูลเปรียบเทียบปี ${priorYear || ""} ที่ระบบเตรียมไว้ใน reporting workspace`,
        ];
      }
      return [
        "ระบบจัดเตรียมร่างหมายเหตุจากข้อมูล snapshot ปัจจุบันและงวดเปรียบเทียบ เพื่อให้ทีมบัญชีตรวจทานก่อนอนุมัติ",
      ];
    })();

    return {
      section_number: sectionNo,
      heading: section.heading || `${sectionNo}. หมายเหตุ`,
      body_lines: section.body.length ? section.body : fallbackBody,
    };
  });
}

function buildCurrentStatementLineMap(statementSnapshot) {
  const map = new Map();
  const lineOrder = new Map();

  for (const [index, line] of (statementSnapshot?.lines || []).entries()) {
    const code = String(line.line_code || "").trim();
    if (!code) continue;
    map.set(code, line);
    lineOrder.set(code, index + 1);
  }

  return { map, lineOrder };
}

function buildPriorAccountAmountMap(lines = []) {
  const map = new Map();
  for (const line of lines || []) {
    const key = String(line.account_code || "").trim() || String(line.account_name || "").trim().toLowerCase();
    if (!key) continue;
    map.set(key, toNumber(map.get(key)) + toNumber(line.normalized_balance));
  }
  return map;
}

function buildFinancialNotesFromCanonicalLines({
  currentLines,
  priorLines,
  currentStatement,
  accountGroupMasterMap,
}) {
  const priorAccountMap = buildPriorAccountAmountMap(priorLines);
  const { map: currentStatementLineMap, lineOrder } = buildCurrentStatementLineMap(currentStatement);
  const grouped = new Map();

  for (const line of currentLines || []) {
    const groupCode =
      String(line.group_code || "").trim() ||
      resolveGroupCodeFromAccountCode(line.account_code) ||
      "";
    if (!groupCode) continue;

    const master = accountGroupMasterMap.get(groupCode);
    if (!grouped.has(groupCode)) {
      const statementLine = currentStatementLineMap.get(groupCode);
      grouped.set(groupCode, {
        mapped_group_code: groupCode,
        note_number: statementLine?.note_ref || null,
        note_title:
          normalizeText(line.group_name) ||
          normalizeText(master?.group_name) ||
          groupCode,
        description_top: "",
        description_bottom: "",
        table_headers: ["รายการ", `${currentStatement?.financial_year || ""} (บาท)`, `${(currentStatement?.financial_year || 0) - 1 || ""} (บาท)`],
        table_rows: [],
        current_total: 0,
        previous_total: toNumber(statementLine?.comparative_amount),
        account_count: 0,
        _sort: lineOrder.get(groupCode) || 9999,
      });
    }

    const key = String(line.account_code || "").trim() || String(line.account_name || "").trim().toLowerCase();
    const previousAmount = toNumber(priorAccountMap.get(key));
    const item = grouped.get(groupCode);
    item.table_rows.push({
      account_code: line.account_code || null,
      account_name: line.account_name || "ไม่ระบุรายการ",
      current_amount: toNumber(line.normalized_balance),
      previous_amount: previousAmount,
    });
    item.current_total += toNumber(line.normalized_balance);
    item.account_count += 1;
  }

  const rows = Array.from(grouped.values())
    .map((item, index) => {
      const noteNumber = Number(item.note_number || 0) || index + 4;
      const title = item.note_title;
      return {
        note_number: noteNumber,
        mapped_group_code: item.mapped_group_code,
        note_title: title,
        description_top: item.description_top || `รายละเอียด${title}ประกอบด้วยรายการสำคัญดังนี้`,
        description_bottom: item.description_bottom || "",
        table_headers: item.table_headers,
        table_rows: item.table_rows,
        current_total: item.current_total,
        previous_total: item.previous_total,
        account_count: item.account_count,
        _sort: item._sort,
      };
    })
    .sort((a, b) => {
      if (a._sort !== b._sort) return a._sort - b._sort;
      return a.note_number - b.note_number;
    })
    .map(({ _sort, ...item }) => item);

  return rows;
}

async function generateWorkspaceNotesDraft(workspaceId) {
  const readinessPayload = await getWorkspaceReadiness(workspaceId);
  if (!readinessPayload?.workspace) {
    const err = new Error("Workspace not found");
    err.status = 404;
    err.code = "WORKSPACE_NOT_FOUND";
    throw err;
  }

  const currentStatementId =
    Number(
      readinessPayload.workspace.current_statement_snapshot_id ||
      readinessPayload.snapshots?.currentStatement?.id ||
      0
    ) || null;
  if (!currentStatementId) {
    const err = new Error("Current statement snapshot is required before generating notes draft");
    err.status = 422;
    err.code = "CURRENT_STATEMENT_NOT_READY";
    throw err;
  }

  const currentStatement = await getStatementSnapshotById(currentStatementId);
  const priorStatementId =
    Number(
      readinessPayload.workspace.approved_prior_snapshot_id ||
      readinessPayload.snapshots?.priorStatement?.id ||
      0
    ) || null;
  const priorStatement = priorStatementId ? await getStatementSnapshotById(priorStatementId) : null;

  const notesTemplateSource =
    readinessPayload.sourceDocuments.find((item) => Number(item.id) === Number(readinessPayload.workspace.notes_template_document_id || 0)) ||
    readinessPayload.sourceDocuments.find((item) => String(item.source_role || "") === "notes_template_docx") ||
    null;
  const templateBlocks = notesTemplateSource?.metadata_json?.document_template_blocks || [];
  const templateSections = groupTemplateBlocks(templateBlocks);

  const [{ lines: currentCanonicalLines }, { lines: priorCanonicalLines }, accountGroupMasterMap] = await Promise.all([
    getCanonicalTbSnapshotLines(workspaceId, "current"),
    getCanonicalTbSnapshotLines(workspaceId, "prior"),
    fetchAccountGroupMasterMap(),
  ]);

  const financialNotes = buildFinancialNotesFromCanonicalLines({
    currentLines: currentCanonicalLines,
    priorLines: priorCanonicalLines,
    currentStatement,
    accountGroupMasterMap,
  });

  const currentSourceDocument =
    readinessPayload.sourceDocuments.find(
      (item) => Number(item.id) === Number(readinessPayload.workspace.current_source_document_id || 0)
    ) || null;

  return {
    workspace: readinessPayload.workspace,
    current_source_document: currentSourceDocument,
    template: {
      source_document_id: notesTemplateSource?.id || null,
      block_count: templateBlocks.length,
      heading_count: templateSections.filter((section) => section.heading_clean).length,
    },
    intro_sections: buildIntroSections(templateSections, readinessPayload.workspace, currentStatement, priorStatement),
    financial_notes: financialNotes,
    current_statement_snapshot_id: currentStatementId,
    prior_statement_snapshot_id: priorStatementId,
  };
}

async function saveWorkspaceNotesDraft(workspaceId, { replaceExisting = false } = {}) {
  const draft = await generateWorkspaceNotesDraft(workspaceId);
  const legacyFileId = Number(draft.current_source_document?.legacy_excel_file_id || 0) || null;
  if (!legacyFileId) {
    const err = new Error("Current workspace source is not linked to a legacy excel file");
    err.status = 422;
    err.code = "LEGACY_EXCEL_FILE_REQUIRED";
    throw err;
  }

  const companyId = Number(draft.workspace?.company_id || 0) || null;
  const financialYear = Number(draft.workspace?.financial_year || 0) || null;

  const [existingRows] = await pool.query(
    `SELECT id, mapped_group_code
     FROM financial_notes
     WHERE file_id = ?`,
    [legacyFileId]
  ).catch((err) => {
    if (err?.code === "ER_NO_SUCH_TABLE" || err?.code === "ER_BAD_TABLE_ERROR") {
      const missing = new Error("financial_notes table is missing");
      missing.status = 503;
      missing.code = "MISSING_FINANCIAL_NOTES_TABLE";
      throw missing;
    }
    throw err;
  });

  const existingByGroupCode = new Map(
    (existingRows || []).map((row) => [String(row.mapped_group_code || "").trim(), row])
  );

  let inserted = 0;
  let updated = 0;
  const touchedGroupCodes = new Set();

  for (const note of draft.financial_notes || []) {
    const groupCode = String(note.mapped_group_code || "").trim();
    if (!groupCode) continue;
    touchedGroupCodes.add(groupCode);

    const payload = [
      note.note_number,
      groupCode,
      String(note.note_title || "").trim() || groupCode,
      "STANDARD_TABLE",
      note.description_top || null,
      note.description_bottom || null,
      JSON.stringify(note.table_headers || []),
      JSON.stringify(note.table_rows || []),
      companyId,
      financialYear,
      legacyFileId,
    ];

    const existing = existingByGroupCode.get(groupCode);
    if (existing?.id) {
      await pool.query(
        `UPDATE financial_notes
         SET note_number = ?,
             mapped_group_code = ?,
             note_title = ?,
             note_type = ?,
             description_top = ?,
             description_bottom = ?,
             table_headers = ?,
             table_rows = ?,
             company_id = ?,
             financial_year = ?,
             updated_at = NOW()
         WHERE id = ?
           AND file_id = ?`,
        [...payload, existing.id, legacyFileId]
      );
      updated += 1;
    } else {
      await pool.query(
        `INSERT INTO financial_notes
           (file_id, company_id, financial_year, note_number,
            mapped_group_code, note_title, note_type,
            description_top, description_bottom,
            table_headers, table_rows, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [
          legacyFileId,
          companyId,
          financialYear,
          note.note_number,
          groupCode,
          String(note.note_title || "").trim() || groupCode,
          "STANDARD_TABLE",
          note.description_top || null,
          note.description_bottom || null,
          JSON.stringify(note.table_headers || []),
          JSON.stringify(note.table_rows || []),
        ]
      );
      inserted += 1;
    }
  }

  let deleted = 0;
  if (replaceExisting) {
    const staleIds = (existingRows || [])
      .filter((row) => !touchedGroupCodes.has(String(row.mapped_group_code || "").trim()))
      .map((row) => Number(row.id))
      .filter(Boolean);

    if (staleIds.length) {
      await pool.query(
        `DELETE FROM financial_notes
         WHERE file_id = ?
           AND id IN (${staleIds.map(() => "?").join(", ")})`,
        [legacyFileId, ...staleIds]
      );
      deleted = staleIds.length;
    }
  }

  return {
    workspace: draft.workspace,
    file_id: legacyFileId,
    inserted,
    updated,
    deleted,
    note_count: (draft.financial_notes || []).length,
    financial_notes: draft.financial_notes,
  };
}

module.exports = {
  generateWorkspaceNotesDraft,
  saveWorkspaceNotesDraft,
};
