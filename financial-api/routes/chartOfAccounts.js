// routes/chartOfAccounts.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
 
/**
 * GET /api/chart-of-accounts-sub?sub=G1
 * คืนข้อมูลทุกฟิลด์จาก chart_of_accounts_sub
 */
// routes/chartOfAccounts.js
router.get('/chart-of-accounts-sub', authenticateToken, async (req, res) => {
  try {
    const subParam = String(req.query.sub || 'G3').trim();
    const subs = subParam.split(',').map(s => s.trim()).filter(Boolean);  // <= รองรับหลายค่า

    const [rows] = await db.promise().query(
      `
        SELECT sub_account_id, product_code, product_name
        FROM chart_of_accounts_sub
        WHERE sub_account_id IN (?)
        ORDER BY COALESCE(product_name, product_code)
      `,
      [subs]
    );

    res.json(rows.map(r => ({
      sub_account_id: r.sub_account_id,
      code: r.product_code,
      name: r.product_name || r.product_code
    })));
  } catch (err) {
    console.error('chart-of-accounts-sub error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});



module.exports = router;
