'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const db = require('../db'); // mysql2.createPool (callback style)

require('dotenv').config();

const BASE_URL = process.env.BASE_URL || '';
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'line');

// ensure upload dir
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// ------------------------------
// Helper: wrap callback pool → Promise
// ------------------------------
function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, results, fields) => {
      if (err) return reject(err);
      resolve([results, fields]);
    });
  });
}

// ------------------------------
// Helper: fetch (node18+ or node-fetch)
// ------------------------------
const _fetch = (...args) =>
  (global.fetch ? global.fetch(...args) : import('node-fetch').then(({ default: f }) => f(...args)));

// ------------------------------
// Utils
// ------------------------------
function getAccessToken(req) {
  return (req.headers['x-access-token'] || '').toString().trim();
}
function inferType(id = '') {
  if (String(id).startsWith('C')) return 'group';
  if (String(id).startsWith('U')) return 'user';
  return 'unknown';
}
async function lineAPI(token, endpoint, init = {}) {
  const url = `https://api.line.me${endpoint}`;
  const r = await _fetch(url, {
    ...init,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json; charset=utf-8',
      ...(init.headers || {}),
    },
  });
  const text = await r.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { ok: r.ok, status: r.status, body };
}

async function upsertPeer(peerId, label = null, type = null, pictureUrl = null) {
  const [rows] = await query('SELECT id FROM line_group_peers WHERE id = ? LIMIT 1', [peerId]);
  if (rows.length) {
    await query(
      `UPDATE line_group_peers
          SET label = COALESCE(NULLIF(?, ''), label),
              type  = COALESCE(?, type),
              picture_url = COALESCE(NULLIF(?, ''), picture_url),
              updated_at = NOW()
        WHERE id = ?`,
      [label, type, pictureUrl, peerId]
    );
  } else {
    await query(
      `INSERT INTO line_group_peers (id, label, type, picture_url, created_at, updated_at)
       VALUES (?, ?, ?, ?, NOW(), NOW())`,
      [peerId, label, type, pictureUrl]
    );
  }
}

// Save data URL image -> file, return public URL
function fromDataUrl(dataUrl = '') {
  // data:[<mediatype>][;base64],<data>
  const m = /^data:(.+?);base64,(.+)$/.exec(dataUrl);
  if (!m) return null;
  const mime = m[1];
  const b64 = m[2];
  const buf = Buffer.from(b64, 'base64');
  let ext = '.bin';
  if (mime.includes('jpeg') || mime.includes('jpg')) ext = '.jpg';
  else if (mime.includes('png')) ext = '.png';
  else if (mime.includes('gif')) ext = '.gif';
  else if (mime.includes('webp')) ext = '.webp';

  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const full = path.join(UPLOAD_DIR, name);
  fs.writeFileSync(full, buf);
  const publicUrl = BASE_URL
    ? `${BASE_URL.replace(/\/$/, '')}/uploads/line/${name}`
    : `/uploads/line/${name}`; // fallback (behind same host)
  return { file: full, url: publicUrl, mime, size: buf.length, name };
}

// Build LINE messages (text + images) and chunk into <=5 per push
function buildMessages({ text, images = [] }) {
  const messages = [];
  if (text && text.trim()) {
    messages.push({ type: 'text', text: text.trim() });
  }
  for (const img of images) {
    // LINE needs https originalContentUrl & previewImageUrl
    messages.push({
      type: 'image',
      originalContentUrl: img.url,
      previewImageUrl: img.url,
    });
  }
  // chunk into groups of 5
  const chunks = [];
  for (let i = 0; i < messages.length; i += 5) {
    chunks.push(messages.slice(i, i + 5));
  }
  // If nothing, send empty text to avoid 400
  if (chunks.length === 0) chunks.push([{ type: 'text', text: '' }]);
  return chunks;
}

// ------------------------------
// Routes
// Base mount expected: /api/linegroup
// ------------------------------

/**
 * GET /api/linegroup/health
 */
router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'linegroup', time: Date.now() });
});

/**
 * GET /api/linegroup/botinfo
 * Header: x-access-token: <LINE_CHANNEL_ACCESS_TOKEN>
 */
router.get('/botinfo', async (req, res) => {
  try {
    const token = getAccessToken(req);
    if (!token) return res.status(400).json({ ok: false, error: 'x-access-token required' });
    const r = await lineAPI(token, '/v2/bot/info', { method: 'GET' });
    if (!r.ok) return res.status(r.status).json({ ok: false, error: r.body?.message || 'LINE error', data: r.body });
    return res.json({ ok: true, data: r.body });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * GET /api/linegroup/profile?type=user|group&id=<peerId>
 * Header: x-access-token
 */
router.get('/profile', async (req, res) => {
  try {
    const token = getAccessToken(req);
    const { type, id } = req.query;
    if (!token || !id) return res.status(400).json({ ok: false, error: 'token + id required' });

    let endpoint = null;
    if (type === 'user') endpoint = `/v2/bot/profile/${id}`;
    else if (type === 'group') endpoint = `/v2/bot/group/${id}/summary`;
    else {
      const t = inferType(String(id));
      if (t === 'user') endpoint = `/v2/bot/profile/${id}`;
      else if (t === 'group') endpoint = `/v2/bot/group/${id}/summary`;
    }
    if (!endpoint) return res.status(400).json({ ok: false, error: 'invalid type' });

    const r = await lineAPI(token, endpoint, { method: 'GET' });
    if (!r.ok) return res.status(r.status).json({ ok: false, error: r.body?.message || 'LINE error', data: r.body });

    const name = r.body?.displayName || r.body?.groupName || null;
    const pic = r.body?.pictureUrl || null;
    await upsertPeer(String(id), name, inferType(String(id)), pic);

    return res.json({ ok: true, ...r.body });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * GET /api/linegroup/destinations
 * Returns recent peers
 */
router.get('/destinations', async (_req, res) => {
  try {
    const [rows] = await query(
      `SELECT id, label, type, picture_url AS pictureUrl
         FROM line_group_peers
     ORDER BY updated_at DESC
        LIMIT 1000`
    );
    return res.json({ ok: true, items: rows });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * GET /api/linegroup/inbox
 * Summaries of last message per peer + unread count
 */
router.get('/inbox', async (_req, res) => {
  try {
    const [rows] = await query(`
      SELECT
        p.id AS peerId,
        COALESCE(NULLIF(p.label, ''), p.id) AS label,
        p.type,
        p.picture_url AS pictureUrl,
        (SELECT m.text FROM line_group_messages m WHERE m.peer_id = p.id ORDER BY m.created_at_ms DESC LIMIT 1) AS lastText,
        (SELECT m.created_at_ms FROM line_group_messages m WHERE m.peer_id = p.id ORDER BY m.created_at_ms DESC LIMIT 1) AS lastAt,
        (SELECT COUNT(*) FROM line_group_messages m WHERE m.peer_id = p.id AND m.dir='in' AND m.read_at IS NULL) AS unread
      FROM line_group_peers p
      ORDER BY lastAt DESC, p.updated_at DESC
      LIMIT 1000
    `);
    return res.json({ ok: true, items: rows });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * GET /api/linegroup/unread
 * Query:
 *   - peerId (optional): ถ้าส่งมา จะคืนเฉพาะข้อความที่ยังไม่อ่านของ peer นั้น
 *   - limit (optional, default 200): จำกัดจำนวนผลลัพธ์
 *
 * ใช้สองโหมด:
 *   1) ไม่ส่ง peerId -> list peer summary เฉพาะที่มี unread > 0 (เหมือน inbox แต่กรอง)
 *   2) ส่ง peerId -> คืนรายการข้อความที่ยังไม่อ่านของ peer นั้น (dir='in' AND read_at IS NULL)
 */
router.get('/unread', async (req, res) => {
  try {
    const { peerId, limit } = req.query;
    const lim = Math.max(1, Math.min(5000, Number(limit) || 200));

    if (!peerId) {
      const [rows] = await query(
        `
        SELECT
          p.id AS peerId,
          COALESCE(NULLIF(p.label, ''), p.id) AS label,
          p.type,
          p.picture_url AS pictureUrl,
          (SELECT m.text FROM line_group_messages m WHERE m.peer_id = p.id ORDER BY m.created_at_ms DESC LIMIT 1) AS lastText,
          (SELECT m.created_at_ms FROM line_group_messages m WHERE m.peer_id = p.id ORDER BY m.created_at_ms DESC LIMIT 1) AS lastAt,
          (SELECT COUNT(*) FROM line_group_messages m WHERE m.peer_id = p.id AND m.dir='in' AND m.read_at IS NULL) AS unread
        FROM line_group_peers p
        HAVING unread > 0
        ORDER BY lastAt DESC, p.updated_at DESC
        LIMIT ?
        `,
        [lim]
      );
      return res.json({ ok: true, mode: 'summary', items: rows });
    }

    // peer mode -> list unread messages
    const [msgRows] = await query(
      `
      SELECT id, peer_id AS peerId, dir, text, status, created_at_ms AS at, read_at
      FROM line_group_messages
      WHERE peer_id = ? AND dir = 'in' AND read_at IS NULL
      ORDER BY created_at_ms ASC
      LIMIT ?
      `,
      [String(peerId), lim]
    );
    return res.json({ ok: true, mode: 'messages', items: msgRows });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * PATCH /api/linegroup/mark-read
 * Body: { peerId: string, upToMs?: number }
 * - มาร์คอ่านข้อความขาเข้า (dir='in') ของ peer ที่ read_at IS NULL
 * - ถ้าใส่ upToMs จะมาร์คเฉพาะข้อความที่ created_at_ms <= upToMs
 * Returns: { ok:true, affected }
 */
router.patch('/mark-read', async (req, res) => {
  try {
    const { peerId, upToMs } = req.body || {};
    if (!peerId) return res.status(400).json({ ok: false, error: 'peerId required' });

    let sql = `
      UPDATE line_group_messages
         SET read_at = NOW()
       WHERE peer_id = ? AND dir = 'in' AND read_at IS NULL
    `;
    const params = [String(peerId)];
    if (Number.isFinite(Number(upToMs))) {
      sql += ' AND created_at_ms <= ?';
      params.push(Number(upToMs));
    }

    const [result] = await query(sql, params);
    return res.json({ ok: true, affected: result.affectedRows || 0 });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * DELETE /api/linegroup/peer/:id
 * ลบ peer ออกจากระบบ (messages จะถูกลบ cascade)
 * Returns: { ok:true, deleted:1|0 }
 */
router.delete('/peer/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '');
    if (!id) return res.status(400).json({ ok: false, error: 'peer id required' });

    const [result] = await query('DELETE FROM line_group_peers WHERE id = ? LIMIT 1', [id]);
    return res.json({ ok: true, deleted: result.affectedRows || 0 });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * GET /api/linegroup/thread?peerId=Cxxxx|Uxxxx
 */
router.get('/thread', async (req, res) => {
  try {
    const { peerId } = req.query;
    if (!peerId) return res.status(400).json({ ok: false, error: 'peerId required' });
    const [rows] = await query(
      `SELECT id, peer_id AS peerId, dir, text, created_at_ms AS at, status, read_at
         FROM line_group_messages
        WHERE peer_id = ?
     ORDER BY created_at_ms ASC
        LIMIT 2000`,
      [String(peerId)]
    );
    return res.json({ ok: true, items: rows });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * POST /api/linegroup/reply
 * Header: x-access-token
 * Body: { peerId, text }
 */
router.post('/reply', async (req, res) => {
  try {
    const token = getAccessToken(req);
    const { peerId, text } = req.body || {};
    if (!token || !peerId || !text) {
      return res.status(400).json({ ok: false, error: 'peerId + text + x-access-token required' });
    }

    const chunks = buildMessages({ text: String(text), images: [] });
    let ok = true;
    let status = 200;
    for (const msgs of chunks) {
      const payload = { to: String(peerId), messages: msgs };
      const r = await lineAPI(token, '/v2/bot/message/push', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!r.ok) { ok = false; status = r.status; break; }
    }

    const nowMs = Date.now();
    await upsertPeer(String(peerId), null, inferType(String(peerId)), null);
    await query(
      `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at)
       VALUES (?, 'out', ?, ?, ?, NOW())`,
      [String(peerId), String(text), ok ? 'sent' : `err:${status}`, nowMs]
    );

    if (!ok) return res.status(status).json({ ok: false, error: `LINE push failed (${status})` });
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * POST /api/linegroup/push
 * Body:
 * {
 *   accessToken: "...",                // ถ้าไม่ส่ง ให้ใช้ header x-access-token
 *   groupIds: ["Cxxxx", "Uxxxx", ...],
 *   messageText: "string",
 *   notificationDisabled: boolean,
 *   attachments: [{ kind:"image", name, type, dataUrl }, ...] // optional
 * }
 * Returns: { ok:true, results:[{id, ok, status, body}] }
 */
router.post('/push', async (req, res) => {
  try {
    const headerToken = getAccessToken(req);
    const {
      accessToken,
      groupIds = [],
      messageText = '',
      notificationDisabled = false,
      attachments = [],
    } = req.body || {};

    const token = (accessToken || headerToken || '').trim();
    if (!token) return res.status(400).json({ ok: false, error: 'access token required' });

    const ids = Array.isArray(groupIds) ? groupIds.filter(Boolean) : [];
    if (!ids.length) return res.status(400).json({ ok: false, error: 'groupIds required' });

    // Save images (data URLs) -> public URLs
    const images = [];
    for (const a of attachments || []) {
      if (a?.kind !== 'image' || typeof a?.dataUrl !== 'string') continue;
      const saved = fromDataUrl(a.dataUrl);
      if (saved?.url) images.push({ url: saved.url, name: saved.name });
    }

    const results = [];
    for (const id of ids) {
      const chunks = buildMessages({ text: String(messageText || ''), images });
      let allOk = true;
      let lastStatus = 200;
      let lastBody = null;

      for (const msgs of chunks) {
        const payload = {
          to: String(id),
          messages: msgs,
          ...(notificationDisabled ? { notificationDisabled: true } : {}),
        };
        const r = await lineAPI(token, '/v2/bot/message/push', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        lastStatus = r.status;
        lastBody = r.body;
        if (!r.ok) { allOk = false; break; }
      }

      // upsert + log message rows
      const nowMs = Date.now();
      await upsertPeer(String(id), null, inferType(String(id)), null);
      // store text
      if (String(messageText || '').trim()) {
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at)
           VALUES (?, 'out', ?, ?, ?, NOW())`,
          [String(id), String(messageText || ''), allOk ? 'sent' : `err:${lastStatus}`, nowMs]
        );
      }
      // store each image as a separate row (text note)
      for (const img of images) {
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at)
           VALUES (?, 'out', ?, ?, ?, NOW())`,
          [String(id), `[image] ${img.name}`, allOk ? 'sent' : `err:${lastStatus}`, nowMs]
        );
      }

      results.push({
        id: String(id),
        ok: allOk,
        status: lastStatus,
        body: typeof lastBody === 'string' ? lastBody : JSON.stringify(lastBody || {}),
      });
    }

    return res.json({ ok: true, results });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

module.exports = router;
