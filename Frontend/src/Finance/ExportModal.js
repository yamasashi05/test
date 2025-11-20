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
        // { name: 'customer_tax_id', label: 'เลขประจำตัวผู้เสียภาษี', checked: true },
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

    const handleExport = async () => {
        const selectedFields = fields.filter(f => f.checked).map(f => f.name);
        if (selectedFields.length === 0 || quotationIds.length === 0) return;

        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/quotations/export-details`,
                { ids: quotationIds },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const data = res.data;

            const workbook = new ExcelJS.Workbook();

            // Sheet 1: Quotations
            const quoteSheet = workbook.addWorksheet('Quotations');
            quoteSheet.columns = selectedFields.map(f => ({
                header: f,
                key: f,
            }));

            const grouped = groupBy(data, 'quotation_id'); // ✅ ถูกต้อง
            grouped.forEach(group => {
                const q = group[0];
                const row = {};
                selectedFields.forEach(f => {
                    row[f] = q[f] || '';
                });
                quoteSheet.addRow(row);
            });


            // Sheet 2: Items
            const itemSheet = workbook.addWorksheet('Items');
            itemSheet.columns = [
                { header: 'id', key: 'item_id' },
                { header: 'quotation_id', key: 'quotation_id' },
                { header: 'quotation_no', key: 'quotation_no' },
                { header: 'product_code', key: 'product_code' },
                { header: 'description', key: 'description' },
                { header: 'quantity', key: 'quantity' },
                { header: 'unit_price', key: 'unit_price' },
                { header: 'total', key: 'item_total' }, // คำนวณเอง
                { header: 'remark', key: 'remark' },
            ];

            data.forEach(d => {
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


            const buffer = await workbook.xlsx.writeBuffer();
            saveAs(new Blob([buffer]), 'quotation_export.xlsx');
            onClose();
        } catch (err) {
            console.error('❌ Export error:', err);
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
                <Button variant="secondary" onClick={onClose}>ยกเลิก</Button>
                <Button variant="primary" onClick={handleExport}>📥 ดาวน์โหลด Excel</Button>
            </Modal.Footer>
        </Modal>
    );
}

export default ExportModal;
