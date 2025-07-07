const express = require('express');
const router = express.Router();
const db = require('../db');

// 🔹 ดึงรายชื่อสมาชิกทีมทั้งหมด (join ทีมและ user)
router.get('/', async (req, res) => {
    const user = req.user;

    try {
        let rows;
        if (user.role === 'admin') {
            // 🔸 admin เห็นทั้งหมด
            [rows] = await db.promise().query(`
        SELECT tu.*, u.username, u.role, t.team_name
        FROM teams_users tu
        JOIN users u ON tu.user_id = u.id
        JOIN teams t ON tu.team_id = t.id
      `);
        } else if (user.role === 'head') {
            // 🔸 หัวหน้าทีม เห็นเฉพาะทีมที่ตัวเองอยู่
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
            // 🔸 member ดูไม่ได้
            return res.status(403).json({ error: 'คุณไม่มีสิทธิ์เข้าถึงข้อมูลทีม' });
        }

        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'โหลดข้อมูลล้มเหลว' });
    }
});


// 🔹 เพิ่มสมาชิกทีม
router.post('/', async (req, res) => {
    const { team_id, user_id } = req.body;
    try {
        await db.promise().query(
            `INSERT IGNORE INTO teams_users (team_id, user_id) VALUES (?, ?)`, [team_id, user_id]
        );
        res.json({ success: true });
    } catch {
        res.status(500).json({ error: 'เพิ่มไม่สำเร็จ' });
    }
});

// 🔹 ลบสมาชิกทีม
router.delete('/', async (req, res) => {
    const { team_id, user_id } = req.body;
    try {
        await db.promise().query(
            `DELETE FROM teams_users WHERE team_id = ? AND user_id = ?`, [team_id, user_id]
        );
        res.json({ success: true });
    } catch {
        res.status(500).json({ error: 'ลบไม่สำเร็จ' });
    }
});

module.exports = router;
