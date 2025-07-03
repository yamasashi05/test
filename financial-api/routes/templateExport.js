const ExcelJS = require('exceljs');
const path = require('path');
const db = require('../db');
const express = require('express');
const router = express.Router();

function formatThaiDate(inputDate) {
    if (!inputDate) return '';

    const monthMap = {
        'มกราคม': '01', 'ม.ค.': '01',
        'กุมภาพันธ์': '02', 'ก.พ.': '02',
        'มีนาคม': '03', 'มี.ค.': '03',
        'เมษายน': '04', 'เม.ย.': '04',
        'พฤษภาคม': '05', 'พ.ค.': '05',
        'มิถุนายน': '06', 'มิ.ย.': '06',
        'กรกฎาคม': '07', 'ก.ค.': '07',
        'สิงหาคม': '08', 'ส.ค.': '08',
        'กันยายน': '09', 'ก.ย.': '09',
        'ตุลาคม': '10', 'ต.ค.': '10',
        'พฤศจิกายน': '11', 'พ.ย.': '11',
        'ธันวาคม': '12', 'ธ.ค.': '12'
    };

    const normalized = inputDate.trim();

    // dd/mm/yyyy หรือ dd-mm-yyyy หรือ dd/mm/yy
    const matchDMY = normalized.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if (matchDMY) {
        let [_, d, m, y] = matchDMY;
        if (y.length === 2) y = parseInt(y) > 70 ? '25' + y : '20' + y;
        const thaiYear = parseInt(y) < 2500 ? parseInt(y) + 543 : parseInt(y);
        return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${thaiYear}`;
    }

    // 28 เม.ย. 2568
    const parts = normalized.split(/\s+/);
    if (parts.length === 3) {
        let [day, monthText, year] = parts;
        const month = monthMap[monthText] || '00';
        return `${day.padStart(2, '0')}/${month}/${year}`;
    }

    return inputDate;
}

function parseThaiDate(str) {
    if (!str) return new Date('1900-01-01');
    const parts = str.trim().split('/');
    if (parts.length !== 3) return new Date('1900-01-01');
    const day = parseInt(parts[0]);
    const month = parseInt(parts[1]) - 1;
    let year = parseInt(parts[2]);
    if (year > 2400) year -= 543;
    return new Date(year, month, day);
}

router.post('/export-tax-invoice', async (req, res) => {
    try {
        const { ids } = req.body;
        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'No IDs provided' });
        }

        const placeholders = ids.map(() => '?').join(',');
        const [invoices] = await db.promise().query(
            `SELECT * FROM ocr_invoices WHERE id IN (${placeholders})`, ids
        );

        // ✨ Normalize และ parse ก่อนเรียง
        invoices.forEach(inv => {
            inv.invoice_date_formatted = formatThaiDate(inv.invoice_date);
            inv.date_obj = parseThaiDate(inv.invoice_date_formatted);
        });

        invoices.sort((a, b) => a.date_obj - b.date_obj);

        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.readFile(path.join(__dirname, '../template/TaxInvoice.xlsx'));
        const sheet = workbook.getWorksheet(1);

        const startRow = 8;
        invoices.forEach((inv, i) => {
            const row = sheet.getRow(startRow + i);
            row.getCell('C').value = inv.invoice_date_formatted;
            row.getCell('D').value = `${inv.invoice_book || ''} / ${inv.invoice_id || ''}`;
            row.getCell('E').value = inv.issuer_name;
            row.getCell('F').value = inv.issuer_tax_id;
            row.getCell('H').value = parseFloat(inv.total_cost_after_discount || 0);
            row.getCell('I').value = parseFloat(inv.vat || 0);

            const currentRow = startRow + i;
            row.getCell('J').value = { formula: `H${currentRow}+I${currentRow}` };
            row.commit();
        });

        const endRow = startRow + invoices.length;
        const sumRow = sheet.getRow(endRow);
        sumRow.getCell('A').value = 'รวมทั้งสิ้น';
        sumRow.getCell('H').value = { formula: `SUM(H${startRow}:H${endRow - 1})` };
        sumRow.getCell('I').value = { formula: `SUM(I${startRow}:I${endRow - 1})` };
        sumRow.getCell('J').value = { formula: `H${endRow} + I${endRow}` };
        sumRow.commit();

        const buffer = await workbook.xlsx.writeBuffer();
        res.setHeader('Content-Disposition', 'attachment; filename="TaxInvoice_Rungarun.xlsx"');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buffer);

    } catch (err) {
        console.error('❌ Export TaxInvoice Error:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;
