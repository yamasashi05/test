const express = require('express');
const router = express.Router();
const db = require('../db'); // เชื่อม MySQL connection
const verifyToken = require('../verifyToken'); // ถ้ามีระบบ auth (optional)

// ✅ GET /api/users — รายชื่อผู้ใช้ทั้งหมด
router.get('/', verifyToken, async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT id, username, role, email, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ✅ PUT /api/users/:id/role — เปลี่ยน role
router.put('/:id/role', verifyToken, async (req, res) => {
  const { role } = req.body;
  const { id } = req.params;

  if (!['admin', 'employee', 'member', 'head', 'intern'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  try {
    await db.promise().query(
      'UPDATE users SET role = ? WHERE id = ?',
      [role, id]
    );
    res.json({ message: 'Role updated successfully' });
  } catch (err) {
    console.error('Error updating role:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ✅ DELETE /api/users/:id — ลบผู้ใช้
router.delete('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;

  try {
    await db.promise().query(
      'DELETE FROM users WHERE id = ?',
      [id]
    );
    res.json({ message: 'User deleted successfully' });
  } catch (err) {
    console.error('Error deleting user:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});
// ✅ PUT /api/users/:id/username — เปลี่ยน username
router.put('/:id/username', verifyToken, async (req, res) => {
  const { username } = req.body;
  const { id } = req.params;

  if (!username || username.trim() === '') {
    return res.status(400).json({ error: 'Invalid username' });
  }

  try {
    const [existing] = await db.promise().query(
      'SELECT * FROM users WHERE username = ? AND id != ?',
      [username, id]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    await db.promise().query(
      'UPDATE users SET username = ? WHERE id = ?',
      [username, id]
    );
    res.json({ message: 'Username updated successfully' });
  } catch (err) {
    console.error('Error updating username:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
