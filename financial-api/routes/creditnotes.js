const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// === ฟังก์ชัน generate เลขที่ใบลดหนี้ ===
async function generateCreditNoteNo(conn) {
    const now = new Date();
    const yearBE = now.getFullYear() + 543; // พ.ศ.
    const YY = String(yearBE).slice(-2);
    const MM = String(now.getMonth() + 1).padStart(2, '0');
    const prefix = `CN-${YY}${MM}`;

    const [rows] = await conn.query(
        `SELECT credit_note_no FROM credit_notes WHERE credit_note_no LIKE ? ORDER BY id DESC LIMIT 1`,
        [`${prefix}%`]
    );
    let running = 1;
    if (rows.length) {
        const match = rows[0].credit_note_no.match(/(\d{3})$/);
        if (match) running = parseInt(match[1], 10) + 1;
    }
    return `${prefix}${String(running).padStart(3, '0')}`;
}

// === CREATE Credit Note (พร้อม items, generate code) ===
router.post('/', authenticateToken, async (req, res) => {
    const {
        quotation_id, credit_note_date, amount, vat_amount, reason,
        note, items // [{ref_item_id, product_code, description, quantity, unit_price, remark}]
    } = req.body;
    const created_by = req.user?.id || null;

    const conn = await db.promise().getConnection();
    try {
        await conn.beginTransaction();

        // 1. Generate เลขที่ใบลดหนี้
        const credit_note_no = await generateCreditNoteNo(conn);

        // 2. Insert credit_notes
        const [result] = await conn.query(
            `INSERT INTO credit_notes
                (quotation_id, credit_note_no, credit_note_date, amount, vat_amount, reason, note, created_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [quotation_id, credit_note_no, credit_note_date, amount, vat_amount, reason, note, created_by]
        );
        const credit_note_id = result.insertId;

        // 3. Insert credit_note_items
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
        res.json({ success: true, credit_note_id, credit_note_no });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});

// === GET Credit Notes (list or by quotation_id) ===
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

// === GET Credit Note by ID (with items) ===
router.get('/:id', authenticateToken, async (req, res) => {
    const id = req.params.id;
    // ขยายให้ return vat_percent ด้วย
    const [notes] = await db.promise().query(
        `SELECT cn.*, q.quotation_no, q.invoice_ref, q.customer_name, q.vat_percent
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
// PUT /api/credit-notes/:id
router.put('/:id', authenticateToken, async (req, res) => {
    const id = req.params.id;
    const {
        credit_note_date,
        reason,
        note,
        items // [{ id, description, quantity, unit_price, remark }]
    } = req.body;

    const conn = await db.promise().getConnection();
    try {
        await conn.beginTransaction();

        // 1. Update main fields (ยังไม่อัปเดต amount/vat_amount)
        await conn.query(
            `UPDATE credit_notes
             SET credit_note_date=?, reason=?, note=?
             WHERE id=?`,
            [credit_note_date, reason, note, id]
        );

        // 2. Update each item
        let sum = 0;
        let vat_percent = 0;
        if (Array.isArray(items)) {
            for (const item of items) {
                const subtotal = Number(item.quantity || 0) * Number(item.unit_price || 0);
                sum += subtotal;

                await conn.query(
                    `UPDATE credit_note_items
                SET description=?, quantity=?, unit_price=?, remark=?
                WHERE id=? AND credit_note_id=?`,
                    [
                        item.description,
                        item.quantity,
                        item.unit_price,
                        item.remark,
                        item.id,
                        id
                    ]
                );
            }
        }

        // 3. Get VAT percent (from related quotation, หรือ set เป็น 0 ถ้าไม่พบ)
        const [[qt]] = await conn.query(
            `SELECT vat_percent FROM quotations WHERE id = (
        SELECT quotation_id FROM credit_notes WHERE id=?
    )`, [id]
        );

        // **เพิ่ม log ที่นี่**
        console.log("sum (amount):", sum);
        console.log("raw vat_percent:", qt ? qt.vat_percent : undefined, "typeof:", typeof (qt && qt.vat_percent));

        // ***แก้ไขเงื่อนไขให้ robust***
        if (qt && qt.vat_percent != null) {
            vat_percent = Number(qt.vat_percent) || 0;
        }
        console.log("vat_percent (number):", vat_percent);

        // 4. Calculate vat_amount
        const vat_amount = vat_percent ? sum * (vat_percent / 100) : 0;
        console.log("vat_amount (calculated):", vat_amount);

        // 5. Update amount/vat_amount ใน credit_notes
        await conn.query(
            `UPDATE credit_notes
        SET amount=?, vat_amount=?
     WHERE id=?`,
            [sum, vat_amount, id]
        );


        await conn.commit();
        res.json({ success: true });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});
// DELETE /api/credit-notes/:id
router.delete('/:id', authenticateToken, async (req, res) => {
    const id = req.params.id;
    const conn = await db.promise().getConnection();
    try {
        await conn.beginTransaction();
        // ลบ items ก่อน (FK)
        await conn.query(`DELETE FROM credit_note_items WHERE credit_note_id=?`, [id]);
        // ลบ credit_note หลัก
        await conn.query(`DELETE FROM credit_notes WHERE id=?`, [id]);
        await conn.commit();
        res.json({ success: true });
    } catch (err) {
        await conn.rollback();
        res.status(500).json({ error: err.message });
    } finally {
        conn.release();
    }
});


module.exports = router;
