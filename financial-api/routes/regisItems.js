const express = require('express');
const router = express.Router();
const pool = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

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

router.get('/', authenticateToken, async (req, res) => {
    try {
        const sql = "SELECT * FROM regis_items ORDER BY id DESC";

        // ✅ ใช้ .promise() เพื่อให้ query คืน Promise
        const [rows] = await pool.promise().query(sql);

        sendSuccess(res, rows);
    } catch (error) {
        sendError(res, error);
    }
});

// Route ดึงข้อมูลตาม id
router.get('/:id', authenticateToken, async (req, res) => {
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
// 4. POST (เพิ่มข้อมูลใหม่) - รองรับ Promise/Async-Await
// -------------------------------
router.post('/', authenticateToken, async (req, res) => {
    try {
        // 1. รับค่าจาก Frontend
        const { regis_id, product_code, quantity, amount, description } = req.body;
        
        // 2. ดึง User ID จาก Token (กัน Error กรณีไม่มี Token)
        const created_by = req.user?.id || req.user?.user_id || 0; 

        // 3. Validation: เช็คค่าที่จำเป็น
        if (!regis_id || !product_code) {
            return sendError(res, "กรุณาระบุ regis_id และ product_code", 400);
        }

        // 4. เตรียม SQL (ใช้ ? สำหรับ MySQL)
        const sql = `
            INSERT INTO regis_items 
            (regis_id, product_code, quantity, amount, description, created_by, created_at, updated_at) 
            VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())
        `;
        
        const values = [
            regis_id, 
            product_code, 
            quantity || 1,    // ถ้าไม่ส่งมา ให้เป็น 1
            amount || 0.00,   // ถ้าไม่ส่งมา ให้เป็น 0
            description || null, 
            created_by
        ];

        // 5. รัน Query (แบบ Promise)
        // บรรทัดนี้จะ Error ถ้า db.js ไม่ใช่ mysql2/promise
        const [result] = await pool.promise().query(sql, values);

        // 6. ส่งผลลัพธ์กลับ
        sendSuccess(res, { 
            id: result.insertId, // ID ที่เพิ่งสร้าง
            regis_id,
            product_code,
            message: "เพิ่มข้อมูลสำเร็จ"
        });

    } catch (error) {
        // Log Error เพื่อดูรายละเอียด
        console.error("Database Error:", error);
        sendError(res, error);
    }
});

module.exports = router;