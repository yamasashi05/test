// routes/customers.js
const express = require("express");
const router = express.Router();
const db = require("../db");
const authenticateToken = require("../middleware/authenticateToken");

/* ─────────────────────────
 * Helpers
 * ───────────────────────── */
const isEmail = (s = "") => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s).trim());
const isThaiTaxId = (s = "") => !s || /^\d{13}$/.test(String(s)); // (ยังไม่เช็ค checksum)
const isThaiZip = (s = "") => !s || /^\d{5}$/.test(String(s).trim());
const isDup = (err) => err && err.code === "ER_DUP_ENTRY";
const isFK = (err) =>
  err && (err.code === "ER_ROW_IS_REFERENCED_2" || err.errno === 1451);
const isMissingFK = (err) =>
  err && (err.code === "ER_NO_REFERENCED_ROW_2" || err.errno === 1452);

const normalizeText = (s = "") => String(s).replace(/\s+/g, " ").trim();
// ดึง customer_id จาก customer_code
async function getCustomerIdByCode(code) {
  const [[row]] = await db
    .promise()
    .query("SELECT id FROM customers WHERE customer_code = ? LIMIT 1", [code]);
  return row?.id || null;
}
function buildCustomerDisplayName(row = {}) {
  return normalizeText(
    `${row.prefix || ""} ${row.name || ""} ${row.surname || ""}`,
  );
}
/* ─────────────────────────
 * Customers (with primary_email projection)
 * ───────────────────────── */

// GET /customers/search?q=
router.get("/search", authenticateToken, async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const params = [];
    let sql = `
      SELECT id, name, tax_id
        FROM customers
    `;
    if (q) {
      const like = `%${q}%`;
      sql += ` WHERE name LIKE ? OR tax_id LIKE ? OR customer_code LIKE ?`;
      params.push(like, like, like);
    }
    sql += ` ORDER BY name ASC LIMIT 200`;
    const [rows] = await db.promise().query(sql, params);
    res.json({ items: rows });
  } catch (err) {
    console.error("GET /customers/search error:", err);
    res.status(500).json({ error: "Failed to search customers" });
  }
});

// GET ทั้งหมด (แนบ primary_email)
router.get("/", authenticateToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(`
      SELECT c.*,
        (SELECT ce.email FROM customer_emails ce
         WHERE ce.customer_id = c.id AND ce.is_primary = 1 LIMIT 1) AS primary_email
      FROM customers c
      ORDER BY c.id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Database error", details: err.message });
  }
});

// GET รายเดียวโดย id (วางไว้ก่อนกันชนกับ /:id)
router.get("/id/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const [[customer]] = await db
      .promise()
      .query("SELECT * FROM customers WHERE id = ? LIMIT 1", [id]);
    if (!customer) return res.status(404).json({ error: "Customer not found" });

    const [emails] = await db
      .promise()
      .query(
        "SELECT id, email, type, is_primary, is_active FROM customer_emails WHERE customer_id = ?",
        [id],
      );

    customer.emails = emails;
    res.json(customer);
  } catch (err) {
    console.error("GET /customers/id/:id error:", err);
    res.status(500).json({ error: "Fetch error", details: err.message });
  }
});

// GET รายเดียวโดย customer_code
router.get("/:customer_code", authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const [[row]] = await db
      .promise()
      .query("SELECT * FROM customers WHERE customer_code = ? LIMIT 1", [
        customer_code,
      ]);
    if (!row) return res.status(404).json({ error: "Not found" });
    const [[em]] = await db
      .promise()
      .query(
        "SELECT email FROM customer_emails WHERE customer_id = ? AND is_primary = 1 LIMIT 1",
        [row.id],
      );
    row.primary_email = em?.email || null;
    res.json(row);
  } catch (err) {
    res.status(500).json({ error: "Database error", details: err.message });
  }
});

// POST (เพิ่มใหม่) รองรับ emails[] แบบ transaction เดียว
router.post("/", authenticateToken, async (req, res) => {
  const conn = await db.promise().getConnection();
  try {
    const {
      customer_code,
      nationality,
      tax_id,
      branch,
      entity_type,
      business_type,
      customer_group,
      prefix,
      name,
      surname,
      short_name,
      contact_name,
      address,
      subdistrict,
      district,
      province,
      country,
      zipcode,
      line_user_id,
      line_group_id,
      emails, // [{email, type, is_primary, is_active}]
    } = req.body;

    if (!customer_code || !name || !entity_type) {
      return res
        .status(400)
        .json({ error: "customer_code, name, entity_type are required" });
    }
    if (!isThaiTaxId(tax_id)) {
      return res
        .status(400)
        .json({ error: "Invalid Thai tax_id (must be 13 digits)" });
    }
    if (!isThaiZip(zipcode)) {
      return res
        .status(400)
        .json({ error: "Invalid zipcode (must be 5 digits)" });
    }
    if (short_name && String(short_name).length > 100) {
      return res
        .status(400)
        .json({ error: "short_name too long (max 100 chars)" });
    }

    await conn.beginTransaction();

    const [ins] = await conn.query(
      `INSERT INTO customers
       (customer_code, nationality, tax_id, branch, entity_type, business_type, customer_group,
        prefix, name, surname, short_name, contact_name, address, subdistrict, district, province, country, zipcode,
        line_user_id, line_group_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        customer_code,
        nationality || null,
        tax_id || null,
        branch || null,
        entity_type || null,
        business_type || null,
        customer_group || null,
        prefix || null,
        name,
        surname || null,
        short_name || null,
        contact_name || null,
        address || null,
        subdistrict || null,
        district || null,
        province || null,
        country || null,
        zipcode || null,
        line_user_id || null,
        line_group_id || null,
      ],
    );

    const customerId = ins.insertId;

    // แทรกหลายอีเมล (ถ้ามี)
    if (Array.isArray(emails) && emails.length > 0) {
      for (const e of emails) {
        if (!e?.email || !isEmail(e.email)) {
          await conn.rollback();
          return res.status(400).json({ error: `Invalid email: ${e?.email}` });
        }
        await conn.query(
          `INSERT INTO customer_emails (customer_id, email, type, is_primary, is_active)
           VALUES (?,?,?,?,?)`,
          [
            customerId,
            e.email.trim(),
            e.type || "other",
            e.is_primary ? 1 : 0,
            e.is_active === 0 ? 0 : 1,
          ],
        );
        // Trigger DB (ถ้าตั้งไว้) จะจัดการ is_primary ให้เหลือ 1 อัตโนมัติ
      }
    }

    await conn.commit();
    res.status(201).json({ id: customerId, customer_code });
  } catch (err) {
    await conn.rollback();
    if (isDup(err))
      return res
        .status(409)
        .json({ error: "Duplicate customer_code or email" });
    if (isMissingFK(err))
      return res
        .status(400)
        .json({ error: "Invalid LINE reference (user or group not found)" });
    res.status(500).json({ error: "Insert error", details: err.message });
  } finally {
    conn.release();
  }
});

// PUT อัปเดตข้อมูลลูกค้าตาม customer_code (รองรับ rename customer_code)
// PUT update customer (with optional rename customer_code)
router.put("/:customer_code", authenticateToken, async (req, res) => {
  const conn = await db.promise().getConnection();
  try {
    const { customer_code } = req.params;
    const fields = req.body;

    const allowed = [
      "nationality",
      "tax_id",
      "branch",
      "entity_type",
      "business_type",
      "customer_group",
      "prefix",
      "name",
      "surname",
      "short_name",
      "contact_name",
      "address",
      "subdistrict",
      "district",
      "province",
      "country",
      "zipcode",
    ];
    allowed.push("line_user_id", "line_group_id");

    // Basic validation
    if (fields.tax_id && !isThaiTaxId(fields.tax_id)) {
      return res
        .status(400)
        .json({ error: "Invalid Thai tax_id (must be 13 digits)" });
    }
    if (fields.zipcode && !isThaiZip(fields.zipcode)) {
      return res
        .status(400)
        .json({ error: "Invalid zipcode (must be 5 digits)" });
    }
    if (fields.short_name && String(fields.short_name).length > 100) {
      return res
        .status(400)
        .json({ error: "short_name too long (max 100 chars)" });
    }

    const keys = Object.keys(fields).filter(
      (k) => allowed.includes(k) || k === "customer_code",
    );
    if (keys.length === 0) {
      return res.status(400).json({ error: "No valid fields to update" });
    }

    await conn.beginTransaction();

    // find current record
    const [[cur]] = await conn.query(
      `SELECT id, customer_code, prefix, name, surname, tax_id, branch
   FROM customers
   WHERE customer_code = ?
   LIMIT 1
   FOR UPDATE`,
      [customer_code],
    );
    if (!cur) {
      await conn.rollback();
      return res.status(404).json({ error: "Customer not found" });
    }
    const oldDisplayName = buildCustomerDisplayName(cur);

    // คำนวณชื่อใหม่ (ถ้าไม่ได้ส่ง prefix/name/surname มาก็ใช้ของเดิม)
    const next = {
      prefix: fields.prefix !== undefined ? fields.prefix || null : cur.prefix,
      name: fields.name !== undefined ? fields.name || null : cur.name,
      surname:
        fields.surname !== undefined ? fields.surname || null : cur.surname,
    };

    const newDisplayName = buildCustomerDisplayName(next);

    // tax_id / branch ณ ตอนเปลี่ยนชื่อ (เอาค่าที่กำลังจะเป็นล่าสุด)
    const nextTaxId =
      fields.tax_id !== undefined ? fields.tax_id || null : cur.tax_id || null;
    const nextBranch =
      fields.branch !== undefined ? fields.branch || null : cur.branch || null;

    // ตรวจว่าเปลี่ยนชื่อจริงไหม
    const nameChanged =
      normalizeText(oldDisplayName) !== normalizeText(newDisplayName);

    // ถ้าเปลี่ยนชื่อ → insert ประวัติ
    if (nameChanged) {
      await conn.query(
        `INSERT INTO customer_name_history
      (customer_id, tax_id, branch, old_name, new_name, changed_by, note)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          cur.id,
          nextTaxId,
          nextBranch,
          oldDisplayName || null,
          newDisplayName || null,
          // เลือกเก็บเป็น user_id หรือ username แล้วแต่ระบบ auth ของคุณ
          req.user?.username || String(req.user?.id || ""),
          fields.note || "rename",
        ],
      );
    }

    // build update for allowed fields (excluding customer_code rename)
    const setParts = [];
    const values = [];
    for (const k of keys) {
      if (k === "customer_code") continue;
      if (allowed.includes(k)) {
        setParts.push(`${k} = ?`);
        const v = fields[k] === "" ? null : (fields[k] ?? null);
        values.push(v);
      }
    }

    if (setParts.length > 0) {
      await conn.query(
        `UPDATE customers SET ${setParts.join(", ")} WHERE customer_code = ?`,
        [...values, customer_code],
      );
    }

    // handle rename (let MySQL enforce unique constraint)
    if (fields.customer_code && fields.customer_code !== cur.customer_code) {
      await conn.query("UPDATE customers SET customer_code = ? WHERE id = ?", [
        fields.customer_code,
        cur.id,
      ]);
    }

    await conn.commit();
    res.json({ success: true });
  } catch (err) {
    try {
      await conn.rollback();
    } catch {}
    console.error("PUT /customers error:", err); // 👈 log real error

    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Duplicate customer_code" });
    }
    if (isMissingFK(err)) {
      return res
        .status(400)
        .json({ error: "Invalid LINE reference (user or group not found)" });
    }

    res.status(500).json({ error: "Update error", details: err.message });
  } finally {
    conn.release();
  }
});

// DELETE ลูกค้า (เคสมีเอกสารอ้างอิงจะตอบ 409)
router.delete("/:customer_code", authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const [result] = await db
      .promise()
      .query("DELETE FROM customers WHERE customer_code = ?", [customer_code]);
    if (result.affectedRows === 0)
      return res.status(404).json({ error: "Customer not found" });
    res.json({ success: true });
  } catch (err) {
    if (isFK(err))
      return res
        .status(409)
        .json({ error: "Cannot delete: referenced by other documents" });
    res.status(500).json({ error: "Delete error", details: err.message });
  }
});

/* ─────────────────────────
 * Nested: customer emails
 * ───────────────────────── */

// GET อีเมลทั้งหมดของลูกค้าตาม customer_code
router.get("/:customer_code/emails", authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const customerId = await getCustomerIdByCode(customer_code);
    if (!customerId)
      return res.status(404).json({ error: "Customer not found" });

    const [rows] = await db.promise().query(
      `SELECT id, email, type, is_primary, is_active, created_at, updated_at
       FROM customer_emails
       WHERE customer_id = ?
       ORDER BY is_primary DESC, id ASC`,
      [customerId],
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Database error", details: err.message });
  }
});

// POST เพิ่มอีเมลใหม่
router.post("/:customer_code/emails", authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;
    const { email, type = "other", is_primary = 0, is_active = 1 } = req.body;

    if (!email || !isEmail(email)) {
      return res.status(400).json({ error: "Invalid email" });
    }

    const customerId = await getCustomerIdByCode(customer_code);
    if (!customerId)
      return res.status(404).json({ error: "Customer not found" });

    // 👉 simulate trigger: if new email is primary, reset others
    if (is_primary) {
      await db
        .promise()
        .query(
          "UPDATE customer_emails SET is_primary = 0 WHERE customer_id = ?",
          [customerId],
        );
    }
    const [result] = await db.promise().query(
      `INSERT INTO customer_emails (customer_id, email, type, is_primary, is_active)
       VALUES (?,?,?,?,?)`,
      [customerId, email.trim(), type, is_primary ? 1 : 0, is_active ? 1 : 0],
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error("POST /:customer_code/emails error:", err);
    if (err.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ error: "Email already exists for this customer" });
    }
    res.status(500).json({ error: "Insert error", details: err.message });
  }
});

// PUT แก้ไขอีเมลตาม emailId
router.put(
  "/:customer_code/emails/:emailId",
  authenticateToken,
  async (req, res) => {
    try {
      const { customer_code, emailId } = req.params;
      const { email, type, is_primary, is_active } = req.body;

      const customerId = await getCustomerIdByCode(customer_code);
      if (!customerId)
        return res.status(404).json({ error: "Customer not found" });

      const fields = {};
      if (email !== undefined) {
        if (!isEmail(email))
          return res.status(400).json({ error: "Invalid email" });
        fields.email = email.trim();
      }
      if (type !== undefined) fields.type = type;
      if (is_primary !== undefined) fields.is_primary = is_primary ? 1 : 0;
      if (is_active !== undefined) fields.is_active = is_active ? 1 : 0;

      const keys = Object.keys(fields);
      if (keys.length === 0)
        return res.status(400).json({ error: "No fields to update" });

      // 👉 simulate trigger: if this row becomes primary, clear others
      if (is_primary) {
        await db
          .promise()
          .query(
            "UPDATE customer_emails SET is_primary = 0 WHERE customer_id = ? AND id <> ?",
            [customerId, Number(emailId)],
          );
      }

      const setClause = keys.map((k) => `${k} = ?`).join(", ");
      const values = keys.map((k) => fields[k]);

      const [result] = await db
        .promise()
        .query(
          `UPDATE customer_emails SET ${setClause} WHERE id = ? AND customer_id = ?`,
          [...values, Number(emailId), customerId],
        );

      if (result.affectedRows === 0) {
        return res.status(404).json({ error: "Email not found" });
      }

      res.json({ success: true });
    } catch (err) {
      console.error("PUT /customers/:code/emails/:id error:", err);
      if (err.code === "ER_DUP_ENTRY") {
        return res
          .status(409)
          .json({ error: "Email already exists for this customer" });
      }
      res.status(500).json({ error: "Update error", details: err.message });
    }
  },
);

// DELETE ลบอีเมล
router.delete(
  "/:customer_code/emails/:emailId",
  authenticateToken,
  async (req, res) => {
    try {
      const { customer_code, emailId } = req.params;
      const customerId = await getCustomerIdByCode(customer_code);
      if (!customerId)
        return res.status(404).json({ error: "Customer not found" });

      const [result] = await db
        .promise()
        .query("DELETE FROM customer_emails WHERE id = ? AND customer_id = ?", [
          Number(emailId),
          customerId,
        ]);
      if (result.affectedRows === 0)
        return res.status(404).json({ error: "Email not found" });

      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Delete error", details: err.message });
    }
  },
);

// GET /customers/:customer_code/history  => ดูประวัติชื่อย้อนหลัง
router.get("/:customer_code/history", authenticateToken, async (req, res) => {
  try {
    const { customer_code } = req.params;

    // หา customer id
    const customerId = await getCustomerIdByCode(customer_code);
    if (!customerId)
      return res.status(404).json({ error: "Customer not found" });

    // ดึงประวัติ
    const [rows] = await db.promise().query(
      `SELECT id, tax_id, branch, old_name, new_name, changed_at, changed_by, note
       FROM customer_name_history
       WHERE customer_id = ?
       ORDER BY changed_at DESC`,
      [customerId],
    );

    res.json({ customer_id: customerId, history: rows });
  } catch (err) {
    console.error("GET /customers/:customer_code/history error:", err);
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

module.exports = router;
