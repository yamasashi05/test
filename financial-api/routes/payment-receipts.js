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
router.post('/', upload.array('files'), async (req, res) => {
    try {
        const { company_id, amount_received, received_at, note } = req.body;
        const amount = parseFloat(amount_received);

        if (!company_id || isNaN(amount)) {
            return res.status(400).json({ error: 'Missing or invalid data' });
        }

        const filePaths = req.files.map(f => `/uploads/payment_receipts/${f.filename}`);
        const receivedDate = received_at ? new Date(received_at) : new Date();

        if (filePaths.length > 0) {
            const values = filePaths.map(path => [
                company_id,
                amount,
                path,
                receivedDate,
                note || null
            ]);
            await db.promise().query(
                `INSERT INTO payment_receipts (company_id, amount_received, file_path, received_at, note) VALUES ?`,
                [values]
            );
        } else {
            await db.promise().query(
                `INSERT INTO payment_receipts (company_id, amount_received, received_at, note) VALUES (?, ?, ?, ?)`,
                [company_id, amount, receivedDate, note || null]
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
        const [rows] = await db.promise().query(`
      SELECT company_id, SUM(amount_received) AS total_received
      FROM payment_receipts
      GROUP BY company_id
    `);

        // แปลงเป็น object: { [company_id]: total_received }
        const summary = {};
        rows.forEach(row => {
            summary[row.company_id] = parseFloat(row.total_received);
        });

        res.json(summary);
    } catch (err) {
        console.error('❌ Summary error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// ใน routes/payment_receipts.js
router.get('/company/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await db.promise().query(
            `SELECT id, amount_received, file_path, received_at, note FROM payment_receipts WHERE company_id = ? ORDER BY received_at DESC`,
            [id]
        );
        res.json(rows);
    } catch (err) {
        console.error('❌ Error loading receipts:', err);
        res.status(500).json({ error: 'Server error' });
    }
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

module.exports = router;


module.exports = router; // ✅ ต้องมีบรรทัดนี้
