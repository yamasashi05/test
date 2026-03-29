const express = require("express");
const router = express.Router();
const pool = require("../../db");
const ExcelJS = require("exceljs");
const db = pool.promise();

// adj helper //

async function recomputeSumLeadFromLead(conn, fileId) {
  // ✅ Sum Lead อาจยังไม่มี
  const leadSheetId = await getSheetId(conn, fileId, "Lead");
  const sumLeadSheetId = await getSheetId(conn, fileId, "Sum Lead");
  if (!leadSheetId || !sumLeadSheetId) {
    return { ok: false, skipped: true, reason: "missing_lead_or_sumlead", leadSheetId, sumLeadSheetId };
  }

  // 1) อ่าน Lead ทั้งหมด
  const [leadRows] = await conn.query(
    `SELECT row_data FROM excel_rows WHERE sheet_id=?`,
    [leadSheetId]
  );

  // 2) group + sum
  const map = new Map();
  for (const r of leadRows) {
    const d = safeParse(r.row_data) || {};
    const group = String(d?.["Group"] ?? "").trim();
    if (!group) continue;

    const groupName = String(d?.["Group Name"] ?? "").trim();

    const yp1 = n(d?.["YP1"]);
    const yp2 = n(d?.["YP2"]);
    const py = n(d?.["PY"]);
    const adj = n(d?.["ADJ"]);

    // ถ้าไม่มี PY(Final) ให้คำนวณจาก PY + ADJ
    const pyFinal = (d?.["PY(Final)"] !== undefined && d?.["PY(Final)"] !== null)
      ? n(d?.["PY(Final)"])
      : (py + adj);

    if (!map.has(group)) {
      map.set(group, {
        "Group": group,
        "Group Name": groupName,
        "Sum of YP1": 0,
        "Sum of YP2": 0,
        "Sum of PY": 0,
        "Sum of ADJ": 0,
        "Sum of PY(Final)": 0,
      });
    }

    const agg = map.get(group);

    // เก็บชื่อกลุ่ม ถ้ามีอันใหม่มาแล้วเดิมว่าง
    if (!agg["Group Name"] && groupName) agg["Group Name"] = groupName;

    agg["Sum of YP1"] += yp1;
    agg["Sum of YP2"] += yp2;
    agg["Sum of PY"] += py;
    agg["Sum of ADJ"] += adj;
    agg["Sum of PY(Final)"] += pyFinal;
  }

  // 3) replace rows ใน Sum Lead (ง่ายสุด = ลบแล้ว insert ใหม่)
  const items = Array.from(map.values()).sort((a, b) => String(a["Group"]).localeCompare(String(b["Group"])));

  await conn.query(`DELETE FROM excel_rows WHERE sheet_id=?`, [sumLeadSheetId]);

  for (let i = 0; i < items.length; i++) {
    // ปัดทศนิยมให้เรียบร้อย
    const rowObj = {
      ...items[i],
      "Sum of YP1": Number(items[i]["Sum of YP1"].toFixed(2)),
      "Sum of YP2": Number(items[i]["Sum of YP2"].toFixed(2)),
      "Sum of PY": Number(items[i]["Sum of PY"].toFixed(2)),
      "Sum of ADJ": Number(items[i]["Sum of ADJ"].toFixed(2)),
      "Sum of PY(Final)": Number(items[i]["Sum of PY(Final)"].toFixed(2)),
    };

    await conn.query(
      `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES (?, ?, ?)`,
      [sumLeadSheetId, i, JSON.stringify(rowObj)]
    );
  }

  await conn.query(`UPDATE excel_sheets SET row_count=? WHERE id=?`, [items.length, sumLeadSheetId]);

  return { ok: true, skipped: false, leadSheetId, sumLeadSheetId, groups: items.length };
}


function n(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = String(v).replace(/,/g, "").trim();
  if (!s || s === "-" || s === "–") return 0;
  const num = Number(s);
  return Number.isFinite(num) ? num : 0;
}


async function getSheetId(conn, fileId, sheetName) {
  const [rows] = await conn.query(
    `SELECT id FROM excel_sheets WHERE file_id=? AND sheet_name=? LIMIT 1`,
    [fileId, sheetName]
  );
  return rows?.[0]?.id || null;
}


function safeParse(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "object") return v; // ถ้าเป็น object อยู่แล้ว
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}

async function syncLeadForAccount(conn, fileId, accountCode) {
  accountCode = String(accountCode || "").trim();
  if (!accountCode) return { ok: false, reason: "empty_account_code" };

  const leadSheetId = await getSheetId(conn, fileId, "Lead");
  const adjSheetId  = await getSheetId(conn, fileId, "ADJ");
  if (!leadSheetId || !adjSheetId) return { ok: false, reason: "missing_lead_or_adj" };

  const [adjRows] = await conn.query(
    `SELECT row_data FROM excel_rows WHERE sheet_id=?`,
    [adjSheetId]
  );

  let sumAdj = 0;
  for (const r of adjRows) {
    const d = safeParse(r.row_data);
    if (!d) continue;
    const code = String(d?.["Account code"] ?? "").trim();
    if (code !== accountCode) continue;

    const bsDr = n(d?.["BS Debit"]);
    const bsCr = n(d?.["BS Credit"]);
    const isDr = n(d?.["IS Debit"]);
    const isCr = n(d?.["IS Credit"]);

    sumAdj += (bsDr + isDr) - (bsCr + isCr);
  }

  // หา row ใน Lead ที่ Account code ตรงกัน
  const [leadRows] = await conn.query(
    `SELECT id, row_data
     FROM excel_rows
     WHERE sheet_id=?
       AND JSON_UNQUOTE(JSON_EXTRACT(row_data,'$."Account code"')) = ?
     LIMIT 1`,
    [leadSheetId, accountCode]
  );
  if (!leadRows.length) return { ok: false, reason: "lead_row_not_found", sumAdj };

  const leadRowId = leadRows[0].id;
  const ld = safeParse(leadRows[0].row_data) || {};
  const py = n(ld?.["PY"]);
  const pyFinal = py + sumAdj;

  await conn.query(
    `UPDATE excel_rows
     SET row_data = JSON_SET(
       row_data,
       '$.ADJ', CAST(? AS DECIMAL(18,2)),
       '$."PY(Final)"', CAST(? AS DECIMAL(18,2))
     )
     WHERE id=?`,
    [sumAdj, pyFinal, leadRowId]
  );

  return { ok: true, leadSheetId, adjSheetId, accountCode, sumAdj, pyFinal, leadRowId };
}

async function syncLeadRowFinal(conn, sheetId, rowIndex) {
  // ใช้ตอน sheet_name='Lead' แล้วแก้ PY หรือ ADJ
  const [rows] = await conn.query(
    `SELECT id, row_data FROM excel_rows WHERE sheet_id=? AND row_index=? LIMIT 1`,
    [sheetId, rowIndex]
  );
  if (!rows.length) return { ok: false, reason: "lead_row_not_found" };

  const rowId = rows[0].id;
  const d = safeParse(rows[0].row_data) || {};
  const py = n(d?.["PY"]);
  const adj = n(d?.["ADJ"]);
  const pyFinal = py + adj;

  await conn.query(
    `UPDATE excel_rows
     SET row_data = JSON_SET(row_data, '$."PY(Final)"', CAST(? AS DECIMAL(18,2)))
     WHERE id=?`,
    [pyFinal, rowId]
  );

  return { ok: true, sheetId, rowIndex, rowId, pyFinal };
}


/** ===== pagination helpers ===== */
const clampInt = (v, { min = 1, max = 500, fallback = 50 } = {}) => {
  const n = parseInt(v, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(Math.max(n, min), max);
};

const getLimit = (req, fallback = 50) =>
  clampInt(req.query.limit, { min: 1, max: 500, fallback });

const getPage = (req) =>
  clampInt(req.query.page, { min: 1, max: 1_000_000, fallback: 1 });

/** ===== CONFIG DEFAULTS =====
 * อยากให้ default เท่าไหร่ ปรับตรงนี้จุดเดียว
 */
const DEFAULT_PREVIEW_LIMIT = 20;
const DEFAULT_ROWS_LIMIT = 50;
const DEFAULT_DEBUG_LIMIT = 5;

/** ===== helpers ===== */
const escapeJsonKey = (k) =>
  String(k)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');

const safeJsonParse = (v, fallback = {}) => {
  if (v == null) return fallback;
  if (typeof v === "object") return v;
  try {
    return JSON.parse(v);
  } catch {
    return fallback;
  }
};

const recalcSheetCounts = async (conn, sheetId) => {
  const [[rc]] = await conn.query(
    `SELECT COUNT(*) AS total FROM excel_rows WHERE sheet_id=?`,
    [sheetId]
  );
  const [[cc]] = await conn.query(
    `SELECT COUNT(*) AS total FROM excel_columns WHERE sheet_id=?`,
    [sheetId]
  );

  const row_count = rc?.total ?? 0;
  const col_count = cc?.total ?? 0;

  await conn.query(
    `UPDATE excel_sheets SET row_count=?, col_count=? WHERE id=?`,
    [row_count, col_count, sheetId]
  );

  return { row_count, col_count };
};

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
 * CREATE SHEET
 * POST /api/sheets/files/:fileId/sheets
 * body: { sheet_name?: "New Sheet" }
 */
router.post("/files/:fileId/sheets", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const fileId = Number(req.params.fileId);
    if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

    const sheet_name = (req.body?.sheet_name ?? "New Sheet").toString().trim() || "New Sheet";

    await conn.beginTransaction();

    // sheet_index = append ท้ายสุด
    const [[mx]] = await conn.query(
      `SELECT COALESCE(MAX(sheet_index), -1) AS max_idx
       FROM excel_sheets
       WHERE file_id=?`,
      [fileId]
    );
    const sheet_index = (mx?.max_idx ?? -1) + 1;

    const [ins] = await conn.query(
      `INSERT INTO excel_sheets (file_id, sheet_name, sheet_index, row_count, col_count)
       VALUES (?, ?, ?, 0, 0)`,
      [fileId, sheet_name, sheet_index]
    );

    await conn.commit();
    return res.status(201).json({
      message: "sheet created",
      id: ins.insertId,
      file_id: fileId,
      sheet_name,
      sheet_index,
      row_count: 0,
      col_count: 0,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("POST /api/sheets/files/:fileId/sheets error:", err);
    return res.status(500).json({ message: "Cannot create sheet" });
  } finally {
    conn.release();
  }
});

/**
 * DELETE SHEET
 * DELETE /api/sheets/:sheetId
 * ลบ sheet + rows + columns (รวม reindex sheet_index ของ sheet ที่เหลือ)
 */
router.delete("/:sheetId", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    await conn.beginTransaction();

    // หา file_id + sheet_index เพื่อ reindex หลังลบ
    const [srows] = await conn.query(
      `SELECT id, file_id, sheet_index FROM excel_sheets WHERE id=?`,
      [sheetId]
    );
    const sheet = srows?.[0];
    if (!sheet) {
      await conn.rollback();
      return res.status(404).json({ message: "Sheet not found" });
    }

    // ลบ rows / columns ก่อน (กัน FK ถ้ามี)
    await conn.query(`DELETE FROM excel_rows WHERE sheet_id=?`, [sheetId]);
    await conn.query(`DELETE FROM excel_columns WHERE sheet_id=?`, [sheetId]);

    // ลบ sheet
    const [del] = await conn.query(`DELETE FROM excel_sheets WHERE id=?`, [sheetId]);
    if (del.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Sheet not found" });
    }

    // reindex sheet_index ของ sheet ที่เหลือ (ตัวที่มากกว่าเดิม เลื่อนลง 1)
    await conn.query(
      `UPDATE excel_sheets
       SET sheet_index = sheet_index - 1
       WHERE file_id=? AND sheet_index > ?`,
      [sheet.file_id, sheet.sheet_index]
    );

    await conn.commit();
    return res.json({
      message: "sheet deleted",
      sheetId,
      file_id: sheet.file_id,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("DELETE /api/sheets/:sheetId error:", err);
    return res.status(500).json({ message: "Cannot delete sheet" });
  } finally {
    conn.release();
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
      const obj = safeJsonParse(r.row_data, {});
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

// POST /api/sheets/:sheetId/rows
// หน้าที่: บันทึกข้อมูลดิบ (Raw Data) ลงตาราง excel_rows ทีละแถว
// router.post('/sheets/:sheetId/rows', async (req, res) => {
//   const sheetId = Number(req.params.sheetId);
//   const { row_index, row_data } = req.body;

//   // 1. Validate Input
//   if (!sheetId) {
//     return res.status(400).json({ error: 'Invalid sheetId' });
//   }
//   if (row_index === undefined || row_index === null) {
//     return res.status(400).json({ error: 'row_index is required' });
//   }
//   if (!row_data) {
//     return res.status(400).json({ error: 'row_data is required' });
//   }

//   try {
//     // 2. Insert ลงตาราง excel_rows
//     // ใช้ row_index จาก body (ที่แก้ใน n8n มาแล้ว) และแปลง row_data เป็น JSON string
//     const [result] = await db.query(
//       `INSERT INTO excel_rows (sheet_id, row_index, row_data) 
//        VALUES (?, ?, ?)`,
//       [sheetId, row_index, JSON.stringify(row_data)]
//     );

//     // 3. ส่ง Response กลับ
//     res.json({
//       success: true,
//       id: result.insertId, // ส่ง ID ของแถวที่เพิ่งสร้างกลับไป (เผื่อ n8n ต้องใช้)
//       message: `Row ${row_index} inserted`
//     });

//   } catch (err) {
//     console.error('POST /sheets/:sheetId/rows error:', err);
//     res.status(500).json({ error: 'Cannot insert row', details: err.message });
//   }
// });

router.post('/:sheetId/rows', async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    
    // ⚠️ ใช้ let เพื่อให้เราแก้ไขค่าตัวแปรได้
    let { row_index, row_data } = req.body;

    // 1. ตรวจสอบค่าพื้นฐาน (Validate Input)
    if (!sheetId) {
      return res.status(400).json({ error: 'Invalid sheetId' });
    }
    if (!row_data) {
      return res.status(400).json({ error: 'row_data is required' });
    }

    // 2. Logic หาเลขบรรทัดอัตโนมัติ (Auto-Increment)
    // ถ้าฝั่ง n8n ส่งมาเป็น null หรือไม่ส่งมาเลย -> ให้หาเลขสูงสุดเดิม + 1
    if (row_index === undefined || row_index === null) {
      const [rows] = await db.query(
        `SELECT MAX(row_index) as maxIdx FROM excel_rows WHERE sheet_id = ?`,
        [sheetId]
      );
      // ถ้าตารางว่างเริ่มที่ 1, ถ้ามีข้อมูลแล้วให้เอาตัวมากสุด + 1
      row_index = (rows[0].maxIdx || 0) + 1;
    }

    // 3. เตรียมข้อมูล row_data (แปลง Object เป็น String ถ้าจำเป็น)
    const rowDataStr = typeof row_data === 'string' 
      ? row_data 
      : JSON.stringify(row_data);

    // 4. บันทึกลงฐานข้อมูล
    const [result] = await db.query(
      `INSERT INTO excel_rows (sheet_id, row_index, row_data) 
       VALUES (?, ?, ?)`,
      [sheetId, row_index, rowDataStr]
    );

    // 5. ส่งผลลัพธ์กลับไป (บอก n8n ด้วยว่าตกลงใช้ row_index เลขอะไร)
    res.json({
      success: true,
      id: result.insertId,
      sheet_id: sheetId,
      row_index: row_index, // ✅ ส่งคืนเพื่อให้ n8n รู้ว่าอยู่บรรทัดไหน
      message: `Row ${row_index} inserted successfully`
    });

  } catch (err) {
    console.error('POST /sheets/:sheetId/rows error:', err);
    res.status(500).json({ 
      error: 'Cannot insert row', 
      details: err.message 
    });
  }
});

/** ======================================================================
 *  EDIT: SHEET
 * ====================================================================== */

/**
 * 5) PUT /api/sheets/:sheetId
 *    แก้ชื่อ sheet
 * body: { sheet_name: "New Name" }
 */
router.put("/:sheetId", async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    const sheet_name = (req.body?.sheet_name ?? "").toString().trim();

    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });
    if (!sheet_name) return res.status(400).json({ message: "sheet_name is required" });

    const [result] = await db.query(
      `UPDATE excel_sheets SET sheet_name = ? WHERE id = ?`,
      [sheet_name, sheetId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Sheet not found" });
    }

    return res.json({ message: "sheet_name updated", sheetId, sheet_name });
  } catch (err) {
    console.error("PUT /api/sheets/:sheetId error:", err);
    return res.status(500).json({ message: "Cannot update sheet" });
  }
});

/**
 * 5.1) PUT /api/sheets/:sheetId/full
 * FULL REPLACE ทั้งชีท (sheet_name + columns + rows) ใน transaction เดียว
 * body:
 * {
 *   sheet_name: "Sheet1",
 *   columns: [{ column_name, column_index?, data_type? }],
 *   rows: [{ row_index?, row_data: {...} }]
 * }
 */
router.put("/:sheetId/full", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    const sheet_name = (req.body?.sheet_name ?? "").toString().trim();
    const columns = Array.isArray(req.body?.columns) ? req.body.columns : null;
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;

    if (!sheet_name) return res.status(400).json({ message: "sheet_name is required" });
    if (!columns) return res.status(400).json({ message: "columns array is required" });
    if (!rows) return res.status(400).json({ message: "rows array is required" });

    await conn.beginTransaction();

    // ensure sheet exists + update name
    const [s] = await conn.query(
      `UPDATE excel_sheets SET sheet_name=? WHERE id=?`,
      [sheet_name, sheetId]
    );
    if (s.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Sheet not found" });
    }

    // replace columns
    await conn.query(`DELETE FROM excel_columns WHERE sheet_id=?`, [sheetId]);

    const normCols = columns.map((c, i) => ({
      column_name: (c?.column_name ?? "").toString().trim(),
      column_index: Number.isFinite(c?.column_index) ? Number(c.column_index) : i,
      data_type: c?.data_type ? String(c.data_type) : null,
    }));

    if (normCols.some((c) => !c.column_name)) {
      await conn.rollback();
      return res.status(400).json({ message: "Each column needs column_name" });
    }

    if (normCols.length) {
      const values = normCols.map((c) => [sheetId, c.column_index, c.column_name, c.data_type]);
      await conn.query(
        `INSERT INTO excel_columns (sheet_id, column_index, column_name, data_type) VALUES ?`,
        [values]
      );
    }

    // replace rows
    await conn.query(`DELETE FROM excel_rows WHERE sheet_id=?`, [sheetId]);

    const normRows = rows.map((r, i) => ({
      row_index: Number.isFinite(r?.row_index) ? Number(r.row_index) : i,
      row_data: (r?.row_data && typeof r.row_data === "object") ? r.row_data : {},
    }));

    if (normRows.length) {
      const values = normRows.map((r) => [sheetId, r.row_index, JSON.stringify(r.row_data)]);
      await conn.query(
        `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES ?`,
        [values]
      );
    }

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "Sheet fully replaced (columns + rows)",
      sheetId,
      sheet_name,
      columns: normCols.length,
      rows: normRows.length,
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("PUT /api/sheets/:sheetId/full error:", err);
    return res.status(500).json({ message: "Cannot replace full sheet" });
  } finally {
    conn.release();
  }
});

/** ======================================================================
 *  EDIT: COLUMNS
 * ====================================================================== */

/**
 * POST /api/sheets/:sheetId/columns
 * เพิ่มคอลัมน์ 1 อัน (append หรือระบุ index)
 * body: { column_name, column_index?, data_type? }
 */
router.post("/:sheetId/columns", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    const column_name = (req.body?.column_name ?? "").toString().trim();
    let column_index = req.body?.column_index;
    const data_type = req.body?.data_type ? String(req.body.data_type) : null;

    if (!column_name) return res.status(400).json({ message: "column_name is required" });

    await conn.beginTransaction();

    // ถ้าไม่ส่ง column_index -> append ท้ายสุด
    if (!Number.isFinite(Number(column_index))) {
      const [[mx]] = await conn.query(
        `SELECT COALESCE(MAX(column_index), -1) AS max_idx FROM excel_columns WHERE sheet_id=?`,
        [sheetId]
      );
      column_index = (mx?.max_idx ?? -1) + 1;
    } else {
      column_index = Number(column_index);
      // ถ้าแทรกกลาง ให้ shift index ของตัวที่ >= column_index
      await conn.query(
        `UPDATE excel_columns SET column_index = column_index + 1
         WHERE sheet_id=? AND column_index >= ?`,
        [sheetId, column_index]
      );
    }

    const [ins] = await conn.query(
      `INSERT INTO excel_columns (sheet_id, column_index, column_name, data_type)
       VALUES (?, ?, ?, ?)`,
      [sheetId, column_index, column_name, data_type]
    );

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "column added",
      sheetId,
      id: ins.insertId,
      column_index,
      column_name,
      data_type,
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("POST /api/sheets/:sheetId/columns error:", err);
    return res.status(500).json({ message: "Cannot add column" });
  } finally {
    conn.release();
  }
});

router.post("/:sheetId/columns/bulk", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    if (!Number.isFinite(sheetId) || sheetId <= 0) {
      return res.status(400).json({ message: "Invalid sheetId" });
    }

    const columns = req.body?.columns;
    if (!Array.isArray(columns) || columns.length === 0) {
      return res.status(400).json({ message: "columns must be a non-empty array" });
    }

    // validate input
    const normalized = columns.map((c, i) => {
      const column_name = (c?.column_name ?? "").toString().trim();
      const data_type = c?.data_type != null ? String(c.data_type) : null;

      // allow undefined / null / non-number -> treated as append
      const rawIdx = c?.column_index;
      const hasIndex = Number.isFinite(Number(rawIdx));
      const column_index = hasIndex ? Number(rawIdx) : null;

      if (!column_name) {
        throw Object.assign(new Error(`columns[${i}].column_name is required`), { status: 400 });
      }
      if (hasIndex && column_index < 0) {
        throw Object.assign(new Error(`columns[${i}].column_index must be >= 0`), { status: 400 });
      }

      return { column_name, column_index, data_type };
    });

    await conn.beginTransaction();

    // get current max index
    const [[mx]] = await conn.query(
      `SELECT COALESCE(MAX(column_index), -1) AS max_idx
       FROM excel_columns
       WHERE sheet_id=?`,
      [sheetId]
    );
    let currentMax = Number(mx?.max_idx ?? -1);

    const inserted = [];

    for (const col of normalized) {
      let idx;

      if (Number.isFinite(col.column_index)) {
        // clamp: if user gives too-large index, treat as append to avoid gaps
        idx = Math.min(col.column_index, currentMax + 1);

        // shift existing columns to make room
        await conn.query(
          `UPDATE excel_columns
           SET column_index = column_index + 1
           WHERE sheet_id=? AND column_index >= ?`,
          [sheetId, idx]
        );

        // after shifting + inserting, max grows by 1
        currentMax += 1;
      } else {
        // append at end
        idx = currentMax + 1;
        currentMax = idx;
      }

      const [ins] = await conn.query(
        `INSERT INTO excel_columns (sheet_id, column_index, column_name, data_type)
         VALUES (?, ?, ?, ?)`,
        [sheetId, idx, col.column_name, col.data_type]
      );

      inserted.push({
        id: ins.insertId,
        column_index: idx,
        column_name: col.column_name,
        data_type: col.data_type,
      });
    }

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "columns added",
      sheetId,
      inserted,
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    const status = err?.status || 500;
    console.error("POST /api/sheets/:sheetId/columns/bulk error:", err);
    return res.status(status).json({
      message: status === 400 ? err.message : "Cannot add columns",
    });
  } finally {
    conn.release();
  }
});


/**
 * PATCH /api/sheets/:sheetId/columns/:colId
 * แก้ column meta บาง field (ชื่อ / index / type)
 * body: { column_name?, column_index?, data_type? }
 *
 * - ถ้าเปลี่ยนชื่อ column_name และส่ง rename_in_rows=true
 *   จะ migrate key ใน row_data + __formulas ให้ด้วย
 */
router.patch("/:sheetId/columns/:colId", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    const colId = Number(req.params.colId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });
    if (!colId) return res.status(400).json({ message: "Invalid colId" });

    const rename_in_rows = !!req.body?.rename_in_rows;

    await conn.beginTransaction();

    const [oldRows] = await conn.query(
      `SELECT id, column_name, column_index, data_type
       FROM excel_columns
       WHERE id=? AND sheet_id=?`,
      [colId, sheetId]
    );
    const old = oldRows?.[0];
    if (!old) {
      await conn.rollback();
      return res.status(404).json({ message: "Column not found" });
    }

    const newName = req.body?.column_name != null ? String(req.body.column_name).trim() : old.column_name;
    const newType = req.body?.data_type != null ? String(req.body.data_type) : old.data_type;

    let newIndex = old.column_index;
    if (req.body?.column_index != null && Number.isFinite(Number(req.body.column_index))) {
      newIndex = Number(req.body.column_index);
    }

    // ถ้า index เปลี่ยน: จัด index ใหม่แบบง่าย (shift)
    if (newIndex !== old.column_index) {
      // เอาตัวเองออกก่อนชั่วคราว
      await conn.query(`UPDATE excel_columns SET column_index = -999999 WHERE id=?`, [colId]);

      if (newIndex > old.column_index) {
        await conn.query(
          `UPDATE excel_columns
           SET column_index = column_index - 1
           WHERE sheet_id=? AND column_index > ? AND column_index <= ?`,
          [sheetId, old.column_index, newIndex]
        );
      } else {
        await conn.query(
          `UPDATE excel_columns
           SET column_index = column_index + 1
           WHERE sheet_id=? AND column_index >= ? AND column_index < ?`,
          [sheetId, newIndex, old.column_index]
        );
      }
    }

    await conn.query(
      `UPDATE excel_columns
       SET column_name=?, column_index=?, data_type=?
       WHERE id=? AND sheet_id=?`,
      [newName, newIndex, newType, colId, sheetId]
    );

    // migrate key ใน row_data ถ้า rename_in_rows=true และชื่อเปลี่ยน
    if (rename_in_rows && newName && newName !== old.column_name) {
      const from = escapeJsonKey(old.column_name);
      const to = escapeJsonKey(newName);

      await conn.query(
        `
        UPDATE excel_rows
        SET row_data =
          JSON_SET(
            JSON_REMOVE(row_data, '$."${from}"'),
            '$."${to}"',
            JSON_EXTRACT(row_data, '$."${from}"')
          )
        WHERE sheet_id=?
        `,
        [sheetId]
      );

      // migrate สูตรด้วย
      await conn.query(
        `
        UPDATE excel_rows
        SET row_data =
          JSON_SET(
            JSON_REMOVE(row_data, '$."__formulas"."${from}"'),
            '$."__formulas"."${to}"',
            JSON_EXTRACT(row_data, '$."__formulas"."${from}"')
          )
        WHERE sheet_id=?
        `,
        [sheetId]
      );
    }

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "column updated",
      sheetId,
      colId,
      before: old,
      after: { column_name: newName, column_index: newIndex, data_type: newType },
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("PATCH /api/sheets/:sheetId/columns/:colId error:", err);
    return res.status(500).json({ message: "Cannot update column" });
  } finally {
    conn.release();
  }
});

/**
 * PUT /api/sheets/:sheetId/columns
 * replace columns ทั้งชุด (เรียงใหม่/เปลี่ยนชื่อ/เปลี่ยน index)
 *
 * body:
 * {
 *   columns: [
 *     { column_name, column_index?, data_type?, old_name? }  // old_name = ชื่อเก่า (ถ้าต้อง migrate)
 *   ]
 * }
 */
router.put("/:sheetId/columns", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    const columns = Array.isArray(req.body?.columns) ? req.body.columns : null;
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });
    if (!columns) return res.status(400).json({ message: "columns array is required" });

    await conn.beginTransaction();

    // ดึงชื่อเดิม เพื่อเช็คว่ามีจริง
    const [oldCols] = await conn.query(
      `SELECT column_name FROM excel_columns WHERE sheet_id=?`,
      [sheetId]
    );
    const oldNames = new Set(oldCols.map((c) => c.column_name));

    const norm = columns.map((c, i) => ({
      old_name: c?.old_name ? String(c.old_name) : null,
      column_name: String(c?.column_name ?? "").trim(),
      column_index: Number.isFinite(c?.column_index) ? Number(c.column_index) : i,
      data_type: c?.data_type ? String(c.data_type) : null,
    }));

    if (norm.some((c) => !c.column_name)) {
      await conn.rollback();
      return res.status(400).json({ message: "Each column needs column_name" });
    }

    // replace columns table
    await conn.query(`DELETE FROM excel_columns WHERE sheet_id=?`, [sheetId]);
    if (norm.length) {
      const values = norm.map((c) => [sheetId, c.column_index, c.column_name, c.data_type]);
      await conn.query(
        `INSERT INTO excel_columns (sheet_id, column_index, column_name, data_type) VALUES ?`,
        [values]
      );
    }

    // rename keys in row_data (ถ้ามี old_name -> new)
    const renames = norm
      .filter(
        (c) =>
          c.old_name &&
          c.old_name !== c.column_name &&
          oldNames.has(c.old_name)
      )
      .map((c) => ({ from: c.old_name, to: c.column_name }));

    for (const { from, to } of renames) {
      const f = escapeJsonKey(from);
      const t = escapeJsonKey(to);

      await conn.query(
        `
        UPDATE excel_rows
        SET row_data =
          JSON_SET(
            JSON_REMOVE(row_data, '$."${f}"'),
            '$."${t}"',
            JSON_EXTRACT(row_data, '$."${f}"')
          )
        WHERE sheet_id=?
        `,
        [sheetId]
      );

      await conn.query(
        `
        UPDATE excel_rows
        SET row_data =
          JSON_SET(
            JSON_REMOVE(row_data, '$."__formulas"."${f}"'),
            '$."__formulas"."${t}"',
            JSON_EXTRACT(row_data, '$."__formulas"."${f}"')
          )
        WHERE sheet_id=?
        `,
        [sheetId]
      );
    }

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "columns replaced",
      sheetId,
      renamed: renames,
      columns: norm.length,
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("PUT /api/sheets/:sheetId/columns error:", err);
    return res.status(500).json({ message: "Cannot replace columns" });
  } finally {
    conn.release();
  }
});

/**
 * DELETE /api/sheets/:sheetId/columns/:colId
 * ลบคอลัมน์ + ลบ key ใน row_data ทุกแถว (รวม __formulas)
 */
router.delete("/:sheetId/columns/:colId", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    const colId = Number(req.params.colId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });
    if (!colId) return res.status(400).json({ message: "Invalid colId" });

    await conn.beginTransaction();

    const [crows] = await conn.query(
      `SELECT column_name, column_index FROM excel_columns WHERE id=? AND sheet_id=?`,
      [colId, sheetId]
    );
    const col = crows?.[0];
    if (!col) {
      await conn.rollback();
      return res.status(404).json({ message: "Column not found" });
    }

    const colName = col.column_name;
    const idx = col.column_index;
    const k = escapeJsonKey(colName);

    // remove key from all row_data
    await conn.query(
      `
      UPDATE excel_rows
      SET row_data = JSON_REMOVE(row_data, '$."${k}"')
      WHERE sheet_id=?
      `,
      [sheetId]
    );

    // remove formula key too
    await conn.query(
      `
      UPDATE excel_rows
      SET row_data = JSON_REMOVE(row_data, '$."__formulas"."${k}"')
      WHERE sheet_id=?
      `,
      [sheetId]
    );

    // delete column meta
    await conn.query(`DELETE FROM excel_columns WHERE id=? AND sheet_id=?`, [colId, sheetId]);

    // shift remaining indexes
    await conn.query(
      `UPDATE excel_columns
       SET column_index = column_index - 1
       WHERE sheet_id=? AND column_index > ?`,
      [sheetId, idx]
    );

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "column deleted",
      sheetId,
      colId,
      deleted_column_name: colName,
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("DELETE /api/sheets/:sheetId/columns/:colId error:", err);
    return res.status(500).json({ message: "Cannot delete column" });
  } finally {
    conn.release();
  }
});

/** ======================================================================
 *  EDIT: ROWS
 * ====================================================================== */

/**
 * POST /api/sheets/:sheetId/rows
 * เพิ่มแถว (append หรือ insert)
 *
 * body:
 * {
 *   row_index?: number,   // ถ้าใส่ -> insert ที่ index นี้ (shift ลง)
 *   row_data?: object
 * }
 */
router.post("/:sheetId/rowsv2", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });

    const row_data = (req.body?.row_data && typeof req.body.row_data === "object") ? req.body.row_data : {};
    let row_index = req.body?.row_index;

    await conn.beginTransaction();

    // ถ้าไม่ส่ง row_index -> append ท้ายสุด
    if (!Number.isFinite(Number(row_index))) {
      const [[mx]] = await conn.query(
        `SELECT COALESCE(MAX(row_index), -1) AS max_idx FROM excel_rows WHERE sheet_id=?`,
        [sheetId]
      );
      row_index = (mx?.max_idx ?? -1) + 1;
    } else {
      row_index = Number(row_index);
      // shift rows ลง 1 ตั้งแต่ row_index เป็นต้นไป
      await conn.query(
        `UPDATE excel_rows
         SET row_index = row_index + 1
         WHERE sheet_id=? AND row_index >= ?
         ORDER BY row_index DESC`,
        [sheetId, row_index]
      );
    }

    const [ins] = await conn.query(
      `INSERT INTO excel_rows (sheet_id, row_index, row_data)
       VALUES (?, ?, ?)`,
      [sheetId, row_index, JSON.stringify(row_data)]
    );

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "row added",
      sheetId,
      id: ins.insertId,
      row_index,
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("POST /api/sheets/:sheetId/rows error:", err);
    return res.status(500).json({ message: "Cannot add row" });
  } finally {
    conn.release();
  }
});

/**
 * PUT /api/sheets/:sheetId/rows
 * replace rows ทั้งหมด
 * body: { rows: [{ row_index?, row_data: {...} }, ...] }
 */
router.put("/:sheetId/rows", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;

    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });
    if (!rows) return res.status(400).json({ message: "rows array is required" });

    await conn.beginTransaction();

    await conn.query(`DELETE FROM excel_rows WHERE sheet_id=?`, [sheetId]);

    const normRows = rows.map((r, i) => ({
      row_index: Number.isFinite(r?.row_index) ? Number(r.row_index) : i,
      row_data: (r?.row_data && typeof r.row_data === "object") ? r.row_data : {},
    }));

    if (normRows.length) {
      const values = normRows.map((r) => [sheetId, r.row_index, JSON.stringify(r.row_data)]);
      await conn.query(
        `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES ?`,
        [values]
      );
    }

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "rows replaced",
      sheetId,
      rows: normRows.length,
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("PUT /api/sheets/:sheetId/rows error:", err);
    return res.status(500).json({ message: "Cannot replace rows" });
  } finally {
    conn.release();
  }
});

/**
 * 6) PUT /api/sheets/:sheetId/rows/:rowIndex
 *    replace row_data ทั้งแถว
 * body: { row_data: {...} }
 */
router.put("/:sheetId/rows/:rowIndex", async (req, res) => {
  try {
    const sheetId = Number(req.params.sheetId);
    const rowIndex = Number(req.params.rowIndex);

    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });
    if (!Number.isFinite(rowIndex)) return res.status(400).json({ message: "Invalid rowIndex" });

    const rowObj = req.body?.row_data;
    if (!rowObj || typeof rowObj !== "object") {
      return res.status(400).json({ message: "row_data (object) is required" });
    }

    const [result] = await db.query(
      `UPDATE excel_rows
       SET row_data = ?
       WHERE sheet_id = ? AND row_index = ?`,
      [JSON.stringify(rowObj), sheetId, rowIndex]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Row not found" });
    }

    return res.json({
      message: "row_data replaced",
      sheetId,
      row_index: rowIndex,
      affected_rows: result.affectedRows ?? 0,
      changed_rows: result.changedRows ?? 0,
    });
  } catch (err) {
    console.error("PUT /api/sheets/:sheetId/rows/:rowIndex error:", err);
    return res.status(500).json({ message: "Cannot update row" });
  }
});

/**
 * 7) PATCH /api/sheets/:sheetId/rows/:rowIndex/cells
 *    patch หลาย cell ในแถวเดียว + (optional) เก็บสูตรไว้ใน __formulas
 *
 * body:
 * {
 *   updates: { "Group": "A01", "Group Name": "Some Name", "Amount": 123 },
 *   formulas: { "Amount": "SUM(A1:A10)" }   // optional
 * }
 */
router.patch("/:sheetId/rows/:rowIndex/cells", async (req, res) => {
  const sheetId = Number(req.params.sheetId);
  const rowIndex = Number(req.params.rowIndex);

  if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });
  if (!Number.isFinite(rowIndex)) return res.status(400).json({ message: "Invalid rowIndex" });

  const updates = req.body?.updates;
  const formulas = req.body?.formulas;

  if (!updates || typeof updates !== "object") {
    return res.status(400).json({ message: "updates (object) is required" });
  }
  if (formulas && typeof formulas !== "object") {
    return res.status(400).json({ message: "formulas must be an object" });
  }

  const keys = Object.keys(updates).filter((k) => k && k !== "__formulas");
  if (!keys.length) return res.status(400).json({ message: "updates is empty" });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 0) meta: sheet_name + file_id
    const [metaRows] = await conn.query(
      `SELECT s.sheet_name, s.file_id
       FROM excel_sheets s
       WHERE s.id=? LIMIT 1`,
      [sheetId]
    );
    if (!metaRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Sheet not found" });
    }
    const sheetName = metaRows[0].sheet_name;
    const fileId = metaRows[0].file_id;

    // 1) ก่อน patch: อ่าน row เดิม (ใช้กรณี ADJ เปลี่ยน Account code)
    let beforeRow = null;
    if (sheetName === "ADJ") {
      const [b] = await conn.query(
        `SELECT row_data FROM excel_rows WHERE sheet_id=? AND row_index=? LIMIT 1`,
        [sheetId, rowIndex]
      );
      beforeRow = b.length ? (safeParse(b[0].row_data) || {}) : null;
    }

    // 2) ทำ patch JSON_SET แบบเดิมของคุณ
    const setParts = [];
    const params = [];

    for (const k of keys) {
      setParts.push(`'$."${escapeJsonKey(k)}"', CAST(? AS JSON)`);
      params.push(JSON.stringify(updates[k]));
    }

    if (formulas) {
      for (const k of Object.keys(formulas)) {
        const f = formulas[k];
        if (!k || typeof f !== "string" || !f.trim()) continue;
        setParts.push(`'$."__formulas"."${escapeJsonKey(k)}"', CAST(? AS JSON)`);
        params.push(JSON.stringify(f));
      }
    }

    const sql = `
      UPDATE excel_rows
      SET row_data = JSON_SET(row_data, ${setParts.join(", ")})
      WHERE sheet_id = ? AND row_index = ?
    `;
    const [result] = await conn.query(sql, [...params, sheetId, rowIndex]);

    if (result.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Row not found" });
    }

    // 3) เงื่อนไขพิเศษหลัง patch
    let linkage = null;

    if (sheetName === "ADJ") {
      // อ่าน row หลัง patch เพื่อเอา Account code ล่าสุด
      const [a] = await conn.query(
        `SELECT row_data FROM excel_rows WHERE sheet_id=? AND row_index=? LIMIT 1`,
        [sheetId, rowIndex]
      );
      const afterRow = a.length ? (safeParse(a[0].row_data) || {}) : {};

      const oldCode = String(beforeRow?.["Account code"] ?? "").trim();
      const newCode = String(afterRow?.["Account code"] ?? "").trim();

      // ✅ sync ทั้ง old และ new ถ้าเปลี่ยน code
      const tasks = [];
      if (oldCode) tasks.push(syncLeadForAccount(conn, fileId, oldCode));
      if (newCode && newCode !== oldCode) tasks.push(syncLeadForAccount(conn, fileId, newCode));



      linkage = await Promise.all(tasks);

    } else if (sheetName === "Lead") {
      // ถ้าแก้ PY หรือ ADJ ให้คำนวณ PY(Final) ใหม่
      const touched = new Set(keys);
      if (touched.has("PY") || touched.has("ADJ")) {
        linkage = await syncLeadRowFinal(conn, sheetId, rowIndex);
      }
    }

    let sumLead = null;

// ✅ แค่ตอน patch ใน ADJ หรือ Lead เท่านั้น
const SN = String(sheetName || "").trim().toUpperCase();
if (SN === "ADJ" || SN === "LEAD") {
  sumLead = await recomputeSumLeadFromLead(conn, fileId);
}

    await conn.commit();

    return res.json({
      message: "cells patched",
      sheetId,
      sheet_name: sheetName,
      row_index: rowIndex,
      updated_keys: keys,
      formula_keys: formulas ? Object.keys(formulas) : [],
      affected_rows: result.affectedRows ?? 0,
      changed_rows: result.changedRows ?? 0,
      linkage, // ✅ บอกผลการ sync
      sumLead
    });

  } catch (err) {
    await conn.rollback();
    console.error("PATCH /api/sheets/:sheetId/rows/:rowIndex/cells error:", err);
    return res.status(500).json({ message: "Cannot patch cells", error: err.message });
  } finally {
    conn.release();
  }
});


/**
 * DELETE /api/sheets/:sheetId/rows/:rowIndex
 * ลบแถว + reindex แถวถัดๆ ลงมา
 */
router.delete("/:sheetId/rows/:rowIndex", async (req, res) => {
  const conn = await db.getConnection();
  try {
    const sheetId = Number(req.params.sheetId);
    const rowIndex = Number(req.params.rowIndex);

    if (!sheetId) return res.status(400).json({ message: "Invalid sheetId" });
    if (!Number.isFinite(rowIndex)) return res.status(400).json({ message: "Invalid rowIndex" });

    await conn.beginTransaction();

    const [del] = await conn.query(
      `DELETE FROM excel_rows WHERE sheet_id=? AND row_index=?`,
      [sheetId, rowIndex]
    );
    if (del.affectedRows === 0) {
      await conn.rollback();
      return res.status(404).json({ message: "Row not found" });
    }

    // shift up rows after deleted index
    await conn.query(
      `UPDATE excel_rows
       SET row_index = row_index - 1
       WHERE sheet_id=? AND row_index > ?
       ORDER BY row_index ASC`,
      [sheetId, rowIndex]
    );

    const counts = await recalcSheetCounts(conn, sheetId);

    await conn.commit();
    return res.json({
      message: "row deleted",
      sheetId,
      deleted_row_index: rowIndex,
      ...counts,
    });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error("DELETE /api/sheets/:sheetId/rows/:rowIndex error:", err);
    return res.status(500).json({ message: "Cannot delete row" });
  } finally {
    conn.release();
  }
});

/** ======================================================================
 *  EXPORT
 * ====================================================================== */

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
      const obj = safeJsonParse(r.row_data, {});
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

// POST /api/sheets/:adjSheetId/adj/add
router.post("/:adjSheetId/adj/add", async (req, res) => {
  const adjSheetId = Number(req.params.adjSheetId);
  const {
    account_code,
    account_name,
    wp_ref,
    bs_debit = 0,
    bs_credit = 0,
    is_debit = 0,
    is_credit = 0,
    note,
    entry_group,
    lead_sheet_id
  } = req.body;

  if (!adjSheetId || !lead_sheet_id)
    return res.status(400).json({ message: "adjSheetId & lead_sheet_id required" });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1️⃣ Insert ADJ row
    const [[mx]] = await conn.query(
      `SELECT COALESCE(MAX(row_index), -1) AS max_idx
       FROM excel_rows
       WHERE sheet_id=?`,
      [adjSheetId]
    );
    const row_index = (mx?.max_idx ?? -1) + 1;

    const rowData = {
      "Account code": account_code,
      "Account name": account_name,
      "W/P ref.": wp_ref || "",
      "BS Debit": Number(bs_debit),
      "BS Credit": Number(bs_credit),
      "IS Debit": Number(is_debit),
      "IS Credit": Number(is_credit),
      "Note/Description": note || "",
      "Entry Group": entry_group || ""
    };

    await conn.query(
      `INSERT INTO excel_rows (sheet_id, row_index, row_data)
       VALUES (?, ?, ?)`,
      [adjSheetId, row_index, JSON.stringify(rowData)]
    );

    // 2️⃣ Calculate total ADJ for that account
    const [rows] = await conn.query(
      `
      SELECT
        SUM(
          (IFNULL(JSON_EXTRACT(row_data,'$."BS Debit"'),0) -
           IFNULL(JSON_EXTRACT(row_data,'$."BS Credit"'),0))
          +
          (IFNULL(JSON_EXTRACT(row_data,'$."IS Debit"'),0) -
           IFNULL(JSON_EXTRACT(row_data,'$."IS Credit"'),0))
        ) AS total_adj
      FROM excel_rows
      WHERE sheet_id=? 
      AND JSON_UNQUOTE(JSON_EXTRACT(row_data,'$."Account code"'))=?
      `,
      [adjSheetId, account_code]
    );

    const totalAdj = Number(rows[0]?.total_adj || 0);

    // 3️⃣ Update Lead sheet
    await conn.query(
      `
      UPDATE excel_rows
      SET row_data = JSON_SET(
          row_data,
          '$."ADJ"', ?,
          '$."PY(Final)"',
          (IFNULL(JSON_EXTRACT(row_data,'$."PY"'),0) + ?)
      )
      WHERE sheet_id=?
      AND JSON_UNQUOTE(JSON_EXTRACT(row_data,'$."Account code"'))=?
      `,
      [totalAdj, totalAdj, lead_sheet_id, account_code]
    );

    // ✅ FIX: cascade → recompute Sum Lead
    const [adjSheetMeta] = await conn.query(
      `SELECT file_id FROM excel_sheets WHERE id=? LIMIT 1`, [adjSheetId]
    );
    const adjFileId = adjSheetMeta?.[0]?.file_id;
    let sumLeadResult = null;
    if (adjFileId) {
      sumLeadResult = await recomputeSumLeadFromLead(conn, adjFileId);
    }

    await conn.commit();
    return res.json({
      message: "ADJ added & Lead + Sum Lead recalculated",
      account_code,
      total_adj: totalAdj,
      sumLead: sumLeadResult
    });

  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ message: err.message });
  } finally {
    conn.release();
  }
});



/* =========================================================
 * POST /files/:fileId/recompute-sum-lead
 * Manual trigger recompute Sum Lead จาก Lead sheet
 * ========================================================= */
router.post('/files/:fileId/recompute-sum-lead', async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ error: 'Invalid fileId' });

  // ✅ FIX: ใช้ db.getConnection() แทน pool.getConnection() เพราะ db = pool.promise()
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await recomputeSumLeadFromLead(conn, fileId);
    await conn.commit();
    if (result.skipped) {
      return res.status(422).json({ error: result.reason, ...result });
    }
    res.json({ message: 'Sum Lead recomputed', ...result });
  } catch (err) {
    await conn.rollback();
    console.error('POST /recompute-sum-lead error:', err);
    res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }
});

// ✅ export recomputeSumLeadFromLead สำหรับใช้ใน route อื่น
module.exports = router;
module.exports.recomputeSumLeadFromLead = recomputeSumLeadFromLead;
