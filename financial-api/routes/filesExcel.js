const express = require("express");
const ExcelJS = require("exceljs");
const router = express.Router();
const multer = require("multer");

const upload = multer({ dest: "uploadfiles/" });

const pool = require("../db");

// ✅ FIX: สร้างตัวแปร db ให้รองรับทั้งแบบ Callback และ Promise
// ถ้า pool มีฟังก์ชัน .promise (คือยังเป็น mysql2 ธรรมดา) ให้แปลงเป็น promise
// ถ้าไม่มี (คือแก้ db.js เป็น promise แล้ว) ให้ใช้ pool ได้เลย
const db = pool.promise ? pool.promise() : pool;

const { parseExcel } = require("../services/parseExcel");

// ===== helpers =====
function makeDownloadFilename(originalName, ext = ".xlsx") {
  const base = (originalName || "export").replace(/\.[^/.]+$/, "");
  const safe = base.replace(/[\\\/:*?"<>|]/g, "_").trim() || "export";

  const utf8Name = `${safe}${ext}`;
  const asciiFallback = utf8Name.replace(/[^\x20-\x7E]/g, "_");
  const encoded = encodeURIComponent(utf8Name);

  return {
    asciiFallback,
    contentDisposition: `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`,
  };
}

function sanitizeSheetName(name) {
  let s = String(name || "").trim();
  if (!s) s = "Sheet";
  s = s.replace(/[:\\\/\?\*\[\]]/g, " ");
  s = s.slice(0, 31).trim();
  if (!s) s = "Sheet";
  return s;
}

function uniqueSheetName(baseName, usedSet) {
  let name = sanitizeSheetName(baseName);
  const key = (s) => String(s || "").toLowerCase();

  if (!usedSet.has(key(name))) {
    usedSet.add(key(name));
    return name;
  }

  for (let i = 2; i < 1000; i++) {
    const suffix = ` (${i})`;
    const maxBase = 31 - suffix.length;
    const base = name.slice(0, maxBase).trim() || "Sheet";
    const candidate = sanitizeSheetName(base) + suffix;

    if (!usedSet.has(key(candidate))) {
      usedSet.add(key(candidate));
      return candidate;
    }
  }

  const fallback = `Sheet_${Date.now()}`.slice(0, 31);
  usedSet.add(key(fallback));
  return fallback;
}

function safeParseRowData(row_data) {
  if (row_data == null) return {};
  if (typeof row_data === "object") return row_data;
  if (typeof row_data === "string") {
    try {
      return JSON.parse(row_data);
    } catch {
      return {};
    }
  }
  return {};
}

// ===== ROUTES =====

// GET /api/files/:fileId/export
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
    const usedNames = new Set();

    for (const sh of sheets) {
      const proposedName = sh.sheet_name || `Sheet${Number(sh.sheet_index) + 1}`;
      const wsName = uniqueSheetName(proposedName, usedNames);
      const ws = wb.addWorksheet(wsName);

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
        const obj = safeParseRowData(r.row_data);
        ws.addRow(cols.map((c) => obj?.[c.column_name] ?? ""));
      }
    }

    const { contentDisposition } = makeDownloadFilename(file.original_name, ".xlsx");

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

// POST /api/files (upload)
router.post("/", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ message: "No file uploaded" });

    const userId = req.user?.id ?? null;
    const companyId = req.body.company_id ? Number(req.body.company_id) : null;
    const originalNameUtf8 = Buffer.from(file.originalname, "latin1").toString("utf8");

    const [result] = await db.query(
      `INSERT INTO excel_files (user_id, company_id, original_name, storage_path, file_size, status)
       VALUES (?, ?, ?, ?, ?, 'uploaded')`,
      [userId, companyId, originalNameUtf8, file.path, file.size]
    );

    await parseExcel(result.insertId, file.path);

    res.json({ id: result.insertId, message: "uploaded_and_parsed" });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Upload failed",
      error: String(err?.message || err),
    });
  }
});

// GET /api/files
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, user_id, original_name, storage_path, file_size, status, parse_error, created_at, updated_at
       FROM excel_files
       ORDER BY created_at DESC`
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Cannot load files" });
  }
});

// GET /api/files/:fileId/sheets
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

    if (!sheets.length) return res.json([]);

    const sheetIds = sheets.map((s) => s.id);

    const [batchRows] = await db.query(
      `SELECT excel_sheet_id, MAX(batch_id) AS batch_id
       FROM lead_group_batch
       WHERE excel_sheet_id IN (?)
       GROUP BY excel_sheet_id`,
      [sheetIds]
    );

    const latestBatchBySheet = new Map();
    for (const b of batchRows) {
      if (b?.excel_sheet_id && b?.batch_id) {
        latestBatchBySheet.set(Number(b.excel_sheet_id), Number(b.batch_id));
      }
    }

    const batchIds = Array.from(new Set([...latestBatchBySheet.values()]));

    let groupSummaryByBatch = new Map();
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

// GET /api/files/:fileId/sheets/:sheetId/groups
router.get("/:fileId/sheets/:sheetId/groups", async (req, res) => {
  try {
    const fileId = Number(req.params.fileId);
    const sheetId = Number(req.params.sheetId);

    if (!fileId || !sheetId)
      return res.status(400).json({ message: "Invalid fileId or sheetId" });

    const [srows] = await db.query(
      `SELECT id, sheet_name
       FROM excel_sheets
       WHERE id = ? AND file_id = ?`,
      [sheetId, fileId]
    );
    if (!srows?.[0])
      return res.status(404).json({ message: "Sheet not found" });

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
router.delete("/:fileId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

  let conn;
  try {
    // ✅ FIX: ใช้ db.getConnection() แทน pool.getConnection()
    // เพราะ db เป็น Promise Pool แล้ว จึงใช้ await ได้และไม่มีปัญหา cb is not a function
    conn = await db.getConnection();

    await conn.beginTransaction();

    // lock file row
    const [fileRows] = await conn.query(
      `SELECT id FROM excel_files WHERE id = ? FOR UPDATE`,
      [fileId]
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
      const [rowRows] = await conn.query(
        `SELECT id FROM excel_rows WHERE sheet_id IN (?)`,
        [sheetIds]
      );
      const rowIds = rowRows.map((r) => r.id);

      await conn.query(`DELETE FROM lead_accounts WHERE excel_sheet_id IN (?)`, [sheetIds]);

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

      await conn.query(`DELETE FROM lead_group_batch WHERE excel_sheet_id IN (?)`, [sheetIds]);

      await conn.query(`DELETE FROM excel_rows WHERE sheet_id IN (?)`, [sheetIds]);
      await conn.query(`DELETE FROM excel_columns WHERE sheet_id IN (?)`, [sheetIds]);
      await conn.query(`DELETE FROM excel_sheets WHERE id IN (?)`, [sheetIds]);
    }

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
    res.status(500).json({
      message: "Delete failed",
      error: String(err.message || err),
    });
  }
});

// POST /api/files/import-lead (อัปโหลดเฉพาะ Sheet "Lead" และเพิ่ม YP1)
// POST /api/files/import-lead (ค้นหา Sheet ที่มี Account Code และ Current balance อัตโนมัติ)
router.post("/import-lead", upload.single("file"), async (req, res) => {
  let conn;
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ message: "No file uploaded" });

    const userId = req.user?.id ?? null;
    const originalNameUtf8 = Buffer.from(file.originalname, "latin1").toString("utf8");

    // โหลดไฟล์ Excel ด้วย ExcelJS
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(file.path);

    // 1. ค้นหา Sheet ที่มีคอลัมน์ "Account code" และ "Current balance"
    let targetWs = null;

    for (const ws of wb.worksheets) {
      const headerRow = ws.getRow(1); // สมมติว่า Header อยู่บรรทัดแรก
      let hasAccountCode = false;
      let hasCurrentBalance = false;

      headerRow.eachCell({ includeEmpty: false }, (cell) => {
        const headerText = cell.text ? cell.text.toLowerCase().trim() : "";
        if (headerText === "account code") hasAccountCode = true;
        if (headerText === "current balance") hasCurrentBalance = true;
      });

      // ถ้าเจอทั้ง 2 คอลัมน์ ให้เลือกชีทนี้แล้วหยุดหาทันที
      if (hasAccountCode && hasCurrentBalance) {
        targetWs = ws;
        break;
      }
    }

    if (!targetWs) {
      return res.status(400).json({
        message: "ไม่พบ Sheet ที่มีคอลัมน์ 'Account code' และ 'Current balance' ในไฟล์นี้"
      });
    }

    // เริ่ม Transaction
    conn = await db.getConnection();
    await conn.beginTransaction();

    const companyId = req.body.company_id ? Number(req.body.company_id) : null;

    // 2. บันทึกข้อมูลไฟล์ลง excel_files
    const [fileResult] = await conn.query(
      `INSERT INTO excel_files (user_id, company_id, original_name, storage_path, file_size, status)
       VALUES (?, ?, ?, ?, ?, 'uploaded')`,
      [userId, companyId, originalNameUtf8, file.path, file.size]
    );
    const newFileId = fileResult.insertId;

    // 3. บันทึกข้อมูล Sheet ลง excel_sheets 
    // (ใช้ชื่อชีทจริงที่หาเจอ targetWs.name และ +1 ที่ colCount เพื่อเผื่อคอลัมน์ YP1)
    const [sheetResult] = await conn.query(
      `INSERT INTO excel_sheets (file_id, sheet_name, sheet_index, row_count, col_count)
       VALUES (?, ?, ?, ?, ?)`,
      [newFileId, targetWs.name, 0, targetWs.rowCount, targetWs.columnCount + 1]
    );
    const newSheetId = sheetResult.insertId;

    // 4. ดึงรายชื่อคอลัมน์และ **เพิ่มคอลัมน์ YP1** เข้าไปในระบบด้วย
    const headerRow = targetWs.getRow(1);
    const columns = [];
    let maxColIndex = 0;

    headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      columns.push({
        name: cell.text ? cell.text.trim() : `Col${colNumber}`,
        index: colNumber
      });
      maxColIndex = Math.max(maxColIndex, colNumber);
    });

    // เช็คว่าไฟล์ต้นฉบับมีคอลัมน์ YP1 มาอยู่แล้วหรือไม่ ถ้าไม่มีให้เรางอกเพิ่มให้
    const hasYp1 = columns.some((c) => c.name.toUpperCase() === "YP1");
    if (!hasYp1) {
      columns.push({
        name: "YP1",
        index: maxColIndex + 1
      });
    }

    // บันทึก Columns ลงฐานข้อมูล
    for (const col of columns) {
      await conn.query(
        `INSERT INTO excel_columns (sheet_id, column_name, column_index) VALUES (?, ?, ?)`,
        [newSheetId, col.name, col.index]
      );
    }

    // 5. ดึงข้อมูลแต่ละแถวและเชื่อม YP1 จาก Account code -> Current balance
    const rowsToInsert = [];
    targetWs.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return; // ข้าม Header

      const rowData = {};

      // แมปข้อมูลในแต่ละเซลล์เข้ากับชื่อคอลัมน์
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const col = columns.find((c) => c.index === colNumber);
        if (col) {
          rowData[col.name] = cell.value;
        }
      });

      // ค้นหาชื่อคอลัมน์ Account code และ Current balance (เผื่อพิมพ์เล็ก/ใหญ่ไม่ตรงกัน)
      const accountCodeKey = Object.keys(rowData).find(
        (key) => key.toLowerCase().trim() === "account code"
      );
      const currentBalanceKey = Object.keys(rowData).find(
        (key) => key.toLowerCase().trim() === "current balance"
      );

      // ✅ ลอจิกหลัก: จับจาก Account Code ว่ามี Current Balance เท่าไหร่
      if (accountCodeKey && currentBalanceKey) {
        const accCodeValue = rowData[accountCodeKey];

        // ถ้าแถวนี้มีเลข Account Code จริงๆ ถึงจะจับเอา Current balance มาใส่เป็น YP1
        if (accCodeValue !== null && accCodeValue !== undefined && String(accCodeValue).trim() !== "") {
          rowData["YP1"] = rowData[currentBalanceKey];
        } else {
          rowData["YP1"] = null; // ถ้าไม่มี Account code ก็ปล่อยว่าง
        }
      }

      // เตรียมข้อมูลเข้า Array สำหรับ Bulk Insert
      rowsToInsert.push([newSheetId, rowNumber, JSON.stringify(rowData)]);
    });

    // 6. บันทึกข้อมูล Row ทั้งหมดลงฐานข้อมูลพร้อมกัน
    if (rowsToInsert.length > 0) {
      await conn.query(
        `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES ?`,
        [rowsToInsert]
      );
    }

    await conn.commit();
    conn.release();

    res.json({
      id: newFileId,
      sheet_id: newSheetId,
      message: "uploaded_and_parsed_lead_successfully"
    });

  } catch (err) {
    if (conn) {
      await conn.rollback();
      conn.release();
    }
    console.error("Lead Import Error:", err);
    res.status(500).json({
      message: "Upload and Parse Lead failed",
      error: String(err?.message || err),
    });
  }
});


module.exports = router;