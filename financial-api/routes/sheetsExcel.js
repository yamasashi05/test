const express = require("express");
const router = express.Router();
const pool = require("../db");
const ExcelJS = require("exceljs");
const db = pool.promise();

/** ===== pagination helpers ===== */
const clampInt = (v, { min = 1, max = 500, fallback = 50 } = {}) => {
  const n = parseInt(v, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
};

const getLimit = (req, fallback = 50) =>
  clampInt(req.query.limit, { min: 1, max: 500, fallback });

const getPage = (req) => clampInt(req.query.page, { min: 1, max: 1_000_000, fallback: 1 });

/** ===== CONFIG DEFAULTS =====
 * อยากให้ default เท่าไหร่ ปรับตรงนี้จุดเดียว
 */
const DEFAULT_PREVIEW_LIMIT = 20;
const DEFAULT_ROWS_LIMIT = 50;
const DEFAULT_DEBUG_LIMIT = 5;

/**
 * 1) GET /api/files/:fileId/sheets
 *    ดึงรายการ sheet ทั้งหมดของไฟล์
 */
router.get("/files/:fileId/sheets", async (req, res) => {
  try {
    const fileId = req.params.fileId;

    const [sheets] = await db.query(
      `SELECT id, sheet_name, sheet_index, row_count, col_count
       FROM excel_sheets
       WHERE file_id = ?
       ORDER BY sheet_index ASC`,
      [fileId]
    );

    res.json(sheets);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Cannot load sheets" });
  }
});

/**
 * 2) GET /api/sheets/:sheetId/columns
 *    ดึง column meta สำหรับ sheet นี้
 */
router.get("/:sheetId/columns", async (req, res) => {
  try {
    const sheetId = req.params.sheetId;

    const [cols] = await db.query(
      `SELECT id, column_index, column_name, data_type
       FROM excel_columns
       WHERE sheet_id = ?
       ORDER BY column_index ASC`,
      [sheetId]
    );

    res.json(cols);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Cannot load columns" });
  }
});

/**
 * debug keys (รับ limit ได้)
 * GET /api/sheets/:sheetId/debug-rowkeys?limit=5
 */
router.get("/:sheetId/debug-rowkeys", async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    const limit = getLimit(req, DEFAULT_DEBUG_LIMIT);

    const [rows] = await db.query(
      `SELECT row_index, row_data
       FROM excel_rows
       WHERE sheet_id = ?
       ORDER BY row_index ASC
       LIMIT ?`,
      [sheetId, limit]
    );

    const samples = rows.map((r) => {
      let obj = {};
      try {
        obj = JSON.parse(r.row_data);
      } catch {}
      return {
        row_index: r.row_index,
        keys: Object.keys(obj),
        sample: obj,
      };
    });

    res.json(samples);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Cannot load debug rowkeys" });
  }
});

/**
 * 3) GET /api/sheets/:sheetId/preview?limit=20
 *    ดึง preview แถวแรก ๆ ของ sheet
 */
router.get("/:sheetId/preview", async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    const limit = getLimit(req, DEFAULT_PREVIEW_LIMIT);

    const [rows] = await db.query(
      `SELECT row_index, row_data
       FROM excel_rows
       WHERE sheet_id = ?
       ORDER BY row_index ASC
       LIMIT ?`,
      [sheetId, limit]
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Cannot load preview" });
  }
});

/**
 * 4) GET /api/sheets/:sheetId/rows?page=1&limit=50
 *    ดึง rows แบบ pagination
 */
router.get("/:sheetId/rows", async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    const page = getPage(req);
    const limit = getLimit(req, DEFAULT_ROWS_LIMIT);
    const offset = (page - 1) * limit;

    // total (ไว้ทำ pagination)
    const [[countRow]] = await db.query(
      `SELECT COUNT(*) AS total
       FROM excel_rows
       WHERE sheet_id = ?`,
      [sheetId]
    );
    const total = countRow?.total ?? 0;

    const [rows] = await db.query(
      `SELECT row_index, row_data
       FROM excel_rows
       WHERE sheet_id = ?
       ORDER BY row_index ASC
       LIMIT ? OFFSET ?`,
      [sheetId, limit, offset]
    );

    res.json({
      page,
      limit,
      total,
      rows,
      total_pages: Math.ceil(total / limit),
      has_more: page * limit < total,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Cannot load rows" });
  }
});

/**
 * Export single sheet
 * GET /api/sheets/:sheetId/export
 */
router.get("/:sheetId/export", async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    // 1) sheet
    const [sheetRows] = await db.query(
      `SELECT s.id, s.sheet_name, s.file_id
       FROM excel_sheets s
       WHERE s.id = ?`,
      [sheetId]
    );
    const sheet = sheetRows?.[0];
    if (!sheet) return res.status(404).json({ message: "Sheet not found" });

    // 2) columns
    const [cols] = await db.query(
      `SELECT column_name, column_index
       FROM excel_columns
       WHERE sheet_id = ?
       ORDER BY column_index ASC`,
      [sheetId]
    );

    // 3) rows
    const [rows] = await db.query(
      `SELECT row_index, row_data
       FROM excel_rows
       WHERE sheet_id = ?
       ORDER BY row_index ASC`,
      [sheetId]
    );

    // 4) build workbook
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(sheet.sheet_name || "Sheet1");

    const header = cols.map((c) => c.column_name || `Col ${c.column_index}`);
    ws.addRow(header);

    for (const r of rows) {
      const obj = typeof r.row_data === "string" ? JSON.parse(r.row_data) : r.row_data;
      const line = cols.map((c) => {
        const v = obj?.[c.column_name];
        if (v && typeof v === "object") return JSON.stringify(v);
        return v ?? "";
      });
      ws.addRow(line);
    }

    const filename = `${(sheet.sheet_name || "sheet").replace(/[^\w\-]+/g, "_")}.xlsx`;
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Export failed", error: String(err.message || err) });
  }
});

module.exports = router;
