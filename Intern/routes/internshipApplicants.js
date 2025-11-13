const express = require('express');
const router = express.Router();
const db = require('../db'); // ใช้ db แบบ pool/promise
// const authenticateToken = require('../middleware/authenticateToken'); // ถ้ามี

// GET: รายการผู้สมัครทั้งหมด (option: filter/status)
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM internship_applicants ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// GET: ข้อมูลผู้สมัครรายเดียว (by id)
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM internship_applicants WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Database error' });
  }
});

// POST: เพิ่มผู้สมัครใหม่
router.post('/', async (req, res) => {
  const {
    name, surname, email, phone, education,
    position, startdate, finishdate, resume_file, transcript_file, description
  } = req.body;
  try {
    const [result] = await db.promise().query(
      `INSERT INTO internship_applicants
        (name, surname, email, phone, education, position, startdate, finishdate, resume_file, transcript_file, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [name, surname, email, phone, education, position, startdate, finishdate, resume_file, transcript_file, description]
    );
    // console("Create")
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Insert failed' });
  }
});

// PUT: แก้ไขข้อมูลผู้สมัคร
router.put('/:id', async (req, res) => {
  const {
    name, surname, email, phone, education,
    position, startdate, finishdate, resume_file, transcript_file, description, status
  } = req.body;
  try {
    await db.promise().query(
      `UPDATE internship_applicants SET
        name=?, surname=?, email=?, phone=?, education=?, position=?, startdate=?, finishdate=?,
        resume_file=?, transcript_file=?, description=?, status=?
        WHERE id=?`,
      [name, surname, email, phone, education, position, startdate, finishdate, resume_file, transcript_file, description, status, req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Update failed' });
  }
});

// DELETE: ลบข้อมูลผู้สมัคร
router.delete('/:id', async (req, res) => {
  try {
    await db.promise().query('DELETE FROM internship_applicants WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Delete failed' });
  }
});

module.exports = router;
