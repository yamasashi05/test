const express = require('express');
const router = express.Router();
const db = require('../db'); // เชื่อม MySQL

// ===== TEAMS CRUD =====

// ✅ GET /api/teams → ดึงทีมทั้งหมด
router.get('/', async (req, res) => {
  try {
    const [teams] = await db.promise().query('SELECT * FROM teams');
    res.json(teams);
  } catch (err) {
    res.status(500).json({ error: 'โหลดทีมล้มเหลว' });
  }
});

// ✅ POST /api/teams → สร้างทีมใหม่ (และเพิ่มสมาชิกถ้ามี)
router.post('/', async (req, res) => {
  const { team_name, code_prefix, member_ids } = req.body;
  try {
    const [result] = await db.promise().query(
      'INSERT INTO teams (team_name, code_prefix) VALUES (?, ?)',
      [team_name, code_prefix]
    );
    const teamId = result.insertId;

    // เพิ่มสมาชิกทีมใน teams_users (many-to-many)
    if (Array.isArray(member_ids) && member_ids.length > 0) {
      const values = member_ids.map(userId => [teamId, userId]);
      await db.promise().query(
        'INSERT IGNORE INTO teams_users (team_id, user_id) VALUES ?',
        [values]
      );
    }

    res.json({ message: 'สร้างทีมสำเร็จ', team_id: teamId });
  } catch (err) {
    res.status(500).json({ error: 'สร้างทีมไม่สำเร็จ' });
  }
});

// ✅ PUT /api/teams/:id → แก้ไขทีม + อัปเดตสมาชิก
router.put('/:id', async (req, res) => {
  const teamId = req.params.id;
  const { team_name, code_prefix, member_ids } = req.body;

  try {
    await db.promise().query(
      'UPDATE teams SET team_name = ?, code_prefix = ? WHERE id = ?',
      [team_name, code_prefix, teamId]
    );

    // --- ลบสมาชิกเดิมทั้งหมดของทีมนี้ออกก่อน
    await db.promise().query('DELETE FROM teams_users WHERE team_id = ?', [teamId]);

    // --- ใส่สมาชิกใหม่ลง teams_users
    if (Array.isArray(member_ids) && member_ids.length > 0) {
      const values = member_ids.map(userId => [teamId, userId]);
      await db.promise().query(
        'INSERT IGNORE INTO teams_users (team_id, user_id) VALUES ?',
        [values]
      );
    }

    res.json({ message: 'อัปเดตทีมเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ error: 'อัปเดตทีมล้มเหลว' });
  }
});

// ✅ DELETE /api/teams/:id → ลบทีม (และลบสมาชิกใน teams_users ด้วย)
router.delete('/:id', async (req, res) => {
  const teamId = req.params.id;
  try {
    await db.promise().query('DELETE FROM teams_users WHERE team_id = ?', [teamId]);
    await db.promise().query('DELETE FROM teams WHERE id = ?', [teamId]);
    res.json({ message: 'ลบทีมเรียบร้อย' });
  } catch (err) {
    res.status(500).json({ error: 'ลบทีมล้มเหลว' });
  }
});

// ===== TEAMS_USERS (สมาชิกในทีม) =====

// 🔹 ดึงสมาชิกทุกทีม (join users, teams) — role admin/head
router.get('/members/all', async (req, res) => {
  // ต้องมี middleware auth ตรวจสอบ req.user ก่อนใช้งานจริง
  const user = req.user || { role: 'admin' }; // mock ถ้ายังไม่มี auth

  try {
    let rows;
    if (user.role === 'admin') {
      // admin เห็นทุกทีม
      [rows] = await db.promise().query(`
        SELECT tu.*, u.username, u.role, t.team_name
        FROM teams_users tu
        JOIN users u ON tu.user_id = u.id
        JOIN teams t ON tu.team_id = t.id
      `);
    } else if (user.role === 'head') {
      // head เห็นทีมตัวเอง
      const [headTeam] = await db.promise().query(
        `SELECT team_id FROM teams_users WHERE user_id = ?`, [user.id]
      );
      const teamIds = headTeam.map(row => row.team_id);
      if (teamIds.length === 0) return res.json([]);
      [rows] = await db.promise().query(`
        SELECT tu.*, u.username, u.role, t.team_name
        FROM teams_users tu
        JOIN users u ON tu.user_id = u.id
        JOIN teams t ON tu.team_id = t.id
        WHERE tu.team_id IN (?)
      `, [teamIds]);
    } else {
      return res.status(403).json({ error: 'คุณไม่มีสิทธิ์เข้าถึงข้อมูลทีม' });
    }
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'โหลดข้อมูลล้มเหลว' });
  }
});

// 🔹 เพิ่มสมาชิกในทีม (Add user to team)
router.post('/members', async (req, res) => {
  const { team_id, user_id } = req.body;
  try {
    await db.promise().query(
      `INSERT IGNORE INTO teams_users (team_id, user_id) VALUES (?, ?)`, [team_id, user_id]
    );
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'เพิ่มสมาชิกไม่สำเร็จ' });
  }
});

// 🔹 ลบสมาชิกทีม (Remove user from team)
router.delete('/members', async (req, res) => {
  const { team_id, user_id } = req.body;
  try {
    await db.promise().query(
      `DELETE FROM teams_users WHERE team_id = ? AND user_id = ?`, [team_id, user_id]
    );
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'ลบสมาชิกไม่สำเร็จ' });
  }
});

// ===== ดึงรายชื่อสมาชิกในทีมเดียว =====
router.get('/:team_id/members', async (req, res) => {
  const { team_id } = req.params;
  try {
    const [rows] = await db.promise().query(`
      SELECT u.id, u.username, u.role
      FROM teams_users tu
      JOIN users u ON tu.user_id = u.id
      WHERE tu.team_id = ?
    `, [team_id]);
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'โหลดสมาชิกทีมล้มเหลว' });
  }
});

// ===== ดึงทีมทั้งหมดที่ user อยู่ =====
router.get('/user/:user_id', async (req, res) => {
  const { user_id } = req.params;
  try {
    const [rows] = await db.promise().query(`
      SELECT t.id, t.team_name, t.code_prefix
      FROM teams_users tu
      JOIN teams t ON tu.team_id = t.id
      WHERE tu.user_id = ?
    `, [user_id]);
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'โหลดทีมของผู้ใช้ล้มเหลว' });
  }
});

module.exports = router;
