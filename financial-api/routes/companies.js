// routes/companies.js
const express = require("express");
const router = express.Router();
const db = require("../db");

// helper: สร้าง customer_code แบบไม่ชนง่าย
function generateCustomerCode() {
  return `CUS${Date.now()}`; // ยาวไม่เกิน varchar(20)
}

// ✅ CREATE - เพิ่มบริษัทใหม่ลง customers
router.post("/", async (req, res) => {
  const {
    company_name,
    tax_id,
    business_type,
    contact_name,
    email,
    address,
    subdistrict,
    district,
    province,
    zipcode,
    prefix,
  } = req.body;

  if (!company_name) {
    return res.status(400).json({ error: "กรุณาระบุชื่อบริษัท" });
  }

  try {
    const customer_code = generateCustomerCode();

    const [result] = await db.promise().query(
      `
      INSERT INTO customers (
        customer_code,
        tax_id,
        branch,
        entity_type,
        business_type,
        prefix,
        name,
        contact_name,
        email,
        address,
        subdistrict,
        district,
        province,
        country,
        zipcode
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        customer_code,
        tax_id || null,
        "00000",
        "นิติบุคคล",
        business_type || null,
        prefix || null,
        company_name,
        contact_name || null,
        email || null,
        address || null,
        subdistrict || null,
        district || null,
        province || null,
        "Thailand",
        zipcode || null,
      ]
    );

    const io = req.app.get("io");
    if (io) io.emit("company-updated");

    res.status(201).json({
      message: "✅ เพิ่มบริษัทสำเร็จ",
      id: result.insertId,
      customer_code,
    });
  } catch (err) {
    console.error("❌ Failed to add company:", err);
    res.status(500).json({ error: "เกิดข้อผิดพลาดในการเพิ่มบริษัท" });
  }
});

// 🔍 READ - ดูรายชื่อบริษัททั้งหมดจาก customers
router.get("/", async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT
        id,
        customer_code,
        prefix,
        name AS company_name,
        tax_id,
        business_type,
        contact_name,
        email,
        address,
        subdistrict,
        district,
        province,
        zipcode,
        entity_type,
        branch,
        created_at,
        updated_at
      FROM customers
      WHERE entity_type = 'นิติบุคคล'
      ORDER BY name ASC
    `);

    res.json(rows);
  } catch (err) {
    console.error("❌ Failed to fetch companies:", err);
    res.status(500).json({ error: "ไม่สามารถโหลดรายชื่อบริษัทได้" });
  }
});

// 🔍 SEARCH - ค้นหาบริษัทจาก customers
router.get("/search", async (req, res) => {
  const q = (req.query.q || "").trim();

  try {
    const like = `%${q}%`;

    const [rows] = await db.promise().query(
      `
      SELECT
        id,
        customer_code,
        prefix,
        name AS company_name,
        tax_id,
        business_type,
        contact_name,
        email,
        address,
        subdistrict,
        district,
        province,
        zipcode,
        entity_type,
        branch,
        created_at,
        updated_at
      FROM customers
      WHERE entity_type = 'นิติบุคคล'
        AND (
          name LIKE ?
          OR tax_id LIKE ?
          OR address LIKE ?
          OR business_type LIKE ?
          OR contact_name LIKE ?
          OR email LIKE ?
        )
      ORDER BY name ASC
      `,
      [like, like, like, like, like, like]
    );

    res.json(rows);
  } catch (err) {
    console.error("❌ Failed to search companies:", err);
    res.status(500).json({ error: "ไม่สามารถค้นหาบริษัทได้" });
  }
});

// ✏️ UPDATE - แก้ไขบริษัทใน customers
router.put("/:id", async (req, res) => {
  const {
    company_name,
    tax_id,
    business_type,
    contact_name,
    email,
    address,
    subdistrict,
    district,
    province,
    zipcode,
    prefix,
  } = req.body;

  if (!company_name) {
    return res.status(400).json({ error: "กรุณาระบุชื่อบริษัท" });
  }

  try {
    await db.promise().query(
      `
      UPDATE customers
      SET
        prefix = ?,
        name = ?,
        tax_id = ?,
        business_type = ?,
        contact_name = ?,
        email = ?,
        address = ?,
        subdistrict = ?,
        district = ?,
        province = ?,
        zipcode = ?,
        branch = '00000',
        entity_type = 'นิติบุคคล',
        country = 'Thailand'
      WHERE id = ?
      `,
      [
        prefix || null,
        company_name,
        tax_id || null,
        business_type || null,
        contact_name || null,
        email || null,
        address || null,
        subdistrict || null,
        district || null,
        province || null,
        zipcode || null,
        req.params.id,
      ]
    );

    const io = req.app.get("io");
    if (io) io.emit("company-updated");

    res.json({ message: "✅ อัปเดตบริษัทเรียบร้อย" });
  } catch (err) {
    console.error("❌ Update Error:", err);
    res.status(500).json({ error: "ไม่สามารถอัปเดตบริษัทได้" });
  }
});

// 🗑 DELETE - ลบบริษัทจาก customers
router.delete("/:id", async (req, res) => {
  try {
    await db.promise().query("DELETE FROM customers WHERE id = ?", [req.params.id]);

    const io = req.app.get("io");
    if (io) io.emit("company-updated");

    res.json({ message: "🗑 ลบบริษัทสำเร็จ" });
  } catch (err) {
    console.error("❌ Failed to delete company:", err);
    res.status(500).json({ error: "ไม่สามารถลบบริษัทได้" });
  }
});

module.exports = router;