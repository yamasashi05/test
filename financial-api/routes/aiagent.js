  "use strict";

const express = require("express");
const router = express.Router();

const pool = require("../db");
const db = pool.promise();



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

// ==========================================
// 1. ดึงข้อมูลมาโชว์ (GET)
// ==========================================
router.get('/notes-config/:customerId/:year', async (req, res) => {
    try {
        const { customerId, year } = req.params;

        // 🟢 1. เติม .promise() ตรงนี้
        const [existingNotes] = await db.promise().query(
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

        if (existingNotes && existingNotes.length > 0) {
            return res.json({ status: 'success', data: existingNotes });
        }

        // 🟢 2. เติม .promise() ตรงนี้ด้วย
        const [templates] = await db.promise().query(`SELECT * FROM agent_financial_note_templates ORDER BY default_order ASC`);
        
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
    
    // 🟢 1. รับค่า customerId และ year จาก Query
    const { customerId, year } = req.query; 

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

    const parseAmount = (val) => {
      if (typeof val === 'number') return val;
      if (!val) return 0;
      return Number(val.toString().replace(/,/g, '')) || 0;
    };

    // 🟢 2. ดึงข้อมูลบริษัท
    let companyInfo = {};
    if (customerId) {
        // ใช้ db.promise().query เสมอเพื่อความชัวร์
        const [customers] = await db.query(`SELECT * FROM customers WHERE id = ?`, [customerId]);
        if (customers && customers.length > 0) {
            companyInfo = customers[0]; 
        }
    }

    // 🟢 3. ดึงข้อมูลหมายเหตุ
    const noteMap = {};
    if (customerId && year) {
        const [notes] = await db.query(
            `SELECT mapped_group_code, note_number, custom_content 
             FROM agent_customer_report_notes 
             WHERE customer_id = ? AND year = ? AND is_visible = 1`,
            [customerId, year]
        );
        if (notes && notes.length > 0) {
            notes.forEach(n => {
                if (n.mapped_group_code) {
                    noteMap[n.mapped_group_code] = {
                        number: n.note_number,
                        content: n.custom_content 
                    };
                }
            });
        }
    }

    // 4) หา file_id จาก sheetId
    const [sheetInfo] = await db.query(`SELECT file_id FROM excel_sheets WHERE id = ?`, [sheetId]);
    if (!sheetInfo || sheetInfo.length === 0) return res.status(404).json({ error: 'ไม่พบข้อมูล Sheet นี้' });
    const fileId = sheetInfo[0].file_id;

    // 5) หา Sheet Lead
    const [leadSheets] = await db.query(
      `SELECT id FROM excel_sheets WHERE file_id = ? AND UPPER(sheet_name) LIKE '%LEAD%' AND UPPER(sheet_name) != 'SUM LEAD' LIMIT 1`,
      [fileId]
    );
    if (!leadSheets || leadSheets.length === 0) return res.status(404).json({ error: 'ไม่พบชีทที่ชื่อว่า Lead ในไฟล์นี้' });
    const leadSheetId = leadSheets[0].id;

    // 6) โหลด Master Mapping
    const [masterGroups] = await db.query(`SELECT group_code, group_name, category, sequence_type FROM account_groups`);
    const groupMasterMap = {};
    if (masterGroups) {
        masterGroups.forEach(g => {
          groupMasterMap[g.group_code] = {
            main_category: g.category || 'Uncategorized',
            sub_category: g.sequence_type || 'General',
            group_name: g.group_name
          };
        });
    }

    // 7) ดึงข้อมูลดิบทั้งหมดจากชีท Lead
    const [rows] = await db.query(`SELECT row_data FROM excel_rows WHERE sheet_id = ?`, [leadSheetId]);

    // 8) กระบวนการ Mapping และ Sum ข้อมูล (On-the-fly)
    const structure = {};

    if (rows) {
        rows.forEach(r => {
          let raw = {};
          try { raw = typeof r.row_data === 'string' ? JSON.parse(r.row_data) : r.row_data; } 
          catch (e) { return; }

          const groupKey = Object.keys(raw).find(k => k.toUpperCase().trim() === 'GROUP');
          const pyFinalKey = Object.keys(raw).find(k => k.toUpperCase().includes('PY (FINAL)'));
          const pyKey = Object.keys(raw).find(k => k.toUpperCase() === 'PY' && !k.includes('FINAL'));
          const yp1Key = Object.keys(raw).find(k => k.toUpperCase() === 'YP1');
          const acctCodeKey = Object.keys(raw).find(k => k.toUpperCase().includes('ACCOUNT CODE'));
          const acctNameKey = Object.keys(raw).find(k => k.toUpperCase().includes('ACCOUNT NAME') && !k.toUpperCase().includes('(EN)'));

          let groupCode = raw[groupKey];
          if (!groupCode) return;
          groupCode = groupCode.toString().trim();

          const valPyFinal = parseAmount(raw[pyFinalKey]);
          const valPy = parseAmount(raw[pyKey]);
          const valYp1 = parseAmount(raw[yp1Key]);

          const amountCurrent = valPyFinal !== 0 ? valPyFinal : valPy;
          const amountPrev = valYp1;

          const masterInfo = groupMasterMap[groupCode] || { 
            main_category: 'Uncategorized', 
            sub_category: 'General', 
            group_name: raw[Object.keys(raw).find(k => k.toUpperCase() === 'GROUP NAME')] || groupCode 
          };

          const mainKey = masterInfo.main_category;
          const subKey = masterInfo.sub_category;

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

          structure[mainKey][subKey][groupCode].total_curr += amountCurrent;
          structure[mainKey][subKey][groupCode].total_prev += amountPrev;

          structure[mainKey][subKey][groupCode].children.push({
            ...raw, 
            code: raw[acctCodeKey] || '',
            name_th: raw[acctNameKey] || '',
            amount_current: amountCurrent,
            amount_prev: amountPrev
          });
        });
    }

    // 9) แปลงโครงสร้าง (Flatten) และแนบเลขหมายเหตุ
    const displayRows = [];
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
        if (subCat !== 'General' && subCat !== '') {
          const subLang = getDualLang(subCat);
          displayRows.push({ 
            type: 'header_sub', 
            label_th: subLang.th, 
            label_en: subLang.en,
            label: subLang.th 
          });
        }

        const groups = Object.values(structure[mainCat][subCat]).sort((a, b) => a.code.localeCompare(b.code));

        groups.forEach(group => {
          if (group.total_curr !== 0 || group.total_prev !== 0 || group.children.length > 0) {
            
            const noteData = noteMap[group.code] || {};

            displayRows.push({
              type: 'group_row',
              code: group.code,
              label_th: group.name,
              label_en: group.name,

              note_number: noteData.number || null,
              note_content: noteData.content || null,

              amount_current: group.total_curr,
              amount_prev: group.total_prev,
              main_category_th: getDualLang(mainCat).th,
              main_category_en: getDualLang(mainCat).en,
              sub_category_th: getDualLang(subCat).th,
              sub_category_en: getDualLang(subCat).en,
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
        mode: "Dynamic Grouping",
        year: year || null,
        company: companyInfo 
      },
      display: { rows: displayRows }
    });

  } catch (err) {
    console.error("Sum Lead Error:", err);
    res.status(500).json({ error: err.message });
  }
});



module.exports = router;
