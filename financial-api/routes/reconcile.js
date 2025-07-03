const express = require('express');
const router = express.Router();
const multer = require('multer');  
const ExcelJS = require('exceljs');   

const upload = multer({ storage: multer.memoryStorage() });

// ✅ แปลงวันที่
const formatDate = (val) => {
  try {
    if (!val) return '';
    if (val instanceof Date) return val.toISOString().split('T')[0];
    if (typeof val === 'string' && /^\d+$/.test(val)) {
      const serial = parseInt(val, 10);
      const base = new Date(1900, 0, 1);
      base.setDate(base.getDate() + serial - 1);
      return base.toISOString().split('T')[0];
    }
    if (typeof val === 'string' && val.includes('/')) {
      const [d, m, y] = val.split('/');
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
    return val.toString();
  } catch (e) {
    return val;
  }
};

const parseFloatSafe = (val) => {
  const n = parseFloat(val);
  return isNaN(n) ? 0 : n;
};

router.post('/match-bank', upload.fields([
  { name: 'receivematch', maxCount: 1 },
  { name: 'bank', maxCount: 1 }
]), async (req, res) => {
  try {
    const receivematchBuffer = req.files['receivematch'][0].buffer;
    const bankBuffer = req.files['bank'][0].buffer;

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(receivematchBuffer);
    const sheet = workbook.worksheets[0];

    let currentGroup = null;
    const grouped = [];

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const getCell = (i) => (row.getCell(i).value || '').toString().trim();
      const pv_no = getCell(2);
      const isNewGroup = pv_no !== '';

      if (isNewGroup) {
        currentGroup = {
          payDate: formatDate(row.getCell(1).value),
          pv_no,
          supplier_name: getCell(3),
          etc: parseFloatSafe(getCell(4)),
          vat_amount: parseFloatSafe(getCell(5)),
          invoice_total: parseFloatSafe(getCell(6)),
          paymentCheck: parseFloatSafe(getCell(7)),
          paymentMethod: getCell(8),
          details: []
        };
        grouped.push(currentGroup);
      }

      const detail = {
        ap_bill_no: formatDate(row.getCell(11).value),
        invoice_no: getCell(12),
        amount_paid: parseFloatSafe(getCell(13))
      };

      if (currentGroup && detail.invoice_no) {
        currentGroup.details.push(detail);
      }
    });

    grouped.forEach(group => {
      const sum_paid = group.details.reduce((acc, d) => acc + (d.amount_paid || 0), 0);
      group.sum_paid = sum_paid;
      const TOLERANCE = 0.01;
      group.match_status = Math.abs(Math.abs(sum_paid) - group.invoice_total) < TOLERANCE;
      group.difference = Math.abs(group.invoice_total - Math.abs(sum_paid));
    });

    const matchMap = new Map();
    grouped.forEach(entry => {
      const values = [entry.paymentCheck, entry.sum_paid];
      values.forEach(val => {
        const key = parseFloatSafe(val).toFixed(2);
        if (!matchMap.has(key)) matchMap.set(key, []);
        matchMap.get(key).push(entry);
      });
    });

    const bankWorkbook = new ExcelJS.Workbook();
    await bankWorkbook.xlsx.load(bankBuffer);
    const ws = bankWorkbook.worksheets[0];

    const additionalHeaders = [
      'payDate', 'pv_no', 'supplier_name', 'sum_paid', 'match_status',
      'difference', 'etc', 'vat_amount', 'invoice_total', 'paymentCheck', 'paymentMethod'
    ];
    const header = ws.getRow(1);
    const originalHeaders = header.values.slice(1);
    const newHeaders = [
      ...originalHeaders,
      // '', // spacer
      // 'payDate', 'pv_no', 'supplier_name', 'sum_paid',
      // 'ap_bill_no', 'invoice_no', 'amount_paid', // 🟩 moved up
      // 'match_status',
      // 'difference', 'etc', 'vat_amount', 'invoice_total',
      // 'paymentCheck', 'paymentMethod'
    ];
    const ivHeaders = ['ap_bill_no', 'invoice_no', 'amount_paid'];
    header.values = newHeaders
    header.font = { bold: true };
    const foundInvoiceNos = new Set(); // 🔍 ใช้เก็บ pv_no ที่ match แล้ว

    let rowIndex = 2;
    while (rowIndex <= ws.rowCount) {
      const row = ws.getRow(rowIndex);
      const rowValues = row.values.slice(1);
      let matchedEntry = null;

      row.eachCell(cell => {
        const val = parseFloatSafe(cell.value);
        if (val === 0) return; // ข้าม value 0
        const key = val.toFixed(2);
        if (matchMap.has(key)) {
          const list = matchMap.get(key);
          if (list && list.length > 0) {
            matchedEntry = list.shift();

            if (matchedEntry?.details?.length) {
              matchedEntry.details.forEach(detail => {
                foundInvoiceNos.add(detail.invoice_no);
              });
            }
          }
          if (matchedEntry) {
            console.log('🔗 จับคู่สำเร็จ!');
            console.log(`📄 Bank Value: ${val}`);
            console.log(`🧾 PV No: ${matchedEntry.pv_no}`);
            console.log(`👤 Supplier: ${matchedEntry.supplier_name}`);
            console.log(`💵 Invoice Total: ${matchedEntry.invoice_total}`);
            console.log(`✅ Sum Paid: ${matchedEntry.sum_paid}`);
            console.log(`📌 Match: ${matchedEntry.match_status ? '✔ ตรงกัน' : '❌ ไม่ตรง'}`);
            console.log('------------------------------');
          }
          return false; // stop loop
        }
      });

      const extra = matchedEntry
        ? [
          // '', // spacer
          matchedEntry.payDate || '',
          matchedEntry.pv_no || '',
          matchedEntry.supplier_name || '',
          matchedEntry.sum_paid || '',
          matchedEntry.difference || '',
          matchedEntry.etc || '',
          matchedEntry.vat_amount || '',
          matchedEntry.invoice_total || '',
          // matchedEntry.paymentCheck || '',
          matchedEntry.paymentMethod || '',
          matchedEntry.match_status ? '✔' : '❌',
        ]
        : new Array(header.cellCount || 18).fill('');

      row.values = [...rowValues, ...extra];
      const baseColor = matchedEntry ? 'C6EFCE' : 'FFC7CE';
      const totalColumns = row.values.length - 1; // เพราะ values[0] = null
      for (let col = 1; col <= totalColumns; col++) {
        row.getCell(col).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: baseColor }
        };
      }


      // ✅ 🟩 Insert new row: ใส่ details ตรงกลางระหว่าง sum_paid กับ match_status
      if (matchedEntry && matchedEntry.details.length > 0) {
        matchedEntry.details.forEach(detail => {
          const rowArr = [
            '', '', '', '', '', // original columns
            '', '', '', '', // จนถึง sum_paid
            detail.ap_bill_no,
            detail.invoice_no,
            detail.amount_paid,
            '', '', '', '', '' // จนถึงท้ายสุด
          ];
          const newRow = ws.insertRow(rowIndex + 1, rowArr);
          newRow.eachCell(cell => {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'E2EFDA' }
            };
          });
          rowIndex++;
        });
      }

      rowIndex++;
    }

    // ✅ STEP 10: เพิ่ม Sheet ใหม่ และย้อมสี invoice ที่พบ/ไม่พบ
    const sourceWorkbook = new ExcelJS.Workbook();
    await sourceWorkbook.xlsx.load(receivematchBuffer);
    const sourceSheet = sourceWorkbook.worksheets[0];

    // สร้าง Sheet ใหม่ใน output workbook
    const ivSheet = bankWorkbook.addWorksheet('Invoice Match Check');

    // Copy header
    const sourceHeader = sourceSheet.getRow(1);
    ivSheet.addRow(sourceHeader.values.slice(1));

    // ดึง invoice_no ที่พบจาก SHEET1
    const matchedInvoiceSet = new Set([...foundInvoiceNos]);

    // ลูป row เพื่อ copy และตรวจสอบว่า invoice_no อยู่ใน matched หรือไม่
    for (let i = 2; i <= sourceSheet.rowCount; i++) {
      const row = sourceSheet.getRow(i);
      const rawValues = row.values.slice(1);

      // ✅ แปลงวันที่
      const values = [...rawValues];
      values[0] = formatDate(rawValues[0]);     // payDate
      values[10] = formatDate(rawValues[10]);   // ap_bill_no

      const invoice_no = values[11]?.toString().trim(); // index 11 = invoice_no
      const newRow = ivSheet.addRow(values);
      const color = matchedInvoiceSet.has(invoice_no) ? 'C6EFCE' : 'FFC7CE';

      const columnCount = values.length;
      for (let col = 1; col <= columnCount; col++) {
        newRow.getCell(col).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: color }
        };
      }

    }
    // STEP 11: สร้าง Summary Sheet แบบใหม่
    const summarySheet = bankWorkbook.addWorksheet('Summary');
    summarySheet.columns = [
      { header: 'รายการ', key: 'label', width: 30 },
      { header: 'จำนวน', key: 'count', width: 20 },
    ];

    // 1. ธนาคารทั้งหมด
    // 1. ธนาคารทั้งหมด: นับเฉพาะ row ที่มีข้อมูลในคอลัมน์ A
    let bankRowCount = 0;
    let matchedBankRows = 0;

    ws.eachRow((row, index) => {
      if (index === 1) return; // ข้าม header
      const bankDate = row.getCell(1).value;
      if (!bankDate) return;   // ข้ามแถวที่ไม่มีวันที่ธนาคาร

      bankRowCount++;

      // ตรวจ match จาก column ท้าย (สมมุติเป็น match_status)
      const matchStatusCell = row.getCell(row.cellCount);
      const val = typeof matchStatusCell.value === 'string' ? matchStatusCell.value.trim() : '';
      if (val === '✔') matchedBankRows++;
    });

    // 3. IV ทั้งหมดจาก source
    const allIVs = new Set();
    for (let i = 2; i <= sourceSheet.rowCount; i++) {
      const row = sourceSheet.getRow(i);
      const invoice_no = row.getCell(12).value?.toString().trim();
      if (invoice_no) allIVs.add(invoice_no);
    }

    // 4. IV ที่ match แล้ว (จาก foundInvoiceNos)
    const matchedIVCount = foundInvoiceNos.size;
    const unmatchedIVCount = allIVs.size - matchedIVCount;

    summarySheet.addRows([
      { label: 'ธนาคารทั้งหมด', count: bankRowCount },
      { label: 'ธนาคารที่ Match', count: matchedBankRows },
      { label: 'ธนาคารที่ ไม่ Match', count: bankRowCount - matchedBankRows },
      { label: 'IV ทั้งหมด', count: allIVs.size },
      { label: 'IV ที่ MATCH', count: matchedIVCount },
      { label: 'IV ที่ไม่Match', count: unmatchedIVCount },
    ]);

    summarySheet.eachRow(row => {
      row.eachCell(cell => {
        cell.font = { bold: true };
      });
    });



    // STEP 12: สร้าง Unmatched Invoices Sheet
    const unmatchedSheet = bankWorkbook.addWorksheet('Unmatched Invoices');
    unmatchedSheet.columns = [
      { header: 'PV No', key: 'pv_no', width: 20 },
      { header: 'Supplier', key: 'supplier_name', width: 30 },
      { header: 'Invoice No', key: 'invoice_no', width: 25 },
      { header: 'Invoice Amount', key: 'amount_paid', width: 15 },
      { header: 'Pay Date', key: 'payDate', width: 15 },
    ];

    grouped.forEach(group => {
      group.details.forEach(detail => {
        if (!foundInvoiceNos.has(detail.invoice_no)) {
          unmatchedSheet.addRow({
            pv_no: group.pv_no,
            supplier_name: group.supplier_name,
            invoice_no: detail.invoice_no,
            amount_paid: detail.amount_paid,
            payDate: group.payDate
          });
        }
      });
    });

    unmatchedSheet.eachRow((row, idx) => {
      const color = idx === 1 ? 'D9D9D9' : 'FFC7CE'; // header grey, rest red
      row.eachCell(cell => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: color }
        };
      });
    });

    // STEP 13: ตรวจสอบ invoice_no ซ้ำจาก sourceSheet
    const duplicateSheet = bankWorkbook.addWorksheet('Duplicate Invoices');
    duplicateSheet.columns = [
      { header: 'Invoice No', key: 'invoice_no', width: 25 },
      { header: 'PV No', key: 'pv_no', width: 20 },
      { header: 'Supplier', key: 'supplier', width: 30 },
      { header: 'Amount', key: 'amount', width: 15 },
      { header: 'Pay Date', key: 'pay_date', width: 15 }
    ];

    const invoiceMap = new Map();

    // เก็บทุก invoice_no ลงใน Map
    for (let i = 2; i <= sourceSheet.rowCount; i++) {
      const row = sourceSheet.getRow(i);
      const invoice_no = row.getCell(12).value?.toString().trim(); // col 12 = invoice_no
      if (!invoice_no) continue;

      const pv_no = row.getCell(2).value?.toString().trim();
      const supplier = row.getCell(3).value?.toString().trim();
      const amount = parseFloat(row.getCell(13).value || 0);
      const pay_date = formatDate(row.getCell(1).value);

      if (!invoiceMap.has(invoice_no)) {
        invoiceMap.set(invoice_no, []);
      }

      invoiceMap.get(invoice_no).push({ invoice_no, pv_no, supplier, amount, pay_date });
    }

    // วนหา invoice_no ที่มีหลายรายการ
    for (const [inv, entries] of invoiceMap.entries()) {
      if (entries.length > 1) {
        entries.forEach(e => {
          duplicateSheet.addRow(e);
        });
      }
    }

    // ย้อมสีแดงทั้งแถว
    duplicateSheet.eachRow((row, idx) => {
      if (idx === 1) return;
      row.eachCell(cell => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFC7CE' } // แดง
        };
      });
    });

    const buffer = await bankWorkbook.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="bank_matched.xlsx"');
    res.send(buffer);
  } catch (err) {
    console.error('❌ match-bank error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

module.exports = router;