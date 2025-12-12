// routes/sheets.js
const express = require('express');
const router = express.Router();
const pool = require("../db");
const ExcelJS = require("exceljs");
const db = pool.promise(); // ✅ แปลงเป็น promise

/**
 * 1) GET /api/files/:fileId/sheets
 *    ดึงรายการ sheet ทั้งหมดของไฟล์
 */
router.get('/files/:fileId/sheets', async (req, res) => {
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
    res.status(500).json({ message: 'Cannot load sheets' });
  }
});

/**
 * 2) GET /api/sheets/:sheetId/columns
 *    ดึง column meta สำหรับ sheet นี้
 */
router.get('/:sheetId/columns', async (req, res) => {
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
    res.status(500).json({ message: 'Cannot load columns' });
  }
});

router.get("/:sheetId/debug-rowkeys", async (req, res) => {
  const sheetId = Number(req.params.sheetId);
  const [rows] = await db.query(
    `SELECT row_index, row_data
     FROM excel_rows
     WHERE sheet_id = ?
     ORDER BY row_index ASC
     LIMIT 5`,
    [sheetId]
  );

  const samples = rows.map(r => {
    let obj = {};
    try { obj = JSON.parse(r.row_data); } catch {}
    return {
      row_index: r.row_index,
      keys: Object.keys(obj),
      sample: obj,
    };
  });

  res.json(samples);
});

/**
 * 3) GET /api/sheets/:sheetId/preview?limit=20
 *    ดึง preview แถวแรก ๆ ของ sheet (จาก excel_rows.row_data)
 */
router.get('/:sheetId/preview', async (req, res) => {
  try {
    const sheetId = req.params.sheetId;
    const limit = Number(req.query.limit) || 20;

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
    res.status(500).json({ message: 'Cannot load preview' });
  }
});

/**
 * 4) (optional) GET /api/sheets/:sheetId/rows?page=1&limit=50
 *    สำหรับหน้า table เต็ม ๆ
 */
router.get('/:sheetId/rows', async (req, res) => {
  try {
    const sheetId = req.params.sheetId;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;
    const offset = (page - 1) * limit;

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
      rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Cannot load rows' });
  }
});

router.get("/:sheetId/export", async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    // 1) ดึงข้อมูล sheet
    const [sheetRows] = await db.query(
      `SELECT s.id, s.sheet_name, s.file_id
       FROM excel_sheets s
       WHERE s.id = ?`,
      [sheetId]
    );
    const sheet = sheetRows?.[0];
    if (!sheet) return res.status(404).json({ message: "Sheet not found" });

    // 2) ดึง columns (เรียงตาม column_index)
    const [cols] = await db.query(
      `SELECT column_name, column_index
       FROM excel_columns
       WHERE sheet_id = ?
       ORDER BY column_index ASC`,
      [sheetId]
    );

    // 3) ดึง rows (เรียงตาม row_index)
    const [rows] = await db.query(
      `SELECT row_index, row_data
       FROM excel_rows
       WHERE sheet_id = ?
       ORDER BY row_index ASC`,
      [sheetId]
    );

    // 4) สร้าง workbook
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(sheet.sheet_name || "Sheet1");

    const header = cols.map((c) => c.column_name || `Col ${c.column_index}`);
    ws.addRow(header);

    for (const r of rows) {
      const obj = typeof r.row_data === "string" ? JSON.parse(r.row_data) : r.row_data;
      const line = cols.map((c) => {
        const v = obj?.[c.column_name];
        // กัน object หลุด (สูตร/richText) — แต่คุณแก้ parse แล้วก็แทบไม่เจอ
        if (v && typeof v === "object") return JSON.stringify(v);
        return v ?? "";
      });
      ws.addRow(line);
    }

    // 5) ส่งเป็นไฟล์ .xlsx
    const filename = `${(sheet.sheet_name || "sheet").replace(/[^\w\-]+/g, "_")}.xlsx`;
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Export failed", error: String(err.message || err) });
  }
});

module.exports = router;
