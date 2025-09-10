'use strict';

/**
 * Scheduler: LINE Flex Daily Report
 * - Table: scheduler_lineflex_daily_report
 * - API:
 *    GET    /scheduler/lineflex-daily-report
 *    POST   /scheduler/lineflex-daily-report
 *    DELETE /scheduler/lineflex-daily-report/:id
 * - Runner: tick every 30s → run when HH:mm and BYDAY match (Asia/Bangkok)
 */

const express = require('express');
const router = express.Router();
const axios = require('axios');

const db = require('../db'); // mysql2.createPool(...)
const pool = (typeof db.promise === 'function') ? db.promise() : db;

// ---------- ENV ----------
const TZ = process.env.TZ || 'Asia/Bangkok';
const API_BASE = (process.env.API_BASE_URL || '').replace(/\/+$/, '') || `http://localhost:${process.env.PORT||3000}/api`;
const TIMESHEET_BASE = (process.env.TIMESHEET_BASE_URL || '').replace(/\/+$/, '') || API_BASE;
const CRON_BEARER = (process.env.CRON_BEARER || '').trim(); // ⬅️ เพิ่ม .trim()
function pickHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (CRON_BEARER) headers.Authorization = `Bearer ${CRON_BEARER}`;
  return headers;
}

// ---------- Helpers ----------
const DOW_KEYS = ['SU','MO','TU','WE','TH','FR','SA']; // JS 0=Sun
function nowInTZ() {
  // Create a Date object representing "now" in TZ (naive local)
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: TZ }));
  return d;
}
function fmtDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function fmtHM(d) {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function dowKeyOf(d) { // returns 'SU'..'SA'
  return DOW_KEYS[d.getDay()];
}
function isValidHM(hm) { return /^\d{2}:\d{2}$/.test(hm || ''); }
function pickHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  if (CRON_BEARER) headers.Authorization = `Bearer ${CRON_BEARER}`;
  return headers;
}
function buildAlt({ date, totalUsers, sumNet }) {
  return `สรุปรายวัน (${date}) รวม ${totalUsers} คน — net ${sumNet} นาที`;
}

// ---------- Table Ensure ----------
async function ensureTable() {
  const sql = `
    CREATE TABLE IF NOT EXISTS scheduler_lineflex_daily_report (
      id INT AUTO_INCREMENT PRIMARY KEY,
      type VARCHAR(64) NOT NULL DEFAULT 'lineflex-daily-report',
      time CHAR(5) NOT NULL,                 -- 'HH:mm'
      days_of_week JSON NOT NULL,            -- e.g. ["MO","TU","WE"]
      group_ids JSON NOT NULL,               -- e.g. ["Uxxxx","Cxxxx"]
      params JSON NULL,
      active TINYINT(1) NOT NULL DEFAULT 1,
      last_run_at DATETIME NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_time (time),
      KEY idx_active (active)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `;
  await pool.query(sql);
}

// ---------- Core DB Ops ----------
async function listSchedules() {
  const [rows] = await pool.query('SELECT * FROM scheduler_lineflex_daily_report ORDER BY id DESC');
  return rows || [];
}
async function createSchedule({ type, time, daysOfWeek, groupIds, params }) {
  const sql = 'INSERT INTO scheduler_lineflex_daily_report (type, time, days_of_week, group_ids, params, active) VALUES (?,?,?,?,?,1)';
  const vals = [
    type || 'lineflex-daily-report',
    time,
    JSON.stringify(daysOfWeek || []),
    JSON.stringify(groupIds || []),
    params ? JSON.stringify(params) : null
  ];
  const [res] = await pool.query(sql, vals);
  return res.insertId;
}
async function deleteSchedule(id) {
  const [res] = await pool.query('DELETE FROM scheduler_lineflex_daily_report WHERE id=?', [id]);
  return res.affectedRows > 0;
}

/**
 * tryLockSchedule(id):
 *   - Prevent double-run within the same minute across multiple instances.
 *   - Only update last_run_at if it is NULL or >= 59s old.
 */
async function tryLockSchedule(id) {
  const sql = `
    UPDATE scheduler_lineflex_daily_report
    SET last_run_at = NOW()
    WHERE id = ?
      AND active = 1
      AND (last_run_at IS NULL OR TIMESTAMPDIFF(SECOND, last_run_at, NOW()) >= 59)
  `;
  const [res] = await pool.query(sql, [id]);
  return res.affectedRows === 1;
}

// ---------- HTTP Routes ----------
router.get('/scheduler/lineflex-daily-report', async (req, res) => {
  try {
    const rows = await listSchedules();
    return res.json({ ok: true, items: rows });
  } catch (e) {
    console.error('[Scheduler] GET error:', e);
    return res.status(500).json({ ok: false, error: e.message || 'error' });
  }
});

router.post('/scheduler/lineflex-daily-report', async (req, res) => {
  try {
    const { type = 'lineflex-daily-report', time, daysOfWeek, groupIds, params } = req.body || {};

    if (!isValidHM(time)) {
      return res.status(400).json({ ok: false, error: 'time ต้องเป็นรูปแบบ HH:mm' });
    }
    if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) {
      return res.status(400).json({ ok: false, error: 'daysOfWeek ต้องเป็นอาเรย์และไม่ว่าง' });
    }
    if (!Array.isArray(groupIds) || groupIds.length === 0) {
      return res.status(400).json({ ok: false, error: 'groupIds ต้องเป็นอาเรย์และไม่ว่าง' });
    }

    const id = await createSchedule({ type, time, daysOfWeek, groupIds, params });
    const rows = await listSchedules();
    return res.json({ ok: true, id, items: rows });
  } catch (e) {
    console.error('[Scheduler] POST error:', e);
    return res.status(500).json({ ok: false, error: e.message || 'error' });
  }
});

router.delete('/scheduler/lineflex-daily-report/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) return res.status(400).json({ ok: false, error: 'invalid id' });
    const ok = await deleteSchedule(id);
    return res.json({ ok });
  } catch (e) {
    console.error('[Scheduler] DELETE error:', e);
    return res.status(500).json({ ok: false, error: e.message || 'error' });
  }
});

// ---------- Runner ----------
async function runOneSchedule(row) {
  const dNow = nowInTZ();
  const dateMode = (row.params && row.params.dateMode) || 'auto';
  const dateOffset = (row.params && Number(row.params.dateOffsetDays)) || 0;

  // current date in TZ, then apply offset if any
  if (dateOffset) dNow.setDate(dNow.getDate() + dateOffset);
  const dateStr = fmtDate(dNow);

  // 1) Pull timesheet summary/day
  const urlSum = `${TIMESHEET_BASE}/ts/admin/summary/day`;
  const sumResp = await axios.get(urlSum, {
    params: { date: dateStr },
    headers: pickHeaders(),
    timeout: 30000,
  });
  const byUser = Array.isArray(sumResp.data?.byUser) ? sumResp.data.byUser : [];

  if (byUser.length === 0) {
    console.log('[Scheduler] %s no timesheet rows, skip 1 job (id=%s)', dateStr, row.id);
    return { ok: true, skipped: true, reason: 'no_rows' };
  }

  const totalUsers = byUser.length;
  const sumNet = byUser.reduce((s, r) => s + (+r.net_minutes || 0), 0);
  const altText = buildAlt({ date: dateStr, totalUsers, sumNet });

  // 2) Push flex directly (server-side build will happen in that route)
  const urlPush = `${API_BASE}/linegroup/flex/daily-report/push`;
  const payload = {
    groupIds: Array.isArray(row.group_ids) ? row.group_ids : JSON.parse(row.group_ids || '[]'),
    date: dateStr,
    rows: byUser,
    altText,
  };
  const pushResp = await axios.post(urlPush, payload, { headers: pickHeaders(), timeout: 60000 });
  if (pushResp.data?.ok) {
    console.log('[Scheduler] pushed: bubbles=%s carousels=%s (id=%s date=%s)',
      pushResp.data.bubbles, pushResp.data.carousels, row.id, dateStr);
    return { ok: true, bubbles: pushResp.data.bubbles, carousels: pushResp.data.carousels };
  }
  throw new Error(pushResp.data?.error || 'push failed');
}

async function tick() {
  // run every 30s, but only fire job once per minute using tryLockSchedule()
  const now = nowInTZ();
  const hm = fmtHM(now);           // 'HH:mm' in TZ
  const dow = dowKeyOf(now);       // 'SU'..'SA'
  try {
    const [rows] = await pool.query('SELECT * FROM scheduler_lineflex_daily_report WHERE active=1 AND time=?', [hm]);
    if (!rows || rows.length === 0) return;

    for (const row of rows) {
      // check BYDAY
      let days = [];
      try { days = Array.isArray(row.days_of_week) ? row.days_of_week : JSON.parse(row.days_of_week || '[]'); }
      catch { days = []; }
      if (!days.includes(dow)) continue;

      const locked = await tryLockSchedule(row.id);
      if (!locked) continue; // already processed this minute elsewhere

      try {
        const result = await runOneSchedule(row);
        if (result?.skipped) continue;
      } catch (err) {
        console.error('[Scheduler] tick item error:', err);
      }
    }
  } catch (e) {
    console.error('[Scheduler] tick error:', e);
  }
}

let _runner = null;
async function startScheduler() {
  await ensureTable();
  if (_runner) return; // already started
  console.log('[Scheduler] lineflex runner started. TZ=%s API_BASE=%s', TZ, API_BASE);
  // align to half-minute-ish
  _runner = setInterval(tick, 30 * 1000);
  // also fire quickly on boot
  setTimeout(tick, 5000);
}

function stopScheduler() {
  if (_runner) clearInterval(_runner);
  _runner = null;
}

module.exports = router;
module.exports.startScheduler = startScheduler;
module.exports.stopScheduler = stopScheduler;
