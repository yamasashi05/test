// 📁 routes/paymentReconcile.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const ExcelJS = require('exceljs');
const fs = require('fs');
const path = require('path');

// Multer config
const upload = multer({ storage: multer.memoryStorage() });

router.post('/reconcile-uob', upload.fields([
    { name: 'matched_file', maxCount: 1 },
    { name: 'uob_file', maxCount: 1 }
]), async (req, res) => {
    try {
        const matchedBuffer = req.files['matched_file'][0].buffer;
        const uobBuffer = req.files['uob_file'][0].buffer;

        // STEP 1: Read matched_invoice_pv_combined.xlsx and convert to JSON
        const wb = XLSX.read(matchedBuffer, { type: 'buffer' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

        const jsonData = rows.map(row => {
            const item = parseFloat(row['item_amount'] || 0);
            const vat = parseFloat(row['vat_amount'] || 0);
            return {
                ap_bill_no: row['ap_bill_no'],
                invoice: {
                    invoice_no: row['invoice_no'],
                    invoice_date: row['invoice_date'],
                    supplier_name: row['supplier_name'],
                    item_amount: item.toString(),
                    vat_amount: vat.toString()
                },
                pv: {
                    pv_no: row['pv_no'],
                    amount_paid: parseFloat(row['amount_paid'] || 0),
                    total_amount: parseFloat(row['pv_total_amount'] || 0)
                },
                match_amount: row['match_amount'] === '✔',
                total_amount: parseFloat(row['pv_total_amount'] || 0),
                warning: row['warning'] || ''
            };
        });

        const matchMap = new Map();
        jsonData.forEach(entry => {
            const amountPaid = parseFloat(entry.pv?.amount_paid || 0);
            const totalAmount = parseFloat(entry.total_amount || 0);

            const addToMap = (val) => {
                const key = val.toFixed(2);
                if (!matchMap.has(key)) matchMap.set(key, []);
                matchMap.get(key).push(entry);
            };

            if (!isNaN(amountPaid)) addToMap(amountPaid);
            if (!isNaN(totalAmount) && totalAmount !== amountPaid) addToMap(totalAmount);
        });

        // STEP 2: Read UOB.xlsx and match
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(uobBuffer);
        const wsUOB = workbook.worksheets[0];

        const jsonFields = ['supplier_name', 'ap_bill_no', 'invoice_no', 'pv_no', 'amount_paid', 'total_amount', 'match_amount', 'warning'];
        const header = wsUOB.getRow(1);
        const originalHeader = header.values.slice(1);
        header.values = [...originalHeader, ...jsonFields];
        header.font = { bold: true };

        for (let i = wsUOB.rowCount; i >= 2; i--) {
            const row = wsUOB.getRow(i);
            const currentValues = row.values.slice(1);
            let matchedEntry = null;

            row.eachCell(cell => {
                const num = parseFloat(cell.value);
                if (!isNaN(num)) {
                    const key = num.toFixed(2);
                    if (matchMap.has(key)) {
                        matchedEntry = matchMap.get(key)[0];
                    }
                }
            });

            const jsonExtra = matchedEntry ? [
                matchedEntry.invoice?.supplier_name || '',
                matchedEntry.ap_bill_no,
                matchedEntry.invoice?.invoice_no,
                matchedEntry.pv?.pv_no,
                matchedEntry.pv?.amount_paid,
                matchedEntry.total_amount,
                matchedEntry.match_amount ? '✔' : '❌',
                matchedEntry.warning || '',
            ] : ['', '', '', '', '', '', '', ''];

            row.values = [...currentValues, ...jsonExtra];

            const color = matchedEntry ? 'C6EFCE' : 'FFC7CE';
            for (let col = 1; col <= row.cellCount; col++) {
                row.getCell(col).fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: color }
                };
            }

            if (matchedEntry?.pv?.pv_no) {
                const others = jsonData.filter(e =>
                    e.pv?.pv_no === matchedEntry.pv?.pv_no &&
                    e.invoice?.invoice_no !== matchedEntry.invoice?.invoice_no
                );

                others.forEach(e => {
                    const newRow = wsUOB.insertRow(i + 1, [
                        '', '', '', '', '', '', '',
                        e.invoice?.supplier_name || '',
                        e.ap_bill_no,
                        e.invoice?.invoice_no,
                        e.pv?.pv_no,
                        e.pv?.amount_paid,
                        e.total_amount,
                        e.match_amount ? '✔' : '❌',
                        e.warning || '',
                    ]);

                    for (let col = 1; col <= newRow.cellCount; col++) {
                        newRow.getCell(col).fill = {
                            type: 'pattern',
                            pattern: 'solid',
                            fgColor: { argb: 'C6EFCE' }
                        };
                    }
                });
            }
        }
          // ✅ STEP 3: สร้าง Sheet ใหม่เพื่อตรวจสอบ invoice_no
        const invoiceSheet = workbook.addWorksheet('Invoice Match Check');

        // เขียน header จาก keys ของ row แรก
        const invoiceHeaders = Object.keys(rows[0]);
        invoiceSheet.addRow(invoiceHeaders).font = { bold: true };

        // ดึง invoice_no จาก UOB ทุกแถว (แปลงเป็น Set เพื่อลดเวลาเช็ค)
        const uobInvoiceNos = new Set();
        wsUOB.eachRow((row, rowNum) => {
            if (rowNum === 1) return; // ข้าม header
            row.eachCell(cell => {
                const val = (cell.value || '').toString();
                if (/^IV\d+/.test(val)) uobInvoiceNos.add(val.trim());
            });
        });

        // เติมข้อมูลจาก matchedPath
        rows.forEach(row => {
            const invoiceNo = row['invoice_no']?.toString().trim() || '';
            const isFound = uobInvoiceNos.has(invoiceNo);
            const newRow = invoiceSheet.addRow(invoiceHeaders.map(h => row[h]));

            const fillColor = isFound ? 'C6EFCE' : 'FFC7CE';
            newRow.eachCell(cell => {
                cell.fill = {
                    type: 'pattern',
                    pattern: 'solid',
                    fgColor: { argb: fillColor }
                };
            });
        });
        // ✅ STEP 4: Summary Sheet
        const summarySheet = workbook.addWorksheet('Summary');

        const allInvoiceNos = rows.map(r => r['invoice_no']?.toString().trim()).filter(Boolean);
        const uniqueInvoiceNos = [...new Set(allInvoiceNos)];
        const matchedInvoiceNos = uniqueInvoiceNos.filter(inv => uobInvoiceNos.has(inv));
        const unmatchedInvoiceNos = uniqueInvoiceNos.filter(inv => !uobInvoiceNos.has(inv));

        summarySheet.addRow(['📊 รายงานสรุป']).font = { bold: true };
        summarySheet.addRow(['Invoice ทั้งหมด', uniqueInvoiceNos.length]);
        summarySheet.addRow(['✔ พบใน UOB', matchedInvoiceNos.length]);
        summarySheet.addRow(['❌ ไม่พบใน UOB', unmatchedInvoiceNos.length]);

        // ✅ STEP 5: Unmatched Invoices Sheet
        const unmatchedSheet = workbook.addWorksheet('Unmatched Invoices');
        unmatchedSheet.addRow(invoiceHeaders).font = { bold: true };

        rows.forEach(row => {
            const invoiceNo = row['invoice_no']?.toString().trim() || '';
            if (!uobInvoiceNos.has(invoiceNo)) {
                const newRow = unmatchedSheet.addRow(invoiceHeaders.map(h => row[h]));
                newRow.eachCell(cell => {
                    cell.fill = {
                        type: 'pattern',
                        pattern: 'solid',
                        fgColor: { argb: 'FFC7CE' } // แดง
                    };
                });
            }
        });

        // ✅ STEP 6: Duplicate Invoices Sheet
        const duplicateSheet = workbook.addWorksheet('Duplicate Invoices');
        duplicateSheet.addRow(invoiceHeaders).font = { bold: true };

        const invoiceCountMap = {};
        allInvoiceNos.forEach(inv => {
            invoiceCountMap[inv] = (invoiceCountMap[inv] || 0) + 1;
        });

        const duplicates = Object.entries(invoiceCountMap)
            .filter(([_, count]) => count > 1)
            .map(([inv]) => inv);

        rows.forEach(row => {
            const invoiceNo = row['invoice_no']?.toString().trim() || '';
            if (duplicates.includes(invoiceNo)) {
                const newRow = duplicateSheet.addRow(invoiceHeaders.map(h => row[h]));
                newRow.eachCell(cell => {
                    cell.fill = {
                        type: 'pattern',
                        pattern: 'solid',
                        fgColor: { argb: 'FFF3CD' } // เหลืองอ่อน
                    };
                });
            }
        });


        const buffer = await workbook.xlsx.writeBuffer();
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="UOB_matched_colored.xlsx"');
        res.send(buffer);

        fs.unlinkSync(matchedPath);
        fs.unlinkSync(uobPath);

    } catch (err) {
        console.error('❌ ERROR:', err);
        res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
    }
});

module.exports = router;
