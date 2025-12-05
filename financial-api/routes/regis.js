const express = require("express");
const router = express.Router();
const db = require("../db");
const authenticateToken = require("../middleware/authenticateToken");

function sendSuccess(res, data, message = "success") {
    res.json({ success: true, message, data });
}

function sendError(res, error, status = 500) {
    console.error("[regis error]:", error);
    res.status(status).json({
        success: false,
        message:
            typeof error === "string"
                ? error
                : error?.message || "Internal Server Error",
    });
}

async function generateRegisOrderId(conn, regisTypeId) {
    const [typeRows] = await conn.query(
        "SELECT type_name FROM regis_type WHERE id = ? LIMIT 1",
        [regisTypeId]
    );

    if (!typeRows.length) {
        throw new Error("ไม่พบ regis_type ที่ระบุ (generateRegisOrderId)");
    }

    const typeName = typeRows[0].type_name;

    const now = new Date();
    const year = now.getFullYear() % 100;
    const month = now.getMonth() + 1;

    const yy = String(year).padStart(2, "0");
    const mm = String(month).padStart(2, "0");

    const prefix = `${typeName}-${yy}${mm}`;

    const [rows] = await conn.query(
        `
      SELECT regis_order_id
      FROM regis
      WHERE regis_order_id LIKE ?
      ORDER BY regis_order_id DESC
      LIMIT 1
      FOR UPDATE
    `,
        [prefix + "%"]
    );

    let nextSeq = 1;
    if (rows.length) {
        const lastId = rows[0].regis_order_id;
        const match = lastId.match(/(\d+)$/);
        if (match) {
            nextSeq = parseInt(match[1], 10) + 1;
        }
    }

    const seqStr = String(nextSeq).padStart(4, "0");
    return `${prefix}-${seqStr}`;
}

async function previewNextRegisOrderId(regisTypeId) {
    const [typeRows] = await db
        .promise()
        .query("SELECT type_name FROM regis_type WHERE id = ? LIMIT 1", [
            regisTypeId,
        ]);

    if (!typeRows.length) {
        throw new Error("ไม่พบ regis_type ที่ระบุ (previewNextRegisOrderId)");
    }

    const typeName = typeRows[0].type_name;

    const now = new Date();
    const year = now.getFullYear() % 100;
    const month = now.getMonth() + 1;
    const yy = String(year).padStart(2, "0");
    const mm = String(month).padStart(2, "0");

    const prefix = `${typeName}-${yy}${mm}`;

    const [rows] = await db
        .promise()
        .query(
            `
      SELECT regis_order_id
      FROM regis
      WHERE regis_order_id LIKE ?
      ORDER BY regis_order_id DESC
      LIMIT 1
    `,
            [prefix + "%"]
        );

    let nextSeq = 1;
    if (rows.length) {
        const lastId = rows[0].regis_order_id;
        const match = lastId.match(/(\d+)$/);
        if (match) {
            nextSeq = parseInt(match[1], 10) + 1;
        }
    }

    const seqStr = String(nextSeq).padStart(4, "0");
    return `${prefix}-${seqStr}`;
}

/**
 * GET /api/regis
 * list regis (+ option include_items)
 */
router.get("/", authenticateToken, async (req, res) => {
    try {
        const { regis_type, limit, include_items } = req.query;
        const withItems = include_items === "1";

        let sql = `
      SELECT
        r.id,
        r.regis_order_id,
        r.sme_company_id,
        sc.company_name              AS sme_company_name,
        sc.tax_id                    AS sme_company_tax_id,
        sc.name_en                   AS sme_company_name_en,
        sc.address                   AS sme_company_address,
        sc.branch                    AS sme_company_branch,
        sc.tel                       AS sme_company_tel,
        sc.email                     AS sme_company_email,
        sc.website                   AS sme_company_website,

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

        c.tax_id                     AS customer_tax_id,
        c.address,
        c.subdistrict,
        c.district,
        c.province,
        c.zipcode,

        r.project_name,
        r.invoice_status,
        r.prepared_by,
        r.date_finish,

        r.subtotal,
        r.discount,
        r.vat,
        r.wht,
        r.total,

        r.created_at,
        r.updated_at
      FROM regis r
      LEFT JOIN sme_company sc ON r.sme_company_id = sc.id
      JOIN regis_type rt  ON r.regis_type     = rt.id
      JOIN customers c    ON r.customer_id    = c.id
      JOIN users u        ON r.created_by     = u.id
    `;

        const params = [];

        if (regis_type) {
            sql += " WHERE r.regis_type = ? ";
            params.push(regis_type);
        }

        sql += " ORDER BY r.created_at DESC, r.id DESC ";

        if (limit) {
            sql += " LIMIT ? ";
            params.push(parseInt(limit, 10) || 1);
        }

        const [rows] = await db.promise().query(sql, params);

        if (!withItems || rows.length === 0) {
            return sendSuccess(res, rows, "ดึงรายการ regis สำเร็จ");
        }

        const ids = rows.map((r) => r.id);
        const [itemRows] = await db.promise().query(
            `
        SELECT
          i.id,
          i.regis_id,
          i.product_code,
          coa.product_name,
          i.quantity,
          i.amount,
          i.description,
          i.item_discount,
          i.item_wht_mode,
          i.item_wht_value,
          i.item_vat_percent,
          i.remark,
          i.created_by,
          i.created_at,
          i.updated_at
        FROM regis_items i
        LEFT JOIN chart_of_accounts_sub coa
          ON i.product_code = coa.product_code
        WHERE i.regis_id IN (?)
        ORDER BY i.regis_id, i.id
      `,
            [ids]
        );

        const grouped = {};
        itemRows.forEach((it) => {
            if (!grouped[it.regis_id]) grouped[it.regis_id] = [];
            grouped[it.regis_id].push(it);
        });

        const resultWithItems = rows.map((r) => ({
            ...r,
            items: grouped[r.id] || [],
        }));

        return sendSuccess(res, resultWithItems, "ดึงรายการ regis + items สำเร็จ");
    } catch (err) {
        console.error("GET /api/regis error:", err);
        return sendError(res, err);
    }
});

/**
 * GET /api/regis/customers
 */
router.get("/customers", authenticateToken, (req, res) => {
    const sql = `
    SELECT
      id,
      name,
      tax_id,
      address,
      subdistrict,
      district,
      province,
      zipcode
    FROM customers
    ORDER BY name ASC
  `;

    db.query(sql, (err, rows) => {
        if (err) return sendError(res, err);
        sendSuccess(res, rows, "ดึงรายชื่อลูกค้าสำเร็จ");
    });
});

/**
 * GET /api/regis/sme-companies
 * ใช้ตอนเลือกบริษัท SME ในฟอร์ม
 */
router.get("/sme-companies", authenticateToken, (req, res) => {
    const sql = `
    SELECT
      id,
      company_name,
      tax_id,
      name_en,
      address,
      branch,
      tel,
      email,
      website
    FROM sme_company
    ORDER BY company_name ASC
  `;

    db.query(sql, (err, rows) => {
        if (err) return sendError(res, err);
        sendSuccess(res, rows, "ดึงรายชื่อบริษัทสำเร็จ");
    });
});

/**
 * GET /api/regis/next-order-id?regis_type=...
 */
router.get("/next-order-id", authenticateToken, async (req, res) => {
    try {
        const { regis_type } = req.query;
        if (!regis_type) {
            return sendError(res, "กรุณาระบุ regis_type (query string)", 400);
        }

        const nextId = await previewNextRegisOrderId(regis_type);
        return sendSuccess(
            res,
            { regis_order_id: nextId },
            "preview next regis_order_id สำเร็จ"
        );
    } catch (err) {
        console.error("GET /api/regis/next-order-id error:", err);
        return sendError(res, err);
    }
});

/**
 * GET /api/regis/:id/form
 * ใช้สำหรับดึงข้อมูลไปแสดงในฟอร์ม (header + items)
 */
router.get("/:id/form", authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        const [headerRows] = await db.promise().query(
            `
      SELECT
        r.id,
        r.regis_order_id,
        r.project_name,
        r.invoice_status,
        r.prepared_by,
        r.date_finish,

        r.regis_type,
        rt.type_name      AS regis_type_name,

        r.sme_company_id,
        sc.company_name   AS sme_company_name,
        sc.tax_id         AS sme_company_tax_id,
        sc.name_en        AS sme_company_name_en,
        sc.address        AS sme_company_address,
        sc.branch         AS sme_company_branch,
        sc.tel            AS sme_company_tel,
        sc.email          AS sme_company_email,
        sc.website        AS sme_company_website,

        r.customer_id,
        c.name            AS customer_name,
        c.tax_id          AS customer_tax_id,
        c.address,
        c.subdistrict,
        c.district,
        c.province,
        c.zipcode,

        r.subtotal,
        r.discount,
        r.vat,
        r.wht,
        r.total,

        r.created_at,
        r.updated_at

      FROM regis r
      LEFT JOIN sme_company sc ON r.sme_company_id = sc.id
      JOIN regis_type rt  ON r.regis_type     = rt.id
      JOIN customers c    ON r.customer_id    = c.id
      WHERE r.id = ?
      LIMIT 1
      `,
            [id]
        );

        if (!headerRows.length) {
            return sendError(res, "ไม่พบ regis ที่ต้องการ", 404);
        }

        const header = headerRows[0];

        const [itemRows] = await db.promise().query(
            `
      SELECT
        i.id,
        i.regis_id,
        i.product_code,
        coa.product_name,
        CONCAT(i.product_code, ' - ', coa.product_name) AS product_label,
        i.quantity,
        i.amount,
        i.description,

        i.item_discount,
        i.item_wht_mode,
        i.item_wht_value,
        i.item_vat_percent,
        i.remark,

        i.created_by,
        i.created_at,
        i.updated_at
      FROM regis_items i
      LEFT JOIN chart_of_accounts_sub coa
        ON i.product_code = coa.product_code
      WHERE i.regis_id = ?
      ORDER BY i.id ASC
      `,
            [id]
        );

        return sendSuccess(
            res,
            {
                order: header,
                items: itemRows,
            },
            "ดึงข้อมูลฟอร์ม regis สำเร็จ"
        );
    } catch (err) {
        console.error("GET /api/regis/:id/form error:", err);
        return sendError(res, err);
    }
});

/**
 * GET /api/regis/:id
 * ดึง header รายการเดียว
 */
router.get("/:id", authenticateToken, (req, res) => {
    const { id } = req.params;

    const sql = `
    SELECT
      r.id,
      r.regis_order_id,
      r.sme_company_id,
      sc.company_name              AS sme_company_name,
      sc.tax_id                    AS sme_company_tax_id,
      sc.name_en                   AS sme_company_name_en,
      sc.address                   AS sme_company_address,
      sc.branch                    AS sme_company_branch,
      sc.tel                       AS sme_company_tel,
      sc.email                     AS sme_company_email,
      sc.website                   AS sme_company_website,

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

      r.subtotal,
      r.discount,
      r.vat,
      r.wht,
      r.total,

      r.created_at,
      r.updated_at
    FROM regis r
    LEFT JOIN sme_company sc ON r.sme_company_id = sc.id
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

/**
 * POST /api/regis
 * สร้าง regis + items
 */
router.post("/", authenticateToken, async (req, res) => {
    let conn;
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
            items,

            subtotal,
            discount,
            vat,
            wht,
            total,
        } = req.body || {};

        if (!regis_type || !customer_id) {
            return sendError(
                res,
                "กรุณาระบุ regis_type และ customer_id ให้ครบถ้วน",
                400
            );
        }

        const safeSmeCompanyId = sme_company_id ? Number(sme_company_id) : null;

        const allowedInvoiceStatus = ["invoice_issued", "no_invoice"];
        const finalInvoiceStatus =
            invoice_status && allowedInvoiceStatus.includes(invoice_status)
                ? invoice_status
                : "no_invoice";

        const safeSubtotal = Number(subtotal) || 0;
        const safeDiscount = Number(discount) || 0;
        const safeVat = Number(vat) || 0;
        const safeWht = Number(wht) || 0;
        const safeTotal = Number(total) || 0;

        conn = await db.promise().getConnection();
        await conn.beginTransaction();

        const regis_order_id = await generateRegisOrderId(conn, regis_type);

        const [dup] = await conn.query(
            "SELECT id FROM regis WHERE regis_order_id = ? LIMIT 1",
            [regis_order_id]
        );
        if (dup.length) {
            await conn.rollback();
            conn.release();
            conn = null;
            return sendError(
                res,
                `regis_order_id ซ้ำโดยไม่คาดคิด (${regis_order_id})`,
                400
            );
        }

        // 1. Insert Header
        const [insertResult] = await conn.query(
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
          date_finish,
          subtotal,
          discount,
          vat,
          wht,
          total
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
            [
                safeSmeCompanyId,
                createdBy,
                regis_order_id,
                regis_type,
                customer_id,
                project_name || null,
                finalInvoiceStatus,
                prepared_by || null,
                date_finish || null,
                safeSubtotal,
                safeDiscount,
                safeVat,
                safeWht,
                safeTotal,
            ]
        );

        const newRegisId = insertResult.insertId;

        // 2. Insert Items
        if (Array.isArray(items) && items.length > 0) {
            for (const rawItem of items) {
                if (!rawItem) continue;
                const {
                    product_code,
                    quantity,
                    amount,
                    description,
                    item_discount,
                    item_wht_mode,
                    item_wht_value,
                    item_vat_percent,
                    remark,
                    is_description_only, // ✅ รับค่า Flag มาด้วย
                } = rawItem;

                // ✅ ตรวจสอบว่าเป็น Description Only หรือไม่
                const isDesc =
                    is_description_only === true ||
                    is_description_only === 1 ||
                    is_description_only === "1" ||
                    is_description_only === "DESCRIPTION";

                // ✅ ถ้าไม่ใช่ Desc Only และไม่มี product code ให้ข้าม
                if (!isDesc && !product_code) continue;

                const qty = Number(quantity) || 1;
                const amt = Number(amount) || 0;
                const disc = Number(item_discount) || 0;
                const whtMode =
                    item_wht_mode === "percent" || item_wht_mode === "amount"
                        ? item_wht_mode
                        : "none";
                const whtVal = Number(item_wht_value) || 0;
                // ถ้าเป็น desc only ให้ vat เป็น 0 หรือ null ไปเลยก็ได้
                const vatPct = isDesc ? 0 : (Number(item_vat_percent) || 0);

                await conn.query(
                    `
            INSERT INTO regis_items (
              regis_id,
              product_code,
              quantity,
              amount,
              description,
              item_discount,
              item_wht_mode,
              item_wht_value,
              item_vat_percent,
              remark,
              is_description_only, -- ✅ เพิ่มคอลัมน์
              created_by
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
                    [
                        newRegisId,
                        product_code || "", // ถ้า desc only อาจไม่มี code
                        qty,
                        amt,
                        description || null,
                        disc,
                        whtMode,
                        whtVal,
                        vatPct,
                        remark || null,
                        isDesc ? 1 : 0, // ✅ บันทึกค่า 1/0
                        createdBy,
                    ]
                );
            }
        }

        await conn.commit();
        conn.release();
        conn = null;

        // 3. Fetch Created Data (เพื่อ Return กลับไปให้ Frontend)
        const [headerRows] = await db.promise().query(
            `
        SELECT
          r.id,
          r.regis_order_id,
          r.sme_company_id,
          sc.company_name              AS sme_company_name,
          sc.tax_id                    AS sme_company_tax_id,
          sc.name_en                   AS sme_company_name_en,
          sc.address                   AS sme_company_address,
          sc.branch                    AS sme_company_branch,
          sc.tel                       AS sme_company_tel,
          sc.email                     AS sme_company_email,
          sc.website                   AS sme_company_website,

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

          r.subtotal,
          r.discount,
          r.vat,
          r.wht,
          r.total,

          r.created_at,
          r.updated_at
        FROM regis r
        LEFT JOIN sme_company sc ON r.sme_company_id = sc.id
        JOIN regis_type rt  ON r.regis_type     = rt.id
        JOIN customers c    ON r.customer_id    = c.id
        JOIN users u        ON r.created_by     = u.id
        WHERE r.id = ?
        LIMIT 1
      `,
            [newRegisId]
        );

        const [itemRows] = await db.promise().query(
            `
        SELECT
          i.id,
          i.regis_id,
          i.product_code,
          coa.product_name,
          CONCAT(i.product_code, ' - ', coa.product_name) AS product_label,
          i.quantity,
          i.amount,
          i.description,
          i.item_discount,
          i.item_wht_mode,
          i.item_wht_value,
          i.item_vat_percent,
          i.remark,
          i.is_description_only, -- ✅ อย่าลืม Select กลับไปให้ Frontend ด้วย
          i.created_by,
          i.created_at,
          i.updated_at
        FROM regis_items i
        LEFT JOIN chart_of_accounts_sub coa
          ON i.product_code = coa.product_code
        WHERE i.regis_id = ?
        ORDER BY i.id ASC
      `,
            [newRegisId]
        );

        return sendSuccess(
            res,
            {
                order: headerRows[0],
                items: itemRows,
            },
            "เพิ่ม regis พร้อม items สำเร็จ"
        );
    } catch (err) {
        if (conn) {
            try {
                await conn.rollback();
            } catch (_) { }
            conn.release();
        }

        console.error("Error creating regis with items:", err);

        if (err.code === "ER_DUP_ENTRY") {
            return sendError(
                res,
                "regis_order_id นี้ถูกใช้แล้ว (DB กันซ้ำ)",
                400
            );
        }

        return sendError(res, err);
    }
});

/**
 * PUT /api/regis/:id
 * แก้ไข regis + items ทั้งชุด
 */
router.put("/:id", authenticateToken, async (req, res) => {
    const { id } = req.params;
    let conn;

    try {
        const {
            sme_company_id,
            regis_type,
            customer_id,
            project_name,
            invoice_status,
            prepared_by,
            date_finish,

            // 💰 ตัวเลขสรุป
            subtotal,
            discount,
            vat,
            wht,
            total,

            // 🧾 รายการสินค้า/บริการ จาก frontend
            items,
        } = req.body || {};

        conn = await db.promise().getConnection();
        await conn.beginTransaction();

        // ---- เช็คว่ามี regis นี้จริงไหม ----
        const [existRows] = await conn.query(
            "SELECT id FROM regis WHERE id = ? LIMIT 1",
            [id]
        );
        if (!existRows.length) {
            await conn.rollback();
            conn.release();
            conn = null;
            return sendError(res, "ไม่พบ regis ที่ต้องการแก้ไข", 404);
        }

        // ---- สร้างชุด field สำหรับ UPDATE ----
        const fields = [];
        const params = [];

        if (sme_company_id !== undefined) {
            const safeSmeCompanyId = sme_company_id ? Number(sme_company_id) : null;
            fields.push("sme_company_id = ?");
            params.push(safeSmeCompanyId);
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
                await conn.rollback();
                conn.release();
                conn = null;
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
            fields.push("prepared_by = ?");
            params.push(prepared_by || null);
        }
        if (date_finish !== undefined) {
            fields.push("date_finish = ?");
            params.push(date_finish || null);
        }

        // 💰 อัปเดตตัวเงิน
        if (subtotal !== undefined) {
            fields.push("subtotal = ?");
            params.push(Number(subtotal) || 0);
        }
        if (discount !== undefined) {
            fields.push("discount = ?");
            params.push(Number(discount) || 0);
        }
        if (vat !== undefined) {
            fields.push("vat = ?");
            params.push(Number(vat) || 0);
        }
        if (wht !== undefined) {
            fields.push("wht = ?");
            params.push(Number(wht) || 0);
        }
        if (total !== undefined) {
            fields.push("total = ?");
            params.push(Number(total) || 0);
        }

        if (!fields.length) {
            await conn.rollback();
            conn.release();
            conn = null;
            return sendError(res, "ไม่มีข้อมูลสำหรับอัปเดต", 400);
        }

        // ใส่ updated_at ด้วย
        fields.push("updated_at = NOW()");

        const updateSql = `
      UPDATE regis
      SET ${fields.join(", ")}
      WHERE id = ?
    `;
        params.push(id);

        const [updateResult] = await conn.query(updateSql, params);
        if (updateResult.affectedRows === 0) {
            await conn.rollback();
            conn.release();
            conn = null;
            return sendError(res, "ไม่พบ regis ที่ต้องการแก้ไข", 404);
        }

        // -----------------------------
        // 🧾 จัดการ regis_items ใหม่
        // -----------------------------
        if (Array.isArray(items)) {
            // ลบของเดิม
            await conn.query("DELETE FROM regis_items WHERE regis_id = ?", [id]);

            const createdBy = req.user?.id;

            for (const rawItem of items) {
                if (!rawItem) continue;

                const {
                    product_code,
                    quantity,
                    amount,
                    description,
                    item_discount,
                    item_wht_mode,
                    item_wht_value,
                    item_vat_percent,
                    remark,
                } = rawItem;

                if (!product_code) continue;

                const qty = Number(quantity) || 1;
                const amt = Number(amount) || 0;
                const disc = Number(item_discount) || 0;
                const whtMode =
                    item_wht_mode === "percent" || item_wht_mode === "amount"
                        ? item_wht_mode
                        : "none";
                const whtVal = Number(item_wht_value) || 0;
                const vatPct = Number(item_vat_percent) || 0;

                await conn.query(
                    `
          INSERT INTO regis_items (
            regis_id,
            product_code,
            quantity,
            amount,
            description,
            item_discount,
            item_wht_mode,
            item_wht_value,
            item_vat_percent,
            remark,
            created_by
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
                    [
                        id,
                        product_code,
                        qty,
                        amt,
                        description || null,
                        disc,
                        whtMode,
                        whtVal,
                        vatPct,
                        remark || null,
                        createdBy,
                    ]
                );
            }
        }

        await conn.commit();
        conn.release();
        conn = null;

        // ดึงข้อมูลใหม่ส่งกลับ (จะใช้โชว์ต่อได้เลย)
        const [headerRows] = await db.promise().query(
            `
      SELECT
        r.id,
        r.regis_order_id,
        r.sme_company_id,
        sc.company_name              AS sme_company_name,
        sc.tax_id                    AS sme_company_tax_id,
        sc.name_en                   AS sme_company_name_en,
        sc.address                   AS sme_company_address,
        sc.branch                    AS sme_company_branch,
        sc.tel                       AS sme_company_tel,
        sc.email                     AS sme_company_email,
        sc.website                   AS sme_company_website,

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

        r.subtotal,
        r.discount,
        r.vat,
        r.wht,
        r.total,

        r.created_at,
        r.updated_at
      FROM regis r
      LEFT JOIN sme_company sc ON r.sme_company_id = sc.id
      JOIN regis_type rt  ON r.regis_type     = rt.id
      JOIN customers c    ON r.customer_id    = c.id
      JOIN users u        ON r.created_by     = u.id
      WHERE r.id = ?
      LIMIT 1
    `,
            [id]
        );

        const [itemRows] = await db.promise().query(
            `
      SELECT
        i.id,
        i.regis_id,
        i.product_code,
        coa.product_name,
        CONCAT(i.product_code, ' - ', coa.product_name) AS product_label,
        i.quantity,
        i.amount,
        i.description,
        i.item_discount,
        i.item_wht_mode,
        i.item_wht_value,
        i.item_vat_percent,
        i.remark,
        i.created_by,
        i.created_at,
        i.updated_at
      FROM regis_items i
      LEFT JOIN chart_of_accounts_sub coa
        ON i.product_code = coa.product_code
      WHERE i.regis_id = ?
      ORDER BY i.id ASC
    `,
            [id]
        );

        return sendSuccess(
            res,
            {
                order: headerRows[0],
                items: itemRows,
            },
            "แก้ไข regis พร้อม items สำเร็จ"
        );
    } catch (err) {
        if (conn) {
            try { await conn.rollback(); } catch (_) { }
            conn.release();
        }
        console.error("PUT /api/regis/:id error:", err);
        return sendError(res, err);
    }
});

/**
 * DELETE /api/regis/:id
 */
router.delete("/:id", authenticateToken, async (req, res) => {
    const { id } = req.params;
    let conn;

    try {
        conn = await db.promise().getConnection();
        await conn.beginTransaction();

        await conn.query(
            "DELETE FROM regis_items WHERE regis_id = ?",
            [id]
        );

        const [result] = await conn.query(
            "DELETE FROM regis WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            await conn.rollback();
            conn.release();
            return sendError(res, "ไม่พบ regis ที่ต้องการลบ", 404);
        }

        await conn.commit();
        conn.release();

        return sendSuccess(
            res,
            { id: Number(id) },
            "ลบ regis และรายการ regis_items สำเร็จ"
        );
    } catch (err) {
        if (conn) {
            try {
                await conn.rollback();
            } catch (_) { }
            conn.release();
        }
        console.error("DELETE /api/regis/:id error:", err);
        return sendError(res, err);
    }
});

module.exports = router;
