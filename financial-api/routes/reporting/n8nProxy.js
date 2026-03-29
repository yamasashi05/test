/**
 * routes/reporting/n8nProxy.js
 * ─────────────────────────────────────────────────────────────
 * Proxy route สำหรับส่ง request ต่อไปยัง n8n Webhook ทุก endpoint
 *
 * เหตุผลที่ต้องมี proxy นี้:
 *   Browser ไม่สามารถยิง fetch ตรงไป localhost:5678 ได้
 *   เพราะ n8n ไม่ได้ตั้งค่า CORS header → ถูกบล็อกโดย Same-Origin Policy
 *   การส่งผ่าน Express (Server-to-Server) จึงไม่มีปัญหา CORS
 *
 * Mount ใน index.js:
 *   app.use("/api/n8n", require("./routes/reporting/n8nProxy"));
 *
 * Endpoints:
 *   POST /api/n8n/note-balancesheet → n8n /webhook/note-balancesheet
 *   POST /api/n8n/process-sheet     → n8n /webhook/7c1777aa-7b05-4ad7-90f2-12fe0f765e1
 *   POST /api/n8n/import-lead       → n8n /webhook/e993e7f5-6f72-4c30-9f10-314091ada819
 * ─────────────────────────────────────────────────────────────
 */

"use strict";

const express   = require("express");
const router    = express.Router();
const fs = require("fs");
const path = require("path");


const db = require("../../db").promise();

// URL ของ n8n — เปลี่ยนได้ผ่าน .env โดยไม่ต้องแก้โค้ด
const N8N_BASE_URL = process.env.N8N_BASE_URL || "http://localhost:5678";

function getExcelMimeType(filename) {
  const ext = String(path.extname(filename || "") || "").toLowerCase();
  if (ext === ".xlsm") {
    return "application/vnd.ms-excel.sheet.macroEnabled.12";
  }
  if (ext === ".xls") {
    return "application/vnd.ms-excel";
  }
  return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
}

// ─────────────────────────────────────────────────────────────
// Generic proxy (ใช้กับ endpoint ที่ส่ง JSON ธรรมดา)
// ─────────────────────────────────────────────────────────────
async function proxyToN8n(targetUrl, req, res) {
  try {
    const contentType = req.headers["content-type"] || "";
    const isJson = contentType.includes("application/json");

    const response = await fetch(targetUrl, {
      method: "POST",
      body: isJson ? JSON.stringify(req.body || {}) : req,
      headers: {
        "content-type": isJson ? "application/json" : contentType,
        "x-user-id":    req.headers["x-user-id"]    || "",
        "x-auth-token": req.headers["x-auth-token"] || "",
        "authorization":req.headers["authorization"] || "",
      },
      ...(isJson ? {} : { duplex: "half" }),
    });

    const text = await response.text();
    res.status(response.status).send(text);
  } catch (err) {
    console.error(`❌ n8n proxy error [${targetUrl}]:`, err.message);
    res.status(500).json({
      message: "ส่งข้อมูลไป n8n ไม่สำเร็จ",
      error: err.message,
    });
  }
}

async function postFormWithN8nFallback({ baseUrl, webhookId, formFactory, headers }) {
  const testUrl = `${baseUrl}/webhook-test/${webhookId}`;
  let response = await fetch(testUrl, {
    method: "POST",
    body: formFactory(),
    headers,
  });

  if (response.status !== 404) {
    return response;
  }

  const prodUrl = `${baseUrl}/webhook/${webhookId}`;
  return fetch(prodUrl, {
    method: "POST",
    body: formFactory(),
    headers,
  });
}

// ─────────────────────────────────────────────────────────────
// POST /api/n8n/process-sheet
// ─────────────────────────────────────────────────────────────
// แก้ไข: ดึงไฟล์จริงจาก storage_path แล้วส่งเป็น multipart/form-data
// ไปยัง n8n เพื่อให้ "Extract from File" node อ่านได้
// ─────────────────────────────────────────────────────────────
router.post("/process-sheet", async (req, res) => {
  try {
    const { excel_file_id, excel_sheet_id, sheet_name, userId, meta } = req.body || {};

    if (!excel_file_id) {
      return res.status(400).json({ message: "excel_file_id is required" });
    }

    const [[fileRow]] = await db.query(
      `SELECT id, original_name, storage_path
       FROM excel_files
       WHERE id = ?
       LIMIT 1`,
      [Number(excel_file_id)]
    );

    if (!fileRow) {
      return res.status(404).json({
        message: `excel_file_id ${excel_file_id} not found`,
      });
    }

    const filePath = fileRow.storage_path;
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({
        message: `File not found on disk: ${filePath}`,
      });
    }

    // resolve excel_sheet_id ให้แน่นอน
    let resolvedSheetId = excel_sheet_id ?? null;
    let resolvedSheetName = sheet_name ? String(sheet_name).trim() : null;

    if (!resolvedSheetId && resolvedSheetName) {
      const [[sheetRow]] = await db.query(
        `SELECT id, sheet_name
         FROM excel_sheets
         WHERE file_id = ?
           AND TRIM(LOWER(sheet_name)) = TRIM(LOWER(?))
         LIMIT 1`,
        [Number(excel_file_id), resolvedSheetName]
      );

      console.log("[n8n/process-sheet] sheet query result:", { sheetRow, searchParams: { file_id: Number(excel_file_id), sheet_name: resolvedSheetName } });

      if (sheetRow?.id) {
        resolvedSheetId = sheetRow.id;
        resolvedSheetName = sheetRow.sheet_name;
      }
    }

    if (!resolvedSheetId && resolvedSheetName) {
      // Fallback 1: partial match (contains)
      const likeSheetName = `%${resolvedSheetName.toLowerCase()}%`;
      const [[sheetRowLike]] = await db.query(
        `SELECT id, sheet_name
         FROM excel_sheets
         WHERE file_id = ?
           AND LOWER(sheet_name) LIKE ?
         ORDER BY CHAR_LENGTH(sheet_name) ASC
         LIMIT 1`,
        [Number(excel_file_id), likeSheetName]
      );

      if (sheetRowLike?.id) {
        resolvedSheetId = sheetRowLike.id;
        resolvedSheetName = sheetRowLike.sheet_name;
      }
    }

    if (!resolvedSheetId) {
      // Fallback 2: pick 'TB' sheet or first available sheet for file
      const [candidates] = await db.query(
        `SELECT id, sheet_name
         FROM excel_sheets
         WHERE file_id = ?
         ORDER BY sheet_name`,
        [Number(excel_file_id)]
      );

      if (Array.isArray(candidates) && candidates.length > 0) {
        const tbMatch = candidates.find((s) => s.sheet_name.toLowerCase().includes("tb") || s.sheet_name.toLowerCase().includes("trial"));
        const leadMatch = candidates.find((s) => s.sheet_name.toLowerCase().includes("lead"));
        const inputMatch = candidates.find((s) => s.sheet_name.toLowerCase().includes("input"));

        const fallback = tbMatch || inputMatch || leadMatch || candidates[0];

        if (fallback) {
          resolvedSheetId = fallback.id;
          resolvedSheetName = fallback.sheet_name;
        }
      }
    }

    console.log("[n8n/process-sheet] resolve sheet", {
      excel_file_id,
      excel_sheet_id,
      sheet_name,
      resolvedSheetId,
      resolvedSheetName,
    });

    if (!resolvedSheetId) {
      return res.status(400).json({
        message:
          "excel_sheet_id is required and could not be resolved from sheet_name",
        excel_file_id,
        excel_sheet_id,
        sheet_name,
      });
    }

    const fileBuffer = fs.readFileSync(filePath);

    const metaObj =
      typeof meta === "object" && meta !== null
        ? meta
        : typeof meta === "string"
        ? (() => {
            try {
              return JSON.parse(meta);
            } catch {
              return {};
            }
          })()
        : {};

    metaObj.excel_file_id = Number(excel_file_id);
    metaObj.excel_sheet_id = Number(resolvedSheetId);

    const originalName = fileRow.original_name || "upload.xlsx";
    const makeForm = () => {
      const form = new FormData();
      form.append(
        "file",
        new Blob([fileBuffer], {
          type: getExcelMimeType(originalName),
        }),
        originalName
      );
      form.append("excel_file_id", String(excel_file_id));
      form.append("excel_sheet_id", String(resolvedSheetId));
      form.append("sheet_name", String(resolvedSheetName || sheet_name || "Lead"));
      if (userId != null) form.append("userId", String(userId));
      form.append("meta", JSON.stringify(metaObj));
      return form;
    };

    const response = await postFormWithN8nFallback({
      baseUrl: N8N_BASE_URL,
      webhookId: "7c1777aa-7b05-4ad7-90f2-12fe0f765e1",
      formFactory: makeForm,
      headers: {
        "x-user-id": req.headers["x-user-id"] || "",
        "x-auth-token": req.headers["x-auth-token"] || "",
        authorization: req.headers["authorization"] || "",
      },
    });

    const contentType = response.headers.get("content-type") || "";
    const text = await response.text();

    if (!response.ok) {
      return res.status(response.status).send(text);
    }

    if (contentType.includes("application/json")) {
      try {
        return res.status(response.status).json(JSON.parse(text));
      } catch {
        return res.status(response.status).send(text);
      }
    }

    return res.status(response.status).send(text);
  } catch (err) {
    console.error("❌ n8n /process-sheet proxy error:", err);
    return res.status(500).json({
      message: "ส่งข้อมูลไป n8n ไม่สำเร็จ",
      error: err.message,
    });
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/n8n/note-balancesheet — สร้างหมายเหตุประกอบงบ (NoteFlow)
// ─────────────────────────────────────────────────────────────
router.post("/note-balancesheet", (req, res) =>
  proxyToN8n(`${N8N_BASE_URL}/webhook/note-balancesheet`, req, res)
);

// ─────────────────────────────────────────────────────────────
// POST /api/n8n/import-lead — Import ไฟล์ Lead + สร้าง YP1
// ─────────────────────────────────────────────────────────────
router.post("/import-lead", (req, res) =>
  proxyToN8n(`${N8N_BASE_URL}/webhook/e993e7f5-6f72-4c30-9f10-314091ada819`, req, res)
);

module.exports = router;
