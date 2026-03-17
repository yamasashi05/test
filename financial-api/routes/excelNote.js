const express = require("express");
const router = express.Router();

const pool = require("../db");
const db = pool.promise();

function safeJsonParse(v) {
  if (typeof v !== "string") return v;
  try {
    return JSON.parse(v);
  } catch {
    return v;
  }
}

function normalizeNote(note) {
  return {
    ...note,
    table_headers: safeJsonParse(note.table_headers),
    table_rows: safeJsonParse(note.table_rows),
  };
}

router.post("/:customerId/:year/add-multiple", async (req, res) => {
  try {
    const { customerId, year } = req.params;
    const { notes } = req.body; // รับค่ามาเป็น Array เช่น [{ mapped_group_code: '11', note_title: 'เงินสด' }, ...]

    // 1. ตรวจสอบว่ามีข้อมูลส่งมาหรือไม่
    if (!notes || !Array.isArray(notes) || notes.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "กรุณาส่งข้อมูลหมายเหตุที่ต้องการเพิ่ม",
      });
    }

    // 2. ดึงข้อมูล mapped_group_code ที่มีอยู่แล้วในปีนั้นๆ เพื่อป้องกันการเพิ่มซ้ำ
    const [existingNotes] = await db.query(
      `SELECT mapped_group_code FROM agent_customer_report_notes 
             WHERE customer_id = ? AND year = ?`,
      [customerId, year],
    );
    const existingCodes = new Set(
      existingNotes.map((n) => n.mapped_group_code),
    );

    // 3. กรองเฉพาะรายการที่ยังไม่เคยมีในฐานข้อมูล
    const notesToAdd = notes.filter(
      (n) => !existingCodes.has(n.mapped_group_code),
    );

    if (notesToAdd.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "หมวดบัญชีที่ส่งมาถูกเพิ่มเป็นหมายเหตุไปหมดแล้ว",
      });
    }

    // 4. หาหมายเลข Note ล่าสุด (MAX note_number)
    const [maxResult] = await db.query(
      `SELECT MAX(note_number) as max_note 
             FROM agent_customer_report_notes 
             WHERE customer_id = ? AND year = ?`,
      [customerId, year],
    );
    let currentNoteNumber = maxResult[0].max_note || 0;

    // 5. ดึง Template ID ของทุกหมวดบัญชีที่ต้องการเพิ่มในรอบเดียว
    const codesToAdd = notesToAdd.map((n) => n.mapped_group_code);
    const [templates] = await db.query(
      `SELECT id, mapped_group_code FROM agent_financial_note_templates 
             WHERE mapped_group_code IN (?)`,
      [codesToAdd],
    );
    // สร้าง Map เพื่อให้ดึง Template ID มาใช้ง่ายๆ
    const templateMap = {};
    templates.forEach((t) => {
      templateMap[t.mapped_group_code] = t.id;
    });

    // 6. เตรียมข้อมูลแบบ Array of Arrays สำหรับ Bulk Insert
    const values = notesToAdd.map((note) => {
      currentNoteNumber += 1; // รันเลข Note ต่อจากของเดิม
      return [
        customerId,
        year,
        templateMap[note.mapped_group_code] || null, // ถ้ามี Template ก็ใส่ id ถ้าไม่มีก็ null
        currentNoteNumber,
        note.mapped_group_code,
        note.note_title,
        1, // is_dynamic_table
        1, // is_visible
        `<p>ประกอบด้วย:</p>`, // custom_content
      ];
    });

    // 7. บันทึกข้อมูลทั้งหมดลงฐานข้อมูล (Bulk Insert)
    await db.query(
      `INSERT INTO agent_customer_report_notes 
            (customer_id, year, template_id, note_number, mapped_group_code, note_title, is_dynamic_table, is_visible, custom_content) 
            VALUES ?`,
      [values],
    );

    res.json({
      status: "success",
      message: `เพิ่มหมายเหตุใหม่จำนวน ${notesToAdd.length} ข้อ เรียบร้อยแล้ว`,
      added_count: notesToAdd.length,
    });
  } catch (error) {
    console.error("Error adding multiple notes:", error);
    res.status(500).json({ error: "Failed to add multiple notes" });
  }
});

router.get("/financial-statement/sheet/:sheetId", async (req, res) => {
  try {
    const { sheetId } = req.params;
    const { customerId, year } = req.query;

    // --- Helper: แผนที่คำแปล ---
    const CATEGORY_MAP = {
      สินทรัพย์: "Assets",
      หนี้สิน: "Liabilities",
      ส่วนของผู้ถือหุ้น: "Equity",
      รายได้: "Revenue",
      ค่าใช้จ่าย: "Expenses",
      สินทรัพย์หมุนเวียน: "Current Assets",
      สินทรัพย์ไม่หมุนเวียน: "Non-Current Assets",
      หนี้สินหมุนเวียน: "Current Liabilities",
      หนี้สินไม่หมุนเวียน: "Non-Current Liabilities",
      ส่วนของผู้ถือหุ้น: "Shareholders' Equity",
      หมุนเวียน: "Current",
      ไม่หมุนเวียน: "Non-Current",
      Uncategorized: "Uncategorized",
    };

    const getDualLang = (text) => {
      const th = text || "";
      const en = CATEGORY_MAP[th] || th;
      return { th, en };
    };

    // ฟังก์ชันแปลงข้อความเป็นตัวเลข
    const parseAmount = (val) => {
      if (typeof val === "number") return val;
      if (!val) return 0;
      return Number(val.toString().replace(/,/g, "")) || 0;
    };
    // ---------------------------

    // 1) หา file_id และ company_id โดย JOIN กับตาราง excel_files
    const [sheetInfo] = await db.query(
      `SELECT s.file_id, f.company_id 
       FROM excel_sheets s
       JOIN excel_files f ON s.file_id = f.id
       WHERE s.id = ?`,
      [sheetId]
    );

    if (!sheetInfo.length) {
      return res.status(404).json({ error: "ไม่พบข้อมูล Sheet นี้" });
    }

    const fileId = sheetInfo[0].file_id;
    const companyId = sheetInfo[0].company_id;

    // 2) หา Sheet ที่เป็นตัวต้นทาง (Lead Sheet) ของไฟล์นี้
    const [leadSheets] = await db.query(
      `SELECT id FROM excel_sheets WHERE file_id = ? AND UPPER(sheet_name) LIKE '%LEAD%' AND UPPER(sheet_name) != 'SUM LEAD' LIMIT 1`,
      [fileId],
    );

    if (!leadSheets.length) {
      return res.status(404).json({ error: "ไม่พบชีทที่ชื่อว่า Lead ในไฟล์นี้" });
    }
    const leadSheetId = leadSheets[0].id;

    // 2.1) ดึงข้อมูลบริษัทลูกค้า (Customer)
    let companyData = {};
    if (companyId) {
      const [customers] = await db.query(
        `SELECT * FROM customers WHERE id = ?`,
        [companyId]
      );
      if (customers.length) {
        companyData = customers[0];
      }
    }

    // 🟢 NEW: 2.2) ดึงข้อมูลหน้าปกและผู้สอบบัญชี (Document Cover & SME Company)
    let documentCover = {};
    let smeCompanyData = {};

    // ค้นหาการตั้งค่าหน้าปกด้วย excel_file_id (fileId)
    const [coverSettings] = await db.query(
      `SELECT * FROM document_cover_settings WHERE excel_file_id = ? LIMIT 1`,
      [fileId]
    );

    if (coverSettings.length > 0) {
      documentCover = coverSettings[0];
      const smeCompanyId = documentCover.sme_company_id;

      // ถ้ายืนยันว่ามี sme_company_id ให้ไปดึงข้อมูลบริษัทผู้สอบบัญชีต่อ
      if (smeCompanyId) {
        const [smeResult] = await db.query(
          `SELECT * FROM sme_company WHERE id = ? LIMIT 1`,
          [smeCompanyId]
        );
        if (smeResult.length > 0) {
          smeCompanyData = smeResult[0];
        }
      }
    }

    // 3) โหลด Master Mapping จาก account_groups เพื่อเอาโครงสร้าง หมวดหลัก/หมวดย่อย
    const [masterGroups] = await db.query(
      `SELECT group_code, group_name, category, sequence_type FROM account_groups`,
    );
    const groupMasterMap = {};
    masterGroups.forEach((g) => {
      groupMasterMap[g.group_code] = {
        main_category: g.category || "Uncategorized",
        sub_category: g.sequence_type || "General",
        group_name: g.group_name,
      };
    });

    // 4) ดึงข้อมูลดิบทั้งหมดจากชีท Lead
    const [rows] = await db.query(
      `SELECT row_data FROM excel_rows WHERE sheet_id = ?`,
      [leadSheetId],
    );

    // 5) กระบวนการ Mapping และ Sum ข้อมูล (On-the-fly)
    const structure = {};

    rows.forEach((r) => {
      let raw = {};
      try {
        raw = typeof r.row_data === "string" ? JSON.parse(r.row_data) : r.row_data;
      } catch (e) {
        return;
      }

      // ค้นหา Key ต่างๆ แบบไม่สนตัวพิมพ์เล็กใหญ่ (Case Insensitive)
      const groupKey = Object.keys(raw).find((k) => k.toUpperCase().trim() === "GROUP");
      const pyFinalKey = Object.keys(raw).find((k) => k.toUpperCase().includes("PY (FINAL)"));
      const pyKey = Object.keys(raw).find((k) => k.toUpperCase() === "PY" && !k.includes("FINAL"));
      const yp1Key = Object.keys(raw).find((k) => k.toUpperCase() === "YP1");
      const acctCodeKey = Object.keys(raw).find((k) => k.toUpperCase().includes("ACCOUNT CODE"));
      const acctNameKey = Object.keys(raw).find((k) => k.toUpperCase().includes("ACCOUNT NAME") && !k.toUpperCase().includes("(EN)"));

      let groupCode = raw[groupKey];
      if (!groupCode) return; 
      groupCode = groupCode.toString().trim();

      const valPyFinal = parseAmount(raw[pyFinalKey]);
      const valPy = parseAmount(raw[pyKey]);
      const valYp1 = parseAmount(raw[yp1Key]);

      const amountCurrent = valPyFinal !== 0 ? valPyFinal : valPy;
      const amountPrev = valYp1;

      // ดึงข้อมูลหมวดหมู่จาก Master Map
      const masterInfo = groupMasterMap[groupCode] || {
        main_category: "Uncategorized",
        sub_category: "General",
        group_name: raw[Object.keys(raw).find((k) => k.toUpperCase() === "GROUP NAME")] || groupCode,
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
          children: [],
        };
      }

      structure[mainKey][subKey][groupCode].total_curr += amountCurrent;
      structure[mainKey][subKey][groupCode].total_prev += amountPrev;

      structure[mainKey][subKey][groupCode].children.push({
        ...raw, 
        code: raw[acctCodeKey] || "",
        name_th: raw[acctNameKey] || "",
        amount_current: amountCurrent,
        amount_prev: amountPrev,
      });
    });

    const noteMap = {};
    if (customerId && year) {
      const [notes] = await db.query(
        `SELECT mapped_group_code, note_number 
         FROM agent_customer_report_notes 
         WHERE customer_id = ? AND year = ? AND is_visible = 1`,
        [customerId, year],
      );
      notes.forEach((n) => {
        if (n.mapped_group_code) {
          noteMap[n.mapped_group_code] = n.note_number;
        }
      });
    }

    // 6) แปลงโครงสร้าง (Flatten) เพื่อส่งให้ Frontend 
    const displayRows = [];

    const MAIN_ORDER = ["สินทรัพย์", "หนี้สิน", "ส่วนของผู้ถือหุ้น", "รายได้", "ค่าใช้จ่าย", "Uncategorized"];
    const SUB_ORDER = ["สินทรัพย์หมุนเวียน", "สินทรัพย์ไม่หมุนเวียน", "หนี้สินหมุนเวียน", "หนี้สินไม่หมุนเวียน", "ส่วนของผู้ถือหุ้น", "General"];

    const sortedMainKeys = Object.keys(structure).sort((a, b) => {
      let idxA = MAIN_ORDER.indexOf(a);
      let idxB = MAIN_ORDER.indexOf(b);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });

    sortedMainKeys.forEach((mainCat) => {
      const sortedSubKeys = Object.keys(structure[mainCat]).sort((a, b) => {
        let idxA = SUB_ORDER.indexOf(a);
        let idxB = SUB_ORDER.indexOf(b);
        return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
      });

      sortedSubKeys.forEach((subCat) => {
        if (subCat !== "General" && subCat !== "") {
          const subLang = getDualLang(subCat);
          displayRows.push({
            type: "header_sub",
            label_th: subLang.th,
            label_en: subLang.en,
            label: subLang.th,
          });
        }

        const groups = Object.values(structure[mainCat][subCat]).sort((a, b) => a.code.localeCompare(b.code));

        groups.forEach((group) => {
          if (group.total_curr !== 0 || group.total_prev !== 0 || group.children.length > 0) {
            displayRows.push({
              type: "group_row",
              code: group.code,
              label_th: group.name,
              note_number: noteMap[group.code] || null,
              amount_current: group.total_curr,
              amount_prev: group.total_prev,
              main_category_th: getDualLang(mainCat).th,
              sub_category_th: getDualLang(subCat).th,
              has_children: group.children.length > 0,
              items: group.children,
            });
          }
        });
      });
    });

    const groupRows = displayRows.filter((r) => r.type === "group_row");
    const assets = groupRows.filter((r) => r.main_category_th === "สินทรัพย์");
    const liabilities = groupRows.filter((r) => r.main_category_th === "หนี้สิน");
    const equity = groupRows.filter((r) => r.main_category_th === "ส่วนของผู้ถือหุ้น");

    // 7) ส่งข้อมูลทั้งหมดกลับไปที่ Frontend
    return res.json({
      meta: {
        sheet_id: Number(sheetId),
        file_id: fileId,
        company_id: companyId,
        lead_sheet_id: leadSheetId,
        mode: "Dynamic Grouping",
        company: companyData, 
        company_name: companyData.company_name || companyData.name || null,
        director1_name: companyData.director1_name || null,
        director2_name: companyData.director2_name || null,
      },
      document_cover: documentCover, // 🟢 ข้อมูลจากตาราง document_cover_settings
      sme_company: smeCompanyData,   // 🟢 ข้อมูลจากตาราง sme_company
      assets,
      liabilities,
      equity,
      display: { rows: displayRows },
    });
  } catch (err) {
    console.error("Sum Lead Error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 1) ดึง "หมายเหตุทั้งหมด" ของบริษัท/ปี/ไฟล์
// GET /api/note-config/:companyId/:year/:fileId
// ==========================================
// GET list ทั้งไฟล์
router.get("/:companyId/:year/:fileId", async (req, res) => {
  try {
    const { companyId, year, fileId } = req.params;

    const [notes] = await db.query(
      `SELECT * FROM company_financial_notes
       WHERE company_id = ? AND financial_year = ? AND file_id = ?
       ORDER BY note_number ASC`,
      [companyId, year, fileId],
    );

    if (!notes.length) {
      return res
        .status(404)
        .json({ status: "error", message: "ไม่พบข้อมูลหมายเหตุสำหรับไฟล์นี้" });
    }

    const parsed = notes.map((n) => {
      let headers = n.table_headers;
      let rows = n.table_rows;
      if (typeof headers === "string") {
        try {
          headers = JSON.parse(headers);
        } catch {}
      }
      if (typeof rows === "string") {
        try {
          rows = JSON.parse(rows);
        } catch {}
      }
      return { ...n, table_headers: headers, table_rows: rows };
    });

    res.json({ status: "success", data: parsed });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ status: "error", message: "Failed to fetch financial notes" });
  }
});

// GET note เดียวด้วย noteId (optional แต่มีไว้ดี)
router.get("/notes-config/:companyId/:year/:fileId/:noteId",
  async (req, res) => {
    try {
      const { companyId, year, fileId, noteId } = req.params;

      const [rows] = await db.query(
        `SELECT * FROM company_financial_notes
       WHERE id = ? AND company_id = ? AND financial_year = ? AND file_id = ?
       LIMIT 1`,
        [noteId, companyId, year, fileId],
      );

      if (rows.length === 0) {
        return res
          .status(404)
          .json({ status: "error", message: "ไม่พบข้อมูลหมายเหตุนี้" });
      }

      const note = rows[0];
      if (typeof note.table_headers === "string") {
        try {
          note.table_headers = JSON.parse(note.table_headers);
        } catch {}
      }
      if (typeof note.table_rows === "string") {
        try {
          note.table_rows = JSON.parse(note.table_rows);
        } catch {}
      }

      res.json({ status: "success", data: note });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error: "Failed to fetch financial note" });
    }
  },
);

// PUT update note เดียวด้วย noteId
router.put("/:companyId/:year/:fileId/:noteId", async (req, res) => {
  try {
    const { companyId, year, fileId, noteId } = req.params;
    const {
      note_title,
      note_type,
      description_top,
      description_bottom,
      table_headers,
      table_rows,
    } = req.body;

    const [result] = await db.query(
      `UPDATE company_financial_notes
       SET note_title = ?, note_type = ?, description_top = ?, description_bottom = ?,
           table_headers = ?, table_rows = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND company_id = ? AND financial_year = ? AND file_id = ?`,
      [
        note_title,
        note_type,
        description_top || null,
        description_bottom || null,
        JSON.stringify(table_headers),
        JSON.stringify(table_rows),
        noteId,
        companyId,
        year,
        fileId,
      ],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        status: "error",
        message: "อัปเดตไม่สำเร็จ (ไม่พบข้อมูลหมายเหตุนี้ในระบบ)",
      });
    }

    res.json({
      status: "success",
      message: "บันทึกการแก้ไขหมายเหตุเรียบร้อยแล้ว",
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to update financial note" });
  }
});

// ==========================================
// 2) ดึง "หมายเหตุ 1 รายการ" ด้วย noteId (ไม่ใช้ groupCode)
// GET /api/note-config/:companyId/:year/:fileId/note/:noteId
// ==========================================
router.get("/:companyId/:year/:fileId/note/:noteId", async (req, res) => {
  try {
    const { companyId, year, fileId, noteId } = req.params;

    const [rows] = await db.query(
      `SELECT * FROM company_financial_notes
       WHERE id = ? AND company_id = ? AND financial_year = ? AND file_id = ?
       LIMIT 1`,
      [noteId, companyId, year, fileId],
    );

    if (!rows || rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "ไม่พบข้อมูลหมายเหตุนี้ในระบบ",
      });
    }

    return res.json({
      status: "success",
      data: normalizeNote(rows[0]),
    });
  } catch (error) {
    console.error("Error fetching note:", error);
    return res
      .status(500)
      .json({ status: "error", message: "Failed to fetch financial note" });
  }
});

// ==========================================
// 3) อัปเดต "หมายเหตุ 1 รายการ" ด้วย noteId (ไม่ใช้ groupCode)
// PUT /api/note-config/:companyId/:year/:fileId/note/:noteId
// ==========================================
router.put("/:companyId/:year/:fileId/:noteId", async (req, res) => {
  try {
    const { companyId, year, fileId, noteId } = req.params;
    const {
      note_title,
      note_type,
      description_top,
      description_bottom,
      table_headers,
      table_rows,
    } = req.body;

    const [result] = await db.query(
      `UPDATE company_financial_notes SET
         note_title = ?,
         note_type = ?,
         description_top = ?,
         description_bottom = ?,
         table_headers = ?,
         table_rows = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND company_id = ? AND financial_year = ? AND file_id = ?`,
      [
        note_title,
        note_type,
        description_top || null,
        description_bottom || null,
        JSON.stringify(table_headers ?? []),
        JSON.stringify(table_rows ?? []),
        noteId,
        companyId,
        year,
        fileId,
      ],
    );

    if (!result.affectedRows) {
      return res.status(404).json({
        status: "error",
        message: "อัปเดตไม่สำเร็จ (ไม่พบหมายเหตุนี้)",
      });
    }

    res.json({
      status: "success",
      message: "บันทึกการแก้ไขหมายเหตุเรียบร้อยแล้ว",
    });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ status: "error", message: "Failed to update financial note" });
  }
});

// GET /api/note-config/pdf-notes/:companyId/:year/:fileId
router.get("/pdf-notes/:companyId/:year/:fileId", async (req, res) => {
  try {
    const { companyId, year, fileId } = req.params;

    const [notes] = await db.query(
      `SELECT * FROM company_financial_notes 
       WHERE company_id = ? AND financial_year = ? AND file_id = ?
       ORDER BY note_number ASC`,
      [companyId, year, fileId]
    );

    // Parse JSON กลับเป็น Array/Object เพื่อให้ Frontend / PDF Generator ใช้ง่าย
    const parsedNotes = notes.map((n) => {
      let headers = n.table_headers;
      let rows = n.table_rows;
      if (typeof headers === "string") { try { headers = JSON.parse(headers); } catch {} }
      if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch {} }
      return { 
        ...n, 
        table_headers: headers || [], 
        table_rows: rows || [] 
      };
    });

    res.json({ status: "success", data: parsedNotes });
  } catch (err) {
    console.error("Error fetching notes for PDF:", err);
    res.status(500).json({ status: "error", message: "Failed to fetch financial notes for PDF" });
  }
});

module.exports = router;