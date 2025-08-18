// routes/timesheet.js
const express = require('express');
const router = express.Router();
const db = require('../db'); // mysql2 pool (e.g., createPool)
const authenticateToken = require('../middleware/authenticateToken');

/**
 * Utils
 */

// YYYY-MM-DD (ใช้เวลาท้องถิ่นของเครื่องเซิร์ฟเวอร์)
function todayLocal() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

// รับได้ทั้ง ISO (2025-08-14T10:30:00+07:00) หรือ 'YYYY-MM-DD HH:mm:ss'
// คืนค่าเป็น 'YYYY-MM-DD HH:mm:ss' (ตัด timezone ออก โดยยึด "เวลาบนกำแพง" ที่ส่งมา)
function normalizeDateTime(input) {
  if (!input) return null;
  let s = String(input).trim();
  // ตัด timezone ออก (+07:00, Z, -03:00 ฯลฯ) และแทน T ด้วย space
  s = s.replace('T', ' ');
  // ตัดส่วน timezone ถ้ามี
  if (s.includes('+')) s = s.split('+')[0].trim();
  if (s.endsWith('Z')) s = s.slice(0, -1);
  // ถ้าเหลือรูปแบบสั้น ๆ 'YYYY-MM-DD HH:mm' เติม :00
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s)) s += ':00';
  // ถ้าเหลือแค่วันที่ ให้เติมเวลาปัจจุบัน
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    s = `${s} ${hh}:${mm}:${ss}`;
  }
  // ตอนนี้ควรได้ 'YYYY-MM-DD HH:mm:ss'
  return s;
}

// สร้าง ts_days ถ้าไม่มีก่อนหน้า (return: { id, work_date, username, status, total_minutes })
async function ensureDay(conn, workDate, username) {
  // เทคนิค LAST_INSERT_ID(id) เพื่อดึง id เดิมกรณีชน unique key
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

// ดึง day เดิม (ถ้ามี)
async function getDay(conn, workDate, username) {
  const [rows] = await conn.query(
    'SELECT id, work_date, username, status, total_minutes, created_at, updated_at FROM ts_days WHERE work_date=? AND username=?',
    [workDate, username]
  );
  return rows[0] || null;
}

/**
 * Middlewares
 */
router.use(authenticateToken);

/**
 * DAYS
 */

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

    await conn.query('UPDATE ts_days SET status=?, note=COALESCE(?, note), updated_at=NOW() WHERE id=?', [
      'submitted',
      note,
      day.id,
    ]);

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
    return res.status(500).json({ error: 'Failed to submit day', detail: err?.message });
  } finally {
    conn.release();
  }
});

/**
 * หมายเหตุ: ส่วนอนุมัติด้านล่างควรจำกัดสิทธิ์ (เช่น req.user.role === 'manager' หรือ 'admin')
 * ที่นี่จะยอมให้ผ่าน เพื่อนำไปต่อยอดใน middleware เช็ค role ภายหลัง
 */

// POST /api/ts/day/approve { date, username?, note? }
router.post('/ts/day/approve', async (req, res) => {
  const approver = req.user.username;
  const workDate = (req.body.date || todayLocal()).slice(0, 10);
  const username = req.body.username || req.user.username; // อนุมัติตัวเองหรือระบุผู้อื่น (ตามสิทธิ์)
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

/**
 * ENTRIES
 */

// GET /api/ts/entries?date=YYYY-MM-DD
router.get('/ts/entries', async (req, res) => {
  const username = req.user.username;
  const workDate = (req.query.date || todayLocal()).slice(0, 10);

  try {
    const [dayRows] = await db.promise().query(
      'SELECT id FROM ts_days WHERE work_date=? AND username=?',
      [workDate, username]
    );
    if (!dayRows[0]) return res.json([]); // ยังไม่มี -> ว่าง

    const dayId = dayRows[0].id;
    const [rows] = await db.promise().query(
      `SELECT e.id, e.day_id, e.username, e.description, e.source,
              e.start_time, e.end_time, e.break_minutes, e.duration_minutes,
              e.activity_code_id,
              ac.code AS activity_code
         FROM ts_entries e
         LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
        WHERE e.day_id=?
        ORDER BY e.start_time ASC`,
      [dayId]
    );
    return res.json(rows);
  } catch (err) {
    console.error('GET /ts/entries error:', err);
    return res.status(500).json({ error: 'Failed to get entries' });
  }
});

// POST /api/ts/entries  (สร้างรายการ: manual หรือเริ่มจับเวลา)
router.post('/ts/ts_entries_friendly', async (req, res) => { res.status(410).json({ error: 'use /api/ts/entries' }); }); // guard for typos
router.post('/ts/entries', async (req, res) => {
  const username = req.user.username;
  const {
    date,                 // optional; default = today
    description,
    start_time,           // ISO หรือ 'YYYY-MM-DD HH:mm:ss' (ถ้าไม่ส่ง จะใช้ตอนนี้)
    end_time,             // optional (ถ้าไม่ส่ง = งานกำลังวิ่ง)
    activity_code_id,
    assignment_id,     // optional
    break_minutes = 0,    // optional
    source = 'manual'     // 'manual' | 'timer'
  } = req.body;

  const workDate = (date || todayLocal()).slice(0, 10);
  const start = normalizeDateTime(start_time) || normalizeDateTime(`${workDate} ${new Date().toTimeString().slice(0, 8)}`);
  const end = end_time ? normalizeDateTime(end_time) : null;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    // ensure day
    const day = (await getDay(conn, workDate, username)) || (await ensureDay(conn, workDate, username));

    // ตรวจสิทธิ์ (กันยิงข้าม user)
    if (day.username !== username) {
      throw new Error('Forbidden: day owner mismatch');
    }

    const [r] = await conn.query(
      `INSERT INTO ts_entries
   (day_id, username, activity_code_id, assignment_id, description, source, start_time, end_time, break_minutes)
   VALUES (?,?,?,?,?,?,?,?,?)`,
      [day.id, username, activity_code_id || null, assignment_id || null, description || null, source, start, end, Number(break_minutes) || 0]
    );

    // ดึงแถวที่สร้าง (เพื่อส่งกลับ)
    const [rows] = await conn.query(
      `SELECT e.*, ac.code AS activity_code
         FROM ts_entries e
         LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
        WHERE e.id=?`,
      [r.insertId]
    );

    await conn.commit();
    return res.status(201).json(rows[0]);
  } catch (err) {
    await conn.rollback();
    console.error('POST /ts/entries error:', err);
    // โยนข้อความจาก trigger ออกไปให้เห็นชัด (overlap / invalid day)
    const msg = err?.sqlMessage || err?.message || 'Failed to create entry';
    return res.status(400).json({ error: msg });
  } finally {
    conn.release();
  }
});

// PATCH /api/ts/entries/:id  (หยุดจับเวลา หรือแก้ข้อมูล)
router.patch('/ts/entries/:id', async (req, res) => {
  const username = req.user.username;
  const id = Number(req.params.id);
  const {
    end_time,             // ถ้าไม่ส่ง แปลว่า "Stop timer = ตอนนี้"
    description,          // optional
    start_time,
    assignment_id,           // optional (แก้ไข)
    activity_code_id,     // optional
    break_minutes         // optional
  } = req.body;

  const set = [];
  const params = [];

  // ตรวจเจ้าของก่อน
  const [ownRows] = await db.promise().query('SELECT id, username FROM ts_entries WHERE id=?', [id]);
  if (!ownRows[0]) return res.status(404).json({ error: 'Entry not found' });
  if (ownRows[0].username !== username) return res.status(403).json({ error: 'Forbidden' });

  if (description !== undefined) {
    set.push('description=?'); params.push(description || null);
  }
  if (start_time !== undefined) {
    set.push('start_time=?'); params.push(normalizeDateTime(start_time));
  }
  if (assignment_id !== undefined) {
    set.push('assignment_id=?'); params.push(assignment_id || null);
  }
  if (break_minutes !== undefined) {
    set.push('break_minutes=?'); params.push(Number(break_minutes) || 0);
  }

  // ถ้าต้องการ stop timer (หรือกำหนด end_time ใหม่)
  if (end_time !== undefined) {
    set.push('end_time=?');
    params.push(end_time ? normalizeDateTime(end_time) : null); // null = เปิดงานอีกครั้ง (เลี่ยงซ้อน -> trigger จะบล็อกถ้าชน)
  } else if (Object.keys(req.body).length === 0) {
    // ไม่มี body -> ถือว่า stop timer ตอนนี้
    set.push('end_time=?');
    const now = new Date();
    const hms = now.toTimeString().slice(0, 8);
    params.push(normalizeDateTime(`${todayLocal()} ${hms}`));
  }

  if (set.length === 0) return res.status(400).json({ error: 'No fields to update' });

  try {
    const [r] = await db.promise().query(
      `UPDATE ts_entries SET ${set.join(', ')}, updated_at=NOW() WHERE id=? AND username=?`,
      [...params, id, username]
    );
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Entry not found' });

    const [rows] = await db.promise().query(
      `SELECT e.*, ac.code AS activity_code
         FROM ts_entries e
         LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
        WHERE e.id=?`,
      [id]
    );
    return res.json(rows[0]);
  } catch (err) {
    console.error('PATCH /ts/entries/:id error:', err);
    const msg = err?.sqlMessage || err?.message || 'Failed to update entry';
    return res.status(400).json({ error: msg });
  }
});

// DELETE /api/ts/entries/:id
router.delete('/ts/entries/:id', async (req, res) => {
  const username = req.user.username;
  const id = Number(req.params.id);

  try {
    // ตรวจเจ้าของ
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

/**
 * SUMMARIES
 */

// GET /api/ts/summary/today (ของผู้ใช้คนนี้)
router.get('/ts/summary/today', async (req, res) => {
  const username = req.user.username;
  try {
    const [rows] = await db.promise().query(
      `SELECT
         ? AS work_date,
         ROUND(COALESCE(SUM(e.duration_minutes),0)/60, 2) AS total_hours,
         COALESCE(SUM(e.duration_minutes),0) AS total_minutes
       FROM ts_entries e
       JOIN ts_days d ON d.id = e.day_id
      WHERE d.work_date = ? AND e.username = ?`,
      [todayLocal(), todayLocal(), username]
    );
    return res.json(rows[0]);
  } catch (err) {
    console.error('GET /ts/summary/today error:', err);
    return res.status(500).json({ error: 'Failed to get summary' });
  }
});

// GET /api/ts/summary/today/all (ภาพรวม ทั้งองค์กร) — ควรจำกัดสิทธิ์
router.get('/ts/summary/today/all', async (req, res) => {
  try {
    // ถ้ามี View v_ts_today_overall และ v_ts_today_summary_by_user ใช้ได้เลย
    const [overall] = await db.promise().query('SELECT * FROM v_ts_today_overall');
    const [byUser] = await db.promise().query('SELECT * FROM v_ts_today_summary_by_user ORDER BY total_minutes DESC');
    return res.json({ overall: overall[0] || null, byUser });
  } catch (err) {
    // ถ้า view ยังไม่ถูกสร้าง ใช้คิวรีสำรอง
    try {
      const [overall] = await db.promise().query(
        `SELECT
           CURDATE() AS work_date,
           COUNT(DISTINCT e.username) AS active_users,
           SUM(e.duration_minutes) AS total_minutes,
           ROUND(SUM(e.duration_minutes)/60,2) AS total_hours
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date = CURDATE()`
      );
      const [byUser] = await db.promise().query(
        `SELECT
           e.username,
           SUM(e.duration_minutes) AS total_minutes,
           ROUND(SUM(e.duration_minutes)/60,2) AS total_hours
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date = CURDATE()
        GROUP BY e.username
        ORDER BY total_minutes DESC`
      );
      return res.json({ overall: overall[0] || null, byUser });
    } catch (err2) {
      console.error('GET /ts/summary/today/all error:', err2);
      return res.status(500).json({ error: 'Failed to get overall summary' });
    }
  }
});

/**
 * ACTIVITY CODES (optional helpers)
 */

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

// POST /api/ts/activities  (admin only)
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
    console.error('DELETE /ts/activities/:id error:', err);
    res.status(500).json({ error: 'Failed to delete activity' });
  }
});

module.exports = router;
