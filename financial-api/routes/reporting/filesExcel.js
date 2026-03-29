const express = require("express");
const ExcelJS = require("exceljs");
const router = express.Router();
const multer = require("multer");

const upload = multer({ dest: "uploadfiles/" });

const pool = require("../../db");
const db = pool.promise();

const { parseExcel } = require("../../services/reporting/parseExcel");
const { bootstrapWorkspaceFromLegacyExcelFile } = require("../../services/reporting/reportingWorkspaceService");
const { classifySourceFile } = require("../../services/reporting/sourceDocumentClassifier");
const { apiOk, apiErr } = require("../../shared/types");

// ===== HELPERS =====

function makeDownloadFilename(originalName, ext = ".xlsx") {
  const base = (originalName || "export").replace(/\.[^/.]+$/, "");
  const safe = base.replace(/[\\/:*?"<>|]/g, "_").trim() || "export";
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
  s = s.replace(/[:\\/\?\*\[\]]/g, " ");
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
    try { return JSON.parse(row_data); } catch { return {}; }
  }
  return {};
}

// ===== ROUTES =====

// GET /api/files/:fileId/export
router.get("/:fileId/export", async (req, res) => {
  try {
    const fileId = Number(req.params.fileId);
    if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

    const [fileRows] = await db.query(
      `SELECT id, original_name FROM excel_files WHERE id = ?`,
      [fileId]
    );
    const file = fileRows?.[0];
    if (!file) return apiErr(res, 404, "File not found", "NOT_FOUND");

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
    console.error("GET /:fileId/export error:", err);
    return apiErr(res, 500, "Export failed", "DB_ERROR", err.message);
  }
});

// POST /api/files  (upload + parse)
router.post("/", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return apiErr(res, 400, "No file uploaded", "INVALID_PARAM");

    const userId = req.user?.id ?? null;
    const customerId =
      req.body.customer_id != null
        ? Number(req.body.customer_id)
        : req.body.company_id != null
        ? Number(req.body.company_id)
        : null;
    const financialYear = req.body.financial_year != null ? Number(req.body.financial_year) : null;

    const originalNameUtf8 = (() => {
      try {
        return Buffer.from(file.originalname, "latin1").toString("utf8");
      } catch {
        return file.originalname;
      }
    })();

    const [result] = await db.query(
      `INSERT INTO excel_files (user_id, customer_id, financial_year, original_name, storage_path, file_size, status)
       VALUES (?, ?, ?, ?, ?, ?, 'uploaded')`,
      [userId, customerId, financialYear, originalNameUtf8, file.path, file.size]
    );

    await parseExcel(result.insertId, file.path);

    let classification = null;
    try {
      classification = await classifySourceFile({
        filePath: file.path,
        originalName: originalNameUtf8,
        mimeType: file.mimetype,
        explicitSourceRole: "current_tb_excel",
      });
    } catch (classificationErr) {
      console.warn("POST /api/files classification warning:", classificationErr.message);
    }

    let workspace = null;
    if ((customerId || req.body.company_id) && financialYear) {
      try {
        const payload = await bootstrapWorkspaceFromLegacyExcelFile({
          legacyExcelFileId: result.insertId,
          companyId: req.body.company_id ? Number(req.body.company_id) : null,
          financialYear,
          createdBy: userId,
        });
        workspace = payload?.workspace || null;
      } catch (workspaceErr) {
        console.warn("POST /api/files workspace bootstrap warning:", workspaceErr.message);
      }
    }

    return apiOk(res, { id: result.insertId, workspace, classification }, "uploaded_and_parsed");
  } catch (err) {
    console.error("POST /api/files error:", err);
    return apiErr(res, 500, "Upload failed", "DB_ERROR", err.message);
  }
});

// GET /api/files
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.query(
  `SELECT
      ef.id,
      ef.user_id,
      ef.customer_id,
      ef.financial_year,
      ef.tb_mode,
      ef.original_name,
      ef.storage_path,
      ef.file_size,
      ef.status,
      ef.parse_error,
      ef.created_at,
      ef.updated_at,
      COALESCE(c.name, c.short_name) AS customer_name,
      c.short_name
   FROM excel_files ef
   LEFT JOIN customers c ON c.id = ef.customer_id
   ORDER BY ef.created_at DESC`
);
    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /api/files error:", err);
    return apiErr(res, 500, "Cannot load files", "DB_ERROR", err.message);
  }
});

// GET /api/files/:fileId/sheets
router.get("/:fileId/sheets", async (req, res) => {
  try {
    const fileId = Number(req.params.fileId);
    if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

    const [sheets] = await db.query(
      `SELECT id, sheet_name, sheet_index, row_count, col_count
       FROM excel_sheets
       WHERE file_id = ?
       ORDER BY sheet_index ASC`,
      [fileId]
    );

    if (!sheets.length) return apiOk(res, []);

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

    return apiOk(res, result);
  } catch (err) {
    console.error("GET /:fileId/sheets error:", err);
    return apiErr(res, 500, "Cannot load sheets", "DB_ERROR", err.message);
  }
});

// GET /api/files/:fileId/sheets/:sheetId/groups
router.get("/:fileId/sheets/:sheetId/groups", async (req, res) => {
  try {
    const fileId  = Number(req.params.fileId);
    const sheetId = Number(req.params.sheetId);

    if (!fileId || !sheetId)
      return apiErr(res, 400, "Invalid fileId or sheetId", "INVALID_PARAM");

    const [srows] = await db.query(
      `SELECT id, sheet_name FROM excel_sheets WHERE id = ? AND file_id = ?`,
      [sheetId, fileId]
    );
    if (!srows?.[0]) return apiErr(res, 404, "Sheet not found", "NOT_FOUND");

    const [brows] = await db.query(
      `SELECT MAX(batch_id) AS batch_id FROM lead_group_batch WHERE excel_sheet_id = ?`,
      [sheetId]
    );
    const batchId = brows?.[0]?.batch_id ? Number(brows[0].batch_id) : null;
    if (!batchId) return apiOk(res, { sheet_id: sheetId, batch_id: null, groups: [] });

    const [grows] = await db.query(
      `SELECT DISTINCT final_group_id, final_group_code, final_group_name
       FROM lead_group_review_queue
       WHERE batch_id = ?
         AND (final_group_code IS NOT NULL OR final_group_name IS NOT NULL OR final_group_id IS NOT NULL)
       ORDER BY final_group_code, final_group_name, final_group_id`,
      [batchId]
    );

    return apiOk(res, {
      sheet_id: sheetId,
      batch_id: batchId,
      groups: grows.map((g) => ({
        final_group_id:   g.final_group_id   ?? null,
        final_group_code: g.final_group_code ?? null,
        final_group_name: g.final_group_name ?? null,
      })),
    });
  } catch (err) {
    console.error("GET /:fileId/sheets/:sheetId/groups error:", err);
    return apiErr(res, 500, "Cannot load groups", "DB_ERROR", err.message);
  }
});

// DELETE /api/files/:fileId
router.delete("/:fileId", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  let conn;
  try {
    conn = await db.getConnection();
    await conn.beginTransaction();

    const [fileRows] = await conn.query(
      `SELECT id FROM excel_files WHERE id = ? FOR UPDATE`,
      [fileId]
    );
    if (!fileRows?.length) {
      await conn.rollback();
      conn.release();
      return apiErr(res, 404, "File not found", "NOT_FOUND");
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

    return apiOk(res, { deleted: fileId }, "Deleted file and related data");
  } catch (err) {
    if (conn) { await conn.rollback(); conn.release(); }
    console.error("DELETE /:fileId error:", err);
    return apiErr(res, 500, "Delete failed", "DB_ERROR", err.message);
  }
});

// POST /api/files/import-lead
router.post("/import-lead", upload.single("file"), async (req, res) => {
  let conn;
  try {
    const file = req.file;
    if (!file) return apiErr(res, 400, "No file uploaded", "INVALID_PARAM");

    const userId = req.user?.id ?? null;
    const originalNameUtf8 = Buffer.from(file.originalname, "latin1").toString("utf8");

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(file.path);

    // ค้นหา Sheet ที่มีคอลัมน์ "Account code" และ "Current balance"
    let targetWs = null;
    for (const ws of wb.worksheets) {
      const headerRow = ws.getRow(1);
      let hasAccountCode = false;
      let hasCurrentBalance = false;

      headerRow.eachCell({ includeEmpty: false }, (cell) => {
        const h = cell.text ? cell.text.toLowerCase().trim() : "";
        if (h === "account code")    hasAccountCode = true;
        if (h === "current balance") hasCurrentBalance = true;
      });

      if (hasAccountCode && hasCurrentBalance) {
        targetWs = ws;
        break;
      }
    }

    if (!targetWs) {
      return apiErr(
        res, 400,
        "ไม่พบ Sheet ที่มีคอลัมน์ 'Account code' และ 'Current balance' ในไฟล์นี้",
        "INVALID_PARAM"
      );
    }

    conn = await db.getConnection();
    await conn.beginTransaction();

    const companyId = req.body.company_id ? Number(req.body.company_id) : null;

    const [fileResult] = await conn.query(
      `INSERT INTO excel_files (user_id, company_id, original_name, storage_path, file_size, status)
       VALUES (?, ?, ?, ?, ?, 'uploaded')`,
      [userId, companyId, originalNameUtf8, file.path, file.size]
    );
    const newFileId = fileResult.insertId;

    const [sheetResult] = await conn.query(
      `INSERT INTO excel_sheets (file_id, sheet_name, sheet_index, row_count, col_count)
       VALUES (?, ?, ?, ?, ?)`,
      [newFileId, targetWs.name, 0, targetWs.rowCount, targetWs.columnCount + 1]
    );
    const newSheetId = sheetResult.insertId;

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

    const hasYp1 = columns.some((c) => c.name.toUpperCase() === "YP1");
    if (!hasYp1) {
      columns.push({ name: "YP1", index: maxColIndex + 1 });
    }

    for (const col of columns) {
      await conn.query(
        `INSERT INTO excel_columns (sheet_id, column_name, column_index) VALUES (?, ?, ?)`,
        [newSheetId, col.name, col.index]
      );
    }

    const rowsToInsert = [];
    targetWs.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const rowData = {};
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const col = columns.find((c) => c.index === colNumber);
        if (col) rowData[col.name] = cell.value;
      });

      const accountCodeKey = Object.keys(rowData).find(
        (key) => key.toLowerCase().trim() === "account code"
      );
      const currentBalanceKey = Object.keys(rowData).find(
        (key) => key.toLowerCase().trim() === "current balance"
      );

      if (accountCodeKey && currentBalanceKey) {
        const accCodeValue = rowData[accountCodeKey];
        if (accCodeValue !== null && accCodeValue !== undefined && String(accCodeValue).trim() !== "") {
          rowData["YP1"] = rowData[currentBalanceKey];
        } else {
          rowData["YP1"] = null;
        }
      }

      rowsToInsert.push([newSheetId, rowNumber, JSON.stringify(rowData)]);
    });

    if (rowsToInsert.length > 0) {
      await conn.query(
        `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES ?`,
        [rowsToInsert]
      );
    }

    await conn.commit();
    conn.release();

    return apiOk(res, {
      id:       newFileId,
      sheet_id: newSheetId,
    }, "uploaded_and_parsed_lead_successfully");
  } catch (err) {
    if (conn) { await conn.rollback(); conn.release(); }
    console.error("POST /import-lead error:", err);
    return apiErr(res, 500, "Upload and Parse Lead failed", "DB_ERROR", err.message);
  }
});

module.exports = router;
