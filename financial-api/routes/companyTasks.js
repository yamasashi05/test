// routes/company-tasks.js
const express = require('express');
const router = express.Router();
const db = require('../db');

// PUT: อัปเดตสถานะงานของบริษัท
router.put('/:id/complete', async (req, res) => {
    const { id } = req.params;
    try {
        await db.promise().query(
            `UPDATE company_tasks 
             SET is_completed = IF(is_completed = 1, 0, 1),
                 completed_at = IF(is_completed = 0, NOW(), NULL)
             WHERE id = ?`,
            [id]
        );
        res.json({ message: 'Status toggled' });
        const io = req.app.get('io');
        io.emit('task_updated');

    } catch (err) {
        console.error('❌ UPDATE company task error:', err);
        res.status(500).json({ error: 'Failed to toggle task status' });
    }
});


// GET /api/company-tasks/completed?date=YYYY-MM-DD
router.get('/completed', async (req, res) => {
    const { date } = req.query;
    try {
        const [rows] = await db.promise().query(
            `SELECT c.id, c.company_name, t.text, ct.completed_at
             FROM company_tasks ct
             JOIN companies c ON ct.company_id = c.id
             JOIN tasks t ON ct.task_id = t.id
             WHERE t.task_date = ? AND ct.is_completed = 1`,
            [date]
        );
        res.json(rows);
        const io = req.app.get('io');
        io.emit('task_updated');

    } catch (err) {
        console.error('❌ Failed to fetch completed companies:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET: ดูบริษัทที่ผูกกับ task นี้
router.get('/by-task/:taskId', async (req, res) => {
    const { taskId } = req.params;
    try {
        const [rows] = await db.promise().query(
            `SELECT ct.*, c.company_name
             FROM company_tasks ct
             JOIN companies c ON ct.company_id = c.id
             WHERE ct.task_id = ?`,
            [taskId]
        );
        res.json(rows);
    } catch (err) {
        console.error('❌ GET company_tasks by task error:', err);
        res.status(500).json({ error: 'Failed to get task links' });
    }
});

// POST: ผูก task กับบริษัท
router.post('/', async (req, res) => {
    const { company_id, task_id } = req.body;
    try {
        await db.promise().query(
            `INSERT INTO company_tasks (company_id, task_id) VALUES (?, ?)`,
            [company_id, task_id]
        );
        res.status(201).json({ message: 'Company task linked' });
        const io = req.app.get('io');
        io.emit('task_updated');

    } catch (err) {
        console.error('❌ POST company task error:', err);
        res.status(500).json({ error: 'Failed to link task to company' });
    }
});

// routes/companyTasks.js
router.delete('/:id/unlink', async (req, res) => {
    const { id } = req.params;
    try {
        await db.promise().query(
            `DELETE FROM company_tasks WHERE id = ?`,
            [id]
        );
        const io = req.app.get('io');
        io.emit('task_updated'); // ✅ broadcast ไปให้ calendar อัปเดต
        res.json({ message: 'Unlinked successfully' });
    } catch (err) {
        console.error('❌ Unlink error:', err);
        res.status(500).json({ error: 'Failed to unlink company' });
    }
});

// GET: รายการ task ที่บริษัททำแล้ว (ไว้ล่างสุด!)
router.get('/:companyId', async (req, res) => {
    const { companyId } = req.params;
    try {
        const [rows] = await db.promise().query(
            `SELECT ct.id, ct.task_id, t.text, t.task_date, ct.is_completed, ct.completed_at
             FROM company_tasks ct
             JOIN tasks t ON ct.task_id = t.id
             WHERE ct.company_id = ?`,
            [companyId]
        );
        res.json(rows);

    } catch (err) {
        console.error('❌ GET company tasks error:', err);
        res.status(500).json({ error: 'Failed to get company tasks' });
    }
});

module.exports = router;
