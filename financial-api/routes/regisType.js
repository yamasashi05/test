const express = require('express');
const router = express.Router();
const pool = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

function sendSuccess(res, data, message = 'success') {
    res.json({ success: true, message, data });
}

function sendError(res, error, status = 500) {
    console.error('[regis_type error]:', error);
    res.status(status).json({
        success: false,
        message: typeof error === 'string' ? error : error.message || 'Internal Server Error',
    });
}

// GET all
router.get('/', authenticateToken, (req, res) => {
    const sql = 'SELECT id, type_code, type_name FROM regis_type ORDER BY id DESC';
    pool.query(sql, (err, results) => {
        if (err) return sendError(res, err);
        sendSuccess(res, results, 'ดึงข้อมูลสำเร็จ');
    });
});

// GET by id
router.get('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const sql = 'SELECT id, type_code, type_name FROM regis_type WHERE id = ?';

    pool.query(sql, [id], (err, results) => {
        if (err) return sendError(res, err);
        if (results.length === 0) return sendError(res, 'ไม่พบข้อมูล', 404);
        sendSuccess(res, results[0]);
    });
});

// POST create
router.post('/', authenticateToken, (req, res) => {
    const { type_code, type_name } = req.body;

    if (!type_code || !type_name) {
        return sendError(res, 'กรุณาระบุ type_code และ type_name', 400);
    }

    const sql = 'INSERT INTO regis_type (type_code, type_name) VALUES (?, ?)';
    pool.query(sql, [type_code, type_name], (err, result) => {
        if (err) return sendError(res, err);

        sendSuccess(res, {
            id: result.insertId,
            type_code,
            type_name,
        }, 'เพิ่มข้อมูลสำเร็จ');
    });
});

// PUT update
router.put('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const { type_code, type_name } = req.body;

    if (!type_code || !type_name) {
        return sendError(res, 'กรุณาระบุ type_code และ type_name', 400);
    }

    const sql = 'UPDATE regis_type SET type_code = ?, type_name = ? WHERE id = ?';
    pool.query(sql, [type_code, type_name, id], (err, result) => {
        if (err) return sendError(res, err);
        if (result.affectedRows === 0) return sendError(res, 'ไม่พบข้อมูล', 404);

        sendSuccess(res, { id, type_code, type_name }, 'แก้ไขข้อมูลสำเร็จ');
    });
});

// DELETE
router.delete('/:id', authenticateToken, (req, res) => {
    const { id } = req.params;
    const sql = 'DELETE FROM regis_type WHERE id = ?';

    pool.query(sql, [id], (err, result) => {
        if (err) return sendError(res, err);
        if (result.affectedRows === 0) return sendError(res, 'ไม่พบข้อมูล', 404);

        sendSuccess(res, { id }, 'ลบข้อมูลสำเร็จ');
    });
});

module.exports = router;
