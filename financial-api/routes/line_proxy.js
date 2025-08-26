// routes/line_proxy.js
'use strict';

const express = require('express');
const router = express.Router();

// node-fetch v2 (CommonJS)
const fetch = require('node-fetch'); // npm i node-fetch@2

// DB (optional) — ใช้ได้ถ้ามีไฟล์ db.js ที่ export pool (mysql2 createPool)
let db = null;
try {
  db = require('../db'); // ควรเป็น mysql2 pool เช่น module.exports = pool;
} catch (e) {
  // ไม่มี DB ก็ข้ามได้
}

// ----------------- helpers -----------------
function tokenFrom(req, bodyToken) {
  // ลำดับความสำคัญ: header x-access-token > body > ENV
  const headerTok = req.headers['x-access-token'];
  const envTok = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  return (headerTok && String(headerTok).trim()) ||
         (bodyToken && String(bodyToken).trim()) ||
         (envTok && String(envTok).trim()) || '';
}

async function pushTextMessage(accessToken, toId, text, notificationDisabled) {
  const r = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: toId,
      messages: [{ type: 'text', text }],
      notificationDisabled: !!notificationDisabled,
    }),
  });
  const ok = r.ok;
  let data = null;
  try { data = await r.json(); } catch {}
  return { ok, status: r.status, body: data || null };
}

async function getUserProfile(accessToken, userId) {
  const r = await fetch(`https://api.line.me/v2/bot/profile/${userId}`, {
    headers: { 'Authorization': `Bearer ${accessToken}` },
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data: j };
}

async function getGroupSummary(accessToken, groupId) {
  const r = await fetch(`https://api.line.me/v2/bot/group/${groupId}/summary`, {
    headers: { 'Authorization': `Bearer ${accessToken}` },
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data: j };
}

async function getBotInfo(accessToken) {
  const r = await fetch('https://api.line.me/v2/bot/info', {
    headers: { 'Authorization': `Bearer ${accessToken}` },
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, data: j };
}

// ----------------- endpoints -----------------

// POST /api/push
// Body: { accessToken?, groupIds:[], messageText:'', notificationDisabled:boolean }
router.post('/push', async (req, res) => {
  const accessToken = tokenFrom(req, req.body?.accessToken);
  const { groupIds = [], messageText = '', notificationDisabled = false } = req.body || {};

  if (!accessToken) {
    return res.status(400).json({ ok: false, error: 'LINE access token is required (via x-access-token header, body.accessToken, or ENV LINE_CHANNEL_ACCESS_TOKEN)' });
  }
  if (!Array.isArray(groupIds) || groupIds.length === 0) {
    return res.status(400).json({ ok: false, error: 'groupIds required' });
  }

  const results = [];
  for (const id of groupIds) {
    try {
      const r = await pushTextMessage(accessToken, id, messageText, notificationDisabled);
      results.push({ id, ok: r.ok, status: r.status, body: r.body });

      // optional: log ลง DB ถ้ามี
      if (db?.promise) {
        const type = id.startsWith('C') ? 'group' : (id.startsWith('U') ? 'user' : 'group');
        const bodyJson = JSON.stringify(r.body || {});
        await db.promise().query(
          `INSERT INTO line_send_logs (destination_id, destination_type, label, status_code, ok, body_json)
           VALUES (?, ?, NULL, ?, ?, ?)`,
          [id, type, r.status || null, r.ok ? 1 : 0, bodyJson]
        );
      }
    } catch (e) {
      results.push({ id, ok: false, status: 'NET', body: String(e) });
      if (db?.promise) {
        const type = id.startsWith('C') ? 'group' : (id.startsWith('U') ? 'user' : 'group');
        await db.promise().query(
          `INSERT INTO line_send_logs (destination_id, destination_type, label, status_code, ok, body_json)
           VALUES (?, ?, NULL, NULL, 0, JSON_OBJECT('error', ?))`,
          [id, type, String(e)]
        );
      }
    }
  }

  return res.json({ ok: true, results });
});

// GET /api/destinations
// DB: SELECT id,type,label,picture_url AS pictureUrl FROM line_destinations
router.get('/destinations', async (_req, res) => {
  try {
    if (!db?.promise) return res.json({ ok: true, items: [] });
    const [rows] = await db.promise().query(
      `SELECT id, type, label, picture_url AS pictureUrl
         FROM line_destinations
        ORDER BY updated_at DESC
        LIMIT 500`
    );
    return res.json({ ok: true, items: rows });
  } catch (e) {
    return res.json({ ok: false, items: [], error: String(e) });
  }
});

// GET /api/line/profile?type=user|group&id=...
router.get('/line/profile', async (req, res) => {
  const accessToken = tokenFrom(req);
  const { type, id } = req.query || {};

  if (!accessToken) return res.status(400).json({ error: 'LINE token required (x-access-token header or ENV)' });
  if (!type || !id) return res.status(400).json({ error: 'type and id required' });

  try {
    if (type === 'user') {
      const r = await getUserProfile(accessToken, id);
      const j = r.data || {};
      if (r.ok) return res.json({ displayName: j.displayName, pictureUrl: j.pictureUrl || '' });
      return res.status(r.status || 502).json({ error: j.message || 'profile user error' });
    }
    if (type === 'group') {
      const r = await getGroupSummary(accessToken, id);
      const j = r.data || {};
      if (r.ok) return res.json({ groupName: j.groupName || j.displayName, pictureUrl: j.pictureUrl || '' });
      return res.status(r.status || 502).json({ error: j.message || 'profile group error' });
    }
    return res.status(400).json({ error: 'type must be user|group' });
  } catch (e) {
    return res.status(502).json({ error: String(e) });
  }
});

// GET /api/line/botinfo
router.get('/line/botinfo', async (req, res) => {
  const accessToken = tokenFrom(req);
  if (!accessToken) return res.json({ ok: false, data: { error: 'no LINE token' } });

  try {
    const r = await getBotInfo(accessToken);
    if (r.ok) {
      const d = r.data || {};
      return res.json({ ok: true, data: { displayName: d.displayName, basicId: d.basicId, pictureUrl: d.pictureUrl } });
    }
    return res.json({ ok: false, data: r.data || { error: 'fetch botinfo failed' } });
  } catch (e) {
    return res.json({ ok: false, data: { error: String(e) } });
  }
});

module.exports = router;
