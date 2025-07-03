const express = require('express');
const router = express.Router();
const db = require('../db');

// GET /api/tasks?year=2025&month=6
router.get('/', async (req, res) => {
    try {
        const { year, month } = req.query;
        const [rows] = await db.promise().query(
            `SELECT id, task_date, text
       FROM tasks
       WHERE YEAR(task_date)=? AND MONTH(task_date)=?
       ORDER BY task_date, id`,
            [year, month]
        );
        res.json(rows);


    } catch (err) {
        console.error('❌ Cannot fetch tasks:', err);
        res.status(500).json({ error: 'Cannot fetch tasks' });
    }
});

// POST /api/tasks — สร้าง task ใหม่ + ผูกกับทุกบริษัท
router.post('/', async (req, res) => {
    const { task_date, text } = req.body;
    try {
        // 1. สร้าง task ใหม่
        const [taskResult] = await db.promise().query(
            `INSERT INTO tasks (task_date, text) VALUES (?, ?)`,
            [task_date, text]
        );
        const taskId = taskResult.insertId;

        // 2. ดึงบริษัททั้งหมด
        const [companies] = await db.promise().query(`SELECT id FROM companies`);
        const values = companies.map(c => [c.id, taskId]);

        // 3. ผูกงานกับทุกบริษัท (ถ้ามีบริษัท)
        if (values.length > 0) {
            await db.promise().query(
                `INSERT INTO company_tasks (company_id, task_id) VALUES ?`,
                [values]
            );
        }

        res.status(201).json({ id: taskId, task_date, text });
        const io = req.app.get('io');
        io.emit('task_updated');

    } catch (err) {
        console.error('❌ Cannot create task and link:', err);
        res.status(500).json({ error: 'Cannot create task' });
    }
});

// PUT /api/tasks/:id
router.put('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { text } = req.body;
        await db.promise().query(
            `UPDATE tasks SET text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [text, id]
        );
        res.json({ id, text });
        const io = req.app.get('io');
        io.emit('task_updated');

    } catch (err) {
        console.error('❌ Cannot update task:', err);
        res.status(500).json({ error: 'Cannot update task' });
    }
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
    try {
        const { id } = req.params;
        await db.promise().query(`DELETE FROM tasks WHERE id = ?`, [id]);
        res.sendStatus(204);
        const io = req.app.get('io');
        io.emit('task_updated');

    } catch (err) {
        console.error('❌ Cannot delete task:', err);
        res.status(500).json({ error: 'Cannot delete task' });
    }
});
// GET: Tasks สำหรับวันที่ระบุ
router.get('/by-date/:date', async (req, res) => {
    const { date } = req.params;
    try {
        const [rows] = await db.promise().query(
            `SELECT t.*, ct.company_id, ct.is_completed
             FROM tasks t
             LEFT JOIN company_tasks ct ON t.id = ct.task_id
             WHERE t.task_date = ?`,
            [date]
        );
        res.json(rows);
    } catch (err) {
        console.error('❌ Failed to fetch tasks by date:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
