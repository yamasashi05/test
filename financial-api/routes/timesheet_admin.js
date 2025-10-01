// routes/timesheet_admin.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const ExcelJS = require('exceljs');

// ===== Guards & utils =====
function requireManager(req, res, next) {
  const role = req.user?.role || 'user';
  if (role === 'admin' || role === 'manager' || role === 'system') return next();
  return res.status(403).json({ error: 'Forbidden' });
}
const pickDate = (s) => String(s || '').slice(0, 10);
const ms2min = (ms) => {
  const n = Number(ms);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n / 60000));
};

// ป้องกันการ parse เวลา 'YYYY-MM-DD HH:mm:ss' เพี้ยน timezone
// แทนของเดิม
const toDate = (s) => {
  if (!s) return new Date(NaN);
  // ถ้าเป็น Date อยู่แล้ว ก็ใช้เลย
  if (s instanceof Date && !isNaN(s)) return s;

  // ลอง parse ตรงๆ ก่อน (รองรับ timestamp/ISO/Date-like)
  const d1 = new Date(s);
  if (!isNaN(d1)) return d1;

  // เฉพาะกรณีเป็น 'YYYY-MM-DD HH:mm:ss'
  const iso = String(s).replace(' ', 'T');
  return new Date(iso);
};

// clamp เวลาให้ไม่หลุดวัน
const clampToDay = (dateStr, t) => {
  const start = new Date(`${dateStr}T00:00:00`).getTime();
  const end = new Date(`${dateStr}T23:59:59.999`).getTime();
  const x = Number(t);
  if (!Number.isFinite(x)) return start; // ดีฟอลต์ให้เริ่มต้นวัน
  return Math.max(start, Math.min(end, x));
};


// helper อื่น ๆ
function mondayOf(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  const day = (d.getDay() + 6) % 7; // Monday=0
  const m = new Date(d);
  m.setDate(d.getDate() - day);
  const y = m.getFullYear();
  const mm = String(m.getMonth() + 1).padStart(2, '0');
  const dd = String(m.getDate()).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
}

// === merge intervals (เหลือเวอร์ชันเดียว) ===
function mergeIntervals(ranges) {
  if (!ranges || ranges.length === 0) return [];
  ranges.sort((a, b) => a.startMs - b.startMs);
  const out = [];
  let cur = { ...ranges[0] };
  for (let i = 1; i < ranges.length; i++) {
    const r = ranges[i];
    if (r.startMs <= cur.endMs) cur.endMs = Math.max(cur.endMs, r.endMs);
    else {
      out.push(cur);
      cur = { ...r };
    }
  }
  out.push(cur);
  return out;
}
const sumMergedMinutes = (merged) =>
  merged.reduce((s, r) => s + ms2min(r.endMs - r.startMs), 0);

// ===== helper สำหรับ trend weekly/monthly =====
async function buildTrend(df, dt, usernameOpt) {
  // ดึง entries ทั้งช่วง (ออปชันกรองตาม username)
  let sql = `
    SELECT DATE_FORMAT(d.work_date, '%Y-%m-%d') AS work_date,
           e.username, e.start_time, e.end_time
    FROM ts_entries e
    JOIN ts_days d ON d.id = e.day_id
    WHERE d.work_date BETWEEN ? AND ?
  `;
  const params = [df, dt];
  if (usernameOpt) {
    sql += ` AND e.username = ?`;
    params.push(usernameOpt);
  }
  sql += ` ORDER BY d.work_date ASC, e.username ASC, e.start_time ASC`;

  const [rows] = await db.promise().query(sql, params);

  const nowMs = Date.now();
  const perUserDayRanges = new Map(); // key=u|d -> [{startMs,endMs}, ...]
  const perDayTotal = new Map(); // day -> sum(total) (no-break)

  const keyOf = (u, d) => `${u}__${d}`;

  for (const r of rows) {
    const date = r.work_date;
    let s = toDate(r.start_time).getTime();
    let e = r.end_time ? toDate(r.end_time).getTime() : nowMs;
    s = clampToDay(date, s);
    e = clampToDay(date, e);
    if (e <= s) continue;

    // Total = ไม่หักพัก (ให้สอดคล้องทุกที่)
    const durMin = ms2min(e - s);
    perDayTotal.set(date, (perDayTotal.get(date) || 0) + durMin);

    // Net = union per user/day (no-break)
    const k = keyOf(r.username, date);
    if (!perUserDayRanges.has(k)) perUserDayRanges.set(k, []);
    perUserDayRanges.get(k).push({ startMs: s, endMs: e });
  }

  // คำนวณ net ต่อวัน โดยรวม (sum ของ net(user,day))
  const perDayNet = new Map(); // day -> minutes
  for (const [k, ranges] of perUserDayRanges.entries()) {
    const day = k.split('__')[1];
    const merged = mergeIntervals(ranges);
    const net = sumMergedMinutes(merged);
    perDayNet.set(day, (perDayNet.get(day) || 0) + net);
  }

  return { perDayTotal, perDayNet };
}

function bucketize(perDayTotal, perDayNet, mode /* 'week' | 'month' */) {
  const bucket = new Map(); // key -> { total, net }
  const keyOf = (d) => (mode === 'month' ? d.slice(0, 7) : mondayOf(d));

  for (const [day, tot] of perDayTotal.entries()) {
    const k = keyOf(day);
    if (!bucket.has(k)) bucket.set(k, { total: 0, net: 0 });
    bucket.get(k).total += tot;
  }
  for (const [day, net] of perDayNet.entries()) {
    const k = keyOf(day);
    if (!bucket.has(k)) bucket.set(k, { total: 0, net: 0 });
    bucket.get(k).net += net;
  }

  return Array.from(bucket.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([k, v]) => ({
      bucket_key: k,
      label: mode === 'month' ? k : `Week of ${k}`,
      total_minutes: v.total,
      net_minutes: v.net,
    }));
}

// ====== 1) สรุปรายวัน ต่อผู้ใช้ (Total = no-break, Net = union no-break) ======
router.get('/summary/day', authenticateToken, requireManager, async (req, res) => {
  const date = pickDate(req.query.date) || new Date().toISOString().slice(0, 10);
  try {
    const [rows] = await db
      .promise()
      .query(
        `
      SELECT e.username, e.id, e.start_time, e.end_time, e.break_minutes, e.description
      FROM ts_entries e
      JOIN ts_days d ON d.id = e.day_id
      WHERE d.work_date = ?
      ORDER BY e.username, e.start_time
      `,
        [date]
      );

    const byUserMap = new Map(); // username -> {...}
    const nowMs = Date.now();

    for (const r of rows) {
      const u = r.username;
      const s0 = toDate(r.start_time).getTime();
      const e0 = r.end_time ? toDate(r.end_time).getTime() : nowMs;
      const s = clampToDay(date, s0);
      const e = clampToDay(date, e0);
      if (e <= s) continue;

      if (!byUserMap.has(u)) {
        byUserMap.set(u, {
          username: u,
          todos_count: 0,
          total_minutes: 0,
          first_start: null,
          last_end: null,
          ranges: [],
          desc_preview: [],   // ✅ เก็บ description preview
        });
      }

      const obj = byUserMap.get(u);
      obj.todos_count += 1;

      // เก็บ description ของ todo
      if (r.description) {
        obj.desc_preview.push(r.description);
      }

      // Total (no-break)
      obj.total_minutes += ms2min(e - s);

      // first/last
      obj.first_start = obj.first_start ? Math.min(obj.first_start, s) : s;
      obj.last_end = obj.last_end ? Math.max(obj.last_end, e) : e;

      // เก็บไว้ทำ net union (no-break)
      obj.ranges.push({ startMs: s, endMs: e });
    }

    const byUser = Array.from(byUserMap.values())
      .map((o) => {
        const merged = mergeIntervals(o.ranges);
        const net = sumMergedMinutes(merged);
        return {
          username: o.username,
          todos_count: o.todos_count,
          total_minutes: o.total_minutes,
          net_minutes: net,
          first_start: o.first_start ? new Date(o.first_start).toISOString() : null,
          last_end: o.last_end ? new Date(o.last_end).toISOString() : null,
          desc_preview: o.desc_preview.slice(0, 5), // ✅ limit แค่ 5 รายการ
        };
      })
      .sort((a, b) => b.total_minutes - a.total_minutes);

    const overall = {
      active_users: byUser.filter((x) => x.total_minutes > 0).length,
      total_minutes_sum: byUser.reduce((s, x) => s + x.total_minutes, 0),
      todos_sum: byUser.reduce((s, x) => s + x.todos_count, 0),
    };

    res.json({ date, overall, byUser });
  } catch (err) {
    console.error('GET /admin/summary/day error:', err);
    res.status(500).json({ error: 'Failed to get summary/day' });
  }
});


// ====== 2) รายการของผู้ใช้ในวันนั้น ======
router.get('/entries', authenticateToken, requireManager, async (req, res) => {
  const username = String(req.query.username || '').trim();
  const date = pickDate(req.query.date) || new Date().toISOString().slice(0, 10);
  if (!username) return res.status(400).json({ error: 'username is required' });
  try {
    const [day] = await db
      .promise()
      .query('SELECT id FROM ts_days WHERE work_date=? AND username=?', [
        date,
        username,
      ]);
    if (!day[0]) return res.json([]);
    const [rows] = await db
      .promise()
      .query(
        `SELECT e.*, ac.code AS activity_code
         FROM ts_entries e LEFT JOIN activity_codes ac ON ac.id=e.activity_code_id
         WHERE e.day_id=? ORDER BY e.start_time ASC`,
        [day[0].id]
      );
    res.json(rows);
  } catch (err) {
    console.error('GET /admin/entries error:', err);
    res.status(500).json({ error: 'Failed to list entries' });
  }
});

// ====== helper: daily buckets (Total no-break, Net = union no-break) ======
async function fetchDailyBuckets(df, dt, username) {
  const [rows] = await db
    .promise()
    .query(
      `
  SELECT DATE_FORMAT(d.work_date, '%Y-%m-%d') AS work_date,
         e.username, e.start_time, e.end_time
  FROM ts_entries e
  JOIN ts_days d ON d.id = e.day_id
  WHERE d.work_date BETWEEN ? AND ?
  ${username ? ' AND e.username = ?' : ''}
  ORDER BY d.work_date, e.username, e.start_time
  `,
      username ? [df, dt, username] : [df, dt]
    );

  const dayMap = new Map(); // key = username|date -> ranges[], total_minutes
  const nowMs = Date.now();
  for (const r of rows) {
    const date = r.work_date;
    const s0 = toDate(r.start_time).getTime();
    const e0 = r.end_time ? toDate(r.end_time).getTime() : nowMs;
    const s = clampToDay(date, s0);
    const e = clampToDay(date, e0);
    if (e <= s) continue;

    const key = `${r.username}__${date}`;
    if (!dayMap.has(key))
      dayMap.set(key, { username: r.username, date, ranges: [], total: 0 });
    const obj = dayMap.get(key);
    obj.ranges.push({ startMs: s, endMs: e });
    obj.total += ms2min(e - s); // no-break
  }
  return Array.from(dayMap.values()).map((o) => {
    const merged = mergeIntervals(o.ranges);
    return {
      username: o.username,
      work_date: o.date,
      total_minutes: o.total,
      net_minutes: sumMergedMinutes(merged),
    };
  });
}

// ====== 3) weekly ======
router.get('/summary/weekly', authenticateToken, requireManager, async (req, res) => {
  const df = pickDate(req.query.date_from);
  const dt = pickDate(req.query.date_to);
  const username = req.query.username ? String(req.query.username).trim() : null;
  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });

  try {
    const { perDayTotal, perDayNet } = await buildTrend(df, dt, username);
    const rows = bucketize(perDayTotal, perDayNet, 'week');
    res.json({ date_from: df, date_to: dt, rows });
  } catch (err) {
    console.error('GET /admin/summary/weekly error:', err);
    res.status(500).json({ error: 'Failed to get weekly summary' });
  }
});

// ====== 4) monthly ======
router.get('/summary/monthly', authenticateToken, requireManager, async (req, res) => {
  const df = pickDate(req.query.date_from);
  const dt = pickDate(req.query.date_to);
  const username = req.query.username ? String(req.query.username).trim() : null;
  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });

  try {
    const { perDayTotal, perDayNet } = await buildTrend(df, dt, username);
    const rows = bucketize(perDayTotal, perDayNet, 'month');
    res.json({ date_from: df, date_to: dt, rows });
  } catch (err) {
    console.error('GET /admin/summary/monthly error:', err);
    res.status(500).json({ error: 'Failed to get monthly summary' });
  }
});

// ====== 5) range (user|day|user_day) ======
router.get('/summary/range', authenticateToken, requireManager, async (req, res) => {
  const df = pickDate(req.query.date_from);
  const dt = pickDate(req.query.date_to);
  const group = (req.query.group || 'user').toString();
  const wantNet = String(req.query.net || '0').toLowerCase() === '1';
  const username = req.query.username ? String(req.query.username).trim() : null;
  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });
  if (!['user', 'day', 'user_day'].includes(group))
    return res.status(400).json({ error: 'invalid group' });

  try {
    const daily = await fetchDailyBuckets(df, dt, username);
    let rows = [];
    if (group === 'user') {
      const map = new Map(); // user -> {tot,net}
      for (const r of daily) {
        if (!map.has(r.username)) map.set(r.username, { tot: 0, net: 0 });
        map.get(r.username).tot += r.total_minutes;
        map.get(r.username).net += r.net_minutes;
      }
      rows = Array.from(map.entries()).map(([u, v]) => ({
        username: u,
        total_minutes: v.tot,
        ...(wantNet ? { net_minutes: v.net } : {}),
      }));
    } else if (group === 'day') {
      const map = new Map(); // date -> {tot,net}
      for (const r of daily) {
        if (!map.has(r.work_date)) map.set(r.work_date, { tot: 0, net: 0 });
        map.get(r.work_date).tot += r.total_minutes;
        map.get(r.work_date).net += r.net_minutes;
      }
      rows = Array.from(map.entries()).map(([d, v]) => ({
        work_date: d,
        total_minutes: v.tot,
        ...(wantNet ? { net_minutes: v.net } : {}),
      }));
    } else {
      rows = daily.map((r) => ({
        username: r.username,
        work_date: r.work_date,
        total_minutes: r.total_minutes,
        ...(wantNet ? { net_minutes: r.net_minutes } : {}),
      }));
    }
    res.json({ date_from: df, date_to: dt, group, rows });
  } catch (err) {
    console.error('GET /admin/summary/range error:', err);
    res.status(500).json({ error: 'Failed to summarize range' });
  }
});

// ============================ Users (admin UI) ============================
router.get('/users', authenticateToken, requireManager, async (req, res) => {
  const q = String(req.query.q || '').trim();
  const role = String(req.query.role || '').trim();

  try {
    let sql = `
      SELECT
        username,
        email,
        role,
        team_id,
        COALESCE(email_verified, 0) AS email_verified
      FROM users
    `;
    const where = [];
    const params = [];

    if (q) {
      where.push(`(username LIKE ? OR email LIKE ?)`);
      params.push(`%${q}%`, `%${q}%`);
    }
    if (role) {
      where.push(`role = ?`);
      params.push(role);
    }

    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY username ASC';

    const [rows] = await db.promise().query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('GET /admin/users error:', err);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// ============================ Export Excel ============================
router.get('/export/excel', authenticateToken, requireManager, async (req, res) => {
  const df = pickDate(req.query.date_from);
  const dt = pickDate(req.query.date_to);
  const username = req.query.username ? String(req.query.username).trim() : null;
  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });

  try {
    const [rows] = await db
      .promise()
      .query(
        `
  SELECT DATE_FORMAT(d.work_date, '%Y-%m-%d') AS work_date,
         e.username, e.start_time, e.end_time, e.break_minutes, e.description,
         ac.code AS activity_code
  FROM ts_entries e
  JOIN ts_days d ON d.id = e.day_id
  LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
  WHERE d.work_date BETWEEN ? AND ?
  ${username ? ' AND e.username = ?' : ''}
  ORDER BY d.work_date, e.username, e.start_time
  `,
        username ? [df, dt, username] : [df, dt]
      );

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Timesheet';
    const sh1 = wb.addWorksheet('Entries');

    sh1.columns = [
      { header: 'Date', key: 'work_date', width: 12 },
      { header: 'Username', key: 'username', width: 18 },
      { header: 'Start', key: 'start_time', width: 20 },
      { header: 'End', key: 'end_time', width: 20 },
      { header: 'Minutes(no-break)', key: 'minutes', width: 18 },
      { header: 'Break(min)', key: 'break_minutes', width: 12 },
      { header: 'Activity', key: 'activity_code', width: 12 },
      { header: 'Description', key: 'description', width: 50 },
    ];

    const nowMs = Date.now();
    for (const r of rows) {
      const s0 = toDate(r.start_time).getTime();
      const e0 = r.end_time ? toDate(r.end_time).getTime() : nowMs;
      const s = clampToDay(r.work_date, s0);
      const e = clampToDay(r.work_date, e0);
      const mins = ms2min(e - s); // no-break
      sh1.addRow({
        work_date: r.work_date,
        username: r.username,
        start_time: r.start_time,
        end_time: r.end_time,
        minutes: mins,
        break_minutes: r.break_minutes || 0,
        activity_code: r.activity_code || '',
        description: r.description || '',
      });
    }

    // summary sheet (รายวันรวม)
    const daily = await fetchDailyBuckets(df, dt, username);
    const sh2 = wb.addWorksheet('Daily Summary');
    sh2.columns = [
      { header: 'Date', key: 'work_date', width: 12 },
      { header: 'Username', key: 'username', width: 18 },
      { header: 'Total(no-break)', key: 'total_minutes', width: 18 },
      { header: 'Net(no-break)', key: 'net_minutes', width: 16 },
    ];
    daily.forEach((r) => sh2.addRow(r));

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="timesheet_${df}_${dt}${username ? `_${username}` : ''
      }.xlsx"`
    );
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('GET /admin/export/excel error:', err);
    res.status(500).json({ error: 'Failed to export excel' });
  }
});

// ===================== Reminders =====================
router.get('/reminders/subscribers', authenticateToken, requireManager, async (_req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query(
        `SELECT username, email_override, active FROM ts_reminder_subscribers ORDER BY username`
      );
    res.json(rows);
  } catch (err) {
    console.error('GET /reminders/subscribers error:', err);
    res.status(500).json({ error: 'Failed to list subscribers' });
  }
});

router.post('/reminders/subscribers', authenticateToken, requireManager, async (req, res) => {
  const { username, emailOverride = null, active = true } = req.body || {};
  if (!username) return res.status(400).json({ error: 'username is required' });
  try {
    await db
      .promise()
      .query(
        `INSERT INTO ts_reminder_subscribers (username, email_override, active)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE email_override=VALUES(email_override), active=VALUES(active)`,
        [username, emailOverride, active ? 1 : 0]
      );
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /reminders/subscribers error:', err);
    res.status(500).json({ error: 'Failed to upsert subscriber' });
  }
});

router.delete('/reminders/subscribers/:username', authenticateToken, requireManager, async (req, res) => {
  const username = String(req.params.username || '').trim();
  if (!username) return res.status(400).json({ error: 'username required' });
  try {
    await db
      .promise()
      .query(`DELETE FROM ts_reminder_subscribers WHERE username=?`, [username]);
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /reminders/subscribers error:', err);
    res.status(500).json({ error: 'Failed to delete subscriber' });
  }
});

// ส่งทดสอบทันทีให้ user เดียว
router.post('/reminders/test-send', authenticateToken, requireManager, async (req, res) => {
  const { username } = req.body || {};
  if (!username) return res.status(400).json({ error: 'username is required' });
  try {
    const { sendReminderEmail } = require('./reminderScheduler');
    await sendReminderEmail(username);
    res.json({ ok: true });
  } catch (err) {
    console.error('POST /reminders/test-send error:', err);
    res.status(500).json({ error: 'Failed to send test email' });
  }
});

// ===================== COMPLIANCE =====================
router.get('/compliance/missing', authenticateToken, requireManager, async (req, res) => {
  const df = (req.query.date_from || '').slice(0, 10);
  const dt = (req.query.date_to || '').slice(0, 10);
  const threshold = Math.max(0, parseInt(req.query.threshold || '360', 10));
  const username = req.query.username ? String(req.query.username).trim() : null;
  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });

  try {
    const daily = await fetchDailyBuckets(df, dt, username);
    const rows = daily
      .filter((d) => Number(d.total_minutes || 0) < threshold)
      .map((d) => ({
        username: d.username,
        work_date: d.work_date,
        total_minutes: d.total_minutes,
        net_minutes: d.net_minutes,
      }))
      .sort(
        (a, b) =>
          a.username.localeCompare(b.username) ||
          a.work_date.localeCompare(b.work_date)
      );
    res.json({ date_from: df, date_to: dt, threshold, rows });
  } catch (e) {
    console.error('GET /admin/compliance/missing', e);
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/compliance/offhours', authenticateToken, requireManager, async (req, res) => {
  const df = (req.query.date_from || '').slice(0, 10);
  const dt = (req.query.date_to || '').slice(0, 10);
  const startHour = parseInt(req.query.start || '8', 10);
  const endHour = parseInt(req.query.end || '18', 10);
  const username = req.query.username ? String(req.query.username).trim() : null;
  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });

  try {
    const [rows] = await db
      .promise()
      .query(
        `
      SELECT d.work_date, e.username, e.start_time, e.end_time
      FROM ts_entries e
      JOIN ts_days d ON d.id=e.day_id
      WHERE d.work_date BETWEEN ? AND ?
      ${username ? 'AND e.username=?' : ''}
      ORDER BY d.work_date, e.username, e.start_time
    `,
        username ? [df, dt, username] : [df, dt]
      );

    const WEEKEND = new Set([0, 6]); // Sun=0, Sat=6
    const out = [];
    for (const r of rows) {
      // clamp ให้เป็นนาทีในวันนั้น
      const sMs = clampToDay(r.work_date, toDate(r.start_time).getTime());
      const eMs = clampToDay(
        r.work_date,
        r.end_time ? toDate(r.end_time).getTime() : Date.now()
      );
      const s = new Date(sMs);
      const e = new Date(eMs);

      const dow = s.getDay();
      const isWeekend = WEEKEND.has(dow);

      const shMin = s.getHours() * 60 + s.getMinutes();
      const ehMin = e.getHours() * 60 + e.getMinutes();
      const startMin = startHour * 60;
      const endMin = endHour * 60;

      // ถือว่า off-hours ถ้าเริ่มก่อนเวลาทำการ หรือเลิกหลังเวลาทำการ หรือเป็นวันหยุด
      const isOffHour = isWeekend || shMin < startMin || ehMin > endMin;

      if (isOffHour) {
        out.push({
          work_date: r.work_date,
          username: r.username,
          start_time: r.start_time,
          end_time: r.end_time,
        });
      }
    }
    res.json({ date_from: df, date_to: dt, startHour, endHour, rows: out });
  } catch (e) {
    console.error('GET /admin/compliance/offhours', e);
    res.status(500).json({ error: 'Failed' });
  }
});

router.get('/compliance/anomalies', authenticateToken, requireManager, async (req, res) => {
  const df = (req.query.date_from || '').slice(0, 10);
  const dt = (req.query.date_to || '').slice(0, 10);
  const maxSessionMin = parseInt(req.query.max_session_min || '360', 10);
  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });

  try {
    const [rows] = await db
      .promise()
      .query(
        `
      SELECT d.work_date, e.username, e.id, e.start_time, e.end_time
      FROM ts_entries e
      JOIN ts_days d ON d.id=e.day_id
      WHERE d.work_date BETWEEN ? AND ?
      ORDER BY e.username, d.work_date, e.start_time
    `,
        [df, dt]
      );

    const anomalies = { overlaps: [], longSessions: [] };
    let lastKey = null,
      lastEnd = null,
      lastId = null;

    for (const r of rows) {
      const key = `${r.username}__${r.work_date}`;
      const s = toDate(r.start_time).getTime();
      const e = (r.end_time ? toDate(r.end_time) : new Date()).getTime();

      // Long session
      const mins = Math.floor(Math.max(0, e - s) / 60000);
      if (mins > maxSessionMin) {
        anomalies.longSessions.push({
          username: r.username,
          work_date: r.work_date,
          entry_id: r.id,
          minutes: mins,
        });
      }

      // Overlap detection (ภายใน user/day)
      if (key === lastKey && lastEnd !== null && s < lastEnd) {
        anomalies.overlaps.push({
          username: r.username,
          work_date: r.work_date,
          prev_entry_id: lastId,
          entry_id: r.id,
        });
      }
      lastKey = key;
      lastEnd = e;
      lastId = r.id;
    }

    res.json({
      date_from: df,
      date_to: dt,
      max_session_min: maxSessionMin,
      ...anomalies,
    });
  } catch (e) {
    console.error('GET /admin/compliance/anomalies', e);
    res.status(500).json({ error: 'Failed' });
  }
});

// ===================== SUMMARIES: Category / Company =====================
/*
  /api/ts/admin/summary/by-category
  รวมเวลาจาก ts_entries ↔ ts_days ↔ ts_assignments ↔ ts_work_categories
  - Total = no-break, sum ตาม company/category
*/
router.get('/summary/by-category', authenticateToken, requireManager, async (req, res) => {
  const df = String(req.query.date_from || '').slice(0, 10);
  const dt = String(req.query.date_to || '').slice(0, 10);
  const username = req.query.username ? String(req.query.username).trim() : null;

  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });

  try {
    const [rows] = await db
      .promise()
      .query(
        `
      SELECT
        d.work_date,
        e.username,
        e.start_time,
        e.end_time,
        a.category_id,
        wc.name_th AS category_name
      FROM ts_entries e
      JOIN ts_days             d  ON d.id = e.day_id
      LEFT JOIN ts_assignments a  ON a.id = e.assignment_id
      LEFT JOIN ts_work_categories wc ON wc.id = a.category_id
      WHERE d.work_date BETWEEN ? AND ?
      ${username ? 'AND e.username = ?' : ''}
      ORDER BY d.work_date, e.username, e.start_time
    `,
        username ? [df, dt, username] : [df, dt]
      );

    const now = Date.now();
    const sums = new Map(); // key: category_id (string or "0")

    for (const r of rows) {
      const startMs = clampToDay(r.work_date, toDate(r.start_time).getTime());
      const endMs = clampToDay(
        r.work_date,
        r.end_time ? toDate(r.end_time).getTime() : now
      );
      const mins = ms2min(endMs - startMs);

      const key = String(r.category_id ?? '0');
      if (!sums.has(key)) {
        sums.set(key, {
          category_id: r.category_id ?? null,
          category_name:
            r.category_id == null
              ? '(Uncategorized)'
              : r.category_name || `Category #${r.category_id}`,
          total_minutes: 0,
        });
      }
      sums.get(key).total_minutes += mins;
    }

    const out = Array.from(sums.values()).sort(
      (a, b) => b.total_minutes - a.total_minutes
    );
    res.json({ date_from: df, date_to: dt, rows: out });
  } catch (e) {
    console.error('GET /admin/summary/by-category', e);
    res.status(500).json({ error: 'Failed' });
  }
});

/*
  /api/ts/admin/summary/by-company
  รวมเวลาจาก ts_entries ↔ ts_days ↔ ts_assignments ↔ v_companies
  - ใช้ v_companies (company_id, company_name) เพื่อสอดคล้อง frontend
*/
router.get('/summary/by-company', authenticateToken, requireManager, async (req, res) => {
  const df = String(req.query.date_from || '').slice(0, 10);
  const dt = String(req.query.date_to || '').slice(0, 10);
  const username = req.query.username ? String(req.query.username).trim() : null;

  if (!df || !dt)
    return res
      .status(400)
      .json({ error: 'date_from and date_to are required' });

  try {
    const [rows] = await db
      .promise()
      .query(
        `
      SELECT
        d.work_date,
        e.username,
        e.start_time,
        e.end_time,
        a.company_id,
        co.company_name
      FROM ts_entries e
      JOIN ts_days           d  ON d.id = e.day_id
      LEFT JOIN ts_assignments a  ON a.id = e.assignment_id
      LEFT JOIN v_companies   co ON co.company_id = a.company_id
      WHERE d.work_date BETWEEN ? AND ?
      ${username ? 'AND e.username = ?' : ''}
      ORDER BY d.work_date, e.username, e.start_time
    `,
        username ? [df, dt, username] : [df, dt]
      );

    const now = Date.now();
    const sums = new Map(); // key: company_id (string or "0")

    for (const r of rows) {
      const startMs = clampToDay(r.work_date, toDate(r.start_time).getTime());
      const endMs = clampToDay(
        r.work_date,
        r.end_time ? toDate(r.end_time).getTime() : now
      );
      const mins = ms2min(endMs - startMs);

      const key = String(r.company_id ?? '0');
      if (!sums.has(key)) {
        sums.set(key, {
          company_id: r.company_id ?? null,
          company_name: r.company_name || '(ไม่ระบุบริษัท)',
          total_minutes: 0,
        });
      }
      sums.get(key).total_minutes += mins;
    }

    const out = Array.from(sums.values()).sort(
      (a, b) => b.total_minutes - a.total_minutes
    );
    res.json({ date_from: df, date_to: dt, rows: out });
  } catch (e) {
    console.error('GET /admin/summary/by-company', e);
    res.status(500).json({ error: 'Failed' });
  }
});

// routes/timesheet_admin.js (ต่อท้ายโค้ดเดิม)
router.get('/export/monthly-excel', authenticateToken, requireManager, async (req, res) => {
  const df = String(req.query.date_from || '').slice(0, 10);
  const dt = String(req.query.date_to || '').slice(0, 10);
  const username = req.query.username ? String(req.query.username).trim() : null;
  if (!df || !dt) return res.status(400).json({ error: 'date_from and date_to are required' });

  try {
    // 1) ดึง entries ครบทุกคอลัมน์ที่ต้องใช้ (มี description/กิจกรรมด้วย)
    const [rows] = await db.promise().query(`
      SELECT 
        DATE_FORMAT(d.work_date, '%Y-%m-%d') AS work_date,
        e.username, e.start_time, e.end_time, e.break_minutes, e.description,
        ac.code AS activity_code
      FROM ts_entries e
      JOIN ts_days d ON d.id = e.day_id
      LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
      WHERE d.work_date BETWEEN ? AND ?
      ${username ? ' AND e.username = ?' : ''}
      ORDER BY d.work_date, e.username, e.start_time
    `, username ? [df, dt, username] : [df, dt]);

    // 2) สร้างชุดข้อมูลรายวัน → รายเดือน/ผู้ใช้ (ใช้ helper แบบเดียวกับสรุป)
    const nowMs = Date.now();
    const ms2min = (ms) => Math.max(0, Math.floor(Number(ms) / 60000));
    const toDate = (s) => {
      if (!s) return new Date(NaN);
      if (s instanceof Date && !isNaN(s)) return s;
      const d1 = new Date(s);
      if (!isNaN(d1)) return d1;
      return new Date(String(s).replace(' ', 'T'));
    };
    const clampToDay = (dateStr, t) => {
      const start = new Date(`${dateStr}T00:00:00`).getTime();
      const end = new Date(`${dateStr}T23:59:59.999`).getTime();
      const x = Number(t);
      if (!Number.isFinite(x)) return start;
      return Math.max(start, Math.min(end, x));
    };

    // daily buckets per user (total/no-break + net via merge)
    const dayMap = new Map(); // key=u|YYYY-MM-DD -> { total, ranges[] }
    for (const r of rows) {
      const s = clampToDay(r.work_date, toDate(r.start_time).getTime());
      const e = clampToDay(r.work_date, r.end_time ? toDate(r.end_time).getTime() : nowMs);
      if (e <= s) continue;
      const key = `${r.username}__${r.work_date}`;
      if (!dayMap.has(key)) dayMap.set(key, { username: r.username, date: r.work_date, total: 0, ranges: [] });
      const o = dayMap.get(key);
      o.total += ms2min(e - s);
      o.ranges.push({ startMs: s, endMs: e });
    }
    const mergeIntervals = (ranges) => {
      if (!ranges || ranges.length === 0) return [];
      ranges.sort((a, b) => a.startMs - b.startMs);
      const out = [];
      let cur = { ...ranges[0] };
      for (let i = 1; i < ranges.length; i++) {
        const r = ranges[i];
        if (r.startMs <= cur.endMs) cur.endMs = Math.max(cur.endMs, r.endMs);
        else { out.push(cur); cur = { ...r }; }
      }
      out.push(cur);
      return out;
    };
    const daily = Array.from(dayMap.values()).map(o => {
      const merged = mergeIntervals(o.ranges);
      const net = merged.reduce((s, r) => s + ms2min(r.endMs - r.startMs), 0);
      return { username: o.username, work_date: o.date, total_minutes: o.total, net_minutes: net };
    });

    // 3) รวมเป็น Monthly per user
    const monthlyMap = new Map(); // key=username|YYYY-MM -> { total, net }
    const ymOf = (d) => d.slice(0, 7);
    for (const d of daily) {
      const ym = ymOf(d.work_date);
      const key = `${d.username}__${ym}`;
      if (!monthlyMap.has(key)) monthlyMap.set(key, { username: d.username, ym, total: 0, net: 0 });
      const o = monthlyMap.get(key);
      o.total += d.total_minutes;
      o.net += d.net_minutes;
    }
    const monthlyRows = Array.from(monthlyMap.values())
      .map(o => ({
        username: o.username,
        ym: o.ym,
        total_minutes: o.total,
        net_minutes: o.net,
        total_hours: o.total / 60,
        net_hours: o.net / 60,
        pct_net: o.total > 0 ? o.net / o.total : 0
      }))
      .sort((a, b) => b.net_hours - a.net_hours || a.username.localeCompare(b.username));

    // 4) เตรียม Matrix (ผู้ใช้ × เดือน)
    const months = Array.from(new Set(monthlyRows.map(r => r.ym))).sort();
    const users = Array.from(new Set(monthlyRows.map(r => r.username))).sort();
    const cell = (u, m) => (monthlyRows.find(x => x.username === u && x.ym === m)?.net_hours || 0);

    // 5) Excel workbook
    const ExcelJS = require('exceljs');
    const wb = new ExcelJS.Workbook();
    wb.creator = 'Timesheet';

    // Overview
    const sh1 = wb.addWorksheet('Overview');
    sh1.columns = [
      { header: 'Rank', key: 'rank', width: 6 },
      { header: 'User', key: 'username', width: 18 },
      { header: 'Month', key: 'ym', width: 10 },
      { header: 'Net (hrs)', key: 'net_hours', width: 12, style: { numFmt: '#,##0.00' } },
      { header: 'Total (hrs)', key: 'total_hours', width: 12, style: { numFmt: '#,##0.00' } },
      { header: '% Net/Total', key: 'pct_net', width: 12, style: { numFmt: '0.0%' } },
      { header: 'Net (min)', key: 'net_minutes', width: 12 },
      { header: 'Total (min)', key: 'total_minutes', width: 12 },
    ];
    monthlyRows.forEach((r, i) => sh1.addRow({ rank: i + 1, ...r }));
    sh1.getRow(1).font = { bold: true };
    sh1.views = [{ state: 'frozen', ySplit: 1 }];

    // Matrix (Users × Months): Net(hrs)
    const sh2 = wb.addWorksheet('Matrix');
    const header = ['User', ...months, 'Total'];
    sh2.addRow(header).font = { bold: true };
    users.forEach(u => {
      const row = [u, ...months.map(m => cell(u, m)), months.reduce((s, m) => s + cell(u, m), 0)];
      sh2.addRow(row);
    });
    // total by month at bottom
    const totalRow = ['Total by month', ...months.map((_, i) => {
      // sum down each column (row 2 .. users.length+1)
      const col = 2 + i;
      return { formula: `SUM(${sh2.getColumn(col).letter}2:${sh2.getColumn(col).letter}${users.length + 1})` };
    }), { formula: `SUM(${sh2.getColumn(months.length + 2).letter}2:${sh2.getColumn(months.length + 2).letter}${users.length + 1})` }];
    sh2.addRow(totalRow).font = { bold: true };
    sh2.columns = header.map((_, i) => ({ width: i === 0 ? 18 : 12, style: i > 0 ? { numFmt: '#,##0.00' } : {} }));
    sh2.views = [{ state: 'frozen', xSplit: 1, ySplit: 1 }];

    // ✅ Monthly Entries (ละเอียด: มี Description + เวลาแบบ HH:mm)
    const sh3 = wb.addWorksheet('Monthly Entries');
    sh3.columns = [
      { header: 'Month', key: 'ym', width: 10 },
      { header: 'User', key: 'username', width: 18 },
      { header: 'Date', key: 'work_date', width: 12 },
      // ใช้คอลัมน์เวลาเฉพาะ HH:mm (เป็นค่าเวลา Excel + numFmt)
      { header: 'Start (HH:mm)', key: 'start_hm', width: 14, style: { numFmt: 'hh:mm' } },
      { header: 'End (HH:mm)', key: 'end_hm', width: 14, style: { numFmt: 'hh:mm' } },
      { header: 'Minutes', key: 'minutes', width: 10 },
      { header: 'Activity', key: 'activity_code', width: 12 },
      { header: 'Description', key: 'description', width: 70 },
    ];

    // helper แปลง ms → ค่าเวลา Excel (ส่วนของวัน)
    const excelTimeFromMs = (ms) => {
      const d = new Date(ms);
      const minutes = d.getHours() * 60 + d.getMinutes();
      return minutes / (24 * 60); // 0..1 เท่ากับ 00:00..24:00
    };

    for (const r of rows) {
      const sMs0 = toDate(r.start_time).getTime();
      const eMs0 = r.end_time ? toDate(r.end_time).getTime() : nowMs;
      const sMs = clampToDay(r.work_date, sMs0);
      const eMs = clampToDay(r.work_date, eMs0);
      if (eMs <= sMs) continue;

      sh3.addRow({
        ym: r.work_date.slice(0, 7),
        username: r.username,
        work_date: r.work_date,
        // ใส่เฉพาะเวลาแบบ Excel time + ฟอร์แมต hh:mm
        start_hm: excelTimeFromMs(sMs),
        end_hm: excelTimeFromMs(eMs),
        minutes: ms2min(eMs - sMs),
        activity_code: r.activity_code || '',
        description: r.description || ''
      });
    }
    sh3.getRow(1).font = { bold: true };
    sh3.views = [{ state: 'frozen', ySplit: 1 }];
    sh3.autoFilter = 'A1:H1';

    // Notes
    const sh4 = wb.addWorksheet('Notes');
    sh4.addRow([`Range: ${df} → ${dt} ${username ? `(user: ${username})` : ''}`]);
    sh4.addRow(['Total = ไม่หักพัก (no-break)']);
    sh4.addRow(['Net = union ต่อผู้ใช้/ต่อวัน (no-break)']);
    sh4.addRow(['Overview/Matrix ใช้ชั่วโมงทศนิยม; Monthly Entries มี Description รายแถว']);

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="timesheet_monthly_${df}_${dt}${username ? `_${username}` : ''}.xlsx"`);
    await wb.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('GET /admin/export/monthly-excel error:', err);
    res.status(500).json({ error: 'Failed to export monthly excel' });
  }
});


module.exports = router;

/* ===== Index hints =====
 * ts_days:    INDEX(work_date, username, id)
 * ts_entries: INDEX(day_id, start_time), INDEX(username, day_id, start_time)
 * ts_reminder_subscribers: PRIMARY KEY(username), INDEX(active)
 */
