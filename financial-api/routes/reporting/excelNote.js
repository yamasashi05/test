"use strict";

/**
 * routes/reporting/excelNote.js
 * ─────────────────────────────────────────────────────────────
 * GET    /api/notes/:fileId              → list notes สำหรับไฟล์
 * GET    /api/notes/:fileId/:noteId      → get single note
 * POST   /api/notes/:fileId              → create note
 * PUT    /api/notes/:fileId/:noteId      → update note
 * DELETE /api/notes/:fileId/:noteId      → delete note
 * POST   /api/notes/:fileId/reorder      → เรียงลำดับ note_number ใหม่
 * GET    /api/notes/:fileId/group-codes  → list group_code ที่ใช้ได้ (จาก account_groups)
 *
 * กฎ: mapped_group_code ห้าม null / empty — ต้องมีใน account_groups จริง
 * ─────────────────────────────────────────────────────────────
 */

const express = require("express");
const router  = express.Router();
const db      = require("../../db").promise();

const { apiOk, apiErr, parseRowData } = require("../../shared/types");
const {
  findSuggestedLegacyCompareFile,
  resolveCurrentContext,
} = require("../../services/reporting/currentContextResolver");

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const VALID_NOTE_TYPES = ["TEXT_ONLY", "STANDARD_TABLE", "COMPLEX_TABLE"];

function isMissingFinancialNotesTable(err) {
  return err?.code === "ER_NO_SUCH_TABLE" || err?.code === "ER_BAD_TABLE_ERROR";
}

// ─────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────

/** validate body ก่อน create/update */
function validateBody(body) {
  const errs = [];
  const code = String(body.mapped_group_code || "").trim();
  if (!code) errs.push("mapped_group_code is required");
  const title = String(body.note_title || "").trim();
  if (!title) errs.push("note_title is required");
  if (body.note_type && !VALID_NOTE_TYPES.includes(body.note_type)) {
    errs.push(`note_type must be: ${VALID_NOTE_TYPES.join(", ")}`);
  }
  return errs;
}

/** normalize DB row → clean object */
function norm(row) {
  if (!row) return null;
  return {
    ...row,
    table_headers: Array.isArray(row.table_headers)
      ? row.table_headers
      : (parseRowData(row.table_headers) || []),
    table_rows: Array.isArray(row.table_rows)
      ? row.table_rows
      : (parseRowData(row.table_rows) || []),
  };
}

/** ตรวจ group_code มีใน account_groups จริง */
async function assertGroupCode(code) {
  const [[row]] = await db.query(
    `SELECT group_code, group_name, category
     FROM account_groups WHERE group_code = ? LIMIT 1`,
    [String(code).trim()]
  );
  return row || null;
}

/** auto-next note_number */
async function nextNoteNumber(fileId) {
  try {
    const [[row]] = await db.query(
      `SELECT COALESCE(MAX(note_number), 0) AS mx
       FROM financial_notes WHERE file_id = ?`,
      [fileId]
    );
    return (row?.mx || 0) + 1;
  } catch (err) {
    if (isMissingFinancialNotesTable(err)) return 1;
    throw err;
  }
}

function resolveGroupCodeFromAccountCode(accountCode = "") {
  const c = String(accountCode || "").trim();
  if (!c) return null;
  if (c.startsWith("11") || c.startsWith("12") || c.startsWith("13")) return "A1";
  if (c.startsWith("14") || c.startsWith("15") || c.startsWith("16") || c.startsWith("17")) return "A2";
  if (c.startsWith("21") || c.startsWith("22") || c.startsWith("23")) return "L1";
  if (c.startsWith("24") || c.startsWith("25") || c.startsWith("26") || c.startsWith("27")) return "L2";
  if (c.startsWith("31") || c.startsWith("32") || c.startsWith("33")) return "O1";
  if (c.startsWith("41") || c.startsWith("42") || c.startsWith("43") || c.startsWith("44")) return "R1";
  if (/^[5-7]/.test(c)) return "E1";
  return null;
}

function normalizeTextValue(value) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (["null", "undefined", "-", "n/a", "na"].includes(text.toLowerCase())) return "";
  return text;
}

function isTotalLikeRow(row) {
  const text = [
    row?.["Account name"],
    row?.["account_name"],
    row?.["Group Name"],
    row?.["group_name"],
  ]
    .map((value) => normalizeTextValue(value))
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return [
    "รวมทั้งสิ้น",
    "รวม",
    "grand total",
    "total",
    "subtotal",
  ].some((keyword) => text.includes(keyword));
}

function buildAccountJoinKey(row) {
  const accountCode = normalizeTextValue(row?.["Account code"] || row?.["account_code"]);
  if (accountCode) return `code:${accountCode}`;
  const accountName = normalizeTextValue(row?.["Account name"] || row?.["account_name"]);
  if (accountName) return `name:${accountName.toLowerCase()}`;
  return "";
}

async function fetchAccountGroupsMap() {
  const [rows] = await db.query(
    `SELECT group_code, group_name, category
     FROM account_groups`
  );
  return new Map((rows || []).map((row) => [String(row.group_code || "").trim(), row]));
}

async function fetchAccountLevelRows(fileId) {
  const [candidateSheets] = await db.query(
    `SELECT
        s.id,
        s.sheet_name,
        s.sheet_index,
        SUM(CASE WHEN r.row_data LIKE '%"Account code"%' OR r.row_data LIKE '%"account_code"%' THEN 1 ELSE 0 END) AS has_account_code,
        SUM(CASE WHEN r.row_data LIKE '%"Group"%' OR r.row_data LIKE '%"group_code"%' THEN 1 ELSE 0 END) AS has_grouping,
        SUM(CASE WHEN r.row_data LIKE '%"PY(Final)"%' OR r.row_data LIKE '%"PY"%' OR r.row_data LIKE '%"YP1"%' OR r.row_data LIKE '%"Previous balance"%' THEN 1 ELSE 0 END) AS has_previous,
        SUM(CASE WHEN r.row_data LIKE '%"Current balance"%' OR r.row_data LIKE '%"Current Balance"%' THEN 1 ELSE 0 END) AS has_current_balance
     FROM excel_sheets s
     JOIN excel_rows r ON r.sheet_id = s.id
     WHERE s.file_id = ?
     GROUP BY s.id, s.sheet_name, s.sheet_index
     HAVING has_account_code > 0
     ORDER BY
       CASE
         WHEN LOWER(COALESCE(s.sheet_name, '')) = 'lead' THEN 0
         WHEN LOWER(COALESCE(s.sheet_name, '')) LIKE '%lead%' THEN 1
         WHEN LOWER(COALESCE(s.sheet_name, '')) = 'input' THEN 2
         ELSE 3
       END ASC,
       has_grouping DESC,
       has_previous DESC,
       has_current_balance DESC,
       s.sheet_index ASC`,
    [fileId]
  );

  if (!candidateSheets.length) return [];

  const leadLikeSheet =
    candidateSheets.find((sheet) => Number(sheet.has_grouping || 0) > 0 || Number(sheet.has_previous || 0) > 0) ||
    null;
  const inputLikeSheet =
    candidateSheets.find((sheet) => Number(sheet.has_current_balance || 0) > 0) ||
    null;

  const fetchSheetRows = async (sheetId) => {
    if (!sheetId) return [];
    const [rows] = await db.query(
      `SELECT row_data
       FROM excel_rows
       WHERE sheet_id = ?
       ORDER BY row_index ASC`,
      [sheetId]
    );
    return (rows || []).map((row) => parseRowData(row.row_data)).filter(Boolean);
  };

  const [leadRows, inputRows] = await Promise.all([
    fetchSheetRows(leadLikeSheet?.id || null),
    fetchSheetRows(inputLikeSheet?.id || null),
  ]);

  if (!leadRows.length) return inputRows;

  const inputByKey = new Map();
  inputRows.forEach((row) => {
    const key = buildAccountJoinKey(row);
    if (key && !inputByKey.has(key)) inputByKey.set(key, row);
  });

  return leadRows.map((row) => {
    const inputRow = inputByKey.get(buildAccountJoinKey(row));
    if (!inputRow) return row;

    return {
      ...inputRow,
      ...row,
      "Current balance":
        row["Current balance"] ??
        row["Current Balance"] ??
        inputRow["Current balance"] ??
        inputRow["Current Balance"] ??
        inputRow["balance"] ??
        inputRow["amount"] ??
        0,
      "Account code": normalizeTextValue(row["Account code"] || inputRow["Account code"]),
      "Account name": normalizeTextValue(row["Account name"] || inputRow["Account name"]),
    };
  });
}

function getRowGroupCode(row) {
  return normalizeTextValue(
    row["Group"] ||
    row["group"] ||
    row["group_code"] ||
    resolveGroupCodeFromAccountCode(row["Account code"] || row["account_code"] || "")
  );
}

function getRowGroupName(row, fallbackCode) {
  return normalizeTextValue(
    row["Group Name"] ||
    row["group_name"] ||
    row["Account name"] ||
    row["account_name"] ||
    fallbackCode ||
    ""
  ).trim();
}

function toAmountPair(value) {
  const amount = Number(value || 0);
  if (amount >= 0) return { debit: amount, credit: 0 };
  return { debit: 0, credit: Math.abs(amount) };
}

async function fetchNotesIndex(fileId) {
  try {
    const [rows] = await db.query(
      `SELECT id, note_number, mapped_group_code, note_title, description_top, description_bottom, table_headers, table_rows
       FROM financial_notes
       WHERE file_id = ?`,
      [fileId]
    );
    return new Map(
      (rows || []).map((row) => [String(row.mapped_group_code || "").trim(), norm(row)])
    );
  } catch (err) {
    if (isMissingFinancialNotesTable(err)) return new Map();
    throw err;
  }
}

async function buildNotesSummary(fileId) {
  const [accountRows, accountGroupsMap, notesIndex] = await Promise.all([
    fetchAccountLevelRows(fileId),
    fetchAccountGroupsMap(),
    fetchNotesIndex(fileId),
  ]);

  const grouped = new Map();

  for (const row of accountRows) {
    if (isTotalLikeRow(row)) continue;
    const groupCode = getRowGroupCode(row);
    if (!groupCode) continue;

    const currentAmount = Number(
      row["Current balance"] ||
      row["Current Balance"] ||
      row["balance"] ||
      row["amount"] ||
      0
    );
    const previousAmount = Number(
      row["PY(Final)"] ||
      row["PY"] ||
      row["previous_balance"] ||
      row["YP1"] ||
      row["Previous balance"] ||
      0
    );

    if (!grouped.has(groupCode)) {
      const note = notesIndex.get(groupCode);
      const master = accountGroupsMap.get(groupCode);
      grouped.set(groupCode, {
        group_code: groupCode,
        group_name: getRowGroupName(row, master?.group_name || groupCode),
        note_id: note?.id || null,
        note_number: note?.note_number || null,
        note_title: note?.note_title || master?.group_name || groupCode,
        description_top: note?.description_top || "",
        description_bottom: note?.description_bottom || "",
        table_headers: note?.table_headers || [],
        table_rows: note?.table_rows || [],
        current_total: 0,
        previous_total: 0,
        account_count: 0,
      });
    }

    const entry = grouped.get(groupCode);
    entry.current_total += currentAmount;
    entry.previous_total += previousAmount;
    entry.account_count += 1;
  }

  return Array.from(grouped.values()).sort((a, b) => {
    if (a.note_number && b.note_number) return Number(a.note_number) - Number(b.note_number);
    return String(a.group_code).localeCompare(String(b.group_code));
  });
}

async function buildGroupDetail(fileId, groupCode) {
  const [accountRows, accountGroupsMap] = await Promise.all([
    fetchAccountLevelRows(fileId),
    fetchAccountGroupsMap(),
  ]);

  const detailMap = new Map();

  for (const row of accountRows) {
    if (isTotalLikeRow(row)) continue;
    const rowGroupCode = getRowGroupCode(row);
    if (rowGroupCode !== groupCode) continue;

    const accountCode = String(row["Account code"] || row["account_code"] || "").trim();
    const accountName = String(row["Account name"] || row["account_name"] || accountCode).trim();
    const currentAmount = Number(
      row["Current balance"] ||
      row["Current Balance"] ||
      row["balance"] ||
      row["amount"] ||
      0
    );
    const previousAmount = Number(
      row["PY(Final)"] ||
      row["PY"] ||
      row["previous_balance"] ||
      row["YP1"] ||
      row["Previous balance"] ||
      0
    );

    if (!detailMap.has(accountCode || accountName)) {
      detailMap.set(accountCode || accountName, {
        account_code: accountCode,
        account_name: accountName,
        current_amount: 0,
        previous_amount: 0,
      });
    }

    const item = detailMap.get(accountCode || accountName);
    item.current_amount += currentAmount;
    item.previous_amount += previousAmount;
  }

  const accounts = Array.from(detailMap.values()).map((item) => {
    const { debit, credit } = toAmountPair(item.current_amount);
    return {
      ...item,
      debit,
      credit,
    };
  });

  return {
    group_code: groupCode,
    group_name: accountGroupsMap.get(groupCode)?.group_name || groupCode,
    current_total: accounts.reduce((sum, item) => sum + Number(item.current_amount || 0), 0),
    previous_total: accounts.reduce((sum, item) => sum + Number(item.previous_amount || 0), 0),
    account_count: accounts.length,
    accounts,
  };
}

// ─────────────────────────────────────────────────────────────
// GET /api/notes/:fileId/group-codes
// คืน account_groups ทั้งหมดสำหรับ dropdown
// (ต้อง register ก่อน /:fileId/:noteId เพื่อหลีกเลี่ยง param conflict)
// ─────────────────────────────────────────────────────────────
router.get("/:fileId/group-codes", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT group_code, group_name, category
       FROM account_groups
       ORDER BY group_code ASC`
    );
    return apiOk(res, rows);
  } catch (err) {
    return apiErr(res, 500, "Cannot load group codes", "DB_ERROR", err.message);
  }
});

router.get("/:fileId/context", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    const context = await resolveCurrentContext({
      legacyExcelFileId: fileId,
      allowBootstrap: false,
    });
    const suggestedCompareFile = await findSuggestedLegacyCompareFile({
      currentFileId: fileId,
      financialYear: context?.financialYear || null,
      legacyCustomerId: context?.legacyCustomerId || null,
    });

    return apiOk(res, {
      file_id: fileId,
      legacy_customer_id: context?.legacyCustomerId || null,
      company_id: context?.companyId || null,
      financial_year: context?.financialYear || null,
      workspace: context?.workspace || null,
      current_source_document: context?.currentSourceDocument || null,
      prior_source_document: context?.priorSourceDocument || null,
      company_name: context?.companyName || null,
      suggested_compare_file_id: suggestedCompareFile?.id || null,
      suggested_compare_file: suggestedCompareFile || null,
    });
  } catch (err) {
    console.error("[excelNote] GET /:fileId/context", err);
    return apiErr(res, 500, "Cannot load note context", "DB_ERROR", err.message);
  }
});

router.get("/:fileId/summary", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    const rows = await buildNotesSummary(fileId);
    return apiOk(res, rows);
  } catch (err) {
    console.error("[excelNote] GET /:fileId/summary", err);
    return apiErr(res, 500, "Cannot load note summary", "DB_ERROR", err.message);
  }
});

router.get("/:fileId/detail/:groupCode", async (req, res) => {
  const fileId = Number(req.params.fileId);
  const groupCode = String(req.params.groupCode || "").trim();
  if (!fileId || !groupCode) return apiErr(res, 400, "Invalid params", "INVALID_PARAM");

  try {
    const detail = await buildGroupDetail(fileId, groupCode);
    return apiOk(res, detail);
  } catch (err) {
    console.error("[excelNote] GET /:fileId/detail/:groupCode", err);
    return apiErr(res, 500, "Cannot load note detail", "DB_ERROR", err.message);
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/notes/:fileId/reorder  — เพื่อหลีกเลี่ยง conflict ด้านล่าง
// POST /api/notes/:fileId/reorder
// body: { order: [{ id, note_number }] }
// ─────────────────────────────────────────────────────────────
router.post("/:fileId/reorder", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  const order = req.body?.order;
  if (!Array.isArray(order) || !order.length) {
    return apiErr(res, 422, "order[] is required", "VALIDATION_ERROR");
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const { id, note_number } of order) {
      if (!id || note_number === undefined) continue;
      await conn.query(
        `UPDATE financial_notes
         SET note_number = ?, updated_at = NOW()
         WHERE id = ? AND file_id = ?`,
        [note_number, id, fileId]
      );
    }
    await conn.commit();
    return apiOk(res, { reordered: order.length }, "Notes reordered");
  } catch (err) {
    await conn.rollback();
    if (isMissingFinancialNotesTable(err)) {
      return apiErr(
        res,
        503,
        "financial_notes table is missing",
        "MISSING_TABLE",
        "Run the financial_notes migration before reordering notes"
      );
    }
    return apiErr(res, 500, "Cannot reorder notes", "DB_ERROR", err.message);
  } finally {
    conn.release();
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/notes/:fileId
// ─────────────────────────────────────────────────────────────
router.get("/:fileId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    const [rows] = await db.query(
      `SELECT fn.*,
              ag.group_name AS group_name_from_master,
              ag.category   AS group_category
       FROM financial_notes fn
       LEFT JOIN account_groups ag ON ag.group_code = fn.mapped_group_code
       WHERE fn.file_id = ?
         AND fn.mapped_group_code IS NOT NULL
         AND fn.mapped_group_code <> ''
       ORDER BY fn.note_number ASC, fn.id ASC`,
      [fileId]
    );
    return apiOk(res, rows.map(norm));
  } catch (err) {
    if (isMissingFinancialNotesTable(err)) {
      return apiOk(res, [], "financial_notes_table_missing");
    }
    console.error("[excelNote] GET /:fileId", err);
    return apiErr(res, 500, "Cannot load notes", "DB_ERROR", err.message);
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/notes/:fileId/:noteId
// ─────────────────────────────────────────────────────────────
router.get("/:fileId/:noteId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  const noteId = Number(req.params.noteId);
  if (!fileId || !noteId) return apiErr(res, 400, "Invalid params", "INVALID_PARAM");

  try {
    const [[row]] = await db.query(
      `SELECT fn.*,
              ag.group_name AS group_name_from_master,
              ag.category   AS group_category
       FROM financial_notes fn
       LEFT JOIN account_groups ag ON ag.group_code = fn.mapped_group_code
       WHERE fn.id = ? AND fn.file_id = ?
       LIMIT 1`,
      [noteId, fileId]
    );
    if (!row) return apiErr(res, 404, "Note not found", "NOT_FOUND");
    return apiOk(res, norm(row));
  } catch (err) {
    if (isMissingFinancialNotesTable(err)) {
      return apiErr(res, 404, "Note not found", "NOT_FOUND");
    }
    return apiErr(res, 500, "Cannot load note", "DB_ERROR", err.message);
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/notes/:fileId — create
// ─────────────────────────────────────────────────────────────
router.post("/:fileId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  const errs = validateBody(req.body);
  if (errs.length) return apiErr(res, 422, errs.join("; "), "VALIDATION_ERROR");

  const {
    company_id        = null,
    financial_year    = null,
    note_number,
    mapped_group_code,
    note_title,
    note_type          = "TEXT_ONLY",
    description_top    = null,
    description_bottom = null,
    table_headers      = [],
    table_rows         = [],
  } = req.body;

  const code = String(mapped_group_code).trim();

  try {
    // ตรวจ group_code
    const ag = await assertGroupCode(code);
    if (!ag) {
      return apiErr(
        res, 422,
        `mapped_group_code "${code}" ไม่มีใน account_groups`,
        "VALIDATION_ERROR"
      );
    }

    const num = note_number ?? (await nextNoteNumber(fileId));

    const [result] = await db.query(
      `INSERT INTO financial_notes
         (file_id, company_id, financial_year, note_number,
          mapped_group_code, note_title, note_type,
          description_top, description_bottom,
          table_headers, table_rows,
          created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [
        fileId,
        company_id,
        financial_year,
        num,
        code,
        String(note_title).trim(),
        note_type,
        description_top,
        description_bottom,
        JSON.stringify(table_headers),
        JSON.stringify(table_rows),
      ]
    );

    const [[created]] = await db.query(
      `SELECT * FROM financial_notes WHERE id = ? LIMIT 1`,
      [result.insertId]
    );

    return apiOk(res, norm(created), "Note created");
  } catch (err) {
    if (isMissingFinancialNotesTable(err)) {
      return apiErr(
        res,
        503,
        "financial_notes table is missing",
        "MISSING_TABLE",
        "Run the financial_notes migration before creating notes"
      );
    }
    console.error("[excelNote] POST /:fileId", err);
    return apiErr(res, 500, "Cannot create note", "DB_ERROR", err.message);
  }
});

// ─────────────────────────────────────────────────────────────
// PUT /api/notes/:fileId/:noteId — update
// ─────────────────────────────────────────────────────────────
router.put("/:fileId/:noteId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  const noteId = Number(req.params.noteId);
  if (!fileId || !noteId) return apiErr(res, 400, "Invalid params", "INVALID_PARAM");

  const errs = validateBody(req.body);
  if (errs.length) return apiErr(res, 422, errs.join("; "), "VALIDATION_ERROR");

  const {
    note_number,
    mapped_group_code,
    note_title,
    note_type          = "TEXT_ONLY",
    description_top    = null,
    description_bottom = null,
    table_headers      = [],
    table_rows         = [],
  } = req.body;

  const code = String(mapped_group_code).trim();

  try {
    // ตรวจว่ามี note นี้จริง
    const [[exists]] = await db.query(
      `SELECT id FROM financial_notes WHERE id = ? AND file_id = ? LIMIT 1`,
      [noteId, fileId]
    );
    if (!exists) return apiErr(res, 404, "Note not found", "NOT_FOUND");

    // ตรวจ group_code
    const ag = await assertGroupCode(code);
    if (!ag) {
      return apiErr(
        res, 422,
        `mapped_group_code "${code}" ไม่มีใน account_groups`,
        "VALIDATION_ERROR"
      );
    }

    await db.query(
      `UPDATE financial_notes
       SET note_number        = COALESCE(?, note_number),
           mapped_group_code  = ?,
           note_title         = ?,
           note_type          = ?,
           description_top    = ?,
           description_bottom = ?,
           table_headers      = ?,
           table_rows         = ?,
           updated_at         = NOW()
       WHERE id = ? AND file_id = ?`,
      [
        note_number ?? null,
        code,
        String(note_title).trim(),
        note_type,
        description_top,
        description_bottom,
        JSON.stringify(table_headers),
        JSON.stringify(table_rows),
        noteId,
        fileId,
      ]
    );

    const [[updated]] = await db.query(
      `SELECT fn.*,
              ag.group_name AS group_name_from_master,
              ag.category   AS group_category
       FROM financial_notes fn
       LEFT JOIN account_groups ag ON ag.group_code = fn.mapped_group_code
       WHERE fn.id = ? LIMIT 1`,
      [noteId]
    );

    return apiOk(res, norm(updated), "Note updated");
  } catch (err) {
    if (isMissingFinancialNotesTable(err)) {
      return apiErr(
        res,
        503,
        "financial_notes table is missing",
        "MISSING_TABLE",
        "Run the financial_notes migration before updating notes"
      );
    }
    console.error("[excelNote] PUT /:fileId/:noteId", err);
    return apiErr(res, 500, "Cannot update note", "DB_ERROR", err.message);
  }
});

// ─────────────────────────────────────────────────────────────
// DELETE /api/notes/:fileId/:noteId
// ─────────────────────────────────────────────────────────────
router.delete("/:fileId/:noteId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  const noteId = Number(req.params.noteId);
  if (!fileId || !noteId) return apiErr(res, 400, "Invalid params", "INVALID_PARAM");

  try {
    const [result] = await db.query(
      `DELETE FROM financial_notes WHERE id = ? AND file_id = ?`,
      [noteId, fileId]
    );
    if (!result.affectedRows) return apiErr(res, 404, "Note not found", "NOT_FOUND");
    return apiOk(res, { deleted: noteId }, "Note deleted");
  } catch (err) {
    if (isMissingFinancialNotesTable(err)) {
      return apiErr(
        res,
        503,
        "financial_notes table is missing",
        "MISSING_TABLE",
        "Run the financial_notes migration before deleting notes"
      );
    }
    return apiErr(res, 500, "Cannot delete note", "DB_ERROR", err.message);
  }
});

module.exports = router;
