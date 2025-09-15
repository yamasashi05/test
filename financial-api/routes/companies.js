// routes/companies.js
const express = require('express');
const router = express.Router();
const db = require('../db');

// ✅ CREATE - เพิ่มบริษัทใหม่
router.post('/', async (req, res) => {
    const { company_name, tax_id } = req.body;
    if (!company_name) return res.status(400).json({ error: 'กรุณาระบุชื่อบริษัท' });

    try {
        const [result] = await db.promise().query(
            `INSERT INTO financialsubmission2024 (company_name, tax_id) VALUES (?, ?)`,
            [company_name, tax_id || null]
        );
        const io = req.app.get('io'); // ดึง io ที่ set ไว้
        io.emit('company-updated');   // 🔔 ส่ง event ไปยัง client ทั้งหมด
        res.status(201).json({ message: '✅ เพิ่มบริษัทสำเร็จ', id: result.insertId });
    } catch (err) {
        console.error('❌ Failed to add company:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเพิ่มบริษัท' });
    }
});

// 🔍 READ - ดูรายชื่อบริษัททั้งหมด
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.promise().query('SELECT * FROM financialsubmission2024 ORDER BY company_name');
        res.json(rows);
    } catch (err) {
        console.error('❌ Failed to fetch companies:', err);
        res.status(500).json({ error: 'ไม่สามารถโหลดรายชื่อบริษัทได้' });
    }
});

// 🔍 SEARCH - ค้นหาบริษัทตามชื่อ
router.get('/search', async (req, res) => {
    const { q } = req.query;
    try {
        const [rows] = await db.promise().query(
            'SELECT * FROM companies WHERE company_name LIKE ? ORDER BY company_name',
            [`%${q}%`]
        );
        res.json(rows);
    } catch (err) {
        console.error('❌ Failed to search companies:', err);
        res.status(500).json({ error: 'ไม่สามารถค้นหาบริษัทได้' });
    }
});

// ✏️ UPDATE - แก้ไขบริษัท
router.put('/:id', async (req, res) => {
    const { company_name, tax_id, payment_status } = req.body;
    try {
        await db.promise().query(
            `UPDATE companies SET company_name = ?, tax_id = ?, payment_status = ? WHERE id = ?`,
            [company_name, tax_id, payment_status, req.params.id]
        );
        const io = req.app.get('io'); // ดึง io ที่ set ไว้
        io.emit('company-updated');   // 🔔 ส่ง event ไปยัง client ทั้งหมด
        res.json({ message: '✅ อัปเดตบริษัทเรียบร้อย' });
    } catch (err) {
        console.error('❌ Update Error:', err);
        res.status(500).json({ error: 'ไม่สามารถอัปเดตบริษัทได้' });
    }
});


// 🗑 DELETE - ลบบริษัท
router.delete('/:id', async (req, res) => {
    try {
        await db.promise().query('DELETE FROM companies WHERE id = ?', [req.params.id]);
        res.json({ message: '🗑 ลบบริษัทสำเร็จ' });
        const io = req.app.get('io'); // ดึง io ที่ set ไว้
        io.emit('company-updated');   // 🔔 ส่ง event ไปยัง client ทั้งหมด
    } catch (err) {
        console.error('❌ Failed to delete company:', err);
        res.status(500).json({ error: 'ไม่สามารถลบบริษัทได้' });
    }
});

module.exports = router;
