/**
 * routes/n8nProxy.js
 * ─────────────────────────────────────────────────────────────
 * Proxy route สำหรับส่ง request ต่อไปยัง n8n Webhook ทุก endpoint
 *
 * เหตุผลที่ต้องมี proxy นี้:
 *   Browser ไม่สามารถยิง fetch ตรงไป localhost:5678 ได้
 *   เพราะ n8n ไม่ได้ตั้งค่า CORS header → ถูกบล็อกโดย Same-Origin Policy
 *   การส่งผ่าน Express (Server-to-Server) จึงไม่มีปัญหา CORS
 *
 * Mount ใน index.js:
 *   app.use("/api/n8n", require("./routes/n8nProxy"));
 *
 * Endpoints:
 *   POST /api/n8n/note-balancesheet → n8n /webhook/note-balancesheet
 *   POST /api/n8n/process-sheet     → n8n /webhook/7c1777aa-7b05-4ad7-90f2-12fe0f765e1
 *   POST /api/n8n/import-lead       → n8n /webhook/e993e7f5-6f72-4c30-9f10-314091ada819
 * ─────────────────────────────────────────────────────────────
 */

const express = require("express");
const router = express.Router();

// URL ของ n8n — เปลี่ยนได้ผ่าน .env โดยไม่ต้องแก้โค้ด
const N8N_BASE_URL = process.env.N8N_BASE_URL || "http://localhost:5678";

/**
 * proxyToN8n(targetUrl, req, res)
 * pipe request stream ตรงๆ ไปยัง n8n target URL
 */
async function proxyToN8n(targetUrl, req, res) {
  try {
    const contentType = req.headers["content-type"] || "";
    const isJson = contentType.includes("application/json");

    const response = await fetch(targetUrl, {
      method: "POST",
      body: isJson ? JSON.stringify(req.body || {}) : req,
      headers: {
        "content-type": isJson ? "application/json" : contentType,
        "x-user-id": req.headers["x-user-id"] || "",
        "x-auth-token": req.headers["x-auth-token"] || "",
        "authorization": req.headers["authorization"] || "",
      },
      ...(isJson ? {} : { duplex: "half" }),
    });

    const text = await response.text();
    res.status(response.status).send(text);
  } catch (err) {
    console.error(`❌ n8n proxy error [${targetUrl}]:`, err.message);
    res.status(500).json({
      message: "ส่งข้อมูลไป n8n ไม่สำเร็จ",
      error: err.message,
    });
  }
}

// POST /api/n8n/note-balancesheet — สร้างหมายเหตุประกอบงบ (NoteFlow)
router.post("/note-balancesheet", (req, res) =>
  proxyToN8n(`${N8N_BASE_URL}/webhook/note-balancesheet`, req, res)
);

// POST /api/n8n/process-sheet — ส่งชีทให้ AI วิเคราะห์จัดกลุ่ม Lead
router.post("/process-sheet", (req, res) =>
  proxyToN8n(`${N8N_BASE_URL}/webhook/7c1777aa-7b05-4ad7-90f2-12fe0f765e1`, req, res)
);

// POST /api/n8n/import-lead — Import ไฟล์ Lead + สร้าง YP1
router.post("/import-lead", (req, res) =>
  proxyToN8n(`${N8N_BASE_URL}/webhook/e993e7f5-6f72-4c30-9f10-314091ada819`, req, res)
);

module.exports = router;