// routes/timesheet_admin.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// สำหรับ export excel
const ExcelJS = require('exceljs');

// ===== Guards & utils =====
function requireManager(req, res, next) {
    const role = req.user?.role || 'user';
    if (role === 'admin' || role === 'manager') return next();
    return res.status(403).json({ error: 'Forbidden' });
}
const pickDate = (s) => String(s || '').slice(0, 10);
const ms2min = (ms) => Math.max(0, Math.floor(ms / 60000));
const clampToDay = (dateStr, t) => Math.max(new Date(`${dateStr}T00:00:00`).getTime(), Math.min(new Date(`${dateStr}T23:59:59.999`).getTime(), t));

// merge/subtract helpers (break ไม่ถูกใช้ตัดทิ้งในสเปคใหม่นี้)
function mergeIntervals(ranges) {
    if (!ranges || ranges.length === 0) return [];
    ranges.sort((a, b) => a.startMs - b.startMs);
    const out = []; let cur = { ...ranges[0] };
    for (let i = 1; i < ranges.length; i++) {
        const r = ranges[i];
        if (r.startMs <= cur.endMs) cur.endMs = Math.max(cur.endMs, r.endMs);
        else { out.push(cur); cur = { ...r }; }
    }
    out.push(cur); return out;
}
function sumMergedMinutes(merged) {
    return merged.reduce((s, r) => s + ms2min(r.endMs - r.startMs), 0);
}
function pushRange(map, key, s, e) {
    if (e > s) { if (!map.has(key)) map.set(key, []); map.get(key).push({ startMs: s, endMs: e }); }
}

// ====== 1) สรุปรายวัน ต่อผู้ใช้ (ไม่หักพัก) ======
router.get('/summary/day', authenticateToken, requireManager, async (req, res) => {
    const date = pickDate(req.query.date) || new Date().toISOString().slice(0, 10);
    try {
        // ดึงทั้งหมดของวันนั้น (เพื่อทำ net union ในโค้ด) + สรุปนาทีต่อตัว
        const [rows] = await db.promise().query(
            `
      SELECT e.username, e.id, e.start_time, e.end_time, e.break_minutes, e.description
      FROM ts_entries e
      JOIN ts_days d ON d.id = e.day_id
      WHERE d.work_date = ?
      ORDER BY e.username, e.start_time
      `,
            [date]
        );

        // รวมเป็น per-user
        const byUserMap = new Map();  // username -> {todos_count,total_minutes, first_start,last_end, ranges:[]}
        const nowMs = Date.now();
        for (const r of rows) {
            const u = r.username;
            const s0 = new Date(r.start_time).getTime();
            const e0 = r.end_time ? new Date(r.end_time).getTime() : nowMs;
            const s = clampToDay(date, s0);
            const e = clampToDay(date, e0);
            if (e <= s) continue;

            if (!byUserMap.has(u)) byUserMap.set(u, {
                username: u, todos_count: 0, total_minutes: 0, first_start: null, last_end: null, ranges: []
            });
            const obj = byUserMap.get(u);
            obj.todos_count += 1;

            // total_minutes (ไม่หักพัก) นับตรง ๆ ตาม entry
            obj.total_minutes += ms2min(e - s);

            // first/last
            obj.first_start = obj.first_start ? Math.min(obj.first_start, s) : s;
            obj.last_end = obj.last_end ? Math.max(obj.last_end, e) : e;

            // เก็บไว้ทำ net union (ไม่หักพัก)
            obj.ranges.push({ startMs: s, endMs: e });
        }

        const byUser = Array.from(byUserMap.values()).map(o => {
            const merged = mergeIntervals(o.ranges);
            const net = sumMergedMinutes(merged);
            return {
                username: o.username,
                todos_count: o.todos_count,
                total_minutes: o.total_minutes,
                net_minutes: net,
                first_start: o.first_start ? new Date(o.first_start).toISOString() : null,
                last_end: o.last_end ? new Date(o.last_end).toISOString() : null,
            };
        }).sort((a, b) => b.total_minutes - a.total_minutes);

        const overall = {
            active_users: byUser.filter(x => x.total_minutes > 0).length,
            total_minutes_sum: byUser.reduce((s, x) => s + x.total_minutes, 0),
            todos_sum: byUser.reduce((s, x) => s + x.todos_count, 0),
        };

        res.json({ date, overall, byUser });
    } catch (err) {
        console.error('GET /admin/summary/day error:', err);
        res.status(500).json({ error: 'Failed to get summary/day' });
    }
});

// ====== 2) รายการของผู้ใช้ในวันนั้น (เหมือนเดิม) ======
router.get('/entries', authenticateToken, requireManager, async (req, res) => {
    const username = String(req.query.username || '').trim();
    const date = pickDate(req.query.date) || new Date().toISOString().slice(0, 10);
    if (!username) return res.status(400).json({ error: 'username is required' });
    try {
        const [day] = await db.promise().query('SELECT id FROM ts_days WHERE work_date=? AND username=?', [date, username]);
        if (!day[0]) return res.json([]);
        const [rows] = await db.promise().query(
            `SELECT e.*, ac.code AS activity_code
       FROM ts_entries e LEFT JOIN activity_codes ac ON ac.id=e.activity_code_id
       WHERE e.day_id=? ORDER BY e.start_time ASC`, [day[0].id]
        );
        res.json(rows);
    } catch (err) {
        console.error('GET /admin/entries error:', err);
        res.status(500).json({ error: 'Failed to list entries' });
    }
});

// ====== helper: สร้าง daily bucket (ไม่หักพัก) ใช้ซ้ำสำหรับ week/month ======
async function fetchDailyBuckets(df, dt, username) {
    const [rows] = await db.promise().query(
        `
    SELECT d.work_date, e.username, e.start_time, e.end_time
    FROM ts_entries e
    JOIN ts_days d ON d.id = e.day_id
    WHERE d.work_date BETWEEN ? AND ?
    ${username ? ' AND e.username = ?' : ''}
    ORDER BY d.work_date, e.username, e.start_time
    `,
        username ? [df, dt, username] : [df, dt]
    );
    // ต่อวัน/ต่อผู้ใช้
    const dayMap = new Map(); // key = username|date -> ranges[], total_minutes
    const nowMs = Date.now();
    for (const r of rows) {
        const date = r.work_date;
        const s0 = new Date(r.start_time).getTime();
        const e0 = r.end_time ? new Date(r.end_time).getTime() : nowMs;
        const s = clampToDay(date, s0);
        const e = clampToDay(date, e0);
        if (e <= s) continue;

        const key = `${r.username}__${date}`;
        if (!dayMap.has(key)) dayMap.set(key, { username: r.username, date, ranges: [], total: 0 });
        const obj = dayMap.get(key);
        obj.ranges.push({ startMs: s, endMs: e });
        obj.total += ms2min(e - s); // ไม่หักพัก
    }
    // สรุปเป็น { username,date,total,net }
    return Array.from(dayMap.values()).map(o => {
        const merged = mergeIntervals(o.ranges);
        return {
            username: o.username,
            work_date: o.date,
            total_minutes: o.total,
            net_minutes: sumMergedMinutes(merged),
        };
    });
}

// ====== 3) สรุปรายสัปดาห์ (ไม่หักพัก) ======
router.get('/summary/weekly', authenticateToken, requireManager, async (req, res) => {
    const df = pickDate(req.query.date_from);
    const dt = pickDate(req.query.date_to);
    const username = req.query.username ? String(req.query.username).trim() : null;
    if (!df || !dt) return res.status(400).json({ error: 'date_from and date_to are required' });

    try {
        const daily = await fetchDailyBuckets(df, dt, username);
        // week key (จันทร์เป็นวันแรก)
        const mondayOf = (ds) => {
            const d = new Date(`${ds}T00:00:00`);
            const dow = (d.getDay() + 6) % 7; // 0=Mon
            d.setDate(d.getDate() - dow);
            const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${dd}`;
        };
        const wkMap = new Map(); // key -> {total,net}
        for (const r of daily) {
            const key = mondayOf(r.work_date);
            if (!wkMap.has(key)) wkMap.set(key, { total: 0, net: 0 });
            wkMap.get(key).total += r.total_minutes;
            wkMap.get(key).net += r.net_minutes;
        }
        const rows = Array.from(wkMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([key, v]) => ({ week_key: key, label: `Week of ${key}`, total_minutes: v.total, net_minutes: v.net }));
        res.json({ date_from: df, date_to: dt, username: username || null, rows });
    } catch (err) {
        console.error('GET /admin/summary/weekly error:', err);
        res.status(500).json({ error: 'Failed to get weekly summary' });
    }
});

// ====== 4) สรุปรายเดือน (ไม่หักพัก) ======
router.get('/summary/monthly', authenticateToken, requireManager, async (req, res) => {
    const df = pickDate(req.query.date_from);
    const dt = pickDate(req.query.date_to);
    const username = req.query.username ? String(req.query.username).trim() : null;
    if (!df || !dt) return res.status(400).json({ error: 'date_from and date_to are required' });

    try {
        const daily = await fetchDailyBuckets(df, dt, username);
        const moMap = new Map(); // 'YYYY-MM' -> {total,net}
        for (const r of daily) {
            const key = String(r.work_date).slice(0, 7);
            if (!moMap.has(key)) moMap.set(key, { total: 0, net: 0 });
            moMap.get(key).total += r.total_minutes;
            moMap.get(key).net += r.net_minutes;
        }
        const rows = Array.from(moMap.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([key, v]) => ({ month_key: key, label: key, total_minutes: v.total, net_minutes: v.net }));
        res.json({ date_from: df, date_to: dt, username: username || null, rows });
    } catch (err) {
        console.error('GET /admin/summary/monthly error:', err);
        res.status(500).json({ error: 'Failed to get monthly summary' });
    }
});

// ====== 5) สรุปช่วง (ยืดหยุ่น) – คงไว้ให้ใช้ในหน้า report ======
router.get('/summary/range', authenticateToken, requireManager, async (req, res) => {
    const df = pickDate(req.query.date_from);
    const dt = pickDate(req.query.date_to);
    const group = (req.query.group || 'user').toString();
    const wantNet = String(req.query.net || '0').toLowerCase() === '1';
    const username = req.query.username ? String(req.query.username).trim() : null;
    if (!df || !dt) return res.status(400).json({ error: 'date_from and date_to are required' });
    if (!['user', 'day', 'user_day'].includes(group)) return res.status(400).json({ error: 'invalid group' });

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
                username: u, total_minutes: v.tot, ...(wantNet ? { net_minutes: v.net } : {})
            }));
        } else if (group === 'day') {
            const map = new Map(); // date -> {tot,net}
            for (const r of daily) {
                if (!map.has(r.work_date)) map.set(r.work_date, { tot: 0, net: 0 });
                map.get(r.work_date).tot += r.total_minutes;
                map.get(r.work_date).net += r.net_minutes;
            }
            rows = Array.from(map.entries()).map(([d, v]) => ({
                work_date: d, total_minutes: v.tot, ...(wantNet ? { net_minutes: v.net } : {})
            }));
        } else {
            rows = daily.map(r => ({
                username: r.username, work_date: r.work_date, total_minutes: r.total_minutes, ...(wantNet ? { net_minutes: r.net_minutes } : {})
            }));
        }
        res.json({ date_from: df, date_to: dt, group, rows });
    } catch (err) {
        console.error('GET /admin/summary/range error:', err);
        res.status(500).json({ error: 'Failed to summarize range' });
    }
});
// ============================
// Users list (for reminders, etc.)
// GET /api/ts/admin/users?q=&role=admin|head|member|employee
// ============================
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

// ====== 6) Export Excel (ละเอียด) ======
router.get('/export/excel', authenticateToken, requireManager, async (req, res) => {
    const df = pickDate(req.query.date_from);
    const dt = pickDate(req.query.date_to);
    const username = req.query.username ? String(req.query.username).trim() : null;
    if (!df || !dt) return res.status(400).json({ error: 'date_from and date_to are required' });

    try {
        const [rows] = await db.promise().query(
            `
      SELECT d.work_date, e.username, e.start_time, e.end_time, e.break_minutes, e.description, ac.code AS activity_code
      FROM ts_entries e
      JOIN ts_days d ON d.id = e.day_id
      LEFT JOIN activity_codes ac ON ac.id = e.activity_code_id
      WHERE d.work_date BETWEEN ? AND ?
      ${username ? ' AND e.username = ?' : ''}
      ORDER BY d.work_date, e.username, e.start_time
      `, username ? [df, dt, username] : [df, dt]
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
            const s0 = new Date(r.start_time).getTime();
            const e0 = r.end_time ? new Date(r.end_time).getTime() : nowMs;
            // clamp ต่อวัน
            const s = clampToDay(r.work_date, s0);
            const e = clampToDay(r.work_date, e0);
            const mins = ms2min(e - s); // ไม่หักพัก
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
        daily.forEach(r => sh2.addRow(r));

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="timesheet_${df}_${dt}${username ? `_${username}` : ''}.xlsx"`);
        await wb.xlsx.write(res);
        res.end();
    } catch (err) {
        console.error('GET /admin/export/excel error:', err);
        res.status(500).json({ error: 'Failed to export excel' });
    }
});

// ====== 7) Reminder subscribers (เลือก user ที่จะส่ง 17:30) ======
router.get('/reminders/subscribers', authenticateToken, requireManager, async (req, res) => {
    try {
        const [rows] = await db.promise().query(`SELECT username, email_override, active FROM ts_reminder_subscribers ORDER BY username`);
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
        await db.promise().query(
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
        await db.promise().query(`DELETE FROM ts_reminder_subscribers WHERE username=?`, [username]);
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
        const { sendReminderEmail } = require('./reminderScheduler'); // ฟังก์ชันที่ export
        await sendReminderEmail(username);
        res.json({ ok: true });
    } catch (err) {
        console.error('POST /reminders/test-send error:', err);
        res.status(500).json({ error: 'Failed to send test email' });
    }
});

module.exports = router;

/* ===== Index hints =====
 * ts_days:    INDEX(work_date, username)
 * ts_entries: INDEX(day_id, username, start_time)
 * ts_entries: INDEX(username, start_time, end_time, day_id)
 * ts_reminder_subscribers: PRIMARY KEY(username), INDEX(active)
 */
