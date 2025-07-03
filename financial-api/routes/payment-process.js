const express = require('express');
const router = express.Router();
const fs = require('fs');
const multer = require('multer');
const path = require('path');
const ExcelJS = require('exceljs');
const XLSX = require('xlsx');

// ✅ ใช้ multer รับไฟล์ในหน่วยความจำ (ไม่เซฟลง disk)
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    if (ext !== '.xlsx') return cb(new Error('Only .xlsx files are allowed'));
    cb(null, true);
  }
});

// ✅ 📌 อัปโหลด + ประมวลผลในคราวเดียว
router.post('/payment-process', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'กรุณาแนบไฟล์ .xlsx มาด้วย' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

    const groupedData = [];
    let currentGroup = null;

    data.forEach(row => {
      const rowStr = row.map(cell => (cell || '').toString().trim());
      const hasPV = rowStr.some(cell => cell.startsWith('PV'));
      const hasAP = rowStr.some(cell => cell.startsWith('AP'));

      if (hasPV && !hasAP) {
        currentGroup = { pvRow: rowStr, details: [] };
        groupedData.push(currentGroup);
      }

      if (hasAP && currentGroup) {
        currentGroup.details.push({ apRow: rowStr });
      }
    });

    const mapPvRow = row => ({
      payDate: row[0],
      pvNo: row[3],
      supplier: row[6],
      totalAmount: row[15],
      withholding: row[19],
      paymentCheck: row[21],
      checkNo: row[24],
      checkStatus: row[27],
      paymentMethod: row[31]
    });

    const mapApRow = row => ({
      pvNo: row[1],
      apDate: row[5],
      apBillNo: row[9],
      amountPaid: row[16]
    });

    const mappedData = groupedData.map(group => ({
      pv: mapPvRow(group.pvRow),
      details: group.details.map(d => mapApRow(d.apRow))
    }));

    const outWorkbook = new ExcelJS.Workbook();
    const sheetOut = outWorkbook.addWorksheet('Grouped Summary');

    sheetOut.addRow([
      'วันที่จ่าย', 'เลขที่', 'ผู้จำหน่าย', 'ยอดตามใบจ่าย', 'หัก ณ ที่จ่าย',
      'เช็คจ่าย', 'เลขที่เช็ค', 'สถานะเช็ค', 'รูปแบบ',
      'เลขที่ใบจ่าย', 'วันที่', 'เลขที่บิล', 'จ่ายชำระ'
    ]);

    mappedData.forEach(({ pv, details }) => {
      const pvRow = [
        pv.payDate, pv.pvNo, pv.supplier, pv.totalAmount, pv.withholding,
        pv.paymentCheck, pv.checkNo, pv.checkStatus, pv.paymentMethod
      ];

      if (details.length === 0) {
        sheetOut.addRow([...pvRow, '', '', '', '']);
      } else {
        details.forEach((detail, i) => {
          sheetOut.addRow([
            i === 0 ? pv.payDate : '',
            i === 0 ? pv.pvNo : '',
            i === 0 ? pv.supplier : '',
            i === 0 ? pv.totalAmount : '',
            i === 0 ? pv.withholding : '',
            i === 0 ? pv.paymentCheck : '',
            i === 0 ? pv.checkNo : '',
            i === 0 ? pv.checkStatus : '',
            i === 0 ? pv.paymentMethod : '',
            detail.pvNo, detail.apDate, detail.apBillNo, detail.amountPaid
          ]);
        });
      }
    });

    // ✅ ส่งกลับ Excel ที่ประมวลผลแล้ว
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=output_named.xlsx');
    await outWorkbook.xlsx.write(res);
  } catch (err) {
    console.error('❌ ERROR:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});

module.exports = router;
