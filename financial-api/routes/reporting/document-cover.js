"use strict";

const express = require("express");
const router = express.Router();
const db = require("../../db").promise();
const verifyToken = require("../../verifyToken");
const { apiOk, apiErr, sanitizeDate } = require("../../shared/types");
const { resolveCurrentContext } = require("../../services/reporting/currentContextResolver");

// helper: ประกอบที่อยู่ไทยจาก customers
function buildThaiAddress(row = {}) {
  return [
    row.address,
    row.subdistrict,
    row.district,
    row.province,
    row.zipcode,
  ]
    .map((v) => (v || "").trim())
    .filter(Boolean)
    .join(" ");
}

// GET /api/document-cover/:fileId
// ใช้ customers เป็นแหล่งข้อมูลบริษัทลูกค้า
router.get("/:fileId", verifyToken, async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  try {
    const context = await resolveCurrentContext({
      legacyExcelFileId: fileId,
      allowBootstrap: false,
    });
    const [rows] = await db.query(
      `
      SELECT
        dc.*,
        c.prefix,
        c.name,
        c.surname,
        c.short_name,
        c.tax_id,
        c.business_type,
        c.contact_name,
        c.email,
        c.address,
        c.subdistrict,
        c.district,
        c.province,
        c.zipcode
      FROM document_cover dc
      LEFT JOIN customers c ON c.id = dc.sme_company_id
      WHERE dc.excel_file_id = ?
      LIMIT 1
      `,
      [fileId]
    );

    if (!rows.length) return apiOk(res, null);

    const r = rows[0];
    const companyName =
      [r.prefix, r.name, r.surname].map(v => (v || "").trim()).filter(Boolean).join(" ")
      || r.short_name
      || "";

    const companyAddress =
      [r.address, r.subdistrict, r.district, r.province, r.zipcode]
        .map(v => (v || "").trim())
        .filter(Boolean)
        .join(" ");

    return apiOk(res, {
      id: r.id,
      excel_file_id: r.excel_file_id,
      sme_company_id: r.sme_company_id,
      legacy_customer_id: r.sme_company_id,
      resolved_company_id: context?.companyId || null,
      financial_year: r.financial_year,
      report_date: r.report_date,
      auditor_name: r.auditor_name || "",
      auditor_license: r.auditor_license || "",
      auditor_company_name: r.auditor_company_name || null,
      auditor_address: r.auditor_address || null,
      company: {
        id: r.sme_company_id,
        legacy_customer_id: r.sme_company_id,
        canonical_company_id: context?.companyId || null,
        name: companyName,
        tax_id: r.tax_id || "",
        address: companyAddress,
        business_type: r.business_type || "",
        contact_name: r.contact_name || "",
        email: r.email || "",
        director1_name: "",
        director2_name: "",
      },
      workspace: context?.workspace || null,
    });
  } catch (err) {
    console.error("GET /document-cover/:fileId error:", err);
    return apiErr(res, 500, "โหลดข้อมูลหน้าปกไม่สำเร็จ", "DB_ERROR", err.message);
  }
});
// POST /api/document-cover/:fileId
// ยังใช้คอลัมน์ document_cover.sme_company_id เก็บ customers.id ไปก่อน
router.post("/:fileId", verifyToken, async (req, res, next) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  const {
    sme_company_id,
    customer_id,
    financial_year,
    auditor_name,
    auditor_license,
    auditor_company_name = null,
    auditor_address = null,
    report_date: report_date_raw,
  } = req.body || {};

  const selectedCustomerId = customer_id || sme_company_id || null;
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
        `
        UPDATE document_cover
        SET sme_company_id       = ?,
            financial_year       = ?,
            auditor_name         = ?,
            auditor_license      = ?,
            auditor_company_name = ?,
            auditor_address      = ?,
            report_date          = ?,
            updated_at           = NOW()
        WHERE excel_file_id = ?
        `,
        [
          selectedCustomerId,
          financial_year,
          auditor_name || null,
          auditor_license || null,
          auditor_company_name,
          auditor_address,
          report_date,
          fileId,
        ]
      );
    } else {
      await db.query(
        `
        INSERT INTO document_cover
          (
            excel_file_id,
            sme_company_id,
            financial_year,
            auditor_name,
            auditor_license,
            auditor_company_name,
            auditor_address,
            report_date,
            created_at,
            updated_at
          )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
        `,
        [
          fileId,
          selectedCustomerId,
          financial_year,
          auditor_name || null,
          auditor_license || null,
          auditor_company_name,
          auditor_address,
          report_date,
        ]
      );
    }

    await db.query(
      `
      UPDATE excel_files
      SET customer_id = ?,
          financial_year = ?,
          updated_at = NOW()
      WHERE id = ?
      `,
      [selectedCustomerId, financial_year, fileId]
    );

    let workspace = null;
    let resolvedCompanyId = null;
    try {
      const context = await resolveCurrentContext({
        legacyExcelFileId: fileId,
        companyId: selectedCustomerId,
        financialYear: Number(financial_year),
        createdBy: req.user?.id || null,
        allowBootstrap: true,
      });
      workspace = context?.workspace || null;
      resolvedCompanyId = context?.companyId || null;
    } catch (workspaceErr) {
      console.warn("POST /document-cover/:fileId workspace bootstrap warning:", workspaceErr.message);
    }

    return apiOk(res, {
      excel_file_id: fileId,
      legacy_customer_id: selectedCustomerId,
      resolved_company_id: resolvedCompanyId,
      workspace,
    }, "บันทึกข้อมูลหน้าปกสำเร็จ");
  } catch (err) {
    console.error("POST /document-cover/:fileId error:", err);
    return apiErr(res, 500, "บันทึกข้อมูลหน้าปกไม่สำเร็จ", "DB_ERROR", err.message);
  }
});

router.post("/__legacy_document_cover_passthrough__/:fileId", verifyToken, async (req, res) => {
  const fileId = Number(req.params.fileId);
  if (!fileId) return apiErr(res, 400, "Invalid fileId", "INVALID_PARAM");

  const {
    sme_company_id,
    customer_id,
    financial_year,
    auditor_name,
    auditor_license,
    auditor_company_name = null,
    auditor_address = null,
    report_date: report_date_raw,
  } = req.body;

  const selectedCustomerId = customer_id || sme_company_id || null;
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
        `
        UPDATE document_cover
        SET sme_company_id       = ?,
            financial_year       = ?,
            auditor_name         = ?,
            auditor_license      = ?,
            auditor_company_name = ?,
            auditor_address      = ?,
            report_date          = ?,
            updated_at           = NOW()
        WHERE excel_file_id = ?
        `,
        [
          selectedCustomerId,
          financial_year,
          auditor_name || null,
          auditor_license || null,
          auditor_company_name,
          auditor_address,
          report_date,
          fileId,
        ]
      );
    } else {
      await db.query(
        `
        INSERT INTO document_cover
          (
            excel_file_id,
            sme_company_id,
            financial_year,
            auditor_name,
            auditor_license,
            auditor_company_name,
            auditor_address,
            report_date,
            created_at,
            updated_at
          )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
        `,
        [
          fileId,
          selectedCustomerId,
          financial_year,
          auditor_name || null,
          auditor_license || null,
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

// GET /api/document-cover/:fileId/company-list
// ใช้ customers เป็นรายการบริษัทลูกค้า
router.get("/:fileId/company-list", verifyToken, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        c.id,
        c.customer_code,
        c.prefix,
        c.name AS company_name,
        c.tax_id,
        c.business_type,
        c.contact_name,
        c.email,
        CONCAT_WS(' ',
          NULLIF(TRIM(c.address), ''),
          NULLIF(TRIM(c.subdistrict), ''),
          NULLIF(TRIM(c.district), ''),
          NULLIF(TRIM(c.province), ''),
          NULLIF(TRIM(c.zipcode), '')
        ) AS address,
        NULL AS tel
      FROM customers c
      WHERE c.entity_type = 'นิติบุคคล'
      ORDER BY c.name ASC
    `);

    return apiOk(res, rows);
  } catch (err) {
    console.error("GET /document-cover/:fileId/company-list error:", err);
    return apiErr(res, 500, "Cannot load company list", "DB_ERROR", err.message);
  }
});

module.exports = router;
