const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// GET /api/me
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ error: 'Unauthorized' });

    // 1. ดึง user หลัก (ไม่มี team_id แล้ว)
    const [users] = await db.promise().query(
      'SELECT id, username, role FROM users WHERE id = ?',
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

  } catch (err) {
    console.error('❌ /api/me error', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
