// routes/schedulerlineflex.js
'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db'); // mysql2.createPool (callback style)
const axios = require('axios');
const https = require('https');
const cron = require('node-cron');
const jwt = require('jsonwebtoken');
require('dotenv').config();

/* ========================= CONFIG ========================= */
const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const API_PREFIX = process.env.API_PREFIX || '/api';
const API_URL = `${BASE_URL}${API_PREFIX}`;       // ex. https://your-domain/api
const TZ = process.env.TZ || 'Asia/Bangkok';

// Timesheet service (แก้ 403 ด้วย header + SELFJWT)
const TS_API_URL = (process.env.TS_API_URL || API_URL).replace(/\/+$/, '');
const TS_API_PATH = process.env.TS_API_PATH || '/ts/admin/summary/day';
const TS_ALLOW_SELF_SIGNED = String(process.env.TS_ALLOW_SELF_SIGNED || '0') === '1';

/** โหมด auth ภายใน (แนะนำ: SELFJWT) */
const TS_AUTH_MODE = (process.env.TS_AUTH_MODE || 'SELFJWT').toUpperCase(); // SELFJWT | BEARER | BASIC | CUSTOM

// SELFJWT config (ใช้ secret เดียวกับระบบ)
const TS_JWT_SECRET = process.env.TS_JWT_SECRET || process.env.JWT_SECRET || '';
const TS_JWT_AUD = process.env.TS_JWT_AUD || 'internal';
const TS_JWT_ISS = process.env.TS_JWT_ISS || 'scheduler';
const TS_JWT_SCOPE = process.env.TS_JWT_SCOPE || 'timesheet.read';
const TS_JWT_EXPIRES_IN = process.env.TS_JWT_EXPIRES_IN || '1h';

// (โหมดอื่นเผื่อไว้)
const TS_AUTH_BEARER = process.env.TS_AUTH_BEARER || '';
const TS_AUTH_BASIC_USER = process.env.TS_AUTH_BASIC_USER || '';
const TS_AUTH_BASIC_PASS = process.env.TS_AUTH_BASIC_PASS || '';
const TS_AUTH_HEADER_KEY = process.env.TS_AUTH_HEADER_KEY || '';
const TS_AUTH_HEADER_VAL = process.env.TS_AUTH_HEADER_VAL || '';

if (!/^https:\/\//i.test(BASE_URL)) {
  console.warn('[Scheduler] WARNING: BASE_URL is not HTTPS — LINE media/links may fail.');
}

/* ======================= DB Helper ======================== */
function q(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, results, fields) => {
      if (err) return reject(err);
      resolve([results, fields]);
    });
  });
}

/* ========================= Utils ========================== */
const DOW_VALID = new Set(['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']);
const TH2DOW = new Map([['จ', 'MO'], ['อ', 'TU'], ['พ', 'WE'], ['พฤ', 'TH'], ['ศ', 'FR'], ['ส', 'SA'], ['อา', 'SU']]);

function toDowCode(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  const up = s.toUpperCase();
  if (DOW_VALID.has(up)) return up;
  if (TH2DOW.has(s)) return TH2DOW.get(s);
  return null;
}
function looseArray(input) {
  if (Array.isArray(input)) return input.map(String).filter(Boolean);
  if (typeof input !== 'string') return [];
  const s = input.trim();
  if (!s) return [];
  if (s.startsWith('[') || s.startsWith('{') || s.startsWith('"')) {
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) return v.map(String).filter(Boolean);
      if (typeof v === 'string') return [v];
    } catch { }
  }
  if (s.includes(',')) return s.split(',').map(x => x.trim()).filter(Boolean);
  return [s];
}
function normalizeDaysOfWeek(input) {
  const arr = looseArray(input);
  const out = []; const seen = new Set();
  for (const it of arr) {
    const code = toDowCode(it);
    if (code && !seen.has(code)) { seen.add(code); out.push(code); }
  }
  return out;
}
function normalizeGroupIds(input) { return looseArray(input); }
function isValidHHmm(s) { return /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(s || '')); }
function safeJSONParse(v, fallback) {
  if (v == null) return fallback;
  if (typeof v === 'object') return v;
  if (typeof v !== 'string') return fallback;
  const s = v.trim(); if (!s) return fallback;
  try { return JSON.parse(s); }
  catch {
    if (s.includes(',')) return s.split(',').map(x => x.trim()).filter(Boolean);
    return s;
  }
}
function ymdInTZ(tz = TZ, d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function getTodayDOW(tz = TZ) {
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(new Date());
  const map = { Sun: 'SU', Mon: 'MO', Tue: 'TU', Wed: 'WE', Thu: 'TH', Fri: 'FR', Sat: 'SA' };
  return map[weekday] || 'MO';
}
function altTextFromRows(date, rows) {
  const totalUsers = Array.isArray(rows) ? rows.length : 0;
  const sumNet = Array.isArray(rows) ? rows.reduce((s, r) => s + (+r.net_minutes || 0), 0) : 0;
  return `สรุปรายวัน (${date}) รวม ${totalUsers} คน — net ${sumNet} นาที`;
}
function redact(s, keep = 6) {
  if (!s) return s;
  const t = String(s);
  return t.length <= keep ? '*'.repeat(t.length) : t.slice(0, keep) + '…';
}

/* ================== Axios to Timesheet =================== */
const httpsAgent = TS_ALLOW_SELF_SIGNED ? new https.Agent({ rejectUnauthorized: false }) : undefined;

const tsAxios = axios.create({
  baseURL: TS_API_URL,
  timeout: 15000,
  httpsAgent,
});

// SELFJWT → สร้าง JWT อายุสั้นทุกครั้ง
function getSelfJwt() {
  if (!TS_JWT_SECRET) return null;
  const payload = {
    sub: 'scheduler',
    role: process.env.TS_JWT_ROLE || 'system',
    aud: TS_JWT_AUD,
    scope: String(TS_JWT_SCOPE).split(',').map(s => s.trim()).filter(Boolean),
    iss: TS_JWT_ISS,
  };
  return jwt.sign(payload, TS_JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TS_JWT_EXPIRES_IN,
  });
}

function buildTsHeaders() {
  const headers = {};
  if (TS_AUTH_MODE === 'SELFJWT') {
    const t = getSelfJwt();
    if (t) headers.Authorization = `Bearer ${t}`;
    return headers;
  }
  if (TS_AUTH_BEARER) headers.Authorization = `Bearer ${TS_AUTH_BEARER}`;
  if (TS_AUTH_BASIC_USER || TS_AUTH_BASIC_PASS) {
    const b64 = Buffer.from(`${TS_AUTH_BASIC_USER}:${TS_AUTH_BASIC_PASS}`).toString('base64');
    headers.Authorization = `Basic ${b64}`;
  }
  if (TS_AUTH_HEADER_KEY && TS_AUTH_HEADER_VAL) headers[TS_AUTH_HEADER_KEY] = TS_AUTH_HEADER_VAL;
  return headers;
}

/* ======================= API Routes ======================= */

// health
router.get('/health', (_req, res) => {
  res.json({
    ok: true, service: 'schedulerlineflex', time: Date.now(), tz: TZ,
    apiUrl: API_URL, tsApiUrl: TS_API_URL, tsPath: TS_API_PATH,
    authMode: TS_AUTH_MODE,
    tsAuth: {
      bearer: TS_AUTH_MODE === 'BEARER' && !!TS_AUTH_BEARER,
      basicUser: TS_AUTH_MODE === 'BASIC' && !!TS_AUTH_BASIC_USER,
      headerKey: TS_AUTH_MODE === 'CUSTOM' ? TS_AUTH_HEADER_KEY || '' : '',
      selfSigned: TS_ALLOW_SELF_SIGNED
    }
  });
});

// list
router.get('/lineflex-daily-report', async (_req, res) => {
  try {
    const [rows] = await q(
      `SELECT * FROM lineflex_schedules WHERE type='lineflex-daily-report' ORDER BY created_at DESC LIMIT 1000`
    );
    const items = rows.map(r => ({
      id: r.id,
      type: r.type,
      time: r.time,
      daysOfWeek: normalizeDaysOfWeek(safeJSONParse(r.days_of_week, r.days_of_week)),
      groupIds: normalizeGroupIds(safeJSONParse(r.group_ids, r.group_ids)),
      params: safeJSONParse(r.params, {}),
      active: r.active === 1 || r.active === true || r.active === '1',
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
    res.json({ ok: true, items });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// create
router.post('/lineflex-daily-report', async (req, res) => {
  try {
    const { groupIds, time, daysOfWeek, params } = req.body || {};
    const ids = normalizeGroupIds(groupIds);
    const dows = normalizeDaysOfWeek(daysOfWeek);
    if (!ids.length) return res.status(400).json({ ok: false, error: 'groupIds required (non-empty)' });
    if (!dows.length) return res.status(400).json({ ok: false, error: 'daysOfWeek required (MO..SU)' });
    if (!isValidHHmm(time)) return res.status(400).json({ ok: false, error: 'time must be HH:mm' });

    const pjson = JSON.stringify(params && Object.keys(params).length ? params : { dateMode: 'auto' });
    const [ret] = await q(
      `INSERT INTO lineflex_schedules (type, group_ids, days_of_week, time, params, active, created_at, updated_at)
       VALUES ('lineflex-daily-report', ?, ?, ?, ?, 1, NOW(), NOW())`,
      [JSON.stringify(ids), JSON.stringify(dows), String(time), pjson]
    );
    res.json({ ok: true, id: ret.insertId });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// update
router.put('/lineflex-daily-report/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ ok: false, error: 'id required' });

    const { groupIds, time, daysOfWeek, params, active } = req.body || {};
    const ids = normalizeGroupIds(groupIds);
    const dows = normalizeDaysOfWeek(daysOfWeek);
    const t = isValidHHmm(time) ? time : '00:00';
    const a = active ? 1 : 0;
    const pjson = JSON.stringify(params || {});

    await q(
      `UPDATE lineflex_schedules
          SET group_ids=?, days_of_week=?, time=?, params=?, active=?, updated_at=NOW()
        WHERE id=? AND type='lineflex-daily-report'`,
      [JSON.stringify(ids), JSON.stringify(dows), t, pjson, a, id]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// delete
router.delete('/lineflex-daily-report/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ ok: false, error: 'id required' });
    const [ret] = await q(`DELETE FROM lineflex_schedules WHERE id=? AND type='lineflex-daily-report' LIMIT 1`, [id]);
    res.json({ ok: true, deleted: ret.affectedRows || 0 });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

/* =============== Manual trigger (optional) =============== */
// POST /api/scheduler/lineflex-daily-report/run-once { groupIds:[], date? }
router.post('/lineflex-daily-report/run-once', async (req, res) => {
  try {
    const ids = normalizeGroupIds(req.body?.groupIds);
    if (!ids.length) return res.status(400).json({ ok: false, error: 'groupIds required' });

    const date = req.body?.date || ymdInTZ();
    const rows = await fetchRowsForDate(date);
    if (!rows.length) return res.status(400).json({ ok: false, error: `no rows for ${date}` });

    const altText = altTextFromRows(date, rows);
    await axios.post(`${API_URL}/linegroup/flex/daily-report/push`, { groupIds: ids, date, rows, altText });
    res.json({ ok: true, sent: ids.length, date });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

/* =============== Diagnostic (auth check) ================= */
// GET /api/scheduler/diag/ts?date=YYYY-MM-DD
router.get('/diag/ts', async (req, res) => {
  const date = req.query.date || ymdInTZ();
  try {
    const r = await tsAxios.get(TS_API_PATH, { params: { date }, headers: buildTsHeaders() });
    res.json({
      ok: true, status: r.status, url: `${TS_API_URL}${TS_API_PATH}`, date,
      sample: Array.isArray(r.data?.byUser) ? r.data.byUser.slice(0, 2) : r.data
    });
  } catch (e) {
    const status = e.response?.status || 0;
    const data = e.response?.data;
    res.status(500).json({
      ok: false, error: e.message, status,
      hint: (status === 401 || status === 403)
        ? 'Timesheet ต้องการสิทธิ์: ใช้ SELFJWT (ค่าดีฟอลต์) หรือกำหนด TS_AUTH_* ให้ถูกต้อง'
        : undefined,
      url: `${TS_API_URL}${TS_API_PATH}`,
      headersSent: {
        mode: TS_AUTH_MODE,
        Authorization: TS_AUTH_MODE === 'SELFJWT' ? 'Bearer <selfjwt...>' :
          TS_AUTH_BEARER ? `Bearer ${redact(TS_AUTH_BEARER)}` :
            (TS_AUTH_BASIC_USER || TS_AUTH_BASIC_PASS) ? `Basic ${redact(Buffer.from(`${TS_AUTH_BASIC_USER}:${TS_AUTH_BASIC_PASS}`).toString('base64'))}` :
              undefined,
        [TS_AUTH_HEADER_KEY || '']: TS_AUTH_HEADER_VAL ? redact(TS_AUTH_HEADER_VAL) : undefined
      },
      dataSample: typeof data === 'object' ? data : String(data || '')
    });
  }
});

/* ==================== Cron Worker ==================== */
async function fetchRowsForDate(dateStr) {
  try {
    const { data } = await tsAxios.get(TS_API_PATH, {
      params: { date: dateStr },
      headers: buildTsHeaders(),
    });
    const rows = Array.isArray(data?.byUser) ? data.byUser : [];
    if (!rows.length) console.warn(`[Scheduler] ${dateStr} timesheet responded but no rows.`);
    return rows;
  } catch (e) {
    const st = e.response?.status;
    const body = e.response?.data;
    console.error('[Scheduler] fetchRowsForDate error:', e.message, `status=${st || 'n/a'}`);
    if (st === 401 || st === 403) {
      console.error('→ Hint: ใช้ SELFJWT (ตั้ง TS_AUTH_MODE=SELFJWT) หรือกำหนด TS_AUTH_* ให้ถูกต้อง');
    }
    if (body) {
      try {
        const brief = typeof body === 'object' ? JSON.stringify(body).slice(0, 400) : String(body).slice(0, 400);
        console.error('→ Response body (trimmed):', brief);
      } catch { }
    }
    return [];
  }
}

async function runSchedules() {
  // เวลา ณ TZ เป้าหมาย
  const now = new Date();
  const hh = String(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(now));
  const mm = String(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, minute: '2-digit' }).format(now));
  const hhmm = `${hh}:${mm}`;
  const dow = getTodayDOW(TZ);
  const date = ymdInTZ(TZ, now);

  try {
    const [rows] = await q(
      `SELECT * FROM lineflex_schedules WHERE active=1 AND time=? AND type='lineflex-daily-report'`,
      [hhmm]
    );
    if (!rows.length) return;

    const todays = rows.filter(r => normalizeDaysOfWeek(safeJSONParse(r.days_of_week, r.days_of_week)).includes(dow));
    if (!todays.length) return;

    const tsRows = await fetchRowsForDate(date);
    if (!tsRows.length) {
      console.warn(`[Scheduler] ${date} no timesheet rows, skip ${todays.length} jobs`);
      return;
    }

    for (const sch of todays) {
      const groupIds = normalizeGroupIds(safeJSONParse(sch.group_ids, sch.group_ids));
      if (!groupIds.length) continue;

      // params รองรับ { dateMode:'fixed', date:'YYYY-MM-DD' } ถ้าต้องการล็อควัน
      const params = safeJSONParse(sch.params, {}) || {};
      const effectiveDate = params.dateMode === 'fixed' && params.date ? params.date : date;

      const altText = altTextFromRows(effectiveDate, tsRows);

      try {
        await axios.post(
          `${API_URL}/linegroup/flex/daily-report/push`,
          { groupIds, date: effectiveDate, rows: tsRows, altText },
          { headers: buildTsHeaders() }
        ); console.log(`[Scheduler] Sent report (job ${sch.id}) to ${groupIds.length} destinations @ ${hhmm} ${dow}`);
      } catch (err) {
        console.error(`[Scheduler] push failed (job ${sch.id})`, err.message);
      }
    }
  } catch (err) {
    console.error(`[Scheduler] DB error`, err.message);
  }
}

// Run ทุก 1 นาที (Asia/Bangkok)
cron.schedule('* * * * *', runSchedules, { timezone: TZ });
console.log('[Scheduler] lineflex scheduler active…', { API_URL, TS_API_URL, TS_API_PATH, TZ });

module.exports = router;
