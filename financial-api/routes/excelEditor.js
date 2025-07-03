// 📁 routes/excelEditor.js
const express = require('express');
const router = express.Router();
const xlsx = require('xlsx');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const upload = multer({ dest: path.join(__dirname, '../uploads/') });

function unmergeCells(sheet) {
  const merges = sheet['!merges'] || [];
  merges.forEach((merge) => {
    const cell = xlsx.utils.encode_cell({ r: merge.s.r, c: merge.s.c });
    for (let R = merge.s.r; R <= merge.e.r; ++R) {
      for (let C = merge.s.c; C <= merge.e.c; ++C) {
        const target = xlsx.utils.encode_cell({ r: R, c: C });
        if (target !== cell) {
          delete sheet[target];
        }
      }
    }
  });
  delete sheet['!merges'];
}

// 📌 POST /api/excel-editor/upload
router.post('/upload', upload.single('file'), (req, res) => {
  try {
    const filePath = req.file.path;
    const workbook = xlsx.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    unmergeCells(sheet);
    const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });

    fs.unlinkSync(filePath); // ลบไฟล์ที่อัปโหลด

    return res.json({ data });
  } catch (error) {
    console.error('❌ Upload error:', error);
    return res.status(500).json({ error: 'Upload failed' });
  }
});

module.exports = router;
