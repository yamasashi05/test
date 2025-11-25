const express = require('express');
const router = express.Router();
const db = require('../db');


// GET: รายการผู้สมัครทั้งหมด
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT * FROM internship_applicants ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error('GET /internship-applicants error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// GET: ข้อมูลผู้สมัครรายเดียว (by id)
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db
      .promise()
      .query('SELECT * FROM internship_applicants WHERE id = ?', [
        req.params.id,
      ]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('GET /internship-applicants/:id error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

// POST: เพิ่มผู้สมัครใหม่ (ถ้าใช้ JSON ธรรมดา ไม่ใช่ multer)
router.post('/', async (req, res) => {
  const {
    name,
    surname,
    email,
    phone,
    education,
    position,
    start_date,
    finish_date,
    resume_file,
    transcript_file,
    description,
  } = req.body;

  try {
    const [result] = await db.promise().query(
      `INSERT INTO internship_applicants
        (name, surname, email, phone, education,
         position, start_date, finish_date,
         resume_file, transcript_file, description, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        name,
        surname,
        email,
        phone,
        education,
        position,
        start_date,
        finish_date,
        resume_file,
        transcript_file,
        description,
      ]
    );

    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error('POST /internship-applicants error:', err);
    res.status(500).json({ error: err.sqlMessage || 'Insert failed' });
  }
});

// ✅ PUT: ใช้ "เปลี่ยนสถานะอย่างเดียว" ให้ทำงานกับ Dashboard
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // จาก frontend จะส่งคำไทย เช่น "ตอบรับ"

  // map ไทย ➜ อังกฤษ ให้ตรง ENUM
  const statusMap = {
    'ตอบรับ': 'accepted',
    'ไม่ตอบรับ': 'rejected',
    'รอดำเนินการ': 'pending',

    accepted: 'accepted',
    rejected: 'rejected',
    pending: 'pending',
  };

  const dbStatus = statusMap[status];

  if (!dbStatus) {
    return res.status(400).json({ error: 'Invalid status value' });
  }

  try {
    const [result] = await db
      .promise()
      .query(
        'UPDATE internship_applicants SET status = ? WHERE id = ?',
        [dbStatus, id]
      );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Not found' });
    }

    res.json({ success: true, id, status: dbStatus });
  } catch (err) {
    console.error('PUT /internship-applicants/:id error:', err);
    res
      .status(500)
      .json({ error: err.sqlMessage || 'Update failed' });
  }
});

// DELETE: ลบข้อมูลผู้สมัคร
router.delete('/:id', async (req, res) => {
  try {
    await db
      .promise()
      .query('DELETE FROM internship_applicants WHERE id = ?', [
        req.params.id,
      ]);
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE /internship-applicants/:id error:', err);
    res.status(500).json({ error: err.message || 'Delete failed' });
  }
});

module.exports = router;
