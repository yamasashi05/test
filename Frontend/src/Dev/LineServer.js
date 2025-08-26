// server.js
// ngrok http 5174
// {Forwarding}/line/webhook

import express from "express";
import cors from "cors";

// ----- Basic app / CORS / Body limits -----
const app = express();
app.use(
  cors({
    origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/],
    credentials: false,
  })
);
// เพิ่มเพดาน body เพื่อรับ webhook/ข้อความได้สบาย ๆ
app.use(express.json({ limit: "10mb" }));

// ===== Config =====
const LINE_TOKEN =
  process.env.LINE_TOKEN ||
  "REPLACE_ME_CHANNEL_ACCESS_TOKEN"; // <<-- ควรใส่จาก ENV เวลาใช้งานจริง
const PORT = process.env.PORT || 5174;

// ===== In-memory stores (เดโม: แนะนำให้เปลี่ยนเป็น DB เมื่อใช้งานจริง) =====
/** ปลายทางที่เคยพบจาก webhook หรือ sync
 * Map<string, { id, type:'group'|'user', label?, pictureUrl?, updatedAt }>
 */
const DESTS = new Map();

/** กล่องข้อความ (ทั้งขาเข้า+ขาออก)
 * [{ id, ts, direction:'in'|'out', toId, toType, toLabel, userId, groupId, roomId, text, type, messageId, hasContent, replyToken, replyTokenExp }]
 * หมายเหตุ: จำกัดจำนวนสูงสุดเพื่อกันหน่วยความจำพอง
 */
const MESSAGES = [];
const MAX_MESSAGES = 5000;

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

// ดึงชื่อ/รูป จาก LINE (summary/profile/member)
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
    // member profile ใน group/room จะดึงได้แม้ยังไม่เป็นเพื่อน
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

    // fallback: โปรไฟล์ 1:1 (ต้องเป็นเพื่อนบอท)
    const r = await fetch(`https://api.line.me/v2/bot/profile/${id}`, {
      headers,
    });
    if (!r.ok) throw new Error(`user profile HTTP ${r.status}`);
    const j = await r.json();
    return { label: j.displayName, pictureUrl: j.pictureUrl || "" };
  }

  return {};
}

// ===== Basic verify for webhook =====
app.get("/line/webhook", (_req, res) => res.status(200).send("OK"));

// ครอบคลุม GET/HEAD/POST
app.use("/line/webhook", (req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") {
    return res.status(200).send("OK");
  }
  if (req.method === "POST") return next();
  res.set("Allow", "GET, HEAD, POST");
  return res.status(405).send("Method Not Allowed");
});

// ===== NEW: รับ Webhook จาก LINE =====
app.post("/line/webhook", async (req, res) => {
  try {
    const events = Array.isArray(req.body?.events) ? req.body.events : [];

    for (const ev of events) {
      const ts = typeof ev.timestamp === "number" ? ev.timestamp : Date.now();
      const src = ev?.source || {};
      const groupId = src.groupId || null;
      const roomId = src.roomId || null;
      const userId = src.userId || null;

      // อัปเดตรายชื่อปลายทาง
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

      // เก็บข้อความขาเข้า (เฉพาะบางชนิดยอดนิยม)
      if (ev.type === "message" && ev.message) {
        const m = ev.message;
        const destId = groupId || roomId || userId || "";
        const toType = groupId
          ? "group"
          : roomId
          ? "room"
          : userId
          ? "user"
          : "unknown";

        // หา label ที่รู้จัก
        const d =
          (destId && DESTS.get(destId)) ||
          (userId && DESTS.get(userId)) ||
          null;

        // เก็บข้อมูลหลัก
        const entry = {
          id: `${m.id || "noid"}:${ts}`, // unique-ish
          ts,
          direction: "in",
          toId: destId,
          toType,
          toLabel: d?.label || "",
          userId,
          groupId,
          roomId,
          type: m.type, // 'text' | 'image' | 'sticker' | ...
          text: m.type === "text" ? m.text || "" : "",
          messageId: m.id || "",
          hasContent:
            m.type === "image" ||
            m.type === "video" ||
            m.type === "audio" ||
            m.type === "file",
          // เก็บ replyToken ไว้ (หมดอายุเร็ว ~1 นาที)
          replyToken: ev.replyToken || "",
          replyTokenExp: Date.now() + 55 * 1000,
        };
        addMessage(entry);
      }
    }

    res.json({ ok: true });
  } catch (e) {
    console.error("Webhook error:", e);
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== NEW: กล่องข้อความ (ดึงรายการ) =====
// GET /api/inbox?since=<ms>&limit=<n>&direction=in|out|all&toId=<id>
app.get("/api/inbox", (req, res) => {
  try {
    const since = Number(req.query.since || 0) || 0;
    const limit = Math.min(Math.max(Number(req.query.limit || 100), 1), 500);
    const direction = String(req.query.direction || "all"); // in|out|all
    const toId = String(req.query.toId || "");

    let items = MESSAGES.slice(); // copy
    if (since) {
      items = items.filter((x) => x.ts > since);
    }
    if (direction === "in" || direction === "out") {
      items = items.filter((x) => x.direction === direction);
    }
    if (toId) {
      items = items.filter((x) => x.toId === toId || x.userId === toId);
    }

    // ใหม่สุดก่อน
    items.sort((a, b) => b.ts - a.ts);
    items = items.slice(0, limit);

    res.json({ ok: true, items, count: items.length });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== NEW: Proxy content ของข้อความขาเข้า =====
// ใช้กับข้อความประเภท image/video/audio/file
// GET /api/content/:messageId  (ต้องใส่ Authorization token จาก LINE_TOKEN ฝั่งเซิร์ฟเวอร์)
app.get("/api/content/:messageId", async (req, res) => {
  try {
    const { messageId } = req.params;
    if (!messageId) return res.status(400).send("messageId required");

    const r = await fetch(
      `https://api-data.line.me/v2/bot/message/${encodeURIComponent(
        messageId
      )}/content`,
      {
        headers: { Authorization: `Bearer ${LINE_TOKEN}` },
      }
    );

    // ส่งต่อ content-type/สถานะ/บอดี้ ตรง ๆ
    res.status(r.status);
    const ct = r.headers.get("content-type") || "application/octet-stream";
    res.set("content-type", ct);
    // หมายเหตุ: เนื่องจากใช้ fetch streams ได้ใน Node 18+
    if (r.body) {
      r.body.pipe(res);
    } else {
      const buf = await r.arrayBuffer();
      res.send(Buffer.from(buf));
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== ดึงรายการปลายทาง (ให้หน้าเว็บ sync) =====
// GET /api/destinations?since=<ms>&limit=<n>
app.get("/api/destinations", (req, res) => {
  try {
    const since = Number(req.query.since || 0) || 0;
    const limit = Math.min(Math.max(Number(req.query.limit || 1000), 1), 5000);

    const items = [];
    for (const v of DESTS.values()) {
      if (since && v.updatedAt <= since) continue;
      items.push({
        id: v.id,
        type: v.type, // 'group' | 'user'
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

// ===== ส่งข้อความแบบ push (เดิม) =====
// หมายเหตุ: ตอนนี้ยัง "ไม่รองรับการแนบรูปจาก dataUrl" เพราะ LINE ต้องการ URL สาธารณะ
app.post("/api/push", async (req, res) => {
  let { accessToken, groupIds, messageText, notificationDisabled } =
    req.body || {};
  if (!accessToken)
    return res.status(400).json({ error: "accessToken required" });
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

      // Log ขาออกลงกล่องข้อความ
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

      // อัปเดตปลายทางด้วย (กัน label ว่าง)
      upsertDest({ id: gid, type: idType(gid) });
    } catch (e) {
      results.push({ id: gid, ok: false, status: "NET", body: String(e) });
    }
  }
  res.json({ ok: true, results });
});

// ===== Proxy ดึงโปรไฟล์ (เดิม) =====
app.get("/api/profile", async (req, res) => {
  try {
    const type = String(req.query.type || "");
    const id = String(req.query.id || "");
    const accessToken = req.header("x-access-token") || LINE_TOKEN;
    if (!id) return res.status(400).json({ error: "id required" });
    if (!accessToken)
      return res.status(400).json({ error: "access token required" });

    let url = "";
    if (type === "group" || id.startsWith("C")) {
      url = `https://api.line.me/v2/bot/group/${id}/summary`;
    } else {
      url = `https://api.line.me/v2/bot/profile/${id}`;
    }

    const r = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const text = await r.text();
    res
      .status(r.status)
      .type(r.headers.get("content-type") || "application/json")
      .send(text);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

// ===== NEW: ตอบกลับข้อความ =====
// POST /api/reply
// body: { accessToken, replyToken?, to?, text, notificationDisabled? }
// - ถ้ามี replyToken และยังไม่หมดอายุ → ใช้ /message/reply
// - ถ้าไม่มี replyToken → ใช้ push ไปยัง "to"
app.post("/api/reply", async (req, res) => {
  try {
    const {
      accessToken,
      replyToken,
      to, // ใช้ตอน push
      text,
      notificationDisabled,
    } = req.body || {};
    if (!accessToken)
      return res.status(400).json({ ok: false, error: "accessToken required" });
    if (!text || typeof text !== "string")
      return res.status(400).json({ ok: false, error: "text required" });

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    };

    let apiUrl = "";
    let payload = null;

    if (replyToken && replyToken.length > 0) {
      apiUrl = "https://api.line.me/v2/bot/message/reply";
      payload = {
        replyToken,
        messages: [{ type: "text", text }],
        notificationDisabled: !!notificationDisabled,
      };
    } else {
      if (!to) {
        return res
          .status(400)
          .json({ ok: false, error: "to required when no replyToken" });
      }
      apiUrl = "https://api.line.me/v2/bot/message/push";
      payload = {
        to,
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

    // บันทึกขาออกลงกล่องข้อความ (ถ้าใช้ push ก็ใช้ to เป็นปลายทาง, ถ้า reply ให้เดาว่า reply ในบริบทล่าสุด)
    const toId = to || ""; // ถ้า reply จะว่าง—ฝั่งหน้าเว็บควรส่ง toId มาด้วยถ้าต้องการบันทึกที่ตรงกว่า
    addMessage({
      id: `reply:${Date.now()}`,
      ts: Date.now(),
      direction: "out",
      toId,
      toType: toId ? idType(toId) : "unknown",
      toLabel: toId ? DESTS.get(toId)?.label || "" : "",
      text,
      type: "text",
      hasContent: false,
    });

    res.status(status).json({ ok, status, body });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== Bot info & token verify (เดิม + ปรับคืนค่า) =====
app.get("/api/botinfo", async (req, res) => {
  try {
    const token =
      req.header("x-access-token") ||
      (req.query.token ? String(req.query.token) : "");

    if (!token) {
      return res
        .status(400)
        .json({ ok: false, error: "x-access-token required" });
    }

    // /v2/bot/info
    const infoResp = await fetch("https://api.line.me/v2/bot/info", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const infoJson = await infoResp.json().catch(() => ({}));

    // verify v2.1 → fallback v2
    let verifyJson = null;
    try {
      const v21 = await fetch(
        "https://api.line.me/oauth2/v2.1/verify?access_token=" +
          encodeURIComponent(token)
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
      return res
        .status(infoResp.status)
        .json({ ok: false, error: msg, raw: infoJson });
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
          typeof verifyJson?.expires_in === "number"
            ? verifyJson.expires_in
            : null,
      },
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== Start server =====
app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`Webhook: POST http://localhost:${PORT}/line/webhook`);
});
