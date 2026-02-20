  "use strict";

const express = require("express");
const router = express.Router();

const pool = require("../db");
const db = pool.promise();

// IMPORTANT: ต้องมี generateText ใน geminiClient
const { generateText } = require("../services/geminiClient");

/* ---------------- helpers ---------------- */

const hasValue = (curr) => Math.abs(Number(curr) || 0) > 0;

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

// router.get('/financial-statement/sheet/:sheetId', async (req, res) => {
//   try {
//     const { sheetId } = req.params;

//     // 1) หา batch ล่าสุดของ sheet นี้
//     const [batchRows] = await db.query(
//       `SELECT batch_id, created_at
//        FROM lead_group_batch
//        WHERE excel_sheet_id = ?
//        ORDER BY batch_id DESC
//        LIMIT 1`,
//       [sheetId]
//     );

//     if (batchRows.length === 0) {
//       return res.status(404).json({ error: 'Batch not found for this Sheet ID' });
//     }

//     const latestBatch = batchRows[0];

//     // 2) เอา account_groups เป็น master แล้ว LEFT JOIN items ของ batch ล่าสุด
//     const [rows] = await db.query(
//       `
//       SELECT
//         g.id AS group_id,
//         g.group_code,
//         g.group_name,
//         g.category,          -- เช่น สินทรัพย์หมุนเวียน / หนี้สินไม่หมุนเวียน / รายได้ ...
//         g.sequence_type,
//         COALESCE(i.amount_current, 0) AS amount_current,
//         COALESCE(i.amount_prev, 0)    AS amount_prev
//       FROM account_groups g
//       LEFT JOIN financial_statement_items i
//         ON i.batch_id = ?
//        AND i.group_code = g.group_code
//       ORDER BY g.id ASC
//       `,
//       [latestBatch.batch_id]
//     );

//     if (rows.length === 0) {
//       return res.status(404).json({ error: 'account_groups is empty' });
//     }

//     const round = (num) => Math.round((Number(num) + Number.EPSILON) * 100) / 100;

//     // 3) โครงสร้างตอบกลับ (ยังคงของเดิม + เพิ่ม income/expenses ให้รองรับ R/E)
//     const response = {
//       meta: {
//         sheet_id: Number(sheetId),
//         batch_id: latestBatch.batch_id,
//         report_date: latestBatch.report_date,
//         currency: 'THB'
//       },

//       assets: {
//         current: { items: [], total_curr: 0, total_prev: 0 },
//         non_current: { items: [], total_curr: 0, total_prev: 0 },
//         grand_total: { curr: 0, prev: 0 }
//       },
//       liabilities: {
//         current: { items: [], total_curr: 0, total_prev: 0 },
//         non_current: { items: [], total_curr: 0, total_prev: 0 },
//         grand_total: { curr: 0, prev: 0 }
//       },
//       equity: {
//         items: [],
//         total: { curr: 0, prev: 0 }
//       },

//       // ✅ เพิ่มรองรับทุกโค้ดใน account_groups (R/E)
//       income: { items: [], total: { curr: 0, prev: 0 } },
//       expenses: { items: [], total: { curr: 0, prev: 0 } },

//       total_liabilities_equity: { curr: 0, prev: 0 },

//       // ✅ สำหรับเอาไปแสดงง่าย
//       display: { rows: [] }
//     };

//     const pushRow = (r) => response.display.rows.push(r);

//     const isCurrent = (category) =>
//       typeof category === 'string' &&
//       category.includes('หมุนเวียน') &&
//       !category.includes('ไม่หมุนเวียน');

//     const isNonCurrent = (category) =>
//       typeof category === 'string' && category.includes('ไม่หมุนเวียน');

//     const prefixOf = (code) => (code ? String(code).split('.')[0].charAt(0) : '');

//     // 4) วนจัดหมวดตาม prefix ของ group_code
//    rows.forEach((r) => {
//   const valCurr = Number(r.amount_current) || 0;
//   const valPrev = Number(r.amount_prev) || 0;

//   // ✅ เอาเฉพาะที่มีค่า amount_current (ไม่ใช่ 0)
//   if (!hasValue(valCurr)) return;

//   const item = {
//     id: r.group_id,
//     code: r.group_code,
//     name: r.group_name,
//     category: r.category,
//     amount_current: valCurr,
//     amount_prev: valPrev
//   };

//   const p = prefixOf(r.group_code);

//   if (p === 'A') {
//     if (isCurrent(r.category)) {
//       response.assets.current.items.push(item);
//       response.assets.current.total_curr += valCurr;
//       response.assets.current.total_prev += valPrev;
//     } else {
//       response.assets.non_current.items.push(item);
//       response.assets.non_current.total_curr += valCurr;
//       response.assets.non_current.total_prev += valPrev;
//     }
//   } else if (p === 'L') {
//     if (isCurrent(r.category)) {
//       response.liabilities.current.items.push(item);
//       response.liabilities.current.total_curr += valCurr;
//       response.liabilities.current.total_prev += valPrev;
//     } else {
//       response.liabilities.non_current.items.push(item);
//       response.liabilities.non_current.total_curr += valCurr;
//       response.liabilities.non_current.total_prev += valPrev;
//     }
//   } else if (p === 'O') {
//     response.equity.items.push(item);
//     response.equity.total.curr += valCurr;
//     response.equity.total.prev += valPrev;
//   } else if (p === 'R') {
//     response.income.items.push(item);
//     response.income.total.curr += valCurr;
//     response.income.total.prev += valPrev;
//   } else if (p === 'E') {
//     response.expenses.items.push(item);
//     response.expenses.total.curr += valCurr;
//     response.expenses.total.prev += valPrev;
//   }
// });
//     // 5) รวมยอด + ปัดเศษ
//     response.assets.current.total_curr = round(response.assets.current.total_curr);
//     response.assets.current.total_prev = round(response.assets.current.total_prev);
//     response.assets.non_current.total_curr = round(response.assets.non_current.total_curr);
//     response.assets.non_current.total_prev = round(response.assets.non_current.total_prev);

//     response.liabilities.current.total_curr = round(response.liabilities.current.total_curr);
//     response.liabilities.current.total_prev = round(response.liabilities.current.total_prev);
//     response.liabilities.non_current.total_curr = round(response.liabilities.non_current.total_curr);
//     response.liabilities.non_current.total_prev = round(response.liabilities.non_current.total_prev);

//     response.equity.total.curr = round(response.equity.total.curr);
//     response.equity.total.prev = round(response.equity.total.prev);

//     response.income.total.curr = round(response.income.total.curr);
//     response.income.total.prev = round(response.income.total.prev);
//     response.expenses.total.curr = round(response.expenses.total.curr);
//     response.expenses.total.prev = round(response.expenses.total.prev);

//     response.assets.grand_total.curr = round(response.assets.current.total_curr + response.assets.non_current.total_curr);
//     response.assets.grand_total.prev = round(response.assets.current.total_prev + response.assets.non_current.total_prev);

//     response.liabilities.grand_total.curr = round(response.liabilities.current.total_curr + response.liabilities.non_current.total_curr);
//     response.liabilities.grand_total.prev = round(response.liabilities.current.total_prev + response.liabilities.non_current.total_prev);

//     response.total_liabilities_equity.curr = round(response.liabilities.grand_total.curr + response.equity.total.curr);
//     response.total_liabilities_equity.prev = round(response.liabilities.grand_total.prev + response.equity.total.prev);

//     // 6) ✅ สร้าง display.rows (จะมีครบทุกโค้ดตาม account_groups ที่แยกหมวดแล้ว)
//     const addSection = (title, items, totals) => {
//       pushRow({ type: 'header', label: title });
//       items.forEach((it) =>
//         pushRow({
//           type: 'item',
//           code: it.code,
//           label: it.name,
//           category: it.category,
//           amount_current: it.amount_current,
//           amount_prev: it.amount_prev,
//           indent: 1
//         })
//       );
//       if (totals) {
//         pushRow({
//           type: 'grand_total',
//           label: `TOTAL ${title}`,
//           amount_current: totals.curr ?? totals.total_curr ?? 0,
//           amount_prev: totals.prev ?? totals.total_prev ?? 0
//         });
//       }
//     };

//     // ถ้าต้องการแสดงแบบ balance sheet เน้น A/L/O:
//     addSection('ASSETS (CURRENT)', response.assets.current.items, { curr: response.assets.current.total_curr, prev: response.assets.current.total_prev });
//     addSection('ASSETS (NON-CURRENT)', response.assets.non_current.items, { curr: response.assets.non_current.total_curr, prev: response.assets.non_current.total_prev });
//     pushRow({ type: 'final_total', label: 'TOTAL ASSETS', amount_current: response.assets.grand_total.curr, amount_prev: response.assets.grand_total.prev });

//     addSection('LIABILITIES (CURRENT)', response.liabilities.current.items, { curr: response.liabilities.current.total_curr, prev: response.liabilities.current.total_prev });
//     addSection('LIABILITIES (NON-CURRENT)', response.liabilities.non_current.items, { curr: response.liabilities.non_current.total_curr, prev: response.liabilities.non_current.total_prev });
//     pushRow({ type: 'final_total', label: 'TOTAL LIABILITIES', amount_current: response.liabilities.grand_total.curr, amount_prev: response.liabilities.grand_total.prev });

//     addSection('EQUITY', response.equity.items, { curr: response.equity.total.curr, prev: response.equity.total.prev });
//     pushRow({ type: 'final_total', label: 'TOTAL LIABILITIES AND EQUITY', amount_current: response.total_liabilities_equity.curr, amount_prev: response.total_liabilities_equity.prev });

//     // ถ้าคุณอยากให้ endpoint นี้แสดง R/E ด้วยก็เปิดได้เลย:
//     // addSection('INCOME', response.income.items, { curr: response.income.total.curr, prev: response.income.total.prev });
//     // addSection('EXPENSES', response.expenses.items, { curr: response.expenses.total.curr, prev: response.expenses.total.prev });

//     return res.json(response);
//   } catch (err) {
//     console.error('Error:', err);
//     return res.status(500).json({ error: 'Internal Server Error', details: err.message });
//   }
// });

router.get('/notes-config/:customerId/:year', async (req, res) => {
    try {
        const { customerId, year } = req.params;

        // เช็คก่อนว่าบริษัทนี้ ปีนี้ เคยมีการบันทึกค่าในระบบหรือยัง?
        const [existingNotes] = await db.query(
            `SELECT crn.*, 
                COALESCE(crn.note_title, t.note_title) AS note_title, 
                COALESCE(crn.is_dynamic_table, t.is_dynamic_table) AS is_dynamic_table, 
                COALESCE(crn.mapped_group_code, t.mapped_group_code) AS mapped_group_code
             FROM agent_customer_report_notes crn
             LEFT JOIN agent_financial_note_templates t ON crn.template_id = t.id
             WHERE crn.customer_id = ? AND crn.year = ?
             ORDER BY crn.note_number ASC`,
            [customerId, year]
        );

        // ถ้ามีแล้ว (เคยตั้งค่าไว้แล้ว) ส่งกลับไปให้ Frontend วาดหน้าจอได้เลย
        if (existingNotes.length > 0) {
            return res.json({ status: 'success', data: existingNotes });
        }

        // ถ้ายังไม่มี (เข้ามาทำครั้งแรก) ดึง Master Template มาเป็นค่าเริ่มต้นให้
        const [templates] = await db.query(`SELECT * FROM agent_financial_note_templates ORDER BY default_order ASC`);
        
        const defaultNotes = templates.map((t, index) => ({
            customer_id: parseInt(customerId),
            year: parseInt(year),
            template_id: t.id,
            note_number: index + 1, // รันเลข 1, 2, 3...
            note_title: t.note_title,
            is_visible: 1, // เปิดโชว์ทุกข้อเป็นค่าเริ่มต้น
            custom_content: t.default_content, // โยน default html ไปให้ User พิมพ์แก้
            is_dynamic_table: t.is_dynamic_table,
            mapped_group_code: t.mapped_group_code
        }));

        res.json({ status: 'success', data: defaultNotes });

    } catch (error) {
        console.error('Error fetching notes:', error);
        res.status(500).json({ error: 'Database error' });
    }
});


// ==========================================
// 3. เพิ่มหมายเหตุ 1 ข้อ (จากการกดปุ่ม ➕ ในตาราง Sum Lead)
// ==========================================
// ==========================================
// 1. ดึงข้อมูลมาโชว์ (GET)
// ==========================================
router.get('/notes-config/:customerId/:year', async (req, res) => {
    try {
        const { customerId, year } = req.params;

        const [existingNotes] = await db.query(
            `SELECT crn.*, 
                COALESCE(crn.note_title, t.note_title) AS note_title, 
                COALESCE(crn.is_dynamic_table, t.is_dynamic_table) AS is_dynamic_table, 
                COALESCE(crn.mapped_group_code, t.mapped_group_code) AS mapped_group_code
             FROM agent_customer_report_notes crn
             LEFT JOIN agent_financial_note_templates t ON crn.template_id = t.id
             WHERE crn.customer_id = ? AND crn.year = ?
             ORDER BY crn.note_number ASC`,
            [customerId, year]
        );

        if (existingNotes.length > 0) {
            return res.json({ status: 'success', data: existingNotes });
        }

        const [templates] = await db.query(`SELECT * FROM agent_financial_note_templates ORDER BY default_order ASC`);
        
        const defaultNotes = templates.map((t, index) => ({
            customer_id: parseInt(customerId),
            year: parseInt(year),
            template_id: t.id,
            note_number: index + 1,
            note_title: t.note_title,
            is_visible: 1,
            custom_content: t.default_content,
            is_dynamic_table: t.is_dynamic_table,
            mapped_group_code: t.mapped_group_code
        }));

        res.json({ status: 'success', data: defaultNotes });
    } catch (error) {
        console.error('Error fetching notes:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// ==========================================
// 2. บันทึกข้อมูลที่แก้ไข "ทั้งหมด" จากหน้าเว็บ (POST)
// 👉 ท่อนที่คุณถามหา ต้องเอามาใส่ใน Route นี้ครับ!
// ==========================================
router.post('/notes-config/:customerId/:year', async (req, res) => {
    try {
        const { customerId, year } = req.params;
        const notesToSave = req.body.notes; 

        // ลบของเดิมทิ้งก่อน
        await db.query(`DELETE FROM agent_customer_report_notes WHERE customer_id = ? AND year = ?`, [customerId, year]);

        // เตรียมข้อมูลชุดใหม่เพื่อ Insert แบบ Multiple Rows
        const values = notesToSave.map(note => [
            customerId, 
            year, 
            note.template_id || null, 
            note.note_number, 
            note.mapped_group_code || null,
            note.note_title || null,
            note.is_dynamic_table !== undefined ? note.is_dynamic_table : 1,
            note.is_visible, 
            note.custom_content
        ]);

        if (values.length > 0) {
            await db.query(
                `INSERT INTO agent_customer_report_notes 
                (customer_id, year, template_id, note_number, mapped_group_code, note_title, is_dynamic_table, is_visible, custom_content) 
                VALUES ?`,
                [values]
            );
        }

        res.json({ status: 'success', message: 'บันทึกหมายเหตุประกอบงบเรียบร้อยแล้ว' });
    } catch (error) {
        console.error('Error saving all notes:', error);
        res.status(500).json({ error: 'Failed to save notes' });
    }
});

// ==========================================
// 3. เพิ่มหมายเหตุแค่ "1 ข้อ" (จากการกด ➕ ในตาราง Sum Lead)
// ==========================================
router.post('/notes-config/:customerId/:year/add-single', async (req, res) => {
    try {
        const { customerId, year } = req.params;
        const { mapped_group_code, note_title } = req.body; 

        const [existing] = await db.query(
            `SELECT id FROM agent_customer_report_notes 
             WHERE customer_id = ? AND year = ? AND mapped_group_code = ?`,
            [customerId, year, mapped_group_code]
        );

        if (existing.length > 0) {
            return res.status(400).json({ status: 'error', message: 'หมวดบัญชีนี้ถูกเพิ่มเป็นหมายเหตุไปแล้ว' });
        }

        const [maxResult] = await db.query(
            `SELECT MAX(note_number) as max_note 
             FROM agent_customer_report_notes 
             WHERE customer_id = ? AND year = ?`,
            [customerId, year]
        );
        const nextNoteNumber = (maxResult[0].max_note || 0) + 1;

        const [template] = await db.query(
            `SELECT id FROM agent_financial_note_templates WHERE mapped_group_code = ? LIMIT 1`,
            [mapped_group_code]
        );
        const templateId = template.length > 0 ? template[0].id : null;

        await db.query(
            `INSERT INTO agent_customer_report_notes 
            (customer_id, year, template_id, note_number, mapped_group_code, note_title, is_dynamic_table, is_visible, custom_content) 
            VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?)`,
            [
                customerId, 
                year, 
                templateId, 
                nextNoteNumber, 
                mapped_group_code, 
                note_title, 
                `<p>ประกอบด้วย:</p>`
            ]
        );

        res.json({ 
            status: 'success', 
            message: `เพิ่มหมายเหตุข้อ ${nextNoteNumber} เรียบร้อยแล้ว`,
            note_number: nextNoteNumber 
        });

    } catch (error) {
        console.error('Error adding single note:', error);
        res.status(500).json({ error: 'Failed to add note' });
    }
});

router.get('/financial-statement/sheet/:sheetId', async (req, res) => {
  try {
    const { sheetId } = req.params;
    const { customerId, year } = req.query;
    // --- Helper: แผนที่คำแปล ---
    const CATEGORY_MAP = {
      'สินทรัพย์': 'Assets',
      'หนี้สิน': 'Liabilities',
      'ส่วนของผู้ถือหุ้น': 'Equity',
      'รายได้': 'Revenue',
      'ค่าใช้จ่าย': 'Expenses',
      'สินทรัพย์หมุนเวียน': 'Current Assets',
      'สินทรัพย์ไม่หมุนเวียน': 'Non-Current Assets',
      'หนี้สินหมุนเวียน': 'Current Liabilities',
      'หนี้สินไม่หมุนเวียน': 'Non-Current Liabilities',
      'ส่วนของผู้ถือหุ้น': 'Shareholders\' Equity',
      'หมุนเวียน': 'Current',
      'ไม่หมุนเวียน': 'Non-Current',
      'Uncategorized': 'Uncategorized'
    };

    const getDualLang = (text) => {
      const th = text || '';
      const en = CATEGORY_MAP[th] || th;
      return { th, en };
    };

    // ฟังก์ชันแปลงข้อความเป็นตัวเลข
    const parseAmount = (val) => {
      if (typeof val === 'number') return val;
      if (!val) return 0;
      return Number(val.toString().replace(/,/g, '')) || 0;
    };
    // ---------------------------

    // 1) หา file_id จาก sheetId ที่แนบมา
    const [sheetInfo] = await db.query(`SELECT file_id FROM excel_sheets WHERE id = ?`, [sheetId]);
    if (!sheetInfo.length) return res.status(404).json({ error: 'ไม่พบข้อมูล Sheet นี้' });
    const fileId = sheetInfo[0].file_id;

    // 2) หา Sheet ที่เป็นตัวต้นทาง (Lead Sheet) ของไฟล์นี้
    const [leadSheets] = await db.query(
      `SELECT id FROM excel_sheets WHERE file_id = ? AND UPPER(sheet_name) LIKE '%LEAD%' AND UPPER(sheet_name) != 'SUM LEAD' LIMIT 1`,
      [fileId]
    );
    if (!leadSheets.length) return res.status(404).json({ error: 'ไม่พบชีทที่ชื่อว่า Lead ในไฟล์นี้' });
    const leadSheetId = leadSheets[0].id;

    // 3) โหลด Master Mapping จาก account_groups เพื่อเอาโครงสร้าง หมวดหลัก/หมวดย่อย
    const [masterGroups] = await db.query(`SELECT group_code, group_name, category, sequence_type FROM account_groups`);
    const groupMasterMap = {};
    masterGroups.forEach(g => {
      groupMasterMap[g.group_code] = {
        main_category: g.category || 'Uncategorized',
        sub_category: g.sequence_type || 'General',
        group_name: g.group_name
      };
    });

    // 4) ดึงข้อมูลดิบทั้งหมดจากชีท Lead
    const [rows] = await db.query(`SELECT row_data FROM excel_rows WHERE sheet_id = ?`, [leadSheetId]);

    // 5) กระบวนการ Mapping และ Sum ข้อมูล (On-the-fly)
    const structure = {};

    rows.forEach(r => {
      let raw = {};
      try { 
        raw = typeof r.row_data === 'string' ? JSON.parse(r.row_data) : r.row_data; 
      } catch (e) { return; }

      // ค้นหา Key ต่างๆ แบบไม่สนตัวพิมพ์เล็กใหญ่ (Case Insensitive)
      const groupKey = Object.keys(raw).find(k => k.toUpperCase().trim() === 'GROUP');
      const pyFinalKey = Object.keys(raw).find(k => k.toUpperCase().includes('PY (FINAL)'));
      const pyKey = Object.keys(raw).find(k => k.toUpperCase() === 'PY' && !k.includes('FINAL'));
      const yp1Key = Object.keys(raw).find(k => k.toUpperCase() === 'YP1');
      const acctCodeKey = Object.keys(raw).find(k => k.toUpperCase().includes('ACCOUNT CODE'));
      const acctNameKey = Object.keys(raw).find(k => k.toUpperCase().includes('ACCOUNT NAME') && !k.toUpperCase().includes('(EN)'));

      let groupCode = raw[groupKey];
      if (!groupCode) return; // ถ้าบรรทัดไหนไม่มี Group ถือว่าไม่ใช่รายการจัดงบ ให้ข้ามไป
      groupCode = groupCode.toString().trim();

      const valPyFinal = parseAmount(raw[pyFinalKey]);
      const valPy = parseAmount(raw[pyKey]);
      const valYp1 = parseAmount(raw[yp1Key]);

      const amountCurrent = valPyFinal !== 0 ? valPyFinal : valPy;
      const amountPrev = valYp1;

      // ดึงข้อมูลหมวดหมู่จาก Master Map (ถ้าไม่มีในระบบ ให้ตกถัง Uncategorized)
      const masterInfo = groupMasterMap[groupCode] || { 
        main_category: 'Uncategorized', 
        sub_category: 'General', 
        group_name: raw[Object.keys(raw).find(k => k.toUpperCase() === 'GROUP NAME')] || groupCode 
      };

      const mainKey = masterInfo.main_category;
      const subKey = masterInfo.sub_category;

      // สร้างโครงสร้าง JSON หากยังไม่มี
      if (!structure[mainKey]) structure[mainKey] = {};
      if (!structure[mainKey][subKey]) structure[mainKey][subKey] = {};
      if (!structure[mainKey][subKey][groupCode]) {
        structure[mainKey][subKey][groupCode] = {
          code: groupCode,
          name: masterInfo.group_name,
          total_curr: 0,
          total_prev: 0,
          children: []
        };
      }

      // บวกยอดรวม (Sum) เข้าไปที่หัว Group
      structure[mainKey][subKey][groupCode].total_curr += amountCurrent;
      structure[mainKey][subKey][groupCode].total_prev += amountPrev;

      // เก็บรายละเอียดบัญชีย่อย (Sub-account Breakdown)
      structure[mainKey][subKey][groupCode].children.push({
        ...raw, // เก็บของเดิมไว้เผื่อใช้หน้าเว็บ
        code: raw[acctCodeKey] || '',
        name_th: raw[acctNameKey] || '',
        amount_current: amountCurrent,
        amount_prev: amountPrev
      });
    });

    // 🟢 2. เพิ่มโค้ดส่วนนี้: ดึงเลขหมายเหตุมาสร้างเป็น Map { 'A1.1': 4, 'A1.2': 5 }
    const noteMap = {};
    if (customerId && year) {
      const [notes] = await db.query(
        `SELECT mapped_group_code, note_number 
         FROM agent_customer_report_notes 
         WHERE customer_id = ? AND year = ? AND is_visible = 1`,
        [customerId, year]
      );
      notes.forEach(n => {
        if (n.mapped_group_code) {
          noteMap[n.mapped_group_code] = n.note_number;
        }
      });
    }
    // ----------------------------------------------------

    // 6) แปลงโครงสร้าง (Flatten) เพื่อส่งให้ Frontend หน้าตาเหมือนเดิม
    const displayRows = [];
    
    // ตั้งลำดับการเรียงให้ถูกต้องตามหลักบัญชี
    const MAIN_ORDER = ['สินทรัพย์', 'หนี้สิน', 'ส่วนของผู้ถือหุ้น', 'รายได้', 'ค่าใช้จ่าย', 'Uncategorized'];
    const SUB_ORDER = ['สินทรัพย์หมุนเวียน', 'สินทรัพย์ไม่หมุนเวียน', 'หนี้สินหมุนเวียน', 'หนี้สินไม่หมุนเวียน', 'ส่วนของผู้ถือหุ้น', 'General'];

    const sortedMainKeys = Object.keys(structure).sort((a, b) => {
      let idxA = MAIN_ORDER.indexOf(a); let idxB = MAIN_ORDER.indexOf(b);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });

    sortedMainKeys.forEach(mainCat => {
      const sortedSubKeys = Object.keys(structure[mainCat]).sort((a, b) => {
        let idxA = SUB_ORDER.indexOf(a); let idxB = SUB_ORDER.indexOf(b);
        return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
      });

      sortedSubKeys.forEach(subCat => {
        // แทรกลงบรรทัด Sub Header
        if (subCat !== 'General' && subCat !== '') {
          const subLang = getDualLang(subCat);
          displayRows.push({ 
            type: 'header_sub', 
            label_th: subLang.th, 
            label_en: subLang.en,
            label: subLang.th 
          });
        }

        // เรียงรหัสบัญชี เช่น A1.1 -> A1.2
        const groups = Object.values(structure[mainCat][subCat]).sort((a, b) => a.code.localeCompare(b.code));

        groups.forEach(group => {
          // จะแสดงผลก็ต่อเมื่อ Group นั้นมียอดเงิน หรือ มีรายการย่อย
          if (group.total_curr !== 0 || group.total_prev !== 0 || group.children.length > 0) {
            displayRows.push({
              type: 'group_row',
              code: group.code,
              label_th: group.name,
              // label_en: group.name,
              // 🟢 3. เพิ่มบรรทัดนี้: ถ้าหาเจอใน noteMap ให้ใส่เลขข้อ ถ้าไม่เจอให้เป็น null
              note_number: noteMap[group.code] || null,
              // ----------------------------------------------------
              amount_current: group.total_curr,
              amount_prev: group.total_prev,
              main_category_th: getDualLang(mainCat).th,
              // main_category_en: getDualLang(mainCat).en,
              sub_category_th: getDualLang(subCat).th,
              // sub_category_en: getDualLang(subCat).en,
              has_children: group.children.length > 0,
              items: group.children 
            });
          }
        });
      });
    });

    return res.json({
      meta: { 
        sheet_id: Number(sheetId), 
        file_id: fileId, 
        lead_sheet_id: leadSheetId,
        mode: "Dynamic Grouping"
      },
      display: { rows: displayRows }
    });

  } catch (err) {
    console.error("Sum Lead Error:", err);
    res.status(500).json({ error: err.message });
  }
});

// router.get('/financial-statement/sheet/:sheetId', async (req, res) => {
//   try {
//     const { sheetId } = req.params;

//     // --- Helper: แผนที่คำแปล ---
//     const CATEGORY_MAP = {
//       // Main Categories
//       'สินทรัพย์': 'Assets',
//       'หนี้สิน': 'Liabilities',
//       'ส่วนของผู้ถือหุ้น': 'Equity',
//       'รายได้': 'Revenue',
//       'ค่าใช้จ่าย': 'Expenses',
      
//       // Sub Categories
//       'สินทรัพย์หมุนเวียน': 'Current Assets',
//       'สินทรัพย์ไม่หมุนเวียน': 'Non-Current Assets',
//       'หนี้สินหมุนเวียน': 'Current Liabilities',
//       'หนี้สินไม่หมุนเวียน': 'Non-Current Liabilities',
//       'ส่วนของผู้ถือหุ้น': 'Shareholders\' Equity',
//       'หมุนเวียน': 'Current',
//       'ไม่หมุนเวียน': 'Non-Current'
//     };

//     const getDualLang = (text) => {
//       const th = text || '';
//       const en = CATEGORY_MAP[th] || th; // ถ้าไม่มีใน map ให้ใช้ค่าเดิม
//       return { th, en };
//     };
//     // ---------------------------

//     // 1) หา batch_id, file_id
//     const [batchRows] = await db.query(
//       `SELECT b.batch_id, s.file_id
//        FROM lead_group_batch b
//        JOIN excel_sheets s ON b.excel_sheet_id = s.id
//        WHERE b.excel_sheet_id = ?
//        ORDER BY b.batch_id DESC LIMIT 1`,
//       [sheetId]
//     );

//     if (batchRows.length === 0) {
//       return res.status(404).json({ error: 'Batch not found' });
//     }
//     const { batch_id, file_id } = batchRows[0];

//     // 2) หา lead_sheet_id
//     const [leadSheetRows] = await db.query(
//       `SELECT id FROM excel_sheets WHERE file_id = ? AND sheet_name = 'Lead' LIMIT 1`,
//       [file_id]
//     );
//     const leadSheetId = leadSheetRows.length > 0 ? leadSheetRows[0].id : null;

//     // 3) Query Data
//     let sql = `
//       SELECT
//         f.main_category,
//         f.sub_category,
//         f.group_code   AS parent_code,
//         f.group_name   AS parent_name,
//         COALESCE(f.amount_current, 0) AS parent_total_curr,
//         COALESCE(f.amount_prev, 0)    AS parent_total_prev,
//         er.row_data    AS raw_json
//       FROM financial_statement_items f
//     `;

//     if (leadSheetId) {
//       sql += `
//         LEFT JOIN excel_rows er
//           ON er.sheet_id = ${leadSheetId}
//           AND JSON_UNQUOTE(JSON_EXTRACT(er.row_data, '$.Group')) = f.group_code
//       `;
//     }

//     sql += `
//       WHERE f.batch_id = ?
//       ORDER BY 
//         f.main_category DESC,
//         f.sub_category ASC,
//         f.group_code ASC
//     `;

//     const [rows] = await db.query(sql, [batch_id]);

//     // 4) Structure Data
//     const structure = {};

//     rows.forEach(r => {
//       const mainKey = r.main_category || 'Uncategorized';
//       const subKey = r.sub_category || 'General';
//       const groupKey = r.parent_code;

//       if (!structure[mainKey]) structure[mainKey] = {};
//       if (!structure[mainKey][subKey]) structure[mainKey][subKey] = {};

//       // Group Node
//       if (!structure[mainKey][subKey][groupKey]) {
//         structure[mainKey][subKey][groupKey] = {
//           code: r.parent_code,
//           name: r.parent_name,
//           total_curr: Number(r.parent_total_curr),
//           total_prev: Number(r.parent_total_prev),
//           children: []
//         };
//       }

//       // Child Item
//       if (r.raw_json) {
//         let raw = {};
//         try { raw = typeof r.raw_json === 'string' ? JSON.parse(r.raw_json) : r.raw_json; } catch (e) {}

//         const valPyFinal = typeof raw['PY (Final)'] === 'number' ? raw['PY (Final)'] : Number((raw['PY (Final)'] || '').toString().replace(/,/g, '')) || 0;
//         const valPy = typeof raw['PY'] === 'number' ? raw['PY'] : Number((raw['PY'] || '').toString().replace(/,/g, '')) || 0;
//         const valYp1 = typeof raw['YP1'] === 'number' ? raw['YP1'] : Number((raw['YP1'] || '').toString().replace(/,/g, '')) || 0;

//         structure[mainKey][subKey][groupKey].children.push({
//           ...raw,
//           code: raw['Account code'] || '',
//           name_th: raw['Account name'] || '', // เก็บชื่อไทย
//           name_en: raw['Account name (EN)'] || raw['Account name'] || '', // ถ้ามีฟิลด์ชื่ออังกฤษก็ดึงมาใช้
//           amount_current: valPyFinal !== 0 ? valPyFinal : valPy,
//           amount_prev: valYp1
//         });
//       }
//     });

//     // 5) Flatten for Display (with Dual Language)
//     const displayRows = [];

//     Object.keys(structure).forEach(mainCat => {
//       // (Optional) Main Header ถ้าต้องการ
//       // const mainLang = getDualLang(mainCat);
//       // displayRows.push({ type: 'header_main', label_th: mainLang.th, label_en: mainLang.en });

//       Object.keys(structure[mainCat]).forEach(subCat => {
//         // Sub Header
//         if (subCat !== 'General' && subCat !== '') {
//           const subLang = getDualLang(subCat);
//           displayRows.push({ 
//             type: 'header_sub', 
//             label_th: subLang.th, 
//             label_en: subLang.en,
//             label: subLang.th // fallback
//           });
//         }

//         const groups = structure[mainCat][subCat];
//         Object.values(groups).forEach(group => {
//           const hasChildren = group.children.length > 0;
//           const hasValue = group.total_curr !== 0 || group.total_prev !== 0;

//           if (hasValue || hasChildren) {
//             // Group Row (Sum Lead)
//             // หมายเหตุ: Group Name ปกติใน DB มักเป็นภาษาไทย ถ้ามีอังกฤษใน DB ต้องดึงมาคู่กัน
//             // สมมติว่าใน DB เก็บแค่ group_name ภาษาไทย
//             const groupNameTh = group.name;
//             const groupNameEn = group.name; // หรือ map เอาถ้ามี Logic แปล

//             displayRows.push({
//               type: 'group_row',
//               code: group.code,
//               label_th: groupNameTh,
//               label_en: groupNameEn,
//               amount_current: group.total_curr,
//               amount_prev: group.total_prev,
//               main_category_th: getDualLang(mainCat).th,
//               main_category_en: getDualLang(mainCat).en,
//               sub_category_th: getDualLang(subCat).th,
//               sub_category_en: getDualLang(subCat).en,
//               has_children: hasChildren,
//               items: group.children 
//             });
//           }
//         });
//       });
//     });

//     return res.json({
//       meta: { sheet_id: Number(sheetId), batch_id, lead_sheet_id: leadSheetId },
//       display: { rows: displayRows }
//     });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: err.message });
//   }
// });


module.exports = router;
