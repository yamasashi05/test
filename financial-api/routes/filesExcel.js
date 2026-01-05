const express = require("express");
const ExcelJS = require("exceljs");
const router = express.Router();
const multer = require("multer");

const upload = multer({ dest: "uploadfiles/" });

const pool = require("../db");
const db = pool.promise();

const { parseExcel } = require("../services/parseExcel");

router.get("/:fileId/export", async (req, res) => {
  try {
    const fileId = Number(req.params.fileId);
    if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

    const [fileRows] = await db.query(
      `SELECT id, original_name FROM excel_files WHERE id = ?`,
      [fileId]
    );
    const file = fileRows?.[0];
    if (!file) return res.status(404).json({ message: "File not found" });

    const [sheets] = await db.query(
      `SELECT id, sheet_name, sheet_index
       FROM excel_sheets
       WHERE file_id = ?
       ORDER BY sheet_index ASC`,
      [fileId]
    );

    const wb = new ExcelJS.Workbook();

    for (const sh of sheets) {
      const ws = wb.addWorksheet(sh.sheet_name || `Sheet${sh.sheet_index + 1}`);

      const [cols] = await db.query(
        `SELECT column_name, column_index
         FROM excel_columns
         WHERE sheet_id = ?
         ORDER BY column_index ASC`,
        [sh.id]
      );

      const header = cols.map((c) => c.column_name || `Col ${c.column_index}`);
      ws.addRow(header);

      const [rows] = await db.query(
        `SELECT row_index, row_data
         FROM excel_rows
         WHERE sheet_id = ?
         ORDER BY row_index ASC`,
        [sh.id]
      );

      // เขียนทีละแถว
      for (const r of rows) {
        const obj =
          typeof r.row_data === "string" ? JSON.parse(r.row_data) : r.row_data;
        const formulas = obj?.__formulas || {};

        const excelRow = ws.addRow(cols.map((c) => obj?.[c.column_name] ?? ""));

        // ใส่สูตรกลับ
        cols.forEach((c, idx) => {
          const colName = c.column_name;
          const f = formulas?.[colName];
          if (f) {
            const val = obj?.[colName];
            // exceljs รับ {formula, result}
            excelRow.getCell(idx + 1).value = {
              formula: f,
              // ใส่ result ถ้ามี (ช่วยให้เปิดแล้วเห็นค่าเร็ว)
              ...(val !== null && val !== undefined ? { result: val } : {}),
            };
          }
        });
      }
    }

    const safeName = (file.original_name || "export")
      .replace(/\.[^/.]+$/, "")
      .replace(/[^\w\-]+/g, "_");

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeName}.xlsx"`
    );

    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ message: "Export failed", error: String(err.message || err) });
  }
});

// POST /api/files  (อัปโหลด + parse ลง DB)
router.post("/", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ message: "No file uploaded" });

    const userId = req.user?.id ?? null;

    const [result] = await db.query(
      `INSERT INTO excel_files (user_id, original_name, storage_path, file_size, status)
       VALUES (?, ?, ?, ?, 'uploaded')`,
      [userId, file.originalname, file.path, file.size]
    );

    // ✅ parse แล้ว insert ลง excel_sheets / excel_columns / excel_rows
    await parseExcel(result.insertId, file.path);

    res.json({ id: result.insertId, message: "uploaded_and_parsed" });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ message: "Upload failed", error: String(err?.message || err) });
  }
});

// GET /api/files  (list ไฟล์ของ user)
router.get("/", async (req, res) => {
  try {
    const userId = req.user?.id ?? null;

    const [rows] = await db.query(
      `SELECT id, user_id, original_name, storage_path, file_size, status, parse_error, created_at, updated_at
       FROM excel_files
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Cannot load files" });
  }
});

// ✅ GET /api/files/:fileId/sheets
router.get("/:fileId/sheets", async (req, res) => {
  try {
    const fileId = Number(req.params.fileId);
    if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

    const [sheets] = await db.query(
      `SELECT id, sheet_name, sheet_index, row_count, col_count
       FROM excel_sheets
       WHERE file_id = ?
       ORDER BY sheet_index ASC`,
      [fileId]
    );

    return res.json(sheets);
  } catch (err) {
    console.error("GET /api/files/:fileId/sheets error:", err);
    return res.status(500).json({ message: "Cannot load sheets" });
  }
});

module.exports = router;
