const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');

// 🗂️ ตั้งค่าอัปโหลด
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadPath = path.join(__dirname, '../uploads/payment_receipts');
        if (!fs.existsSync(uploadPath)) fs.mkdirSync(uploadPath, { recursive: true });
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        const ext = path.extname(file.originalname);
        cb(null, 'receipt-' + unique + ext);
    }
});

const upload = multer({ storage });

// ✅ POST รับเงิน
// ✅ POST รับเงิน
router.post('/', upload.array('files'), async (req, res) => {
    try {
        const { company_id, header_id, amount_received, received_at, note } = req.body;
        const amount = parseFloat(amount_received);
        const receivedDate = received_at ? new Date(received_at) : new Date();

        if (!company_id || !header_id || isNaN(amount)) {
            return res.status(400).json({ error: 'Missing or invalid data' });
        }

        const filePaths = req.files.map(f => `/uploads/payment_receipts/${f.filename}`);

        if (filePaths.length > 0) {
            const values = filePaths.map(filePath => [
                company_id,
                header_id,
                amount,
                filePath,
                receivedDate,
                note || null
            ]);

            await db.promise().query(
                `INSERT INTO payment_receipts (company_id, header_id, amount_received, file_path, received_at, note) VALUES ?`,
                [values]
            );
        } else {
            await db.promise().query(
                `INSERT INTO payment_receipts (company_id, header_id, amount_received, received_at, note) VALUES (?, ?, ?, ?, ?)`,
                [company_id, header_id, amount, receivedDate, note || null]
            );
        }

        res.json({ success: true });
    } catch (err) {
        console.error('❌ Error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


router.get('/summary', async (req, res) => {
    try {
        const { month, year, header_id } = req.query;

        let rows = [];

        // 🔢 ตรวจสอบและแปลงค่าจาก query
        const headerIdNum = parseInt(header_id, 10);
        const yearNum = parseInt(year, 10);
        const monthNum = parseInt(month, 10);

        if (!isNaN(yearNum) && !isNaN(monthNum)) {
            // ✅ แบบกรองตามเดือน+ปี
            [rows] = await db.promise().query(
                `SELECT pr.company_id, SUM(pr.amount_received) AS total_received
                 FROM payment_receipts pr
                 JOIN monthly_tax_headers h ON pr.header_id = h.id
                 WHERE h.year = ? AND h.month = ?
                 GROUP BY pr.company_id`,
                [yearNum, monthNum]
            );
        } else if (!isNaN(headerIdNum)) {
            // ✅ แบบกรองเฉพาะ header เดียว
            [rows] = await db.promise().query(
                `SELECT company_id, SUM(amount_received) AS total_received
                 FROM payment_receipts
                 WHERE header_id = ?
                 GROUP BY company_id`,
                [headerIdNum]
            );
        } else {
            // ✅ กรณีไม่ระบุอะไรเลย: ดึงยอดรับทั้งหมด
            [rows] = await db.promise().query(
                `SELECT company_id, SUM(amount_received) AS total_received
                 FROM payment_receipts
                 GROUP BY company_id`
            );
        }

        // 🔄 แปลงเป็น object { company_id: total_received }
        const summary = {};
        rows.forEach(row => {
            summary[row.company_id] = parseFloat(row.total_received);
        });

        console.log('📊 ยอดรวมตามบริษัท:', summary);

        res.json(summary);
    } catch (err) {
        console.error('❌ Summary error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});



// ใน routes/payment_receipts.js
router.get('/company/:id', async (req, res) => {
    const { id } = req.params;
    const { header_id } = req.query;

    let rows;
    if (header_id) {
        [rows] = await db.promise().query(
            `SELECT id, amount_received, file_path, received_at, note
       FROM payment_receipts
       WHERE company_id = ? AND header_id = ?
       ORDER BY received_at DESC`,
            [id, header_id]
        );
    } else {
        [rows] = await db.promise().query(
            `SELECT id, amount_received, file_path, received_at, note
       FROM payment_receipts
       WHERE company_id = ?
       ORDER BY received_at DESC`,
            [id]
        );
    }

    res.json(rows);
});


router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await db.promise().query('DELETE FROM payment_receipts WHERE id = ?', [id]);
        res.json({ success: true });
    } catch (err) {
        console.error('❌ Delete error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});


module.exports = router; // ✅ ต้องมีบรรทัดนี้
