// upload.js (ใหม่ เริ่มต้นใหม่ทั้งหมด)
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../db');

// สร้าง folder รายวัน
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const today = new Date().toISOString().split('T')[0];
    const dir = path.join(__dirname, '../uploads', today);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${timestamp}-${safeName}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Invalid file type'));
  }
});

// Upload route ทีละไฟล์ พร้อมระบุผู้ใช้และหมวดหมู่
router.post('/upload-one/:submissionId/:section', upload.single('file'), async (req, res) => {
  try {
    const submissionId = req.params.submissionId;
    const section = req.params.section;
    const uploadedBy = req.query.uploaded_by || null;

    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No file uploaded' });

    const fullPath = path.relative(path.join(__dirname, '../'), file.path).replace(/\\/g, '/');

    await db.promise().query(
      `INSERT INTO financial_attachments 
        (submission_id, section, original_filename, stored_filename, file_path, uploaded_by)
        VALUES (?, ?, ?, ?, ?, ?)`,
      [
        submissionId,
        section,
        file.originalname,
        file.filename,
        `/${fullPath}`,
        uploadedBy
      ]
    );

    res.json({ success: true, uploaded: 1 });
  } catch (err) {
    console.error('Upload failed:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
