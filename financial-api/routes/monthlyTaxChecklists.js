const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');


// 📌 GET: ดึงข้อมูล checklist แบบรวมตามเดือน
router.get('/', authenticateToken, async (req, res) => {
    try {
        const { month } = req.query;
        if (!month) return res.status(400).json({ error: 'Missing month' });

        const [yearStr, monthStr] = month.split('-');
        const year = parseInt(yearStr, 10);
        const monthNum = parseInt(monthStr, 10);

        const [rows] = await db.promise().query(`
      SELECT c.*, h.id as header_id, h.company_id, h.year, h.month, h.invoice_by,
             cl.id as checklist_id, cl.item_type, cl.amount, cl.prepared_by, cl.prepared_date, 
             cl.reviewed_by, cl.reviewed_date, cl.payment_type
      FROM monthly_tax_headers h
      JOIN financialsubmission2024 c ON c.id = h.company_id
      LEFT JOIN monthly_tax_checklists cl ON cl.header_id = h.id
      WHERE h.year = ? AND h.month = ?
    `, [year, monthNum]);

        res.json(rows);
    } catch (err) {
        console.error('DB error:', err);
        res.status(500).json({ error: 'Database error' });
    }
});

// 📌 POST: เพิ่มหรืออัปเดต header + checklist
router.post('/', authenticateToken, async (req, res) => {
    const {
        company_id, month: monthString, item_type,
        amount, prepared_by, prepared_date,
        reviewed_by, reviewed_date, invoice_by,
        payment_type
    } = req.body;
    console.log(req.body)
    try {
        const [yearStr, monthStr] = (monthString || '').split('-');
        const year = parseInt(yearStr, 10);
        const month = parseInt(monthStr, 10);

        if (!company_id || !item_type || !year || !month) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // 🔎 ตรวจสอบ header
        const [[header]] = await db.promise().query(`
      SELECT * FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ?
    `, [company_id, year, month]);

        let header_id;
        if (!header) {
            const [result] = await db.promise().query(`
    INSERT INTO monthly_tax_headers (company_id, year, month, invoice_by)
    VALUES (?, ?, ?, ?)`, [company_id, year, month, invoice_by || '']);
            header_id = result.insertId;
            console.log('✅ Header created for', { company_id, year, month, header_id });
        } else {
            header_id = header.id;
            if (typeof invoice_by !== 'undefined' && invoice_by !== header.invoice_by) {
                await db.promise().query(`
    UPDATE monthly_tax_headers SET invoice_by = ? WHERE id = ?
  `, [invoice_by || '', header_id]);
                console.log('🔄 invoice_by updated on existing header_id:', header_id);
            }

        }

        console.log('🧾 Received:', {
            company_id, year, month, invoice_by
        });


        // 🔄 เพิ่มหรืออัปเดต checklist
        await db.promise().query(`
      INSERT INTO monthly_tax_checklists 
        (header_id, item_type, amount, prepared_by, prepared_date, reviewed_by, reviewed_date, payment_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        amount = VALUES(amount),
        prepared_by = VALUES(prepared_by),
        prepared_date = VALUES(prepared_date),
        reviewed_by = VALUES(reviewed_by),
        reviewed_date = VALUES(reviewed_date),
        payment_type = VALUES(payment_type)

    `, [
            header_id,
            item_type,
            amount || 0,
            prepared_by || '',
            prepared_date || null,
            reviewed_by || '',
            reviewed_date || null,
            payment_type || null

        ]);

        const io = req.app.get('io');
        io.emit('checklistUpdated', {
            company_id,
            item_type,
            action: 'add'
        });

        res.json({ success: true });
    } catch (err) {
        console.error('DB error:', err);
        res.status(500).json({ error: 'Database error', detail: err });
    }
});

// 📌 DELETE: ลบ checklist รายการเดียว
router.delete('/', authenticateToken, async (req, res) => {
    const { company_id, item_type, month: monthStr } = req.body;
    try {
        const [yearStr, monthNumStr] = (monthStr || '').split('-');
        const year = parseInt(yearStr, 10);
        const month = parseInt(monthNumStr, 10);

        if (!company_id || !item_type || !year || !month) {
            return res.status(400).json({ error: 'Missing or invalid fields' });
        }

        const [[header]] = await db.promise().query(`
      SELECT id FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ?`,
            [company_id, year, month]);

        if (!header) {
            return res.status(404).json({ error: 'Header not found' });
        }

        await db.promise().query(`
      DELETE FROM monthly_tax_checklists 
      WHERE header_id = ? AND item_type = ?`, [header.id, item_type]);

        const io = req.app.get('io');
        io.emit('checklistUpdated', {
            company_id,
            item_type,
            action: 'remove'
        });

        res.json({ message: 'Deleted' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to delete item' });
    }
});
router.get('/headers/:company_id', authenticateToken, async (req, res) => {
    const { company_id } = req.params;
    try {
        const [rows] = await db.promise().query(`
      SELECT id as header_id, year, month, invoice_by 
      FROM monthly_tax_headers 
      WHERE company_id = ? 
      ORDER BY year DESC, month DESC`, [company_id]);
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    }
});

module.exports = router;
