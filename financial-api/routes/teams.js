const express = require('express');
const router = express.Router();
const db = require('../db'); // เชื่อม MySQL

// ✅ GET /api/teams → ทั้งหมด
router.get('/', async (req, res) => {
  const [teams] = await db.promise().query('SELECT * FROM teams');
  res.json(teams);
});

// ✅ POST /api/teams → เพิ่มทีม
router.post('/', async (req, res) => {
  const { team_name, code_prefix, member_ids } = req.body;

  const [result] = await db.promise().query(
    'INSERT INTO teams (team_name, code_prefix) VALUES (?, ?)',
    [team_name, code_prefix]
  );
  const teamId = result.insertId;

  if (Array.isArray(member_ids)) {
    await db.promise().query(
      'UPDATE users SET team_id = ? WHERE id IN (?)',
      [teamId, member_ids]
    );
  }

  res.json({ message: 'สร้างทีมสำเร็จ', team_id: teamId });
});

// ✅ PUT /api/teams/:id → แก้ไข
router.put('/:id', async (req, res) => {
  const teamId = req.params.id;
  const { team_name, code_prefix, member_ids } = req.body;

  await db.promise().query(
    'UPDATE teams SET team_name = ?, code_prefix = ? WHERE id = ?',
    [team_name, code_prefix, teamId]
  );

  // รีเซ็ตสมาชิกทีม
  await db.promise().query('UPDATE users SET team_id = NULL WHERE team_id = ?', [teamId]);
  if (Array.isArray(member_ids)) {
    await db.promise().query(
      'UPDATE users SET team_id = ? WHERE id IN (?)',
      [teamId, member_ids]
    );
  }

  res.json({ message: 'อัปเดตทีมเรียบร้อย' });
});

// ✅ DELETE /api/teams/:id → ลบทีม
router.delete('/:id', async (req, res) => {
  const teamId = req.params.id;

  // ปลดสมาชิกออกก่อน
  await db.promise().query('UPDATE users SET team_id = NULL WHERE team_id = ?', [teamId]);

  await db.promise().query('DELETE FROM teams WHERE id = ?', [teamId]);

  res.json({ message: 'ลบทีมเรียบร้อย' });
});

module.exports = router;
