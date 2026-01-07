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
router.get("/", async (req, res) => {
  try {
    const { status } = req.query;

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 500); // กัน limit เกิน
    const offset = (page - 1) * limit;

    let whereSql = "";
    const params = [];

    if (status) {
      whereSql = " WHERE status = ?";
      params.push(status);
    }

    // ✅ (optional) นับ total เพื่อทำ pagination แบบครบ ๆ
    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM lead_group_review_queue
       ${whereSql}`,
      params
    );
    const total = countRow?.total ?? 0;

    // ✅ ดึงข้อมูลตาม page/limit
    const [rows] = await pool.query(
      `SELECT *
       FROM lead_group_review_queue
       ${whereSql}
       ORDER BY updated_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    res.json({
      page,
      limit,
      total,
      rows,
      total_pages: Math.ceil(total / limit),
      has_more: page * limit < total,
    });
  } catch (err) {
    console.error("GET /lead-group-review-queue error:", err);
    res.status(500).json({ error: "Internal server error" });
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

router.post('/apply-to-sheet', async (req, res) => {
  const sheetId = Number(req.body?.excel_sheet_id);
  const preferFinal = Boolean(req.body?.prefer_final);

  if (!sheetId) {
    return res.status(400).json({ error: 'Invalid excel_sheet_id' });
  }

  const groupCodeExpr = preferFinal
    ? 'q.final_group_code'
    : 'COALESCE(q.final_group_code, q.suggested_group_code)';
  const groupNameExpr = preferFinal
    ? 'q.final_group_name'
    : 'COALESCE(q.final_group_name, q.suggested_group_name)';

  try {
    const [result] = await pool.query(
      `
      UPDATE excel_rows r
      JOIN lead_group_batch b
        ON b.excel_sheet_id = r.sheet_id
      JOIN lead_group_review_queue q
        ON q.batch_id = b.batch_id
       AND (
            q.excel_row_id = r.id
            OR (
              q.excel_row_id IS NULL
              AND q.account_code = JSON_UNQUOTE(JSON_EXTRACT(r.row_data, '$."Account code"'))
            )
          )
      SET r.row_data = JSON_SET(
        r.row_data,
        '$."Group"', ${groupCodeExpr},
        '$."Group Name"', ${groupNameExpr}
      )
      WHERE r.sheet_id = ?
        AND (${groupCodeExpr} IS NOT NULL OR ${groupNameExpr} IS NOT NULL)
      `,
      [sheetId]
    );

    res.json({
      message: 'Applied group values to sheet',
      affected_rows: result.affectedRows ?? 0,
      changed_rows: result.changedRows ?? 0,
    });
  } catch (err) {
    console.error('POST /lead-group-review-queue/apply-to-sheet error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
