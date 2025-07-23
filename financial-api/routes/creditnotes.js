const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// CREATE Credit Note (พร้อม items)
router.post('/', authenticateToken, async (req, res) => {
    const {
        quotation_id, credit_note_no, credit_note_date, amount, vat_amount, reason,
        note, items // [{ref_item_id, product_code, description, quantity, unit_price, remark}]
    } = req.body;
    const created_by = req.user?.id || null; // สมมุติ req.user.id มาจาก middleware

    const conn = await db.promise().getConnection();
    try {
        await conn.beginTransaction();

        // Insert credit_notes
        const [result] = await conn.query(
            `INSERT INTO credit_notes
      (quotation_id, credit_note_no, credit_note_date, amount, vat_amount, reason, note, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [quotation_id, credit_note_no, credit_note_date, amount, vat_amount, reason, note, created_by]
        );
        const credit_note_id = result.insertId;

        // Insert credit_note_items
        if (Array.isArray(items)) {
            for (const item of items) {
                await conn.query(
                    `INSERT INTO credit_note_items
          (credit_note_id, ref_item_id, product_code, description, quantity, unit_price, remark)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [
                        credit_note_id,
                        item.ref_item_id || null,
                        item.product_code || null,
                        item.description || null,
                        item.quantity || 1,
                        item.unit_price || 0,
                        item.remark || null
                    ]
                );
            }
        }

        await conn.commit();
        res.json({ success: true, credit_note_id });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

// GET Credit Notes (list or by quotation_id)
router.get('/', authenticateToken, async (req, res) => {
    const { quotation_id } = req.query;
    let sql = `
    SELECT cn.*, q.quotation_no, q.invoice_ref, q.customer_name
    FROM credit_notes cn
    JOIN quotations q ON cn.quotation_id = q.id
  `;
    const params = [];
    if (quotation_id) {
        sql += ' WHERE cn.quotation_id = ?';
        params.push(quotation_id);
    }
    sql += ' ORDER BY cn.credit_note_date DESC, cn.id DESC';
    const [rows] = await db.promise().query(sql, params);
    res.json(rows);
});

// GET Credit Note by ID (with items)
router.get('/:id', authenticateToken, async (req, res) => {
    const id = req.params.id;
    const [notes] = await db.promise().query(
        `SELECT cn.*, q.quotation_no, q.invoice_ref, q.customer_name
     FROM credit_notes cn
     JOIN quotations q ON cn.quotation_id = q.id
     WHERE cn.id = ?`,
        [id]
    );
    if (!notes.length) return res.status(404).json({ error: 'Not found' });

    const [items] = await db.promise().query(
        `SELECT i.*, qi.description AS ref_description
     FROM credit_note_items i
     LEFT JOIN quotation_items qi ON i.ref_item_id = qi.id
     WHERE i.credit_note_id = ?`,
        [id]
    );
    res.json({ ...notes[0], items });
});

module.exports = router;
