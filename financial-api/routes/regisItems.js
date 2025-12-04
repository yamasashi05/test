const express = require("express");
const router = express.Router();
const db = require("../db");
const authenticateToken = require("../middleware/authenticateToken");

// -------------------------------
// Helper: Response format
// -------------------------------
function sendSuccess(res, data, message = "success") {
    res.json({ success: true, message, data });
}

function sendError(res, error, status = 500) {
    console.error("[regis_items error]:", error);
    res.status(status).json({
        success: false,
        message: typeof error === "string" ? error : error.message,
    });
}


// -------------------------------
// GET /api/regis-items?regis_id=1
// ดึง regis_items ของเอกสาร regis เฉพาะชุด
// -------------------------------
router.get("/", authenticateToken, async (req, res) => {
    try {
        const { regis_id } = req.query;

        let sql = `
            SELECT 
                i.*,
                coa.product_name,
                CONCAT(i.product_code, ' - ', coa.product_name) AS product_label
            FROM regis_items i
            LEFT JOIN chart_of_accounts_sub coa
                ON i.product_code = coa.product_code
        `;
        const params = [];

        if (regis_id) {
            sql += " WHERE i.regis_id = ?";
            params.push(regis_id);
        }

        sql += " ORDER BY i.id ASC";

        const [rows] = await db.promise().query(sql, params);
        return sendSuccess(res, rows);
    } catch (error) {
        return sendError(res, error);
    }
});

// -------------------------------
// GET /api/regis-items/:id
// ดึง regis_item รายการเดียว
// -------------------------------
router.get("/:id", authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        const sql = `
            SELECT 
                i.*,
                coa.product_name,
                CONCAT(i.product_code, ' - ', coa.product_name) AS product_label
            FROM regis_items i
            LEFT JOIN chart_of_accounts_sub coa
                ON i.product_code = coa.product_code
            WHERE i.id = ?
            LIMIT 1
        `;

        const [rows] = await db.promise().query(sql, [id]);

        if (!rows.length) return sendError(res, "Item not found", 404);

        return sendSuccess(res, rows[0]);
    } catch (error) {
        return sendError(res, error);
    }
});


// -------------------------------
// POST /api/regis-items
// เพิ่มรายการสินค้าใหม่ใน regis
// -------------------------------
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { regis_id, product_code, quantity, amount, description } = req.body || {};

        if (!regis_id || !product_code)
            return sendError(res, "กรุณาระบุ regis_id และ product_code", 400);

        const created_by = req.user?.id;

        const sql = `
            INSERT INTO regis_items 
            (regis_id, product_code, quantity, amount, description, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())
        `;

        const params = [
            regis_id,
            product_code,
            quantity || 1,
            amount || 0.0,
            description || null,
            created_by,
        ];

        const [result] = await db.promise().query(sql, params);

        return sendSuccess(res, {
            id: result.insertId,
            regis_id,
            product_code,
        }, "เพิ่มรายการสินค้าสำเร็จ");
    } catch (error) {
        return sendError(res, error);
    }
});

// -------------------------------
// PUT /api/regis-items/:id
// แก้ไขรายการสินค้า
// -------------------------------
router.put("/:id", authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;
        const { product_code, quantity, amount, description } = req.body;

        const sql = `
            UPDATE regis_items
            SET 
                product_code = ?,
                quantity = ?,
                amount = ?,
                description = ?,
                updated_at = NOW()
            WHERE id = ?
        `;

        const params = [product_code, quantity, amount, description, id];

        const [result] = await db.promise().query(sql, params);

        if (result.affectedRows === 0)
            return sendError(res, "ไม่พบข้อมูลสำหรับอัปเดต", 404);

        return sendSuccess(res, { id }, "อัปเดตรายการสินค้าเรียบร้อย");
    } catch (error) {
        return sendError(res, error);
    }
  })

//     const sql = `
//         UPDATE regis_items
//         SET regis_id = ?,
//             product_code = ?,
//             quantity = ?,
//             amount = ?,
//             description = ?,
//             updated_at = NOW()
//         WHERE id = ?`;

//     const values = [regis_id, product_code, quantity, amount, description, id];

//     const [result] = await pool.promise().query(sql, values);

//     if (!regis_id && !product_code && !quantity && !amount && !description) {
//     return sendError(res, "ไม่มีข้อมูลสำหรับอัปเดต", 400);
// }

//     if (result.affectedRows === 0) {
//       return sendError(res, "ไม่พบข้อมูลที่ต้องการแก้ไข", 404);
//     }

//     sendSuccess(
//       res,
//       { id, regis_id, product_code, quantity, amount, description },
//       "แก้ไขข้อมูลสำเร็จ"
//     );
//   } catch (error) {
//     console.error("Update Error:", error);
//     sendError(res, error);
//   }

// });

// -------------------------------
// DELETE /api/regis-items/:id
// -------------------------------
router.delete("/:id", authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        const sql = "DELETE FROM regis_items WHERE id = ?";
        const [result] = await db.promise().query(sql, [id]);

        if (result.affectedRows === 0)
            return sendError(res, "ไม่พบข้อมูลที่ต้องการลบ", 404);

        return sendSuccess(res, { id }, "ลบรายการสินค้าเรียบร้อย");
    } catch (error) {
        return sendError(res, error);
    }
});

module.exports = router;
