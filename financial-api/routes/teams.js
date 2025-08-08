const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// ===== TEAMS CRUD =====
router.get('/', authenticateToken, async (req, res) => {
  try {
    const [teams] = await db.promise().query('SELECT * FROM teams');
    res.json(teams);
  } catch (err) {
    res.status(500).json({ error: 'โหลดทีมล้มเหลว' });
  }
});

// สร้างทีมใหม่ (+member พร้อม role)
router.post('/', authenticateToken, async (req, res) => {
  const { team_name, code_prefix, members } = req.body; // [{user_id, role}]
  try {
    const [result] = await db.promise().query(
      'INSERT INTO teams (team_name, code_prefix) VALUES (?, ?)', [team_name, code_prefix]
    );
    const teamId = result.insertId;

    if (Array.isArray(members) && members.length > 0) {
      // Validate: มีหัวหน้าทีมคนเดียว
      const headCount = members.filter(m => m.role === 'head').length;
      if (headCount > 1)
        return res.status(400).json({ error: 'แต่ละทีมมีหัวหน้าได้คนเดียว' });

      const values = members.map(m => [teamId, m.user_id, m.role || 'member']);
      await db.promise().query(
        'INSERT IGNORE INTO teams_users (team_id, user_id, role) VALUES ?', [values]
      );
    }

    res.json({ message: 'สร้างทีมสำเร็จ', team_id: teamId });
  } catch (err) {
    res.status(500).json({ error: 'สร้างทีมไม่สำเร็จ' });
  }
});

// แก้ไขทีม + อัปเดตสมาชิก + role
router.put('/:id', authenticateToken, async (req, res) => {
  const teamId = req.params.id;
  const { team_name, code_prefix, members } = req.body; // [{user_id, role}]
  try {
    await db.promise().query(
      'UPDATE teams SET team_name = ?, code_prefix = ? WHERE id = ?',
      [team_name, code_prefix, teamId]
    );
    await db.promise().query('DELETE FROM teams_users WHERE team_id = ?', [teamId]);
    if (Array.isArray(members) && members.length > 0) {
      const headCount = members.filter(m => m.role === 'head').length;
      if (headCount > 1)
        return res.status(400).json({ error: 'แต่ละทีมมีหัวหน้าได้คนเดียว' });

      const values = members.map(m => [teamId, m.user_id, m.role || 'member']);
      await db.promise().query(
        'INSERT IGNORE INTO teams_users (team_id, user_id, role) VALUES ?', [values]
      );
    }
    res.json({ message: 'อัปเดตทีมเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ error: 'อัปเดตทีมล้มเหลว' });
  }
});

// routes/teams.js
router.delete('/members', authenticateToken, async (req, res) => {

  // 👇 แก้ตรงนี้ ให้ใช้ req.query
  const { team_id, user_id } = req.query;
  if (!team_id || !user_id) {
    return res.status(400).json({ error: "team_id และ user_id ต้องมีค่า" });
  }

  try {
    await db.promise().query(
      'DELETE FROM teams_users WHERE team_id = ? AND user_id = ?',
      [team_id, user_id]
    );
    return res.status(200).json({ success: true, message: "สมาชิกถูกลบออกจากทีมแล้ว" });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'เกิดข้อผิดพลาด' });
  }
});


router.delete('/:id', authenticateToken, async (req, res) => {
  const teamId = req.params.id;
  try {
    await db.promise().query('DELETE FROM teams_users WHERE team_id = ?', [teamId]);
    await db.promise().query('DELETE FROM teams WHERE id = ?', [teamId]);
    res.json({ message: 'ลบทีมเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ error: 'ลบทีมล้มเหลว' });
  }
});

// ===== TEAM MEMBER MANAGEMENT =====

// เพิ่มสมาชิก (ระบุ role, promote/demote)
router.post('/members', authenticateToken, async (req, res) => {
  const { team_id, user_id, role } = req.body;
  try {
    if (role === 'head') {
      // ตรวจว่ามีหัวหน้าอยู่แล้วหรือไม่
      const [[existingHead]] = await db.promise().query(
        'SELECT * FROM teams_users WHERE team_id = ? AND role = "head"', [team_id]
      );
      if (existingHead)
        return res.status(400).json({ error: 'ทีมนี้มีหัวหน้าแล้ว' });
    }
    await db.promise().query(
      `INSERT INTO teams_users (team_id, user_id, role)
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE role = VALUES(role)`,
      [team_id, user_id, role || 'member']
    );
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'เพิ่ม/อัปเดตสมาชิกไม่สำเร็จ' });
  }
});

// เปลี่ยน role ของสมาชิกในทีม
router.put('/members', authenticateToken, async (req, res) => {
  const { team_id, user_id, role } = req.body;
  try {
    if (role === 'head') {
      const [[existingHead]] = await db.promise().query(
        'SELECT * FROM teams_users WHERE team_id = ? AND role = "head"', [team_id]
      );
      if (existingHead && existingHead.user_id !== user_id)
        return res.status(400).json({ error: 'ทีมนี้มีหัวหน้าแล้ว' });
    }
    await db.promise().query(
      'UPDATE teams_users SET role = ? WHERE team_id = ? AND user_id = ?',
      [role, team_id, user_id]
    );
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'อัปเดต role ไม่สำเร็จ' });
  }
});




// ===== Query รายชื่อ/ทีม/role =====
router.get('/:team_id/members', authenticateToken, async (req, res) => {
  const { team_id } = req.params;
  try {
    const [rows] = await db.promise().query(`
      SELECT u.id, u.username, tu.role
      FROM teams_users tu
      JOIN users u ON tu.user_id = u.id
      WHERE tu.team_id = ?
    `, [team_id]);
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'โหลดสมาชิกทีมล้มเหลว' });
  }
});

router.get('/user/:user_id', authenticateToken, async (req, res) => {
  const { user_id } = req.params;
  try {
    const [rows] = await db.promise().query(`
      SELECT t.id, t.team_name, t.code_prefix, tu.role
      FROM teams_users tu
      JOIN teams t ON tu.team_id = t.id
      WHERE tu.user_id = ?
    `, [user_id]);
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'โหลดทีมของผู้ใช้ล้มเหลว' });
  }
});

router.get('/my', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    // join teams_users กับ teams เอาทีมทั้งหมดที่ user อยู่
    const [rows] = await db.promise().query(`
      SELECT t.id as team_id, t.team_name
      FROM teams_users tu
      JOIN teams t ON tu.team_id = t.id
      WHERE tu.user_id = ?
    `, [userId]);

    res.json(rows);
  } catch (err) {
    console.error('❌ /api/teams/my error', err);
    res.status(500).json({ error: 'โหลดทีมของคุณล้มเหลว' });
  }
});

module.exports = router;
