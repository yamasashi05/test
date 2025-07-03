const express = require('express');
const router = express.Router();
const multer = require('multer');
const ExcelJS = require('exceljs');
const XLSX = require('xlsx');

// ใช้ memoryStorage แทนการเขียนไฟล์ลง uploads/
const upload = multer({ storage: multer.memoryStorage() });

router.post('/payment-match', upload.fields([
  { name: 'output_named', maxCount: 1 },
  { name: 'invoice', maxCount: 10 } // รองรับหลายไฟล์ invoice
]), async (req, res) => {
  try {
    const outputNamedBuffer = req.files['output_named']?.[0]?.buffer;
    const invoiceFiles = req.files['invoice'] || [];

    if (!outputNamedBuffer || invoiceFiles.length === 0) {
      return res.status(400).json({ error: 'กรุณาแนบทั้งไฟล์ output_named และ invoice' });
    }

    // อ่าน output_named
    const namedWb = XLSX.read(outputNamedBuffer, { type: 'buffer' });
    const namedSheet = XLSX.utils.sheet_to_json(namedWb.Sheets[namedWb.SheetNames[0]]);
    const grouped = {};

    namedSheet.forEach(row => {
      const pvNo = row['เลขที่'] || row['เลขที่ใบจ่าย'];
      if (!pvNo) return;

      if (!grouped[pvNo]) {
        grouped[pvNo] = {
          pv: {
            payDate: row['วันที่จ่าย'] || row['วันที่'],
            pvNo,
            supplier: row['ผู้จำหน่าย'] || '',
            totalAmount: row['ยอดตามใบจ่าย'] || '',
            withholding: row['หัก ณ ที่จ่าย'] || '',
            paymentCheck: row['เช็คจ่าย'] || '',
            checkNo: row['เลขที่เช็ค'] || '',
            checkStatus: row['สถานะเช็ค'] || '',
            paymentMethod: row['รูปแบบ'] || '',
          },
          details: []
        };
      }

      if (row['เลขที่บิล']) {
        grouped[pvNo].details.push({
          pvNo,
          apDate: row['วันที่'] || '',
          apBillNo: row['เลขที่บิล'],
          amountPaid: row['จ่ายชำระ'] || ''
        });
      }
    });

    const namedData = Object.values(grouped);
    const apToPVMap = {};
    namedData.forEach(group => {
      group.details.forEach(detail => {
        const apBillNo = detail.apBillNo;
        if (!apBillNo) return;
        if (!apToPVMap[apBillNo]) apToPVMap[apBillNo] = [];

        apToPVMap[apBillNo].push({
          pv_no: group.pv.pvNo,
          amount_paid: parseFloat((detail.amountPaid || '0').toString().replace(/,/g, '')) || 0,
          total_amount: parseFloat((group.pv.totalAmount || '0').toString().replace(/,/g, '')) || 0
        });
      });
    });

    const fieldMap = {
      1: "seq", 3: "invoice_date", 7: "invoice_no",
      14: "ap_bill_no", 18: "supplier_name", 22: "tax_id",
      38: "item_amount", 40: "vat_amount"
    };

    const result = [];
    const apBillInInvoice = new Set();

    for (const file of invoiceFiles) {
      const wb = XLSX.read(file.buffer, { type: 'buffer' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });

      rows.forEach(row => {
        const rowStr = row.map(cell => (cell || '').toString().trim());
        const apBillNo = rowStr[14];
        if (!apBillNo) return;

        apBillInInvoice.add(apBillNo);

        const invoice = {};
        for (const [i, key] of Object.entries(fieldMap)) {
          invoice[key] = rowStr[parseInt(i)] || '';
        }

        const item = parseFloat(invoice.item_amount?.replace(/,/g, '') || '0');
        const vat = parseFloat(invoice.vat_amount?.replace(/,/g, '') || '0');
        const total = item + vat;

        if (apToPVMap[apBillNo]) {
          apToPVMap[apBillNo].forEach(pv => {
            const match_amount = Math.abs(pv.amount_paid - total) < 0.01;
            result.push({
              ap_bill_no: apBillNo,
              invoice,
              pv,
              match_amount,
              total_amount: pv.total_amount
            });
          });
        } else {
          result.push({
            ap_bill_no: apBillNo,
            invoice,
            pv: null,
            match_amount: false,
            warning: 'ไม่พบใน output_named'
          });
        }
      });
    }

    const notFoundInInvoice = Object.keys(apToPVMap).filter(ap => !apBillInInvoice.has(ap));
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Matched');

    ws.addRow([
      'ap_bill_no', 'invoice_no', 'invoice_date', 'supplier_name',
      'item_amount', 'vat_amount', 'invoice_total',
      'pv_no', 'amount_paid', 'match_amount', 'pv_total_amount', 'warning'
    ]).font = { bold: true };

    let total_invoice = 0;
    let total_paid = 0;

    result.forEach(entry => {
      const inv = entry.invoice || {};
      const pv = entry.pv || {};
      const item = parseFloat(inv.item_amount || 0);
      const vat = parseFloat(inv.vat_amount || 0);
      const total = item + vat;

      total_invoice += total;
      total_paid += pv.amount_paid || 0;

      const row = ws.addRow([
        entry.ap_bill_no || '',
        inv.invoice_no || '',
        inv.invoice_date || '',
        inv.supplier_name || '',
        item,
        vat,
        total.toFixed(2),
        pv.pv_no || '',
        pv.amount_paid || '',
        entry.match_amount ? '✔' : '❌',
        entry.total_amount || '',
        entry.warning || ''
      ]);

      const color = entry.match_amount ? 'C6EFCE' : 'FFC7CE';
      row.getCell(10).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: color }
      };
    });

    ws.addRow([]);
    ws.addRow(['รวมยอด Invoice', '', '', '', '', '', total_invoice.toFixed(2)]);
    ws.addRow(['รวมยอด Amount Paid', '', '', '', '', '', total_paid.toFixed(2)]);
    ws.columns.forEach(col => col.width = 18);

    const ws2 = wb.addWorksheet('Not Found in Invoice');
    ws2.addRow(['ap_bill_no']).font = { bold: true };
    notFoundInInvoice.forEach(ap => ws2.addRow([ap]));
    ws2.columns = [{ width: 25 }];

    res.setHeader('Content-Disposition', 'attachment; filename=matched_invoice_pv_combined.xlsx');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    await wb.xlsx.write(res);
  } catch (err) {
    console.error('❌ ERROR:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});

module.exports = router;
