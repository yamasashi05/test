const ExcelJS = require("exceljs");
const pool = require("../../db");
const db = pool.promise(); // ✅ promise pool

/* ---------------- helpers ---------------- */

// ดึงค่าจาก cell (ไม่รวมสูตร: สูตรจะคืน result เท่านั้น)
function cellToValue(cell) {
  if (!cell) return null;

  const v = cell.value;
  if (v == null) return null;

  // สูตร: { formula: "...", result: ... } -> เอา result เท่านั้น
  if (typeof v === "object" && v.formula) {
    if (v.result !== undefined && v.result !== null) return v.result;
    return null;
  }

  // sharedFormula stub -> ถือว่าว่าง (บางครั้งมี result)
  if (typeof v === "object" && v.sharedFormula && !v.formula) {
    if (v.result !== undefined && v.result !== null) return v.result;
    return null;
  }

  // richText
  if (typeof v === "object" && v.richText) {
    return v.richText.map((t) => t.text).join("");
  }

  // hyperlink
  if (typeof v === "object" && v.hyperlink) {
    return v.text || v.hyperlink;
  }

  // date
  if (v instanceof Date) return v.toISOString();

  // error { error: "#N/A" } -> ตัดทิ้ง
  if (typeof v === "object" && v.error) return null;

  return v;
}

// คืนค่าเป็น string ใช้สำหรับ header
function normalizeHeaderText(v) {
  if (v == null) return "";
  if (typeof v === "object") {
    if (v.richText) return v.richText.map((t) => t.text).join("").trim();
    if (v.text) return String(v.text).trim();
    if (v.hyperlink) return String(v.text || v.hyperlink).trim();
    if (v.formula && v.result !== undefined && v.result !== null)
      return String(v.result).trim();
  }
  return String(v).trim();
}

// อ่านค่า cell แบบรองรับ merged cells: ถ้า cell ว่างแต่ถูก merge -> เอาค่าจาก top-left ของ merge
function getMergedValue(ws, row, col) {
  const cell = ws.getCell(row, col);
  const direct = cell?.value;

  if (direct !== null && direct !== undefined && direct !== "") {
    return direct;
  }

  const merges = ws._merges; // exceljs internal
  if (!merges) return direct;

  // case 1: Map (ใหม่)
  if (typeof merges.values === "function") {
    for (const m of merges.values()) {
      if (row >= m.top && row <= m.bottom && col >= m.left && col <= m.right) {
        return ws.getCell(m.top, m.left).value;
      }
    }
    return direct;
  }

  // case 2: Object (เก่า)
  for (const key of Object.keys(merges)) {
    const m = merges[key];
    if (!m) continue;

    const top = m.top ?? m.model?.top;
    const left = m.left ?? m.model?.left;
    const bottom = m.bottom ?? m.model?.bottom;
    const right = m.right ?? m.model?.right;

    if (
      top != null &&
      left != null &&
      bottom != null &&
      right != null &&
      row >= top &&
      row <= bottom &&
      col >= left &&
      col <= right
    ) {
      return ws.getCell(top, left).value;
    }
  }

  return direct;
}

// ✅ หา merge range ที่ครอบ (row,col)
function getMergeRange(ws, row, col) {
  const merges = ws._merges;
  if (!merges) return null;

  // case 1: Map
  if (typeof merges.values === "function") {
    for (const m of merges.values()) {
      if (row >= m.top && row <= m.bottom && col >= m.left && col <= m.right) {
        return { top: m.top, left: m.left, bottom: m.bottom, right: m.right };
      }
    }
    return null;
  }

  // case 2: Object
  for (const key of Object.keys(merges)) {
    const m = merges[key];
    if (!m) continue;

    const top = m.top ?? m.model?.top;
    const left = m.left ?? m.model?.left;
    const bottom = m.bottom ?? m.model?.bottom;
    const right = m.right ?? m.model?.right;

    if (
      top != null &&
      left != null &&
      bottom != null &&
      right != null &&
      row >= top &&
      row <= bottom &&
      col >= left &&
      col <= right
    ) {
      return { top, left, bottom, right };
    }
  }

  return null;
}

function isMergedSlave(ws, row, col) {
  const rg = getMergeRange(ws, row, col);
  if (!rg) return false;
  return row !== rg.top || col !== rg.left;
}

// ✅ helper: เช็คค่าว่างแบบเข้มขึ้น (กัน "   ")
function isEmptyValue(v) {
  if (v == null) return true;
  if (typeof v === "string") return v.trim() === "";
  return v === "";
}

// ✅ ใช้กับตัวกรอง Lead
function isBlankCell(v) {
  if (v == null) return true;
  if (typeof v === "string") return v.trim() === "";
  return false;
}

// ทำ header ให้ไม่ซ้ำ + ไม่ว่าง
function makeUniqueHeaders(rawHeaders) {
  const seen = new Map();
  return rawHeaders.map((h, idx) => {
    let name = normalizeHeaderText(h);

    if (!name) name = `Column ${idx + 1}`;

    const key = name.toLowerCase();
    const count = (seen.get(key) || 0) + 1;
    seen.set(key, count);

    if (count > 1) name = `${name}_${count}`;
    return name;
  });
}

// หา headerRow อัตโนมัติ
function detectHeaderRow(ws, maxScan = 30) {
  const scan = Math.min(maxScan, ws.rowCount || 0);
  let bestRow = 1;
  let bestScore = -1;

  for (let r = 1; r <= scan; r++) {
    let score = 0;
    for (let c = 1; c <= (ws.actualColumnCount || ws.columnCount || 0); c++) {
      const v = getMergedValue(ws, r, c);
      const s = normalizeHeaderText(v);
      if (s) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRow = r;
    }
  }

  return bestRow;
}

function normalizeCellValueForPreview(cellValue) {
  if (cellValue == null) return null;

  // Excel error เช่น { error: "#N/A" } -> ตัดทิ้ง
  if (typeof cellValue === "object" && cellValue.error) {
    return null;
  }

  // sharedFormula stub -> ตัดทิ้ง (แต่ถ้ามี result คืนได้)
  if (typeof cellValue === "object" && cellValue.sharedFormula && !cellValue.formula) {
    if (cellValue.result !== undefined && cellValue.result !== null) return cellValue.result;
    return null;
  }

  // สูตร object -> ใช้ result
  if (typeof cellValue === "object" && cellValue.formula) {
    if (cellValue.result !== undefined && cellValue.result !== null) return cellValue.result;
    return null;
  }

  if (cellValue instanceof Date) return cellValue.toISOString();

  if (typeof cellValue === "object" && cellValue.richText) {
    return cellValue.richText.map((t) => t.text).join("");
  }

  if (typeof cellValue === "object" && cellValue.hyperlink) {
    return cellValue.text || cellValue.hyperlink;
  }

  if (typeof cellValue === "object") {
    if (cellValue.result !== undefined && cellValue.result !== null) return cellValue.result;
    try {
      return JSON.stringify(cellValue);
    } catch {
      return String(cellValue);
    }
  }

  return cellValue;
}

/* ---------------- main ---------------- */

async function parseExcel(fileId, filePath) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // cleanup old parsed data for that file
    await conn.query(
      `DELETE r FROM excel_rows r
       JOIN excel_sheets s ON s.id = r.sheet_id
       WHERE s.file_id = ?`,
      [fileId]
    );
    await conn.query(
      `DELETE c FROM excel_columns c
       JOIN excel_sheets s ON s.id = c.sheet_id
       WHERE s.file_id = ?`,
      [fileId]
    );
    await conn.query(`DELETE FROM excel_sheets WHERE file_id = ?`, [fileId]);

    // parse each worksheet
    for (let sIndex = 0; sIndex < workbook.worksheets.length; sIndex++) {
      const ws = workbook.worksheets[sIndex];

      // ✅ ใช้ actual เป็นหลัก ลดการนับแถวท้ายๆที่ว่างแต่ถูกนับ
      const rowCount =
        ws.actualRowCount && ws.actualRowCount > 0 ? ws.actualRowCount : ws.rowCount || 0;
      const colCount =
        ws.actualColumnCount && ws.actualColumnCount > 0
          ? ws.actualColumnCount
          : ws.columnCount || 0;

      const [sheetRes] = await conn.query(
        `INSERT INTO excel_sheets (file_id, sheet_name, sheet_index, row_count, col_count)
         VALUES (?, ?, ?, ?, ?)`,
        [fileId, ws.name, sIndex, rowCount, colCount]
      );
      const sheetId = sheetRes.insertId;

      if (!rowCount || !colCount) continue;

      // ✅ เฉพาะ Lead (ชื่อมีคำว่า lead)
      const isLeadSheet = String(ws.name || "").toLowerCase().includes("lead");

      // ✅ detect header row (merged-safe)
      const headerRowIndex = detectHeaderRow(ws, 30);

      // ✅ read raw headers using merged value
      const rawHeaders = [];
      for (let c = 1; c <= colCount; c++) {
        rawHeaders[c - 1] = getMergedValue(ws, headerRowIndex, c);
      }
      const headers = makeUniqueHeaders(rawHeaders);

      // ✅ สำหรับ Lead: หา index ของ Account code
      const lowerHeaders = headers.map((h) => String(h || "").toLowerCase().trim());
      const leadKeyCandidates = ["account code", "account_code", "accountcode", "acct code"];
      let leadAccountCodeIdx = -1;
      if (isLeadSheet) {
        for (const cand of leadKeyCandidates) {
          const idx = lowerHeaders.indexOf(cand);
          if (idx >= 0) {
            leadAccountCodeIdx = idx;
            break;
          }
        }
      }

      // sample values (from rows under header)
      const sampleMap = headers.map(() => []);
      const sampleEnd = Math.min(rowCount, headerRowIndex + 10);

      for (let r = headerRowIndex + 1; r <= sampleEnd; r++) {
        const excelRow = ws.getRow(r);
        for (let c = 1; c <= colCount; c++) {
          if (isMergedSlave(ws, r, c)) continue;

          const cell = excelRow.getCell(c);
          const normalized = normalizeCellValueForPreview(cellToValue(cell));

          if (normalized !== null && normalized !== "" && sampleMap[c - 1].length < 10) {
            sampleMap[c - 1].push(normalized);
          }
        }
      }

      // insert columns
      if (colCount > 0) {
        const colValues = headers.map((h, idx) => [
          sheetId,
          idx,
          h,
          "unknown",
          JSON.stringify(sampleMap[idx] || []),
        ]);

        await conn.query(
          `INSERT INTO excel_columns (sheet_id, column_index, column_name, data_type, sample_values)
           VALUES ?`,
          [colValues]
        );
      }

      // insert rows (batch)
      const BATCH_SIZE = 500;
      let batch = [];

      // ✅ row_index ที่เก็บใน DB ให้ต่อเนื่อง (สำหรับ UI)
      let uiRowIndex = 0;

      for (let r = headerRowIndex + 1; r <= rowCount; r++) {
        const obj = {};
        let hasAny = false;

        const excelRow = ws.getRow(r);

        for (let c = 1; c <= colCount; c++) {
          const key = headers[c - 1];

          // ✅ ถ้าเป็น merged slave -> null (ไม่ไหลค่าจาก master)
          if (isMergedSlave(ws, r, c)) {
            obj[key] = null;
            continue;
          }

          const cell = excelRow.getCell(c);

          // ✅ ไม่เก็บสูตร: เอาค่า result/ค่าจริงเท่านั้น
          const value = normalizeCellValueForPreview(cellToValue(cell));

          obj[key] = value;
          if (!isEmptyValue(value)) hasAny = true;
        }

        // ✅ เฉพาะ Lead: ต้องมี Account code ถึงจะเก็บแถว
        if (isLeadSheet) {
          if (leadAccountCodeIdx >= 0) {
            const codeKey = headers[leadAccountCodeIdx];
            const codeVal = obj[codeKey];
            if (isBlankCell(codeVal)) continue;
          } else {
            // ถ้าหา Account code ไม่เจอ ให้ fallback ใช้ hasAny
            if (!hasAny) continue;
          }
        } else {
          // ชีทอื่น: เก็บเฉพาะแถวที่มีค่า
          if (!hasAny) continue;
        }

        batch.push([sheetId, uiRowIndex, JSON.stringify(obj)]);
        uiRowIndex++;

        if (batch.length >= BATCH_SIZE) {
          await conn.query(
            `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES ?`,
            [batch]
          );
          batch = [];
        }
      }

      if (batch.length) {
        await conn.query(
          `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES ?`,
          [batch]
        );
      }

      // ✅ update counts ให้ตรงกับ “ที่ insert จริง”
      await conn.query(
        `UPDATE excel_sheets SET row_count=?, col_count=? WHERE id=?`,
        [uiRowIndex, colCount, sheetId]
      );
    }

    await conn.query(
      `UPDATE excel_files SET status='parsed', parse_error=NULL WHERE id=?`,
      [fileId]
    );

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    await conn.query(
      `UPDATE excel_files SET status='error', parse_error=? WHERE id=?`,
      [String(err?.message || err), fileId]
    );
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { parseExcel };
