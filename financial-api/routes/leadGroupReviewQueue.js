// routes/leadGroupReviewQueue.js
const express = require('express');
const router = express.Router();
const db = require('../db'); // ห้ามแก้ไฟล์นี้ตามที่บอก

// ใช้ promise wrapper ของ mysql2
const pool = db.promise();

/**
 * GET /lead-group-review-queue
 * แสดง list queue ที่ต้อง review
 * ?status=pending|edited|approved|rejected (optional)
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
 * PUT /lead-group-review-queue/:queueId/edit
 * แก้ไข suggested group แล้ว mark เป็น edited
 */
router.put('/:queueId/edit', async (req, res) => {
  const { queueId } = req.params;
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
      WHERE queue_id = ?
      `,
      [
        suggested_group_id || null,
        suggested_group_code || null,
        suggested_group_name || null,
        queueId,
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.json({ message: 'Updated and marked as edited' });
  } catch (err) {
    console.error('PUT /lead-group-review-queue/:queueId/edit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PUT /lead-group-review-queue/:queueId/status
 * body: { status: 'approved' | 'rejected' }
 *
 * - approved:
 *    - final_group_id   = suggested_group_id
 *    - final_group_code = suggested_group_code
 *    - final_group_name = suggested_group_name
 *    - status = 'approved'
 *    - reviewed_at = NOW()
 *    - insert feedback ลง group_keyword_feedback
 * - rejected:
 *    - status = 'rejected'
 *    - reviewed_at = NOW()
 */
router.put('/:queueId/status', async (req, res) => {
  const { queueId } = req.params;
  const { status } = req.body; // 'approved' | 'rejected'

  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // lock row
    const [rows] = await conn.query(
      'SELECT * FROM lead_group_review_queue WHERE queue_id = ? FOR UPDATE',
      [queueId]
    );

    if (rows.length === 0) {
      await conn.rollback();
      conn.release();
      return res.status(404).json({ error: 'Not found' });
    }

    const row = rows[0];

    if (status === 'approved') {
      const finalGroupId = row.suggested_group_id;
      const finalGroupCode = row.suggested_group_code;
      const finalGroupName = row.suggested_group_name;

      // อัปเดต queue เป็น approved + เซ็ต final_group_*
      await conn.query(
        `
        UPDATE lead_group_review_queue
        SET
          final_group_id = ?,
          final_group_code = ?,
          final_group_name = ?,
          status = 'approved',
          reviewed_at = NOW()
        WHERE queue_id = ?
        `,
        [finalGroupId, finalGroupCode, finalGroupName, queueId]
      );

      // ถ้าข้อมูลครบพอ ก็จด feedback ลง group_keyword_feedback
      // schema: keyword, match_type, group_id, group_code, group_name, weight, hit_count, last_hit_at, created_by
      if (
        finalGroupId &&
        finalGroupCode &&
        finalGroupName &&
        row.account_name
      ) {
        await conn.query(
          `
          INSERT IGNORE INTO group_keyword_feedback
            (keyword, match_type, group_id, group_code, group_name, weight, hit_count, last_hit_at, created_by)
          VALUES (?, 'equals', ?, ?, ?, 1.000, 0, NULL, ?)
          `,
          [
            row.account_name,   // keyword จากชื่อบัญชี
            finalGroupId,
            finalGroupCode,
            finalGroupName,
            row.reviewer || 'system', // ยังไม่มี auth ผูก reviewer จริง ๆ ก็ใส่ system ไปก่อน
          ]
        );
      }
    } else if (status === 'rejected') {
      await conn.query(
        `
        UPDATE lead_group_review_queue
        SET
          status = 'rejected',
          reviewed_at = NOW()
        WHERE queue_id = ?
        `,
        [queueId]
      );
    }

    await conn.commit();
    conn.release();
    res.json({ message: `Status updated to ${status}` });
  } catch (err) {
    console.error(
      'PUT /lead-group-review-queue/:queueId/status error:',
      err
    );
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
