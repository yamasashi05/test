"use strict";

const express = require("express");
const router = express.Router();

const pool = require("../db");
const db = pool.promise();

const { generateJson } = require("../services/geminiClient");

/* ---------------- helpers ---------------- */

function pickFromNames(names, candidates) {
  const lower = names.map(n => String(n || "").toLowerCase());
  for (const key of candidates) {
    const idx = lower.findIndex(x => x === key || x.includes(key));
    if (idx >= 0) return names[idx];
  }
  return null;
}

// ให้คะแนนว่า column ไหน "น่าจะเป็น lead"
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

/* ---------------- route ---------------- */

router.post("/classify-leads", async (req, res) => {
  const userId = req.user?.id ?? null;
  const fileId = req.body?.file_id ?? null;
  const sheetId = Number(req.body?.sheet_id);
  const limit = Math.min(Number(req.body?.limit) || 50, 50);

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
      "Detect Wrong Lead Groups",
      "detect wrong group classification from excel",
      JSON.stringify({ limit }),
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
    if (!cols.length) throw new Error("No columns found");

    const colNames = cols.map(c => c.column_name);

    /* ---------- detect group column ---------- */
    const groupCol = pickFromNames(colNames, [
      "group", "กลุ่ม", "category", "หมวด", "ประเภท"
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

    const rowObjs = [];
    for (const r of rows) {
      try {
        rowObjs.push(
          typeof r.row_data === "string"
            ? JSON.parse(r.row_data)
            : r.row_data
        );
      } catch {
        // skip broken row
      }
    }
    if (!rowObjs.length) throw new Error("No usable rows found");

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
      throw new Error(
        `Cannot auto-detect lead column (groupCol=${groupCol})`
      );
    }

    /* ---------- build items + groups ---------- */
    const items = [];
    const groupSet = new Set();

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      let obj;
      try {
        obj =
          typeof r.row_data === "string"
            ? JSON.parse(r.row_data)
            : r.row_data;
      } catch {
        continue;
      }

      const leadVal = obj?.[leadCol];
      const currentGroup = obj?.[groupCol];

      if (currentGroup != null && currentGroup !== "") {
        groupSet.add(String(currentGroup).trim());
      }
      if (leadVal == null || leadVal === "") continue;

      const context = {};
      for (const c of cols.slice(0, 10)) {
        const v = obj?.[c.column_name];
        if (v != null && v !== "") context[c.column_name] = v;
      }

      items.push({
        row_index: r.row_index,
        lead: String(leadVal),
        current_group:
          currentGroup != null ? String(currentGroup).trim() : null,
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

    /* ---------- Gemini prompt (wrong group only) ---------- */
    const prompt = `
คุณเป็นผู้ตรวจสอบการจัดกลุ่มบัญชี/รายการ (Group Code) ในไฟล์ Excel

**ฐานอ้างอิง (ถูกต้องเสมอ):** group_reference ด้านล่าง
- ห้ามสร้าง group ใหม่
- suggested_group ต้องเป็นหนึ่งใน group_reference เท่านั้น

**งานของคุณ**
สำหรับแต่ละ item:
- ตรวจว่า current_group "เหมาะสม" กับ lead + context หรือไม่
- ถ้า "ผิด" ให้รายงานใน wrong_items พร้อมอธิบายเหตุผลว่า "ทำไมผิด"
- ถ้า "ถูก" ไม่ต้องใส่ใน wrong_items

**คำจำกัดความคำว่า 'ผิด'**
ถือว่าผิดถ้า:
- ความหมายของ lead/context ไม่สอดคล้องกับ group_name/ประเภท ของ current_group
- หรือ current_group เป็นหมวดใหญ่/หมวดย่อยที่ไม่ตรงกับลักษณะของรายการ
- หรือ current_group อยู่คนละประเภทหลัก (เช่น สินทรัพย์ vs หนี้สิน vs รายได้ vs ค่าใช้จ่าย)

**ให้เหตุผลแบบชัดเจน**
reason ต้องประกอบด้วย 2 ส่วน (รวมกันไม่เกิน 2 ประโยค):
1) ทำไม current_group ไม่เหมาะ (อ้างคำ/แนวคิดจาก group_name/ประเภท)
2) ทำไม suggested_group เหมาะกว่า (อ้างคำ/แนวคิดจาก group_name/ประเภท)

ตอบกลับเป็น JSON เท่านั้น (ห้ามมีข้อความอื่น) ตาม schema:

{
  "lead_column": "${leadCol}",
  "group_column": "${groupCol}",
  "wrong_items": [
    {
      "row_index": number,
      "lead": string,
      "current_group": string | null,
      "suggested_group": string,
      "confidence": number,
      "reason": string
    }
  ]
}

ข้อกำหนดเพิ่ม:
- suggested_group ต้องตรงกับ code ใน group_reference เท่านั้น
- confidence เป็น 0..1 (มั่นใจมาก=ใกล้ 1)
- รายงานเฉพาะรายการที่ผิด (ห้ามใส่รายการที่ถูก)
- ถ้า current_group ว่าง/null แต่เดาได้ ให้ถือว่าผิดและแนะนำ suggested_group ได้

group_reference:
${JSON.stringify(groups, null, 2)}

items:
${JSON.stringify(items, null, 2)}
`;

    const resultJson = await generateJson(prompt, {
      generationConfig: {
        maxOutputTokens: 4096,
        temperature: 0,
      },
    });

    /* ---------- save result ---------- */
    await db.query(
      `INSERT INTO ai_results (job_id, result_type, result_text, result_json)
       VALUES (?, 'json', NULL, ?)`,
      [jobId, JSON.stringify(resultJson)]
    );

    await db.query(
      `UPDATE ai_jobs SET status='completed', error_message=NULL WHERE id=?`,
      [jobId]
    );

    res.json({
      job_id: jobId,
      status: "completed",
      detected: {
        lead_column: leadCol,
        group_column: groupCol,
      },
      result: resultJson,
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

    res.status(500).json({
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

  res.json(rows);
});

module.exports = router;
