const express = require('express');
// const { promises } = require('nodemailer/lib/xoauth2');
const router = express.Router();
const db = require('../db').promise(); // ใช้ mysql2/promise หรือ connection pool

// 🔗 POST: เชื่อม LINE User กับบริษัท
// ✅ แนะนำให้ใช้ PATCH /api/line-users/:userId
router.patch('/line-users/:userId', async (req, res) => {
    let { companyId } = req.body;
    const { userId } = req.params;

    if (!userId) {
        return res.status(400).json({ error: 'Missing userId' });
    }

    // ถ้าไม่มีบริษัทให้เชื่อม ให้แปลงเป็น null
    if (companyId === '' || companyId === undefined) {
        companyId = null;
    }

    try {
        const [result] = await db.query(
            'UPDATE line_users SET company_id = ? WHERE user_id = ?',
            [companyId, userId]
        );
        res.json({ success: true, affectedRows: result.affectedRows });
    } catch (err) {
        console.error('❌ Error updating company_id:', err);
        res.status(500).json({ error: 'Database update failed' });
    }
});



// ✅ GET: รายชื่อผู้ใช้ LINE พร้อมชื่อบริษัท
router.get('/line-users', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT 
                u.*,
                f.company_name,
                (
                    SELECT COUNT(*) 
                    FROM line_messages m 
                    WHERE m.user_id = u.user_id AND m.direction = 'in' AND m.is_read = 0
                ) AS unread_count
            FROM line_users u
            LEFT JOIN financialsubmission2024 f ON u.company_id = f.id
            ORDER BY u.last_message_at DESC
        `);
        res.json(rows);
    } catch (err) {
        console.error('❌ Error fetching line-users:', err);
        res.status(500).json({ error: 'Database query failed' });
    }
});


// ✅ GET: รายชื่อบริษัท
router.get('/api/financialsubmission2024', async (req, res) => {
    try {
        const [rows] = await db.query(`
      SELECT id, company_name
      FROM financialsubmission2024
      ORDER BY company_name ASC
    `);
        res.json(rows);
    } catch (err) {
        console.error('❌ Error fetching financials:', err);
        res.status(500).json({ error: 'Cannot load companies' });
    }
});

module.exports = router;
