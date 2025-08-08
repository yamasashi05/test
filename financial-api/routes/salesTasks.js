// routes/salesTasks.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// -- Helper: Broadcast ทุกครั้งที่มีการเปลี่ยนข้อมูล --
async function broadcastUpdate(req, teamId) {
    try {
        if (!teamId) return;
        const io = req.app.get('io');
        io.to(`team:${teamId}`).emit('tasks:update', { teamId });
    } catch (e) { }
}

// CREATE งานใหม่
router.post('/', authenticateToken, async (req, res) => {
    const { team_id, name_task, status, due_date, timetracking, notes, assignees = [], checklists = [] } = req.body;
    try {
        const [result] = await db.promise().query(
            `INSERT INTO sales_tasks (team_id, name_task, status, due_date, timetracking, notes)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [team_id, name_task, status || 'todo', due_date, timetracking || 0, notes || '']
        );
        const task_id = result.insertId;

        // Assignees
        if (assignees.length > 0) {
            const values = assignees.map(user_id => [task_id, user_id]);
            await db.promise().query(`INSERT INTO sales_task_assignees (task_id, user_id) VALUES ?`, [values]);
        }
        // Checklists
        if (checklists.length > 0) {
            const values = checklists.map(title => [task_id, title]);
            await db.promise().query(`INSERT INTO sales_task_checklists (task_id, title) VALUES ?`, [values]);
        }
        await broadcastUpdate(req, team_id); // Broadcast
        res.json({ success: true, task_id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET งานทั้งหมดในทีม
router.get('/', authenticateToken, async (req, res) => {
    const { team_id } = req.query;
    try {
        const [tasks] = await db.promise().query(
            `SELECT * FROM sales_tasks WHERE team_id = ? ORDER BY due_date ASC, status`, [team_id]
        );
        for (const t of tasks) {
            const [assignees] = await db.promise().query(
                `SELECT sa.user_id, u.username FROM sales_task_assignees sa JOIN users u ON sa.user_id=u.id WHERE sa.task_id = ?`, [t.id]
            );
            const [checklists] = await db.promise().query(
                `SELECT id, title, is_done, completed_at FROM sales_task_checklists WHERE task_id = ?`, [t.id]
            );
            t.assignees = assignees;
            t.checklists = checklists;
        }
        res.json(tasks);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// GET งานเดียว
router.get('/:id', authenticateToken, async (req, res) => {
    const task_id = req.params.id;
    try {
        const [[task]] = await db.promise().query(`SELECT * FROM sales_tasks WHERE id = ?`, [task_id]);
        if (!task) return res.status(404).json({ error: "ไม่พบงานนี้" });

        const [assignees] = await db.promise().query(
            `SELECT sa.user_id, u.username FROM sales_task_assignees sa JOIN users u ON sa.user_id=u.id WHERE sa.task_id = ?`, [task_id]
        );
        const [checklists] = await db.promise().query(
            `SELECT id, title, is_done, completed_at FROM sales_task_checklists WHERE task_id = ?`, [task_id]
        );
        task.assignees = assignees;
        task.checklists = checklists;
        res.json(task);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// DELETE /api/sales-tasks/:id/assignees/all
router.delete('/:id/assignees/all', authenticateToken, async (req, res) => {
    const task_id = req.params.id;
    try {
        await db.promise().query(
            `DELETE FROM sales_task_assignees WHERE task_id = ?`,
            [task_id]
        );
        // หา team_id เพิ่อ broadcast
        const [[task]] = await db.promise().query(`SELECT team_id FROM sales_tasks WHERE id = ?`, [task_id]);
        if (task) await broadcastUpdate(req, task.team_id);
        res.json({ success: true });
    } catch (err) {
        console.error('[DELETE assignees/all]', err);
        res.status(500).json({ error: err.message });
    }
});

// UPDATE งาน
router.put('/:id', authenticateToken, async (req, res) => {
    const task_id = req.params.id;
    const { name_task, status, due_date, timetracking, notes } = req.body;
    try {
        await db.promise().query(
            `UPDATE sales_tasks SET name_task=?, status=?, due_date=?, timetracking=?, notes=? WHERE id=?`,
            [name_task, status, due_date, timetracking, notes, task_id]
        );
        const [[task]] = await db.promise().query(`SELECT team_id FROM sales_tasks WHERE id=?`, [task_id]);
        if (task) await broadcastUpdate(req, task.team_id);
        res.json({ success: true });
    } catch (err) {
        console.error('[UPDATE sales_tasks]', err);
        res.status(500).json({ error: err.message });
    }
});

// DELETE งาน (ลบ assignees, checklist ด้วย)
router.delete('/:id', authenticateToken, async (req, res) => {
    const task_id = req.params.id;
    try {
        // หา team_id ก่อนลบ
        const [[task]] = await db.promise().query('SELECT team_id FROM sales_tasks WHERE id=?', [task_id]);
        await db.promise().query(`DELETE FROM sales_task_assignees WHERE task_id=?`, [task_id]);
        await db.promise().query(`DELETE FROM sales_task_checklists WHERE task_id=?`, [task_id]);
        await db.promise().query(`DELETE FROM sales_tasks WHERE id=?`, [task_id]);
        if (task) await broadcastUpdate(req, task.team_id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// เพิ่มผู้รับงาน
router.post('/:id/assignees', authenticateToken, async (req, res) => {
    const task_id = req.params.id;
    const { user_id } = req.body;
    try {
        await db.promise().query(
            `INSERT IGNORE INTO sales_task_assignees (task_id, user_id) VALUES (?, ?)`,
            [task_id, user_id]
        );
        const [[task]] = await db.promise().query('SELECT team_id FROM sales_tasks WHERE id=?', [task_id]);
        if (task) await broadcastUpdate(req, task.team_id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ลบผู้รับงานออก
router.delete('/:task_id/assignees/:user_id', authenticateToken, async (req, res) => {
    const { task_id, user_id } = req.params;
    try {
        await db.promise().query(
            `DELETE FROM sales_task_assignees WHERE task_id=? AND user_id=?`, [task_id, user_id]
        );
        const [[task]] = await db.promise().query('SELECT team_id FROM sales_tasks WHERE id=?', [task_id]);
        if (task) await broadcastUpdate(req, task.team_id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// เพิ่ม checklist
router.post('/:id/checklists', authenticateToken, async (req, res) => {
    const task_id = req.params.id;
    const { title } = req.body;
    try {
        const [result] = await db.promise().query(
            `INSERT INTO sales_task_checklists (task_id, title) VALUES (?, ?)`, [task_id, title]
        );
        const [[task]] = await db.promise().query('SELECT team_id FROM sales_tasks WHERE id=?', [task_id]);
        if (task) await broadcastUpdate(req, task.team_id);
        res.json({ success: true, checklist_id: result.insertId });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// อัปเดต checklist
router.patch('/checklists/:id', authenticateToken, async (req, res) => {
    const checklist_id = req.params.id;
    const { is_done } = req.body;
    try {
        const [[checklist]] = await db.promise().query('SELECT task_id FROM sales_task_checklists WHERE id=?', [checklist_id]);
        let team_id = null;
        if (checklist) {
            const [[task]] = await db.promise().query('SELECT team_id FROM sales_tasks WHERE id=?', [checklist.task_id]);
            team_id = task?.team_id;
        }
        await db.promise().query(
            `UPDATE sales_task_checklists SET is_done=?, completed_at=IF(?=1, NOW(), NULL) WHERE id=?`,
            [is_done ? 1 : 0, is_done ? 1 : 0, checklist_id]
        );
        if (team_id) await broadcastUpdate(req, team_id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ลบ checklist
router.delete('/checklists/:id', authenticateToken, async (req, res) => {
    const checklist_id = req.params.id;
    try {
        const [[checklist]] = await db.promise().query('SELECT task_id FROM sales_task_checklists WHERE id=?', [checklist_id]);
        let team_id = null;
        if (checklist) {
            const [[task]] = await db.promise().query('SELECT team_id FROM sales_tasks WHERE id=?', [checklist.task_id]);
            team_id = task?.team_id;
        }
        await db.promise().query(
            `DELETE FROM sales_task_checklists WHERE id=?`, [checklist_id]
        );
        if (team_id) await broadcastUpdate(req, team_id);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
