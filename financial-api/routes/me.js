const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

/* =============================
   GET /api/me
============================= */
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const [users] = await db.promise().query(
      "SELECT id, name, username, email, email_verified, role, picture_url FROM users WHERE id = ?",
      [req.user.id]
    );
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const user = users[0];

    const [teams] = await db.promise().query(
      `SELECT t.id AS team_id, t.team_name AS team_name, tu.role AS team_role
       FROM teams_users tu 
       JOIN teams t ON tu.team_id = t.id
       WHERE tu.user_id = ?`,
      [req.user.id]
    );

    console.log(`[API /api/me] user_id: ${req.user.id}, teams:`, teams);

    res.json({
      ...user,
      teams
    });
  } catch (err) {
    console.error('❌ /api/me error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

/* =============================
   PUT /api/me (update username/password)
============================= */
router.put('/', authenticateToken, async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    const { name, username, password, new_password, current_password } = req.body || {};
    const desiredNew = (typeof new_password !== 'undefined') ? new_password : password;

    if (!username && !desiredNew && !name) {
      return res.status(400).json({ error: 'Nothing to update' });
    }

    if (username && name) {
      const [exists] = await db.promise().query(
        'SELECT id FROM users WHERE username = ? AND name = ? AND id != ?',
        [username, name, req.user.id]
      );
      if (exists.length > 0) return res.status(409).json({ error: 'Username and name already exists' });
    }

    const fields = [];
    const params = [];

    if (username) { fields.push('username = ?'); params.push(username); }
    if (name) { fields.push('name = ?'); params.push(name); }
    if (desiredNew) {
      const [rows] = await db.promise().query(
        'SELECT password FROM users WHERE id = ?',
        [req.user.id]
      );
      const currentHashed = rows?.[0]?.password;
      if (!currentHashed) return res.status(400).json({ error: 'No existing password to verify' });
      const ok = await bcrypt.compare(String(current_password || ''), String(currentHashed));
      if (!ok) return res.status(401).json({ error: 'Invalid current password' });
      const hashed = await bcrypt.hash(String(desiredNew), 10);
      fields.push('password = ?'); params.push(hashed);
    }

    params.push(req.user.id);

    if (fields.length) {
      await db.promise().query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);
    }

    res.json({ success: true });
  } catch (err) {
    console.error('PUT /api/me error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

/* =============================
   Avatar upload
============================= */
const pictureStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const today = new Date().toISOString().split('T')[0];
    const dir = path.join(__dirname, '..', 'uploads', 'pictures', today);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${Date.now()}-${safe}`);
  }
});
const pictureUpload = multer({ 
  storage: pictureStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp'];
    cb(ok.includes(file.mimetype) ? null : new Error('Invalid file type'));
  }
});

router.post('/picture', authenticateToken, pictureUpload.single('picture'), async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const rel = path.relative(path.join(__dirname, '..'), req.file.path).replace(/\\/g, '/');
    const uploadsRel = rel.replace(/^uploads\//, '');
    const publicPath = `/media/${uploadsRel}`;

    try {
      await db.promise().query(
        'UPDATE users SET picture_url = ? WHERE id = ?',
        [publicPath, req.user.id]
      );
    } catch (e) {
      console.warn('users.picture_url missing, skip DB update');
    }

    res.json({ success: true, picture_url: publicPath });
  } catch (err) {
    console.error('POST /api/me/picture error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
