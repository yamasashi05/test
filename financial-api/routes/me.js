const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// GET /api/me
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    // 1. ดึง user หลัก (ไม่มี team_id แล้ว)
    const [users] = await db.promise().query(
      "SELECT id, username, email, email_verified, role, avatar_url FROM users WHERE id = ?",
      [req.user.id]
    );
    if (users.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const user = users[0];

    // 2. ดึงทีมทั้งหมดที่ user สังกัด (join teams เพื่อดึงชื่อทีม)
    // 2. ดึงทีมทั้งหมดที่ user สังกัด (join teams เพื่อดึงชื่อทีม)
    const [teams] = await db.promise().query(
      `SELECT t.id AS team_id, t.team_name AS team_name, tu.role AS team_role
   FROM teams_users tu 
   JOIN teams t ON tu.team_id = t.id
   WHERE tu.user_id = ?`,
      [req.user.id]
    );

    // 🟢 LOG ทีมทั้งหมดที่ user สังกัด
    console.log(`[API /api/me] user_id: ${req.user.id}, teams:`, teams);

    // 3. รวมข้อมูล user + teams
    res.json({
      ...user,
      teams
    });

    // PUT /api/me  (update current user's username and/or password)
    router.put('/', authenticateToken, async (req, res) => {
      try {
        if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });
        const { username, password, new_password, current_password } = req.body || {};
        const desiredNew = (typeof new_password !== 'undefined') ? new_password : password;
        if (!username && !desiredNew) {
          return res.status(400).json({ error: 'Nothing to update' });
        }

        if (username) {
          const [exists] = await db.promise().query('SELECT id FROM users WHERE username = ? AND id != ?', [username, req.user.id]);
          if (exists.length > 0) return res.status(409).json({ error: 'Username already exists' });
        }

        const fields = [];
        const params = [];
        if (username) { fields.push('username = ?'); params.push(username); }
        if (desiredNew) {
          // Require and verify current password
          const [rows] = await db.promise().query('SELECT password FROM users WHERE id = ?', [req.user.id]);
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

    // Avatar upload handling
    const avatarStorage = multer.diskStorage({
      destination: (req, file, cb) => {
        const today = new Date().toISOString().split('T')[0];
        const dir = path.join(__dirname, '..', 'uploads', 'avatars', today);
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      },
      filename: (req, file, cb) => {
        const safe = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
        cb(null, `${Date.now()}-${safe}`);
      }
    });
    const avatarUpload = multer({
      storage: avatarStorage,
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        const ok = ['image/jpeg', 'image/png', 'image/webp'];
        cb(ok.includes(file.mimetype) ? null : new Error('Invalid file type'));
      }
    });

    // POST /api/me/avatar
    router.post('/avatar', authenticateToken, avatarUpload.single('avatar'), async (req, res) => {
      try {
        if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        const rel = path.relative(path.join(__dirname, '..'), req.file.path).replace(/\\/g, '/');
        // public url, served by /media mapping in index.js
        const uploadsRel = rel.replace(/^uploads\//, '');
        const publicPath = `/media/${uploadsRel}`;

        // Try update users.avatar_url if present
        try {
          await db.promise().query('UPDATE users SET avatar_url = ? WHERE id = ?', [publicPath, req.user.id]);
        } catch (e) {
          console.warn('users.avatar_url missing, skip DB update');
        }

        res.json({ success: true, avatar_url: publicPath });
      } catch (err) {
        console.error('POST /api/me/avatar error', err);
        res.status(500).json({ error: 'Server error' });
      }
    });

  } catch (err) {
    console.error('❌ /api/me error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
