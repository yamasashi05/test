// routes/leadGroupReviewQueue.js
const express = require('express');
const router = express.Router();
const db = require('../db'); // <= ใช้ไฟล์ที่คุณให้มาได้เลย

// ห่อเป็น promise pool จากตัว pool เดิม (ไม่แก้ db.js)
const pool = db.promise();

/**
 * GET /lead-group-review-queue
 * เอาไว้แสดง list queue ที่ต้อง review
 * สามารถส่ง query ?status=pending,edited,... ได้
 */
router.get('/', async (req, res) => {
  const { status } = req.query;

  try {
    let sql = 'SELECT * FROM lead_group_review_queue';
    const params = [];

    if (status) {
      sql += ' WHERE status = ?';
      params.push(status);
    }

    sql += ' ORDER BY updated_at DESC';

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('GET /lead-group-review-queue error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PUT /lead-group-review-queue/:id/edit
 * แก้ไข suggested group แล้ว mark เป็น edited
 */
router.put('/:id/edit', async (req, res) => {
  const { id } = req.params;
  const {
    suggested_group_id,
    suggested_group_code,
    suggested_group_name,
  } = req.body;

  try {
    const [result] = await pool.query(
      `
      UPDATE lead_group_review_queue
      SET
        suggested_group_id = ?,
        suggested_group_code = ?,
        suggested_group_name = ?,
        status = 'edited'
      WHERE id = ?
      `,
      [suggested_group_id, suggested_group_code, suggested_group_name, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.json({ message: 'Updated and marked as edited' });
  } catch (err) {
    console.error('PUT /lead-group-review-queue/:id/edit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PUT /lead-group-review-queue/:id/status
 * เปลี่ยน status (approved / rejected)
 *
 * - approved:
 *    - final_group_code = suggested_group_code
 *    - final_group_name = suggested_group_name
 *    - status = 'approved'
 *    - insert ลง group_keyword_feedback
 * - rejected:
 *    - status = 'rejected'
 */
router.put('/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // 'approved' | 'rejected'

  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // ดึง row ปัจจุบัน (lock ไว้)
    const [rows] = await conn.query(
      'SELECT * FROM lead_group_review_queue WHERE id = ? FOR UPDATE',
      [id]
    );

    if (rows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ error: 'Not found' });
    }

    const row = rows[0];

    if (status === 'approved') {
      const finalGroupCode = row.suggested_group_code;
      const finalGroupName = row.suggested_group_name;

      // อัปเดต main table
      await conn.query(
        `
        UPDATE lead_group_review_queue
        SET
          final_group_code = ?,
          final_group_name = ?,
          status = 'approved'
        WHERE id = ?
        `,
        [finalGroupCode, finalGroupName, id]
      );

      // insert log/โฟลงานใน group_keyword_feedback
      await conn.query(
        `
        INSERT INTO group_keyword_feedback
          (lead_group_review_queue_id, final_group_code, final_group_name, action)
        VALUES (?, ?, ?, 'approved')
        `,
        [id, finalGroupCode, finalGroupName]
      );
    } else if (status === 'rejected') {
      await conn.query(
        `
        UPDATE lead_group_review_queue
        SET status = 'rejected'
        WHERE id = ?
        `,
        [id]
      );
    }

    await conn.commit();
    conn.release();
    res.json({ message: `Status updated to ${status}` });
  } catch (err) {
    console.error('PUT /lead-group-review-queue/:id/status error:', err);
    if (conn) {
      try {
        await conn.rollback();
        conn.release();
      } catch (e) {
        console.error('rollback error:', e);
      }
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
