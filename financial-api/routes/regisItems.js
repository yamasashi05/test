const express = require("express");
const router = express.Router();
const pool = require("../db");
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
    message:
      typeof error === "string"
        ? error
        : error.message || "Internal Server Error",
  });
}


//-------------------------------
//GET regis items
//-------------------------------

router.get("/", authenticateToken, async (req, res) => {
  try {
    const { regis_id } = req.query; 

    let sql = "SELECT * FROM regis_items";
    const params = [];

    if (regis_id) {
      sql += " WHERE regis_id = ?";
      params.push(regis_id);
    }

    sql += " ORDER BY id DESC";

    const [rows] = await pool.promise().query(sql, params);

    sendSuccess(res, rows);
  } catch (error) {
    sendError(res, error);
  }
});

//-------------------------------
// regis id
//-------------------------------
router.get("/regis", authenticateToken, async (req, res) => {
  try {
    const { id } = req.query;

    let sql = `
            SELECT r.*, ri.id AS regis_item_id, ri.product_code, ri.quantity, ri.amount
            FROM regis r
            LEFT JOIN regis_items ri ON ri.regis_id = r.id
        `;
    let params = [];

    if (id) {
      sql += " WHERE r.id = ?";
      params.push(id);
    }

    sql += " ORDER BY r.id, r.regis_order_id";

    const [rows] = await pool.promise().query(sql, params);

    sendSuccess(res, rows);
  } catch (error) {
    console.error("Error fetching regis:", error);
    sendError(res, error);
  }
});

//-------------------------------
// regisitem+chartsofaccoutssub
//-------------------------------

router.get("/chart_of_accounts_sub", authenticateToken, async (req, res) => {
  try {
    const { sub_account_id } = req.query;

    let sql = "SELECT * FROM chart_of_accounts_sub";
    let params = [];

    if (sub_account_id) {
      sql += " WHERE sub_account_id = ?";
      params.push(sub_account_id);
    }

    sql += " ORDER BY sub_account_id, product_code";

    const [rows] = await pool.promise().query(sql, params);

    sendSuccess(res, rows);
  } catch (error) {
    console.error("Error fetching sub accounts:", error);
    sendError(res, error);
  }
});



// GET /regis-items/:id (เฉพาะ id)
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const sql = "SELECT * FROM regis_items WHERE id = ?";

    const [rows] = await pool.promise().query(sql, [id]);

    if (rows.length === 0) {
      return sendError(res, "Item not found", 404);
    }

    sendSuccess(res, rows[0]);
  } catch (error) {
    sendError(res, error);
  }
});


// -------------------------------
// POST (เพิ่มข้อมูลใหม่) - รองรับ Promise/Async-Await
// -------------------------------
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { regis_id, product_code, quantity, amount, description } = req.body;

    const created_by = req.user?.id || req.user?.user_id || 0;

    if (!regis_id || !product_code) {
      return sendError(res, "กรุณาระบุ regis_id และ product_code", 400);
    }

    const sql = `
            INSERT INTO regis_items 
            (regis_id, product_code, quantity, amount, description, created_by, created_at, updated_at) 
            VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())
        `;

    const values = [
      regis_id,
      product_code,
      quantity || 1,
      amount || 0.0,
      description || null,
      created_by,
    ];

    const [result] = await pool.promise().query(sql, values);

    sendSuccess(res, {
      id: result.insertId,
      regis_id,
      product_code,
      message: "เพิ่มข้อมูลสำเร็จ",
    });
  } catch (error) {
    console.error("Database Error:", error);
    sendError(res, error);
  }
});

// -------------------------------
// PUT (แก้ไขข้อมูล) - รองรับ Promise/Async-Await
// -------------------------------
router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { regis_id, product_code, quantity, amount, description } = req.body;

    if (!id) {
      return sendError(res, "กรุณาระบุ id ของรายการที่ต้องการแก้ไข", 400);
    }

    const sql = `
        UPDATE regis_items
        SET regis_id = ?,
            product_code = ?,
            quantity = ?,
            amount = ?,
            description = ?,
            updated_at = NOW()
        WHERE id = ?`;

    const values = [regis_id, product_code, quantity, amount, description, id];

    const [result] = await pool.promise().query(sql, values);

    if (result.affectedRows === 0) {
      return sendError(res, "ไม่พบข้อมูลที่ต้องการแก้ไข", 404);
    }

    sendSuccess(
      res,
      { id, regis_id, product_code, quantity, amount, description },
      "แก้ไขข้อมูลสำเร็จ"
    );
  } catch (error) {
    console.error("Update Error:", error);
    sendError(res, error);
  }
});

// -------------------------------
// DELETE (ลบข้อมูล) - รองรับ Promise/Async-Await
// -------------------------------
router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return sendError(res, "กรุณาระบุ id ของรายการที่ต้องการลบ", 400);
    }

    const sql = "DELETE FROM regis_items WHERE id = ?";
    const [result] = await pool.promise().query(sql, [id]);

    if (result.affectedRows === 0) {
      return sendError(res, "ไม่พบข้อมูลที่ต้องการลบ", 404);
    }

    sendSuccess(res, { id, message: "ลบข้อมูลสำเร็จ" });
  } catch (error) {
    console.error("Delete Error:", error);
    sendError(res, error);
  }
});

module.exports = router;
