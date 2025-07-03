const express = require('express');
const router = express.Router();
const db = require('../db');
const moment = require('moment-timezone');
const verifyToken = require('../verifyToken');

// 🔹 ดึงข้อมูล ocrtaxcert พร้อมรายการจ่ายเงิน
router.get('/', verifyToken, async (req, res) => {
    try {
        // ดึงเอกสารหลัก
        const [docs] = await db.promise().query('SELECT * FROM ocrtaxcert ORDER BY created_at DESC');

        // ดึง payment ทั้งหมด
        const [paymentsRaw] = await db.promise().query('SELECT * FROM ocrtaxcert_payments');

        // แปลงวันที่ให้อยู่ใน timezone Asia/Bangkok
        const payments = paymentsRaw.map(p => ({
            ...p,
            payment_date: p.payment_date
                ? moment.utc(p.payment_date).tz('Asia/Bangkok').format('YYYY-MM-DD')
                : null
        }));

        // รวม payments เข้ากับแต่ละเอกสาร (field ที่ใช้: tax_cert_id)
        const result = docs.map(doc => {
            const relatedPayments = payments.filter(p => p.tax_cert_id === doc.id);
            return {
                ...doc,
                jsonraw: JSON.parse(doc.jsonraw || '{}'),
                payments: relatedPayments
            };
        });

        res.json(result);
    } catch (err) {
        console.error('❌ Failed to fetch OCR tax cert:', err);
        res.status(500).json({ error: 'Failed to fetch data' });
    }
});

module.exports = router;
