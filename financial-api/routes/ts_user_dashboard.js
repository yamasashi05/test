// routes/ts_user_dashboard.js
'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db'); // mysql2 pool (createPool)
const authenticateToken = require('../middleware/authenticateToken');

router.use(authenticateToken);

/* =========================
 * Helpers (generic)
 * ========================= */

const pad2 = (n) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};
const pickDate = (s, dflt) => {
  const v = (s || dflt || '').toString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : today();
};

// sanitize department text and detect “Unassigned”
function sanitizeDepartment(depRaw) {
  const dep = (depRaw || '').toString().trim();
  const low = dep.toLowerCase();
  const isUnassigned = !dep || low === 'unassigned' || low === 'n/a' || low === 'na';
  return { dep, isUnassigned };
}

// นิยาม “นาทีที่มีผลจริง”: confirmed_minutes (>0) มิฉะนั้นใช้ duration_minutes
// คืนเป็น snippet SQL พร้อม alias
function sumEffectiveMinutesExpr(alias = 'minutes') {
  const expr = `SUM(CASE WHEN e.confirmed_minutes > 0 THEN e.confirmed_minutes ELSE e.duration_minutes END)`;
  return `${expr} AS ${alias}`;
}

async function tableExists(pool, tableName) {
  const [[row]] = await pool.query(
    `SELECT COUNT(*) AS cnt
       FROM information_schema.tables
      WHERE table_schema = DATABASE()
        AND table_name = ?`,
    [tableName]
  );
  return Number(row?.cnt || 0) > 0;
}
async function columnExists(pool, table, col) {
  const [[row]] = await pool.query(
    `SELECT COUNT(*) AS cnt
       FROM information_schema.columns
      WHERE table_schema = DATABASE()
        AND table_name = ?
        AND column_name = ?`,
    [table, col]
  );
  return Number(row?.cnt || 0) > 0;
}

/* =========================
 * Resolvers (table/columns)
 * ========================= */

async function resolveAssignmentTable(pool) {
  if (await tableExists(pool, 'ts_assignments')) return 'ts_assignments';
  if (await tableExists(pool, 'ts_assignment')) return 'ts_assignment';
  if (await tableExists(pool, 'assignments')) return 'assignments';
  return null;
}

/** ตารางหมวดงาน (รองรับสะกดผิด ts_work_categoreis) */
async function resolveWorkCategoriesTable(pool) {
  if (await tableExists(pool, 'ts_work_categories')) return 'ts_work_categories';
  if (await tableExists(pool, 'ts_work_categoreis')) return 'ts_work_categoreis'; // typo support
  return null;
}

/** ชื่อ category ตาม schema ที่ให้มา: name_th > name_en > code */
async function categoryNameExpr(pool, catTable) {
  const pref = ['name_th', 'name_en', 'code'];
  for (const c of pref) {
    if (await columnExists(pool, catTable, c)) return `c.${c}`;
  }
  const fallback = ['name', 'title', 'category_name'];
  for (const c of fallback) {
    if (await columnExists(pool, catTable, c)) return `c.${c}`;
  }
  return `'Unassigned'`;
}

// alias เพื่อ reuse
async function catNameExpr(pool, catTable) {
  return await categoryNameExpr(pool, catTable);
}

/* =========================
 * Department helpers (summary lists)
 * ========================= */

async function fetchDepartmentUsers(pool, { from, to, department, username }) {
  const assignmentTable = await resolveAssignmentTable(pool);
  const catTable = await resolveWorkCategoriesTable(pool);
  const { dep, isUnassigned } = sanitizeDepartment(department);

  // ไม่มี assignments → รวมผู้ใช้โดยไม่สนหมวด
  if (!assignmentTable) {
    const params = username ? [from, to, username] : [from, to];
    const sql = `
      SELECT e.username,
             COUNT(*) AS entry_count,
             ${sumEffectiveMinutesExpr('minutes')}
        FROM ts_entries e
        JOIN ts_days d ON d.id = e.day_id
       WHERE d.work_date BETWEEN ? AND ?
         ${username ? 'AND e.username = ?' : ''}
       GROUP BY e.username
       ORDER BY minutes DESC, entry_count DESC`;
    const [rows] = await pool.query(sql, params);
    return rows;
  }

  // ไม่มีตารางหมวดงาน → รองรับทั้ง Unassigned / Assigned
  if (!catTable) {
    const params = username ? [from, to, username] : [from, to];
    const whereAssigned = isUnassigned ? 'e.assignment_id IS NULL' : 'e.assignment_id IS NOT NULL';
    const sql = `
      SELECT e.username,
             COUNT(*) AS entry_count,
             ${sumEffectiveMinutesExpr('minutes')}
        FROM ts_entries e
        JOIN ts_days d ON d.id = e.day_id
       WHERE d.work_date BETWEEN ? AND ?
         AND ${whereAssigned}
         ${username ? 'AND e.username = ?' : ''}
       GROUP BY e.username
       ORDER BY minutes DESC, entry_count DESC`;
    const [rows] = await pool.query(sql, params);
    return rows;
  }

  // มีทั้ง assignments + categories → ใช้ชื่อหมวดเดียวกับสรุป
  const catExpr = await catNameExpr(pool, catTable);
  const params = [];
  const sql = `
    SELECT e.username,
           COUNT(*) AS entry_count,
           ${sumEffectiveMinutesExpr('minutes')}
      FROM ts_entries e
      JOIN ts_days d             ON d.id = e.day_id
      LEFT JOIN ${assignmentTable} a ON a.id = e.assignment_id
      LEFT JOIN ${catTable} c        ON c.id = a.category_id
     WHERE d.work_date BETWEEN ? AND ?
       AND (
            (${isUnassigned ? '1=1' : '0=1'} AND (e.assignment_id IS NULL OR a.category_id IS NULL))
         ${!isUnassigned ? `OR (${catExpr} = ?)` : ''}
       )
     ${username ? 'AND e.username = ?' : ''}
     GROUP BY e.username
     ORDER BY minutes DESC, entry_count DESC`;
  params.push(from, to);
  if (!isUnassigned) params.push(dep);
  if (username) params.push(username);
  const [rows] = await pool.query(sql, params);
  return rows;
}

/* =========================
 * Aggregator (Main dashboard)
 * ========================= */

/**
 * GET /api/ts/user-dashboard?from&to&username
 */
router.get('/', async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const username = (req.query.username || '').trim() || null;

  const pool = db.promise();

  try {
    const hasVUserDayDuration = await tableExists(pool, 'v_ts_user_day_duration');
    const assignmentTable = await resolveAssignmentTable(pool);

    /* Card 1 — total duration (minutes) */
    const [[c1]] = await pool.query(
      `SELECT COALESCE(SUM(e.duration_minutes),0) AS minutes
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date BETWEEN ? AND ?
          AND (? IS NULL OR e.username = ?)`,
      [from, to, username, username]
    );

    /* Card 2 — entries (count + sample) */
    const [[c2count]] = await pool.query(
      `SELECT COUNT(*) AS entry_count
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date BETWEEN ? AND ?
          AND (? IS NULL OR e.username = ?)`,
      [from, to, username, username]
    );
    const [c2list] = await pool.query(
      `SELECT e.id, e.username, e.description, e.source, e.duration_minutes, e.start_time, e.end_time
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date BETWEEN ? AND ?
          AND (? IS NULL OR e.username = ?)
        ORDER BY d.work_date DESC, e.start_time DESC
        LIMIT 200`,
      [from, to, username, username]
    );

    /* Card 3 — assigned entries */
    const [[c3]] = await pool.query(
      `SELECT COUNT(*) AS assigned_entry_count,
              COALESCE(SUM(e.duration_minutes),0) AS assigned_duration_minutes
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE e.assignment_id IS NOT NULL
          AND d.work_date BETWEEN ? AND ?
          AND (? IS NULL OR e.username = ?)`,
      [from, to, username, username]
    );

    /* Card 4 + 5 — OT (>= 8h/day) */
    let c4, c5users;
    if (hasVUserDayDuration) {
      const [[r4]] = await pool.query(
        `SELECT 
           COALESCE(SUM(GREATEST(v.duration_minutes - 480, 0)), 0) AS total_ot_minutes,
           COUNT(DISTINCT CASE WHEN v.duration_minutes > 480 THEN v.username END) AS users_ot_count
         FROM v_ts_user_day_duration v
        WHERE v.work_date BETWEEN ? AND ?
          AND (? IS NULL OR v.username = ?)`,
        [from, to, username, username]
      );
      c4 = r4;
      const [r5] = await pool.query(
        `SELECT p.username,
                p.total_minutes,
                COALESCE(o.ot_minutes,0) AS ot_minutes,
                p.entry_count
           FROM (
                SELECT e.username,
                       COALESCE(SUM(e.duration_minutes),0) AS total_minutes,
                       COUNT(*) AS entry_count
                  FROM ts_entries e
                  JOIN ts_days d ON d.id = e.day_id
                 WHERE d.work_date BETWEEN ? AND ?
                 GROUP BY e.username
           ) p
      LEFT JOIN (
                SELECT v.username, SUM(GREATEST(v.duration_minutes - 480, 0)) AS ot_minutes
                  FROM v_ts_user_day_duration v
                 WHERE v.work_date BETWEEN ? AND ?
                 GROUP BY v.username
           ) o ON o.username = p.username
          WHERE (? IS NULL OR p.username = ?)
          ORDER BY p.total_minutes DESC`,
        [from, to, from, to, username, username]
      );
      c5users = r5;
    } else {
      const [[r4]] = await pool.query(
        `SELECT 
           COALESCE(SUM(GREATEST(t.minutes - 480, 0)), 0) AS total_ot_minutes,
           COUNT(DISTINCT CASE WHEN t.minutes > 480 THEN t.username END) AS users_ot_count
         FROM (
           SELECT e.username, d.work_date, COALESCE(SUM(e.duration_minutes),0) AS minutes
             FROM ts_entries e
             JOIN ts_days d ON d.id = e.day_id
            WHERE d.work_date BETWEEN ? AND ?
              AND (? IS NULL OR e.username = ?)
            GROUP BY e.username, d.work_date
         ) t`,
        [from, to, username, username]
      );
      c4 = r4;
      const [r5] = await pool.query(
        `SELECT p.username,
                p.total_minutes,
                COALESCE(o.ot_minutes,0) AS ot_minutes,
                p.entry_count
           FROM (
                SELECT e.username,
                       COALESCE(SUM(e.duration_minutes),0) AS total_minutes,
                       COUNT(*) AS entry_count
                  FROM ts_entries e
                  JOIN ts_days d ON d.id = e.day_id
                 WHERE d.work_date BETWEEN ? AND ?
                 GROUP BY e.username
           ) p
      LEFT JOIN (
                SELECT t.username, SUM(GREATEST(t.minutes - 480, 0)) AS ot_minutes
                  FROM (
                    SELECT e.username, d.work_date, COALESCE(SUM(e.duration_minutes),0) AS minutes
                      FROM ts_entries e
                      JOIN ts_days d ON d.id = e.day_id
                     WHERE d.work_date BETWEEN ? AND ?
                     GROUP BY e.username, d.work_date
                  ) t
                 GROUP BY t.username
           ) o ON o.username = p.username
          WHERE (? IS NULL OR p.username = ?)
          ORDER BY p.total_minutes DESC`,
        [from, to, from, to, username, username]
      );
      c5users = r5;
    }

    /* Card 6 — basis for charts */
    const [[c6totMin]] = await pool.query(
      `SELECT COALESCE(SUM(e.duration_minutes),0) AS total_minutes_all
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date BETWEEN ? AND ?
          AND (? IS NULL OR e.username = ?)`,
      [from, to, username, username]
    );
    const [[c6totEnt]] = await pool.query(
      `SELECT COUNT(*) AS total_entries_all
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date BETWEEN ? AND ?
          AND (? IS NULL OR e.username = ?)`,
      [from, to, username, username]
    );

    /* Card 7 — assignments per user */
    let c7rows = [];
    if (assignmentTable) {
      const hasTitle = await columnExists(pool, assignmentTable, 'title');
      const hasName = await columnExists(pool, assignmentTable, 'name');
      const hasStatus = await columnExists(pool, assignmentTable, 'status');
      const hasEst = await columnExists(pool, assignmentTable, 'estimated_minutes');
      const hasPrio = await columnExists(pool, assignmentTable, 'priority');
      const hasAssignee = await columnExists(pool, assignmentTable, 'assignee_username');
      const hasDue = await columnExists(pool, assignmentTable, 'due_date');

      const sel = [
        'e.username',
        'a.id AS assignment_id',
        hasTitle ? 'a.title AS assignment_name' : (hasName ? 'a.name AS assignment_name' : 'NULL AS assignment_name'),
        hasStatus ? 'a.status AS status' : 'NULL AS status',
        'COALESCE(SUM(e.duration_minutes),0) AS minutes',
        hasEst ? 'COALESCE(a.estimated_minutes, NULL) AS estimated_minutes' : 'NULL AS estimated_minutes',
        hasPrio ? 'a.priority' : 'NULL AS priority',
        hasAssignee ? 'a.assignee_username' : 'NULL AS assignee_username',
        hasDue ? 'a.due_date' : 'NULL AS due_date',
      ].join(',\n');

      const groupBy = ['e.username', 'a.id'];
      if (hasTitle) groupBy.push('a.title'); else if (hasName) groupBy.push('a.name');
      if (hasStatus) groupBy.push('a.status');
      if (hasEst) groupBy.push('a.estimated_minutes');
      if (hasPrio) groupBy.push('a.priority');
      if (hasAssignee) groupBy.push('a.assignee_username');
      if (hasDue) groupBy.push('a.due_date');

      const [rows] = await pool.query(
        `
        SELECT ${sel}
          FROM ts_entries e
          JOIN ts_days d   ON d.id = e.day_id
          JOIN ${assignmentTable} a ON a.id = e.assignment_id
         WHERE e.assignment_id IS NOT NULL
           AND d.work_date BETWEEN ? AND ?
           AND (? IS NULL OR e.username = ?)
         GROUP BY ${groupBy.join(', ')}
         ORDER BY e.username, a.id
        `,
        [from, to, username, username]
      );

      c7rows = rows.map((r) => {
        let completion = null;
        if (r.estimated_minutes != null && Number(r.estimated_minutes) > 0) {
          completion = Math.min(1, Number(r.minutes) / Number(r.estimated_minutes));
        } else if (String(r.status || '').toLowerCase() === 'done') {
          completion = 1;
        }
        return {
          username: r.username,
          assignment_id: r.assignment_id,
          assignment_name: r.assignment_name,
          status: r.status,
          minutes: r.minutes,
          estimated_minutes: r.estimated_minutes,
          completion,
          priority: r.priority,
          assignee_username: r.assignee_username,
          due_date: r.due_date,
        };
      });
    } else {
      const [rows] = await pool.query(
        `SELECT e.username,
                e.assignment_id AS assignment_id,
                NULL AS assignment_name,
                NULL AS status,
                COALESCE(SUM(e.duration_minutes),0) AS minutes
           FROM ts_entries e
           JOIN ts_days d ON d.id = e.day_id
          WHERE e.assignment_id IS NOT NULL
            AND d.work_date BETWEEN ? AND ?
            AND (? IS NULL OR e.username = ?)
          GROUP BY e.username, e.assignment_id
          ORDER BY e.username, e.assignment_id`,
        [from, to, username, username]
      );
      c7rows = rows.map((r) => ({
        username: r.username,
        assignment_id: r.assignment_id,
        assignment_name: null,
        status: null,
        minutes: r.minutes,
        estimated_minutes: null,
        completion: null,
      }));
    }

    /* Card 8 — entry quality */
    const [[c8]] = await pool.query(
      `SELECT COUNT(*) AS total_entries,
              SUM(CASE WHEN COALESCE(e.duration_minutes,0) = 0 THEN 1 ELSE 0 END) AS missing_duration_entries
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE d.work_date BETWEEN ? AND ?
          AND (? IS NULL OR e.username = ?)`,
      [from, to, username, username]
    );

    /* Top Performing Departments → ยึด effective minutes */
    let deptTop = [];
    const catTable = await resolveWorkCategoriesTable(pool);
    const catName = catTable ? await categoryNameExpr(pool, catTable) : `'Unassigned'`;

    if (assignmentTable) {
      const sqlDept = `
        SELECT
          COALESCE(${catName}, 'Unassigned') AS department,
          ${sumEffectiveMinutesExpr('minutes')}
        FROM ts_entries e
        JOIN ts_days d            ON d.id = e.day_id
        LEFT JOIN ${assignmentTable} a ON a.id = e.assignment_id
        ${catTable ? `LEFT JOIN ${catTable} c ON c.id = a.category_id` : ``}
        WHERE d.work_date BETWEEN ? AND ?
          ${username ? 'AND e.username = ?' : ''}
        GROUP BY department
        ORDER BY minutes DESC
        LIMIT 10
      `;
      const paramsDept = username ? [from, to, username] : [from, to];
      const [rowsDept] = await pool.query(sqlDept, paramsDept);
      deptTop = rowsDept;
    } else {
      const [[row]] = await pool.query(
        `SELECT ${sumEffectiveMinutesExpr('minutes')}
           FROM ts_entries e
           JOIN ts_days d ON d.id = e.day_id
          WHERE d.work_date BETWEEN ? AND ?
            AND (? IS NULL OR e.username = ?)`,
        [from, to, username, username]
      );
      deptTop = [{ department: 'All', minutes: Number(row?.minutes || 0) }];
    }

    res.json({
      filters: { from, to, username },
      card1_total_duration_minutes: c1.minutes || 0,
      card2: { entry_count: c2count.entry_count, sample: c2list },
      card3: c3,
      card4: c4,
      card5_users: c5users,
      card6_chart_basis: {
        per_user: c5users.map((u) => ({
          username: u.username,
          total_minutes: u.total_minutes,
          entry_count: u.entry_count,
        })),
        total_minutes_all: c6totMin.total_minutes_all || 0,
        total_entries_all: c6totEnt.total_entries_all || 0,
        total_ot_minutes: c4.total_ot_minutes || 0,
      },
      card7_assignments: c7rows,
      card8_entries_quality: {
        total_entries: c8.total_entries,
        missing_duration_entries: c8.missing_duration_entries,
        valid_entries: c8.total_entries - c8.missing_duration_entries,
        valid_percent: c8.total_entries
          ? Math.round(((c8.total_entries - c8.missing_duration_entries) / c8.total_entries) * 100)
          : 0,
      },
      departments_top: deptTop,
      meta: {
        assignmentTable: assignmentTable || null,
        categoryTable: catTable || null,
        categoryNameExpr: catName,
        hasVUserDayDuration,
      },
    });
  } catch (err) {
    console.error('GET /ts/user-dashboard error:', err);
    res.status(500).json({ error: 'Failed to build dashboard', detail: err?.message });
  }
});

/* =========================
 * Detail Endpoints
 * ========================= */

/** Card2: entries list (paginated) */
router.get('/card2/entries', async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const username = (req.query.username || '').trim() || null;
  const limit = Math.min(parseInt(req.query.limit, 10) || 50, 500);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

  try {
    const [rows] = await db
      .promise()
      .query(
        `SELECT e.id, e.username, e.description, e.source, e.duration_minutes, e.start_time, e.end_time
           FROM ts_entries e
           JOIN ts_days d ON d.id = e.day_id
          WHERE d.work_date BETWEEN ? AND ?
            AND (? IS NULL OR e.username = ?)
          ORDER BY d.work_date DESC, e.start_time DESC
          LIMIT ? OFFSET ?`,
        [from, to, username, username, limit, offset]
      );
    res.json({ rows });
  } catch (err) {
    console.error('GET /card2/entries error:', err);
    res.status(500).json({ error: 'Failed to list entries' });
  }
});

/** Card4: OT users by day */
router.get('/card4/ot-users', async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const username = (req.query.username || '').trim() || null;

  const pool = db.promise();
  try {
    const hasV = await tableExists(pool, 'v_ts_user_day_duration');

    if (hasV) {
      const [rows] = await pool.query(
        `SELECT v.username, v.work_date, v.duration_minutes,
                GREATEST(v.duration_minutes - 480, 0) AS ot_minutes
           FROM v_ts_user_day_duration v
          WHERE v.work_date BETWEEN ? AND ?
            AND (? IS NULL OR v.username = ?)
            AND v.duration_minutes > 480
          ORDER BY v.work_date DESC, v.username ASC`,
        [from, to, username, username]
      );
      res.json({ rows });
    } else {
      const [rows] = await pool.query(
        `SELECT t.username, t.work_date, t.minutes AS duration_minutes,
                GREATEST(t.minutes - 480, 0) AS ot_minutes
           FROM (
             SELECT e.username, d.work_date, COALESCE(SUM(e.duration_minutes),0) AS minutes
               FROM ts_entries e
               JOIN ts_days d ON d.id = e.day_id
              WHERE d.work_date BETWEEN ? AND ?
                AND (? IS NULL OR e.username = ?)
              GROUP BY e.username, d.work_date
           ) t
          WHERE t.minutes > 480
          ORDER BY t.work_date DESC, t.username ASC`,
        [from, to, username, username]
      );
      res.json({ rows });
    }
  } catch (err) {
    console.error('GET /card4/ot-users error:', err);
    res.status(500).json({ error: 'Failed to list OT users' });
  }
});

/** Card5: per-user summary */
router.get('/card5/users', async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const username = (req.query.username || '').trim() || null;

  const pool = db.promise();
  try {
    const hasV = await tableExists(pool, 'v_ts_user_day_duration');

    if (hasV) {
      const [rows] = await pool.query(
        `SELECT p.username,
                p.total_minutes,
                COALESCE(o.ot_minutes,0) AS ot_minutes,
                p.entry_count
           FROM (
                SELECT e.username,
                       COALESCE(SUM(e.duration_minutes),0) AS total_minutes,
                       COUNT(*) AS entry_count
                  FROM ts_entries e
                  JOIN ts_days d ON d.id = e.day_id
                 WHERE d.work_date BETWEEN ? AND ?
                 GROUP BY e.username
           ) p
      LEFT JOIN (
                SELECT v.username, SUM(GREATEST(v.duration_minutes - 480, 0)) AS ot_minutes
                  FROM v_ts_user_day_duration v
                 WHERE v.work_date BETWEEN ? AND ?
                 GROUP BY v.username
           ) o ON o.username = p.username
          WHERE (? IS NULL OR p.username = ?)
          ORDER BY p.total_minutes DESC`,
        [from, to, from, to, username, username]
      );
      res.json({ rows });
    } else {
      const [rows] = await pool.query(
        `SELECT p.username,
                p.total_minutes,
                COALESCE(o.ot_minutes,0) AS ot_minutes,
                p.entry_count
           FROM (
                SELECT e.username,
                       COALESCE(SUM(e.duration_minutes),0) AS total_minutes,
                       COUNT(*) AS entry_count
                  FROM ts_entries e
                  JOIN ts_days d ON d.id = e.day_id
                 WHERE d.work_date BETWEEN ? AND ?
                 GROUP BY e.username
           ) p
      LEFT JOIN (
                SELECT t.username, SUM(GREATEST(t.minutes - 480, 0)) AS ot_minutes
                  FROM (
                    SELECT e.username, d.work_date, COALESCE(SUM(e.duration_minutes),0) AS minutes
                      FROM ts_entries e
                      JOIN ts_days d ON d.id = e.day_id
                     WHERE d.work_date BETWEEN ? AND ?
                     GROUP BY e.username, d.work_date
                  ) t
                 GROUP BY t.username
           ) o ON o.username = p.username
          WHERE (? IS NULL OR p.username = ?)
          ORDER BY p.total_minutes DESC`,
        [from, to, from, to, username, username]
      );
      res.json({ rows });
    }
  } catch (err) {
    console.error('GET /card5/users error:', err);
    res.status(500).json({ error: 'Failed to list users summary' });
  }
});

/** Card7: assignments */
router.get('/card7/assignments', async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const username = (req.query.username || '').trim() || null;
  const statusFilter = (req.query.status || '').trim() || null;

  const pool = db.promise();
  try {
    const assignmentTable = await resolveAssignmentTable(pool);

    if (assignmentTable) {
      const hasTitle = await columnExists(pool, assignmentTable, 'title');
      const hasName = await columnExists(pool, assignmentTable, 'name');
      const hasStatus = await columnExists(pool, assignmentTable, 'status');
      const hasEst = await columnExists(pool, assignmentTable, 'estimated_minutes');
      const hasPrio = await columnExists(pool, assignmentTable, 'priority');
      const hasAssignee = await columnExists(pool, assignmentTable, 'assignee_username');
      const hasDue = await columnExists(pool, assignmentTable, 'due_date');

      const sel = [
        'e.username',
        'a.id AS assignment_id',
        hasTitle ? 'a.title AS assignment_name' : (hasName ? 'a.name AS assignment_name' : 'NULL AS assignment_name'),
        hasStatus ? 'a.status AS status' : 'NULL AS status',
        'COALESCE(SUM(e.duration_minutes),0) AS minutes',
        hasEst ? 'COALESCE(a.estimated_minutes, NULL) AS estimated_minutes' : 'NULL AS estimated_minutes',
        hasPrio ? 'a.priority' : 'NULL AS priority',
        hasAssignee ? 'a.assignee_username' : 'NULL AS assignee_username',
        hasDue ? 'a.due_date' : 'NULL AS due_date',
      ].join(',\n');

      const groupBy = ['e.username', 'a.id'];
      if (hasTitle) groupBy.push('a.title'); else if (hasName) groupBy.push('a.name');
      if (hasStatus) groupBy.push('a.status');
      if (hasEst) groupBy.push('a.estimated_minutes');
      if (hasPrio) groupBy.push('a.priority');
      if (hasAssignee) groupBy.push('a.assignee_username');
      if (hasDue) groupBy.push('a.due_date');

      const whereStatus = hasStatus ? 'AND (? IS NULL OR a.status = ?)' : '';
      const params = [from, to, username, username];
      if (hasStatus) { params.push(statusFilter, statusFilter); }

      const [rows] = await pool.query(
        `
        SELECT ${sel}
          FROM ts_entries e
          JOIN ts_days d   ON d.id = e.day_id
          JOIN ${assignmentTable} a ON a.id = e.assignment_id
         WHERE e.assignment_id IS NOT NULL
           AND d.work_date BETWEEN ? AND ?
           AND (? IS NULL OR e.username = ?)
           ${whereStatus}
         GROUP BY ${groupBy.join(', ')}
         ORDER BY e.username, a.id
        `,
        params
      );

      return res.json({
        rows: rows.map((r) => {
          let completion = null;
          if (r.estimated_minutes != null && Number(r.estimated_minutes) > 0) {
            completion = Math.min(1, Number(r.minutes) / Number(r.estimated_minutes));
          } else if (String(r.status || '').toLowerCase() === 'done') {
            completion = 1;
          }
          return {
            username: r.username,
            assignment_id: r.assignment_id,
            assignment_name: r.assignment_name,
            status: r.status,
            minutes: r.minutes,
            estimated_minutes: r.estimated_minutes,
            completion,
            priority: r.priority,
            assignee_username: r.assignee_username,
            due_date: r.due_date,
          };
        }),
      });
    }

    // fallback
    const [rows] = await pool.query(
      `SELECT e.username,
              e.assignment_id AS assignment_id,
              NULL AS assignment_name,
              NULL AS status,
              COALESCE(SUM(e.duration_minutes),0) AS minutes
         FROM ts_entries e
         JOIN ts_days d ON d.id = e.day_id
        WHERE e.assignment_id IS NOT NULL
          AND d.work_date BETWEEN ? AND ?
          AND (? IS NULL OR e.username = ?)
        GROUP BY e.username, e.assignment_id
        ORDER BY e.username, e.assignment_id`,
      [from, to, username, username]
    );
    res.json({
      rows: rows.map((r) => ({
        username: r.username,
        assignment_id: r.assignment_id,
        assignment_name: null,
        status: null,
        minutes: r.minutes,
        estimated_minutes: null,
        completion: null,
      })),
    });
  } catch (err) {
    console.error('GET /card7/assignments error:', err);
    res.status(500).json({ error: 'Failed to list assignments' });
  }
});

/* =========================
 * Departments summary & drill-down
 * ========================= */

router.get('/departments/users', async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const department = (req.query.department || '').toString().trim();
  const username = (req.query.username || '').toString().trim() || null;

  if (!department) return res.status(400).json({ error: 'department is required' });

  try {
    const rows = await fetchDepartmentUsers(db.promise(), { from, to, department, username });
    return res.json({ rows });
  } catch (err) {
    console.error('GET /departments/users error:', err);
    return res.status(500).json({ error: 'Failed to load department users' });
  }
});

// ===== BEFORE: summary เฉยๆ =====
router.get('/departments/users', async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const department = (req.query.department || '').toString().trim();
  const username = (req.query.username || '').toString().trim() || null;

  if (!department) return res.status(400).json({ error: 'department is required' });

  try {
    const rows = await fetchDepartmentUsers(db.promise(), { from, to, department, username });
    return res.json({ rows });
  } catch (err) {
    console.error('GET /departments/users error:', err);
    return res.status(500).json({ error: 'Failed to load department users' });
  }
});

// ===== ต้องวาง user-entries ไว้ก่อน :dep =====
router.get('/departments/user-entries', authenticateToken, async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const department = (req.query.department || '').toString().trim();
  const username = (req.query.username || '').toString().trim();
  const limit = Math.min(parseInt(req.query.limit, 10) || 50, 500);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

  console.log('[DEPT-USER-ENTRIES] incoming params:', { from, to, department, username, limit, offset });

  if (!department) return res.status(400).json({ error: 'department is required' });
  if (!username) return res.status(400).json({ error: 'username is required' });

  const pool = db.promise();
  try {
    const assignmentTable = await resolveAssignmentTable(pool);
    const catTable = await resolveWorkCategoriesTable(pool);

    console.log('[DEPT-USER-ENTRIES] resolved tables:', { assignmentTable, catTable });

    const dep = department;
    const isUnassigned =
      dep.toLowerCase() === 'unassigned' ||
      dep.toLowerCase() === 'n/a' ||
      dep.toLowerCase() === 'na' ||
      dep === '';

    console.log('[DEPT-USER-ENTRIES] isUnassigned?', isUnassigned);

    if (!assignmentTable) {
      const sql = `
        SELECT e.id, e.username, d.work_date, e.description, e.source,
               e.duration_minutes, e.confirmed_minutes, e.start_time, e.end_time,
               e.assignment_id, NULL AS assignment_name,
               'All' AS department
          FROM ts_entries e
          JOIN ts_days d ON d.id = e.day_id
         WHERE d.work_date BETWEEN ? AND ?
           AND e.username = ?
         ORDER BY d.work_date DESC, e.start_time DESC, e.id DESC
         LIMIT ? OFFSET ?`;
      const params = [from, to, username, limit, offset];

      console.log('[DEPT-USER-ENTRIES] SQL (no assignmentTable):', sql, params);
      const [rows] = await pool.query(sql, params);
      console.log('[DEPT-USER-ENTRIES] result count:', rows.length);
      return res.json({ rows, canFilterByDepartment: false });
    }

    if (!catTable) {
      const whereAssigned = isUnassigned ? 'e.assignment_id IS NULL' : 'e.assignment_id IS NOT NULL';
      const nameCol = (await columnExists(pool, assignmentTable, 'title'))
        ? 'a.title AS assignment_name'
        : (await columnExists(pool, assignmentTable, 'name'))
          ? 'a.name AS assignment_name'
          : 'NULL AS assignment_name';

      const sql = `
        SELECT e.id, e.username, d.work_date, e.description, e.source,
               e.duration_minutes, e.confirmed_minutes, e.start_time, e.end_time,
               e.assignment_id, ${nameCol},
               ${isUnassigned ? `'Unassigned'` : `'Assigned'`} AS department
          FROM ts_entries e
          JOIN ts_days d ON d.id = e.day_id
          LEFT JOIN ${assignmentTable} a ON a.id = e.assignment_id
         WHERE d.work_date BETWEEN ? AND ?
           AND e.username = ?
           AND ${whereAssigned}
         ORDER BY d.work_date DESC, e.start_time DESC, e.id DESC
         LIMIT ? OFFSET ?`;
      const params = [from, to, username, limit, offset];

      console.log('[DEPT-USER-ENTRIES] SQL (no catTable):', sql, params);
      const [rows] = await pool.query(sql, params);
      console.log('[DEPT-USER-ENTRIES] result count:', rows.length);
      return res.json({ rows, canFilterByDepartment: true });
    }

    const catExpr = await catNameExpr(pool, catTable);
    const nameCol = (await columnExists(pool, assignmentTable, 'title'))
      ? 'a.title AS assignment_name'
      : (await columnExists(pool, assignmentTable, 'name'))
        ? 'a.name AS assignment_name'
        : 'NULL AS assignment_name';

    const cond = isUnassigned
      ? '(e.assignment_id IS NULL OR a.category_id IS NULL)'
      : `LOWER(TRIM(${catExpr})) = LOWER(TRIM(?))`;

    const params = [from, to, username];
    if (!isUnassigned) params.push(department.trim());
    params.push(limit, offset);

    const sql = `
      SELECT e.id, e.username, d.work_date, e.description, e.source,
             e.duration_minutes, e.confirmed_minutes, e.start_time, e.end_time,
             e.assignment_id, ${nameCol},
             COALESCE(${catExpr}, 'Unassigned') AS department
        FROM ts_entries e
        JOIN ts_days d ON d.id = e.day_id
        LEFT JOIN ${assignmentTable} a ON a.id = e.assignment_id
        LEFT JOIN ${catTable} c ON c.id = a.category_id
       WHERE d.work_date BETWEEN ? AND ?
         AND e.username = ?
         AND (${cond})
       ORDER BY d.work_date DESC, e.start_time DESC, e.id DESC
       LIMIT ? OFFSET ?`;

    console.log('[DEPT-USER-ENTRIES] SQL (with catTable):', sql, params);
    const [rows] = await pool.query(sql, params);
    console.log('[DEPT-USER-ENTRIES] result count:', rows.length);
    return res.json({ rows, canFilterByDepartment: true });
  } catch (err) {
    console.error('GET /departments/user-entries error:', err);
    return res.status(500).json({ error: 'Failed to load user entries for department' });
  }
});

// ===== Back-compat: ต้องวางไว้ท้ายสุด และกัน reserved slugs =====
router.get('/departments/:dep', async (req, res, next) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const department = decodeURIComponent((req.params.dep || '').toString().trim());
  const username = (req.query.username || '').toString().trim() || null;

  // กันชนไม่ให้กิน /departments/user-entries หรือ /departments/users
  const reserved = new Set(['user-entries', 'users']);
  if (reserved.has(department.toLowerCase())) return next();

  if (!department) return res.status(400).json({ error: 'department is required' });

  try {
    const rows = await fetchDepartmentUsers(db.promise(), { from, to, department, username });
    return res.json({ rows });
  } catch (err) {
    console.error('GET /departments/:dep error:', err);
    return res.status(500).json({ error: 'Failed to load department users' });
  }
});

// Back-compat path style
router.get('/departments/:dep', async (req, res) => {
  const from = pickDate(req.query.from, today());
  const to = pickDate(req.query.to, today());
  const department = decodeURIComponent((req.params.dep || '').toString().trim());
  const username = (req.query.username || '').toString().trim() || null;

  if (!department) return res.status(400).json({ error: 'department is required' });

  try {
    const rows = await fetchDepartmentUsers(db.promise(), { from, to, department, username });
    return res.json({ rows });
  } catch (err) {
    console.error('GET /departments/:dep error:', err);
    return res.status(500).json({ error: 'Failed to load department users' });
  }
});

/** Departments: user entries (drill-down)
 *  GET /api/ts/user-dashboard/departments/user-entries?from&to&department&username&limit&offset[&category_id]
 *    - ถ้ามี category_id จะกรองด้วย c.id = ? (แม่นกว่า)
 */


module.exports = router;
