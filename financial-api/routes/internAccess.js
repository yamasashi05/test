
const express = require('express');
const router = express.Router();
const db = require('../db');
const verifyToken = require('../verifyToken');

const GLOBAL_KEY = '__GLOBAL__';
const ADMIN_ROLES = new Set(['admin', 'head']);

const sanitizePaths = (paths) => {
  const cleaned = [];
  const seen = new Set();
  if (Array.isArray(paths)) {
    paths.forEach((p) => {
      if (typeof p !== 'string') return;
      const trimmed = p.trim();
      if (!trimmed || seen.has(trimmed)) return;
      cleaned.push(trimmed);
      seen.add(trimmed);
    });
  }
  return cleaned;
};

const parsePaths = (text) => {
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    return sanitizePaths(parsed);
  } catch (err) {
    return [];
  }
};

let ensureTablePromise = null;
const ensureTable = () => {
  if (!ensureTablePromise) {
    ensureTablePromise = db.promise().query(`
      CREATE TABLE IF NOT EXISTS intern_access_rules (
        username VARCHAR(191) NOT NULL PRIMARY KEY,
        paths TEXT NOT NULL,
        updated_by VARCHAR(191) DEFAULT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  }
  return ensureTablePromise;
};

const loadRules = async () => {
  await ensureTable();
  const [rows] = await db.promise().query(
    'SELECT username, paths, updated_at, updated_by FROM intern_access_rules'
  );
  const perUser = {};
  let globalPaths = [];
  rows.forEach((row) => {
    const key = row.username;
    const parsedPaths = parsePaths(row.paths);
    if (key === GLOBAL_KEY) {
      globalPaths = parsedPaths;
    } else if (key) {
      perUser[key] = parsedPaths;
    }
  });
  return { global: globalPaths, perUser };
};

const saveRule = async (username, paths, updatedBy) => {
  await ensureTable();
  const payload = JSON.stringify(sanitizePaths(paths));
  await db
    .promise()
    .query(
      `
        INSERT INTO intern_access_rules (username, paths, updated_by)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE
          paths = VALUES(paths),
          updated_by = VALUES(updated_by)
      `,
      [username, payload, updatedBy || null]
    );
};

const deleteRule = async (username) => {
  await ensureTable();
  await db.promise().query('DELETE FROM intern_access_rules WHERE username = ?', [username]);
};

const requireAdmin = (req, res, next) => {
  const role = (req.user?.role || '').toLowerCase();
  if (!ADMIN_ROLES.has(role)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  return next();
};

router.use(verifyToken);

router.get('/me', async (req, res) => {
  try {
    const { global, perUser } = await loadRules();
    const username = req.user?.username || '';
    const user = username ? perUser[username] || null : null;
    res.json({
      global,
      user,
      effective: Array.isArray(user) ? user : global,
    });
  } catch (err) {
    console.error('Failed to load intern access for user', err);
    res.status(500).json({ error: 'Unable to fetch intern access' });
  }
});

router.get('/state', requireAdmin, async (req, res) => {
  try {
    const { global, perUser } = await loadRules();
    res.json({ global, perUser });
  } catch (err) {
    console.error('Failed to load intern access state', err);
    res.status(500).json({ error: 'Unable to fetch intern access state' });
  }
});

router.put('/global', requireAdmin, async (req, res) => {
  try {
    const cleaned = sanitizePaths(req.body?.paths);
    await saveRule(GLOBAL_KEY, cleaned, req.user?.username || null);
    res.json({ global: cleaned });
  } catch (err) {
    console.error('Failed to save global intern access', err);
    res.status(500).json({ error: 'Unable to save global intern access' });
  }
});

router.put('/users/:username', requireAdmin, async (req, res) => {
  try {
    const target = (req.params.username || '').trim();
    if (!target) {
      return res.status(400).json({ error: 'Username is required' });
    }
    const cleaned = sanitizePaths(req.body?.paths);
    await saveRule(target, cleaned, req.user?.username || null);
    res.json({ username: target, paths: cleaned });
  } catch (err) {
    console.error('Failed to save intern access for user', err);
    res.status(500).json({ error: 'Unable to save user intern access' });
  }
});

router.delete('/users/:username', requireAdmin, async (req, res) => {
  try {
    const target = (req.params.username || '').trim();
    if (!target) {
      return res.status(400).json({ error: 'Username is required' });
    }
    await deleteRule(target);
    res.json({ username: target, removed: true });
  } catch (err) {
    console.error('Failed to delete intern access for user', err);
    res.status(500).json({ error: 'Unable to delete user intern access' });
  }
});

module.exports = router;
