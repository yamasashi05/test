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
  const hdr  = (req.headers['x-access-token'] || '').toString().trim();
  const body = (req.body?.accessToken || '').toString().trim();
  const q    = (req.query?.accessToken || '').toString().trim();
  const env  = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').toString().trim();
  return hdr || body || q || env;    // ใช้อะไรได้ก่อนก็ใช้ก่อน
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

// Save data URL -> file, return public URL + kind by mime
function saveDataUrl(dataUrl = '') {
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
  else if (mime.includes('m4a')) ext = '.m4a';
  else if (mime.includes('mp3')) ext = '.mp3';
  else if (mime.includes('wav')) ext = '.wav';
  else if (mime.includes('pdf')) ext = '.pdf';

  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const full = path.join(UPLOAD_DIR, name);
  fs.writeFileSync(full, buf);
  const publicUrl = BASE_URL
    ? `${BASE_URL.replace(/\/$/, '')}/uploads/line/${encodeURIComponent(name)}`
    : `/uploads/line/${encodeURIComponent(name)}`;

  const kind = mime.startsWith('image/')
    ? 'image'
    : mime.startsWith('audio/')
    ? 'audio'
    : 'file';

  return { file: full, url: publicUrl, mime, size: buf.length, name, kind, ext };
}

// Build LINE messages (text + images) and chunk into <=5 per push
function buildMessages({ text, images = [] }) {
  const messages = [];
  if (text && text.trim()) {
    messages.push({ type: 'text', text: text.trim() });
  }
  for (const img of images) {
    messages.push({
      type: 'image',
      originalContentUrl: img.url,   // ต้องเป็น https
      previewImageUrl: img.url,
    });
  }
  // chunk into groups of 5
  const chunks = [];
  for (let i = 0; i < messages.length; i += 5) {
    chunks.push(messages.slice(i, i + 5));
  }
  if (chunks.length === 0) chunks.push([{ type: 'text', text: '' }]);
  return chunks;
}

// emit Socket.IO helper (payload compatible กับระบบเดิม)
function emitNewMessage(req, payload) {
  try {
    const io = req.app.get('io');
    if (!io) return;
    io.emit('new_message', payload);
  } catch {}
}

// ------------------------------
// Routes (mount: /api/linegroup)
// ------------------------------

/** GET /api/linegroup/health */
router.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'linegroup', time: Date.now() });
});

/** GET /api/linegroup/botinfo */
router.get('/botinfo', async (req, res) => {
  try {
    const token = getAccessToken(req);
    if (!token) return res.status(500).json({ ok: false, error: 'LINE access token not configured on server (.env)' });

    const r = await lineAPI(token, '/v2/bot/info', { method: 'GET' });
    if (!r.ok) return res.status(r.status).json({ ok: false, error: r.body?.message || 'LINE error', data: r.body });
    return res.json({ ok: true, data: r.body });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/** GET /api/linegroup/profile?type=user|group&id=... */
router.get('/profile', async (req, res) => {
  try {
    const token = getAccessToken(req);
    const { type, id } = req.query;
    if (!id)  return res.status(400).json({ ok: false, error: 'id required' });
    if (!token) return res.status(500).json({ ok: false, error: 'LINE access token not configured on server (.env)' });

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

/** GET /api/linegroup/destinations */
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

/** GET /api/linegroup/inbox (?unreadOnly=1) */
router.get('/inbox', async (req, res) => {
  try {
    const unreadOnly = String(req.query.unreadOnly || '') === '1';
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
      ${unreadOnly ? 'HAVING unread > 0' : ''}
      ORDER BY lastAt DESC, p.updated_at DESC
      LIMIT 1000
    `
    );
    return res.json({ ok: true, items: rows });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/** GET /api/linegroup/unread */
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

    const [msgRows] = await query(
      `
      SELECT id, peer_id AS peerId, dir, text, status, created_at_ms AS at, read_at, message_type AS messageType, file_path AS filePath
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

/** PATCH /api/linegroup/mark-read */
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

/** DELETE /api/linegroup/peer/:id (เดิม) + /api/linegroup/peers/:id (ใหม่ให้เข้ากับ UI) */
async function deletePeerHandler(req, res) {
  try {
    const id = String(req.params.id || '');
    if (!id) return res.status(400).json({ ok: false, error: 'peer id required' });

    const [result] = await query('DELETE FROM line_group_peers WHERE id = ? LIMIT 1', [id]);
    return res.json({ ok: true, deleted: result.affectedRows || 0 });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
}
router.delete('/peer/:id', deletePeerHandler);   // backward-compatible
router.delete('/peers/:id', deletePeerHandler);  // for new UI

/** GET /api/linegroup/thread?peerId=... */
router.get('/thread', async (req, res) => {
  try {
    const { peerId } = req.query;
    if (!peerId) return res.status(400).json({ ok: false, error: 'peerId required' });
    const [rows] = await query(
      `SELECT id, peer_id AS peerId, dir, text, created_at_ms AS at, status, read_at,
              message_type AS messageType, file_path AS filePath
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
 * Body:
 * {
 *   peerId: "Cxxxx|Uxxxx",
 *   text: "ข้อความ",
 *   attachments: [{ kind:"image|audio|file", name, type, dataUrl }]
 * }
 * - ภาพจะส่งเป็น image message จริง
 * - audio/ไฟล์ ออกเป็นลิงก์ข้อความ (LINE ไม่รองรับ push file ตรง ๆ)
 */
router.post('/reply', async (req, res) => {
  try {
    const token = getAccessToken(req);
    const { peerId, text = '', attachments = [] } = req.body || {};
    if (!peerId) return res.status(400).json({ ok: false, error: 'peerId required' });
    if (!token) return res.status(500).json({ ok: false, error: 'LINE access token not configured on server (.env)' });

    // save attachments
    const savedFiles = [];
    for (const a of attachments || []) {
      if (!a?.dataUrl || typeof a.dataUrl !== 'string') continue;
      const saved = saveDataUrl(a.dataUrl);
      if (saved) savedFiles.push({ ...saved, originalName: a.name || saved.name, kind: a.kind || saved.kind });
    }

    // split: images for LINE image message, others -> turn to text links
    const images = savedFiles.filter((f) => f.kind === 'image').map((f) => ({ url: f.url, name: f.originalName }));
    const others = savedFiles.filter((f) => f.kind !== 'image');

    let finalText = String(text || '');
    if (others.length) {
      const links = others.map((f) => `${f.kind === 'audio' ? '[เสียง]' : '[ไฟล์]'} ${f.originalName} ${f.url}`).join('\n');
      finalText = finalText ? `${finalText}\n${links}` : links;
    }

    // push to LINE
    const chunks = buildMessages({ text: finalText, images });
    let ok = true, status = 200, lastBody = null;
    for (const msgs of chunks) {
      const payload = { to: String(peerId), messages: msgs };
      const r = await lineAPI(token, '/v2/bot/message/push', { method: 'POST', body: JSON.stringify(payload) });
      status = r.status;
      lastBody = r.body;
      if (!r.ok) { ok = false; break; }
    }

    // log to DB (outgoing)
    const nowMs = Date.now();
    await upsertPeer(String(peerId), null, inferType(String(peerId)), null);

    // main text row (ถ้ามี)
    if (finalText) {
      await query(
        `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
         VALUES (?, 'out', ?, ?, ?, NOW(), 'text', NULL)`,
        [String(peerId), finalText, ok ? 'sent' : `err:${status}`, nowMs]
      );

      // realtime emit
      emitNewMessage(req, {
        id: `out-${nowMs}-${Math.random().toString(36).slice(2,8)}`,
        user_id: String(peerId),
        text: finalText,
        file_path: null,
        message_type: 'text',
        direction: 'out',
        timestamp: new Date(nowMs).toISOString(),
      });
    }

    // each saved file -> one DB row + emit
    for (const f of savedFiles) {
      await query(
        `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
         VALUES (?, 'out', ?, ?, ?, NOW(), ?, ?)`,
        [
          String(peerId),
          f.kind === 'image' ? `[image] ${f.originalName}` :
          f.kind === 'audio' ? `[audio] ${f.originalName}` :
                               `[file] ${f.originalName}`,
          ok ? 'sent' : `err:${status}`,
          nowMs,
          f.kind,
          `/uploads/line/${encodeURIComponent(path.basename(f.file))}`,
        ]
      );

      emitNewMessage(req, {
        id: `out-file-${nowMs}-${Math.random().toString(36).slice(2,8)}`,
        user_id: String(peerId),
        text: f.kind === 'image' ? '' : `${f.originalName}`,
        file_path: `/uploads/line/${encodeURIComponent(path.basename(f.file))}`,
        message_type: f.kind,
        direction: 'out',
        timestamp: new Date(nowMs).toISOString(),
      });
    }

    if (!ok) return res.status(status).json({ ok: false, error: `LINE push failed (${status})`, data: lastBody });
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * POST /api/linegroup/push
 * Body:
 * {
 *   groupIds: ["Cxxxx","Uxxxx"],
 *   messageText: "string",
 *   notificationDisabled: boolean,
 *   attachments: [{ kind:"image", name, type, dataUrl }, ...]
 * }
 * Returns: { ok:true, results:[{id, ok, status, body}] }
 */
router.post('/push', async (req, res) => {
  try {
    const token = getAccessToken(req);
    const {
      groupIds = [],
      messageText = '',
      notificationDisabled = false,
      attachments = [],
    } = req.body || {};

    if (!token) return res.status(500).json({ ok: false, error: 'LINE access token not configured on server (.env)' });

    const ids = Array.isArray(groupIds) ? groupIds.filter(Boolean) : [];
    if (!ids.length) return res.status(400).json({ ok: false, error: 'groupIds required' });

    // Save image attachments (push API รองรับเฉพาะ image)
    const images = [];
    const others = []; // เก็บไฟล์ที่ไม่ใช่ภาพเพื่อพ่วงเป็นลิงก์ข้อความ
    for (const a of attachments || []) {
      const saved = a?.dataUrl ? saveDataUrl(a.dataUrl) : null;
      if (!saved) continue;
      if (saved.kind === 'image') images.push({ url: saved.url, name: a.name || saved.name, saved });
      else others.push({ url: saved.url, name: a.name || saved.name, saved, kind: saved.kind });
    }

    const results = [];
    for (const id of ids) {
      // ประกอบข้อความสุดท้าย (ถ้ามีไฟล์อื่นให้พ่วงลิงก์ลงไป)
      let finalText = String(messageText || '');
      if (others.length) {
        const links = others.map(f => `${f.kind === 'audio' ? '[เสียง]' : '[ไฟล์]'} ${f.name} ${f.url}`).join('\n');
        finalText = finalText ? `${finalText}\n${links}` : links;
      }

      const chunks = buildMessages({ text: finalText, images: images.map(i => ({ url: i.url })) });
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

      if (finalText) {
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
           VALUES (?, 'out', ?, ?, ?, NOW(), 'text', NULL)`,
          [String(id), finalText, allOk ? 'sent' : `err:${lastStatus}`, nowMs]
        );
        emitNewMessage(req, {
          id: `out-${nowMs}-${Math.random().toString(36).slice(2,8)}`,
          user_id: String(id),
          text: finalText,
          file_path: null,
          message_type: 'text',
          direction: 'out',
          timestamp: new Date(nowMs).toISOString(),
        });
      }

      // image/file rows
      for (const { saved, name } of images) {
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
           VALUES (?, 'out', ?, ?, ?, NOW(), 'image', ?)`,
          [String(id), `[image] ${name}`, allOk ? 'sent' : `err:${lastStatus}`, nowMs, `/uploads/line/${encodeURIComponent(path.basename(saved.file))}`]
        );
        emitNewMessage(req, {
          id: `out-img-${nowMs}-${Math.random().toString(36).slice(2,8)}`,
          user_id: String(id),
          text: '',
          file_path: `/uploads/line/${encodeURIComponent(path.basename(saved.file))}`,
          message_type: 'image',
          direction: 'out',
          timestamp: new Date(nowMs).toISOString(),
        });
      }
      for (const f of others) {
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
           VALUES (?, 'out', ?, ?, ?, NOW(), ?, ?)`,
          [
            String(id),
            f.kind === 'audio' ? `[audio] ${f.name}` : `[file] ${f.name}`,
            allOk ? 'sent' : `err:${lastStatus}`,
            nowMs,
            f.kind,
            `/uploads/line/${encodeURIComponent(path.basename(f.saved.file))}`,
          ]
        );
        emitNewMessage(req, {
          id: `out-file-${nowMs}-${Math.random().toString(36).slice(2,8)}`,
          user_id: String(id),
          text: f.name,
          file_path: `/uploads/line/${encodeURIComponent(path.basename(f.saved.file))}`,
          message_type: f.kind,
          direction: 'out',
          timestamp: new Date(nowMs).toISOString(),
        });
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
