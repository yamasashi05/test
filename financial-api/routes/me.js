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

    let user;
    try {
      const [rows] = await db.promise().query(
        "SELECT id, name, username, email, email_verified, role, picture_url FROM users WHERE id = ?",
        [req.user.id]
      );
      if (rows.length === 0) {
        return res.status(404).json({ error: 'User not found' });
      }
      user = rows[0];
    } catch (err) {
      // Older databases still use avatar_url instead of picture_url.
      if (err?.code === 'ER_BAD_FIELD_ERROR') {
        const [rows] = await db.promise().query(
          "SELECT id, name, username, email, email_verified, role, avatar_url FROM users WHERE id = ?",
          [req.user.id]
        );
        if (rows.length === 0) {
          return res.status(404).json({ error: 'User not found' });
        }
        user = { ...rows[0], picture_url: rows[0].avatar_url };
      } else {
        throw err;
      }
    }

    const [teams] = await db.promise().query(
      `SELECT t.id AS team_id, t.team_name AS team_name, tu.role AS team_role
       FROM teams_users tu 
       JOIN teams t ON tu.team_id = t.id
       WHERE tu.user_id = ?`,
      [req.user.id]
    );

    console.log(`[API /api/me] user_id: ${req.user.id}, teams:`, teams);

    let profilePicture = null;
    try {
      const [pics] = await db.promise().query(
        'SELECT file_path FROM user_profile_pictures WHERE user_id = ? LIMIT 1',
        [req.user.id]
      );
      profilePicture = pics?.[0]?.file_path || null;
    } catch (picErr) {
      if (picErr?.code === 'ER_NO_SUCH_TABLE') {
        console.warn('user_profile_pictures table missing, falling back to legacy avatar columns');
      } else {
        throw picErr;
      }
    }

    const avatarUrl = profilePicture || user.avatar_url || user.picture_url || null;

    res.json({
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      email_verified: user.email_verified,
      role: user.role,
      avatar_url: avatarUrl,
      picture_url: avatarUrl,
      profile_picture_url: avatarUrl,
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
const MAX_AVATAR_SIZE = 5 * 1024 * 1024;

const pictureUpload = multer({ 
  storage: pictureStorage,
  limits: { fileSize: MAX_AVATAR_SIZE },
  fileFilter: (req, file, cb) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp'];
    cb(ok.includes(file.mimetype) ? null : new Error('Invalid file type'));
  }
});

function saveInlinePicture(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.\-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const ok = ['image/jpeg', 'image/png', 'image/webp'];
  if (!ok.includes(mime)) {
    const err = new Error('Invalid file type');
    err.status = 400;
    throw err;
  }
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > MAX_AVATAR_SIZE) {
    const err = new Error('File too large');
    err.status = 413;
    throw err;
  }
  const today = new Date().toISOString().split('T')[0];
  const dir = path.join(__dirname, '..', 'uploads', 'pictures', today);
  fs.mkdirSync(dir, { recursive: true });
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const filename = `${Date.now()}-inline.${ext}`;
  const absPath = path.join(dir, filename);
  fs.writeFileSync(absPath, buffer);
  return absPath;
}

router.post('/picture', authenticateToken, pictureUpload.single('picture'), async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });
    let savedPath = req.file?.path;

    if (!savedPath) {
      try {
        savedPath = saveInlinePicture(req.body?.picture_base64 || req.body?.picture);
      } catch (inlineErr) {
        const status = inlineErr.status || 400;
        return res.status(status).json({ error: inlineErr.message || 'Invalid image payload' });
      }
    }

    if (!savedPath) {
      console.warn('POST /api/me/picture missing file', {
        userId: req.user?.id,
        contentType: req.headers['content-type'] || null,
        fields: Object.keys(req.body || {}),
      });
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const rel = path.relative(path.join(__dirname, '..'), savedPath).replace(/\\/g, '/');
    const uploadsRel = rel.replace(/^uploads\//, '');
    const publicPath = `/media/${uploadsRel}`;

    try {
      await db.promise().query(
        `INSERT INTO user_profile_pictures (user_id, file_path)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE file_path = VALUES(file_path), updated_at = CURRENT_TIMESTAMP`,
        [req.user.id, publicPath]
      );
    } catch (tblErr) {
      if (tblErr?.code === 'ER_NO_SUCH_TABLE') {
        console.warn('user_profile_pictures table missing, will use legacy avatar columns');
      } else {
        throw tblErr;
      }
    }

    let persisted = false;
    try {
      await db.promise().query(
        'UPDATE users SET picture_url = ? WHERE id = ?',
        [publicPath, req.user.id]
      );
      persisted = true;
    } catch (e) {
      if (e?.code === 'ER_BAD_FIELD_ERROR') {
        console.warn('users.picture_url missing, fallback to avatar_url');
      } else {
        throw e;
      }
    }

    if (!persisted) {
      await db.promise().query(
        'UPDATE users SET avatar_url = ? WHERE id = ?',
        [publicPath, req.user.id]
      );
    }

    res.json({
      success: true,
      profile_picture_url: publicPath,
      picture_url: publicPath,
      avatar_url: publicPath
    });
  } catch (err) {
    console.error('POST /api/me/picture error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
