const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const multer = require("multer");

const db = require("../db"); // mysql2 pool/instance เดิมของโปรเจ็กต์
const pool = db?.promise ? db.promise() : db;

const authenticateToken = require("../middleware/authenticateToken");
const { STATUS_CODES } = require("http");

// -------------------- Upload config --------------------
const BUG_UPLOAD_DIR = path.join(__dirname, "../uploads/bugs");
fs.mkdirSync(BUG_UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, BUG_UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    cb(null, `bug-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB/ไฟล์
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype?.startsWith("image/");
    cb(ok ? null : new Error("Only image/* allowed"), ok);
  },
});

// public path helper
const toPublic = (absPath) => `/uploads/bugs/${path.basename(absPath)}`;

// -------------------- helpers & validators --------------------
const toIntOrNull = (v) => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
};

function requireBody(fields, body) {
  const missing = fields.filter((k) => body[k] == null || body[k] === "");
  if (missing.length) {
    const err = new Error(`Missing fields: ${missing.join(", ")}`);
    err.status = 400;
    throw err;
  }
}

const isAdminRole = (role) =>
  ["admin", "manager", "head", "system"].includes(
    String(role || "").toLowerCase()
  );

// -------------------- LIST: GET /bugs --------------------
router.get('/bugs', async (req, res) => {
  try {
    const {
      q, status, progress, start, end, user_id,
      limit = 20, offset = 0
    } = req.query;

    const where = [];
    const params = [];

    if (q) {
      where.push('b.description LIKE ?');
      params.push(`%${q}%`);
    }
    if (status) {
      where.push('b.status = ?');
      params.push(status);
    }
    if (progress) {
      where.push('b.progress = ?');
      params.push(progress);
    }
    if (start) {
      where.push('b.created_at >= ?');
      params.push(`${start} 00:00:00`);
    }
    if (end) {
      where.push('b.created_at < DATE_ADD(?, INTERVAL 1 DAY)');
      params.push(end);
    }
    if (user_id != null && user_id !== '') {
      where.push('b.user_id = ?');
      params.push(Number(user_id));
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const sql = `
      SELECT
        b.*,
        COALESCE(img.cnt, 0) AS image_count,

        -- ชื่อ/username ของผู้เกี่ยวข้อง
        COALESCE(ru.username, ru.name) AS reporter_name,
        COALESCE(au.username, au.name) AS accept_name,
        COALESCE(cu.username, cu.name) AS created_by_name,
        COALESCE(uu.username, uu.name) AS updated_by_name

      FROM bug_reports b
      LEFT JOIN (
        SELECT bug_id, COUNT(*) AS cnt
        FROM bug_images
        GROUP BY bug_id
      ) img       ON img.bug_id = b.id

      LEFT JOIN users ru ON ru.id = b.user_id      -- คนแจ้ง
      LEFT JOIN users au ON au.id = b.accept_id    -- ผู้รับงาน
      LEFT JOIN users cu ON cu.id = b.created_by   -- ผู้สร้างเรคคอร์ด
      LEFT JOIN users uu ON uu.id = b.updated_by   -- ผู้แก้ไขล่าสุด

      ${whereSql}
      ORDER BY b.created_at DESC
      LIMIT ? OFFSET ?`;
    
    params.push(Math.min(Number(limit) || 20, 100));
    params.push(Math.max(Number(offset) || 0, 0));

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('GET /bugs error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// -------------------- DETAIL: GET /bugs/:id --------------------
router.get('/list-bugs/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    const sql = `
      SELECT
        b.*,

        -- ชื่อ/username ของผู้เกี่ยวข้อง
        COALESCE(ru.username, ru.name) AS reporter_name,
        COALESCE(au.username, au.name) AS accept_name,
        COALESCE(cu.username, cu.name) AS created_by_name,
        COALESCE(uu.username, uu.name) AS updated_by_name

      FROM bug_reports b
      LEFT JOIN users ru ON ru.id = b.user_id
      LEFT JOIN users au ON au.id = b.accept_id
      LEFT JOIN users cu ON cu.id = b.created_by
      LEFT JOIN users uu ON uu.id = b.updated_by
      WHERE b.id = ?
      LIMIT 1`;
    
    const [[bug]] = await pool.query(sql, [id]);
    if (!bug) return res.status(404).json({ error: 'Not found' });

    const [images] = await pool.query(
      `SELECT id, image_path, original_name, mime_type, size_bytes, created_at
       FROM bug_images
       WHERE bug_id = ?
       ORDER BY id`,
      [id]
    );

    res.json({ bug, images });
  } catch (err) {
    console.error('GET /bugs/:id error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// -------------------- CREATE (manual): POST /bugs --------------------
/**
 * multipart/form-data
 * fields:
 *  - description (required)
 *  - progress? default open
 *  - accept_id? (int)
 *  - user_id? (เฉพาะ admin จะ override ผู้แจ้งได้)
 * files:
 *  - images[] (optional, many)
 */
router.post(
  "/bugs",
  authenticateToken,
  upload.array("images", 10),
  async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const {
        description,
        progress,
        accept_id,
        user_id: bodyUserId,
      } = req.body;
      requireBody(["description"], req.body);

      const me = req.user || {};
      const meId = toIntOrNull(me.id);
      const acceptId = toIntOrNull(accept_id);
      const bodyUid = toIntOrNull(bodyUserId);

      // ใช้ id จาก JWT เป็นผู้แจ้ง เว้นแต่ admin ส่ง user_id ที่เป็นเลขมา
      const reporterId =
        isAdminRole(me.role) && bodyUid !== null ? bodyUid : meId ?? null;

      await conn.beginTransaction();
      const [ins] = await conn.query(
        `
      INSERT INTO bug_reports
        (status, user_id, description, progress, accept_id, created_by, updated_by)
      VALUES
        ('manual', ?, ?, COALESCE(?, 'open'), ?, ?, ?)
      `,
        [reporterId, description, progress || null, acceptId, meId, meId]
      );

      const bugId = ins.insertId;

      // บันทึกรูป
      const files = Array.isArray(req.files) ? req.files : [];
      if (files.length) {
        const values = files.map((f) => [
          bugId,
          toPublic(f.path),
          f.originalname || null,
          f.mimetype || null,
          f.size || null,
        ]);
        await conn.query(
          "INSERT INTO bug_images (bug_id, image_path, original_name, mime_type, size_bytes) VALUES ?",
          [values]
        );
      }

      await conn.commit();
      res.json({ success: true, id: bugId, images_added: files.length });
    } catch (err) {
      try {
        await conn.rollback();
      } catch {}
      console.error("POST /bugs err:", err);
      res
        .status(err.status || 500)
        .json({ error: err.message || "Server error" });
    } finally {
      conn.release();
    }
  }
);

// -------------------- CREATE (auto): POST /bugs/auto --------------------
/**
 * application/json
 * body:
 *  - description (optional)
 *  - status_code (int), url, service, stack (optional)
 * NOTE: endpoint นี้ไม่บังคับ auth แต่ถ้าส่ง Bearer token มาก็จะผูก created_by/updated_by ให้
 */
router.post("/bugs/auto", async (req, res) => {
  try {
    const {
      description = null,
      status_code = null,
      url = null,
      service = null,
      stack = null, // เก็บเผื่ออนาคต หากต้องการ
    } = req.body || {};

    if (!status_code && !description) {
      return res
        .status(400)
        .json({ error: "status_code or description is required" });
    }

    const statusCode = toIntOrNull(status_code);
    const meId = toIntOrNull(req.user?.id);

    const [ins] = await pool.query(
      `
      INSERT INTO bug_reports
        (status, description, progress, status_code, url, service, created_by, updated_by)
      VALUES ('auto', ?, 'open', ?, ?, ?, ?, ?)
      `,
      [description, statusCode, url || null, service || null, meId, meId]
    );

    res.json({ success: true, id: ins.insertId });
  } catch (err) {
    console.error("POST /bugs/auto err:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// -------------------- UPDATE: PATCH /bugs/:id --------------------
/**
 * body: { description?, progress?, accept_id?, status?('manual'|'auto'), status_code?, url?, service?, stack?, closed_at? }
 * - ถ้า progress เปลี่ยนเป็น done/cancel และไม่ได้ส่ง closed_at → จะ set NOW() ให้
 */
router.patch("/bugs/:id", authenticateToken, async (req, res) => {
  try {
    const id = toIntOrNull(req.params.id);

    // แปลงฟิลด์ที่เป็นตัวเลข
    const body = { ...req.body };
    if ("accept_id" in body) body.accept_id = toIntOrNull(body.accept_id);
    if ("status_code" in body) body.status_code = toIntOrNull(body.status_code);

    const allowed = [
      "description",
      "progress",
      "accept_id",
      "status",
      "status_code",
      "url",
      "service",
      "stack",
      "closed_at",
    ];

    const fields = [];
    const params = [];
    for (const k of allowed) {
      if (k in body) {
        fields.push(`${k} = ?`);
        params.push(body[k]);
      }
    }

    // updated_by จาก JWT
    fields.push("updated_by = ?");
    params.push(toIntOrNull(req.user?.id));

    if (!fields.length)
      return res.status(400).json({ error: "No fields to update" });

    if (
      body?.progress &&
      ["done", "cancel"].includes(body.progress) &&
      !("closed_at" in body)
    ) {
      fields.push("closed_at = COALESCE(closed_at, NOW())");
    }

    params.push(id);
    const [r] = await pool.query(
      `UPDATE bug_reports SET ${fields.join(", ")} WHERE id = ?`,
      params
    );

    res.json({ success: true, affectedRows: r.affectedRows });
  } catch (err) {
    console.error("PATCH /bugs/:id err:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// -------------------- ADD IMAGES: POST /bugs/:id/images --------------------
router.post(
  "/bugs/:id/images",
  authenticateToken,
  upload.array("images", 10),
  async (req, res) => {
    const conn = await pool.getConnection();
    try {
      const bugId = toIntOrNull(req.params.id);
      const [[bug]] = await conn.query(
        "SELECT id FROM bug_reports WHERE id = ? LIMIT 1",
        [bugId]
      );
      if (!bug) return res.status(404).json({ error: "Bug not found" });

      const files = Array.isArray(req.files) ? req.files : [];
      if (!files.length)
        return res.status(400).json({ error: "No files uploaded" });

      const values = files.map((f) => [
        bugId,
        toPublic(f.path),
        f.originalname || null,
        f.mimetype || null,
        f.size || null,
      ]);

      await conn.query(
        "INSERT INTO bug_images (bug_id, image_path, original_name, mime_type, size_bytes) VALUES ?",
        [values]
      );

      res.json({
        success: true,
        added: files.length,
        images: files.map((f) => ({
          path: toPublic(f.path),
          name: f.originalname,
        })),
      });
    } catch (err) {
      console.error("POST /bugs/:id/images err:", err);
      res.status(500).json({ error: "Server error" });
    } finally {
      conn.release();
    }
  }
);

// -------------------- DELETE IMAGE: DELETE /images/:imageId --------------------
router.delete("/images/:imageId", authenticateToken, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const imageId = toIntOrNull(req.params.imageId);
    const [[img]] = await conn.query(
      "SELECT image_path FROM bug_images WHERE id = ?",
      [imageId]
    );
    if (!img) return res.status(404).json({ error: "Not found" });

    await conn.query("DELETE FROM bug_images WHERE id = ?", [imageId]);

    // ลบไฟล์บนดิสก์ (best-effort)
    const abs = path.join(__dirname, "..", img.image_path);
    fs.unlink(abs, () => {});
    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /images/:imageId err:", err);
    res.status(500).json({ error: "Server error" });
  } finally {
    conn.release();
  }
});

// -------------------- DELETE BUG (cascade images): DELETE /bugs/:id --------------------
router.delete("/bugs/:id", authenticateToken, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const bugId = toIntOrNull(req.params.id);
    // เก็บ path รูปไว้ลบทิ้งหลังลบ DB
    const [imgs] = await conn.query(
      "SELECT image_path FROM bug_images WHERE bug_id = ?",
      [bugId]
    );
    await conn.query("DELETE FROM bug_reports WHERE id = ?", [bugId]); // FK CASCADE จะจัดการ bug_images

    // ลบไฟล์จริง
    imgs.forEach((row) => {
      const abs = path.join(__dirname, "..", row.image_path);
      fs.unlink(abs, () => {});
    });

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /bugs/:id err:", err);
    res.status(500).json({ error: "Server error" });
  } finally {
    conn.release();
  }
});

// -------------------- SUMMARY / ANALYTICS --------------------
router.get("/stats/summary", async (_req, res) => {
  try {
    // เดิม: by_progress
    const [byProgressRows] = await pool.query(`
      SELECT progress, COUNT(*) AS count
      FROM bug_reports
      GROUP BY progress
    `);
    const by_progress = byProgressRows.reduce((a, r) => {
      a[r.progress] = Number(r.count || 0);
      return a;
    }, {});

    // เดิม: auto_5xx (รวมทั้งหมด ไม่แยก progress)
    const [[auto5xx]] = await pool.query(`
      SELECT COUNT(*) AS count
      FROM bug_reports
      WHERE status='auto' AND status_code >= 500
    `);

    // เพิ่ม: unresolved เคาน์เตอร์ (นับรวม auto ด้วย)
    const [[u]] = await pool.query(`
      SELECT
        SUM(CASE WHEN progress IN ('open','in_progress') THEN 1 ELSE 0 END)                                         AS unresolved_total,
        SUM(CASE WHEN status='manual' AND progress IN ('open','in_progress') THEN 1 ELSE 0 END)                      AS unresolved_manual,
        SUM(CASE WHEN status='auto'   AND progress IN ('open','in_progress') THEN 1 ELSE 0 END)                      AS unresolved_auto,
        SUM(CASE WHEN status='auto'   AND status_code >= 500 AND progress IN ('open','in_progress') THEN 1 ELSE 0 END) AS unresolved_auto_5xx
      FROM bug_reports
    `);

    res.json({
      by_progress,
      auto_5xx: Number(auto5xx?.count || 0),
      unresolved_total: Number(u?.unresolved_total || 0),
      unresolved_manual: Number(u?.unresolved_manual || 0),
      unresolved_auto: Number(u?.unresolved_auto || 0),
      unresolved_auto_5xx: Number(u?.unresolved_auto_5xx || 0),
    });
  } catch (err) {
    console.error("GET /stats/summary err:", err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
