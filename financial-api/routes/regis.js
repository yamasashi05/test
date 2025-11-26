// routes/regis.js
const express = require("express");
const router = express.Router();
const db = require("../db"); // mysql2 pool/connection
const authenticateToken = require("../middleware/authenticateToken");

// -------------------------------
// Helper: response format
// -------------------------------
function sendSuccess(res, data, message = "success") {
    res.json({ success: true, message, data });
}

function sendError(res, error, status = 500) {
    console.error("[regis error]:", error);
    res.status(status).json({
        success: false,
        message: typeof error === "string" ? error : error.message || "Internal Server Error",
    });
}

// -------------------------------
// GET /api/regis
// ดึงรายการ regis ทั้งหมด + join
// -------------------------------
router.get("/", authenticateToken, (req, res) => {
    const sql = `
    SELECT
      r.id,
      r.regis_order_id,
      r.sme_company_id,
      sc.company_name              AS sme_company_name,

      r.created_by,
      u.username                   AS created_by_username,
      u.name                       AS created_by_name,

      r.regis_type,
      rt.type_code                 AS regis_type_code,
      rt.type_name                 AS regis_type_name,

      r.customer_id,
      c.customer_code,
      c.name                       AS customer_name,
      c.surname                    AS customer_surname,
      c.short_name                 AS customer_short_name,

      r.project_name,
      r.invoice_status,
      r.prepared_by,
      r.date_finish,
      r.created_at,
      r.updated_at
    FROM regis r
    JOIN sme_company sc ON r.sme_company_id = sc.id
    JOIN regis_type rt  ON r.regis_type     = rt.id
    JOIN customers c    ON r.customer_id    = c.id
    JOIN users u        ON r.created_by     = u.id
    ORDER BY r.created_at DESC, r.id DESC
  `;

    db.query(sql, (err, results) => {
        if (err) return sendError(res, err);
        sendSuccess(res, results, "ดึงรายการ regis สำเร็จ");
    });
});

// -------------------------------
// GET /api/regis/customers
// ดึงรายชื่อลูกค้าแบบย่อ (id + name เท่านั้น)
// -------------------------------
router.get("/customers", authenticateToken, (req, res) => {
    const sql = `
    SELECT
      id,
      name
    FROM customers
    ORDER BY name ASC
  `;

    db.query(sql, (err, rows) => {
        if (err) return sendError(res, err);
        sendSuccess(res, rows, "ดึงรายชื่อลูกค้าสำเร็จ");
    });
});

// -------------------------------
// GET /api/regis/sme-companies
// ดึงรายชื่อบริษัทแบบย่อ (id + company_name เท่านั้น)
// -------------------------------
router.get("/sme-companies", authenticateToken, (req, res) => {
    const sql = `
    SELECT
      id,
      company_name
    FROM sme_company
    ORDER BY company_name ASC
  `;

    db.query(sql, (err, rows) => {
        if (err) return sendError(res, err);
        sendSuccess(res, rows, "ดึงรายชื่อบริษัทสำเร็จ");
    });
});

// -------------------------------
// GET /api/regis/:id
// ดึง regis 1 รายการ + join
// -------------------------------
router.get("/:id", authenticateToken, (req, res) => {
    const { id } = req.params;

    const sql = `
    SELECT
      r.id,
      r.regis_order_id,
      r.sme_company_id,
      sc.company_name              AS sme_company_name,

      r.created_by,
      u.username                   AS created_by_username,
      u.name                       AS created_by_name,

      r.regis_type,
      rt.type_code                 AS regis_type_code,
      rt.type_name                 AS regis_type_name,

      r.customer_id,
      c.customer_code,
      c.name                       AS customer_name,
      c.surname                    AS customer_surname,
      c.short_name                 AS customer_short_name,

      r.project_name,
      r.invoice_status,
      r.prepared_by,
      r.date_finish,
      r.created_at,
      r.updated_at
    FROM regis r
    JOIN sme_company sc ON r.sme_company_id = sc.id
    JOIN regis_type rt  ON r.regis_type     = rt.id
    JOIN customers c    ON r.customer_id    = c.id
    JOIN users u        ON r.created_by     = u.id
    WHERE r.id = ?
    LIMIT 1
  `;

    db.query(sql, [id], (err, results) => {
        if (err) return sendError(res, err);
        if (!results.length) {
            return sendError(res, "ไม่พบข้อมูล regis", 404);
        }
        sendSuccess(res, results[0], "ดึงข้อมูล regis สำเร็จ");
    });
});

// -------------------------------
// POST /api/regis
// สร้าง regis ใหม่ + auto generate regis_order_id + created_by จาก JWT
// -------------------------------
router.post("/", authenticateToken, async (req, res) => {
    try {
        const createdBy = req.user?.id;
        if (!createdBy) {
            return sendError(res, "Unauthorized: missing user", 401);
        }

        const {
            sme_company_id,
            regis_type,
            customer_id,
            project_name,
            invoice_status,
            prepared_by,
            date_finish,
        } = req.body || {};

        if (!sme_company_id || !regis_type || !customer_id) {
            return sendError(
                res,
                "กรุณาระบุ sme_company_id, regis_type และ customer_id ให้ครบถ้วน",
                400
            );
        }

        const allowedInvoiceStatus = ["invoice_issued", "no_invoice"];
        const finalInvoiceStatus =
            invoice_status && allowedInvoiceStatus.includes(invoice_status)
                ? invoice_status
                : "no_invoice";

        // 1) ดึงประเภทงานจาก regis_type เพื่อเอา prefix (เช่น RD)
        const [typeRows] = await db
            .promise()
            .query("SELECT id, type_name, type_code FROM regis_type WHERE id = ?", [
                regis_type,
            ]);

        if (!typeRows.length) {
            return sendError(res, "regis_type ไม่ถูกต้อง", 400);
        }

        const prefixName = typeRows[0].type_name; // เช่น "RD"

        // 2) สร้าง prefix YYMM
        const now = new Date();
        const yy = String(now.getFullYear()).slice(-2);
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const prefix = `${prefixName}-${yy}${mm}`; // RD-2511

        // 3) หาเลขลำดับล่าสุดของ prefix นี้
        const [seqRows] = await db
            .promise()
            .query(
                `
        SELECT
          MAX(CAST(RIGHT(regis_order_id, 4) AS UNSIGNED)) AS last_seq
        FROM regis
        WHERE regis_order_id LIKE ?
      `,
                [`${prefix}%`]
            );

        const lastSeq = seqRows[0]?.last_seq || 0;
        const nextSeq = lastSeq + 1;
        const seqStr = String(nextSeq).padStart(4, "0"); // 1 -> "0001"

        const regisOrderId = `${prefix}${seqStr}`; // RD-25110001

        // 4) INSERT regis
        const [insertResult] = await db
            .promise()
            .query(
                `
        INSERT INTO regis (
          sme_company_id,
          created_by,
          regis_order_id,
          regis_type,
          customer_id,
          project_name,
          invoice_status,
          prepared_by,
          date_finish
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
                [
                    sme_company_id,
                    createdBy,
                    regisOrderId,
                    regis_type,
                    customer_id,
                    project_name || null,
                    finalInvoiceStatus,
                    prepared_by || null,
                    date_finish || null,
                ]
            );

        const newId = insertResult.insertId;

        // 5) ดึงข้อมูลกลับ (join ครบ) ส่งให้ FE ใช้ต่อ
        const [rows] = await db
            .promise()
            .query(
                `
        SELECT
          r.id,
          r.regis_order_id,
          r.sme_company_id,
          sc.company_name              AS sme_company_name,

          r.created_by,
          u.username                   AS created_by_username,
          u.name                       AS created_by_name,

          r.regis_type,
          rt.type_code                 AS regis_type_code,
          rt.type_name                 AS regis_type_name,

          r.customer_id,
          c.customer_code,
          c.name                       AS customer_name,
          c.surname                    AS customer_surname,
          c.short_name                 AS customer_short_name,

          r.project_name,
          r.invoice_status,
          r.prepared_by,
          r.date_finish,
          r.created_at,
          r.updated_at
        FROM regis r
        JOIN sme_company sc ON r.sme_company_id = sc.id
        JOIN regis_type rt  ON r.regis_type     = rt.id
        JOIN customers c    ON r.customer_id    = c.id
        JOIN users u        ON r.created_by     = u.id
        WHERE r.id = ?
        LIMIT 1
      `,
                [newId]
            );

        sendSuccess(res, rows[0], "เพิ่ม regis สำเร็จ");
    } catch (err) {
        console.error("Error creating regis:", err);
        sendError(res, err);
    }
});

// -------------------------------
// PUT /api/regis/:id
// แก้ไข regis (partial update)
// ❗ regis_order_id / created_by ไม่ให้แก้จากภายนอก
// -------------------------------
router.put("/:id", authenticateToken, (req, res) => {
    const { id } = req.params;
    const {
        sme_company_id,
        regis_type,
        customer_id,
        project_name,
        invoice_status,
        prepared_by,
        date_finish,
    } = req.body || {};

    const fields = [];
    const params = [];

    if (sme_company_id !== undefined) {
        fields.push("sme_company_id = ?");
        params.push(sme_company_id);
    }
    if (regis_type !== undefined) {
        fields.push("regis_type = ?");
        params.push(regis_type);
    }
    if (customer_id !== undefined) {
        fields.push("customer_id = ?");
        params.push(customer_id);
    }
    if (project_name !== undefined) {
        fields.push("project_name = ?");
        params.push(project_name || null);
    }
    if (invoice_status !== undefined) {
        const allowedInvoiceStatus = ["invoice_issued", "no_invoice"];
        if (!allowedInvoiceStatus.includes(invoice_status)) {
            return sendError(
                res,
                "ค่า invoice_status ไม่ถูกต้อง (ต้องเป็น 'invoice_issued' หรือ 'no_invoice')",
                400
            );
        }
        fields.push("invoice_status = ?");
        params.push(invoice_status);
    }
    if (prepared_by !== undefined) {
        // เก็บเป็น string เฉย ๆ ตามที่ Fight บอก (ผู้อนุมัติ IV)
        fields.push("prepared_by = ?");
        params.push(prepared_by || null);
    }
    if (date_finish !== undefined) {
        fields.push("date_finish = ?");
        params.push(date_finish || null);
    }

    if (!fields.length) {
        return sendError(res, "ไม่มีข้อมูลสำหรับอัปเดต", 400);
    }

    const updateSql = `
    UPDATE regis
    SET ${fields.join(", ")}
    WHERE id = ?
  `;
    params.push(id);

    db.query(updateSql, params, (err, result) => {
        if (err) return sendError(res, err);
        if (result.affectedRows === 0) {
            return sendError(res, "ไม่พบ regis ที่ต้องการแก้ไข", 404);
        }

        // ดึงข้อมูลล่าสุดกลับ
        const selectSql = `
      SELECT
        r.id,
        r.regis_order_id,
        r.sme_company_id,
        sc.company_name              AS sme_company_name,

        r.created_by,
        u.username                   AS created_by_username,
        u.name                       AS created_by_name,

        r.regis_type,
        rt.type_code                 AS regis_type_code,
        rt.type_name                 AS regis_type_name,

        r.customer_id,
        c.customer_code,
        c.name                       AS customer_name,
        c.surname                    AS customer_surname,
        c.short_name                 AS customer_short_name,

        r.project_name,
        r.invoice_status,
        r.prepared_by,
        r.date_finish,
        r.created_at,
        r.updated_at
      FROM regis r
      JOIN sme_company sc ON r.sme_company_id = sc.id
      JOIN regis_type rt  ON r.regis_type     = rt.id
      JOIN customers c    ON r.customer_id    = c.id
      JOIN users u        ON r.created_by     = u.id
      WHERE r.id = ?
      LIMIT 1
    `;

        db.query(selectSql, [id], (err2, rows2) => {
            if (err2) return sendError(res, err2);
            sendSuccess(res, rows2[0], "แก้ไข regis สำเร็จ");
        });
    });
});

// -------------------------------
// DELETE /api/regis/:id
// -------------------------------
router.delete("/:id", authenticateToken, (req, res) => {
    const { id } = req.params;

    const sql = "DELETE FROM regis WHERE id = ?";

    db.query(sql, [id], (err, result) => {
        if (err) return sendError(res, err);
        if (result.affectedRows === 0) {
            return sendError(res, "ไม่พบ regis ที่ต้องการลบ", 404);
        }
        sendSuccess(res, { id: Number(id) }, "ลบ regis สำเร็จ");
    });
});

module.exports = router;
