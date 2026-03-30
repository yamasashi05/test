// routes/reporting/leadGroupReviewQueue.js
const express = require('express');
const router = express.Router();
const db = require('../../db'); // ❌ ห้ามแก้ไฟล์นี้ตามที่บอก
const { apiOk, apiErr, n } = require('../../shared/types');
const {
  assistQueueGroupingWithPriorStatement,
} = require('../../services/reporting/priorStatementGroupingService');

// ใช้ promise wrapper ของ mysql2
const pool = db.promise();

function splitMappingKeywords(value) {
  if (!value) return [];
  if (Array.isArray(value)) {
    return [...new Set(value.map((item) => String(item || '').trim()).filter(Boolean))];
  }
  return [...new Set(
    String(value)
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  )];
}

function getGroupHierarchyMeta(groupCode) {
  const code = String(groupCode || '').trim();
  const segments = code.split('.').filter(Boolean);
  const parentGroupCode = segments.length > 1
    ? segments.slice(0, -1).join('.')
    : null;

  return {
    parent_group_code: parentGroupCode,
    root_group_code: segments[0] || null,
    depth: Math.max(segments.length - 1, 0),
    is_sub_group: segments.length > 1,
  };
}

function normalizeOptionalString(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
}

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
      return apiErr(res, 400, 'Invalid excel_sheet_id', 'INVALID_PARAM');
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 50, 1),
      500
    );
    const offset = (page - 1) * limit;

    let fromSql =
      'FROM lead_group_review_queue q' +
      ' LEFT JOIN excel_rows er ON er.id = q.excel_row_id';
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
      SELECT
        q.*,
        JSON_UNQUOTE(JSON_EXTRACT(er.row_data, '$."Sub Group"')) AS suggested_sub_group,
        JSON_UNQUOTE(JSON_EXTRACT(er.row_data, '$."Group"')) AS current_row_group_code,
        JSON_UNQUOTE(JSON_EXTRACT(er.row_data, '$."Group Name"')) AS current_row_group_name
      ${fromSql}
      ${whereSql}
      ORDER BY q.updated_at DESC
      LIMIT ? OFFSET ?
      `,
      [...params, limit, offset]
    );

    return apiOk(res, {
      page,
      limit,
      total,
      rows,
      total_pages: Math.ceil(total / limit),
      has_more: page * limit < total,
    });
  } catch (err) {
    console.error('GET /lead-group-review-queue error:', err);
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR');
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

    return apiOk(res, {
      total: rows.length,
      rows: rows.map((r) => {
        const hierarchy = getGroupHierarchyMeta(r.group_code);
        const subGroups = splitMappingKeywords(r.mapping_keywords);
        return {
          id: r.id,
          group_code: r.group_code,
          group_name: r.group_name,
          category: r.category,
          sequence_type: r.sequence_type,
          mapping_keywords: r.mapping_keywords,
          sub_groups: subGroups,
          label: `${r.group_code} - ${r.group_name}`,
          display_label: `${'  '.repeat(hierarchy.depth)}${r.group_code} - ${r.group_name}`,
          value: r.id,
          ...hierarchy,
        };
      }),
    });
  } catch (err) {
    console.error('GET /lead-group-review-queue/groups error:', err);
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR');
  }
});

/**
 * POST /lead-group-review-queue/llm-assist
 * ใช้ LLM อ่านงบปีก่อน / prior snapshot แล้วช่วยเสนอ Group/Sub Group ให้ review queue
 */
router.post('/llm-assist', async (req, res) => {
  try {
    const excelFileId = Number(req.body?.excel_file_id || 0) || null;
    const queueIds = Array.isArray(req.body?.queue_ids) ? req.body.queue_ids : [];
    const maxRows = Math.max(
      1,
      Math.min(50, Number(req.body?.max_rows || queueIds.length || 25))
    );
    const resetStatusToPending = req.body?.reset_status_to_pending !== false;
    const requestedBy = Number(req.user?.id || req.user?.user_id || 0) || null;

    if (!excelFileId) {
      return apiErr(res, 422, 'excel_file_id is required', 'MISSING_EXCEL_FILE_ID');
    }

    const result = await assistQueueGroupingWithPriorStatement({
      excelFileId,
      queueIds,
      maxRows,
      requestedBy,
      resetStatusToPending,
    });

    return apiOk(res, result, 'LLM prior-year assist completed');
  } catch (err) {
    console.error('POST /lead-group-review-queue/llm-assist error:', err);
    return apiErr(
      res,
      Number(err?.status || 500),
      err?.message || 'Internal server error',
      err?.code || 'DB_ERROR'
    );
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
    suggested_sub_group,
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
      return apiErr(res, 404, 'Not found', 'NOT_FOUND');
    }

    const [queueRows] = await pool.query(
      'SELECT excel_row_id FROM lead_group_review_queue WHERE queue_id = ? LIMIT 1',
      [queueId]
    );
    const excelRowId = queueRows?.[0]?.excel_row_id || null;

    if (excelRowId) {
      await pool.query(
        `
        UPDATE excel_rows
        SET row_data = JSON_SET(
          COALESCE(row_data, JSON_OBJECT()),
          '$."Group"', ?,
          '$."Group Name"', ?,
          '$."Sub Group"', ?
        )
        WHERE id = ?
        `,
        [
          suggested_group_code || null,
          suggested_group_name || null,
          suggested_sub_group || null,
          excelRowId,
        ]
      );
    }

    return apiOk(res, { queue_id: Number(queueId) }, 'Updated and marked as edited');
  } catch (err) {
    console.error(
      'PUT /lead-group-review-queue/:queueId/edit error:',
      err
    );
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR');
  }
});

/**
 * PUT /lead-group-review-queue/:queueId/status
 * body: { status: 'approved' | 'rejected' }
 */
router.put('/:queueId/status', async (req, res) => {
  const { queueId } = req.params;
  const { status, username, suggested_sub_group } = req.body;

  if (!['approved', 'rejected'].includes(status)) {
    return apiErr(res, 400, 'Invalid status', 'INVALID_PARAM');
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
      return apiErr(res, 404, 'Not found', 'NOT_FOUND');
    }

    const row = rows[0];

    if (status === 'approved') {
      const finalGroupId = row.suggested_group_id || null;
      const finalGroupCode = row.suggested_group_code || null;
      const finalGroupName = row.suggested_group_name || null;
      const requestedSubGroup = normalizeOptionalString(suggested_sub_group);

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
          finalGroupId,
          finalGroupCode,
          finalGroupName,
          queueId,
        ]
      );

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
            row.account_name,
            row.suggested_group_id,
            row.suggested_group_code,
            row.suggested_group_name,
            username || row.reviewer || 'system',
          ]
        );
      }

      let resolvedExcelRowId = row.excel_row_id || null;
      if (!resolvedExcelRowId && row.batch_id && row.account_code) {
        const [rowIdRows] = await conn.query(
          `
          SELECT r.id
          FROM lead_group_batch b
          JOIN excel_rows r
            ON r.sheet_id = b.excel_sheet_id
          WHERE b.batch_id = ?
            AND TRIM(JSON_UNQUOTE(JSON_EXTRACT(r.row_data, '$."Account code"'))) = TRIM(?)
          LIMIT 1
          `,
          [row.batch_id, row.account_code]
        );
        resolvedExcelRowId = rowIdRows?.[0]?.id || null;
      }

      const [inputRowRows] = resolvedExcelRowId
        ? await conn.query(
          'SELECT row_data FROM excel_rows WHERE id = ? LIMIT 1',
          [resolvedExcelRowId]
        )
        : [[]];
      const inputRowDataRaw = inputRowRows?.[0]?.row_data ?? null;
      let inputRowData = {};
      if (typeof inputRowDataRaw === 'string') {
        try {
          inputRowData = JSON.parse(inputRowDataRaw || '{}');
        } catch {
          inputRowData = {};
        }
      } else if (inputRowDataRaw && typeof inputRowDataRaw === 'object') {
        inputRowData = inputRowDataRaw;
      }

      const getValueByAliases = (obj, aliases) => {
        if (!obj) return null;
        const keys = Object.keys(obj);
        const map = new Map(
          keys.map((k) => [String(k).trim().toLowerCase(), k])
        );
        for (const a of aliases) {
          const hit = map.get(String(a).trim().toLowerCase());
          if (hit) return obj[hit];
        }
        return null;
      };

      const accountCode =
        row.account_code ||
        getValueByAliases(inputRowData, ['Account code', 'Account Code']) ||
        null;
      const accountName =
        row.account_name ||
        getValueByAliases(inputRowData, ['Account name', 'Account Name']) ||
        null;
      const finalSubGroupRaw =
        requestedSubGroup ||
        getValueByAliases(inputRowData, ['Sub Group', 'sub group', 'sub_group']) ||
        null;
      const finalSubGroup = finalSubGroupRaw
        ? String(finalSubGroupRaw).trim() || null
        : null;

      if (
        resolvedExcelRowId &&
        (finalGroupCode || finalGroupName)
      ) {
        await conn.query(
          `
          UPDATE excel_rows
          SET row_data = JSON_SET(
            row_data,
            '$."Group"', ?,
            '$."Group Name"', ?,
            '$."Sub Group"', ?
          )
          WHERE id = ?
          `,
          [
            finalGroupCode,
            finalGroupName,
            finalSubGroup,
            resolvedExcelRowId,
          ]
        );
      }

      const balanceCandidate =
        getValueByAliases(inputRowData, [
          'Balance',
          'balance',
          'Current balance',
          'Current Balance',
          'current_balance',
        ]) ??
        row.balance_raw ??
        row.current_balance ??
        null;

      const parseNumber = (value) => {
        if (value === null || value === undefined) return { num: null, raw: null };
        const raw = String(value).trim();
        if (raw === '' || raw === '-' || raw.toLowerCase() === 'null') {
          return { num: null, raw };
        }
        const cleaned = raw.replace(/,/g, '');
        const num = Number(cleaned);
        if (Number.isNaN(num)) return { num: null, raw };
        return { num, raw };
      };

      const { num: balanceNumber, raw: balanceRawText } = parseNumber(balanceCandidate);
      const currentBalance = balanceNumber !== null
        ? balanceNumber
        : (Number.isFinite(Number(row.current_balance)) ? Number(row.current_balance) : null);

      let leadSheetId = null;
      if (row.batch_id) {
        const [[batchRow]] = await conn.query(
          'SELECT excel_sheet_id FROM lead_group_batch WHERE batch_id = ?',
          [row.batch_id]
        );
        if (batchRow?.excel_sheet_id) {
          const [[fileRow]] = await conn.query(
            'SELECT file_id FROM excel_sheets WHERE id = ?',
            [batchRow.excel_sheet_id]
          );
          if (fileRow?.file_id) {
            const [[leadSheet]] = await conn.query(
              `
              SELECT id
              FROM excel_sheets
              WHERE file_id = ?
                AND LOWER(sheet_name) LIKE '%lead%'
              ORDER BY
                CASE
                  WHEN LOWER(sheet_name) = 'lead' THEN 0
                  WHEN LOWER(sheet_name) LIKE 'lead%' THEN 1
                  WHEN LOWER(sheet_name) LIKE '%lead%' THEN 2
                  ELSE 3
                END,
                sheet_index ASC
              LIMIT 1
              `,
              [fileRow.file_id]
            );
            leadSheetId = leadSheet?.id || null;
          }
        }
      }

      let leadRowId = null;
      if (leadSheetId && accountCode) {
        const [leadRows] = await conn.query(
          `
          SELECT id, row_index
          FROM excel_rows
          WHERE sheet_id = ?
            AND JSON_UNQUOTE(JSON_EXTRACT(row_data, '$."Account code"')) = ?
          LIMIT 1
          `,
          [leadSheetId, accountCode]
        );
        if (leadRows.length) {
          leadRowId = leadRows[0].id;
          await conn.query(
            `
            UPDATE excel_rows
            SET row_data = JSON_SET(
              row_data,
              '$."Group"', ?,
              '$."Group Name"', ?,
              '$."Sub Group"', ?,
              '$."Account name"', COALESCE(JSON_EXTRACT(row_data, '$."Account name"'), ?)
            )
            WHERE id = ?
            `,
            [finalGroupCode, finalGroupName, finalSubGroup, accountName, leadRowId]
          );
        }
      }

      if (leadSheetId && !leadRowId && accountCode) {
        const [[maxRow]] = await conn.query(
          'SELECT MAX(row_index) AS max_index FROM excel_rows WHERE sheet_id = ?',
          [leadSheetId]
        );
        const nextRowIndex = Number(maxRow?.max_index || 0) + 1;
        const newRowData = {
          'Account code': accountCode,
          'Account name': accountName,
          'Group': finalGroupCode,
          'Group Name': finalGroupName,
          'Sub Group': finalSubGroup,
          'Balance': currentBalance ?? balanceRawText ?? null,
        };

        const [insertRes] = await conn.query(
          `
          INSERT INTO excel_rows (sheet_id, row_index, row_data)
          VALUES (?, ?, ?)
          `,
          [leadSheetId, nextRowIndex, JSON.stringify(newRowData)]
        );
        leadRowId = insertRes.insertId || null;
        await conn.query(
          'UPDATE excel_sheets SET row_count = COALESCE(row_count, 0) + 1 WHERE id = ?',
          [leadSheetId]
        );
      }

      if (leadSheetId && leadRowId && accountCode) {
        await conn.query(
          `
          INSERT INTO lead_accounts
            (batch_id, excel_sheet_id, excel_row_id, account_code, account_name, current_balance, balance_raw, status, group_code, group_name)
          VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?)
          ON DUPLICATE KEY UPDATE
            account_name = VALUES(account_name),
            current_balance = VALUES(current_balance),
            balance_raw = VALUES(balance_raw),
            status = VALUES(status),
            group_code = VALUES(group_code),
            group_name = VALUES(group_name)
          `,
          [
            row.batch_id || null,
            leadSheetId,
            leadRowId,
            accountCode,
            accountName,
            currentBalance,
            balanceRawText,
            finalGroupCode,
            finalGroupName,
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
    return apiOk(res, {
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
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR');
  }
});

/* =========================================================
 * PUT: Update Review Note
 * ======================================================= */

/**
 * PUT /lead-group-review-queue/:queueId/note
 * เพิ่มหรือแก้ไข review_note
 */
router.put('/:queueId/note', async (req, res) => {
  const { queueId } = req.params;
  // รับค่า review_note จาก body (ถ้าไม่มีส่งมาจะถือว่าเป็น null หรือค่าว่าง)
  const { review_note } = req.body;

  try {
    const [result] = await pool.query(
      `
      UPDATE lead_group_review_queue
      SET review_note = ?
      WHERE queue_id = ?
      `,
      [review_note || null, queueId]
    );

    // เช็คว่ามี queue_id นี้ในระบบหรือไม่
    if (result.affectedRows === 0) {
      return apiErr(res, 404, 'Review queue not found', 'NOT_FOUND');
    }

    return apiOk(res, { 
      message: 'Review note updated successfully',
      queue_id: queueId,
      review_note: review_note || null
    });
  } catch (err) {
    console.error('PUT /lead-group-review-queue/:queueId/note error:', err);
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR');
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
    return apiErr(res, 400, 'Invalid excel_sheet_id', 'INVALID_PARAM');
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

    return apiOk(res, {
      message: 'Applied FINAL group values to sheet',
      affected_rows: result.affectedRows ?? 0,
      changed_rows: result.changedRows ?? 0,
    });
  } catch (err) {
    console.error('POST /lead-group-review-queue/apply-to-sheet error:', err);
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR');
  }
});

router.post('/apply-lead-accounts-to-sheet', async (req, res) => {
  // รับ sheet_id จาก Body
  const sheetId = Number(req.body?.excel_sheet_id);

  if (!sheetId) {
    return apiErr(res, 400, 'Invalid excel_sheet_id', 'INVALID_PARAM');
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

    return apiOk(res, {
      message: 'Successfully applied approved lead accounts to sheet',
      excel_sheet_id: sheetId,
      affected_rows: result.affectedRows ?? 0, // จำนวนแถวที่ตรงเงื่อนไข
      changed_rows: result.changedRows ?? 0,   // จำนวนแถวที่ข้อมูลมีการเปลี่ยนแปลงจริง
    });

  } catch (err) {
    console.error('POST /apply-lead-accounts-to-sheet error:', err);
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR', err.message);
  }
});

/* =========================================================
 * GET: Queue Summary (สำหรับ lock ปุ่ม generate report)
 * GET /lead-group-review-queue/summary?excel_file_id=X
 * ======================================================= */
router.get('/summary', async (req, res) => {
  const fileId = Number(req.query.excel_file_id);
  if (!fileId) return apiErr(res, 400, 'Invalid excel_file_id', 'INVALID_PARAM');

  try {
    const [rows] = await pool.query(
      `
      SELECT q.status, COUNT(*) AS cnt
      FROM lead_group_review_queue q
      JOIN lead_group_batch b ON b.batch_id = q.batch_id
      JOIN excel_sheets s ON s.id = b.excel_sheet_id
      WHERE s.file_id = ?
      GROUP BY q.status
      `,
      [fileId]
    );

    const summary = { pending: 0, edited: 0, rejected: 0, approved: 0, correct: 0, total: 0 };
    for (const r of rows) {
      const k = r.status;
      if (k in summary) summary[k] = Number(r.cnt);
      summary.total += Number(r.cnt);
    }

    // can_generate = ไม่มี pending / edited / rejected ค้างอยู่
    summary.can_generate = summary.pending === 0 && summary.edited === 0 && summary.rejected === 0;

    return apiOk(res, summary);
  } catch (err) {
    console.error('GET /lead-group-review-queue/summary error:', err);
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR');
  }
});

/* =========================================================
 * POST: Approve All (approve ทุก pending/edited ในไฟล์)
 * POST /lead-group-review-queue/approve-all
 * body: { excel_file_id: X, username: "..." }
 * ======================================================= */
router.post('/approve-all', async (req, res) => {
  const fileId = Number(req.body?.excel_file_id);
  const username = req.body?.username || 'system';
  if (!fileId) return apiErr(res, 400, 'Invalid excel_file_id', 'INVALID_PARAM');

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // ดึง queue ที่ยังเป็น pending/edited
    const [queueRows] = await conn.query(
      `
      SELECT q.*
      FROM lead_group_review_queue q
      JOIN lead_group_batch b ON b.batch_id = q.batch_id
      JOIN excel_sheets s ON s.id = b.excel_sheet_id
      WHERE s.file_id = ?
        AND q.status IN ('pending', 'edited')
      `,
      [fileId]
    );

    let approvedCount = 0;
    for (const row of queueRows) {
      const finalGroupCode = row.suggested_group_code || null;
      const finalGroupName = row.suggested_group_name || null;
      const finalGroupId   = row.suggested_group_id   || null;

      // update queue → correct
      await conn.query(
        `UPDATE lead_group_review_queue
         SET final_group_id = ?, final_group_code = ?, final_group_name = ?,
             status = 'correct', reviewed_at = NOW()
         WHERE queue_id = ?`,
        [finalGroupId, finalGroupCode, finalGroupName, row.queue_id]
      );

      // update excel_rows (Lead sheet) ด้วย final group
      if (row.excel_row_id && (finalGroupCode || finalGroupName)) {
        await conn.query(
          `UPDATE excel_rows
           SET row_data = JSON_SET(row_data, '$."Group"', ?, '$."Group Name"', ?)
           WHERE id = ?`,
          [finalGroupCode, finalGroupName, row.excel_row_id]
        );
      }

      approvedCount++;
    }

    await conn.commit();
    return apiOk(res, { approved: approvedCount }, `Approved ${approvedCount} items`);
  } catch (err) {
    console.error('POST /approve-all error:', err);
    if (conn) await conn.rollback();
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR');
  } finally {
    if (conn) conn.release();
  }
});


/* =========================================================
 * POST /apply-and-recompute
 * Apply final_group จาก queue ที่ approved/correct ลง Lead
 * แล้ว recompute Sum Lead ในครั้งเดียว
 * body: { excel_file_id, lead_sheet_id }
 * ========================================================= */
router.post('/apply-and-recompute', async (req, res) => {
  const fileId     = Number(req.body?.excel_file_id);
  const leadSheetId = Number(req.body?.lead_sheet_id) || null;
  if (!fileId) return apiErr(res, 400, 'Invalid excel_file_id', 'INVALID_PARAM');

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. ตรวจสอบ queue
    const [[qCheck]] = await conn.query(
      `SELECT
         SUM(CASE WHEN q.status IN ('pending','edited','rejected') THEN 1 ELSE 0 END) AS not_done,
         COUNT(*) AS total
       FROM lead_group_review_queue q
       JOIN lead_group_batch b ON b.batch_id = q.batch_id
       JOIN excel_sheets s     ON s.id = b.excel_sheet_id
       WHERE s.file_id = ?`,
      [fileId]
    );
    if (Number(qCheck.not_done) > 0) {
      await conn.rollback();
      return apiErr(res, 422, 'ยังมี queue ที่ยังไม่ผ่าน review', 'QUEUE_INCOMPLETE', {
        not_done: qCheck.not_done,
      });
    }

    // 2. หา Lead sheet id
    let targetLeadSheetId = leadSheetId;
    if (!targetLeadSheetId) {
      const [[ls]] = await conn.query(
        `SELECT id FROM excel_sheets
         WHERE file_id = ? AND UPPER(TRIM(sheet_name)) = 'LEAD'
         LIMIT 1`,
        [fileId]
      );
      targetLeadSheetId = ls?.id || null;
    }
    if (!targetLeadSheetId) {
      await conn.rollback();
      return apiErr(res, 404, 'ไม่พบ Lead sheet', 'NOT_FOUND');
    }

    // 3. Apply final_group → Lead rows
    // ✅ FIX: JSON path ต้องใช้ double-quote ล้อมชื่อ field (MySQL JSON syntax)
    const [applyResult] = await conn.query(
      `UPDATE excel_rows r
       JOIN lead_group_review_queue q
         ON q.account_code = JSON_UNQUOTE(JSON_EXTRACT(r.row_data, '$."Account code"'))
         AND q.status IN ('approved','correct')
       JOIN lead_group_batch b ON b.batch_id = q.batch_id
       JOIN excel_sheets bs    ON bs.id = b.excel_sheet_id
       SET r.row_data = JSON_SET(
         r.row_data,
         '$."Group"',      COALESCE(q.final_group_code, q.suggested_group_code),
         '$."Group Name"', COALESCE(q.final_group_name, q.suggested_group_name)
       )
       WHERE r.sheet_id = ?
         AND bs.file_id  = ?
         AND (COALESCE(q.final_group_code, q.suggested_group_code) IS NOT NULL)`,
      [targetLeadSheetId, fileId]
    );

    // 4. Recompute Sum Lead จาก Lead
    // ✅ FIX: รองรับชื่อชีทหลายรูปแบบ
    const [[sumLeadSheet]] = await conn.query(
      `SELECT id FROM excel_sheets
       WHERE file_id = ?
         AND (
           LOWER(TRIM(sheet_name)) LIKE '%sum%lead%'
           OR LOWER(REPLACE(TRIM(sheet_name),' ','')) = 'sumlead'
         )
       LIMIT 1`,
      [fileId]
    );

    let sumLeadResult = { skipped: true, reason: 'no_sum_lead_sheet' };

    if (sumLeadSheet) {
      // อ่าน Lead rows
      const [leadRows] = await conn.query(
        `SELECT row_data FROM excel_rows WHERE sheet_id = ?`,
        [targetLeadSheetId]
      );

      const groupMap = new Map();
      for (const r of leadRows) {
        let d = r.row_data;
        if (typeof d === 'string') { try { d = JSON.parse(d); } catch { continue; } }
        const group     = String(d?.['Group']      || '').trim();
        const groupName = String(d?.['Group Name'] || '').trim();
        if (!group) continue;

        const yp2  = n(d?.['YP2']  || d?.['yp2']  || 0);
        const yp1  = n(d?.['YP1']  || d?.['yp1']  || 0);
        const py   = n(d?.['PY']   || d?.['py']   || 0);
        const adj  = n(d?.['ADJ']  || d?.['adj']  || 0);
        const pyF  = n(d?.['PY(Final)'] || d?.['py_final'] || py + adj);

        if (!groupMap.has(group)) {
          groupMap.set(group, { group, groupName, yp2: 0, yp1: 0, py: 0, adj: 0, pyFinal: 0 });
        }
        const g = groupMap.get(group);
        g.yp2     += yp2;
        g.yp1     += yp1;
        g.py      += py;
        g.adj     += adj;
        g.pyFinal += pyF;
      }

      const items = Array.from(groupMap.values())
        .sort((a, b) => a.group.localeCompare(b.group))
        .map(g => ({
          'Group':           g.group,
          'Group Name':      g.groupName,
          'Sum of YP2':      g.yp2,
          'Sum of YP1':      g.yp1,
          'Sum of PY':       g.py,
          'Sum of ADJ':      g.adj,
          'Sum of PY(Final)':g.pyFinal,
        }));

      // replace Sum Lead rows
      await conn.query(`DELETE FROM excel_rows WHERE sheet_id = ?`, [sumLeadSheet.id]);
      for (let i = 0; i < items.length; i++) {
        await conn.query(
          `INSERT INTO excel_rows (sheet_id, row_index, row_data) VALUES (?, ?, ?)`,
          [sumLeadSheet.id, i, JSON.stringify(items[i])]
        );
      }
      await conn.query(
        `UPDATE excel_sheets SET row_count = ? WHERE id = ?`,
        [items.length, sumLeadSheet.id]
      );
      sumLeadResult = { skipped: false, groups: items.length };
    }

    await conn.commit();
    return apiOk(res, {
      message: 'apply-and-recompute สำเร็จ',
      trace: {
        excel_file_id: fileId,
        lead_sheet_id: targetLeadSheetId,
        queue_total: Number(qCheck.total || 0),
        queue_not_done: Number(qCheck.not_done || 0),
        sum_lead_sheet_id: sumLeadSheet?.id || null,
      },
      apply: {
        affectedRows: applyResult.affectedRows ?? 0,
        changedRows:  applyResult.changedRows  ?? 0,
      },
      sumLead: sumLeadResult,
    });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('POST /apply-and-recompute error:', err);
    return apiErr(res, 500, 'Internal server error', 'DB_ERROR', err.message);
  } finally {
    if (conn) conn.release();
  }
});

module.exports = router;
