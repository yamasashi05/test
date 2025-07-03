const express = require('express');
const router = express.Router();
const db = require('../db');
const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');

router.post('/export-custom-rent', async (req, res) => {
    try {
        const { ids } = req.body;

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({ error: 'No IDs provided for export' });
        }

        const placeholders = ids.map(() => '?').join(',');
        const [invoices] = await db.promise().query(
            `SELECT * FROM ocr_invoices WHERE id IN (${placeholders}) ORDER BY invoice_date`,
            ids
        );
        const [items] = await db.promise().query(
            `SELECT * FROM ocr_invoice_items WHERE invoice_id IN (${placeholders})`,
            ids
        );

        const data = [];
        const header = [
            'ลำดับ', 'วันที่', 'เล่มที่', 'ผู้เช่า', 'ห้องเลขที่', 'TAXID', 'HQ/BR.',
            'ค่าเช่าเฟอร์นิเจอร์ / เดือน', 'ค่าน้ำประปา / Water', 'ค่าไฟฟ้า / Electricity',
            'ค่าโทรศัพท์ / Telephone', 'ค่าบำรุงรักษาและค่าบริการ / Maintenance',
            'ค่าใช้จ่ายอื่น ๆ / Others', 'รวม', 'VAT 7%', 'ค่าเช่าห้อง / Rent as of เดือน', 'รวมสุทธิ'
        ];
        data.push(header); 

        const rows = [];

        invoices.forEach((inv, index) => {
            const rowIdx = index + 2;

            const invItems = items.filter(i => i.invoice_id === inv.id);
            const getItem = (no) => {
                const f = invItems.find(i => Number(i.item_no) === no); // 🔄 แปลงเป็นตัวเลขก่อน
                return f ? parseFloat(f.item_total_cost || 0) : 0;
            };
            // console.log('🧾 Invoice ID:', inv.id);
            // console.log('🔍 Invoice Items:', invItems);


            const furniture = getItem(1);
            const water = getItem(2);
            const electric = getItem(3);
            const phone = getItem(4);
            const maintenance = getItem(5);
            const others = getItem(6);
            const vat = parseFloat(inv.vat || 0);
            const rentMain = getItem(7);

            const sumFormula = `=SUM(H${rowIdx}:M${rowIdx})`; // รวม H ถึง N (รวม item_no 7)
            const totalWithVatFormula = `=N${rowIdx}+P${rowIdx}`; // รวม + VAT


            rows.push([
                index + 1,
                inv.invoice_date,
                `${inv.invoice_book || ''}/${inv.invoice_id || ''}`, // 👈 แก้ตรงนี้
                inv.customer_name,
                '', // (ถ้าต้องการเก็บไว้ด้วย แยก column ใหม่)
                inv.customer_tax_id,
                '',
                furniture,
                water,
                electric,
                phone,
                maintenance,
                others,
                { f: sumFormula },
                vat,
                rentMain,
                { f: totalWithVatFormula }
            ]);

        });

        const ws = xlsx.utils.aoa_to_sheet(data.concat(rows));
        const wb = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(wb, ws, 'RentReport');

        const filename = path.join(__dirname, '../rent_export.xlsx');
        xlsx.writeFile(wb, filename);

        res.download(filename, 'rent_export.xlsx', () => {
            try {
                fs.unlinkSync(filename);
            } catch (e) {
                console.warn('⚠️ ไม่สามารถลบไฟล์ได้:', e.message);
            }
        });

    } catch (err) {
        console.error('❌ Export custom rent failed:', err);
        res.status(500).json({ error: 'Export failed' });
    }
});

module.exports = router;
