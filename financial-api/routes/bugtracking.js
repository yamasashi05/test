// routes/bugtracking.js
const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const multer = require("multer");

const db = require("../db");
const pool = db?.promise ? db.promise() : db;

const authenticateToken = require("../middleware/authenticateToken");
// ใช้ทั้ง PATCH/DELETE ให้ชื่อเดียวกัน
const { clearSquelchByUrl } = require("../middleware/bug-auto500");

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
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (_req, file, cb) =>
    cb(
      file.mimetype?.startsWith("image/")
        ? null
        : new Error("Only image/* allowed"),
      file.mimetype?.startsWith("image/")
    ),
});

const toPublic = (absPath) => `/uploads/bugs/${path.basename(absPath)}`;

// -------------------- helpers --------------------
const toIntOrNull = (v) => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
};

// **ความเร่งด่วนมีแค่ 2 ค่า**
const PRIORITIES = ["normal", "urgent"];
const P_WEIGHT = { normal: 1, urgent: 2 };
const priorityOrDefault = (v) =>
  PRIORITIES.includes(String(v)) ? String(v) : "normal";

// -------------------- LIST: GET /bugs (pagination by page & limit) --------------------
/**
 * Query ที่รองรับ:
 * - q, status(manual|auto), progress(open|in_progress|done|cancel),
 * - start(YYYY-MM-DD), end(YYYY-MM-DD), user_id, accept_id, min_code, max_code, priority, created_by
 * - scope=active|deleted|all (default: all)
 * - page (default 1), limit (default 20, max 100)
 * - sort:
 *     - (ไม่ส่ง) หรือ "recent" → created_at DESC, id DESC (พฤติกรรมเดิม)
 *     - urgent_first       → urgent มาก่อน แล้วค่อยล่าสุด
 *     - pp                 → 8 กลุ่ม: urgent+open → normal+open → urgent+in_progress → normal+in_progress → urgent+done → normal+done → urgent+cancel → normal+cancel
 */
router.get("/bugs", async (req, res) => {
  try {
    const {
      q,
      status,
      progress,
      start,
      end,
      user_id,
      accept_id,
      min_code,
      max_code,
      scope = "all",
      priority,
      created_by,
    } = req.query;

    // ---------- filters ----------
    const where = [];
    const params = [];

    if (scope === "deleted") where.push("b.is_deleted = 1");
    else if (scope === "active") where.push("b.is_deleted = 0"); // scope=all ไม่กรอง

    if (q) {
      where.push("b.description LIKE ?");
      params.push(`%${q}%`);
    }
    if (status) {
      where.push("b.status = ?");
      params.push(status);
    }
    if (progress) {
      where.push("b.progress = ?");
      params.push(progress);
    }
    if (user_id) {
      where.push("b.user_id = ?");
      params.push(toIntOrNull(user_id));
    }
    if (accept_id) {
      where.push("b.accept_id = ?");
      params.push(toIntOrNull(accept_id));
    }
    if (start) {
      where.push("b.created_at >= ?");
      params.push(`${start} 00:00:00`);
    }
    if (end) {
      where.push("b.created_at < DATE_ADD(?, INTERVAL 1 DAY)");
      params.push(end);
    }
    if (min_code) {
      where.push("b.status_code >= ?");
      params.push(toIntOrNull(min_code));
    }
    if (max_code) {
      where.push("b.status_code <= ?");
      params.push(toIntOrNull(max_code));
    }
    if (priority) {
      const pr = String(priority).toLowerCase();
      if (pr === "normal" || pr === "urgent") {
        where.push("b.priority = ?");
        params.push(pr);
      }
    }
    if (created_by) {
      where.push("b.created_by = ?");
      params.push(toIntOrNull(created_by));
    }

    const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";

    // ---------- pagination ----------
    const rawLimit = toIntOrNull(req.query.limit);
    const rawPage = toIntOrNull(req.query.page);

    const limit = Math.min(rawLimit || 20, 100); // default 20, cap 100
    const page = Math.max(rawPage || 1, 1);
    const offset = (page - 1) * limit;

    // ---------- count ทั้งหมดตามเงื่อนไข ----------
    const [[cnt]] = await pool.query(
      `SELECT COUNT(*) AS total
         FROM bug_reports b
         ${whereSql}`,
      params
    );
    const total = Number(cnt?.total || 0);
    const total_pages = Math.max(1, Math.ceil(total / limit));

    // ---------- order/sort ----------
    const sortKey = String(req.query.sort || "recent").toLowerCase();

    // ค่าดีฟอลต์ (พฤติกรรมเดิม)
    let orderBySql = `ORDER BY b.created_at DESC, b.id DESC`;

    if (sortKey === "urgent_first") {
      orderBySql = `ORDER BY (b.priority = 'urgent') DESC, b.created_at DESC, b.id DESC`;
    } else if (sortKey === "pp" || sortKey === "priority_progress") {
      // 8 กลุ่มตามที่สรุปไว้ + ใส่ normal เฉพาะให้ชัดเจน (หัวข้อ 2/4/6/8)
      orderBySql = `
        ORDER BY
          CASE
            WHEN LOWER(COALESCE(b.priority,'normal'))='urgent' AND b.progress='open'         THEN 1
            WHEN LOWER(COALESCE(b.priority,'normal'))='normal' AND b.progress='open'         THEN 2
            WHEN LOWER(COALESCE(b.priority,'normal'))='urgent' AND b.progress='in_progress'  THEN 3
            WHEN LOWER(COALESCE(b.priority,'normal'))='normal' AND b.progress='in_progress'  THEN 4
            WHEN LOWER(COALESCE(b.priority,'normal'))='urgent' AND b.progress='done'         THEN 5
            WHEN LOWER(COALESCE(b.priority,'normal'))='normal' AND b.progress='done'         THEN 6
            WHEN LOWER(COALESCE(b.priority,'normal'))='urgent' AND b.progress='cancel'       THEN 7
            WHEN LOWER(COALESCE(b.priority,'normal'))='normal' AND b.progress='cancel'       THEN 8
            ELSE 99
          END,
          b.created_at DESC, b.id DESC
      `;
    }

    // ---------- data สำหรับหน้านี้ ----------
    const sql = `
      SELECT
        b.*,
        COALESCE(ru.username, ru.name) AS reporter_name,
        COALESCE(au.username, au.name) AS accept_name,
        COALESCE(cu.username, cu.name) AS created_by_name,
        COALESCE(uu.username, uu.name) AS updated_by_name,
        (SELECT COUNT(*) FROM bug_images i WHERE i.bug_id = b.id AND i.is_deleted = 0) AS image_count
      FROM bug_reports b
      LEFT JOIN users ru ON ru.id = b.user_id
      LEFT JOIN users au ON au.id = b.accept_id
      LEFT JOIN users cu ON cu.id = b.created_by
      LEFT JOIN users uu ON uu.id = b.updated_by
      ${whereSql}
      ${orderBySql}
      LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.query(sql, [...params, limit, offset]);

    const startIndex = total === 0 ? 0 : offset + 1;
    const endIndex = Math.min(offset + limit, total);

    return res.json({
      success: true,
      data: rows,
      meta: {
        total,
        page,
        limit,
        total_pages,
        has_prev: page > 1,
        has_next: page < total_pages,
        range: { start: startIndex, end: endIndex },
      },
    });
  } catch (err) {
    console.error("GET /bugs error:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// -------------------- DETAIL: GET /bugs/:id --------------------
router.get("/bugs/:id", async (req, res) => {
  try {
    const id = toIntOrNull(req.params.id);

    const [bugs] = await pool.query(
      `
      SELECT
        b.*,
        COALESCE(ru.username, ru.name) AS reporter_name,
        COALESCE(au.username, au.name) AS accept_name,
        COALESCE(cu.username, cu.name) AS created_by_name,
        COALESCE(uu.username, uu.name) AS updated_by_name,
        (SELECT COUNT(*) FROM bug_images i WHERE i.bug_id = b.id AND i.is_deleted = 0) AS image_count
      FROM bug_reports b
      LEFT JOIN users ru ON ru.id = b.user_id
      LEFT JOIN users au ON au.id = b.accept_id
      LEFT JOIN users cu ON cu.id = b.created_by
      LEFT JOIN users uu ON uu.id = b.updated_by
      WHERE b.id = ?
      LIMIT 1
      `,
      [id]
    );
    const bug = bugs[0];
    if (!bug) return res.status(404).json({ error: "Not found" });

    const [images] = await pool.query(
      `SELECT id, image_path, original_name, mime_type, size_bytes, created_at
       FROM bug_images
       WHERE bug_id = ? AND is_deleted = 0
       ORDER BY id`,
      [id]
    );

    res.json({ bug, images });
  } catch (err) {
    console.error("GET /bugs/:id error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// -------------------- STATS: IN-PROGRESS BY ACCEPT --------------------
router.get("/workload", async (req, res) => {
  try {
    const scope = String(req.query.scope || "all").toLowerCase();

    const where = ["b.progress = 'in_progress'"];
    if (scope === "active") where.push("b.is_deleted = 0");
    else if (scope === "deleted") where.push("b.is_deleted = 1");

    const [rows] = await pool.query(
      `
      SELECT
        b.accept_id,
        CASE WHEN b.accept_id IS NULL THEN 'Unassigned'
             ELSE COALESCE(u.username, u.name, CONCAT('Unknown #', b.accept_id)) END AS accept_name,
        COUNT(*) AS in_progress_count
      FROM bug_reports b
      LEFT JOIN users u ON u.id = b.accept_id
      WHERE ${where.join(" AND ")}
      GROUP BY b.accept_id, accept_name
      ORDER BY in_progress_count DESC, accept_name ASC
      `
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    console.error("GET /workload error:", err);
    res.status(500).json({ success: false, error: "Server error" });
  }
});

// -------------------- CREATE (manual): POST /bugs --------------------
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
        priority,
      } = req.body;
      if (!description)
        return res.status(400).json({ error: "description is required" });

      const meId = toIntOrNull(req.user?.id);
      const acceptId = toIntOrNull(accept_id);
      // ผู้รายงานให้ใช้ meId (ไม่ต้องเช็ค role)
      const reporterId = toIntOrNull(bodyUserId) ?? meId;

      const p = priorityOrDefault(priority);

      await conn.beginTransaction();

      const [ins] = await conn.query(
        `INSERT INTO bug_reports
         (status, progress, priority, description, user_id, accept_id, created_by, updated_by)
         VALUES ('manual', COALESCE(?, 'open'), ?, ?, ?, ?, ?, ?)`,
        [progress || null, p, description, reporterId, acceptId, meId, meId]
      );
      const bugId = ins.insertId;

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
      res.json({
        success: true,
        id: bugId,
        images_added: files.length,
        priority:
          String(req.body?.priority || "").toLowerCase() === "urgent"
            ? "urgent"
            : "normal",
      });
    } catch (err) {
      try {
        await conn.rollback();
      } catch {}
      console.error("POST /bugs error:", err);
      res.status(500).json({ error: "Server error" });
    } finally {
      conn.release();
    }
  }
);

// -------------------- CREATE (auto): POST /bugs/auto --------------------
// auto500 = priority 'normal' เสมอ
router.post("/bugs/auto", async (req, res) => {
  try {
    const {
      description = null,
      status_code = null,
      url = null,
    } = req.body || {};
    if (!status_code && !description) {
      return res
        .status(400)
        .json({ error: "status_code or description is required" });
    }

    const statusCode = toIntOrNull(status_code);
    const meId = toIntOrNull(req.user?.id);

    const [ins] = await pool.query(
      `INSERT INTO bug_reports
       (status, progress, priority, description, status_code, url, created_by, updated_by)
       VALUES ('auto', 'open', 'normal', ?, ?, ?, ?, ?)`,
      [description, statusCode, url || null, meId, meId]
    );

    res.json({ success: true, id: ins.insertId, priority: "normal" });
  } catch (err) {
    console.error("POST /bugs/auto error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// -------------------- UPDATE: PATCH /bugs/:id --------------------
router.patch("/bugs/:id", authenticateToken, async (req, res) => {
  try {
    const id = Number.isFinite(+req.params.id) ? +req.params.id : null;
    if (!id) return res.status(400).json({ error: "Invalid bug id" });

    const body = { ...req.body };
    if ("accept_id" in body)
      body.accept_id =
        body.accept_id == null ? null : Math.trunc(+body.accept_id);
    if ("status_code" in body)
      body.status_code =
        body.status_code == null ? null : Math.trunc(+body.status_code);

    const allowed = [
      "description",
      "progress",
      "accept_id",
      "status",
      "status_code",
      "url",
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

    // ถ้าปิดงาน ให้ set closed_at/is_deleted
    const willClose =
      body?.progress && ["done", "cancel"].includes(String(body.progress));

    if (willClose) {
      fields.push("closed_at = COALESCE(closed_at, NOW())");
      fields.push("is_deleted = 1");
    }

    fields.push("updated_by = ?");
    params.push(req.user?.id == null ? null : Math.trunc(+req.user.id));

    if (!fields.length)
      return res.status(400).json({ error: "No fields to update" });

    params.push(id);

    const [r] = await pool.query(
      `UPDATE bug_reports SET ${fields.join(", ")} WHERE id = ?`,
      params
    );
    if (!r.affectedRows) return res.status(404).json({ error: "Not found" });

    // --- ปลดปิดเสียงตาม url ของบั๊กที่เพิ่งปิดงาน ---
    if (willClose) {
      const [[row]] = await pool.query(
        `SELECT url FROM bug_reports WHERE id = ?`,
        [id]
      );
      const urlPath = row?.url;
      if (urlPath) {
        try {
          await clearSquelchByUrl(urlPath);
        } catch (e) {
          console.error("[clearSquelchByUrl] failed:", e?.message);
        }
      }
    }

    res.json({ success: true, affectedRows: r.affectedRows });
  } catch (err) {
    console.error("PATCH /bugs/:id error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// -------------------- ACCEPT / UNACCEPT --------------------
router.post("/bugs/:id/accept", authenticateToken, async (req, res) => {
  try {
    const bugId = toIntOrNull(req.params.id);
    const meId = toIntOrNull(req.user?.id);
    if (!bugId) return res.status(400).json({ error: "Invalid bug id" });

    const [r] = await pool.query(
      `UPDATE bug_reports
         SET accept_id  = ?,
             progress   = 'in_progress',
             updated_by = ?,
             accepted_at = COALESCE(accepted_at, NOW())
       WHERE id = ?
         AND progress NOT IN ('done','cancel')`,
      [meId, meId, bugId]
    );

    if (!r.affectedRows)
      return res.status(404).json({ error: "Not found or already closed" });

    const [[who]] = await pool.query(
      "SELECT COALESCE(username, name) AS accept_name FROM users WHERE id = ? LIMIT 1",
      [meId]
    );

    res.json({
      success: true,
      bug_id: bugId,
      accept_id: meId,
      accept_name: who?.accept_name || null,
      progress: "in_progress",
    });
  } catch (err) {
    console.error("POST /bugs/:id/accept error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/bugs/:id/unaccept", authenticateToken, async (req, res) => {
  try {
    const bugId = toIntOrNull(req.params.id);
    const meId = toIntOrNull(req.user?.id);
    if (!bugId) return res.status(400).json({ error: "Invalid bug id" });

    await pool.query(
      `UPDATE bug_reports
         SET accept_id = NULL, updated_by = ?
       WHERE id = ?`,
      [meId, bugId]
    );

    res.json({ success: true, bug_id: bugId });
  } catch (err) {
    console.error("POST /bugs/:id/unaccept error:", err);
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
        "SELECT id FROM bug_reports WHERE id = ?",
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
      console.error("POST /bugs/:id/images error:", err);
      res.status(500).json({ error: "Server error" });
    } finally {
      conn.release();
    }
  }
);

// -------------------- DELETE BUG: SOFT or HARD --------------------
/**
 * DELETE /bugs/:id → soft delete + เปลี่ยน progress เป็น 'cancel' (หรือกำหนด ?progress=done)
 * DELETE /bugs/:id?hard=1 → hard delete (ลบไฟล์บนดิสก์ + ลบแถวใน DB)
 */
router.delete("/bugs/:id", authenticateToken, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const bugId = Number.isFinite(+req.params.id) ? +req.params.id : null;
    const meId = req.user?.id == null ? null : Math.trunc(+req.user.id);
    const hard = String(req.query.hard || "0") === "1";
    const softProgress = ["done", "cancel"].includes(
      String(req.query.progress || "").toLowerCase()
    )
      ? String(req.query.progress).toLowerCase()
      : "cancel";

    if (!bugId) return res.status(400).json({ error: "Invalid bug id" });

    await conn.beginTransaction();

    // ดึง url ก่อนเผื่อเอาไว้ปลด mute
    const [[orig]] = await conn.query(
      `SELECT url FROM bug_reports WHERE id = ? LIMIT 1`,
      [bugId]
    );
    const urlPath = orig?.url || null;

    if (hard) {
      const [imgs] = await conn.query(
        `SELECT image_path FROM bug_images WHERE bug_id = ?`,
        [bugId]
      );

      for (const img of imgs || []) {
        const rel = String(img.image_path || "").replace(/^\//, "");
        const abs = path.join(__dirname, "..", rel);
        try {
          if (fs.existsSync(abs)) fs.unlinkSync(abs);
        } catch (e) {
          console.error("[hard delete] unlink failed:", abs, e.message);
        }
      }

      await conn.query(`DELETE FROM bug_images WHERE bug_id = ?`, [bugId]);
      const [rBug] = await conn.query(`DELETE FROM bug_reports WHERE id = ?`, [
        bugId,
      ]);
      if (!rBug.affectedRows) {
        await conn.rollback();
        return res.status(404).json({ error: "Not found" });
      }

      await conn.commit();

      // hard delete ก็ถือว่าปิดงาน → ปลด mute ถ้ามี url
      if (urlPath) {
        try {
          await clearSquelchByUrl(urlPath);
        } catch (e) {
          console.error("[clearSquelchByUrl] hard failed:", e?.message);
        }
      }

      return res.json({
        success: true,
        hard_deleted: true,
        bug_id: bugId,
        images_deleted: (imgs || []).length,
      });
    }

    // ---- SOFT DELETE ----
    const [rBug] = await conn.query(
      `UPDATE bug_reports
         SET is_deleted = 1,
             deleted_at = NOW(),
             deleted_by = ?,
             progress = ?,
             closed_at = COALESCE(closed_at, NOW())
       WHERE id = ?`,
      [meId, softProgress, bugId]
    );
    if (!rBug.affectedRows) {
      await conn.rollback();
      return res.status(404).json({ error: "Not found" });
    }

    await conn.query(
      `UPDATE bug_images SET is_deleted = 1, deleted_at = NOW(), deleted_by = ? WHERE bug_id = ? AND is_deleted = 0`,
      [meId, bugId]
    );

    await conn.commit();

    // soft แล้ว progress เป็น done/cancel → ปลด mute
    if (urlPath && ["done", "cancel"].includes(softProgress)) {
      try {
        await clearSquelchByUrl(urlPath);
      } catch (e) {
        console.error("[clearSquelchByUrl] soft failed:", e?.message);
      }
    }

    return res.json({
      success: true,
      hard_deleted: false,
      bug_id: bugId,
      progress: softProgress,
    });
  } catch (err) {
    try {
      await conn.rollback();
    } catch {}
    console.error("DELETE /bugs/:id error:", err);
    return res.status(500).json({ error: "Server error" });
  } finally {
    conn.release();
  }
});

// -------------------- SUMMARY / ANALYTICS --------------------
router.get("/stats/summary", async (req, res) => {
  try {
    const scope = String(req.query.scope || "all").toLowerCase();
    const where =
      scope === "active"
        ? "is_deleted = 0"
        : scope === "deleted"
        ? "is_deleted = 1"
        : "1=1";

    const [rows] = await pool.query(
      `SELECT progress, COUNT(*) AS cnt
         FROM bug_reports
        WHERE ${where}
        GROUP BY progress`
    );
    const by_progress = { open: 0, in_progress: 0, done: 0, cancel: 0 };
    for (const r of rows) {
      const k = String(r.progress || "");
      if (k in by_progress) by_progress[k] = Number(r.cnt || 0);
    }

    const [[u]] = await pool.query(
      `
      SELECT
        SUM(CASE WHEN is_deleted=0 AND progress IN ('open','in_progress') THEN 1 ELSE 0 END) AS unresolved_total,
        SUM(CASE WHEN is_deleted=0 AND status='manual' AND progress IN ('open','in_progress') THEN 1 ELSE 0 END) AS unresolved_manual,
        SUM(CASE WHEN is_deleted=0 AND status='auto'   AND progress IN ('open','in_progress') THEN 1 ELSE 0 END) AS unresolved_auto,
        SUM(CASE WHEN is_deleted=0 AND status='auto'   AND status_code >= 500 AND progress IN ('open','in_progress') THEN 1 ELSE 0 END) AS unresolved_auto_5xx
      FROM bug_reports
      `
    );

    const [[a5]] = await pool.query(
      `SELECT COUNT(*) AS cnt
         FROM bug_reports
        WHERE is_deleted=0 AND status='auto' AND status_code >= 500`
    );

    res.json({
      by_progress,
      auto_5xx: Number(a5?.cnt || 0),
      unresolved_total: Number(u?.unresolved_total || 0),
      unresolved_manual: Number(u?.unresolved_manual || 0),
      unresolved_auto: Number(u?.unresolved_auto || 0),
      unresolved_auto_5xx: Number(u?.unresolved_auto_5xx || 0),
    });
  } catch (err) {
    console.error("GET /stats/summary error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;