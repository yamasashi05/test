// routes/assignments.js
'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

/* ────────────────────────────────────────────────────────────
 * Helpers & Guards
 * ──────────────────────────────────────────────────────────── */
function requireManager(req, res, next) {
  const role = (req.user?.role || '').toLowerCase();
  if (role === 'admin' || role === 'manager') return next();
  return res.status(403).json({ error: 'Forbidden' });
}
const pickDate = (s) => String(s || '').slice(0, 10);
const DEFAULT_PAYMENT_STATUS = 'ยังไม่ชำระ';
const sanitizeName = (s) => String(s || '').trim();
const sanitizeTaxId = (s) => {
  const t = String(s || '').trim();
  return t.length ? t : null; // ให้เป็น NULL ถ้าไม่ได้ส่งมา
};

// Socket emit helpers
const emitSafe = (req, event, payload) => {
  try {
    const io = req.app.get('io');
    if (!io) return;
    io.emit(event, payload);
  } catch (e) {
    // เงียบ ๆ ถ้าไม่มี io
  }
};
const emitUserRoom = (req, username, event, payload) => {
  try {
    if (!username) return;
    const io = req.app.get('io');
    if (!io) return;
    io.to(`user:${username}`).emit(event, payload);
  } catch { }
};

// ดึง Assignment แบบ join พร้อมข้อมูลบริษัท/หมวด
async function getAssignmentJoined(id) {
  const [rows] = await db
    .promise()
    .query(
      `
      SELECT a.*,
             c.company_name, c.tax_id,
             wc.code AS category_code
      FROM ts_assignments a
      JOIN v_companies c ON c.company_id = a.company_id
      LEFT JOIN ts_work_categories wc ON wc.id = a.category_id
      WHERE a.id = ?
      LIMIT 1
      `,
      [id]
    );
  return rows[0] || null;
}

router.use(authenticateToken);

/* ────────────────────────────────────────────────────────────
 * Companies (+ Tags)
 *   - POST /companies
 *   - GET  /companies?q=
 *   - GET  /companies/:company_id/tags
 *   - POST /companies/:company_id/tags
 *   - DELETE /companies/:company_id/tags/:tag
 *   - DELETE /companies/:company_id
 * ──────────────────────────────────────────────────────────── */

// POST /api/assign/companies  { company_name, tax_id? }  (manager/admin)
router.post('/companies', requireManager, async (req, res) => {
  try {
    const company_name = sanitizeName(req.body?.company_name);
    const tax_id = sanitizeTaxId(req.body?.tax_id);

    if (!company_name) {
      return res.status(400).json({ error: 'company_name is required' });
    }
    if (company_name.length > 255) {
      return res.status(400).json({ error: 'company_name too long (max 255)' });
    }
    if (tax_id && tax_id.length > 64) {
      return res.status(400).json({ error: 'tax_id too long (max 64)' });
    }

    // ป้องกันซ้ำ: ชื่อ + เลขผู้เสียภาษี
    const [dups] = await db
      .promise()
      .query(
        `SELECT id
           FROM financialsubmission2024
          WHERE LOWER(company_name)=LOWER(?)
            AND COALESCE(tax_id,'') = COALESCE(?, '')
          LIMIT 1`,
        [company_name, tax_id]
      );
    if (dups.length) {
      return res
        .status(409)
        .json({ error: 'Company already exists', company_id: dups[0].id });
    }

    const [ins] = await db
      .promise()
      .query(
        `INSERT INTO financialsubmission2024 (company_name, tax_id, payment_status)
         VALUES (?,?,?)`,
        [company_name, tax_id, DEFAULT_PAYMENT_STATUS]
      );

    const [rows] = await db
      .promise()
      .query(
        `SELECT id AS company_id, company_name, tax_id
           FROM financialsubmission2024
          WHERE id=?`,
        [ins.insertId]
      );

    const company = rows[0];
    res.status(201).json(company);

    // 🔔 Realtime
    emitSafe(req, 'company:created', company);
  } catch (err) {
    console.error('POST /assign/companies error:', err);
    if (err?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Company already exists (unique constraint)' });
    }
    res.status(500).json({ error: 'Failed to create company' });
  }
});

// GET /api/assign/companies?q=
router.get('/companies', async (req, res) => {
  const q = String(req.query.q || '').trim();
  try {
    let sql = `SELECT company_id, company_name, tax_id FROM v_companies`;
    const params = [];
    if (q) {
      sql += ` WHERE company_name LIKE ? OR tax_id LIKE ?`;
      params.push(`%${q}%`, `%${q}%`);
    }
    sql += ` ORDER BY company_name ASC LIMIT 200`;
    const [rows] = await db.promise().query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('GET /assign/companies error:', err);
    res.status(500).json({ error: 'Failed to fetch companies' });
  }
});

// GET /api/assign/companies/:company_id/tags
router.get('/companies/:company_id/tags', async (req, res) => {
  const company_id = Number(req.params.company_id);
  try {
    const [rows] = await db
      .promise()
      .query(
        `SELECT tag FROM ts_company_tags WHERE company_id=? ORDER BY tag ASC`,
        [company_id]
      );
    res.json(rows.map((r) => r.tag));
  } catch (err) {
    console.error('GET /assign/company/tags error:', err);
    res.status(500).json({ error: 'Failed to fetch tags' });
  }
});

// POST /api/assign/companies/:company_id/tags { tag }
router.post('/companies/:company_id/tags', requireManager, async (req, res) => {
  const company_id = Number(req.params.company_id);
  const tag = String(req.body.tag || '').trim();
  if (!tag) return res.status(400).json({ error: 'tag is required' });
  try {
    await db
      .promise()
      .query(
        `INSERT IGNORE INTO ts_company_tags (company_id, tag) VALUES (?, ?)`,
        [company_id, tag]
      );
    res.json({ ok: true });

    // 🔔 Realtime
    emitSafe(req, 'company:tag-added', { company_id, tag });
  } catch (err) {
    console.error('POST /assign/company/tags error:', err);
    res.status(500).json({ error: 'Failed to add tag' });
  }
});

// DELETE /api/assign/companies/:company_id/tags/:tag
router.delete(
  '/companies/:company_id/tags/:tag',
  requireManager,
  async (req, res) => {
    const company_id = Number(req.params.company_id);
    const tag = decodeURIComponent(String(req.params.tag || ''));
    try {
      await db
        .promise()
        .query(`DELETE FROM ts_company_tags WHERE company_id=? AND tag=?`, [
          company_id,
          tag,
        ]);
      res.json({ ok: true });

      // 🔔 Realtime
      emitSafe(req, 'company:tag-removed', { company_id, tag });
    } catch (err) {
      console.error('DELETE /assign/company/tags error:', err);
      res.status(500).json({ error: 'Failed to remove tag' });
    }
  }
);

// DELETE /api/assign/companies/:company_id
router.delete('/companies/:company_id', requireManager, async (req, res) => {
  const company_id = Number(req.params.company_id || 0);
  if (!company_id) return res.status(400).json({ error: 'invalid company_id' });

  let conn;
  try {
    conn = await db.promise().getConnection();
    await conn.beginTransaction();

    // ล็อกเรคคอร์ดบริษัทไว้ก่อน (ถ้าไม่มี → 404)
    const [existRows] = await conn.query(
      `SELECT id FROM financialsubmission2024 WHERE id=? FOR UPDATE`,
      [company_id]
    );
    if (existRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'Company not found' });
    }

    // ตรวจการอ้างอิงจาก assignments
    const [[ref]] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM ts_assignments WHERE company_id=?`,
      [company_id]
    );
    if (ref.cnt > 0) {
      await conn.rollback();
      return res.status(409).json({
        error: 'Cannot delete: company is referenced by assignments',
        references: ref.cnt,
      });
    }

    // ลบแท็กก่อน (ถ้ามี)
    await conn.query(`DELETE FROM ts_company_tags WHERE company_id=?`, [
      company_id,
    ]);

    // ลบบริษัท
    await conn.query(`DELETE FROM financialsubmission2024 WHERE id=?`, [
      company_id,
    ]);

    await conn.commit();
    res.json({ ok: true, company_id });

    // 🔔 Realtime
    emitSafe(req, 'company:deleted', { company_id });
  } catch (err) {
    if (conn) try { await conn.rollback(); } catch { }
    console.error('DELETE /assign/companies/:company_id error:', err);
    res.status(500).json({ error: 'Failed to delete company' });
  } finally {
    if (conn) conn.release();
  }
});

/* ────────────────────────────────────────────────────────────
 * Work Categories & Membership
 * ──────────────────────────────────────────────────────────── */

// GET /api/assign/categories
router.get('/categories', async (_req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query(
        `SELECT id, code, name_th, name_en, is_active
           FROM ts_work_categories
          ORDER BY is_active DESC, code ASC`
      );
    res.json(rows);
  } catch (err) {
    console.error('GET /assign/categories error:', err);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// POST /api/assign/categories
router.post('/categories', requireManager, async (req, res) => {
  const { code, name_th, name_en = null, is_active = 1 } = req.body || {};
  if (!code || !name_th)
    return res.status(400).json({ error: 'code and name_th are required' });
  try {
    const [r] = await db
      .promise()
      .query(
        `INSERT INTO ts_work_categories (code, name_th, name_en, is_active)
         VALUES (?,?,?,?)`,
        [code, name_th, name_en, is_active ? 1 : 0]
      );
    const [rows] = await db
      .promise()
      .query(`SELECT * FROM ts_work_categories WHERE id=?`, [r.insertId]);
    const row = rows[0];
    res.status(201).json(row);

    // 🔔 Realtime
    emitSafe(req, 'category:created', row);
  } catch (err) {
    console.error('POST /assign/categories error:', err);
    res
      .status(400)
      .json({ error: err?.sqlMessage || err?.message || 'Failed to create category' });
  }
});

// PATCH /api/assign/categories/:id
router.patch('/categories/:id', requireManager, async (req, res) => {
  const id = Number(req.params.id);
  const fields = [];
  const params = [];
  ['code', 'name_th', 'name_en', 'is_active'].forEach((k) => {
    if (req.body[k] !== undefined) {
      fields.push(`${k}=?`);
      params.push(k === 'is_active' ? (req.body[k] ? 1 : 0) : req.body[k]);
    }
  });
  if (fields.length === 0) return res.status(400).json({ error: 'No fields' });
  try {
    await db
      .promise()
      .query(
        `UPDATE ts_work_categories
            SET ${fields.join(', ')}, updated_at=NOW()
          WHERE id=?`,
        [...params, id]
      );
    const [rows] = await db
      .promise()
      .query(`SELECT * FROM ts_work_categories WHERE id=?`, [id]);
    const row = rows[0];
    res.json(row);

    // 🔔 Realtime
    emitSafe(req, 'category:updated', row);
  } catch (err) {
    console.error('PATCH /assign/categories error:', err);
    res
      .status(400)
      .json({ error: err?.sqlMessage || err?.message || 'Failed to update category' });
  }
});

// GET /api/assign/categories/:id/members
router.get('/categories/:id/members', async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [rows] = await db
      .promise()
      .query(
        `SELECT uc.id, uc.username, uc.role
           FROM ts_user_categories uc
          WHERE uc.category_id=?
          ORDER BY uc.role DESC, uc.username ASC`,
        [id]
      );
    res.json(rows);
  } catch (err) {
    console.error('GET /assign/category/members error:', err);
    res.status(500).json({ error: 'Failed to fetch members' });
  }
});

// POST /api/assign/categories/:id/members { username, role }
router.post('/categories/:id/members', requireManager, async (req, res) => {
  const id = Number(req.params.id);
  const { username, role = 'member' } = req.body || {};
  if (!username) return res.status(400).json({ error: 'username is required' });
  try {
    await db
      .promise()
      .query(
        `INSERT INTO ts_user_categories (username, category_id, role)
         VALUES (?,?,?)
         ON DUPLICATE KEY UPDATE role=VALUES(role)`,
        [username, id, role === 'lead' ? 'lead' : 'member']
      );
    res.json({ ok: true });

    // 🔔 Realtime
    emitSafe(req, 'category:members-updated', { category_id: id });
  } catch (err) {
    console.error('POST /assign/category/members error:', err);
    res.status(500).json({ error: 'Failed to upsert member' });
  }
});

// DELETE /api/assign/categories/:id/members/:username
router.delete(
  '/categories/:id/members/:username',
  requireManager,
  async (req, res) => {
    const id = Number(req.params.id);
    const username = String(req.params.username || '').trim();
    try {
      await db
        .promise()
        .query(
          `DELETE FROM ts_user_categories WHERE category_id=? AND username=?`,
          [id, username]
        );
      res.json({ ok: true });

      // 🔔 Realtime
      emitSafe(req, 'category:members-updated', { category_id: id });
    } catch (err) {
      console.error('DELETE /assign/category/members error:', err);
      res.status(500).json({ error: 'Failed to remove member' });
    }
  }
);

/* ────────────────────────────────────────────────────────────
 * Assignments
 * ──────────────────────────────────────────────────────────── */

// GET /api/assign/assignments/:id
router.get('/assignments/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'invalid id' });

  try {
    const row = await getAssignmentJoined(id);
    if (!row) return res.status(404).json({ error: 'Not found' });

    const role = (req.user?.role || '').toLowerCase();
    const privileged = role === 'admin' || role === 'manager';

    // ผู้ใช้ทั่วไปห้ามเปิดดูของคนอื่น
    if (!privileged && row.assignee_username !== req.user?.username) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    res.json(row);
  } catch (err) {
    console.error('GET /assign/assignments/:id error:', err);
    res.status(500).json({ error: 'Failed to fetch assignment' });
  }
});

// GET /api/assign/assignments?company_id=&category_id=&status=&assignee|assignee_username=&q=&tag=&date_from=&date_to=
router.get('/assignments', async (req, res) => {
  const company_id = req.query.company_id ? Number(req.query.company_id) : null;
  const category_id = req.query.category_id ? Number(req.query.category_id) : null;
  const status = req.query.status ? String(req.query.status) : null;

  // รองรับได้ทั้งสองชื่อ
  const requestedAssignee =
    (req.query.assignee_username ? String(req.query.assignee_username) : null) ||
    (req.query.assignee ? String(req.query.assignee) : null);

  const q = String(req.query.q || '').trim();
  const tag = String(req.query.tag || '').trim();
  const df = pickDate(req.query.date_from);
  const dt = pickDate(req.query.date_to);

  const role = (req.user?.role || '').toLowerCase();
  const privileged = role === 'admin' || role === 'manager';
  const me = req.user?.username;

  try {
    let sql = `
      SELECT a.*,
             c.company_name, c.tax_id,
             wc.code AS category_code
      FROM ts_assignments a
      JOIN v_companies c ON c.company_id = a.company_id
      LEFT JOIN ts_work_categories wc ON wc.id = a.category_id
    `;
    const where = [];
    const params = [];

    // จำกัดสิทธิ์การมองเห็น: ผู้ใช้ทั่วไปถูกบังคับให้เห็นเฉพาะของตัวเอง
    if (!privileged) {
      where.push(`a.assignee_username = ?`);
      params.push(me);
    } else if (requestedAssignee) {
      where.push(`a.assignee_username = ?`);
      params.push(requestedAssignee);
    }

    if (company_id) { where.push(`a.company_id = ?`); params.push(company_id); }
    if (category_id) { where.push(`a.category_id = ?`); params.push(category_id); }
    if (status) { where.push(`a.status = ?`); params.push(status); }
    if (q) { where.push(`(a.title LIKE ? OR a.description LIKE ?)`); params.push(`%${q}%`, `%${q}%`); }
    if (df) { where.push(`(a.due_date IS NULL OR a.due_date >= ?)`); params.push(df); }
    if (dt) { where.push(`(a.due_date IS NULL OR a.due_date <= ?)`); params.push(dt); }

    // filter by company tag, if provided
    if (tag) {
      sql += ` JOIN ts_company_tags ct ON ct.company_id = a.company_id `;
      where.push(`ct.tag = ?`);
      params.push(tag);
    }

    if (where.length) sql += ` WHERE ` + where.join(' AND ');
    sql += `
      ORDER BY
        FIELD(a.status,'open','in_progress','blocked','ready_for_review','done','cancelled'),
        a.priority DESC,
        a.due_date IS NULL,   -- NULLS LAST
        a.due_date ASC,
        a.updated_at DESC
      LIMIT 500
    `;
    const [rows] = await db.promise().query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('GET /assign/assignments error:', err);
    res.status(500).json({ error: 'Failed to fetch assignments' });
  }
});

// POST /api/assign/assignments
router.post('/assignments', requireManager, async (req, res) => {
  const {
    company_id, title, description = null, category_id = null,
    priority = 'normal', status = 'open',
    assignee_username = null, reviewer_username = null, due_date = null
  } = req.body || {};
  if (!company_id || !title)
    return res.status(400).json({ error: 'company_id and title are required' });

  try {
    const created_by = req.user.username;
    const [r] = await db
      .promise()
      .query(
        `INSERT INTO ts_assignments
         (company_id, title, description, category_id, priority, status,
          assignee_username, reviewer_username, due_date, created_by)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [
          company_id, title, description, category_id, priority, status,
          assignee_username, reviewer_username, due_date, created_by,
        ]
      );

    // ดึง row รวมข้อมูลบริษัท/หมวด เพื่อส่งกลับ + emit
    const joined = await getAssignmentJoined(r.insertId);
    if (!joined) {
      // fallback เผื่อ view/joins มีปัญหา
      const [rows] = await db
        .promise()
        .query(`SELECT * FROM ts_assignments WHERE id=?`, [r.insertId]);
      res.status(201).json(rows[0]);
      emitSafe(req, 'assign:created', rows[0]);
      emitUserRoom(req, assignee_username, 'assign:mine', { action: 'created', row: rows[0] });
      return;
    }

    res.status(201).json(joined);

    // 🔔 Realtime
    emitSafe(req, 'assign:created', joined);
    emitUserRoom(req, joined.assignee_username, 'assign:mine', { action: 'created', row: joined });
  } catch (err) {
    console.error('POST /assign/assignments error:', err);
    res
      .status(400)
      .json({ error: err?.sqlMessage || err?.message || 'Failed to create assignment' });
  }
});

// อนุญาต transition (workflow)
const ALLOWED = {
  open: ['in_progress', 'blocked', 'cancelled', 'ready_for_review'], // เปิดทางให้ข้ามไปส่งตรวจได้
  in_progress: ['blocked', 'ready_for_review', 'cancelled'],
  blocked: ['in_progress', 'cancelled', 'ready_for_review'],
  ready_for_review: ['done', 'in_progress', 'blocked', 'cancelled'],
  done: [],
  cancelled: []
};

// PATCH /api/assign/assignments/:id
// PATCH /api/assign/assignments/:id
router.patch('/assignments/:id', requireManager, async (req, res) => {
  const id = Number(req.params.id);
  const allowed = [
    'title', 'description', 'category_id', 'priority', 'status',
    'assignee_username', 'reviewer_username', 'due_date', 'company_id'
  ];

  // optional: ให้ FE ส่ง updated_at ล่าสุดมาด้วยเพื่อกันชน
  const ifMatch = req.body.updated_at || req.body.if_match_updated_at || null;

  const conn = await db.promise().getConnection();
  try {
    await conn.beginTransaction();

    // อ่านของเดิมก่อนเพื่อตรวจ transition/เปรียบเทียบ
    const [curRows] = await conn.query(`SELECT * FROM ts_assignments WHERE id=? FOR UPDATE`, [id]);
    if (!curRows.length) {
      await conn.rollback();
      return res.status(404).json({ error: 'Not found' });
    }
    const cur = curRows[0];
    const oldStatus = cur.status;

    // เตรียมชุดอัปเดต
    const set = [];
    const params = [];
    for (const k of allowed) {
      if (req.body[k] !== undefined) {
        set.push(`${k}=?`);
        params.push(req.body[k]);
      }
    }

    // ถ้ามีการเปลี่ยนสถานะ → ตรวจ workflow
    if (req.body.status !== undefined) {
      const from = cur.status;
      const to = String(req.body.status);
      if (!ALLOWED[from]?.includes(to)) {
        await conn.rollback();
        return res.status(400).json({ error: `Invalid status transition: ${from} → ${to}` });
      }

      // "ready_for_review" ต้องมี reviewer
      if (to === 'ready_for_review' && !cur.reviewer_username && !req.body.reviewer_username) {
        await conn.rollback();
        return res.status(400).json({ error: 'Reviewer is required before submitting for review' });
      }

      // "done" อนุญาตเฉพาะ reviewer หรือ manager/admin และบันทึก reviewed_by/at
      if (to === 'done') {
        const who = req.user?.username;
        const role = (req.user?.role || 'user').toLowerCase();
        const isReviewer = who && (who === cur.reviewer_username || who === req.body.reviewer_username);
        const isPower = role === 'admin' || role === 'manager';
        if (!isReviewer && !isPower) {
          await conn.rollback();
          return res.status(403).json({ error: 'Only reviewer or manager/admin can approve (done)' });
        }
        set.push(`reviewed_by=?`, `reviewed_at=NOW()`);
        params.push(who || cur.reviewer_username || null);
      }
    }

    if (set.length === 0) {
      await conn.rollback();
      return res.status(400).json({ error: 'No fields' });
    }

    // Optimistic locking (ถ้า FE ส่ง updated_at มา)
    const where = ['id=?'];
    const whereParams = [id];
    if (ifMatch) {
      where.push('updated_at = ?');
      whereParams.push(new Date(ifMatch));
    }

    const [r] = await conn.query(
      `UPDATE ts_assignments SET ${set.join(', ')}, updated_at=NOW() WHERE ${where.join(' AND ')}`,
      [...params, ...whereParams]
    );

    if (ifMatch && r.affectedRows === 0) {
      await conn.rollback();
      return res.status(409).json({ error: 'conflict: stale data (updated_at mismatch)' });
    }

    // บันทึกประวัติการเปลี่ยนสถานะ
    const newStatus = req.body.status !== undefined ? String(req.body.status) : oldStatus;
    if (newStatus !== oldStatus) {
      await conn.query(
        `INSERT INTO ts_assignment_status_log (assignment_id, old_status, new_status, changed_by)
         VALUES (?,?,?,?)`,
        [id, oldStatus, newStatus, req.user?.username || 'system']
      );
    }

    await conn.commit();

    // ส่งผลลัพธ์แบบ join
    const joined = await getAssignmentJoined(id);
    if (!joined) {
      const [rows] = await db.promise().query(`SELECT * FROM ts_assignments WHERE id=?`, [id]);
      const row = rows[0];
      res.json(row);
      emitSafe(req, 'assign:updated', row);
      emitUserRoom(req, row.assignee_username, 'assign:mine', { action: 'updated', row });
      return;
    }

    res.json(joined);
    emitSafe(req, 'assign:updated', joined);
    emitUserRoom(req, joined.assignee_username, 'assign:mine', { action: 'updated', row: joined });
  } catch (err) {
    try { await conn.rollback(); } catch {}
    console.error('PATCH /assign/assignments error:', err);
    res.status(400).json({ error: err?.sqlMessage || err?.message || 'Failed to update assignment' });
  } finally {
    conn.release();
  }
});


// DELETE /api/assign/assignments/:id
router.delete('/assignments/:id', requireManager, async (req, res) => {
  const id = Number(req.params.id);
  try {
    // เก็บ assignee เดิมไว้ยิงห้องส่วนตัวได้ (ถ้าต้องการ)
    const [cur] = await db.promise().query(`SELECT assignee_username FROM ts_assignments WHERE id=?`, [id]);
    const assignee = cur?.[0]?.assignee_username || null;

    await db.promise().query(`DELETE FROM ts_assignments WHERE id=?`, [id]);
    res.json({ ok: true });

    // 🔔 Realtime
    emitSafe(req, 'assign:deleted', { id });
    emitUserRoom(req, assignee, 'assign:mine', { action: 'deleted', id });
  } catch (err) {
    console.error('DELETE /assign/assignments error:', err);
    res.status(500).json({ error: 'Failed to delete assignment' });
  }
});

function requireUser(req, res, next) {
  if (req.user && req.user.username && (req.user.role || '') !== 'guest') return next();
  return res.status(401).json({ error: 'Unauthorized' });
}

// GET /api/assign/dashboard/summary
router.get('/dashboard/summary', requireUser, async (req, res) => {
  const df = pickDate(req.query.date_from) || '1900-01-01';
  const dt = pickDate(req.query.date_to) || '2999-12-31';
  const graw = (req.query.granularity || 'month').toString();
  const G = (['day','week','month'].includes(graw) ? graw : 'month');

  const where = [];
  const params = [];

  // ฟิลเตอร์ช่วงตาม due_date เหมือนลิสต์หน้า assignments
  where.push('(a.due_date IS NULL OR a.due_date >= ?)');
  params.push(df);
  where.push('(a.due_date IS NULL OR a.due_date <= ?)');
  params.push(dt);

  const W = where.length ? ('WHERE ' + where.join(' AND ')) : '';

  try {
    // 1) totals (sum final_time_seconds)
    const [[tot]] = await db.promise().query(
      `SELECT COALESCE(SUM(a.final_time_seconds),0) AS total_seconds
         FROM ts_assignments a ${W}`, params);

    // 2) status counts
    const [[st]] = await db.promise().query(
      `SELECT
          SUM(a.status='done')          AS done_count,
          SUM(a.status<>'done')         AS not_done_count,
          SUM(a.status='in_progress')   AS in_progress_count,
          COUNT(*)                      AS total
        FROM ts_assignments a ${W}`, params);

    // 3) categories (left join กับทุกหมวดเพื่อไม่ให้หมวดที่ไม่มีงานหาย)
    const [cats] = await db.promise().query(
      `SELECT
          wc.id AS category_id,
          COALESCE(NULLIF(wc.name_th,''), NULLIF(wc.name_en,''), wc.code, CONCAT('Category #', wc.id)) AS category_name,
          COALESCE(SUM(a.final_time_seconds),0) AS total_seconds,
          COUNT(a.id) AS total_tasks,
          SUM(a.status='done') AS done_tasks,
          SUM(a.status='in_progress') AS in_progress_tasks
        FROM ts_work_categories wc
        LEFT JOIN ts_assignments a ON a.category_id = wc.id
          ${W ? W.replace('WHERE', 'WHERE') : ''}
        GROUP BY wc.id, category_name
        ORDER BY total_seconds DESC, done_tasks DESC`
      ,
      params
    );

    // 4) overall expected vs completed (ตีความ expected=งานทั้งหมดในช่วง; completed=done)
    const overall = {
      expected_total: st.total,
      completed_total: st.done_count
    };

    // 5) timeseries by reviewed_at (เวลาจบงาน)
    const groupExpr =
      G === 'day'
        ? `DATE_FORMAT(a.reviewed_at,'%Y-%m-%d')`
        : G === 'week'
        ? `DATE_FORMAT(a.reviewed_at, '%x-W%v')`  // ISO week
        : `DATE_FORMAT(a.reviewed_at,'%Y-%m')`;

    const [tsRows] = await db.promise().query(
      `SELECT ${groupExpr} AS bucket,
              COALESCE(SUM(a.final_time_seconds),0) AS seconds,
              SUM(a.status='done') AS done_tasks
         FROM ts_assignments a
        ${W ? W + ' AND ' : 'WHERE '} a.reviewed_at IS NOT NULL
        GROUP BY bucket
        ORDER BY bucket ASC`,
      params
    );

    res.json({
      totals: tot,
      status: st,
      categories: cats,
      overall,
      timeseries: { granularity: G, points: tsRows }
    });
  } catch (err) {
    console.error('GET /assign/dashboard/summary error:', err);
    res.status(500).json({ error: 'Failed to build dashboard' });
  }
});


/* ────────────────────────────────────────────────────────────
 * Suggest helpers
 * ──────────────────────────────────────────────────────────── */



// แนะนำผู้รับงานจากหมวดหมู่ (ใครอยู่กลุ่มนี้)
router.get('/suggest/assignees', async (req, res) => {
  const category_id = Number(req.query.category_id || 0);
  if (!category_id) return res.status(400).json({ error: 'category_id is required' });
  try {
    const [rows] = await db
      .promise()
      .query(
        `SELECT uc.username, uc.role
           FROM ts_user_categories uc
          WHERE uc.category_id=?
          ORDER BY uc.role DESC, uc.username ASC`,
        [category_id]
      );
    res.json(rows);
  } catch (err) {
    console.error('GET /assign/suggest/assignees error:', err);
    res.status(500).json({ error: 'Failed to suggest assignees' });
  }
});

module.exports = router;
