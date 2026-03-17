const express = require("express");
const router = express.Router();
const db = require("../db"); // ปรับ path ตามโปรเจกต์จริง
const verifyToken = require("../middleware/verifyToken"); // ปรับ path ตามจริง

router.get("/:fileId", verifyToken, async (req, res) => {
  const { fileId } = req.params;

  try {
    const [rows] = await db.promise().query(
      `SELECT *
       FROM document_cover
       WHERE excel_file_id = ?
       LIMIT 1`,
      [fileId]
    );

    if (!rows.length) {
      return res.json({ data: null });
    }

    res.json({ data: rows[0] });
  } catch (err) {
    console.error("GET /document-cover/:fileId error:", err);
    res.status(500).json({ message: "โหลดข้อมูลหน้าปกไม่สำเร็จ" });
  }
});

router.post("/:fileId", verifyToken, async (req, res) => {
  const { fileId } = req.params;
  const {
    sme_company_id,
    financial_year,
    auditor_name,
    auditor_license,
    report_date,
  } = req.body;

  try {
    const [exists] = await db.promise().query(
      `SELECT id
       FROM document_cover
       WHERE excel_file_id = ?
       LIMIT 1`,
      [fileId]
    );

    if (exists.length > 0) {
      await db.promise().query(
        `UPDATE document_cover
         SET sme_company_id = ?,
             financial_year = ?,
             auditor_name = ?,
             auditor_license = ?,
             report_date = ?,
             updated_at = NOW()
         WHERE excel_file_id = ?`,
        [
          sme_company_id,
          financial_year,
          auditor_name,
          auditor_license,
          report_date,
          fileId,
        ]
      );
    } else {
      await db.promise().query(
        `INSERT INTO document_cover
         (excel_file_id, sme_company_id, financial_year, auditor_name, auditor_license, report_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [
          fileId,
          sme_company_id,
          financial_year,
          auditor_name,
          auditor_license,
          report_date,
        ]
      );
    }

    res.json({ message: "บันทึกข้อมูลหน้าปกสำเร็จ" });
  } catch (err) {
    console.error("POST /document-cover/:fileId error:", err);
    res.status(500).json({ message: "บันทึกข้อมูลหน้าปกไม่สำเร็จ" });
  }
});

module.exports = router;