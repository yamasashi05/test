// routes/chartOfAccounts.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
 
/**
 * GET /api/chart-of-accounts-sub?sub=G1
 * คืนข้อมูลทุกฟิลด์จาก chart_of_accounts_sub
 */
router.get('/chart-of-accounts-sub', authenticateToken, async (req, res) => {
    try {
        const sub = (req.query.sub || 'G3').trim();
        const [rows] = await db.promise().query(
            `
      SELECT 
        sub_account_id,
        product_code,
        product_type,
        product_name,
        income_type,
        unit,
        description
      FROM chart_of_accounts_sub
      WHERE sub_account_id = ?
      ORDER BY COALESCE(product_name, product_code)
      `,
            [sub]
        );

        res.json(rows.map(r => ({
            sub_account_id: r.sub_account_id,
            code: r.product_code,                  // 👈 ให้ FE ใช้ code
            name: r.product_name || r.product_code // 👈 ให้ FE ใช้ name
        })));

    } catch (err) {
        console.error('chart-of-accounts-sub error:', err);
        res.status(500).json({ error: 'Database error' });
    }
});


module.exports = router;
