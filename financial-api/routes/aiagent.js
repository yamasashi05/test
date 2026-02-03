"use strict";

const express = require("express");
const router = express.Router();

const pool = require("../db");
const db = pool.promise();

// IMPORTANT: ต้องมี generateText ใน geminiClient
const { generateText } = require("../services/geminiClient");

/* ---------------- helpers ---------------- */

function pickFromNames(names, candidates) {
  const lower = names.map((n) => String(n || "").toLowerCase());
  for (const key of candidates) {
    const idx = lower.findIndex((x) => x === key || x.includes(key));
    if (idx >= 0) return names[idx];
  }
  return null;
}

function scoreColumnAsLead(rowsObjs, colName) {
  let score = 0;
  for (const obj of rowsObjs) {
    const v = obj?.[colName];
    if (v == null) continue;

    const s = String(v).trim();
    if (!s) continue;

    if (s.length >= 3) score += 1;
    if (/[A-Za-zก-ฮ]/.test(s)) score += 1;
    if (s.length >= 10) score += 1;
  }
  return score;
}

function safeString(v, maxLen = 220) {
  if (v == null) return "";
  const s = String(v);
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function buildContext(obj, cols, maxCols = 6, maxValLen = 140) {
  const context = {};
  let count = 0;

  for (const c of cols) {
    if (count >= maxCols) break;
    const v = obj?.[c.column_name];
    if (v != null && v !== "") {
      context[c.column_name] = safeString(v, maxValLen);
      count += 1;
    }
  }

  return context;
}

function parseWrongItemsFromText(text) {
  // Expected format per line:
  // row_index | lead | suggested_group
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out = [];
  for (const line of lines) {
    const parts = line.split("|").map((p) => p.trim());
    if (parts.length < 3) continue;

    const rowIndex = Number(parts[0]);
    const lead = parts[1] ?? "";
    const suggestedGroup = parts[2] ?? "";

    if (!Number.isFinite(rowIndex)) continue;
    if (!suggestedGroup) continue;

    out.push({
      row_index: rowIndex,
      lead,
      suggested_group: suggestedGroup,
      raw: line,
    });
  }
  return out;
}

/* ---------------- route ---------------- */

router.post("/classify-leads", async (req, res) => {
  const userId = req.user?.id ?? null;
  const fileId = req.body?.file_id ?? null;
  const sheetId = Number(req.body?.sheet_id);

  // ป้องกัน token/limit บาน + กันยิงหนักเกิน
  const limit = Math.min(Number(req.body?.limit) || 50, 50);
  const maxWrongItems = Math.min(Number(req.body?.max_wrong_items) || 30, 30);

  if (!sheetId) {
    return res.status(400).json({ message: "sheet_id is required" });
  }

  // create job
  const [jobIns] = await db.query(
    `INSERT INTO ai_jobs (user_id, file_id, sheet_id, title, prompt, parameters, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [
      userId,
      fileId,
      sheetId,
      "Detect Wrong Lead Groups (Text Only)",
      "detect wrong group classification from excel (text-only output)",
      JSON.stringify({ limit, max_wrong_items: maxWrongItems }),
    ]
  );

  const jobId = jobIns.insertId;

  try {
    await db.query(
      `UPDATE ai_jobs SET status='running', error_message=NULL WHERE id=?`,
      [jobId]
    );

    /* ---------- load columns ---------- */
    const [cols] = await db.query(
      `SELECT column_name, column_index
       FROM excel_columns
       WHERE sheet_id = ?
       ORDER BY column_index ASC`,
      [sheetId]
    );

    if (!cols.length) {
      throw new Error("No columns found");
    }

    const colNames = cols.map((c) => c.column_name);

    /* ---------- detect group column ---------- */
    const groupCol = pickFromNames(colNames, [
      "group",
      "กลุ่ม",
      "category",
      "หมวด",
      "ประเภท",
    ]);

    if (!groupCol) {
      throw new Error("Cannot detect group column (group/กลุ่ม/category)");
    }

    /* ---------- load rows ---------- */
    const [rows] = await db.query(
      `SELECT row_index, row_data
       FROM excel_rows
       WHERE sheet_id = ?
       ORDER BY row_index ASC
       LIMIT ?`,
      [sheetId, limit]
    );

    if (!rows.length) {
      throw new Error("No rows found");
    }

    const rowObjs = [];
    for (const r of rows) {
      try {
        rowObjs.push(
          typeof r.row_data === "string" ? JSON.parse(r.row_data) : r.row_data
        );
      } catch {
        // skip broken row
      }
    }

    if (!rowObjs.length) {
      throw new Error("No usable rows found");
    }

    /* ---------- auto detect lead column ---------- */
    let leadCol = null;
    let bestScore = -1;

    for (const name of colNames) {
      if (name === groupCol) continue;
      const sc = scoreColumnAsLead(rowObjs, name);
      if (sc > bestScore) {
        bestScore = sc;
        leadCol = name;
      }
    }

    if (!leadCol || bestScore <= 0) {
      throw new Error(`Cannot auto-detect lead column (groupCol=${groupCol})`);
    }

    /* ---------- build items + groups ---------- */
    const items = [];
    const groupSet = new Set();

    for (const r of rows) {
      let obj;
      try {
        obj = typeof r.row_data === "string" ? JSON.parse(r.row_data) : r.row_data;
      } catch {
        continue;
      }

      const leadVal = obj?.[leadCol];
      const currentGroup = obj?.[groupCol];

      if (currentGroup != null && currentGroup !== "") {
        groupSet.add(String(currentGroup).trim());
      }

      if (leadVal == null || leadVal === "") continue;

      // ลด context ให้ prompt สั้นลง
      const context = buildContext(obj, cols.slice(0, 12), 6, 140);

      items.push({
        row_index: r.row_index,
        lead: safeString(leadVal, 220),
        current_group: currentGroup != null ? String(currentGroup).trim() : null,
        context,
      });
    }

    const groups = Array.from(groupSet).filter(Boolean);

    if (!groups.length) {
      throw new Error(`No group values found in column: ${groupCol}`);
    }

    if (!items.length) {
      throw new Error(`No lead values found in detected column: ${leadCol}`);
    }

    /* ---------- Gemini prompt (TEXT ONLY) ---------- */
    const prompt = `
หน้าที่ของคุณคือ “ตรวจสอบซ้ำ” การจัดกลุ่ม (Group) ของรายการบัญชี/ลีด
ซึ่งได้มีมนุษย์ตรวจและจัดกลุ่มมาแล้ว 1 รอบ

บทบาทของคุณ:
- ทำหน้าที่เป็น Auditor
- ตรวจเฉพาะรายการที่เห็นว่า "จัดกลุ่มผิดหรือไม่เหมาะสม"

กติกา:
- ห้ามสร้าง Group ใหม่เด็ดขาด
- suggested_group ต้องเป็นหนึ่งใน group_reference เท่านั้น
- ถ้า current_group ถูกต้องแล้ว → ห้ามรายงานรายการนั้น
- รายงานเฉพาะรายการที่ควรแก้ไขเท่านั้น
- ไม่ต้องอธิบายเหตุผล
- ตอบเป็นข้อความล้วนเท่านั้น (ห้าม JSON, ห้าม markdown, ห้าม ''')

รูปแบบการตอบ (ต้องตรงตามนี้เท่านั้น):
- 1 บรรทัด = 1 รายการที่ควรแก้
- รูปแบบบรรทัด:
No | Account code | Account name | current_group | suggested_group

ข้อจำกัด:
- ส่งไม่เกิน 50 รายการ
- suggested_group ต้องเป็นรหัสที่มีอยู่จริงเท่านั้น

group_reference:
${JSON.stringify(groups)}

items:
${JSON.stringify(items)}
`.trim();

    const resultText = await generateText(prompt, {
      generationConfig: {
        maxOutputTokens: 800,
        temperature: 0,
        stopSequences: ["```"],
      },
    });

    const wrongItems = parseWrongItemsFromText(resultText);

    /* ---------- save result (TEXT ONLY) ---------- */
    await db.query(
      `INSERT INTO ai_results (job_id, result_type, result_text, result_json)
       VALUES (?, 'text', ?, NULL)`,
      [jobId, String(resultText || "")]
    );

    await db.query(
      `UPDATE ai_jobs SET status='completed', error_message=NULL WHERE id=?`,
      [jobId]
    );

    return res.json({
      job_id: jobId,
      status: "completed",
      detected: {
        lead_column: leadCol,
        group_column: groupCol,
      },
      result_text: String(resultText || ""),
      wrong_items: wrongItems,
    });
  } catch (err) {
    console.error("AI CLASSIFY ERROR:", err);
    console.error("STACK:", err?.stack);
    if (err?.raw) console.error("RAW:", err.raw);

    const msg = err?.message || String(err);

    await db.query(
      `UPDATE ai_jobs SET status='failed', error_message=? WHERE id=?`,
      [msg, jobId]
    );

    return res.status(500).json({
      message: "AI classify failed",
      job_id: jobId,
      error: msg,
    });
  }
});

/* ---------- get results ---------- */
router.get("/:id/results", async (req, res) => {
  const jobId = Number(req.params.id);
  if (!jobId) return res.status(400).json({ message: "Invalid job id" });

  const [rows] = await db.query(
    `SELECT id, job_id, result_type, result_text, result_json, created_at
     FROM ai_results
     WHERE job_id = ?
     ORDER BY id DESC`,
    [jobId]
  );

  return res.json(rows);
});

router.get('/financial-statement/sheet/:sheetId', async (req, res) => {
  try {
    const { sheetId } = req.params;

    // 1. ดึงข้อมูลโดย JOIN กับตาราง Batch เพื่อหาข้อมูลของ Sheet นั้น
    // เลือกเฉพาะ Batch ล่าสุดของ Sheet นั้น (กรณีมีการรันซ้ำหลายรอบ)
    const [rows] = await db.query(
      `SELECT item.* FROM financial_statement_items item
       JOIN lead_group_batch batch ON item.batch_id = batch.batch_id
       WHERE batch.excel_sheet_id = ?
       ORDER BY item.group_code ASC`,
      [sheetId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Data not found for this Sheet ID' });
    }

    // 2. เตรียมโครงสร้างข้อมูล (Response Structure)
    // (ส่วนนี้เหมือนเดิม แต่เปลี่ยน meta นิดหน่อย)
    const response = {
      meta: {
        sheet_id: Number(sheetId),
        batch_id: rows[0].batch_id, // แถม batch_id ไปให้ด้วยเผื่อใช้
        report_date: rows[0].report_date, 
        currency: 'THB'
      },
      assets: {
        current: { items: [], total_curr: 0, total_prev: 0 },
        non_current: { items: [], total_curr: 0, total_prev: 0 },
        grand_total: { curr: 0, prev: 0 }
      },
      liabilities: {
        current: { items: [], total_curr: 0, total_prev: 0 },
        non_current: { items: [], total_curr: 0, total_prev: 0 },
        grand_total: { curr: 0, prev: 0 }
      },
      equity: {
        items: [],
        total: { curr: 0, prev: 0 }
      },
      total_liabilities_equity: { curr: 0, prev: 0 }
    };

    const round = (num) => Math.round((num + Number.EPSILON) * 100) / 100;

    // 3. วนลูปจัดกลุ่มข้อมูล (Logic เดิม)
    rows.forEach(row => {
      const valCurr = Number(row.amount_current) || 0;
      const valPrev = Number(row.amount_prev) || 0;

      const item = {
        id: row.id,
        code: row.group_code,
        name: row.group_name,
        amount_current: valCurr,
        amount_prev: valPrev
      };

      if (row.main_category === 'Assets') {
        if (row.sub_category === 'Current') {
          response.assets.current.items.push(item);
          response.assets.current.total_curr += valCurr;
          response.assets.current.total_prev += valPrev;
        } else {
          response.assets.non_current.items.push(item);
          response.assets.non_current.total_curr += valCurr;
          response.assets.non_current.total_prev += valPrev;
        }
      } 
      else if (row.main_category === 'Liabilities') {
        if (row.sub_category === 'Current') {
          response.liabilities.current.items.push(item);
          response.liabilities.current.total_curr += valCurr;
          response.liabilities.current.total_prev += valPrev;
        } else {
          response.liabilities.non_current.items.push(item);
          response.liabilities.non_current.total_curr += valCurr;
          response.liabilities.non_current.total_prev += valPrev;
        }
      } 
      else if (row.main_category === 'Equity') {
        response.equity.items.push(item);
        response.equity.total.curr += valCurr;
        response.equity.total.prev += valPrev;
      }
    });

    // 4. สรุปยอด Grand Total (Aggregation)
    response.assets.grand_total.curr = round(response.assets.current.total_curr + response.assets.non_current.total_curr);
    response.assets.grand_total.prev = round(response.assets.current.total_prev + response.assets.non_current.total_prev);

    response.liabilities.grand_total.curr = round(response.liabilities.current.total_curr + response.liabilities.non_current.total_curr);
    response.liabilities.grand_total.prev = round(response.liabilities.current.total_prev + response.liabilities.non_current.total_prev);

    response.total_liabilities_equity.curr = round(response.liabilities.grand_total.curr + response.equity.total.curr);
    response.total_liabilities_equity.prev = round(response.liabilities.grand_total.prev + response.equity.total.prev);

    // ปัดเศษ Sub-total
    response.assets.current.total_curr = round(response.assets.current.total_curr);
    response.assets.current.total_prev = round(response.assets.current.total_prev);
    // ... (ปัดเศษส่วนอื่นๆ ได้ตามต้องการ)

    // 5. ส่ง JSON กลับไป
    res.json(response);

  } catch (err) {
    console.error('Error fetching financial data by Sheet ID:', err);
    res.status(500).json({ error: 'Internal Server Error', details: err.message });
  }
});

module.exports = router;
