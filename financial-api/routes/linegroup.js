'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const router = express.Router();
const db = require('../db'); // mysql2.createPool (callback style)

// OPTIONAL: ถ้ามี JWT middleware ให้เปิดใช้
// const authenticateToken = require('../middleware/authenticateToken');

require('dotenv').config();

const BASE_URL = process.env.BASE_URL || ''; // ควรเป็น https://your-domain
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'line');
const LINE_TOKEN = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
const LINE_SECRET = (process.env.LINE_CHANNEL_SECRET || '').trim(); // สำหรับ verify webhook

// ensure upload dir
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

/* ---------------- Helper: promise query ---------------- */
function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, results, fields) => {
      if (err) return reject(err);
      resolve([results, fields]);
    });
  });
}

/* ---------------- fetch helper (node18+) ---------------- */
const _fetch = (...args) =>
  (global.fetch ? global.fetch(...args) : import('node-fetch').then(({ default: f }) => f(...args)));

const LINE_MAX_RETRIES = 5;
const LINE_DEFAULT_429_DELAY_MS = 1200;
const LINE_DEFAULT_5XX_DELAY_MS = 400;
const LINE_MAX_RETRY_DELAY_MS = 10000;

/* ---------------- Utils ---------------- */
function inferType(id = '') {
  const s = String(id || '');
  if (s.startsWith('C')) return 'group';
  if (s.startsWith('R')) return 'room';
  if (s.startsWith('U')) return 'user';
  return 'unknown';
}
function publicUrlFromName(name) {
  return BASE_URL
    ? `${BASE_URL.replace(/\/$/, '')}/uploads/line/${encodeURIComponent(name)}`
    : `/uploads/line/${encodeURIComponent(name)}`;
}
function localPathFromName(name) {
  return path.join(UPLOAD_DIR, name);
}

const MAX_BYTES = 20 * 1024 * 1024; // 20MB/ไฟล์

// รองรับสกุลไฟล์ยอดนิยม (รวม xlsx/docx/pptx/csv ฯลฯ)
const ALLOWED_MIME = new Set([
  // Images
  'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/heic',
  // Audio
  'audio/m4a', 'audio/x-m4a', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/aac',
  // Video
  'video/mp4', 'video/quicktime', 'video/mpeg',
  // Docs / archives
  'application/pdf', 'application/octet-stream',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel', // .xls
  'text/csv', // .csv
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  'application/zip'
]);

function extFromMime(mime = '') {
  const m = (mime || '').toLowerCase();
  if (m.includes('jpeg') || m.includes('jpg')) return '.jpg';
  if (m.includes('png')) return '.png';
  if (m.includes('gif')) return '.gif';
  if (m.includes('webp')) return '.webp';
  if (m.includes('heic')) return '.heic';
  if (m.includes('m4a') || m.includes('aac')) return '.m4a';
  if ((m.includes('mp3') || (m.includes('mpeg') && m.includes('audio')))) return '.mp3';
  if (m.includes('wav')) return '.wav';
  if (m.includes('mp4')) return '.mp4';
  if (m.includes('quicktime') || m.endsWith('/mov')) return '.mov';
  if (m.includes('pdf')) return '.pdf';
  if (m.includes('spreadsheetml.sheet')) return '.xlsx';
  if (m.includes('ms-excel')) return '.xls';
  if (m === 'text/csv') return '.csv';
  if (m.includes('wordprocessingml.document')) return '.docx';
  if (m.includes('presentationml.presentation')) return '.pptx';
  if (m === 'application/zip' || m.includes('zip')) return '.zip';
  return '.bin';
}

function kindFromMime(mime = '') {
  const m = (mime || '').toLowerCase();
  if (m.startsWith('image/')) return 'image';
  if (m.startsWith('audio/')) return 'audio';
  if (m.startsWith('video/')) return 'video';
  return 'file';
}

async function saveBufferToUploads(buf, mimeGuess = 'application/octet-stream') {
  if (!Buffer.isBuffer(buf)) return null;
  if (buf.length > MAX_BYTES) {
    console.warn('[LINE][saveBuffer] too large:', buf.length, 'bytes');
    return null;
  }
  const ext = extFromMime(mimeGuess);
  const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const full = localPathFromName(name);
  await fs.promises.writeFile(full, buf);
  const kind = kindFromMime(mimeGuess);
  return { file: full, url: publicUrlFromName(name), name, kind, size: buf.length, mime: mimeGuess, ext };
}

// dataURL → buffer (ใช้ฝั่งส่งออก)
async function saveDataUrl(dataUrl = '') {
  const m = /^data:(.+?);base64,(.+)$/.exec(dataUrl || '');
  if (!m) return null;
  const mime = m[1].toLowerCase();
  // ผ่อนปรน: ถ้า mime ไม่อยู่ใน allow ก็ยังยอมแต่ตีเป็น octet-stream
  const allow = ALLOWED_MIME.has(mime) ? mime : 'application/octet-stream';
  const buf = Buffer.from(m[2], 'base64');
  return saveBufferToUploads(buf, allow);
}

function sleep(ms = 0) {
  return new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));
}

function parseRetryAfter(headers) {
  if (!headers) return null;
  let raw;
  try {
    if (typeof headers.get === 'function') {
      raw = headers.get('retry-after');
    } else if (typeof headers === 'object') {
      raw = headers['retry-after'] || headers['Retry-After'];
    }
  } catch {
    raw = null;
  }
  if (!raw) return null;

  const asNumber = Number(raw);
  if (Number.isFinite(asNumber) && asNumber >= 0) {
    return Math.min(asNumber * 1000, LINE_MAX_RETRY_DELAY_MS);
  }

  const asDate = Date.parse(raw);
  if (!Number.isNaN(asDate)) {
    const delay = asDate - Date.now();
    if (delay > 0) return Math.min(delay, LINE_MAX_RETRY_DELAY_MS);
  }
  return null;
}

function computeRetryDelay({ status, attempt, headers }) {
  const headerDelay = parseRetryAfter(headers);
  if (headerDelay != null) return headerDelay;
  const base = status === 429 ? LINE_DEFAULT_429_DELAY_MS : LINE_DEFAULT_5XX_DELAY_MS;
  const backoff = base * Math.pow(2, Math.max(0, attempt - 1));
  return Math.min(backoff, LINE_MAX_RETRY_DELAY_MS);
}

/* ---------------- LINE API with light retry ---------------- */
async function lineAPI(endpoint, init = {}, attempt = 1) {
  const url = `https://api.line.me${endpoint}`;
  const r = await _fetch(url, {
    ...init,
    headers: {
      'Authorization': `Bearer ${LINE_TOKEN}`,
      ...(init.method && init.method.toUpperCase() !== 'GET' ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
      ...(init.headers || {}),
    },
  });
  const buf = Buffer.from(await r.arrayBuffer());
  const text = buf.toString('utf8');
  let body = text;
  try { body = JSON.parse(text); } catch { /* keep as text */ }

  if ((r.status === 429 || r.status >= 500) && attempt < LINE_MAX_RETRIES) {
    const delay = computeRetryDelay({ status: r.status, attempt, headers: r.headers });
    if (Number.isFinite(delay) && delay > 0) await sleep(delay);
    return lineAPI(endpoint, init, attempt + 1);
  }
  return { ok: r.ok, status: r.status, body, headers: r.headers, raw: buf };
}

/* ---------------- DB helpers ---------------- */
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

/* ---------------- Socket emit ---------------- */
function emitNewMessage(req, payload) {
  try {
    const io = req.app.get('io');
    if (!io) return;
    io.emit('new_message', payload);
  } catch { }
}

/* ---------------- Build LINE messages ---------------- */
// ตัดข้อความว่างทิ้ง (อย่าพุช {type:'text', text:''} เพราะ LINE จะ 400)
function buildMessages({ text, images = [], flex = null }) {
  const messages = [];
  if (text && text.trim()) messages.push({ type: 'text', text: text.trim() });
  for (const img of images) {
    messages.push({
      type: 'image',
      originalContentUrl: img.url, // ต้องเป็น HTTPS
      previewImageUrl: img.url,
    });
  }
  if (flex && typeof flex === 'object' && flex.contents) {
    const alt = String(flex.altText || '').slice(0, 400) || 'Notification';
    messages.push({ type: 'flex', altText: alt, contents: flex.contents });
  }
  const chunks = [];
  for (let i = 0; i < messages.length; i += 5) chunks.push(messages.slice(i, i + 5));
  return chunks;
}

/* ---------------- Flex helpers (ปุ่มดาวน์โหลดแบบมินิมอล) ---------------- */
function formatBytesToMB(bytes) {
  const n = Number(bytes) || 0;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function makeFileBubble({ name, url, kind, size }) {
  const fileName = String(name || '').slice(0, 120);
  const sizeLabel = (size != null) ? `ขนาดไฟล์: ${formatBytesToMB(size)}` : '';
  return {
    type: 'bubble',
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      paddingAll: '16px',
      contents: [
        { type: 'text', text: fileName, weight: 'bold', size: 'sm', wrap: true, color: '#111111' },
        ...(sizeLabel ? [{ type: 'text', text: sizeLabel, size: 'xs', color: '#8E8E93' }] : [])
      ]
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      paddingAll: '12px',
      contents: [
        { type: 'button', style: 'primary', height: 'sm', action: { type: 'uri', label: 'ดาวน์โหลด', uri: url } }
      ]
    }
  };
}

function makeFileCarousels(files) {
  const bubbles = files.map(f => makeFileBubble({
    name: f.originalName || f.name,
    url: f.url,
    kind: f.kind,
    size: f.size
  }));
  const carousels = [];
  for (let i = 0; i < bubbles.length; i += 10) {
    carousels.push({ type: 'carousel', contents: bubbles.slice(i, i + 10) });
  }
  return carousels;
}

/* ---------------- Token guard ---------------- */
function ensureLineToken(res) {
  if (!LINE_TOKEN) {
    res.status(500).json({ ok: false, error: 'LINE access token not configured on server (.env)' });
    return false;
  }
  return true;
}

/* ---------------- Webhook signature verify ---------------- */
function verifySignature(req) {
  try {
    if (!LINE_SECRET) return true; // dev: ข้ามถ้ายังไม่ตั้ง
    const sigHeader = String(req.headers['x-line-signature'] || '');

    // ต้องเป็น 'raw bytes' เท่านั้น
    const raw = Buffer.isBuffer(req.rawBody)
      ? req.rawBody
      : Buffer.from(req.rawBody || JSON.stringify(req.body || {}), 'utf8');

    const expected = crypto.createHmac('sha256', LINE_SECRET).update(raw).digest('base64');

    // เปรียบเทียบแบบ timing-safe
    const a = Buffer.from(sigHeader, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}


/* ========================== ROUTES ========================== */

// router.use(authenticateToken); // เปิดถ้าต้องการคุมสิทธิ์ทุก endpoint ภายใน

/** GET /api/linegroup/health */
router.get('/health', (_req, res) => res.json({ ok: true, service: 'linegroup', time: Date.now() }));

/** GET /api/linegroup/botinfo */
router.get('/botinfo', async (_req, res) => {
  if (!ensureLineToken(res)) return;
  try {
    const r = await lineAPI('/v2/bot/info', { method: 'GET' });
    if (!r.ok) return res.status(r.status).json({ ok: false, error: r.body?.message || 'LINE error', data: r.body });
    res.json({ ok: true, data: r.body });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

/** GET /api/linegroup/profile?type=user|group|room&id=... */
router.get('/profile', async (req, res) => {
  if (!ensureLineToken(res)) return;
  try {
    const { type, id } = req.query;
    if (!id) return res.status(400).json({ ok: false, error: 'id required' });
    const t = (type && ['user', 'group', 'room'].includes(type)) ? type : inferType(String(id));
    let endpoint = null;
    if (t === 'user') endpoint = `/v2/bot/profile/${id}`;
    else if (t === 'group') endpoint = `/v2/bot/group/${id}/summary`;
    else if (t === 'room') endpoint = `/v2/bot/room/${id}/summary`;
    else return res.status(400).json({ ok: false, error: 'invalid type' });

    const r = await lineAPI(endpoint, { method: 'GET' });
    if (!r.ok) return res.status(r.status).json({ ok: false, error: r.body?.message || 'LINE error', data: r.body });

    const name = r.body?.displayName || r.body?.groupName || r.body?.roomName || null;
    const pic = r.body?.pictureUrl || null;
    await upsertPeer(String(id), name, t, pic);
    res.json({ ok: true, ...r.body });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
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
    res.json({ ok: true, items: rows });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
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
        (
          SELECT
            CASE
              WHEN m.message_type='image' THEN '[รูปภาพ]'
              WHEN m.message_type='video' THEN '[วิดีโอ]'
              WHEN m.message_type='audio' THEN '[เสียง]'
              WHEN m.message_type='file'  THEN COALESCE(NULLIF(m.text,''),'[ไฟล์]')
              ELSE COALESCE(NULLIF(m.text,''),'(ไม่มีข้อความ)')
            END
          FROM line_group_messages m
         WHERE m.peer_id = p.id
         ORDER BY m.created_at_ms DESC
         LIMIT 1
        ) AS lastText,
        (SELECT m.created_at_ms FROM line_group_messages m WHERE m.peer_id = p.id ORDER BY m.created_at_ms DESC LIMIT 1) AS lastAt,
        (SELECT COUNT(*) FROM line_group_messages m WHERE m.peer_id = p.id AND m.dir='in' AND m.read_at IS NULL) AS unread
      FROM line_group_peers p
      ${unreadOnly ? 'HAVING unread > 0' : ''}
      ORDER BY lastAt DESC, p.updated_at DESC
      LIMIT 1000
    `
    );
    res.json({ ok: true, items: rows });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

/** GET /api/linegroup/unread (summary) or (?peerId=... returns messages) */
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
          (
            SELECT
              CASE
                WHEN m.message_type='image' THEN '[รูปภาพ]'
                WHEN m.message_type='video' THEN '[วิดีโอ]'
                WHEN m.message_type='audio' THEN '[เสียง]'
                WHEN m.message_type='file'  THEN COALESCE(NULLIF(m.text,''),'[ไฟล์]')
                ELSE COALESCE(NULLIF(m.text,''),'(ไม่มีข้อความ)')
              END
            FROM line_group_messages m
            WHERE m.peer_id = p.id
            ORDER BY m.created_at_ms DESC
            LIMIT 1
          ) AS lastText,
          (SELECT m.created_at_ms FROM line_group_messages m WHERE m.peer_id = p.id ORDER BY m.created_at_ms DESC LIMIT 1) AS lastAt,
          (SELECT COUNT(*) FROM line_group_messages m WHERE m.peer_id = p.id AND m.dir='in' AND m.read_at IS NULL) AS unread
        FROM line_group_peers p
        HAVING unread > 0
        ORDER BY lastAt DESC, p.updated_at DESC
        LIMIT ?
        `, [lim]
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
      `, [String(peerId), lim]
    );
    res.json({ ok: true, mode: 'messages', items: msgRows });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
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
    if (Number.isFinite(Number(upToMs))) { sql += ' AND created_at_ms <= ?'; params.push(Number(upToMs)); }
    const [result] = await query(sql, params);
    res.json({ ok: true, affected: result.affectedRows || 0 });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

/** DELETE /api/linegroup/peers/:id */
router.delete('/peers/:id', async (req, res) => {
  try {
    const id = String(req.params.id || '');
    if (!id) return res.status(400).json({ ok: false, error: 'peer id required' });
    const [result] = await query('DELETE FROM line_group_peers WHERE id = ? LIMIT 1', [id]);
    res.json({ ok: true, deleted: result.affectedRows || 0 });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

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
        LIMIT 5000`, [String(peerId)]
    );
    res.json({ ok: true, items: rows });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

/** GET /api/linegroup/search?q=...&peerId=optional&limit=200 */
router.get('/search', async (req, res) => {
  try {
    const q = (req.query.q || '').toString().trim();
    const peerId = (req.query.peerId || '').toString().trim();
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 1000);
    if (!q) return res.status(400).json({ ok: false, error: 'q required' });

    let sql = `
      SELECT id, peer_id AS peerId, dir, text, created_at_ms AS at, status,
             message_type AS messageType, file_path AS filePath
        FROM line_group_messages
       WHERE (text LIKE ? OR file_path LIKE ?)
    `;
    const params = [`%${q}%`, `%${q}%`];
    if (peerId) { sql += ` AND peer_id = ?`; params.push(peerId); }
    sql += ` ORDER BY created_at_ms DESC LIMIT ?`; params.push(limit);

    const [rows] = await query(sql, params);
    res.json({ ok: true, items: rows });
  } catch (e) { res.status(500).json({ ok: false, error: e.message }); }
});

/**
 * POST /api/linegroup/reply
 * Body: { peerId, text?, attachments?:[{kind,name,type,dataUrl}], flex?:{altText,contents} }
 */
router.post('/reply', async (req, res) => {
  if (!ensureLineToken(res)) return;
  try {
    const { peerId, text = '', attachments = [], flex = null } = req.body || {};
    if (!peerId) return res.status(400).json({ ok: false, error: 'peerId required' });

    // save files from dataURL
    const saved = [];
    for (const a of attachments || []) {
      if (!a?.dataUrl || typeof a.dataUrl !== 'string') continue;
      const s = await saveDataUrl(a.dataUrl);
      if (s) saved.push({ ...s, originalName: a.name || s.name });
    }
    const images = saved
      .filter(f => f.kind === 'image')
      .map(f => ({ url: f.url, name: f.originalName, size: f.size }));

    const others = saved
      .filter(f => f.kind !== 'image')
      .map(f => ({ url: f.url, name: f.originalName, kind: f.kind, size: f.size }));

    let finalText = String(text || '');

    // Flex ปุ่มไฟล์ (ใช้เมื่อ BASE_URL เป็น https)
    const canUseHttps = /^https:\/\//i.test(BASE_URL);
    let flexMessages = [];
    if (others.length && canUseHttps) {
      const carousels = makeFileCarousels(others);
      flexMessages = carousels.map(c => ({
        type: 'flex',
        altText: `ไฟล์แนบ ${others.length} รายการ`,
        contents: c,
      }));
    } else if (others.length && !canUseHttps) {
      // fallback เป็นลิงก์ข้อความ ถ้าไม่ใช่ https
      const links = others.map(f => `[ไฟล์] ${f.name} ${f.url}`).join('\n');
      finalText = finalText ? `${finalText}\n${links}` : links;
    }

    // --- สร้าง chunks: text+images แล้วต่อด้วย flexMessages ---
    const chunks = buildMessages({ text: finalText, images });
    for (const fx of flexMessages) chunks.push([fx]);

    // --- ยิงทุก chunk ---
    let ok = true, status = 200, lastBody = null;
    for (const msgs of chunks) {
      if (!msgs || msgs.length === 0) continue; // กันเคสว่าง
      const payload = { to: String(peerId), messages: msgs };
      const r = await lineAPI('/v2/bot/message/push', { method: 'POST', body: JSON.stringify(payload) });
      status = r.status; lastBody = r.body; if (!r.ok) { ok = false; break; }
    }

    const nowMs = Date.now();
    await upsertPeer(String(peerId), null, inferType(String(peerId)), null);

    // DB log - text (ถ้ามี)
    if (finalText) {
      await query(
        `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
         VALUES (?, 'out', ?, ?, ?, FROM_UNIXTIME(?/1000), 'text', NULL)`,
        [String(peerId), finalText, ok ? 'sent' : `err:${status}`, nowMs, nowMs]
      );
      emitNewMessage(req, {
        id: `out-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
        user_id: String(peerId),
        text: finalText,
        file_path: null,
        message_type: 'text',
        direction: 'out',
        timestamp: new Date(nowMs).toISOString(),
      });
    }

    // DB log - attachments (เขียน text ว่าง เพื่อให้ FE แสดงจาก attachments 100%)
    for (const f of saved) {
      await query(
        `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
         VALUES (?, 'out', '', ?, ?, FROM_UNIXTIME(?/1000), ?, ?)`,
        [
          String(peerId),
          ok ? 'sent' : `err:${status}`, nowMs, nowMs, f.kind,
          `/uploads/line/${encodeURIComponent(path.basename(f.file))}`,
        ]
      );
      emitNewMessage(req, {
        id: `out-file-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
        user_id: String(peerId),
        text: '',
        file_path: `/uploads/line/${encodeURIComponent(path.basename(f.file))}`,
        message_type: f.kind,
        direction: 'out',
        timestamp: new Date(nowMs).toISOString(),
      });
    }

    // DB log - flex (ที่มาจาก body.flex โดยตรง) — เก็บเป็น text สั้นๆ พอ
    if (flex && typeof flex === 'object') {
      const alt = String(flex.altText || 'flex').slice(0, 400);
      await query(
        `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
         VALUES (?, 'out', ?, ?, ?, FROM_UNIXTIME(?/1000), 'flex', NULL)`,
        [String(peerId), `[flex] ${alt}`, ok ? 'sent' : `err:${status}`, nowMs, nowMs]
      );
      emitNewMessage(req, {
        id: `out-flex-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
        user_id: String(peerId),
        text: `[flex] ${alt}`,
        file_path: null,
        message_type: 'flex',
        direction: 'out',
        timestamp: new Date(nowMs).toISOString(),
      });
    }

    if (!ok) return res.status(status).json({ ok: false, error: `LINE push failed (${status})`, data: lastBody });
    res.json({ ok: true });
  } catch (e) {
    console.error('reply error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/**
 * POST /api/linegroup/push
 * Body: { groupIds:[...], messageText?, notificationDisabled?, attachments?, flex? }
 */
router.post('/push', async (req, res) => {
  if (!ensureLineToken(res)) return;
  try {
    const { groupIds = [], messageText = '', notificationDisabled = false, attachments = [], flex = null } = req.body || {};
    const ids = Array.isArray(groupIds) ? groupIds.filter(Boolean) : [];
    if (!ids.length) return res.status(400).json({ ok: false, error: 'groupIds required' });

    const images = [];
    const others = [];
    for (const a of attachments || []) {
      const s = a?.dataUrl ? await saveDataUrl(a.dataUrl) : null;
      if (!s) continue;
      if (s.kind === 'image') images.push({ url: s.url, name: a.name || s.name, saved: s });
      else others.push({ url: s.url, name: a.name || s.name, saved: s, kind: s.kind });
    }

    const canUseHttps = /^https:\/\//i.test(BASE_URL);
    const results = [];
    for (const id of ids) {
      let finalText = String(messageText || '');
      let flexMessages = [];

      if (others.length && canUseHttps) {
        const carousels = makeFileCarousels(others.map(o => ({ ...o, originalName: o.name })));
        flexMessages = carousels.map(c => ({
          type: 'flex',
          altText: `ไฟล์แนบ ${others.length} รายการ`,
          contents: c,
        }));
      } else if (others.length && !canUseHttps) {
        const links = others.map(f => `[ไฟล์] ${f.name} ${f.url}`).join('\n');
        finalText = finalText ? `${finalText}\n${links}` : links;
      }

      const chunks = buildMessages({ text: finalText, images: images.map(i => ({ url: i.url })) });
      for (const fx of flexMessages) chunks.push([fx]);

      let allOk = true, lastStatus = 200, lastBody = null;
      for (const msgs of chunks) {
        if (!msgs || msgs.length === 0) continue;
        const payload = { to: String(id), messages: msgs, ...(notificationDisabled ? { notificationDisabled: true } : {}) };
        const r = await lineAPI('/v2/bot/message/push', { method: 'POST', body: JSON.stringify(payload) });
        lastStatus = r.status; lastBody = r.body; if (!r.ok) { allOk = false; break; }
      }

      const nowMs = Date.now();
      await upsertPeer(String(id), null, inferType(String(id)), null);

      if (finalText) {
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
           VALUES (?, 'out', ?, ?, ?, FROM_UNIXTIME(?/1000), 'text', NULL)`,
          [String(id), finalText, allOk ? 'sent' : `err:${lastStatus}`, nowMs, nowMs]
        );
        emitNewMessage(req, {
          id: `out-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
          user_id: String(id),
          text: finalText,
          file_path: null,
          message_type: 'text',
          direction: 'out',
          timestamp: new Date(nowMs).toISOString(),
        });
      }
      for (const { saved } of images) {
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
           VALUES (?, 'out', '', ?, ?, FROM_UNIXTIME(?/1000), 'image', ?)`,
          [String(id), allOk ? 'sent' : `err:${lastStatus}`, nowMs, `/uploads/line/${encodeURIComponent(path.basename(saved.file))}`]
        );
        emitNewMessage(req, {
          id: `out-img-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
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
           VALUES (?, 'out', '', ?, ?, FROM_UNIXTIME(?/1000), ?, ?)`,
          [String(id), allOk ? 'sent' : `err:${lastStatus}`, nowMs, f.kind,
          `/uploads/line/${encodeURIComponent(path.basename(f.saved.file))}`]
        );
        emitNewMessage(req, {
          id: `out-file-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
          user_id: String(id),
          text: '',
          file_path: `/uploads/line/${encodeURIComponent(path.basename(f.saved.file))}`,
          message_type: f.kind,
          direction: 'out',
          timestamp: new Date(nowMs).toISOString(),
        });
      }
      if (flex && typeof flex === 'object') {
        const alt = String(flex.altText || 'flex').slice(0, 400);
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
           VALUES (?, 'out', ?, ?, ?, FROM_UNIXTIME(?/1000), 'flex', NULL)`,
          [String(id), `[flex] ${alt}`, allOk ? 'sent' : `err:${lastStatus}`, nowMs, nowMs]
        );
        emitNewMessage(req, {
          id: `out-flex-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
          user_id: String(id),
          text: `[flex] ${alt}`,
          file_path: null,
          message_type: 'flex',
          direction: 'out',
          timestamp: new Date(nowMs).toISOString(),
        });
      }

      results.push({ id: String(id), ok: allOk, status: lastStatus, body: typeof lastBody === 'string' ? lastBody : JSON.stringify(lastBody || {}) });
    }
    res.json({ ok: true, results });
  } catch (e) {
    console.error('push error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/* ====================== LINE WEBHOOK ====================== */
/**
 * ตั้ง webhook URL: https://your-domain/api/linegroup/webhook
 * รองรับ message event: text, image, video, audio, file
 * - image/video/audio/file: ดาวน์โหลดผ่าน /v2/bot/message/{messageId}/content
 * - เซฟไฟล์ -> บันทึก DB -> emit 'new_message' เรียลไทม์
 *
 * หมายเหตุ: ต้องแน่ใจว่า app ใช้ bodyParser.raw() เก็บ rawBody เพื่อ verify ลายเซ็น (หรือเก็บเอง)
 */
/** LINE WEBHOOK (updated: support postback for reminder) */
router.post('/webhook', async (req, res) => {
  if (!ensureLineToken(res)) return;
  try {
    if (!verifySignature(req)) {
      return res.status(401).json({ ok: false, error: 'invalid signature' });
    }

    const HMAC_SECRET = (process.env.REMINDER_HMAC_SECRET || '').trim();
    const events = Array.isArray(req.body?.events) ? req.body.events : [];

    // helper to reply text
    async function replyText(replyToken, text) {
      const payload = { replyToken, messages: [{ type: 'text', text: String(text || '').slice(0, 5000) }] };
      const r = await lineAPI('/v2/bot/message/reply', { method: 'POST', body: JSON.stringify(payload) });
      return r;
    }
    function parseData(str='') {
      const p = new URLSearchParams(String(str || ''));
      const obj = {};
      for (const [k,v] of p.entries()) obj[k]=v;
      return obj;
    }
    function sign(data) { return crypto.createHmac('sha256', HMAC_SECRET).update(data).digest('hex'); }
    function timingSafeEq(a,b) {
      const A = Buffer.from(String(a||''),'utf8'); const B = Buffer.from(String(b||''),'utf8');
      return A.length===B.length && crypto.timingSafeEqual(A,B);
    }

    for (const ev of events) {
      // ===== message (ของเดิม) =====
      if (ev.type === 'message') {
        const src = ev.source || {};
        const message = ev.message || {};
        const peerId = src.groupId ? src.groupId : (src.roomId ? src.roomId : (src.userId ? src.userId : null));
        if (!peerId) continue;

        const t = inferType(peerId);
        await upsertPeer(peerId, null, t, null);

        let text = '';
        let msgTypeForDB = 'text';
        let filePath = null;

        if (message.type === 'text') {
          text = message.text || '';
          msgTypeForDB = 'text';
        } else if (['image','video','audio','file'].includes(message.type)) {
          const contentId = message.id;
          const r = await lineAPI(`/v2/bot/message/${contentId}/content`, { method: 'GET' });
          if (!r.ok) {
            console.warn('[LINE][content] download failed', r.status);
            text = `[${message.type}] (ดาวน์โหลดไม่สำเร็จ: ${r.status})`;
            msgTypeForDB = 'text';
          } else {
            let guessed = r.headers?.get?.('content-type') || '';
            if (!guessed) {
              if (message.type === 'image') guessed = 'image/jpeg';
              else if (message.type === 'video') guessed = 'video/mp4';
              else if (message.type === 'audio') guessed = 'audio/m4a';
              else guessed = 'application/octet-stream';
            }
            const saved = await saveBufferToUploads(r.raw, guessed);
            if (saved) {
              msgTypeForDB = saved.kind;
              filePath = `/uploads/line/${encodeURIComponent(path.basename(saved.file))}`;
              if (message.type === 'file') {
                text = message.fileName ? `${message.fileName}` : '';
              } else {
                text = '';
              }
            } else {
              text = `[${message.type}] (บันทึกไฟล์ไม่สำเร็จ)`;
              msgTypeForDB = 'text';
            }
          }
        } else {
          text = `[${message.type}]`;
          msgTypeForDB = 'text';
        }

        const nowMs = Date.now();
        await query(
          `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
           VALUES (?, 'in', ?, 'received', ?, FROM_UNIXTIME(?/1000), ?, ?)`,
          [peerId, text, nowMs, nowMs, msgTypeForDB, filePath]
        );
        emitNewMessage(req, {
          id: `in-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
          user_id: peerId, text, file_path: filePath, message_type: msgTypeForDB, direction: 'in',
          timestamp: new Date(nowMs).toISOString(),
        });
      }

      // ===== NEW: postback (Done/Snooze) =====
      else if (ev.type === 'postback') {
        try {
          if (!HMAC_SECRET) { await replyText(ev.replyToken, 'ระบบยังไม่ตั้งค่า REMINDER_HMAC_SECRET'); continue; }
          const data = parseData(ev.postback?.data || '');
          const a = data.a;            // done | snooze
          const id = Number(data.id);  // task id
          const exp = Number(data.exp);
          const days = data.days ? Number(data.days) : null;
          const sig = data.sig || '';

          if (!Number.isFinite(id) || !Number.isFinite(exp) || !sig) {
            await replyText(ev.replyToken, 'ลิงก์ไม่ถูกต้อง');
            continue;
          }
          if (Math.floor(Date.now()/1000) > exp) {
            await replyText(ev.replyToken, 'ลิงก์หมดอายุแล้ว');
            continue;
          }

          let base = null;
          if (a === 'done') base = `a=done&id=${id}&exp=${exp}`;
          else if (a === 'snooze' && Number.isFinite(days)) base = `a=snooze&id=${id}&days=${days}&exp=${exp}`;
          else { await replyText(ev.replyToken, 'คำสั่งไม่ถูกต้อง'); continue; }

          const expected = sign(base);
          if (!timingSafeEq(expected, sig)) {
            await replyText(ev.replyToken, 'ลายเซ็นไม่ถูกต้อง');
            continue;
          }

          if (a === 'done') {
            const [cur] = await query(`SELECT status FROM line_tasks WHERE id=? LIMIT 1`, [id]);
            if (!cur.length) { await replyText(ev.replyToken, 'ไม่พบนงานนี้แล้ว'); continue; }
            if (cur[0].status !== 'done') {
              await query(`UPDATE line_tasks SET status='done', done_at=NOW(), updated_at=NOW() WHERE id=? LIMIT 1`, [id]);
              await query(`INSERT INTO line_task_events (task_id,event_type,actor,meta,created_at) VALUES (?,?,?,?,NOW())`,
                [id, 'complete', ev.source?.userId || null, JSON.stringify({ via:'postback' })]);
            }
            await replyText(ev.replyToken, '✅ ปิดงานเรียบร้อย');
          } else if (a === 'snooze') {
            await query(`UPDATE line_tasks SET snooze_until = DATE_ADD(NOW(), INTERVAL ? DAY), updated_at=NOW() WHERE id=? LIMIT 1`, [days, id]);
            await query(`INSERT INTO line_task_events (task_id,event_type,actor,meta,created_at) VALUES (?,?,?,?,NOW())`,
              [id, 'snooze', ev.source?.userId || null, JSON.stringify({ days, via:'postback' })]);
            await replyText(ev.replyToken, `⏰ เลื่อนแจ้งเตือน ${days} วัน`);
          }
        } catch (err) {
          console.error('postback error:', err);
          // ป้องกันเงียบ: ตอบกลับเพื่อ UX ดี
          await replyText(ev.replyToken, 'เกิดข้อผิดพลาด โปรดลองอีกครั้ง');
        }
      }
    } // end for events

    res.json({ ok: true });
  } catch (e) {
    console.error('webhook error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

/* ---------------- Daily Report Flex (builder) ---------------- */
// color theme ตาม strength (low/mid/high)
function pickDailyColors(pct) {
  // pct: 0..100
  if (pct >= 66) {
    return { headerBg: "#A17DF5", barBg: "#7D51E4", trackBg: "#9FD8E36E" }; // high: purple
  } else if (pct >= 33) {
    return { headerBg: "#27ACB2", barBg: "#0D8186", trackBg: "#9FD8E36E" }; // mid: teal
  }
  return { headerBg: "#FF6B6E", barBg: "#DE5658", trackBg: "#FAD2A76E" };   // low: red
}

function mmToHHmm(mm) {
  const n = Math.max(0, Number(mm) || 0);
  const h = Math.floor(n / 60);
  const m = n % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function timeHHmm(s) {
  if (!s) return "-";
  try {
    const d = new Date(s);
    if (Number.isNaN(+d)) return "-";
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  } catch { return "-"; }
}

// --- config ---
const PREVIEW_MAX_CHARS = 20;        // จำกัดตัวอักษรต่อ 1 todo
const MAX_PREVIEW_LINES_DEFAULT = 8; // ไว้เป็น fallback เฉยๆ

const _seg = (typeof Intl !== 'undefined' && Intl.Segmenter)
  ? new Intl.Segmenter('th', { granularity: 'grapheme' })
  : null;

function graphemes(str = "") {
  if (_seg) return Array.from(_seg.segment(String(str)), s => s.segment);
  const m = String(str).match(/\P{Mark}\p{Mark}*/gu);
  return m || Array.from(String(str));
}

function truncateGrapheme(str = "", max = PREVIEW_MAX_CHARS) {
  const g = graphemes(str);
  if (g.length <= max) return str;
  return g.slice(0, max).join('') + '…';
}

/** แปลงข้อมูล preview lines จาก row */
function normalizePreviewLines(r, maxPreviewLines = 'all') {
  // รองรับหลายชื่อฟิลด์จาก BE/FE
  let raw = r?.desc_preview ?? r?.todo_titles ?? r?.todos_preview ?? r?.activities ?? [];
  if (!Array.isArray(raw)) {
    raw = String(raw || '')
      .split(/\r?\n|[,/]|;|•/g) // แยกด้วย newline/จุลภาค/สแลช/เซมิโคลอน/บูลเล็ต
      .map(s => s.trim())
      .filter(Boolean);
  }

  // ตัดความยาวแต่ละรายการให้เหลือ 20 ตัวอักษร (grapheme-safe) โดย "ไม่ลบซ้ำ"
  const trimmed = raw.map(s => truncateGrapheme(s, PREVIEW_MAX_CHARS)).filter(Boolean);

  // ถ้า maxPreviewLines = 'all' => แสดงครบทุกอัน
  if (maxPreviewLines === 'all' || maxPreviewLines === Infinity) return trimmed;

  // กรณีอยากจำกัดบรรทัดสูงสุด
  const targetN = trimmed.length;
  const limitN = Math.max(1, Math.min(Number(maxPreviewLines) || MAX_PREVIEW_LINES_DEFAULT, targetN));
  return trimmed.slice(0, limitN);
}

/* ==== เพิ่ม: บับเบิลสรุปหัวคารูเซล ==== */
function makeSummaryBubble({ date = null, totalUsers = 0, sumNetHHmm = "00:00" }) {
  const title = date ? `สรุปรายวัน (${date})` : `สรุปรายวัน`;
  return {
    type: "bubble",
    size: "mega",
    header: {
      type: "box",
      layout: "vertical",
      contents: [
        { type: "text", text: title, color: "#ffffff", size: "md", weight: "bold" },
        { type: "text", text: `รวม ${totalUsers} คน • net ${sumNetHHmm}`, color: "#ffffff", size: "xs", margin: "md" }
      ],
      backgroundColor: "#111827",
      paddingTop: "16px", paddingAll: "12px", paddingBottom: "16px"
    },
    body: {
      type: "box",
      layout: "vertical",
      contents: [
        {
          type: "box",
          layout: "horizontal",
          contents: [
            { type: "box", layout: "vertical", contents: [
              { type: "text", text: "รวมผู้ใช้", size: "xs", color: "#6B7280" },
              { type: "text", text: String(totalUsers), size: "xl", weight: "bold" }
            ], flex: 1 },
            { type: "box", layout: "vertical", contents: [
              { type: "text", text: "Net (ชั่วโมง:นาที)", size: "xs", color: "#6B7280" },
              { type: "text", text: sumNetHHmm, size: "xl", weight: "bold" }
            ], flex: 1 }
          ],
          spacing: "lg"
        }
      ],
      spacing: "md", paddingAll: "12px"
    },
    styles: { footer: { separator: false } }
  };
}

/**
 * สร้าง Flex carousel รายงานต่อผู้ใช้
 * opts: { maxPerCarousel=10, limit, sortKey, sortDir, date, includeHeader=true }
 */
function makeDailyReportCarousels(rows = [], opts = {}) {
  const maxPerCarousel = Math.max(1, Math.min(12, opts.maxPerCarousel || 10));
  const sortKey = opts.sortKey || "net_minutes";
  const sortDir = (opts.sortDir || "desc").toLowerCase() === "asc" ? "asc" : "desc";
  const limit = Number.isFinite(+opts.limit) ? Math.max(1, +opts.limit) : null;
  const includeHeader = opts.includeHeader !== false; // default true
  const date = opts.date || null;

  const safe = Array.isArray(rows) ? rows.slice() : [];
  safe.sort((a, b) => {
    const av = Number(a?.[sortKey] || 0);
    const bv = Number(b?.[sortKey] || 0);
    return sortDir === "asc" ? (av - bv) : (bv - av);
  });
  const list = limit ? safe.slice(0, limit) : safe;

  // --- summary ---
  const totalUsers = list.length;
  const sumNetMinutes = list.reduce((s, r) => s + (Number(r?.net_minutes || 0)), 0);
  const sumNetHHmm = mmToHHmm(sumNetMinutes);

  const maxNet = Math.max(1, ...list.map(r => Number(r?.net_minutes || 0)));

  // --- user bubbles ---
  const userBubbles = list.map((r) => {
    const username = truncateGrapheme(String(r.username || "-"), 20);

    let lines = normalizePreviewLines(r, 'all');
    if ((!lines || !lines.length) && (r.todos_count ?? 0) > 0) {
      lines = Array.from({ length: r.todos_count }, (_, i) => `งาน #${i + 1}`);
    }

    const todosShown = r.todos_count ?? r.todos ?? lines.length;
    const net = Number(r.net_minutes || 0);
    const pct = Math.max(0, Math.min(100, Math.round((net * 100) / maxNet)));
    const widthPct = Math.max(6, pct);
    const colors = pickDailyColors(pct);
    const firstHM = timeHHmm(r.first_start);
    const lastHM = timeHHmm(r.last_end);
    const headSmall = mmToHHmm(net);

    const bulletsText = lines.length ? `\n• ${lines.join('\n• ')}` : "";
    const bodyText = `todos : ${todosShown}  first: ${firstHM} • last: ${lastHM}${bulletsText}`;

    return {
      type: "bubble",
      size: "mega",
      header: {
        type: "box",
        layout: "vertical",
        contents: [
          { type: "text", text: username, color: "#ffffff", align: "start", size: "md", gravity: "center" },
          { type: "text", text: headSmall, color: "#ffffff", align: "start", size: "xs", gravity: "center", margin: "lg" },
          {
            type: "box",
            layout: "vertical",
            contents: [
              { type: "box", layout: "vertical", contents: [{ type: "filler" }], width: `${widthPct}%`, backgroundColor: colors.barBg, height: "6px" }
            ],
            backgroundColor: colors.trackBg, height: "6px", margin: "sm"
          }
        ],
        backgroundColor: colors.headerBg,
        paddingTop: "19px", paddingAll: "12px", paddingBottom: "16px"
      },
      body: {
        type: "box",
        layout: "vertical",
        contents: [
          { type: "box", layout: "horizontal", contents: [{ type: "text", text: bodyText, color: "#8C8C8C", size: "sm", wrap: true }], flex: 1 }
        ],
        spacing: "md", paddingAll: "12px"
      },
      styles: { footer: { separator: false } }
    };
  });

  const bubbles = includeHeader
    ? [ makeSummaryBubble({ date, totalUsers, sumNetHHmm }), ...userBubbles ]
    : userBubbles;

  const carousels = [];
  for (let i = 0; i < bubbles.length; i += maxPerCarousel) {
    carousels.push({ type: "carousel", contents: bubbles.slice(i, i + maxPerCarousel) });
  }

  // bubblesCount = เฉพาะรายผู้ใช้ (คงพฤติกรรมเดิม)
  return {
    carousels,
    bubblesCount: userBubbles.length,
    header: { totalUsers, sumNetMinutes, sumNetHHmm, date }
  };
}

/** POST /api/linegroup/flex/daily-report/build
 * Body: { date:"YYYY-MM-DD", rows:[{...}], limit?, sortKey?, sortDir? }
 * คืน { ok, date, bubbles, summary, carousels:[...] }
 */
router.post('/flex/daily-report/build', async (req, res) => {
  try {
    const { date, rows = [], limit, sortKey, sortDir } = req.body || {};
    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({ ok: false, error: 'rows required' });
    }
    const { carousels, bubblesCount, header } = makeDailyReportCarousels(
      rows,
      { limit, sortKey, sortDir, maxPreviewLines: 'all', date, includeHeader: true }
    );
    return res.json({
      ok: true,
      date: date || null,
      bubbles: bubblesCount,   // เฉพาะบับเบิลรายผู้ใช้
      summary: header,         // รวมคน/นาทีรวม/HH:mm
      carousels
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

/** POST /api/linegroup/flex/daily-report/push
 * Body: { groupIds:[], date:"YYYY-MM-DD", rows:[...], altText? }
 * ส่งหลายคารูเซลเป็นหลาย flex message ให้ครบ
 */
router.post('/flex/daily-report/push', async (req, res) => {
  if (!ensureLineToken(res)) return;
  try {
    const { groupIds = [], date, rows = [], altText } = req.body || {};
    const ids = Array.isArray(groupIds) ? groupIds.filter(Boolean) : [];
    if (!ids.length) return res.status(400).json({ ok: false, error: 'groupIds required' });
    if (!Array.isArray(rows) || rows.length === 0) return res.status(400).json({ ok: false, error: 'rows required' });

    const { carousels, bubblesCount, header } = makeDailyReportCarousels(
      rows,
      { maxPreviewLines: 'all', date, includeHeader: true }
    );

    const alt = String(
      altText || (header
        ? `สรุปรายวัน (${header.date || ''}) รวม ${header.totalUsers} คน — net ${header.sumNetHHmm}`
        : `สรุปรายวัน (${date || ''})`
      )
    ).slice(0, 400) || 'Daily Report';

    const results = [];
    for (const id of ids) {
      let allOk = true, lastStatus = 200, lastBody = null;

      // ส่งเป็นหลายข้อความ (แต่ละ carousel เป็น 1 flex message)
      for (let i = 0; i < carousels.length; i++) {
        const payload = {
          to: String(id),
          messages: [
            { type: 'flex', altText: `${alt}${carousels.length > 1 ? ` (${i + 1}/${carousels.length})` : ''}`, contents: carousels[i] }
          ]
        };
        const r = await lineAPI('/v2/bot/message/push', { method: 'POST', body: JSON.stringify(payload) });
        lastStatus = r.status; lastBody = r.body; if (!r.ok) { allOk = false; break; }
      }

      const nowMs = Date.now();
      await upsertPeer(String(id), null, inferType(String(id)), null);

      // เก็บล็อกแบบย่อใน line_group_messages (ชนิด flex)
      await query(
        `INSERT INTO line_group_messages (peer_id, dir, text, status, created_at_ms, created_at, message_type, file_path)
         VALUES (?, 'out', ?, ?, ?, FROM_UNIXTIME(?/1000), 'flex', NULL)`,
        [String(id),
         `[flex] Daily Report ${header?.date || date || ''} (${bubblesCount} users / ${carousels.length} carousels, net ${header?.sumNetHHmm || '00:00'})`,
         allOk ? 'sent' : `err:${lastStatus}`, nowMs, nowMs]
      );
      emitNewMessage(req, {
        id: `out-flex-${nowMs}-${Math.random().toString(36).slice(2, 8)}`,
        user_id: String(id),
        text: `[flex] Daily Report ${header?.date || date || ''} (${bubblesCount} users / ${carousels.length} carousels, net ${header?.sumNetHHmm || '00:00'})`,
        file_path: null,
        message_type: 'flex',
        direction: 'out',
        timestamp: new Date(nowMs).toISOString(),
      });

      results.push({ id: String(id), ok: allOk, status: lastStatus, body: typeof lastBody === 'string' ? lastBody : JSON.stringify(lastBody || {}) });
    }

    res.json({
      ok: true,
      date: header?.date || date || null,
      bubbles: bubblesCount,
      carousels: carousels.length,
      summary: header,
      results
    });
  } catch (e) {
    console.error('daily-report/push error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

module.exports = router;
