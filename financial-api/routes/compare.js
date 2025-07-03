const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const fs = require('fs');

const upload = multer({ dest: 'uploads/' });

// เปรียบเทียบและส่งผลลัพธ์เป็น Excel buffer
router.post('/', upload.fields([{ name: 'fileA' }, { name: 'fileB' }]), (req, res) => {
  try {
    const fileA = req.files['fileA'][0];
    const fileB = req.files['fileB'][0];
    const colA = req.body.colA;
    const colB = req.body.colB;

    const readColumn = (filePath, colName) => {
      const workbook = XLSX.readFile(filePath);
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      return data.map(row => row[colName]?.toString().trim()).filter(Boolean);
    };

    const valuesA = readColumn(fileA.path, colA);
    const valuesB = readColumn(fileB.path, colB);

    const match = valuesA.filter(v => valuesB.includes(v));
    const onlyInA = valuesA.filter(v => !valuesB.includes(v));
    const onlyInB = valuesB.filter(v => !valuesA.includes(v));

    // ลบไฟล์ที่อัปโหลดทิ้ง
    fs.unlinkSync(fileA.path);
    fs.unlinkSync(fileB.path);

    // สร้าง workbook ใน memory
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['ตรงกัน'], ...match.map(v => [v])]), 'ตรงกัน');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['เฉพาะใน A'], ...onlyInA.map(v => [v])]), 'เฉพาะใน A');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['เฉพาะใน B'], ...onlyInB.map(v => [v])]), 'เฉพาะใน B');

    // แปลงเป็น buffer และส่งกลับให้ client
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Disposition', 'attachment; filename=compare_result.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});

router.post('/json', upload.fields([{ name: 'fileA' }, { name: 'fileB' }]), (req, res) => {
  try {
    const fileA = req.files['fileA'][0];
    const fileB = req.files['fileB'][0];
    const colA = req.body.colA;
    const colB = req.body.colB;

    const readColumn = (filePath, colName) => {
      const workbook = XLSX.readFile(filePath);
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      return data.map(row => row[colName]?.toString().trim()).filter(Boolean);
    };

    const valuesA = readColumn(fileA.path, colA);
    const valuesB = readColumn(fileB.path, colB);

    const match = valuesA.filter(v => valuesB.includes(v));
    const onlyInA = valuesA.filter(v => !valuesB.includes(v));
    const onlyInB = valuesB.filter(v => !valuesA.includes(v));

    fs.unlinkSync(fileA.path);
    fs.unlinkSync(fileB.path);

    res.json({ match, onlyInA, onlyInB });
  } catch (err) {
    res.status(500).json({ error: 'เกิดข้อผิดพลาด' });
  }
});

module.exports = router;
