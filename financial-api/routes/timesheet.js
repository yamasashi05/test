// routes/timesheet.js
// Backend for Timesheet + Checklist (normalized per entry)
// - ใช้ร่วมกับสคีมา:
//   ts_entry_checklists, ts_entry_checklist_intervals (ตามที่คุณให้มา)
// - มี API: Days, Entries, Checklist (GET/PUT/START/STOP/DONE), Summaries, Activities
// - ใส่ console.log แบบ [CK][...] เพื่อดีบักสเตตัส checklist

const express = require('express');
const router = express.Router();
const db = require('../db'); // mysql2 pool (createPool)
const authenticateToken = require('../middleware/authenticateToken');

/* ======================== Utils ======================== */

// YYYY-MM-DD (เวลาท้องถิ่นเครื่องเซิร์ฟเวอร์)
function todayLocal() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// รับ ISO (2025-08-14T10:30:00+07:00) หรือ 'YYYY-MM-DD HH:mm:ss'
// คืน 'YYYY-MM-DD HH:mm:ss' แบบ wall clock (ตัด timezone ออก)
function normalizeDateTime(input) {
  if (!input) return null;
  let s = String(input).trim();
  s = s.replace('T', ' ');
  if (s.includes('+')) s = s.split('+')[0].trim();
  if (s.endsWith('Z')) s = s.slice(0, -1);
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s)) s += ':00';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    s = `${s} ${hh}:${mm}:${ss}`;
  }
  return s;
}

// SQL snippet: ส่วนต่างนาทีแบบไม่ติดลบ
function minutesDiffSql(colStart, colEnd) {
  return `GREATEST(TIMESTAMPDIFF(MINUTE, ${colStart}, ${colEnd}), 0)`;
}

/* ======================== Checklist helpers ======================== */

// รวมเวลาต่อ item (นาที) + สถานะเปิด/ปิด
const SQL_ITEM_AGG = `
  SELECT
    i.id,
    i.item_uid,
    i.text,
    i.done,
    i.timed,
    i.sort_order,
    i.confirmed_minutes,
    COALESCE(SUM(${minutesDiffSql('iv.start_time', 'COALESCE(iv.end_time, NOW())')}), 0) AS time_spent_minutes,
    SUM(CASE WHEN iv.end_time IS NULL THEN 1 ELSE 0 END) AS open_count
  FROM ts_entry_checklists i
  LEFT JOIN ts_entry_checklist_intervals iv ON iv.item_id = i.id
  WHERE i.entry_id = ?
  GROUP BY i.id, i.item_uid, i.text, i.done, i.timed, i.sort_order, i.confirmed_minutes
  ORDER BY i.sort_order, i.id
`;

// ปิด intervals ที่ยังเปิดอยู่ทั้งหมดของ checklist ใน entry เดียว (mutual exclusive กับ main)
async function closeAllOpenChecklistIntervalsOfEntry(conn, entryId) {
  const [r] = await conn.query(
    `
    UPDATE ts_entry_checklist_intervals iv
    JOIN ts_entry_checklists i ON i.id = iv.item_id
       SET iv.end_time = NOW(6), iv.updated_at = NOW()
     WHERE i.entry_id = ? AND iv.end_time IS NULL
    `,
    [entryId]
  );
  return r?.affectedRows || 0;
}

// ดึง/สร้าง ts_days
async function ensureDay(conn, workDate, username) {
  const sql = `
    INSERT INTO ts_days (work_date, username, status)
    VALUES (?, ?, 'draft')
    ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)
  `;
  const [r1] = await conn.query(sql, [workDate, username]);
  const dayId = r1.insertId;
  const [rows] = await conn.query(
    'SELECT id, work_date, username, status, total_minutes, created_at, updated_at FROM ts_days WHERE id=?',
    [dayId]
  );
  return rows[0];
}

async function getDay(conn, workDate, username) {
  const [rows] = await conn.query(
    'SELECT id, work_date, username, status, total_minutes, created_at, updated_at FROM ts_days WHERE work_date=? AND username=?',
    [workDate, username]
  );
  return rows[0] || null;
}

// ตรวจ entry + เจ้าของ
async function getOwnedEntry(connOrPool, id, username) {
  const [rows] = await connOrPool.query('SELECT * FROM ts_entries WHERE id=?', [id]);
  const e = rows[0];
  if (!e) return { error: { status: 404, message: 'Entry not found' } };
  if (e.username !== username) return { error: { status: 403, message: 'Forbidden' } };
  return { entry: e };
}

/* ======================== Middlewares ======================== */

router.use(authenticateToken);

// ✚ กัน cache สำหรับ checklist ทั้ง read/write เพื่อตัดปัญหา 304
router.use('/ts/entries/:id/checklist', (_req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.set('Surrogate-Control', 'no-store');
  next();
});

/* ======================== DAYS ======================== */

// GET /api/ts/day?date=YYYY-MM-DD
router.get('/ts/day', async (req, res) => {
  const username = req.user.username;
  const workDate = (req.query.date || todayLocal()).slice(0, 10);
  try {
    const [rows] = await db.promise().query(
      'SELECT id, work_date, username, status, total_minutes, created_at, updated_at FROM ts_days WHERE work_date=? AND username=?',
      [workDate, username]
    );
    if (!rows[0]) return res.json(null);
    return res.json(rows[0]);
  } catch (err) {
    console.error('GET /ts/day error:', err);
    return res.status(500).json({ error: 'Failed to get day' });
  }
});

// POST /api/ts/day/ensure { date }
router.post('/ts/day/ensure', async (req, res) => {
  const username = req.user.username;
  const workDate = (req.body.date || todayLocal()).slice(0, 10);
  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();
    const day = await ensureDay(conn, workDate, username);
    await conn.commit();
    return res.json(day);
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/day/ensure error:', err);
    return res.status(500).json({ error: 'Failed to ensure day', detail: err?.message });
  } finally {
    conn.release();
  }
});

// POST /api/ts/day/submit { date, note? }
router.post('/ts/day/submit', async (req, res) => {
  const username = req.user.username;
  const workDate = (req.body.date || todayLocal()).slice(0, 10);
  const note = req.body.note || null;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    const day = (await getDay(conn, workDate, username)) || (await ensureDay(conn, workDate, username));

    // บล็อกถ้ายังมี checklist interval เปิดอยู่ในวันนั้นของ user นี้
    const [openRows] = await conn.query(
      `
      SELECT COUNT(*) AS cnt
      FROM ts_entry_checklist_intervals iv
      JOIN ts_entry_checklists i ON i.id = iv.item_id
      JOIN ts_entries e ON e.id = i.entry_id
      WHERE e.day_id=? AND e.username=? AND iv.end_time IS NULL
      `,
      [day.id, username]
    );
    if (Number(openRows?.[0]?.cnt || 0) > 0) {
      throw new Error('Checklist item still running, please stop or mark as done.');
    }

    await conn.query(
      'UPDATE ts_days SET status=?, note=COALESCE(?, note), updated_at=NOW() WHERE id=?',
      ['submitted', note, day.id]
    );
    await conn.query(
      'INSERT INTO ts_approvals (day_id, acted_by, action, note) VALUES (?, ?, ?, ?)',
      [day.id, username, 'submit', note]
    );
    const [rows] = await conn.query('SELECT * FROM ts_days WHERE id=?', [day.id]);

    await conn.commit();
    return res.json(rows[0]);
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/day/submit error:', err);
    return res.status(400).json({ error: 'Failed to submit day', detail: err?.message });
  } finally {
    conn.release();
  }
});

// POST /api/ts/day/approve { date, username?, note? }
router.post('/ts/day/approve', async (req, res) => {
  const approver = req.user.username;
  const workDate = (req.body.date || todayLocal()).slice(0, 10);
  const username = req.body.username || req.user.username;
  const note = req.body.note || null;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();
    const day = await getDay(conn, workDate, username);
    if (!day) return res.status(404).json({ error: 'Day not found' });

    await conn.query('UPDATE ts_days SET status=?, updated_at=NOW() WHERE id=?', ['approved', day.id]);
    await conn.query(
      'INSERT INTO ts_approvals (day_id, acted_by, action, note) VALUES (?, ?, ?, ?)',
      [day.id, approver, 'approve', note]
    );
    const [rows] = await conn.query('SELECT * FROM ts_days WHERE id=?', [day.id]);

    await conn.commit();
    return res.json(rows[0]);
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/day/approve error:', err);
    return res.status(500).json({ error: 'Failed to approve day', detail: err?.message });
  } finally {
    conn.release();
  }
});

// POST /api/ts/day/reject { date, username?, note }
router.post('/ts/day/reject', async (req, res) => {
  const approver = req.user.username;
  const workDate = (req.body.date || todayLocal()).slice(0, 10);
  const username = req.body.username || req.user.username;
  const note = req.body.note || null;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();
    const day = await getDay(conn, workDate, username);
    if (!day) return res.status(404).json({ error: 'Day not found' });

    await conn.query('UPDATE ts_days SET status=?, note=?, updated_at=NOW() WHERE id=?', ['rejected', note, day.id]);
    await conn.query(
      'INSERT INTO ts_approvals (day_id, acted_by, action, note) VALUES (?, ?, ?, ?)',
      [day.id, approver, 'reject', note]
    );
    const [rows] = await conn.query('SELECT * FROM ts_days WHERE id=?', [day.id]);

    await conn.commit();
    return res.json(rows[0]);
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/day/reject error:', err);
    return res.status(500).json({ error: 'Failed to reject day', detail: err?.message });
  } finally {
    conn.release();
  }
});

// POST /api/ts/day/lock { date, username? }
router.post('/ts/day/lock', async (req, res) => {
  const actor = req.user.username;
  const workDate = (req.body.date || todayLocal()).slice(0, 10);
  const username = req.body.username || req.user.username;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();
    const day = await getDay(conn, workDate, username);
    if (!day) return res.status(404).json({ error: 'Day not found' });

    await conn.query('UPDATE ts_days SET status=?, updated_at=NOW() WHERE id=?', ['locked', day.id]);
    await conn.query(
      'INSERT INTO ts_approvals (day_id, acted_by, action, note) VALUES (?, ?, ?, ?)',
      [day.id, actor, 'lock', 'lock day']
    );
    const [rows] = await conn.query('SELECT * FROM ts_days WHERE id=?', [day.id]);

    await conn.commit();
    return res.json(rows[0]);
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/day/lock error:', err);
    return res.status(500).json({ error: 'Failed to lock day', detail: err?.message });
  } finally {
    conn.release();
  }
});

/* ======================== ENTRIES ======================== */

// GET /api/ts/entries?date=YYYY-MM-DD
router.get('/ts/entries', async (req, res) => {
  const username = req.user.username;
  const workDate = (req.query.date || todayLocal()).slice(0, 10);
  try {
    const [dayRows] = await db.promise().query(
      'SELECT id FROM ts_days WHERE work_date=? AND username=?',
      [workDate, username]
    );
    if (!dayRows[0]) return res.json([]);
    const dayId = dayRows[0].id;

    const [rows] = await db.promise().query(
      `
  SELECT
    e.id, e.day_id, e.username, e.description, e.source,
    e.start_time, e.end_time, e.break_minutes, e.duration_minutes, e.confirmed_minutes,
    e.activity_code_id, e.assignment_id,
    ac.code AS activity_code,
    COALESCE(v.checklist_total, 0) AS checklist_total,
    COALESCE(v.checklist_done, 0)  AS checklist_done
  FROM ts_entries e
  LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
  LEFT JOIN v_ts_entry_ck_counts v ON v.id = e.id
  WHERE e.day_id = ?
  ORDER BY e.start_time ASC
  `,
      [dayId]
    );


    const out = rows.map((r) => ({
      ...r,
      computed_total_minutes: Number(r.duration_minutes || 0) + Number(r.confirmed_minutes || 0),
    }));
    return res.json(out);
  } catch (err) {
    console.error('GET /ts/entries error:', err);
    return res.status(500).json({ error: 'Failed to get entries' });
  }
});

// POST /api/ts/ts_entries_friendly (guard)
router.post('/ts/ts_entries_friendly', async (_req, res) => {
  res.status(410).json({ error: 'use /api/ts/entries' });
});

// POST /api/ts/entries (สร้างรายการ: manual หรือเริ่มจับเวลา)
router.post('/ts/entries', async (req, res) => {
  const username = req.user.username;

  const {
    date,                 // optional; default = today
    description,
    start_time,           // ISO หรือ 'YYYY-MM-DD HH:mm:ss' (ถ้าไม่ส่ง จะใช้ตอนนี้)
    end_time,             // optional (ถ้าไม่ส่ง = งานกำลังวิ่ง)
    activity_code_id,
    assignment_id,        // optional
    break_minutes = 0,    // optional
    source = 'manual'     // 'manual' | 'timer'
  } = req.body;

  const workDate = (date || todayLocal()).slice(0, 10);
  const start = normalizeDateTime(start_time) || normalizeDateTime(`${workDate} ${new Date().toTimeString().slice(0, 8)}`);
  const end = end_time ? normalizeDateTime(end_time) : null;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    const day = (await getDay(conn, workDate, username)) || (await ensureDay(conn, workDate, username));
    if (day.username !== username) throw new Error('Forbidden: day owner mismatch');

    const [r] = await conn.query(
      `
      INSERT INTO ts_entries
        (day_id, username, activity_code_id, assignment_id, description, source, start_time, end_time, break_minutes, duration_minutes, confirmed_minutes)
      VALUES
        (?,?,?,?,?,?,?,?,?,0,0)
      `,
      [
        day.id,
        username,
        activity_code_id || null,
        assignment_id || null,
        description || null,
        source,
        start,
        end,
        Number(break_minutes) || 0
      ]
    );

    // ถ้าปิดงานทันที ให้คำนวณ duration_minutes
    if (end !== null) {
      await conn.query(
        `
        UPDATE ts_entries
           SET duration_minutes = ${minutesDiffSql('start_time', 'end_time')} - break_minutes,
               duration_minutes = GREATEST(duration_minutes, 0)
         WHERE id = ?
        `,
        [r.insertId]
      );
    }

    const [rows] = await conn.query(
      `
      SELECT e.*, ac.code AS activity_code
        FROM ts_entries e
        LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
       WHERE e.id=?
      `,
      [r.insertId]
    );

    await conn.commit();
    return res.status(201).json(rows[0]);
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/entries error:', err);
    const msg = err?.sqlMessage || err?.message || 'Failed to create entry';
    return res.status(400).json({ error: msg });
  } finally {
    conn.release();
  }
});

// PATCH /api/ts/entries/:id (หยุดจับเวลา หรือแก้ข้อมูล)
// ถ้าเปิด main ใหม่ (end_time=null) → ปิด checklist intervals เปิดอยู่ทั้งหมดก่อน (mutual exclusive)
router.patch('/ts/entries/:id', async (req, res) => {
  const username = req.user.username;
  const id = Number(req.params.id);
  const {
    end_time,
    description,
    start_time,
    assignment_id,
    activity_code_id,
    break_minutes
  } = req.body || {};

  // ตรวจเจ้าของก่อน
  const [ownRows] = await db.promise().query('SELECT * FROM ts_entries WHERE id=?', [id]);
  const owned = ownRows[0];
  if (!owned) return res.status(404).json({ error: 'Entry not found' });
  if (owned.username !== username) return res.status(403).json({ error: 'Forbidden' });

  const set = [];
  const params = [];

  if (description !== undefined) {
    set.push('description=?');
    params.push(description || null);
  }
  if (start_time !== undefined) {
    set.push('start_time=?');
    params.push(normalizeDateTime(start_time));
  }
  if (assignment_id !== undefined) {
    set.push('assignment_id=?');
    params.push(assignment_id || null);
  }
  if (activity_code_id !== undefined) {
    set.push('activity_code_id=?');
    params.push(activity_code_id || null);
  }
  if (break_minutes !== undefined) {
    set.push('break_minutes=?');
    params.push(Number(break_minutes) || 0);
  }

  let closingNow = false;
  let willOpenMain = false;

  // end_time
  if (end_time !== undefined) {
    set.push('end_time=?');
    const normEnd = end_time ? normalizeDateTime(end_time) : null;
    params.push(normEnd);
    closingNow = normEnd !== null; // true = set end_time non-null (ปิดงาน)
    willOpenMain = normEnd === null; // ตั้งใจเปิด main ใหม่
  } else if (Object.keys(req.body || {}).length === 0) {
    // ไม่มี body -> ถือว่า stop timer ตอนนี้
    set.push('end_time=?');
    const now = new Date();
    const hms = now.toTimeString().slice(0, 8);
    const endNow = normalizeDateTime(`${todayLocal()} ${hms}`);
    params.push(endNow);
    closingNow = true;
  }

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    if (willOpenMain) {
      const closed = await closeAllOpenChecklistIntervalsOfEntry(conn, id);
      if (closed > 0) {
        console.log('[CK][MAIN OPEN] close open checklist intervals', { entryId: id, affectedRows: closed });
      }
    }

    if (set.length > 0) {
      await conn.query(
        `
        UPDATE ts_entries
           SET ${set.join(', ')}, updated_at=NOW()
         WHERE id=? AND username=?
        `,
        [...params, id, username]
      );
    }

    // ถ้าปิดงานลง (มี end_time ที่ไม่ใช่ null) → คำนวณ duration_minutes
    if (closingNow) {
      await conn.query(
        `
        UPDATE ts_entries
           SET duration_minutes = ${minutesDiffSql('start_time', 'end_time')} - break_minutes,
               duration_minutes = GREATEST(duration_minutes, 0),
               updated_at = NOW()
         WHERE id = ? AND username = ?
        `,
        [id, username]
      );
    }

    const [rows] = await conn.query(
      `
      SELECT e.*, ac.code AS activity_code
        FROM ts_entries e
        LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
       WHERE e.id=?
      `,
      [id]
    );

    await conn.commit();
    return res.json(rows[0]);
  } catch (err) {
    await conn.rollback();
    console.error('PATCH /ts/entries/:id error:', err);
    const msg = err?.sqlMessage || err?.message || 'Failed to update entry';
    return res.status(400).json({ error: msg });
  } finally {
    conn.release();
  }
});

// DELETE /api/ts/entries/:id
router.delete('/ts/entries/:id', async (req, res) => {
  const username = req.user.username;
  const id = Number(req.params.id);
  try {
    const [ownRows] = await db.promise().query('SELECT id, username FROM ts_entries WHERE id=?', [id]);
    if (!ownRows[0]) return res.status(404).json({ error: 'Entry not found' });
    if (ownRows[0].username !== username) return res.status(403).json({ error: 'Forbidden' });

    const [r] = await db.promise().query('DELETE FROM ts_entries WHERE id=?', [id]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Entry not found' });

    return res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /ts/entries/:id error:', err);
    return res.status(500).json({ error: 'Failed to delete entry' });
  }
});

/* ======================== CHECKLIST (Normalized per entry) ======================== */
/**
 * รูปแบบ item (ฝั่ง FE):
 * {
 *   id: string,            // item_uid
 *   text: string,
 *   done: boolean,
 *   timed: boolean,
 *   order: number,
 *   time_spent_minutes?: number  // ฝั่ง API เติมให้ (read-only)
 *   confirmed_minutes?: number   // ฝั่ง API เติมให้ (read-only)
 *   has_open?: boolean           // ฝั่ง API เติมให้ (read-only)
 *   status?: 'open'|'in_progress'|'done'  // ฝั่ง API เติมให้ (read-only)
 * }
 */

// GET /api/ts/entries/:id/checklist
router.get('/ts/entries/:id/checklist', async (req, res) => {
  const username = req.user.username;
  const entryId = Number(req.params.id);
  console.log('[CK][GET] fetch checklist', { entryId, user: username, ts: new Date().toISOString() });
  try {
    const [own] = await db.promise().query('SELECT id, username, confirmed_minutes FROM ts_entries WHERE id=?', [entryId]);
    if (!own[0]) {
      console.warn('[CK][GET] entry not found', { entryId });
      return res.status(404).json({ error: 'Entry not found' });
    }
    if (own[0].username !== username) {
      console.warn('[CK][GET] forbidden', { entryId, owner: own[0].username, user: username });
      return res.status(403).json({ error: 'Forbidden' });
    }

    const [rows] = await db.promise().query(SQL_ITEM_AGG, [entryId]);
    const items = rows.map(r => {
      const open = Number(r.open_count || 0) > 0;
      const status = r.done ? 'done' : (open ? 'in_progress' : 'open');
      return {
        id: r.item_uid,
        text: r.text,
        done: !!r.done,
        timed: !!r.timed,
        order: r.sort_order,
        time_spent_minutes: Number(r.time_spent_minutes || 0),
        confirmed_minutes: Number(r.confirmed_minutes || 0),
        has_open: open,
        status
      };
    });

    console.log('[CK][GET] ok', { entryId, items_count: items.length, confirmed_minutes: Number(own[0].confirmed_minutes || 0) });
    return res.json({ items, confirmed_minutes: Number(own[0].confirmed_minutes || 0) });
  } catch (err) {
    console.error('GET /ts/entries/:id/checklist error:', err);
    return res.status(500).json({ error: 'Failed to get checklist' });
  }
});

// PUT /api/ts/entries/:id/checklist  { items: [] }  (upsert + remove)
router.put('/ts/entries/:id/checklist', async (req, res) => {
  const username = req.user.username;
  const entryId = Number(req.params.id);
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  console.log('[CK][PUT] save checklist', { entryId, user: username, items_count: items.length, ts: new Date().toISOString() });

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    const [own] = await conn.query('SELECT id, username FROM ts_entries WHERE id=? FOR UPDATE', [entryId]);
    if (!own[0]) { await conn.rollback(); console.warn('[CK][PUT] entry not found', { entryId }); return res.status(404).json({ error: 'Entry not found' }); }
    if (own[0].username !== username) { await conn.rollback(); console.warn('[CK][PUT] forbidden', { entryId, owner: own[0].username, user: username }); return res.status(403).json({ error: 'Forbidden' }); }

    // upsert รายการ (ไม่แตะ confirmed_minutes)
    for (let k = 0; k < items.length; k++) {
      const it = items[k] || {};
      const uid = String(it.id || '');
      const text = String(it.text || '').slice(0, 500);
      const done = it.done ? 1 : 0;
      const timed = it.timed ? 1 : 0;
      const sortOrder = Number.isFinite(it.order) ? it.order : k;

      const [r] = await conn.query(
        `
        INSERT INTO ts_entry_checklists (entry_id, item_uid, text, done, timed, sort_order)
        VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          text = VALUES(text),
          done = VALUES(done),
          timed = VALUES(timed),
          sort_order = VALUES(sort_order),
          updated_at = NOW()
        `,
        [entryId, uid, text, done, timed, sortOrder]
      );
      console.log('[CK][PUT] upsert item', { uid, affectedRows: r?.affectedRows });
    }

    // ลบของที่ไม่อยู่ใน payload (ตาม item_uid)
    const keepUids = items.map(it => String(it.id || ''));
    if (keepUids.length > 0) {
      const placeholders = keepUids.map(() => '?').join(',');
      const [del] = await conn.query(
        `DELETE FROM ts_entry_checklists WHERE entry_id = ? AND item_uid NOT IN (${placeholders})`,
        [entryId, ...keepUids]
      );
      console.log('[CK][PUT] delete removed items', { entryId, deleted: del?.affectedRows || 0 });
    } else {
      const [delAll] = await conn.query('DELETE FROM ts_entry_checklists WHERE entry_id=?', [entryId]);
      console.log('[CK][PUT] delete all items', { entryId, deleted: delAll?.affectedRows || 0 });
    }

    await conn.commit();
    console.log('[CK][PUT] SUCCESS ✅', { entryId });

    // คืน snapshot ปัจจุบัน
    const [rows] = await db.promise().query(SQL_ITEM_AGG, [entryId]);
    return res.json({
      ok: true,
      items: rows.map(r => {
        const open = Number(r.open_count || 0) > 0;
        const status = r.done ? 'done' : (open ? 'in_progress' : 'open');
        return {
          id: r.item_uid,
          text: r.text,
          done: !!r.done,
          timed: !!r.timed,
          order: r.sort_order,
          time_spent_minutes: Number(r.time_spent_minutes || 0),
          confirmed_minutes: Number(r.confirmed_minutes || 0),
          has_open: open,
          status
        };
      })
    });
  } catch (err) {
    await conn.rollback();
    console.error('PUT /ts/entries/:id/checklist error:', err);
    return res.status(400).json({ error: err?.message || 'Failed to save checklist' });
  } finally {
    conn.release();
  }
});

// POST /api/ts/entries/:id/checklist/:itemId/start
// กติกา: ปิด main ของ entry นี้ทันที (mutual exclusive) และห้ามเริ่มถ้า item ถูกทำเสร็จแล้ว
router.post('/ts/entries/:id/checklist/:itemId/start', async (req, res) => {
  const username = req.user.username;
  const entryId = Number(req.params.id);
  const itemUid = String(req.params.itemId);

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();
    console.log('[CK][START] begin', { entryId, itemUid, user: username, ts: new Date().toISOString() });

    // ตรวจเจ้าของ + lock entry
    const [own] = await conn.query('SELECT id, username FROM ts_entries WHERE id=? FOR UPDATE', [entryId]);
    if (!own[0]) { await conn.rollback(); console.warn('[CK][START] entry not found', { entryId }); return res.status(404).json({ error: 'Entry not found' }); }
    if (own[0].username !== username) { await conn.rollback(); console.warn('[CK][START] forbidden', { entryId, owner: own[0].username, user: username }); return res.status(403).json({ error: 'Forbidden' }); }

    // ปิด main ที่กำลังวิ่ง
    const [closeMain] = await conn.query(
      `UPDATE ts_entries SET end_time=NOW(), updated_at=NOW() WHERE id=? AND username=? AND end_time IS NULL`,
      [entryId, username]
    );
    console.log('[CK][START] close main timer', { entryId, affectedRows: closeMain?.affectedRows || 0 });

    // ปิด checklist อื่น ๆ ที่กำลังเปิดอยู่ใน entry เดียวกัน เพื่อความเป็นเอกเทศ
    const closed = await closeAllOpenChecklistIntervalsOfEntry(conn, entryId);
    console.log('[CK][START] close other open checklist intervals for entry', { entryId, affectedRows: closed });

    // ensure item exists (เปิด timed) และตรวจว่าไม่ได้ done แล้ว
    const [ins] = await conn.query(
      `
      INSERT INTO ts_entry_checklists (entry_id, item_uid, text, done, timed, sort_order)
      VALUES (?, ?, '', 0, 1, 999999)
      ON DUPLICATE KEY UPDATE timed=1, updated_at=NOW()
      `,
      [entryId, itemUid]
    );
    console.log('[CK][START] ensure checklist item', { itemUid, affectedRows: ins?.affectedRows || 0 });

    const [itemRows] = await conn.query(
      `SELECT id, done FROM ts_entry_checklists WHERE entry_id=? AND item_uid=? FOR UPDATE`,
      [entryId, itemUid]
    );
    const item = itemRows[0];
    if (!item) { await conn.rollback(); console.warn('[CK][START] item not found after ensure', { entryId, itemUid }); return res.status(404).json({ error: 'Checklist item not found' }); }
    if (Number(item.done) === 1) { await conn.rollback(); console.warn('[CK][START] item already done', { entryId, itemUid }); return res.status(400).json({ error: 'Checklist already completed' }); }

    // เปิด interval ใหม่
    const [open] = await conn.query(
      `INSERT INTO ts_entry_checklist_intervals (item_id, start_time) VALUES (?, NOW(6))`,
      [item.id]
    );
    console.log('[CK][START] open interval', { item_id: item.id, insertId: open?.insertId });

    await conn.commit();
    console.log('[CK][START] SUCCESS ✅', { entryId, itemUid });
    return res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/entries/:id/checklist/:itemId/start error:', err);
    return res.status(400).json({ error: err?.message || 'Failed to start checklist item' });
  } finally {
    conn.release();
  }
});

// POST /api/ts/entries/:id/checklist/:itemId/stop
router.post('/ts/entries/:id/checklist/:itemId/stop', async (req, res) => {
  const username = req.user.username;
  const entryId = Number(req.params.id);
  const itemUid = String(req.params.itemId);

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    const [own] = await conn.query('SELECT id, username FROM ts_entries WHERE id=?', [entryId]);
    if (!own[0]) { await conn.rollback(); return res.status(404).json({ error: 'Entry not found' }); }
    if (own[0].username !== username) { await conn.rollback(); return res.status(403).json({ error: 'Forbidden' }); }

    const [itemRows] = await conn.query(
      `SELECT id FROM ts_entry_checklists WHERE entry_id=? AND item_uid=?`,
      [entryId, itemUid]
    );
    if (!itemRows[0]) { await conn.rollback(); return res.status(404).json({ error: 'Checklist item not found' }); }

    const itemId = itemRows[0].id;

    const [r1] = await conn.query(
      `
      UPDATE ts_entry_checklist_intervals
         SET end_time = NOW(6), updated_at = NOW()
       WHERE item_id = ? AND end_time IS NULL
      `,
      [itemId]
    );
    const [openRows] = await conn.query(
      `
      SELECT COALESCE(COUNT(*),0) AS open_cnt
      FROM ts_entry_checklist_intervals
      WHERE item_id = ? AND end_time IS NULL
      `,
      [itemId]
    );
    const open_cnt = Number(openRows?.[0]?.open_cnt || 0);

    console.log('[CK][STOP] close open intervals', { item_id: itemId, affectedRows: r1.affectedRows });
    console.log('[CK][STOP] intervals still open', { item_id: itemId, open_cnt });

    await conn.commit();
    console.log('[CK][STOP] SUCCESS ✅', { entryId, itemUid });
    return res.json({ ok: true, item_id: itemId, open_cnt });
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/entries/:id/checklist/:itemId/stop error:', err);
    return res.status(400).json({ error: err?.message || 'Failed to stop checklist item' });
  } finally {
    conn.release();
  }
});

// POST /api/ts/entries/:id/checklist/:itemId/done  (โอนเวลาส่วนเพิ่มเข้าหลัก)
router.post('/ts/entries/:id/checklist/:itemId/done', async (req, res) => {
  const username = req.user.username;
  const entryId = Number(req.params.id);
  const itemUid = String(req.params.itemId);

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();
    console.log('[CK][DONE] begin', { entryId, itemUid, user: username, ts: new Date().toISOString() });

    const [own] = await conn.query('SELECT id, username FROM ts_entries WHERE id=? FOR UPDATE', [entryId]);
    if (!own[0]) { await conn.rollback(); console.warn('[CK][DONE] entry not found', { entryId }); return res.status(404).json({ error: 'Entry not found' }); }
    if (own[0].username !== username) { await conn.rollback(); console.warn('[CK][DONE] forbidden', { entryId, owner: own[0].username, user: username }); return res.status(403).json({ error: 'Forbidden' }); }

    const [itemRows] = await conn.query(
      `SELECT id, confirmed_minutes FROM ts_entry_checklists WHERE entry_id=? AND item_uid=? FOR UPDATE`,
      [entryId, itemUid]
    );
    const item = itemRows[0];
    if (!item) { await conn.rollback(); console.warn('[CK][DONE] item not found', { entryId, itemUid }); return res.status(404).json({ error: 'Checklist item not found' }); }

    // ปิดทุก interval ที่เปิดอยู่
    const [upd] = await conn.query(
      `
      UPDATE ts_entry_checklist_intervals
         SET end_time = NOW(6), updated_at = NOW()
       WHERE item_id = ? AND end_time IS NULL
      `,
      [item.id]
    );
    console.log('[CK][DONE] close open intervals', { item_id: item.id, affectedRows: upd?.affectedRows || 0 });

    // รวมเวลาทั้งหมดของ item (นาที)
    const [sumRows] = await conn.query(
      `
      SELECT COALESCE(SUM(${minutesDiffSql('start_time', 'COALESCE(end_time, NOW())')}),0) AS m
      FROM ts_entry_checklist_intervals
      WHERE item_id = ?
      `,
      [item.id]
    );
    const total = Number(sumRows?.[0]?.m || 0);
    const already = Number(item.confirmed_minutes || 0);
    const delta = Math.max(0, total - already);
    console.log('[CK][DONE] totals', { item_id: item.id, total, already, delta });

    // lock confirmed_minutes = total และ done=1, timed=1
    const [upItem] = await conn.query(
      `
      UPDATE ts_entry_checklists
         SET confirmed_minutes = ?, done = 1, timed = 1, updated_at = NOW()
       WHERE id = ?
      `,
      [total, item.id]
    );
    console.log('[CK][DONE] update item', { item_id: item.id, affectedRows: upItem?.affectedRows || 0 });

    // โอน delta เข้าหลัก (ts_entries.confirmed_minutes)
    if (delta > 0) {
      const [upEntry] = await conn.query(
        `
        UPDATE ts_entries
           SET confirmed_minutes = confirmed_minutes + ?, updated_at = NOW()
         WHERE id = ?
        `,
        [delta, entryId]
      );
      console.log('[CK][DONE] transfer delta to entry', { entryId, delta, affectedRows: upEntry?.affectedRows || 0 });
    } else {
      console.log('[CK][DONE] no delta to transfer', { entryId, delta });
    }

    await conn.commit();
    console.log('[CK][DONE] SUCCESS ✅', { entryId, itemUid, delta, item_total: total });
    return res.json({ ok: true, confirmed_delta: delta, item_total: total });
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/entries/:id/checklist/:itemId/done error:', err);
    return res.status(400).json({ error: err?.message || 'Failed to complete checklist item' });
  } finally {
    conn.release();
  }
});

/* ======================== SUMMARIES ======================== */

// GET /api/ts/summary/today (ของผู้ใช้คนนี้)
router.get('/ts/summary/today', async (req, res) => {
  const username = req.user.username;
  try {
    const [rows] = await db.promise().query(
      `
      SELECT
        ? AS work_date,
        ROUND(COALESCE(SUM(e.duration_minutes + e.confirmed_minutes),0)/60, 2) AS total_hours,
        COALESCE(SUM(e.duration_minutes + e.confirmed_minutes),0) AS total_minutes
      FROM ts_entries e
      JOIN ts_days d ON d.id = e.day_id
      WHERE d.work_date = ? AND e.username = ?
      `,
      [todayLocal(), todayLocal(), username]
    );
    return res.json(rows[0]);
  } catch (err) {
    console.error('GET /ts/summary/today error:', err);
    return res.status(500).json({ error: 'Failed to get summary' });
  }
});

// GET /api/ts/summary/today/all (ภาพรวม ทั้งองค์กร)
router.get('/ts/summary/today/all', async (_req, res) => {
  try {
    // ถ้ามี View ให้ใช้ view; ถ้าไม่มีก็ใช้คิวรี fallback ด้านล่าง
    try {
      const [overall] = await db.promise().query('SELECT * FROM v_ts_today_overall');
      const [byUser] = await db.promise().query('SELECT * FROM v_ts_today_summary_by_user ORDER BY total_minutes DESC');
      return res.json({ overall: overall[0] || null, byUser });
    } catch (_) {
      const [overall] = await db.promise().query(
        `
        SELECT CURDATE() AS work_date,
               COUNT(DISTINCT e.username) AS active_users,
               SUM(e.duration_minutes + e.confirmed_minutes) AS total_minutes,
               ROUND(SUM(e.duration_minutes + e.confirmed_minutes)/60,2) AS total_hours
        FROM ts_entries e
        JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date = CURDATE()
        `
      );
      const [byUser] = await db.promise().query(
        `
        SELECT e.username,
               SUM(e.duration_minutes + e.confirmed_minutes) AS total_minutes,
               ROUND(SUM(e.duration_minutes + e.confirmed_minutes)/60,2) AS total_hours
        FROM ts_entries e
        JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date = CURDATE()
        GROUP BY e.username
        ORDER BY total_minutes DESC
        `
      );
      return res.json({ overall: overall[0] || null, byUser });
    }
  } catch (err2) {
    console.error('GET /ts/summary/today/all error:', err2);
    return res.status(500).json({ error: 'Failed to get overall summary' });
  }
});

// GET /api/ts/summary/day?date=YYYY-MM-DD
router.get('/ts/summary/day', async (req, res) => {
  const username = req.user.username;
  const day = (req.query.date || todayLocal()).slice(0, 10);
  try {
    const [rows] = await db.promise().query(
      `
      SELECT
        ? AS work_date,
        ROUND(COALESCE(SUM(e.duration_minutes + e.confirmed_minutes),0)/60, 2) AS total_hours,
        COALESCE(SUM(e.duration_minutes + e.confirmed_minutes),0) AS total_minutes
      FROM ts_entries e
      JOIN ts_days d ON d.id = e.day_id
      WHERE d.work_date = ? AND e.username = ?
      `,
      [day, day, username]
    );
    res.json(rows[0]);
  } catch (err) {
    console.error('GET /ts/summary/day error:', err);
    res.status(500).json({ error: 'Failed to get summary by day' });
  }
});

/* ======================== ACTIVITY CODES (optional helpers) ======================== */

// GET /api/ts/activities
router.get('/ts/activities', async (_req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT id, code, name_th, billable_default FROM activity_codes ORDER BY code ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error('GET /ts/activities error:', err);
    res.status(500).json({ error: 'Failed to list activities' });
  }
});

// POST /api/ts/activities (admin only)
router.post('/ts/activities', async (req, res) => {
  const { code, name_th, billable_default = 1 } = req.body || {};
  if (!code || !name_th) return res.status(400).json({ error: 'code and name_th are required' });
  try {
    const [r] = await db.promise().query(
      'INSERT INTO activity_codes (code, name_th, billable_default) VALUES (?, ?, ?)',
      [code, name_th, billable_default ? 1 : 0]
    );
    const [rows] = await db.promise().query('SELECT * FROM activity_codes WHERE id=?', [r.insertId]);
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error('POST /ts/activities error:', err);
    res.status(400).json({ error: err?.sqlMessage || err?.message || 'Failed to create activity' });
  }
});

// DELETE /api/ts/activities/:id (admin only)
router.delete('/ts/activities/:id', async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [r] = await db.promise().query('DELETE FROM activity_codes WHERE id=?', [id]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/ts/activities/:id error:', err);
    res.status(500).json({ error: 'Failed to delete activity' });
  }
});

module.exports = router;
