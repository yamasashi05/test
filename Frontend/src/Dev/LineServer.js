// server.js
// ngrok http 5174
// {Forwarding}/line/webhook

import express from "express";
import cors from "cors";

const app = express();
app.use(
  cors({
    origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/],
    credentials: false,
  })
);
app.use(express.json({ limit: "10mb" }));

// ===== Config =====
const LINE_TOKEN =
  process.env.LINE_TOKEN || "REPLACE_ME_CHANNEL_ACCESS_TOKEN"; // ใส่จาก ENV เวลาใช้งานจริง
const PORT = process.env.PORT || 5174;

// ===== In-memory stores =====
/** Map<string, { id, type:'group'|'user', label?, pictureUrl?, updatedAt }> */
const DESTS = new Map();
/** กล่องข้อความดิบ */
const MESSAGES = [];
const MAX_MESSAGES = 5000;
/** watermark ข้อความที่อ่านแล้วต่อ peer */
const READ_WM = new Map(); // Map<peerId, number>

// ===== Helpers =====
const idType = (id = "") =>
  id.startsWith("C") ? "group" : id.startsWith("U") ? "user" : "unknown";

const upsertDest = (entry) => {
  const old = DESTS.get(entry.id);
  const next = { ...old, ...entry, updatedAt: Date.now() };
  DESTS.set(entry.id, next);
  return next;
};

const clampMessages = () => {
  if (MESSAGES.length > MAX_MESSAGES) {
    MESSAGES.splice(0, MESSAGES.length - MAX_MESSAGES);
  }
};
const addMessage = (m) => {
  MESSAGES.push(m);
  clampMessages();
};

async function fetchProfileViaLine({ id, type, groupId, roomId }) {
  const headers = { Authorization: `Bearer ${LINE_TOKEN}` };

  if (type === "group") {
    const r = await fetch(`https://api.line.me/v2/bot/group/${id}/summary`, {
      headers,
    });
    if (!r.ok) throw new Error(`group summary HTTP ${r.status}`);
    const j = await r.json();
    return { label: j.groupName, pictureUrl: j.pictureUrl || "" };
  }

  if (type === "user") {
    if (groupId) {
      const r = await fetch(
        `https://api.line.me/v2/bot/group/${groupId}/member/${id}`,
        { headers }
      );
      if (r.ok) {
        const j = await r.json();
        return { label: j.displayName, pictureUrl: j.pictureUrl || "" };
      }
    } else if (roomId) {
      const r = await fetch(
        `https://api.line.me/v2/bot/room/${roomId}/member/${id}`,
        { headers }
      );
      if (r.ok) {
        const j = await r.json();
        return { label: j.displayName, pictureUrl: j.pictureUrl || "" };
      }
    }
    const r = await fetch(`https://api.line.me/v2/bot/profile/${id}`, {
      headers,
    });
    if (!r.ok) throw new Error(`user profile HTTP ${r.status}`);
    const j = await r.json();
    return { label: j.displayName, pictureUrl: j.pictureUrl || "" };
  }
  return {};
}

// ===== Webhook verify =====
app.get("/line/webhook", (_req, res) => res.status(200).send("OK"));
app.use("/line/webhook", (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") return res.status(200).send("OK");
  if (req.method === "POST") return next();
  res.set("Allow", "GET, HEAD, POST");
  return res.status(405).send("Method Not Allowed");
});

// ===== LINE Webhook =====
app.post("/line/webhook", async (req, res) => {
  try {
    const events = Array.isArray(req.body?.events) ? req.body.events : [];

    for (const ev of events) {
      const ts = typeof ev.timestamp === "number" ? ev.timestamp : Date.now();
      const src = ev?.source || {};
      const groupId = src.groupId || null;
      const roomId = src.roomId || null;
      const userId = src.userId || null;

      // upsert destinations
      if (groupId) {
        upsertDest({ id: groupId, type: "group" });
        try {
          const { label, pictureUrl } = await fetchProfileViaLine({
            id: groupId,
            type: "group",
          });
          upsertDest({ id: groupId, type: "group", label, pictureUrl });
        } catch {}
      }
      if (userId) {
        upsertDest({ id: userId, type: "user" });
        try {
          const { label, pictureUrl } = await fetchProfileViaLine({
            id: userId,
            type: "user",
            groupId,
            roomId,
          });
          upsertDest({ id: userId, type: "user", label, pictureUrl });
        } catch {}
      }

      // บันทึกข้อความขาเข้า
      if (ev.type === "message" && ev.message) {
        const m = ev.message;
        const destId = groupId || roomId || userId || "";
        const toType = groupId ? "group" : roomId ? "room" : userId ? "user" : "unknown";
        const d =
          (destId && DESTS.get(destId)) ||
          (userId && DESTS.get(userId)) ||
          null;

        addMessage({
          id: `${m.id || "noid"}:${ts}`,
          ts,
          direction: "in",
          toId: destId,
          toType,
          toLabel: d?.label || "",
          userId,
          groupId,
          roomId,
          type: m.type,
          text:
            m.type === "text"
              ? m.text || ""
              : m.type === "image"
              ? "[รูปภาพ]"
              : m.type === "video"
              ? "[วิดีโอ]"
              : m.type === "audio"
              ? "[เสียง]"
              : m.type === "file"
              ? "[ไฟล์]"
              : `[${m.type}]`,
          messageId: m.id || "",
          hasContent:
            m.type === "image" ||
            m.type === "video" ||
            m.type === "audio" ||
            m.type === "file",
          replyToken: ev.replyToken || "",
          replyTokenExp: Date.now() + 55 * 1000, // เก็บ ~1 นาที
        });
      }
    }

    res.json({ ok: true });
  } catch (e) {
    console.error("Webhook error:", e);
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== Inbox summary (สำหรับหน้าเว็บ) =====
// GET /api/inbox  → [{ peerId, label, type, lastText, lastAt, unread, pictureUrl }]
app.get("/api/inbox", (req, res) => {
  try {
    const since = Number(req.query.since || 0) || 0;
    const limit = Math.min(Math.max(Number(req.query.limit || 200), 1), 1000);

    /** สรุปเป็นรายบทสนทนา */
    const conv = new Map(); // peerId -> summary

    for (const m of MESSAGES) {
      if (since && m.ts <= since) continue;
      const peerId = m.toId || m.userId || m.groupId || m.roomId || "";
      if (!peerId) continue;

      let s = conv.get(peerId);
      if (!s) {
        const d = DESTS.get(peerId);
        s = {
          peerId,
          label: d?.label || m.toLabel || "",
          type: d?.type || idType(peerId),
          lastText: "",
          lastAt: 0,
          unread: 0,
          pictureUrl: d?.pictureUrl || "",
        };
        conv.set(peerId, s);
      }

      // last text / time
      if (m.ts > s.lastAt) {
        s.lastAt = m.ts;
        s.lastText = m.text || "";
      }

      // นับ unread จากข้อความขาเข้าเท่านั้น
      if (m.direction === "in") {
        const wm = READ_WM.get(peerId) || 0;
        if (m.ts > wm) s.unread += 1;
      }
    }

    const items = Array.from(conv.values()).sort((a, b) => b.lastAt - a.lastAt).slice(0, limit);
    res.json({ ok: true, items, count: items.length });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== Thread API (ดึงข้อความในบทสนทนา + mark read) =====
// GET /api/thread?peerId=...
// returns: { ok, items: [{ id, dir, text, at }] }
app.get("/api/thread", (req, res) => {
  try {
    const peerId = String(req.query.peerId || "");
    if (!peerId) return res.status(400).json({ ok: false, error: "peerId required" });

    const rows = MESSAGES
      .filter((m) => (m.toId || m.userId || m.groupId || m.roomId) === peerId)
      .map((m) => ({
        id: m.id,
        dir: m.direction === "out" ? "out" : "in",
        text: m.text || "",
        at: m.ts,
      }))
      .sort((a, b) => a.at - b.at);

    // mark as read เมื่อดึงเธรด
    READ_WM.set(peerId, Date.now());

    res.json({ ok: true, items: rows });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== Proxy media content ของข้อความขาเข้า =====
app.get("/api/content/:messageId", async (req, res) => {
  try {
    const { messageId } = req.params;
    if (!messageId) return res.status(400).send("messageId required");

    const r = await fetch(
      `https://api-data.line.me/v2/bot/message/${encodeURIComponent(messageId)}/content`,
      { headers: { Authorization: `Bearer ${LINE_TOKEN}` } }
    );

    res.status(r.status);
    const ct = r.headers.get("content-type") || "application/octet-stream";
    res.set("content-type", ct);
    if (r.body && r.body.pipe) {
      r.body.pipe(res);
    } else {
      const buf = await r.arrayBuffer();
      res.send(Buffer.from(buf));
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== ปลายทางทั้งหมด (สำหรับซิงก์รายชื่อ) =====
app.get("/api/destinations", (req, res) => {
  try {
    const since = Number(req.query.since || 0) || 0;
    const limit = Math.min(Math.max(Number(req.query.limit || 1000), 1), 5000);

    const items = [];
    for (const v of DESTS.values()) {
      if (since && v.updatedAt <= since) continue;
      items.push({
        id: v.id,
        type: v.type,
        label: v.label || "",
        pictureUrl: v.pictureUrl || "",
        updatedAt: v.updatedAt || 0,
      });
      if (items.length >= limit) break;
    }
    items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    res.json({ ok: true, items, count: items.length });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== ส่งข้อความแบบ push (หน้า "ส่งข้อความ") =====
app.post("/api/push", async (req, res) => {
  let { accessToken, groupIds, messageText, notificationDisabled } = req.body || {};
  if (!accessToken) return res.status(400).json({ error: "accessToken required" });
  if (!Array.isArray(groupIds) || groupIds.length === 0)
    return res.status(400).json({ error: "groupIds required" });
  if (!messageText) messageText = "";

  const URL_PUSH = "https://api.line.me/v2/bot/message/push";
  const results = [];
  for (const gid of groupIds) {
    try {
      const body = {
        to: gid,
        messages: [{ type: "text", text: messageText }],
        notificationDisabled: !!notificationDisabled,
      };
      const r = await fetch(URL_PUSH, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(body),
      });
      const ok = r.ok;
      const status = r.status;
      const data = await r.text();
      results.push({ id: gid, ok, status, body: data });

      // log ขาออก
      addMessage({
        id: `out:${gid}:${Date.now()}`,
        ts: Date.now(),
        direction: "out",
        toId: gid,
        toType: idType(gid),
        toLabel: DESTS.get(gid)?.label || "",
        text: messageText,
        type: "text",
        hasContent: false,
      });

      upsertDest({ id: gid, type: idType(gid) });
    } catch (e) {
      results.push({ id: gid, ok: false, status: "NET", body: String(e) });
    }
  }
  res.json({ ok: true, results });
});

// ===== โปรไฟล์ (proxy) =====
app.get("/api/profile", async (req, res) => {
  try {
    const type = String(req.query.type || "");
    const id = String(req.query.id || "");
    const accessToken = req.header("x-access-token") || LINE_TOKEN;
    if (!id) return res.status(400).json({ error: "id required" });
    if (!accessToken) return res.status(400).json({ error: "access token required" });

    const url =
      type === "group" || id.startsWith("C")
        ? `https://api.line.me/v2/bot/group/${id}/summary`
        : `https://api.line.me/v2/bot/profile/${id}`;

    const r = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    const text = await r.text();
    res.status(r.status).type(r.headers.get("content-type") || "application/json").send(text);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// ===== ตอบกลับข้อความ (หน้า "กล่องข้อความ") =====
// body: { accessToken?, peerId?, to?, replyToken?, text, notificationDisabled? }
// - รับ token ได้ทั้ง header x-access-token และ body.accessToken
// - ถ้าไม่มี replyToken จะลองหาอันล่าสุดที่ยังไม่หมดอายุจากกล่องข้อความของ peerId ให้ก่อน
app.post("/api/reply", async (req, res) => {
  try {
    const headerToken = req.header("x-access-token") || "";
    const {
      accessToken: bodyToken,
      peerId,
      to,
      replyToken: bodyReplyToken,
      text,
      notificationDisabled,
    } = req.body || {};

    const accessToken = (bodyToken || headerToken || "").trim();
    if (!accessToken) return res.status(400).json({ ok: false, error: "accessToken required" });
    if (!text || typeof text !== "string")
      return res.status(400).json({ ok: false, error: "text required" });

    const targetId = (peerId || to || "").trim();
    if (!targetId && !bodyReplyToken) {
      return res.status(400).json({ ok: false, error: "peerId (or to) required when no replyToken" });
    }

    // หา replyToken ล่าสุดของ peerId ถ้าไม่ได้ส่งมา และยังไม่หมดอายุ
    let replyToken = (bodyReplyToken || "").trim();
    if (!replyToken && targetId) {
      const now = Date.now();
      for (let i = MESSAGES.length - 1; i >= 0; i--) {
        const m = MESSAGES[i];
        const peer = m.toId || m.userId || m.groupId || m.roomId || "";
        if (peer !== targetId) continue;
        if (m.direction === "in" && m.replyToken && m.replyTokenExp > now) {
          replyToken = m.replyToken;
          break;
        }
      }
    }

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    };

    let apiUrl = "";
    let payload = null;

    if (replyToken) {
      apiUrl = "https://api.line.me/v2/bot/message/reply";
      payload = {
        replyToken,
        messages: [{ type: "text", text }],
        notificationDisabled: !!notificationDisabled,
      };
    } else {
      apiUrl = "https://api.line.me/v2/bot/message/push";
      payload = {
        to: targetId,
        messages: [{ type: "text", text }],
        notificationDisabled: !!notificationDisabled,
      };
    }

    const r = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });

    const ok = r.ok;
    const status = r.status;
    const body = await r.text();

    // log ขาออก
    addMessage({
      id: `reply:${Date.now()}`,
      ts: Date.now(),
      direction: "out",
      toId: targetId || "",
      toType: targetId ? idType(targetId) : "unknown",
      toLabel: targetId ? DESTS.get(targetId)?.label || "" : "",
      text,
      type: "text",
      hasContent: false,
    });

    res.status(status).json({ ok, status, body });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== Bot info & token verify =====
app.get("/api/botinfo", async (req, res) => {
  try {
    const token =
      req.header("x-access-token") ||
      (req.query.token ? String(req.query.token) : "");

    if (!token) return res.status(400).json({ ok: false, error: "x-access-token required" });

    const infoResp = await fetch("https://api.line.me/v2/bot/info", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const infoJson = await infoResp.json().catch(() => ({}));

    let verifyJson = null;
    try {
      const v21 = await fetch(
        "https://api.line.me/oauth2/v2.1/verify?access_token=" + encodeURIComponent(token)
      );
      if (v21.ok) verifyJson = await v21.json();
    } catch {}
    if (!verifyJson) {
      try {
        const v20 = await fetch("https://api.line.me/v2/oauth/verify", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ access_token: token }),
        });
        if (v20.ok) verifyJson = await v20.json();
      } catch {}
    }

    if (!infoResp.ok) {
      const msg = infoJson?.message || "Unable to fetch bot info";
      return res.status(infoResp.status).json({ ok: false, error: msg, raw: infoJson });
    }

    return res.json({
      ok: true,
      data: {
        displayName: infoJson.displayName || "",
        basicId: infoJson.basicId || "",
        pictureUrl: infoJson.pictureUrl || "",
        userId: infoJson.userId || "",
        chatMode: infoJson.chatMode || "",
        markAsReadMode: infoJson.markAsReadMode || "",
        channelId: verifyJson?.client_id || "",
        scope: verifyJson?.scope || "",
        expiresIn:
          typeof verifyJson?.expires_in === "number" ? verifyJson.expires_in : null,
      },
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`Webhook: POST http://localhost:${PORT}/line/webhook`);
});
