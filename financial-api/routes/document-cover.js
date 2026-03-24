/**
 * routes/document-cover.js  (v2 — fixed)
 * ─────────────────────────────────────────────────────────────
 * แก้ไข:
 *   [FIX] เพิ่ม director1_name, director2_name ใน sme_company JOIN
 *         (ต้องรัน migration_financial_fix.sql ก่อน)
 *
 * GET  /api/document-cover/:fileId               → โหลดหน้าปก + company info
 * POST /api/document-cover/:fileId               → upsert หน้าปก
 * GET  /api/document-cover/:fileId/company-list  → list sme_company สำหรับ dropdown
 *
 * แยกชัดเจน:
 *   customer company → sme_company (company_name, tax_id, address, director1_name, director2_name)
 *   auditor company  → document_cover (auditor_name, auditor_license, auditor_company_name, auditor_address)
 * ─────────────────────────────────────────────────────────────
 */

"use strict";

const express     = require("express");
const router      = express.Router();
const db          = require("../db").promise();
const verifyToken = require("../verifyToken");
const { apiOk, apiErr, sanitizeDate } = require("../shared/types");

// ─────────────────────────────────────────────────────────────
// GET /api/document-cover/:fileId
// ─────────────────────────────────────────────────────────────
router.get("/:fileId", verifyToken, async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    const [rows] = await db.query(
      `SELECT
         dc.*,
         sc.company_name   AS company_name,
         sc.tax_id         AS company_tax_id,
         sc.address        AS company_address,
         -- [FIX] ดึง director จาก sme_company (ต้องรัน migration ก่อน)
         sc.director1_name AS director1_name,
         sc.director2_name AS director2_name
       FROM document_cover dc
       LEFT JOIN sme_company sc ON sc.id = dc.sme_company_id
       WHERE dc.excel_file_id = ?
       LIMIT 1`,
      [fileId]
    );

    if (!rows.length) return apiOk(res, null);

    const r = rows[0];

    return apiOk(res, {
      // ─── cover fields ───
      id:                    r.id,
      excel_file_id:         r.excel_file_id,
      sme_company_id:        r.sme_company_id,
      financial_year:        r.financial_year,
      report_date:           r.report_date,
      // ─── auditor info (ผู้สอบบัญชี — ไม่ใช่ customer) ───
      auditor_name:          r.auditor_name,
      auditor_license:       r.auditor_license,
      auditor_company_name:  r.auditor_company_name || null,
      auditor_address:       r.auditor_address      || null,
      // ─── customer company (JOIN sme_company) ───
      company: {
        id:             r.sme_company_id,
        name:           r.company_name    || "",
        tax_id:         r.company_tax_id  || "",
        address:        r.company_address || "",
        director1_name: r.director1_name  || "",
        director2_name: r.director2_name  || "",
      },
    });
  } catch (err) {
    console.error("GET /document-cover/:fileId error:", err);
    return apiErr(res, 500, "โหลดข้อมูลหน้าปกไม่สำเร็จ", "DB_ERROR", err.message);
  }
});

// ─────────────────────────────────────────────────────────────
// POST /api/document-cover/:fileId
// body: {
//   sme_company_id, financial_year,
//   auditor_name, auditor_license, auditor_company_name, auditor_address,
//   report_date
// }
// ─────────────────────────────────────────────────────────────
router.post("/:fileId", verifyToken, async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  const {
    sme_company_id,
    financial_year,
    auditor_name,
    auditor_license,
    auditor_company_name = null,
    auditor_address      = null,
    report_date: report_date_raw,
  } = req.body;

  const report_date = sanitizeDate(report_date_raw);

  if (!financial_year) {
    return apiErr(res, 422, "financial_year is required", "VALIDATION_ERROR");
  }

  try {
    const [[exists]] = await db.query(
      `SELECT id FROM document_cover WHERE excel_file_id = ? LIMIT 1`,
      [fileId]
    );

    if (exists) {
      await db.query(
        `UPDATE document_cover
         SET sme_company_id       = ?,
             financial_year       = ?,
             auditor_name         = ?,
             auditor_license      = ?,
             auditor_company_name = ?,
             auditor_address      = ?,
             report_date          = ?,
             updated_at           = NOW()
         WHERE excel_file_id = ?`,
        [
          sme_company_id       || null,
          financial_year,
          auditor_name         || null,
          auditor_license      || null,
          auditor_company_name,
          auditor_address,
          report_date,
          fileId,
        ]
      );
    } else {
      await db.query(
        `INSERT INTO document_cover
           (excel_file_id, sme_company_id, financial_year,
            auditor_name, auditor_license, auditor_company_name, auditor_address,
            report_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [
          fileId,
          sme_company_id       || null,
          financial_year,
          auditor_name         || null,
          auditor_license      || null,
          auditor_company_name,
          auditor_address,
          report_date,
        ]
      );
    }

    return apiOk(res, { excel_file_id: fileId }, "บันทึกข้อมูลหน้าปกสำเร็จ");
  } catch (err) {
    console.error("POST /document-cover/:fileId error:", err);
    return apiErr(res, 500, "บันทึกข้อมูลหน้าปกไม่สำเร็จ", "DB_ERROR", err.message);
  }
});

// ─────────────────────────────────────────────────────────────
// GET /api/document-cover/:fileId/company-list
// ดึง sme_company list สำหรับ dropdown (รวม director ด้วย)
// ─────────────────────────────────────────────────────────────
router.get("/:fileId/company-list", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
         id,
         company_name,
         tax_id,
         address,
         director1_name,
         director2_name
       FROM sme_company
       ORDER BY company_name ASC`
    );
    return apiOk(res, rows);
  } catch (err) {
    return apiErr(res, 500, "Cannot load company list", "DB_ERROR", err.message);
  }
});

module.exports = router;