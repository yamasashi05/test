const express = require('express');
const router = express.Router();
const db = require('../db');
const authenticateToken = require('../middleware/authenticateToken');

// 🛠 แปลงวันที่ให้เป็น YYYY-MM-DD
const formatDate = (dateString) => {
    return new Date(dateString).toISOString().split('T')[0]; // => '2025-07-04'
};

const broadcastTaskUpdate = (req) => {
    const io = req.app.get('io');
    if (io) io.emit('taskUpdated');
};

// ✅ 1. Create Task
router.post('/', async (req, res) => {
    const { team_id, text, description, due_date } = req.body;
    if (!team_id || !text || !due_date) {
        return res.status(400).json({ error: 'Missing required fields' });
    }
    try {
        await db.promise().query(
            `INSERT INTO tasks (due_date, text, note, team_id) VALUES (?, ?, ?, ?)`,
            [formatDate(due_date), text, description || '', team_id]
        );
        broadcastTaskUpdate(req);
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'create task failed' });
    }
});

// ✅ 2. Update Task
router.put('/:id', async (req, res) => {
    const { text, description, due_date } = req.body;
    try {
        await db.promise().query(
            `UPDATE tasks SET text=?, note=?, due_date=? WHERE id=?`,
            [text, description, formatDate(due_date), req.params.id]
        );
        broadcastTaskUpdate(req);
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'update task failed' });
    }
});

// ✅ 3. Delete Task
router.delete('/:id', async (req, res) => {
    try {
        await db.promise().query(`DELETE FROM tasks WHERE id=?`, [req.params.id]);
        broadcastTaskUpdate(req);
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'delete task failed' });
    }
});

// ✅ 4. Assign Task to User
router.post('/assign', async (req, res) => {
    const { task_id, user_id } = req.body;
    try {
        await db.promise().query(
            `INSERT IGNORE INTO task_assignments (task_id, user_id) VALUES (?, ?)`,
            [task_id, user_id]
        );
        broadcastTaskUpdate(req);
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'assign failed' });
    }
});

// ✅ 5. Update Task Status by User
router.post('/status', async (req, res) => {
    const { task_id, user_id, status } = req.body;
    const allowedStatus = ['pending', 'in_progress', 'done'];
    if (!allowedStatus.includes(status)) {
        return res.status(400).json({ error: 'Invalid status value' });
    }
    try {
        const [[task]] = await db.promise().query(`SELECT status FROM tasks WHERE id = ?`, [task_id]);
        const oldStatus = task?.status || 'pending';

        await db.promise().query(
            `UPDATE tasks SET status = ? WHERE id = ?`,
            [status, task_id]
        );

        await db.promise().query(
            `INSERT INTO task_logs (task_id, user_id, updated_by, old_status, new_status, status) VALUES (?, ?, ?, ?, ?, ?)`,
            [task_id, user_id, user_id, oldStatus, status, status]
        );

        broadcastTaskUpdate(req);
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'status update failed' });
    }
});

// ✅ 6. Check Overdue Tasks
router.get('/check-overdue', async (req, res) => {
    try {
        const [rows] = await db.promise().query(
            `SELECT * FROM tasks WHERE status != 'done' AND due_date < CURDATE()`
        );
        for (const task of rows) {
            await db.promise().query(
                `INSERT IGNORE INTO task_notifications (task_id, message) VALUES (?, ?)`,
                [task.id, `งาน ${task.text} เกินกำหนด`]
            );
        }
        broadcastTaskUpdate(req);
        res.json({ success: true, overdue: rows.length });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'check overdue failed' });
    }
});

// ✅ 7. Task Summary per User
router.get('/stats', async (req, res) => {
    try {
        const [rows] = await db.promise().query(
            `SELECT u.id as user_id, u.username,
            SUM(t.status = 'done') as done,
            SUM(t.status = 'in_progress') as in_progress,
            SUM(t.status = 'pending') as pending
            FROM users u
            LEFT JOIN task_assignments a ON a.user_id = u.id
            LEFT JOIN tasks t ON t.id = a.task_id
            GROUP BY u.id`
        );
        res.json(rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'stats failed' });
    }
});

// ✅ Get all tasks
router.get('/all', async (req, res) => {
    try {
        const [tasks] = await db.promise().query(`
            SELECT t.*, 
                   GROUP_CONCAT(u.username) as assigned_users,
                   tm.team_name
            FROM tasks t
            LEFT JOIN task_assignments a ON t.id = a.task_id
            LEFT JOIN users u ON u.id = a.user_id
            LEFT JOIN teams tm ON tm.id = t.team_id
            GROUP BY t.id
            ORDER BY t.due_date ASC
        `);
        res.json(tasks);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'failed to get all tasks' });
    }
});

// ✅ Get user tasks by user_id
router.get('/user/:user_id', async (req, res) => {
    try {
        const [rows] = await db.promise().query(`
            SELECT t.*, 
                   GROUP_CONCAT(u.username) AS assigned_users,
                   tm.team_name
            FROM tasks t
            JOIN task_assignments a ON a.task_id = t.id
            JOIN users u ON u.id = a.user_id
            LEFT JOIN teams tm ON tm.id = u.team_id
            WHERE a.user_id = ?
            GROUP BY t.id
            ORDER BY t.due_date ASC
        `, [req.params.user_id]);

        res.json(rows);
    } catch (err) {
        console.error('GET /tasksme/user/:user_id', err);
        res.status(500).json({ error: 'get user tasks failed' });
    }
});

// ✅ Task Summary by User
router.get('/summary-by-user', authenticateToken, async (req, res) => {
  const [rows] = await db.promise().query(`
    SELECT 
      u.id as user_id,
      u.username,
      SUM(t.status = 'pending') AS pending,
      SUM(t.status = 'in_progress') AS in_progress,
      SUM(t.status = 'done') AS done,
      COUNT(*) AS total
    FROM tasks t
    JOIN task_assignments ta ON ta.task_id = t.id
    JOIN users u ON u.id = ta.user_id
    GROUP BY u.id, u.username
  `);
  res.json(rows);
});

module.exports = router;
