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
app.use(express.json({ limit: "2mb" }));

// ===== Config =====
const LINE_TOKEN =
  process.env.LINE_TOKEN ||
  "LPbqu+fA6mghkJi68nVbhQXk+/dqgPN2cfwPYGP/AN19qCRSVEQ0BrNEj8nY2K6UexC+cCkurzjgyVeu1obpYwZkj01g8SvKc5jX7g4ROj8K+5T0OPYZkTdmv18xHsEQDXYEZ38Y6eFHoqfx76NeNAdB04t89/1O/w1cDnyilFU="; // ใส่ Channel Access Token ของบอท
const PORT = process.env.PORT || 5174;

// ===== In-memory store (ควรเปลี่ยนเป็น DB ถ้าใช้จริง) =====
/** @type {Map<string, { id:string, type:'group'|'user', label?:string, pictureUrl?:string, updatedAt:number }>} */
const DESTS = new Map();

// ===== Helpers =====
const idType = (id = "") =>
  id.startsWith("C") ? "group" : id.startsWith("U") ? "user" : "unknown";
const upsertDest = (entry) => {
  const old = DESTS.get(entry.id);
  const next = { ...old, ...entry, updatedAt: Date.now() };
  DESTS.set(entry.id, next);
  return next;
};

// ดึงชื่อ/รูป จาก LINE (summary/profile)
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
    // ถ้ามาจากในกลุ่ม/ห้อง ให้ใช้ member profile ก่อน (ไม่ต้องเป็นเพื่อนบอทก็ได้)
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

// ตอบ 200 สำหรับปุ่ม Verify (GET) — สั้น ๆ ว่า OK
app.get("/line/webhook", (req, res) => {
  res.status(200).send("OK");
});

// หรือถ้าอยากครอบคลุมทุกเมธอด (GET/POST/ฯลฯ)


// ===== Proxy เดิม (ตัวอย่าง): /api/profile?type=&id=  =====
// ... (คงของเดิมไว้ได้) ...

// รับ /line/webhook สำหรับ Verify ให้ครอบคลุมทั้ง GET และ HEAD
app.use("/line/webhook", (req, res, next) => {
  // ปุ่ม Verify ส่วนใหญ่ใช้ GET แต่บางเครื่องมือส่งเป็น HEAD ได้
  if (req.method === "GET" || req.method === "HEAD") {
    return res.status(200).send("OK");
  }
  // อนุญาต POST ให้ผ่านไปที่ handler หลัก
  if (req.method === "POST") return next();

  // นอกนั้นตอบ 405 เพื่อบอกว่าเมธอดไม่ถูก
  res.set("Allow", "GET, HEAD, POST");
  return res.status(405).send("Method Not Allowed");
});

// ===== NEW: รับ Webhook จาก LINE =====
app.post("/line/webhook", async (req, res) => {
  try {
    const events = Array.isArray(req.body?.events) ? req.body.events : [];

    for (const ev of events) {
      const src = ev?.source || {};
      const groupId = src.groupId || null;
      const roomId = src.roomId || null;
      const userId = src.userId || null;

      // เก็บกลุ่มไว้ก่อน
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

      // เก็บผู้ใช้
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
    }

    res.json({ ok: true });
  } catch (e) {
    console.error("Webhook error:", e);
    res.status(500).json({ ok: false, error: String(e) });
  }
});

// ===== NEW: ดึงรายการปลายทางทั้งหมด =====

// GET /api/destinations?since=<ms>&limit=<n>
// - since: msec timestamp เพื่อดึงเฉพาะที่อัปเดตหลังเวลานั้น (optional)
// - limit: จำกัดจำนวน (optional, default 1000)
app.get("/api/destinations", (req, res) => {
  try {
    const since = Number(req.query.since || 0) || 0;
    const limit = Math.min(Math.max(Number(req.query.limit || 1000), 1), 5000);

    const items = [];
    for (const v of DESTS.values()) {
      if (since && v.updatedAt <= since) continue;
      items.push({
        id: v.id,
        type: v.type,                 // 'group' | 'user'
        label: v.label || "",         // display name ถ้ามี
        pictureUrl: v.pictureUrl || "",
        updatedAt: v.updatedAt || 0,
      });
      if (items.length >= limit) break;
    }

    // เรียงใหม่ให้ล่าสุดอยู่ข้างบน
    items.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    res.json({ ok: true, items, count: items.length });
  } catch (e) {
    res.status(500).json({ ok: false, error: String(e) });
  }
});
// ===== (เดิม) ส่งข้อความ push ไปยังปลายทาง =====
app.post("/api/push", async (req, res) => {
  let { accessToken, groupIds, messageText, notificationDisabled } =
    req.body || {};
  if (!accessToken)
    return res.status(400).json({ error: "accessToken required" });
  if (!Array.isArray(groupIds) || groupIds.length === 0)
    return res.status(400).json({ error: "groupIds required" });
  if (!messageText) messageText = "";

  const URL = "https://api.line.me/v2/bot/message/push";
  const results = [];
  for (const gid of groupIds) {
    try {
      const body = {
        to: gid,
        messages: [{ type: "text", text: messageText }],
        notificationDisabled: !!notificationDisabled,
      };
      const r = await fetch(URL, {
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
    } catch (e) {
      results.push({ id: gid, ok: false, status: "NET", body: String(e) });
    }
  }
  res.json({ ok: true, results });
});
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

// ===== NEW: Bot info & token verify =====
app.get("/api/botinfo", async (req, res) => {
  try {
    // รับ token จาก header (แนะนำ) หรือ query (สำรอง)
    const token =
      req.header("x-access-token") ||
      (req.query.token ? String(req.query.token) : "");

    if (!token) {
      return res
        .status(400)
        .json({ ok: false, error: "x-access-token required" });
    }

    // 1) เรียกดูข้อมูล OA จาก /v2/bot/info
    const infoResp = await fetch("https://api.line.me/v2/bot/info", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const infoJson = await infoResp.json().catch(() => ({}));

    // 2) ตรวจสอบโทเค็น → พยายาม v2.1 ก่อน แล้วค่อย fallback v2
    let verifyJson = null;

    // v2.1 (GET) — ได้ client_id (= channelId), scope, expires_in
    try {
      const v21 = await fetch(
        "https://api.line.me/oauth2/v2.1/verify?access_token=" +
          encodeURIComponent(token)
      );
      if (v21.ok) verifyJson = await v21.json();
    } catch {}

    // v2 (POST) — สำรองกรณี v2.1 ใช้ไม่ได้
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
      // ส่งต่อข้อความผิดพลาดจาก LINE
      const msg = infoJson?.message || "Unable to fetch bot info";
      return res
        .status(infoResp.status)
        .json({ ok: false, error: msg, raw: infoJson });
    }

    // รวมผลลัพธ์ให้ฝั่งเว็บเอาไปโชว์ได้ง่าย ๆ
    return res.json({
      ok: true,
      data: {
        // จาก /v2/bot/info
        displayName: infoJson.displayName || "",
        basicId: infoJson.basicId || "",
        pictureUrl: infoJson.pictureUrl || "",
        userId: infoJson.userId || "",
        chatMode: infoJson.chatMode || "",
        markAsReadMode: infoJson.markAsReadMode || "",
        // จาก verify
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

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
