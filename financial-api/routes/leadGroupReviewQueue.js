// routes/leadGroupReviewQueue.js
const express = require('express');
const router = express.Router();
const db = require('../db'); // ❌ ห้ามแก้ไฟล์นี้ตามที่บอก

// ใช้ promise wrapper ของ mysql2
const pool = db.promise();

/* =========================================================
 * GET: Review Queue List
 * ======================================================= */

/**
 * GET /lead-group-review-queue
 * แสดง list queue ที่ต้อง review
 * ?status=pending|edited|approved|rejected (optional)
 * ?page, ?limit
 */
router.get('/', async (req, res) => {
  try {
    const { status } = req.query;
    const excelFileIdRaw = req.query.excel_file_id;
    const excelSheetIdRaw = req.query.excel_sheet_id;
    const excelFileId =
      excelFileIdRaw !== undefined ? Number(excelFileIdRaw) : null;
    const excelSheetId =
      excelSheetIdRaw !== undefined ? Number(excelSheetIdRaw) : null;

    if (excelFileIdRaw !== undefined && !excelFileId) {
      return res.status(400).json({ error: 'Invalid excel_file_id' });
    }
    if (excelSheetIdRaw !== undefined && !excelSheetId) {
      return res.status(400).json({ error: 'Invalid excel_sheet_id' });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 50, 1),
      500
    );
    const offset = (page - 1) * limit;

    let fromSql = 'FROM lead_group_review_queue q';
    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('q.status = ?');
      params.push(status);
    } else {
      conditions.push('q.status <> ?');
      params.push('correct');
    }

    if (excelFileId || excelSheetId) {
      fromSql +=
        ' JOIN lead_group_batch b ON b.batch_id = q.batch_id' +
        ' JOIN excel_sheets s ON s.id = b.excel_sheet_id';
    }

    if (excelFileId) {
      conditions.push('s.file_id = ?');
      params.push(excelFileId);
    }

    if (excelSheetId) {
      conditions.push('s.id = ?');
      params.push(excelSheetId);
    }

    const whereSql = conditions.length
      ? ` WHERE ${conditions.join(' AND ')}`
      : '';

    // count total
    const [[countRow]] = await pool.query(
      `
      SELECT COUNT(*) AS total
      ${fromSql}
      ${whereSql}
      `,
      params
    );

    const total = countRow?.total ?? 0;

    // fetch rows
    const [rows] = await pool.query(
      `
      SELECT q.*
      ${fromSql}
      ${whereSql}
      ORDER BY q.updated_at DESC
      LIMIT ? OFFSET ?
      `,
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
    console.error('GET /lead-group-review-queue error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /lead-group-review-queue/groups
 * ใช้สำหรับ dropdown / AI reference
 * ?category=xxx (optional)
 */
router.get('/groups', async (req, res) => {
  try {
    const { category } = req.query;

    let whereSql = '';
    const params = [];

    if (category) {
      whereSql = 'WHERE category = ?';
      params.push(category);
    }

    const [rows] = await pool.query(
      `
      SELECT
        id,
        group_code,
        group_name,
        category,
        sequence_type,
        mapping_keywords
      FROM account_groups
      ${whereSql}
      ORDER BY category ASC, group_code ASC
      `,
      params
    );

    res.json({
      total: rows.length,
      rows: rows.map(r => ({
        id: r.id,
        group_code: r.group_code,
        group_name: r.group_name,
        category: r.category,
        sequence_type: r.sequence_type,
        mapping_keywords: r.mapping_keywords,
        label: `${r.group_code} - ${r.group_name}`,
        value: r.id,
      })),
    });
  } catch (err) {
    console.error('GET /lead-group-review-queue/groups error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/* =========================================================
 * PUT: Edit / Review Status
 * ======================================================= */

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
    console.error(
      'PUT /lead-group-review-queue/:queueId/edit error:',
      err
    );
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * PUT /lead-group-review-queue/:queueId/status
 * body: { status: 'approved' | 'rejected' }
 */
router.put('/:queueId/status', async (req, res) => {
  const { queueId } = req.params;
  const { status } = req.body;

  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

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
      await conn.query(
        `
        UPDATE lead_group_review_queue
        SET
          final_group_id = ?,
          final_group_code = ?,
          final_group_name = ?,
          status = 'correct',
          reviewed_at = NOW()
        WHERE queue_id = ?
        `,
        [
          row.suggested_group_id,
          row.suggested_group_code,
          row.suggested_group_name,
          queueId,
        ]
      );

      if (
        row.suggested_group_id &&
        row.suggested_group_code &&
        row.suggested_group_name &&
        row.account_name
      ) {
        await conn.query(
          `
          INSERT IGNORE INTO group_keyword_feedback
            (keyword, match_type, group_id, group_code, group_name, weight, hit_count, last_hit_at, created_by)
          VALUES (?, 'equals', ?, ?, ?, 1.000, 0, NULL, ?)
          `,
          [
            row.account_name,
            row.suggested_group_id,
            row.suggested_group_code,
            row.suggested_group_name,
            row.reviewer || 'system',
          ]
        );
      }

      if (
        row.excel_row_id &&
        (row.suggested_group_code || row.suggested_group_name)
      ) {
        await conn.query(
          `
          UPDATE excel_rows
          SET row_data = JSON_SET(
            row_data,
            '$."Group"', ?,
            '$."Group Name"', ?
          )
          WHERE id = ?
          `,
          [
            row.suggested_group_code || null,
            row.suggested_group_name || null,
            row.excel_row_id,
          ]
        );
      }
    } else {
      await conn.query(
        `
        UPDATE lead_group_review_queue
        SET status = 'rejected', reviewed_at = NOW()
        WHERE queue_id = ?
        `,
        [queueId]
      );
    }

    await conn.commit();
    conn.release();
    res.json({
      message:
        status === 'approved'
          ? 'Status updated to correct'
          : `Status updated to ${status}`,
    });
  } catch (err) {
    console.error(
      'PUT /lead-group-review-queue/:queueId/status error:',
      err
    );
    if (conn) {
      await conn.rollback();
      conn.release();
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

/* =========================================================
 * POST: Apply Result to Excel Sheet
 * ======================================================= */

/**
 * POST /lead-group-review-queue/apply-to-sheet
 */
/**
 * POST /lead-group-review-queue/apply-to-sheet
 * Apply เฉพาะ final group ลง excel_rows
 */
router.post('/apply-to-sheet', async (req, res) => {
  const sheetId = Number(req.body?.excel_sheet_id);

  if (!sheetId) {
    return res.status(400).json({ error: 'Invalid excel_sheet_id' });
  }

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
        '$."Group"', q.final_group_code,
        '$."Group Name"', q.final_group_name
      )
      WHERE r.sheet_id = ?
        AND (q.final_group_code IS NOT NULL OR q.final_group_name IS NOT NULL)
      `,
      [sheetId]
    );

    res.json({
      message: 'Applied FINAL group values to sheet',
      affected_rows: result.affectedRows ?? 0,
      changed_rows: result.changedRows ?? 0,
    });
  } catch (err) {
    console.error('POST /lead-group-review-queue/apply-to-sheet error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/apply-lead-accounts-to-sheet', async (req, res) => {
  // รับ sheet_id จาก Body
  const sheetId = Number(req.body?.excel_sheet_id);

  if (!sheetId) {
    return res.status(400).json({ error: 'Invalid excel_sheet_id' });
  }

  try {
    const [result] = await pool.query(
      `
      UPDATE excel_rows r
      JOIN lead_accounts la
        ON la.excel_row_id = r.id           -- Join ด้วย ID ของ Row (แม่นยำที่สุด)
        AND la.excel_sheet_id = r.sheet_id  -- เพื่อความชัวร์ว่าอยู่ Sheet เดียวกัน
      SET r.row_data = JSON_SET(
        r.row_data,
        '$."Group"', la.group_code,         -- อัปเดต Group Code
        '$."Group Name"', la.group_name     -- อัปเดต Group Name
      )
      WHERE r.sheet_id = ?
        AND la.status = 'approved'          -- ✅ กรองเฉพาะ Status Approved ตามที่ขอ
        AND (la.group_code IS NOT NULL OR la.group_name IS NOT NULL) -- กันค่าว่าง
      `,
      [sheetId]
    );

    res.json({
      message: 'Successfully applied approved lead accounts to sheet',
      excel_sheet_id: sheetId,
      affected_rows: result.affectedRows ?? 0, // จำนวนแถวที่ตรงเงื่อนไข
      changed_rows: result.changedRows ?? 0,   // จำนวนแถวที่ข้อมูลมีการเปลี่ยนแปลงจริง
    });

  } catch (err) {
    console.error('POST /apply-lead-accounts-to-sheet error:', err);
    res.status(500).json({ error: 'Internal server error', details: err.message });
  }
});


module.exports = router;
