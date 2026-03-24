"use strict";

/**
 * routes/excelNote.js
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
const db      = require("../db").promise();

const { apiOk, apiErr, parseRowData } = require("../shared/types");

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const VALID_NOTE_TYPES = ["TEXT_ONLY", "STANDARD_TABLE", "COMPLEX_TABLE"];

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
  const [[row]] = await db.query(
    `SELECT COALESCE(MAX(note_number), 0) AS mx
     FROM financial_notes WHERE file_id = ?`,
    [fileId]
  );
  return (row?.mx || 0) + 1;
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
    return apiErr(res, 500, "Cannot delete note", "DB_ERROR", err.message);
  }
});

module.exports = router;