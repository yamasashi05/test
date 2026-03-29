const express = require("express");
const router = express.Router();

const pool = require("../../db");     // mysql2 pool
const db = pool.promise();         // ✅ ใช้ promise API ทั้งไฟล์

// ✅ FIX: import recomputeSumLeadFromLead จาก sheetsExcel เพื่อ cascade ADJ → Lead → Sum Lead
let _recomputeSumLeadFromLead = null;
function getRecomputeSumLead() {
  if (!_recomputeSumLeadFromLead) {
    try {
      _recomputeSumLeadFromLead = require("./sheetsExcel").recomputeSumLeadFromLead;
    } catch (e) {
      console.warn("Cannot load recomputeSumLeadFromLead:", e.message);
    }
  }
  return _recomputeSumLeadFromLead;
}

// =======================
// Helpers
// =======================
function n(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const s = String(v).replace(/,/g, "").trim();
  if (!s || s === "-" || s === "–") return 0;
  const num = Number(s);
  return Number.isFinite(num) ? num : 0;
}

function safeParse(v) {
  if (!v) return null;
  if (typeof v === "object") return v;
  try { return JSON.parse(v); } catch { return null; }
}

function getAny(obj, keys) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return "";
}

function extractInputAccount(d) {
  if (!d || typeof d !== "object") return null;

  const code = String(getAny(d, [
    "Account code",
    "Account Code",
    "account_code",
    "accountCode",
    "เลขที่บัญชี",
    "เลขผังบัญชี",
  ])).trim();
  if (!code) return null;

  const name = String(getAny(d, [
    "Account name",
    "Account Name",
    "account_name",
    "accountName",
    "ชื่อบัญชี",
  ])).trim();

  const balance = n(getAny(d, [
    "Current balance",
    "Current Balance",
    "current_balance",
    "ยอดคงเหลือ",
    "คงเหลือ",
    "PY",
  ]));

  return { code, name, balance };
}

async function findInputLikeSheet(conn, fileId) {
  const [[inputSheet]] = await conn.query(
    `SELECT id, sheet_name
     FROM excel_sheets
     WHERE file_id=?
       AND TRIM(LOWER(sheet_name))='input'
     LIMIT 1`,
    [fileId]
  );
  if (inputSheet) return inputSheet;

  const [sheets] = await conn.query(
    `SELECT id, sheet_name, sheet_index
     FROM excel_sheets
     WHERE file_id=?
     ORDER BY sheet_index ASC, id ASC`,
    [fileId]
  );

  let best = null;
  for (const sheet of sheets) {
    const [rows] = await conn.query(
      `SELECT row_data
       FROM excel_rows
       WHERE sheet_id=?
       ORDER BY row_index ASC
       LIMIT 50`,
      [sheet.id]
    );

    let accountRows = 0;
    let rowsWithName = 0;
    let rowsWithBalance = 0;
    for (const row of rows) {
      const account = extractInputAccount(safeParse(row.row_data));
      if (!account) continue;
      accountRows += 1;
      if (account.name) rowsWithName += 1;
      if (account.balance !== 0) rowsWithBalance += 1;
    }

    const score = (accountRows * 5) + (rowsWithName * 2) + rowsWithBalance;
    if (!best || score > best.score) {
      best = {
        id: sheet.id,
        sheet_name: sheet.sheet_name,
        score,
        accountRows,
      };
    }
  }

  if (!best || best.accountRows < 2) return null;
  return { id: best.id, sheet_name: best.sheet_name };
}

async function getSheetId(conn, fileId, sheetName) {
  const [rows] = await conn.query(
    `SELECT id FROM excel_sheets WHERE file_id=? AND sheet_name=? LIMIT 1`,
    [fileId, sheetName]
  );
  return rows?.[0]?.id || null;
}

async function ensureSheet(conn, fileId, sheetName, sheetIndex) {
  let sheetId = await getSheetId(conn, fileId, sheetName);
  if (sheetId) return sheetId;

  let idx = sheetIndex;
  if (idx === null || idx === undefined) {
    const [[mx]] = await conn.query(
      `SELECT COALESCE(MAX(sheet_index), -1) AS max_idx FROM excel_sheets WHERE file_id=?`,
      [fileId]
    );
    idx = (mx?.max_idx ?? -1) + 1;
  }

  const [ins] = await conn.query(
    `INSERT INTO excel_sheets (file_id, sheet_name, sheet_index, row_count, col_count)
     VALUES (?, ?, ?, 0, 0)`,
    [fileId, sheetName, idx]
  );
  return ins.insertId;
}

async function recomputeLeadFromAdj(conn, fileId) {
  const leadSheetId = await getSheetId(conn, fileId, "Lead");
  const adjSheetId = await getSheetId(conn, fileId, "ADJ");
  if (!leadSheetId || !adjSheetId) return { updated: 0, leadSheetId, adjSheetId };

  const [adjRows] = await conn.query(
    `SELECT id, row_data FROM excel_rows WHERE sheet_id=?`,
    [adjSheetId]
  );

  const adjMap = new Map();
  for (const r of adjRows) {
    const d = typeof r.row_data === "string" ? safeParse(r.row_data) : r.row_data;
    if (!d) continue;

    const code = (d?.["Account code"] ?? "").toString().trim();
    if (!code) continue;

    const bsDr = n(d?.["BS Debit"]);
    const bsCr = n(d?.["BS Credit"]);
    const isDr = n(d?.["IS Debit"]);
    const isCr = n(d?.["IS Credit"]);

    const net = (bsDr + isDr) - (bsCr + isCr);
    adjMap.set(code, (adjMap.get(code) || 0) + net);
  }

  const [leadRows] = await conn.query(
    `SELECT id, row_data FROM excel_rows WHERE sheet_id=?`,
    [leadSheetId]
  );

  let updated = 0;
  for (const r of leadRows) {
    const d = typeof r.row_data === "string" ? safeParse(r.row_data) : r.row_data;
    if (!d) continue;

    const code = (d?.["Account code"] ?? "").toString().trim();
    if (!code) continue;

    const py = n(d?.["PY"]);
    const adj = n(adjMap.get(code) || 0);
    const pyFinal = py + adj;

    await conn.query(
      `UPDATE excel_rows
       SET row_data = JSON_SET(
         row_data,
         '$.ADJ', CAST(? AS DECIMAL(18,2)),
         '$."PY(Final)"', CAST(? AS DECIMAL(18,2))
       )
       WHERE id=?`,
      [adj, pyFinal, r.id]
    );
    updated++;
  }

  // update row_count (optional)
  await conn.query(`UPDATE excel_sheets SET row_count=? WHERE id=?`, [leadRows.length, leadSheetId]);
  await conn.query(`UPDATE excel_sheets SET row_count=? WHERE id=?`, [adjRows.length, adjSheetId]);

  return { updated, leadSheetId, adjSheetId };
}

// ========================================================================
// 1) GET accounts for dropdown from Input sheet
// GET /api/adj/files/:fileId/input/accounts   (prefix แล้วแต่คุณ mount)
// ========================================================================
router.get("/files/:fileId/input/accounts", async (req, res, next) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

  try {
    const [[f]] = await db.query(`SELECT id FROM excel_files WHERE id=? LIMIT 1`, [fileId]);
    if (!f) return res.status(404).json({ message: "File not found" });

    const sheet = await findInputLikeSheet(db, fileId);
    if (!sheet) return next();

    const [rows] = await db.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id=? ORDER BY row_index ASC`,
      [sheet.id]
    );

    const map = new Map();
    for (const r of rows) {
      const account = extractInputAccount(safeParse(r.row_data));
      if (!account) continue;
      if (!map.has(account.code) || (account.name && !map.get(account.code))) {
        map.set(account.code, account.name);
      }
    }

    const accounts = Array.from(map.entries())
      .map(([account_code, account_name]) => ({ account_code, account_name }))
      .sort((a, b) => a.account_code.localeCompare(b.account_code));

    return res.json({
      fileId,
      inputSheetId: sheet.id,
      inputSheetName: sheet.sheet_name,
      total_rows_in_input: rows.length,
      total_accounts: accounts.length,
      accounts,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Cannot load input accounts", error: err.message });
  }
});

router.get("/files/:fileId/input/accounts", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

  const getAny = (obj, keys) => {
    for (const k of keys) {
      if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k];
    }
    return "";
  };

  try {
    const [[f]] = await db.query(`SELECT id FROM excel_files WHERE id=? LIMIT 1`, [fileId]);
    if (!f) return res.status(404).json({ message: "File not found" });

    // ✅ กันชื่อชีทไม่ตรงตัว/มีช่องว่าง/ตัวเล็กใหญ่
    const [[sheet]] = await db.query(
      `SELECT id, sheet_name
       FROM excel_sheets
       WHERE file_id=?
         AND TRIM(LOWER(sheet_name))='input'
       LIMIT 1`,
      [fileId]
    );
    if (!sheet) return res.status(404).json({ message: "Input sheet not found for this file" });

    const [rows] = await db.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id=? ORDER BY row_index ASC`,
      [sheet.id]
    );

    // ✅ debug (เอาออกทีหลังได้)
    // console.log("Input sheet:", sheet.id, sheet.sheet_name, "rows:", rows.length);
    // console.log("Sample row_data:", rows?.[0]?.row_data);

    const map = new Map();

    for (const r of rows) {
      const d = safeParse(r.row_data);
      if (!d) continue;

      const code = String(getAny(d, ["Account code", "Account Code", "account_code", "accountCode"])).trim();
      const name = String(getAny(d, ["Account name", "Account Name", "account_name", "accountName"])).trim();

      if (!code) continue;
      if (!map.has(code) || (name && !map.get(code))) map.set(code, name);
    }

    const accounts = Array.from(map.entries())
      .map(([account_code, account_name]) => ({ account_code, account_name }))
      .sort((a, b) => a.account_code.localeCompare(b.account_code));

    return res.json({
      fileId,
      inputSheetId: sheet.id,
      inputSheetName: sheet.sheet_name,
      total_rows_in_input: rows.length,
      total_accounts: accounts.length,
      accounts,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Cannot load input accounts", error: err.message });
  }
});



// ========================================================================
// 2) Build Lead from Input (transaction)
// POST /files/:fileId/build-lead-from-input
// ========================================================================
router.post("/files/:fileId/build-lead-from-input", async (req, res, next) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const sourceSheet = await findInputLikeSheet(conn, fileId);
    if (!sourceSheet?.id) {
      await conn.rollback();
      return next();
    }

    const leadSheetId = await ensureSheet(conn, fileId, "Lead", 1);

    const mode = String(req.body?.mode || "replace").toLowerCase();
    if (mode === "replace") {
      await conn.query(`DELETE FROM excel_rows WHERE sheet_id=?`, [leadSheetId]);
    }

    const [inputRows] = await conn.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id=? ORDER BY row_index ASC`,
      [sourceSheet.id]
    );

    let startIndex = 0;
    if (mode === "append") {
      const [[mx]] = await conn.query(
        `SELECT COALESCE(MAX(row_index), -1) AS mx FROM excel_rows WHERE sheet_id=?`,
        [leadSheetId]
      );
      startIndex = (mx?.mx ?? -1) + 1;
    }

    let inserted = 0;
    for (const r of inputRows) {
      const account = extractInputAccount(safeParse(r.row_data));
      if (!account) continue;

      const leadRow = {
        "Account code": account.code,
        "Account name": account.name,
        "Group": "",
        "Group Name": "",
        "Sub Group": "",
        "YP1": 0,
        "PY": account.balance,
        "ADJ": 0,
        "PY(Final)": account.balance,
      };

      await conn.query(
        `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES (?, ?, ?)`,
        [leadSheetId, startIndex + inserted, JSON.stringify(leadRow)]
      );
      inserted++;
    }

    await conn.query(`UPDATE excel_sheets SET row_count=? WHERE id=?`, [startIndex + inserted, leadSheetId]);

    await conn.commit();
    return res.json({
      message: "Lead created from Input",
      sourceSheetId: sourceSheet.id,
      sourceSheetName: sourceSheet.sheet_name,
      leadSheetId,
      inserted,
    });
  } catch (e) {
    await conn.rollback();
    return res.status(500).json({ message: "Server error", error: e.message });
  } finally {
    conn.release();
  }
});

router.post("/files/:fileId/build-lead-from-input", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const inputSheetId = await getSheetId(conn, fileId, "Input");
    if (!inputSheetId) {
      await conn.rollback();
      return res.status(404).json({ message: "Input sheet not found" });
    }

    const leadSheetId = await ensureSheet(conn, fileId, "Lead", 1);

    const mode = String(req.body?.mode || "replace").toLowerCase(); // replace | append
    if (mode === "replace") {
      await conn.query(`DELETE FROM excel_rows WHERE sheet_id=?`, [leadSheetId]);
    }

    const [inputRows] = await conn.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id=? ORDER BY row_index ASC`,
      [inputSheetId]
    );

    let startIndex = 0;
    if (mode === "append") {
      const [[mx]] = await conn.query(
        `SELECT COALESCE(MAX(row_index), -1) AS mx FROM excel_rows WHERE sheet_id=?`,
        [leadSheetId]
      );
      startIndex = (mx?.mx ?? -1) + 1;
    }

    let inserted = 0;
    for (const r of inputRows) {
      const d = safeParse(r.row_data);
      if (!d) continue;

      const code = (d?.["Account code"] ?? "").toString().trim();
      const name = (d?.["Account name"] ?? "").toString().trim();
      const py = n(d?.["Current balance"]);

      if (!code) continue;

      const leadRow = {
        "Account code": code,
        "Account name": name,
        "Group": "",
        "Group Name": "",
        "Sub Group": "",
        "YP1": 0,
        "PY": py,
        "ADJ": 0,
        "PY(Final)": py,
      };

      await conn.query(
        `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES (?, ?, ?)`,
        [leadSheetId, startIndex + inserted, JSON.stringify(leadRow)]
      );
      inserted++;
    }

    await conn.query(`UPDATE excel_sheets SET row_count=? WHERE id=?`, [startIndex + inserted, leadSheetId]);

    await conn.commit();
    return res.json({ message: "Lead created from Input", leadSheetId, inserted });
  } catch (e) {
    await conn.rollback();
    return res.status(500).json({ message: "Server error", error: e.message });
  } finally {
    conn.release();
  }
});

// ========================================================================
// 3) Add blank ADJ rows (transaction)
// POST /files/:fileId/adj/rows  body: { count: 10 }
// ========================================================================
router.post("/files/:fileId/adj/rows", async (req, res) => {
  const fileId = Number(req.params.fileId);
  const count = Math.max(1, Math.min(500, Number(req.body?.count || 10)));
  if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const adjSheetId = await ensureSheet(conn, fileId, "ADJ", 2);

    const [[mx]] = await conn.query(
      `SELECT COALESCE(MAX(row_index), -1) AS mx FROM excel_rows WHERE sheet_id=?`,
      [adjSheetId]
    );
    const startIndex = (mx?.mx ?? -1) + 1;

    const emptyAdjRow = {
      "Account code": "",
      "Account name": "",
      "W/P ref.": "",
      "BS Debit": 0,
      "BS Credit": 0,
      "IS Debit": 0,
      "IS Credit": 0,
      "Note/Description": "",
      "Entry Group": ""
    };

    for (let i = 0; i < count; i++) {
      await conn.query(
        `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES (?, ?, ?)`,
        [adjSheetId, startIndex + i, JSON.stringify(emptyAdjRow)]
      );
    }

    const [[cnt]] = await conn.query(
      `SELECT COUNT(*) AS c FROM excel_rows WHERE sheet_id=?`,
      [adjSheetId]
    );
    await conn.query(`UPDATE excel_sheets SET row_count=? WHERE id=?`, [cnt.c, adjSheetId]);

    await conn.commit();
    return res.json({ message: "ADJ rows added", adjSheetId, added: count, totalAdjRows: cnt.c });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ message: "Cannot add ADJ rows", error: err.message });
  } finally {
    conn.release();
  }
});

// ========================================================================
// 4) Update ADJ row -> recompute Lead (transaction)
// PUT /adj/rows/:rowId  body: { row_data: {...} }
// ========================================================================
router.put("/adj/rows/:rowId", async (req, res) => {
  const rowId = Number(req.params.rowId);
  const rowData = req.body?.row_data;

  if (!rowId) return res.status(400).json({ message: "Invalid rowId" });
  if (!rowData || typeof rowData !== "object")
    return res.status(400).json({ message: "row_data is required (object)" });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [meta] = await conn.query(
      `SELECT r.sheet_id, s.file_id, s.sheet_name
       FROM excel_rows r
       JOIN excel_sheets s ON s.id = r.sheet_id
       WHERE r.id=? LIMIT 1`,
      [rowId]
    );
    if (!meta?.length) {
      await conn.rollback();
      return res.status(404).json({ message: "Row not found" });
    }

    const sheetId = meta[0].sheet_id;
    const fileId = meta[0].file_id;
    const sheetName = meta[0].sheet_name;

    if (sheetName !== "ADJ") {
      await conn.rollback();
      return res.status(400).json({ message: "This row is not in ADJ sheet" });
    }

    await conn.query(`UPDATE excel_rows SET row_data=? WHERE id=?`, [JSON.stringify(rowData), rowId]);

    const result = await recomputeLeadFromAdj(conn, fileId);

    // ✅ FIX: cascade → recompute Sum Lead
    let sumLeadResult = null;
    const recomputeSumLead = getRecomputeSumLead();
    if (recomputeSumLead) {
      sumLeadResult = await recomputeSumLead(conn, fileId);
    }

    await conn.commit();
    return res.json({
      message: "ADJ row updated and Lead + Sum Lead recomputed",
      fileId,
      adjSheetId: sheetId,
      leadSheetId: result.leadSheetId,
      updatedLeadRows: result.updated || 0,
      sumLead: sumLeadResult,
    });
  } catch (e) {
    await conn.rollback();
    return res.status(500).json({ message: "Server error", error: e.message });
  } finally {
    conn.release();
  }
});

// ========================================================================
// 5) Manual recompute
// POST /files/:fileId/recompute-lead
// ========================================================================
router.post("/files/:fileId/recompute-lead", async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return res.status(400).json({ message: "Invalid fileId" });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const result = await recomputeLeadFromAdj(conn, fileId);
    
    // ✅ FIX: cascade → recompute Sum Lead
    let sumLeadResult = null;
    const recomputeSumLead = getRecomputeSumLead();
    if (recomputeSumLead) {
      sumLeadResult = await recomputeSumLead(conn, fileId);
    }

    await conn.commit();
    return res.json({ message: "Lead + Sum Lead recomputed", ...result, sumLead: sumLeadResult });
  } catch (e) {
    await conn.rollback();
    return res.status(500).json({ message: "Server error", error: e.message });
  } finally {
    conn.release();
  }
});

module.exports = router;
