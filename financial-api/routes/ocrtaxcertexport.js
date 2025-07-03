// routes/ocrtaxcert.export.js
const express = require('express');
const router = express.Router();
const db = require('../db');
const ExcelJS = require('exceljs');
const path = require('path');
const verifyToken = require('../verifyToken');
const moment = require('moment-timezone');

// GET /api/ocrtaxcert/:id/export
router.get('/:id/export', verifyToken, async (req, res) => {
  const { id } = req.params;
 
  try {
    // 1. ดึงข้อมูลจาก ocrtaxcert
    const [[doc]] = await db.promise().query('SELECT * FROM ocrtaxcert WHERE id = ?', [id]);
    if (!doc) return res.status(404).json({ error: 'ไม่พบเอกสารที่ต้องการส่งออก' });

    // 2. ดึงรายการจ่ายจาก ocrtaxcert_payments
    const [payments] = await db.promise().query(
      'SELECT * FROM ocrtaxcert_payments WHERE tax_cert_id = ?', [id]);

    // 3. โหลด template
    const templatePath = path.join(__dirname, '../template/D1.xlsx');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    const worksheet = workbook.getWorksheet('3%');
    if (!worksheet) return res.status(400).json({ error: 'ไม่พบ worksheet ชื่อ 3% ใน template' });

    // 4. เติมข้อมูลจากฟิลด์ใน db
    worksheet.getCell('Q3').value = doc.document_number || '';

    // Taxpayer (ผู้ถูกหักภาษี)
    worksheet.getCell('C6').value = doc.taxpayer_name || '';
    worksheet.getCell('C8').value = doc.taxpayer_address || '';
    worksheet.getCell('P6').value = doc.taxpayer_tax_id || '';

    // Tax deductor (ผู้หักภาษี)
    worksheet.getCell('C12').value = doc.tax_deductor_name || '';
    worksheet.getCell('P12').value = doc.tax_deductor_tax_id || '';
    worksheet.getCell('C14').value = doc.tax_deductor_address || '';

    // Amounts
    worksheet.getCell('O46').value = doc.total_amount || 0;
    worksheet.getCell('O46').numFmt = '#,##0.00';

    worksheet.getCell('Q46').value = doc.total_tax || 0;
    worksheet.getCell('Q46').numFmt = '#,##0.00';

    // Payment date
    if (payments.length > 0) {
      const date = moment.utc(payments[0].payment_date).tz('Asia/Bangkok');
      worksheet.getCell('M46').value = date.format('DD/MM/YYYY');
      worksheet.getCell('G59').value = date.locale('th').format('D MMMM YYYY');
    }

    // 5. ส่งออก
    const buffer = await workbook.xlsx.writeBuffer();
    const filename = `ocr-taxcert-${id}-${moment().format('YYYYMMDD_HHmmss')}.xlsx`;

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (err) {
    console.error('❌ Export failed:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการส่งออกไฟล์ Excel' });
  }
});
// PUT /api/ocrtaxcert/:id/jsonraw
router.put('/:id/jsonraw', async (req, res) => {
    const { id } = req.params;
    const { jsonraw } = req.body;
    try {
        await db.promise().query(
            'UPDATE ocrtaxcert SET jsonraw = ? WHERE id = ?',
            [JSON.stringify(jsonraw), id]
        );
        res.json({ message: '✅ Updated jsonraw successfully' });
    } catch (err) {
        console.error('❌ Failed to update jsonraw:', err);
        res.status(500).json({ error: 'Failed to update jsonraw' });
    }
});


// PUT /api/ocrtaxcert/:id/jsonraw
router.put('/:id/jsonraw', async (req, res) => {
  const { id } = req.params;

  try {
    // ดึง jsonraw ปัจจุบันจาก MySQL
    const [rows] = await db.promise().query(
      `SELECT jsonraw FROM ocrtaxcert WHERE id = ?`,
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'ไม่พบรายการที่ระบุ' });
    }

    const rawArray = JSON.parse(rows[0].jsonraw);

    if (!Array.isArray(rawArray) || rawArray.length === 0) {
      return res.status(400).json({ error: 'jsonraw ไม่ใช่ array หรือไม่มีข้อมูล' });
    }

    // หาวัตถุแรกที่มี taxPayerMethod หรือใช้ object แรก
    const selectedObject =
      rawArray.find(item => item?.processed?.taxPayerMethod !== null) || rawArray[0];

    // อัปเดต jsonraw ให้เป็น object เดียว
    await db.promise().query(
      `UPDATE ocrtaxcert SET jsonraw = ? WHERE id = ?`,
      [JSON.stringify(selectedObject), id]
    );

    res.json({ message: '✅ อัปเดต jsonraw สำเร็จ', jsonraw: selectedObject });

  } catch (err) {
    console.error('❌ UPDATE JSONRAW ERROR:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการอัปเดต' });
  }
});


module.exports = router;
