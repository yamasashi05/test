const express = require("express");
const ExcelJS = require("exceljs");
const router = express.Router();
const multer = require("multer");

const upload = multer({ dest: "uploadfiles/" });

const pool = require("../db");
const db = pool.promise();

const { parseExcel } = require("../services/parseExcel");

function makeDownloadFilename(originalName, ext = ".xlsx") {
  const base = (originalName || "export").replace(/\.[^/.]+$/, "");

  // กันตัวอักษรต้องห้ามในชื่อไฟล์ Windows
  const safe = base.replace(/[\\\/:*?"<>|]/g, "_").trim() || "export";

  const utf8Name = `${safe}${ext}`;
  const asciiFallback = utf8Name.replace(/[^\x20-\x7E]/g, "_"); // fallback เผื่อบาง client

  // RFC 5987
  const encoded = encodeURIComponent(utf8Name);

  return {
    asciiFallback,
    contentDisposition: `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`,
  };
}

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

      for (const r of rows) {
        const obj =
          typeof r.row_data === "string" ? JSON.parse(r.row_data) : r.row_data;
        ws.addRow(cols.map((c) => obj?.[c.column_name] ?? ""));
      }
    }

    const { contentDisposition } = makeDownloadFilename(
      file.original_name,
      ".xlsx"
    );

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", contentDisposition);

    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Export failed",
      error: String(err.message || err),
    });
  }
});

// POST /api/files  (อัปโหลด + parse ลง DB)
router.post("/", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ message: "No file uploaded" });

    const userId = req.user?.id ?? null;

    // ✅ FIX: multer/or multipart มักส่ง filename เป็น latin1 -> แปลงเป็น utf8
    const originalNameUtf8 = Buffer.from(file.originalname, "latin1").toString(
      "utf8"
    );

    const [result] = await db.query(
      `INSERT INTO excel_files (user_id, original_name, storage_path, file_size, status)
       VALUES (?, ?, ?, ?, 'uploaded')`,
      [userId, originalNameUtf8, file.path, file.size]
    );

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

    // sheets ของไฟล์
    const [sheets] = await db.query(
      `SELECT id, sheet_name, sheet_index, row_count, col_count
       FROM excel_sheets
       WHERE file_id = ?
       ORDER BY sheet_index ASC`,
      [fileId]
    );

    if (!sheets.length) return res.json([]);

    const sheetIds = sheets.map((s) => s.id);

    // batch ล่าสุดต่อ sheet
    const [batchRows] = await db.query(
      `SELECT excel_sheet_id, MAX(batch_id) AS batch_id
       FROM lead_group_batch
       WHERE excel_sheet_id IN (?)
       GROUP BY excel_sheet_id`,
      [sheetIds]
    );

    const latestBatchBySheet = new Map(); // sheetId -> batchId
    for (const b of batchRows) {
      if (b?.excel_sheet_id && b?.batch_id) {
        latestBatchBySheet.set(Number(b.excel_sheet_id), Number(b.batch_id));
      }
    }

    const batchIds = Array.from(new Set([...latestBatchBySheet.values()]));

    // summary groups ต่อ batch
    // - group_count: จำนวนกรุ๊ป distinct
    // - sample_*: เอาไว้โชว์ตัวอย่างใน list ได้ (เช่นแสดงว่า sheet นี้มี group ไหนบ้างแบบคร่าว ๆ)
    let groupSummaryByBatch = new Map(); // batchId -> { group_count, sample_codes, sample_names }
    if (batchIds.length) {
      const [sumRows] = await db.query(
        `SELECT
            batch_id,
            COUNT(DISTINCT COALESCE(final_group_code, final_group_name, final_group_id)) AS group_count,
            GROUP_CONCAT(DISTINCT final_group_code ORDER BY final_group_code SEPARATOR ',') AS sample_codes,
            GROUP_CONCAT(DISTINCT final_group_name ORDER BY final_group_name SEPARATOR ',') AS sample_names
         FROM lead_group_review_queue
         WHERE batch_id IN (?)
           AND (final_group_code IS NOT NULL OR final_group_name IS NOT NULL OR final_group_id IS NOT NULL)
         GROUP BY batch_id`,
        [batchIds]
      );

      for (const r of sumRows) {
        groupSummaryByBatch.set(Number(r.batch_id), {
          group_count: Number(r.group_count || 0),
          sample_codes: r.sample_codes
            ? String(r.sample_codes).split(",").filter(Boolean).slice(0, 20)
            : [],
          sample_names: r.sample_names
            ? String(r.sample_names).split(",").filter(Boolean).slice(0, 20)
            : [],
        });
      }
    }

    // ประกอบผลลัพธ์ให้ sheet แต่ละอัน
    const result = sheets.map((s) => {
      const batchId = latestBatchBySheet.get(Number(s.id)) || null;
      const summary = batchId ? groupSummaryByBatch.get(batchId) : null;

      return {
        ...s,
        latest_batch_id: batchId,
        final_group: summary
          ? {
              group_count: summary.group_count,
              sample_codes: summary.sample_codes,
              sample_names: summary.sample_names,
            }
          : { group_count: 0, sample_codes: [], sample_names: [] },
      };
    });

    return res.json(result);
  } catch (err) {
    console.error("GET /api/files/:fileId/sheets error:", err);
    return res.status(500).json({ message: "Cannot load sheets" });
  }
});

// ✅ GET /api/files/:fileId/sheets/:sheetId/groups
// ดึงกรุ๊ป (distinct) ของชีทที่กำหนด โดยอิง batch ล่าสุดของชีทนั้น
router.get("/:fileId/sheets/:sheetId/groups", async (req, res) => {
  try {
    const fileId = Number(req.params.fileId);
    const sheetId = Number(req.params.sheetId);

    if (!fileId || !sheetId)
      return res.status(400).json({ message: "Invalid fileId or sheetId" });

    // confirm sheet belongs to file
    const [srows] = await db.query(
      `SELECT id, sheet_name
       FROM excel_sheets
       WHERE id = ? AND file_id = ?`,
      [sheetId, fileId]
    );
    if (!srows?.[0])
      return res.status(404).json({ message: "Sheet not found" });

    // latest batch for this sheet
    const [brows] = await db.query(
      `SELECT MAX(batch_id) AS batch_id
       FROM lead_group_batch
       WHERE excel_sheet_id = ?`,
      [sheetId]
    );
    const batchId = brows?.[0]?.batch_id ? Number(brows[0].batch_id) : null;
    if (!batchId)
      return res.json({ sheet_id: sheetId, batch_id: null, groups: [] });

    const [grows] = await db.query(
      `SELECT DISTINCT
          final_group_id,
          final_group_code,
          final_group_name
       FROM lead_group_review_queue
       WHERE batch_id = ?
         AND (final_group_code IS NOT NULL OR final_group_name IS NOT NULL OR final_group_id IS NOT NULL)
       ORDER BY final_group_code, final_group_name, final_group_id`,
      [batchId]
    );

    return res.json({
      sheet_id: sheetId,
      batch_id: batchId,
      groups: grows.map((g) => ({
        final_group_id: g.final_group_id ?? null,
        final_group_code: g.final_group_code ?? null,
        final_group_name: g.final_group_name ?? null,
      })),
    });
  } catch (err) {
    console.error("GET /api/files/:fileId/sheets/:sheetId/groups error:", err);
    return res.status(500).json({ message: "Cannot load groups" });
  }
});

// DELETE /api/files/:fileId (delete file + related data)
// DELETE /api/files/:fileId (delete file + related data)
router.delete("/:fileId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  const userId = req.user?.id ?? null;

  if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    // lock file row
    const [fileRows] = await conn.query(
      `SELECT id FROM excel_files WHERE id = ? AND user_id = ? FOR UPDATE`,
      [fileId, userId]
    );
    if (!fileRows?.length) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ message: "File not found" });
    }

    const [sheetRows] = await conn.query(
      `SELECT id FROM excel_sheets WHERE file_id = ?`,
      [fileId]
    );
    const sheetIds = sheetRows.map((s) => s.id);

    if (sheetIds.length) {
      // 0) หา row ids ไว้ใช้ลบแบบเร็ว/ชัดเจน
      const [rowRows] = await conn.query(
        `SELECT id FROM excel_rows WHERE sheet_id IN (?)`,
        [sheetIds]
      );
      const rowIds = rowRows.map((r) => r.id);

      // 1) ลบ lead_accounts ก่อน (ติด FK RESTRICT ไปที่ batch/sheet/row)
      // - ลบด้วย sheet_id ก็พอ แต่ใส่ rowIds ช่วยให้ชัดเจน
      await conn.query(
        `DELETE FROM lead_accounts WHERE excel_sheet_id IN (?)`,
        [sheetIds]
      );

      // 2) ลบ queue (ของเดิม) โดยใช้ rowIds หรือ sheetIds
      if (rowIds.length) {
        await conn.query(
          `DELETE FROM lead_group_review_queue WHERE excel_row_id IN (?)`,
          [rowIds]
        );
      }

      await conn.query(
        `DELETE FROM lead_group_review_queue WHERE batch_id IN (
          SELECT b.batch_id FROM lead_group_batch b WHERE b.excel_sheet_id IN (?)
        )`,
        [sheetIds]
      );

      // 3) ลบ batch master
      await conn.query(
        `DELETE FROM lead_group_batch WHERE excel_sheet_id IN (?)`,
        [sheetIds]
      );

      // 4) ลบ raw excel data
      await conn.query(`DELETE FROM excel_rows WHERE sheet_id IN (?)`, [sheetIds]);
      await conn.query(`DELETE FROM excel_columns WHERE sheet_id IN (?)`, [sheetIds]);
      await conn.query(`DELETE FROM excel_sheets WHERE id IN (?)`, [sheetIds]);
    }

    // 5) ลบไฟล์
    await conn.query(`DELETE FROM excel_files WHERE id = ?`, [fileId]);

    await conn.commit();
    conn.release();
    res.json({ message: "Deleted file and related data" });
  } catch (err) {
    if (conn) {
      await conn.rollback();
      conn.release();
    }
    console.error("DELETE /api/files/:fileId error:", err);
    res
      .status(500)
      .json({ message: "Delete failed", error: String(err.message || err) });
  }
});


module.exports = router;
