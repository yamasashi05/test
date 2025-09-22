'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db'); // mysql2.createPool (callback style)
const authenticateToken = require('../middleware/authenticateToken');
const allowServiceOrJWTFactory = require('../middleware/allowServiceOrJWT');

const allowServiceOrJWT = allowServiceOrJWTFactory(authenticateToken);

/* ===== crypto/env/fetch ===== */
const crypto = require('crypto');
const LINE_TOKEN = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
const LINE_CHANNEL_SECRET = (process.env.LINE_CHANNEL_SECRET || '').trim(); // (ถ้ามี) ใช้ตรวจ x-line-signature
const REMINDER_HMAC_SECRET = (process.env.REMINDER_HMAC_SECRET || '').trim();
const TZ = process.env.TZ || 'Asia/Bangkok';

const _fetch = (...args) =>
  (global.fetch ? global.fetch(...args) : import('node-fetch').then(({ default: f }) => f(...args)));

/* ---------------- Helper: promise query ---------------- */
function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, results, fields) => {
      if (err) return reject(err);
      resolve([results, fields]);
    });
  });
}

/* ---------------- Utils ---------------- */
const isNonEmptyStr = (s) => typeof s === 'string' && s.trim().length > 0;
const asStrOrNull = (s) => isNonEmptyStr(s) ? String(s).trim() : null;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const nowSec = () => Math.floor(Date.now() / 1000);

function toISODate(d) {
  try {
    const x = (d instanceof Date) ? d : new Date(d);
    if (Number.isNaN(+x)) return null;
    const y = x.getFullYear();
    const m = String(x.getMonth() + 1).padStart(2, '0');
    const dd = String(x.getDate()).padStart(2, '0');
    return `${y}-${m}-${dd}`;
  } catch { return null; }
}

function uniqNumsAsc(arr) {
  const nums = (Array.isArray(arr) ? arr : []).map(n => Number(n)).filter(n => Number.isFinite(n));
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

function isValidPeerId(id = '') {
  const s = String(id || '');
  return s.startsWith('C') || s.startsWith('U');
}

function safeJsonParse(s, fallback = null) {
  try { return JSON.parse(s); } catch { return fallback; }
}

function mapRow(row) {
  const target_peer_ids = Array.isArray(row.target_peer_ids)
    ? row.target_peer_ids
    : safeJsonParse(row.target_peer_ids, []);
  const remind_days = Array.isArray(row.remind_days)
    ? row.remind_days
    : safeJsonParse(row.remind_days, []);
  const due_date = toISODate(row.due_date);
  return {
    id: row.id,
    title: row.title,
    details: row.details || '',
    due_date,
    status: row.status,
    target_peer_ids,
    target_peer_ids_json: target_peer_ids,
    remind_days,
    remind_days_json: remind_days,
    dashboard_url: row.dashboard_url || null,
    snooze_until: row.snooze_until ? new Date(row.snooze_until).toISOString() : null,
    mute: !!row.mute,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    done_at: row.done_at ? new Date(row.done_at).toISOString() : null,
  };
}

async function insertEvent(taskId, type, actor = null, meta = null) {
  await query(
    `INSERT INTO line_task_events (task_id, event_type, actor, meta, created_at)
     VALUES (?, ?, ?, ?, NOW())`,
    [taskId, String(type || ''), actor ? String(actor) : null, meta ? JSON.stringify(meta) : null]
  );
}

/* ===== Flex/HMAC helpers ===== */
function signPostback(dataStr, secret) {
  return crypto.createHmac('sha256', secret).update(dataStr).digest('hex');
}
function timingSafeEq(a, b) {
  const A = Buffer.from(String(a || ''), 'utf8');
  const B = Buffer.from(String(b || ''), 'utf8');
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}
// D- คำนวณแบบ calendar day
function calcDMinus(dueISO, now = new Date()) {
  const due = new Date(`${dueISO}T00:00:00`);
  const diffMs = due.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}
function headerColorByDM(dMinus) {
  if (dMinus <= 0) return '#FF6B6E';
  if (dMinus <= 3) return '#F7B538';
  return '#27ACB2';
}

/* ===== helper: แปลง input -> "D ม.ค. YY(พ.ศ.)" ===== */
function fmtDue_TH_D_MMM_YY(input = '') {
  // รับ Date | "YYYY-MM-DD" | สตริงวันที่ที่ new Date() แปลงได้
  let y, mm, dd;

  if (input instanceof Date && !Number.isNaN(+input)) {
    y = input.getFullYear();
    mm = input.getMonth() + 1;
    dd = input.getDate();
  } else {
    const s = String(input || '');
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) {
      y = +m[1]; mm = +m[2]; dd = +m[3];
    } else {
      const d = new Date(s);
      if (Number.isNaN(+d)) return s; // แปลงไม่ได้ ก็คืนค่าเดิม
      y = d.getFullYear(); mm = d.getMonth() + 1; dd = d.getDate();
    }
  }

  const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const mShort = TH_MONTHS[Math.max(1, mm) - 1] || '';
  const yyBE = String((y + 543) % 100).padStart(2, '0'); // พ.ศ. 2 หลัก
  return `${dd} ${mShort} ${yyBE}`; // เช่น 2025-09-17 -> "17 ก.ย. 68"
}

/* ===== sanitize/truncate สำหรับ Flex ===== */
function clampStr(s, max) {
  const t = String(s || '');
  if (t.length <= max) return t;
  return t.slice(0, Math.max(0, max - 1)) + '…';
}
function isHttpsUrl(u) {
  try { return new URL(String(u)).protocol === 'https:'; } catch { return false; }
}

/* ===== ปรับฟังก์ชัน Flex ===== */
function buildReminderBubble(task, d_minus, secret) {
  const headerBg = headerColorByDM(d_minus);
  const dueDisp = fmtDue_TH_D_MMM_YY(task.due_date);
  const todayDisp = fmtDue_TH_D_MMM_YY(new Date());

  const title = clampStr(task.title || '(ไม่มีชื่อเรื่อง)', 200);
  const details = clampStr(task.details || '-', 300);

  return {
    type: 'bubble',
    size: 'mega',
    header: {
      type: 'box',
      layout: 'vertical',
      backgroundColor: headerBg,
      paddingAll: '12px',
      contents: [
        {
          type: 'text',
          text: '⚠️ Notification⚠️ ',
          weight: 'bold',
          size: 'lg',
          color: '#FFFFFF',
          align: 'center'
        },
        {
          type: 'text',
          text: title,
          weight: 'bold',
          size: 'lg',
          color: '#FFFFFF',
          wrap: true,
          align: 'center'
        },
        {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#FFFFFF33',
          cornerRadius: 'md',
          paddingAll: '8px',
          contents: [
            {
              type: 'text',
              text: `🗓️ ${dueDisp} • D-${Math.max(0, d_minus)}`,
              size: 'lg',
              weight: 'bold',
              color: '#FFFFFF'
            }
          ]
        }
      ]
    },
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      paddingAll: '12px',
      contents: [
        {
          type: 'box',
          layout: 'vertical',
          backgroundColor: '#11111110',
          cornerRadius: 'md',
          paddingAll: '8px',
          contents: [
            {
              type: 'text',
              text: `รายละเอียด: ${details}`,
              size: 'sm',
              weight: 'bold',
              color: '#000000',
              wrap: true
            }
          ]
        },
        { type: 'separator', margin: 'md' },
        {
          type: 'box',
          layout: 'vertical',
          spacing: 'sm',
          margin: 'sm',
          contents: [
            {
              type: 'button',
              style: 'primary',
              height: 'sm',
              action: {
                type: 'uri',
                label: '🌐 Go on Website',
                uri: 'https://ornthai.com/linegroup'
              }
            },
            {
              type: 'text',
              text: `🤖ระบบแจ้งเตือนอัตโนมัติ ณ วันที่ ${todayDisp}`,
              size: 'xxs',
              margin: 'none',
              align: 'end'
            }
          ]
        }
      ]
    }
  };
}



function altTextFor(task, dMinus) {
  const dueDisp = fmtDue_TH_D_MMM_YY(task.due_date);
  return clampStr(`Reminder: ${task.title || '(ไม่มีชื่อเรื่อง)'} — Due ${dueDisp} (D-${Math.max(0, dMinus)})`, 400);
}

/* ===== LINE HTTP helpers ===== */
function uuid() {
  return crypto.randomUUID ? crypto.randomUUID() : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, c =>
    (c ^ crypto.randomBytes(1)[0] & 15 >> c / 4).toString(16)
  );
}

async function pushFlex(to, altText, contents, retryKey = uuid()) {
  if (!LINE_TOKEN) throw new Error('LINE token missing');
  const r = await _fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${LINE_TOKEN}`,
      'Content-Type': 'application/json; charset=utf-8',
      'X-Line-Retry-Key': retryKey
    },
    body: JSON.stringify({ to, messages: [{ type: 'flex', altText, contents }] })
  });
  const txt = await r.text();
  let body; try { body = JSON.parse(txt); } catch { body = txt; }
  const requestId = r.headers?.get?.('x-line-request-id') || null;
  return { ok: r.ok, status: r.status, body, requestId, retryKey };
}

async function replyMessage(replyToken, messages) {
  if (!LINE_TOKEN) throw new Error('LINE token missing');
  const r = await _fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${LINE_TOKEN}`,
      'Content-Type': 'application/json; charset=utf-8'
    },
    body: JSON.stringify({ replyToken, messages })
  });
  const requestId = r.headers?.get?.('x-line-request-id') || null;
  const ok = r.ok;
  const status = r.status;
  const txt = await r.text();
  let body; try { body = JSON.parse(txt); } catch { body = txt; }
  return { ok, status, body, requestId };
}

/* ===== Logging outbound ===== */
async function logOutboundMessage(peerId, payloadJson, apiResult, status = 'sent') {
  try {
    await query(
      `INSERT INTO line_group_messages
        (peer_id, direction, message_type, request_id, message_id, content_json, status, created_at)
       VALUES (?, 'out', 'flex', ?, NULL, ?, ?, NOW())`,
      [String(peerId), apiResult?.requestId || null, JSON.stringify(payloadJson || {}), String(status || 'sent')]
    );
  } catch (e) {
    // อย่าทำให้ flow ล้มเพราะ log ล้ม
    console.error('logOutboundMessage error:', e.message);
  }
}

/* ========================== ROUTES ========================== */

/** GET /api/linegroup/tasks */
router.get('/tasks', async (req, res) => {
  try {
    let { status = 'open', q = '', from = '', to = '', page = '1', limit = '100' } = req.query || {};
    status = String(status || '').toLowerCase();
    const allowStatus = new Set(['open', 'done', 'cancelled', 'all']);
    if (!allowStatus.has(status)) status = 'open';

    const pageN = Math.max(1, parseInt(page, 10) || 1);
    const lim = Math.max(1, Math.min(500, parseInt(limit, 10) || 100));
    const off = (pageN - 1) * lim;

    const where = [];
    const params = [];
    if (status !== 'all') { where.push('t.status = ?'); params.push(status); }
    if (isNonEmptyStr(q)) { where.push('(t.title LIKE ? OR t.details LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
    if (isNonEmptyStr(from)) { where.push('t.due_date >= ?'); params.push(from); }
    if (isNonEmptyStr(to)) { where.push('t.due_date <= ?'); params.push(to); }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const [[{ total }]] = await query(`SELECT COUNT(*) AS total FROM line_tasks t ${whereSql}`, params);
    const [rows] = await query(
      `SELECT t.id,t.title,t.details,t.due_date,t.status,t.target_peer_ids,t.remind_days,t.dashboard_url,
              t.snooze_until,t.mute,t.created_at,t.updated_at,t.done_at
         FROM line_tasks t
         ${whereSql}
         ORDER BY t.due_date ASC, t.created_at DESC
         LIMIT ? OFFSET ?`, [...params, lim, off]
    );
    res.json({ ok: true, items: rows.map(mapRow), total });
  } catch (e) {
    console.error('GET /tasks error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** POST /api/linegroup/tasks */
router.post('/tasks', allowServiceOrJWT, async (req, res) => {
  try {
    const { title, details = '', due_date, target_peer_ids, remind_days, dashboard_url = null } = req.body || {};
    if (!isNonEmptyStr(title)) return res.status(400).json({ ok: false, error: 'title required' });
    const dueISO = toISODate(due_date);
    if (!dueISO) return res.status(400).json({ ok: false, error: 'due_date invalid' });
    const peers = Array.isArray(target_peer_ids) ? target_peer_ids.filter(isValidPeerId) : [];
    if (!peers.length) return res.status(400).json({ ok: false, error: 'target_peer_ids required' });
    const rdays = uniqNumsAsc(remind_days);
    if (!rdays.length) return res.status(400).json({ ok: false, error: 'remind_days required' });
    const dash = asStrOrNull(dashboard_url);

    const [result] = await query(
      `INSERT INTO line_tasks
        (title,details,due_date,status,target_peer_ids,remind_days,dashboard_url,snooze_until,mute,created_at,updated_at,done_at)
       VALUES (?,?,?,'open',?,?,?,NULL,0,NOW(),NOW(),NULL)`,
      [String(title).trim(), String(details || '').trim(), dueISO, JSON.stringify(peers), JSON.stringify(rdays), dash]
    );
    const taskId = result.insertId;
    await insertEvent(taskId, 'create', req.user?.id || null, { title, due_date: dueISO, peers, remind_days: rdays });

    const [[row]] = await query(`SELECT * FROM line_tasks WHERE id=? LIMIT 1`, [taskId]);
    res.json({ ok: true, item: mapRow(row) });
  } catch (e) {
    console.error('POST /tasks error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** PATCH /api/linegroup/tasks/:id */
router.patch('/tasks/:id', allowServiceOrJWT, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: 'invalid id' });

    const { title, details, due_date, target_peer_ids, remind_days, dashboard_url } = req.body || {};
    const sets = [], params = [];

    if (title !== undefined) {
      if (!isNonEmptyStr(title)) return res.status(400).json({ ok: false, error: 'title cannot be empty' });
      sets.push('title=?'); params.push(String(title).trim());
    }
    if (details !== undefined) { sets.push('details=?'); params.push(asStrOrNull(details)); }
    if (due_date !== undefined) {
      const dueISO = toISODate(due_date); if (!dueISO) return res.status(400).json({ ok: false, error: 'due_date invalid' });
      sets.push('due_date=?'); params.push(dueISO);
    }
    if (target_peer_ids !== undefined) {
      const peers = Array.isArray(target_peer_ids) ? target_peer_ids.filter(isValidPeerId) : [];
      if (!peers.length) return res.status(400).json({ ok: false, error: 'target_peer_ids must be non-empty array' });
      sets.push('target_peer_ids=?'); params.push(JSON.stringify(peers));
    }
    if (remind_days !== undefined) {
      const rdays = uniqNumsAsc(remind_days);
      if (!rdays.length) return res.status(400).json({ ok: false, error: 'remind_days must be non-empty array' });
      sets.push('remind_days=?'); params.push(JSON.stringify(rdays));
    }
    if (dashboard_url !== undefined) { sets.push('dashboard_url=?'); params.push(asStrOrNull(dashboard_url)); }

    if (!sets.length) return res.status(400).json({ ok: false, error: 'no fields to update' });
    sets.push('updated_at=NOW()');

    const [result] = await query(`UPDATE line_tasks SET ${sets.join(',')} WHERE id=? LIMIT 1`, [...params, id]);
    if ((result.affectedRows || 0) === 0) return res.status(404).json({ ok: false, error: 'task not found' });

    await insertEvent(id, 'update', req.user?.id || null, req.body || null);
    const [[row]] = await query(`SELECT * FROM line_tasks WHERE id=? LIMIT 1`, [id]);
    res.json({ ok: true, item: mapRow(row) });
  } catch (e) {
    console.error('PATCH /tasks/:id error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** PATCH /api/linegroup/tasks/:id/complete */
router.patch('/tasks/:id/complete', allowServiceOrJWT, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: 'invalid id' });

    const [curRows] = await query(`SELECT status FROM line_tasks WHERE id=? LIMIT 1`, [id]);
    if (!curRows.length) return res.status(404).json({ ok: false, error: 'task not found' });
    if (curRows[0].status === 'done') return res.json({ ok: true, message: 'already done' });

    const [r] = await query(
      `UPDATE line_tasks SET status='done', done_at=NOW(), updated_at=NOW() WHERE id=? LIMIT 1`, [id]
    );
    if ((r.affectedRows || 0) === 0) return res.status(404).json({ ok: false, error: 'task not found' });

    await insertEvent(id, 'complete', req.user?.id || null, null);
    const [[row]] = await query(`SELECT * FROM line_tasks WHERE id=? LIMIT 1`, [id]);
    res.json({ ok: true, item: mapRow(row) });
  } catch (e) {
    console.error('PATCH /tasks/:id/complete error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** PATCH /api/linegroup/tasks/:id/snooze { days } */
router.patch('/tasks/:id/snooze', allowServiceOrJWT, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: 'invalid id' });
    const days = Number(req.body?.days);
    if (!Number.isFinite(days) || days < 1 || days > 365) return res.status(400).json({ ok: false, error: 'days must be 1..365' });

    const [r] = await query(
      `UPDATE line_tasks SET snooze_until = DATE_ADD(NOW(), INTERVAL ? DAY), updated_at=NOW() WHERE id=? LIMIT 1`,
      [days, id]
    );
    if ((r.affectedRows || 0) === 0) return res.status(404).json({ ok: false, error: 'task not found' });

    await insertEvent(id, 'snooze', req.user?.id || null, { days });
    const [[row]] = await query(`SELECT * FROM line_tasks WHERE id=? LIMIT 1`, [id]);
    res.json({ ok: true, item: mapRow(row) });
  } catch (e) {
    console.error('PATCH /tasks/:id/snooze error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** PATCH /api/linegroup/tasks/:id/mute { mute: true|false } */
router.patch('/tasks/:id/mute', allowServiceOrJWT, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: 'invalid id' });
    const mute = !!req.body?.mute;
    const [r] = await query(`UPDATE line_tasks SET mute=?, updated_at=NOW() WHERE id=? LIMIT 1`, [mute ? 1 : 0, id]);
    if ((r.affectedRows || 0) === 0) return res.status(404).json({ ok: false, error: 'task not found' });

    await insertEvent(id, mute ? 'mute' : 'unmute', req.user?.id || null, null);
    const [[row]] = await query(`SELECT * FROM line_tasks WHERE id=? LIMIT 1`, [id]);
    res.json({ ok: true, item: mapRow(row) });
  } catch (e) {
    console.error('PATCH /tasks/:id/mute error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** POST /api/linegroup/reminder/test-push { task_id, d_minus?, peer_id? } */
router.post('/reminder/test-push', allowServiceOrJWT, async (req, res) => {
  try {
    if (!LINE_TOKEN) return res.status(500).json({ ok: false, error: 'LINE token missing' });
    if (!REMINDER_HMAC_SECRET) return res.status(500).json({ ok: false, error: 'REMINDER_HMAC_SECRET missing' });

    const { task_id, d_minus, peer_id } = req.body || {};
    const id = Number(task_id);
    if (!Number.isFinite(id)) return res.status(400).json({ ok: false, error: 'task_id required' });

    const [[row]] = await query(`SELECT * FROM line_tasks WHERE id=? LIMIT 1`, [id]);
    if (!row) return res.status(404).json({ ok: false, error: 'task not found' });

    const task = {
      ...row,
      target_peer_ids: Array.isArray(row.target_peer_ids) ? row.target_peer_ids : safeJsonParse(row.target_peer_ids, []),
      remind_days: Array.isArray(row.remind_days) ? row.remind_days : safeJsonParse(row.remind_days, []),
      due_date: toISODate(row.due_date) // normalize เป็น "YYYY-MM-DD"
    };

    const d = Number.isFinite(+d_minus) ? +d_minus : calcDMinus(task.due_date);
    const bubble = buildReminderBubble(task, d, REMINDER_HMAC_SECRET);
    const carousel = { type: 'carousel', contents: [bubble] };

    const peers = peer_id ? [String(peer_id)] : (task.target_peer_ids || []);
    if (!peers.length) return res.status(400).json({ ok: false, error: 'no target peers' });

    const results = [];
    for (const to of peers) {
      const altText = altTextFor(task, d);
      const retryKey = uuid();
      const r = await pushFlex(to, altText, carousel, retryKey);
      // log ทั้ง task_reminder_logs และ line_group_messages
      await query(
        `INSERT INTO line_task_reminder_logs (task_id, d_minus, peer_id, sent_at, message_id, status, request_id, retry_key)
         VALUES (?, ?, ?, NOW(), NULL, ?, ?, ?)`,
        [id, d, to, r.ok ? 'sent' : `err:${r.status}`, r.requestId || null, retryKey]
      );
      await insertEvent(id, 'send', 'manual', { d_minus: d, peer_id: to, ok: r.ok, status: r.status, requestId: r.requestId });
      await logOutboundMessage(to, { altText, contents: carousel }, r, r.ok ? 'sent' : 'error');

      results.push({ to, ok: r.ok, status: r.status, requestId: r.requestId, body: r.body });
      await sleep(120); // backoff เล็กน้อย
    }
    res.json({ ok: true, d_minus: d, count: results.length, results });
  } catch (e) {
    console.error('POST /reminder/test-push error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** POST /api/linegroup/reminder/run-now  (manual scheduler trigger) */
router.post('/reminder/run-now', allowServiceOrJWT, async (req, res) => {
  try {
    const result = await runReminderSweep();
    res.json({ ok: true, ...result });
  } catch (e) {
    console.error('run-now error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/* ==================== LINE Webhook: รองรับ postback (done/snooze) ==================== */
/** 
 * POST /api/linegroup/webhook
 * ใส่ LINE_CHANNEL_SECRET ใน env ถ้าต้องการตรวจ x-line-signature (เลือกได้)
 */
router.post('/webhook', express.json({ type: '*/*' }), async (req, res) => {
  try {
    // (ทางเลือก) ตรวจ LINE signature หากมี secret
    if (LINE_CHANNEL_SECRET && req.headers['x-line-signature']) {
      const raw = JSON.stringify(req.body);
      const h = crypto.createHmac('sha256', LINE_CHANNEL_SECRET).update(raw).digest('base64');
      if (!timingSafeEq(h, req.headers['x-line-signature'])) {
        console.warn('Invalid x-line-signature');
        return res.status(401).end();
      }
    }

    const events = Array.isArray(req.body?.events) ? req.body.events : [];
    for (const ev of events) {
      if (ev.type !== 'postback') continue;

      const replyToken = ev.replyToken;
      const source = ev.source || {};
      const actor = source.userId || source.groupId || source.roomId || 'unknown';

      const data = String(ev.postback?.data || '');
      const ps = parseQS(data); // { a, id, days, exp, sig }
      if (!ps.a || !ps.id || !ps.exp || !ps.sig) {
        await safeReply(replyToken, [{ type: 'text', text: 'รูปแบบข้อมูลไม่ถูกต้อง' }]);
        continue;
      }

      // ตรวจหมดอายุ
      const exp = Number(ps.exp);
      if (!Number.isFinite(exp) || nowSec() > exp) {
        await safeReply(replyToken, [{ type: 'text', text: 'ลิงก์หมดอายุแล้ว กรุณากดปุ่มใหม่อีกครั้ง' }]);
        continue;
      }

      // ตรวจ HMAC
      let base;
      if (ps.a === 'done') {
        base = `a=done&id=${ps.id}&exp=${ps.exp}`;
      } else if (ps.a === 'snooze') {
        if (!ps.days) {
          await safeReply(replyToken, [{ type: 'text', text: 'ข้อมูลไม่ครบ ไม่พบ days' }]);
          continue;
        }
        base = `a=snooze&id=${ps.id}&days=${ps.days}&exp=${ps.exp}`;
      } else {
        await safeReply(replyToken, [{ type: 'text', text: 'ไม่รู้จักคำสั่ง' }]);
        continue;
      }
      const expectedSig = signPostback(base, REMINDER_HMAC_SECRET);
      if (!timingSafeEq(expectedSig, ps.sig)) {
        await safeReply(replyToken, [{ type: 'text', text: 'ลายเซ็นไม่ถูกต้อง (HMAC)' }]);
        continue;
      }

      const taskId = Number(ps.id);
      if (!Number.isFinite(taskId)) {
        await safeReply(replyToken, [{ type: 'text', text: 'รหัสงานไม่ถูกต้อง' }]);
        continue;
      }

      // ดำเนินการ
      if (ps.a === 'done') {
        const [curRows] = await query(`SELECT status FROM line_tasks WHERE id=? LIMIT 1`, [taskId]);
        if (!curRows.length) {
          await safeReply(replyToken, [{ type: 'text', text: 'ไม่พบน งานนี้แล้ว' }]);
          continue;
        }
        if (curRows[0].status !== 'done') {
          await query(`UPDATE line_tasks SET status='done', done_at=NOW(), updated_at=NOW() WHERE id=? LIMIT 1`, [taskId]);
          await insertEvent(taskId, 'complete_via_line', actor, null);
        }
        await safeReply(replyToken, [{ type: 'text', text: 'ปิดงานเรียบร้อย ✅' }]);
      } else if (ps.a === 'snooze') {
        const days = Number(ps.days);
        if (!Number.isFinite(days) || days < 1 || days > 365) {
          await safeReply(replyToken, [{ type: 'text', text: 'จำนวนวันเลื่อนต้องเป็น 1..365' }]);
          continue;
        }
        const [r] = await query(`UPDATE line_tasks SET snooze_until = DATE_ADD(NOW(), INTERVAL ? DAY), updated_at=NOW() WHERE id=? LIMIT 1`, [days, taskId]);
        if ((r.affectedRows || 0) === 0) {
          await safeReply(replyToken, [{ type: 'text', text: 'ไม่พบน งานนี้แล้ว' }]);
          continue;
        }
        await insertEvent(taskId, 'snooze_via_line', actor, { days });
        await safeReply(replyToken, [{ type: 'text', text: `เลื่อนแจ้งเตือน ${days} วันแล้ว ⏰` }]);
      }
    }

    res.json({ ok: true });
  } catch (e) {
    console.error('Webhook error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

function parseQS(s = '') {
  const out = {};
  String(s).split('&').forEach(pair => {
    const [k, v] = pair.split('=');
    if (!k) return;
    out[decodeURIComponent(k)] = decodeURIComponent(v || '');
  });
  return out;
}
async function safeReply(replyToken, messages) {
  if (!replyToken) return;
  try { await replyMessage(replyToken, messages); } catch (e) { console.error('reply error', e.message); }
}

/* ==================== Scheduler (09:00 Asia/Bangkok) ==================== */
let _lastSweepDate = null; // YYYY-MM-DD

async function runReminderSweep() {
  if (!LINE_TOKEN) throw new Error('LINE token missing');
  if (!REMINDER_HMAC_SECRET) throw new Error('REMINDER_HMAC_SECRET missing');

  const [rows] = await query(
    `SELECT * FROM line_tasks
      WHERE status='open'
        AND mute=0
        AND (snooze_until IS NULL OR NOW() >= snooze_until)`
  );

  const todayISO = toISODate(new Date());
  let totalCandidates = 0, totalSent = 0, details = [];

  for (const row of rows) {
    const task = {
      ...row,
      target_peer_ids: Array.isArray(row.target_peer_ids) ? row.target_peer_ids : safeJsonParse(row.target_peer_ids, []),
      remind_days: Array.isArray(row.remind_days) ? row.remind_days : safeJsonParse(row.remind_days, []),
      due_date: toISODate(row.due_date) // normalize
    };
    const d = calcDMinus(task.due_date);
    if (!task.remind_days.includes(d)) continue;
    const peers = task.target_peer_ids || [];
    if (!peers.length) continue;

    totalCandidates++;
    const bubble = buildReminderBubble(task, d, REMINDER_HMAC_SECRET);
    const carousel = { type: 'carousel', contents: [bubble] };

    for (const to of peers) {
      // กันส่งซ้ำในวันเดียวกัน (ใช้ช่วงเวลา SARGable)
      const [exists] = await query(
        `SELECT id FROM line_task_reminder_logs
          WHERE task_id=? AND d_minus=? AND peer_id=? 
            AND sent_at >= CURDATE() AND sent_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
          LIMIT 1`,
        [task.id, d, to]
      );
      if (exists.length) continue;

      const altText = altTextFor(task, d);
      const retryKey = uuid();
      const r = await pushFlex(to, altText, carousel, retryKey);

      await query(
        `INSERT INTO line_task_reminder_logs
          (task_id, d_minus, peer_id, sent_at, message_id, status, request_id, retry_key)
         VALUES (?, ?, ?, NOW(), NULL, ?, ?, ?)`,
        [task.id, d, to, r.ok ? 'sent' : `err:${r.status}`, r.requestId || null, retryKey]
      );
      await insertEvent(task.id, 'send', 'scheduler', { d_minus: d, peer_id: to, ok: r.ok, status: r.status, requestId: r.requestId });

      await logOutboundMessage(to, { altText, contents: carousel }, r, r.ok ? 'sent' : 'error');

      details.push({ task_id: task.id, peer_id: to, ok: r.ok, status: r.status, requestId: r.requestId });
      if (r.ok) totalSent++;

      await sleep(120); // backoff
    }
  }
  return { date: todayISO, totalCandidates, totalSent, details };
}

function startScheduler() {
  const HH = Number(process.env.REMINDER_SCHEDULE_HH ?? 9);
  const MM = Number(process.env.REMINDER_SCHEDULE_MM ?? 0);

  // catch-up หลังบูต ถ้าเลยเวลาแล้วและยังไม่ run วันนี้
  try {
    const now = new Date();
    const todayISO = toISODate(now);
    const afterSchedule = now.getHours() > HH || (now.getHours() === HH && now.getMinutes() >= MM);
    if (afterSchedule && _lastSweepDate !== todayISO) {
      _lastSweepDate = todayISO;
      runReminderSweep().catch(e => console.error('initial catch-up sweep error:', e));
    }
  } catch (e) {
    console.error('catch-up init error:', e);
  }

  setInterval(async () => {
    try {
      const now = new Date();
      const hh = now.getHours();
      const mm = now.getMinutes();
      const todayISO = toISODate(now);
      if (hh === HH && mm === MM) {
        if (_lastSweepDate !== todayISO) {
          _lastSweepDate = todayISO;
          await runReminderSweep();
        }
      }
    } catch (e) {
      console.error('Scheduler sweep error:', e);
    }
  }, 15 * 1000); // เช็คทุก 15 วิ
}

// เปิด scheduler อัตโนมัติ (ปิดได้ด้วย ENABLE_REMINDER_SCHEDULER=0)
if ((process.env.ENABLE_REMINDER_SCHEDULER || '1') !== '0') {
  try {
    startScheduler();
    console.log('[linereminder] Scheduler started at', process.env.REMINDER_SCHEDULE_HH ?? 9, ':', process.env.REMINDER_SCHEDULE_MM ?? 0, 'TZ=', TZ);
  } catch (e) {
    console.error('[linereminder] Scheduler start failed:', e);
  }
}

module.exports = router;
