import React, { useState } from 'react';
import { Modal, Button, Form } from 'react-bootstrap';
import axios from 'axios';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

function ExportModal({ show, onClose, quotationIds }) {
    const [fields, setFields] = useState([
        { name: 'id', label: 'ID', checked: true },
        { name: 'company_id', label: 'Company ID', checked: true },
        { name: 'team_id', label: 'Team ID', checked: true },
        { name: 'quotation_no', label: 'เลขที่ใบเสนอราคา', checked: true },
        { name: 'quotation_date', label: 'วันที่', checked: true },
        { name: 'status', label: 'สถานะ', checked: true },
        { name: 'invoice_ref', label: 'ใบแจ้งหนี้/ส่งของ', checked: true },
        { name: 'receipt_refs', label: 'เลขที่ใบเสร็จรับเงิน', checked: true },
        { name: 'customer_name', label: 'ชื่อลูกค้า', checked: true },
        { name: 'customer_tax_id', label: 'เลขประจำตัวผู้เสียภาษี', checked: true },
        { name: 'customer_address', label: 'ที่อยู่ลูกค้า', checked: true },
        { name: 'contact_name', label: 'ผู้ติดต่อ', checked: true },
        { name: 'contact_phone', label: 'เบอร์โทร', checked: true },
        { name: 'project_name', label: 'ชื่อโปรเจกต์', checked: true },
        { name: 'sales_channel', label: 'ช่องทางขาย', checked: true },
        { name: 'sales_person', label: 'ผู้เสนอขาย', checked: true },
        { name: 'subtotal', label: 'ยอดก่อนส่วนลด', checked: true },
        { name: 'discount', label: 'ส่วนลด', checked: true },
        { name: 'vat', label: 'ภาษี', checked: true },
        { name: 'total', label: 'ยอดรวม', checked: true },
        { name: 'withholding_percent', label: 'หัก ณ ที่จ่าย (%)', checked: true },
        { name: 'withholding_amount', label: 'หัก ณ ที่จ่าย (บาท)', checked: true },
        { name: 'notes', label: 'หมายเหตุ', checked: true },
        { name: 'created_by', label: 'ผู้สร้าง', checked: true },
        { name: 'created_at', label: 'สร้างเมื่อ', checked: true },
        { name: 'updated_at', label: 'อัปเดตเมื่อ', checked: true },
    ]);

    const toggleCheck = (index) => {
        const newFields = [...fields];
        newFields[index].checked = !newFields[index].checked;
        setFields(newFields);
    };

    const PEAK = {
        font: { name: 'Calibri', size: 11 },
        headerFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD3D3D3' } },
        headerFont: { name: 'Calibri', size: 12, bold: true },
        borderMedium: {
            top: { style: 'medium' },
            left: { style: 'medium' },
            bottom: { style: 'medium' },
            right: { style: 'medium' },
        },
        borderVerticalMedium: {
            left: { style: 'medium' },
            right: { style: 'medium' },
        },
        headerAlignment: { vertical: 'middle', horizontal: 'center', wrapText: true },

        textLeft: { vertical: 'top', horizontal: 'left', wrapText: true },
        textCenter: { vertical: 'top', horizontal: 'center', wrapText: true },
        textRight: { vertical: 'top', horizontal: 'right', wrapText: true },

        accountingFmt: '_(* #,##0.00_);_(* (#,##0.00);_(* "-"??_);_(@_)',
        percentFmt: '0.00%',
        dateFmt: 'dd/mm/yyyy',
        dateTimeFmt: 'dd/mm/yyyy hh:mm:ss',
    };

    const safeParseDate = (v) => {
        if (!v) return null;
        if (v instanceof Date) return v;
        const d = new Date(v);
        if (!Number.isNaN(d.getTime())) return d;
        return null;
    };

    const setDefaultSheetFont = (ws) => {
        ws.eachRow((row) => {
            row.eachCell((cell) => {
                if (!cell.font) cell.font = PEAK.font;
            });
        });
    };

    const autoWidthColumns = (ws, min = 12, max = 50, padding = 3) => {
        ws.columns.forEach((col) => {
            let longest = 0;
            col.eachCell({ includeEmpty: true }, (cell) => {
                const val = cell.value;
                const text =
                    val == null
                        ? ''
                        : typeof val === 'object' && val.richText
                            ? val.richText.map((t) => t.text).join('')
                            : typeof val === 'object' && val.text
                                ? val.text
                                : String(val);

                longest = Math.max(longest, text.length);
            });
            col.width = Math.min(max, Math.max(min, longest + padding));
        });
    };

    const applyPeakHeaderRow = (ws, headerRowNumber = 1) => {
        const headerRow = ws.getRow(headerRowNumber);
        headerRow.height = 35;

        headerRow.eachCell({ includeEmpty: true }, (cell) => {
            cell.font = { ...PEAK.headerFont, size: 10 };
            cell.fill = PEAK.headerFill;
            cell.alignment = { ...PEAK.headerAlignment, wrapText: true };
            cell.border = PEAK.borderMedium;
        });
    };

    const applyPeakTableBorders = (ws, headerRowNumber = 1) => {
        const lastRow = ws.rowCount;
        const lastCol = ws.columnCount;

        for (let r = headerRowNumber + 1; r <= lastRow; r++) {
            const row = ws.getRow(r);
            row.eachCell({ includeEmpty: true }, (cell) => {
                cell.border = { ...(cell.border || {}), ...PEAK.borderVerticalMedium };
            });
            row.getCell(1).border = { ...(row.getCell(1).border || {}), left: { style: 'medium' } };
            row.getCell(lastCol).border = { ...(row.getCell(lastCol).border || {}), right: { style: 'medium' } };
        }

        if (lastRow >= headerRowNumber + 1) {
            const bottomRow = ws.getRow(lastRow);
            bottomRow.eachCell({ includeEmpty: true }, (cell) => {
                cell.border = { ...(cell.border || {}), bottom: { style: 'medium' }, left: { style: 'medium' }, right: { style: 'medium' } };
            });
        }
    };

    const applyFreezeAndFilter = (ws, headerRowNumber = 1) => {
        ws.views = [
            {
                state: 'frozen',
                ySplit: headerRowNumber,
                showGridLines: false,
            },
        ];

        const lastCol = ws.columnCount;
        if (lastCol >= 1) {
            ws.autoFilter = {
                from: { row: headerRowNumber, column: 1 },
                to: { row: headerRowNumber, column: lastCol },
            };
        }
    };

    const forceSingleLineDataRows = (ws, headerRowNumber = 1, rowHeight = 18) => {
        for (let r = headerRowNumber + 1; r <= ws.rowCount; r++) {
            const row = ws.getRow(r);
            row.height = null;
            row.eachCell({ includeEmpty: true }, (cell) => {
                const prev = cell.alignment || {};
                cell.alignment = { ...prev, wrapText: true };
            });
        }
    };

    const applyFormatsByKey = (ws, keyToColIndex, options = {}) => {
        const {
            moneyKeys = [],
            percentKeys = [],
            dateKeys = [],
            dateTimeKeys = [],
            centerKeys = [],
            rightKeys = [],
            leftKeys = [],
        } = options;

        const lastRow = ws.rowCount;

        for (let r = 2; r <= lastRow; r++) {
            const row = ws.getRow(r);

            row.eachCell({ includeEmpty: true }, (cell) => {
                cell.font = PEAK.font;
                cell.alignment = { ...PEAK.textLeft };
            });

            moneyKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                const cell = row.getCell(c);
                if (cell.value !== null && cell.value !== '' && typeof cell.value !== 'number') {
                    const n = Number(String(cell.value).replace(/,/g, ''));
                    if (!Number.isNaN(n)) cell.value = n;
                }
                cell.numFmt = PEAK.accountingFmt;
                cell.alignment = { ...PEAK.textRight };
            });

            percentKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                const cell = row.getCell(c);
                if (cell.value !== null && cell.value !== '' && typeof cell.value === 'number') {
                    if (cell.value > 1) cell.value = cell.value / 100;
                } else if (cell.value !== null && cell.value !== '') {
                    const n = Number(String(cell.value).replace(/%/g, '').replace(/,/g, ''));
                    if (!Number.isNaN(n)) cell.value = n > 1 ? n / 100 : n;
                }
                cell.numFmt = PEAK.percentFmt;
                cell.alignment = { ...PEAK.textRight };
            });

            dateKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                const cell = row.getCell(c);
                const d = safeParseDate(cell.value);
                if (d) {
                    cell.value = d;
                    cell.numFmt = PEAK.dateFmt;
                }
                cell.alignment = { ...PEAK.textCenter };
            });

            dateTimeKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                const cell = row.getCell(c);
                const d = safeParseDate(cell.value);
                if (d) {
                    cell.value = d;
                    cell.numFmt = PEAK.dateTimeFmt;
                }
                cell.alignment = { ...PEAK.textCenter };
            });

            centerKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                row.getCell(c).alignment = { ...PEAK.textCenter };
            });

            rightKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                row.getCell(c).alignment = { ...PEAK.textRight };
            });

            leftKeys.forEach((k) => {
                const c = keyToColIndex[k];
                if (!c) return;
                row.getCell(c).alignment = { ...PEAK.textLeft };
            });
        }
    };

    const groupBy = (arr, key) => {
        return Object.values(
            arr.reduce((acc, curr) => {
                acc[curr[key]] = acc[curr[key]] || [];
                acc[curr[key]].push(curr);
                return acc;
            }, {})
        );
    };

    const handleExport = async () => {
        const selected = fields.filter((f) => f.checked);
        const selectedFieldNames = selected.map((f) => f.name);
        if (selectedFieldNames.length === 0 || quotationIds.length === 0) return;

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/quotations/export-details`,
                { ids: quotationIds },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const data = res.data;
            const workbook = new ExcelJS.Workbook();

            const quoteSheet = workbook.addWorksheet('Quotations', {
                properties: { defaultRowHeight: 18 },
                pageSetup: { fitToPage: true, fitToWidth: 1 },
            });

            quoteSheet.columns = selected.map((f) => ({
                header: f.label,
                key: f.name,
            }));

            const grouped = groupBy(data, 'quotation_id');
            grouped.forEach((group) => {
                const q = group[0];
                const row = {};
                selectedFieldNames.forEach((f) => {
                    row[f] = q[f] ?? '';
                });
                quoteSheet.addRow(row);
            });

            const quoteKeyToColIndex = {};
            quoteSheet.columns.forEach((col, idx) => {
                quoteKeyToColIndex[col.key] = idx + 1;
            });

            applyPeakHeaderRow(quoteSheet, 1);
            applyFreezeAndFilter(quoteSheet, 1);

            applyFormatsByKey(quoteSheet, quoteKeyToColIndex, {
                moneyKeys: ['subtotal', 'discount', 'vat', 'total', 'withholding_amount'],
                percentKeys: ['withholding_percent'],
                dateKeys: ['quotation_date'],
                dateTimeKeys: ['created_at', 'updated_at'],
                centerKeys: ['status', 'invoice_ref', 'receipt_refs', 'customer_tax_id', 'contact_phone'],
                leftKeys: ['customer_address', 'notes', 'customer_name', 'project_name'],
            });

            forceSingleLineDataRows(quoteSheet, 1, 18);

            applyPeakTableBorders(quoteSheet, 1);
            setDefaultSheetFont(quoteSheet);
            autoWidthColumns(quoteSheet, 10, 90, 2);

            const itemSheet = workbook.addWorksheet('Items', {
                properties: { defaultRowHeight: 18 },
                pageSetup: { fitToPage: true, fitToWidth: 1 },
            });

            itemSheet.columns = [
                { header: 'ID', key: 'item_id' },
                { header: 'Quotation ID', key: 'quotation_id' },
                { header: 'เลขที่ใบเสนอราคา', key: 'quotation_no' },
                { header: 'รหัสสินค้า', key: 'product_code' },
                { header: 'รายละเอียด', key: 'description' },
                { header: 'จำนวน', key: 'quantity' },
                { header: 'ราคาต่อหน่วย', key: 'unit_price' },
                { header: 'รวม', key: 'item_total' },
                { header: 'หมายเหตุ', key: 'remark' },
            ];

            data.forEach((d) => {
                if (d.product_code || d.description) {
                    itemSheet.addRow({
                        item_id: d.item_id,
                        quotation_id: d.id,
                        quotation_no: d.quotation_no,
                        product_code: d.product_code,
                        description: d.description,
                        quantity: d.quantity,
                        unit_price: d.unit_price,
                        item_total: (d.quantity || 0) * (d.unit_price || 0),
                        remark: d.remark || '',
                    });
                }
            });

            const itemKeyToColIndex = {};
            itemSheet.columns.forEach((col, idx) => {
                itemKeyToColIndex[col.key] = idx + 1;
            });

            applyPeakHeaderRow(itemSheet, 1);
            applyFreezeAndFilter(itemSheet, 1);

            applyFormatsByKey(itemSheet, itemKeyToColIndex, {
                moneyKeys: ['unit_price', 'item_total'],
                centerKeys: ['product_code', 'quotation_no'],
                rightKeys: ['quantity'],
                leftKeys: ['description', 'remark'],
            });

            forceSingleLineDataRows(itemSheet, 1, 18);

            applyPeakTableBorders(itemSheet, 1);
            setDefaultSheetFont(itemSheet);
            autoWidthColumns(itemSheet, 10, 90, 2);

            const buffer = await workbook.xlsx.writeBuffer();
            saveAs(new Blob([buffer]), 'quotation_export.xlsx');
            onClose();
        } catch (err) {
            console.error('❌ Export error:', err);
        }
    };

    return (
        <Modal show={show} onHide={onClose}>
            <Modal.Header closeButton>
                <Modal.Title>📤 Export ใบเสนอราคาที่เลือก</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <p>✅ เลือกฟิลด์ที่ต้องการนำออก:</p>
                {fields.map((field, i) => (
                    <Form.Check
                        key={field.name}
                        type="checkbox"
                        label={field.label}
                        checked={field.checked}
                        onChange={() => toggleCheck(i)}
                    />
                ))}
            </Modal.Body>
            <Modal.Footer>
                <Button variant="secondary" onClick={onClose}>
                    ยกเลิก
                </Button>
                <Button variant="primary" onClick={handleExport}>
                    📥 ดาวน์โหลด Excel
                </Button>
            </Modal.Footer>
        </Modal>
    );
}

export default ExportModal;
