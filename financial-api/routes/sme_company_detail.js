// routes/sme_company_detail.js
const express = require('express');
const router = express.Router();
const db = require('../db'); // ใช้ db connection pool

// 🔹 Summary ยอดรวมรายวัน/เดือน/ปี
// 🔹 Summary ยอดรวมรายวัน/เดือน/ปี พร้อมชื่อบริษัท
router.get('/:id/summary', async (req, res) => {
  const { id } = req.params;
  try {
    const [today] = await db.promise().query(
      `SELECT SUM(amount) as total_income_today 
       FROM sme_transactions 
       WHERE company_id = ? AND transaction_type='income' AND DATE(transaction_date) = CURDATE()`, [id]
    );

    const [month] = await db.promise().query(
      `SELECT SUM(amount) as total_income_month 
       FROM sme_transactions 
       WHERE company_id = ? AND transaction_type='income' AND MONTH(transaction_date) = MONTH(CURDATE()) AND YEAR(transaction_date) = YEAR(CURDATE())`, [id]
    );

    const [year] = await db.promise().query(
      `SELECT SUM(amount) as total_income_year 
       FROM sme_transactions 
       WHERE company_id = ? AND transaction_type='income' AND YEAR(transaction_date) = YEAR(CURDATE())`, [id]
    );

    const [totalExpense] = await db.promise().query(
      `SELECT SUM(amount) as total_expense 
       FROM sme_transactions 
       WHERE company_id = ? AND transaction_type='expense'`, [id]
    );

    const [company] = await db.promise().query(
      `SELECT company_name FROM sme_company WHERE id = ?`, [id]
    );

    res.json({
      company_name: company[0]?.company_name || '',
      sales_today: parseFloat(today[0].total_income_today || 0),
      sales_month: parseFloat(month[0].total_income_month || 0),
      sales_year: parseFloat(year[0].total_income_year || 0),
      total_expense: parseFloat(totalExpense[0].total_expense || 0),
      net_income: (parseFloat(year[0].total_income_year || 0) - parseFloat(totalExpense[0].total_expense || 0)) || 0
    });
  } catch (err) {
    console.error('❌ Summary error:', err);
    res.status(500).json({ error: 'summary failed' });
  }
});



// 🔹 Quotes ที่ยังไม่ชำระ
router.get('/:id/quotes', async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM sme_quotes WHERE company_id = ? AND status != 'paid' ORDER BY due_date ASC`, [id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'quotes failed' });
  }
});

// 🔹 Tasks ที่ยังไม่เสร็จ
router.get('/:id/tasks', async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.promise().query(
      `SELECT * FROM sme_tasks WHERE company_id = ? AND status != 'done' ORDER BY due_date ASC`, [id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'tasks failed' });
  }
});

// 🔹 กราฟยอดขาย & ค่าใช้จ่าย รายเดือน
router.get('/:id/charts', async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.promise().query(
      `SELECT 
         MONTH(transaction_date) as month,
         YEAR(transaction_date) as year,
         SUM(CASE WHEN transaction_type='income' THEN amount ELSE 0 END) as total_income,
         SUM(CASE WHEN transaction_type='expense' THEN amount ELSE 0 END) as total_expense
       FROM sme_transactions 
       WHERE company_id = ?
       GROUP BY YEAR(transaction_date), MONTH(transaction_date)
       ORDER BY year, month`, [id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'chart failed' });
  }
});

module.exports = router;
