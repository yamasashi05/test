const express = require('express');
const router = express.Router();
const XLSX = require('xlsx');
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

// 🧾 ตั้งค่า multer
const upload = multer({
  storage: multer.memoryStorage(), // ✅ เก็บไฟล์ในหน่วยความจำ
  fileFilter: (req, file, cb) => {
    if (!file.originalname.endsWith('.xlsx')) {
      return cb(new Error('กรุณาอัปโหลดไฟล์ .xlsx เท่านั้น'));
    }
    cb(null, true);
  }
});


// 📌 อัปโหลดและประมวลผลไฟล์
router.post('/ledger-process/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });
    }

    console.log('📥 กำลังอ่านไฟล์จาก buffer...');
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    console.log(`✅ โหลดข้อมูลทั้งหมด ${data.length} แถวสำเร็จ`);

    // (โค้ดเดิม: จัดกลุ่ม PV → AP)
    const groupedData = [];
    let currentGroup = null;

    data.forEach((row, index) => {
      const rowStr = row.map(cell => (cell || '').toString().trim());
      const hasRV = rowStr.some(cell => cell.startsWith('RV'));
      const hasIV = rowStr.some(cell => cell.startsWith('IV'));
      const hasCN = rowStr.some(cell => cell.startsWith('CN'));

      if (hasRV && !hasIV && !hasCN) {
        currentGroup = {
          pvRow: rowStr,
          pvIndex: index + 1,
          details: []
        };
        groupedData.push(currentGroup);
      }

      if ((hasIV || hasCN) && currentGroup) {
        currentGroup.details.push({
          apRow: rowStr,
          apIndex: index + 1
        });
      }
    })

    const mapPvRow = (row) => ({
      payDate: row[1],
      pvNo: row[4],
      supplier: row[7],
      totalAmount: row[17],
      withholding: row[21],
      paymentCheck: row[26] || row[33],
      checkNo: row[36],
      checkStatus: row[37],
      paymentMethod: row[31]
    });

    const mapApRow = (row) => ({
      pvNo: row[8],
      apDate: row[11],
      apBillNo: row[16],
      amountPaid: row[20]
    });

    const mappedData = groupedData.map(group => ({
      pv: mapPvRow(group.pvRow),
      details: group.details.map(d => mapApRow(d.apRow))
    }));

    // ✅ สร้าง Excel โดยไม่ต้องเขียนไฟล์ลง disk
    const outWorkbook = new ExcelJS.Workbook();
    const sheetOut = outWorkbook.addWorksheet('Grouped Summary');

    sheetOut.addRow([
      'payDate', 'pv_no', 'supplier_name', 'etc', 'vat_amount',
      'invoice_total',
      'paymentCheck',
      'paymentMethod', 'รูปแบบ',
      'pv_no', 'ap_bill_no', 'invoice_no', 'amount_paid'
    ]);

    mappedData.forEach(({ pv, details }) => {
      const pvRow = [
        pv.payDate, pv.pvNo, pv.supplier, pv.totalAmount, pv.withholding,
        pv.paymentCheck, pv.totalAmount, pv.paymentMethod, ''
      ];

      if (details.length === 0) {
        sheetOut.addRow([...pvRow, '', '', '', '']);
      } else {
        details.forEach((detail, i) => {
          sheetOut.addRow([
            i === 0 ? pv.payDate : '',
            i === 0 ? pv.pvNo : '',
            i === 0 ? pv.supplier : '',
            i === 0 ? pv.checkNo : '',
            i === 0 ? pv.withholding : '',
            i === 0 ? pv.totalAmount : '',
            i === 0 ? pv.paymentCheck : '',
            i === 0 ? pv.checkStatus : '',
            '',
            detail.pvNo,
            detail.apDate,
            detail.apBillNo,
            detail.amountPaid
          ]);
        });
      }
    });

    // ✅ ส่ง Excel ไฟล์กลับผ่าน res buffer
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=ledgerMatch.xlsx');
    await outWorkbook.xlsx.write(res); // ไม่ต้องใช้ fs เลย

  } catch (err) {
    console.error('❌ ERROR:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});


module.exports = router;
