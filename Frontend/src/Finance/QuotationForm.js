// QuotationForm.js
import React, { useState, useEffect } from 'react';
import {
    Card, Table, Button, FloatingLabel, Row, Col, Form, InputGroup, Alert, Spinner
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import socket from '../socket';
import dayjs from 'dayjs';
import Select from 'react-select';
import CreatableSelect from 'react-select/creatable';

// --- Constants (ย้ายมาจาก ItemListModal) ---
const whtModes = [
    { value: 'none', label: 'ไม่มี' },
    { value: 'percent', label: '%' },
    { value: 'amount', label: 'จำนวนเงิน' }
];
const baseVatRates = ['0', '7'];

// โครงสร้างสินค้าเปล่า
const blankItem = {
    product_code: '',
    description: '',
    quantity: 1,
    unit_price: 0,
    item_discount: 0,
    item_wht_mode: 'none',
    item_wht_value: 0,
    item_vat_percent: 7,
    remark: ''
};

const isDescriptionRow = (item = {}) => {
    const normalizeText = (val) =>
        typeof val === 'string' ? val.trim().toLowerCase() : '';

    const flag = item?.is_description_only;
    const normalizedFlag = normalizeText(flag);
    if (
        flag === true ||
        flag === 1 ||
        normalizedFlag === '1' ||
        normalizedFlag === 'true'
    ) {
        return true;
    }

    const typeFields = [
        normalizeText(item?.item_type),
        normalizeText(item?.type),
        normalizeText(item?.line_type),
        normalizeText(item?.lineType),
    ];
    if (typeFields.some((t) => ['description', 'description-only', 'description_only', 'desc'].includes(t))) {
        return true;
    }

    const hasProductCode = Boolean(item?.product_code);
    const qty = Number(item?.quantity) || 0;
    const price = Number(item?.unit_price) || 0;
    const amount = qty * price;
    const hasVat = Number(item?.item_vat_percent) > 0;
    const hasWht = Number(item?.item_wht_value) > 0;
    const hasDiscount = Number(item?.item_discount) > 0;

    return !hasProductCode && amount === 0 && !hasVat && !hasWht && !hasDiscount;
};

const normalizeItem = (item = {}) => {
    const normalizedVatPercent = Number.isFinite(Number(item?.item_vat_percent))
        ? Number(item.item_vat_percent)
        : blankItem.item_vat_percent;

    return {
        ...blankItem,
        ...item,
        item_vat_percent: normalizedVatPercent,
        is_description_only: isDescriptionRow(item),
    };
};

function formatCustomerName(customer) {
    if (!customer) return '';
    switch (customer.business_type) {
        case 'บริษัทจำกัด':
            return `บริษัท ${customer.name} จำกัด`;
        case 'ห้างหุ้นส่วนจำกัด':
            return `ห้างหุ้นส่วนจำกัด ${customer.name}`;
        case 'สมาคม':
            return `สมาคม ${customer.name}`;
        case 'มูลนิธิ':
            return `มูลนิธิ ${customer.name}`;
        case 'บุคคลธรรมดา':
            return `${customer.prefix || ''} ${customer.name || ''} ${customer.surname || ''}`.replace(/\s+/g, ' ').trim();
        case 'บริษัทมหาชนจำกัด':
            return `บริษัท ${customer.name} จำกัด(มหาชน)`;
        default:
            return customer.name || '';
    }
}

export default function QuotationForm({
    quotation = null,
    onClose,
    onSubmit,
    companyId,
    teamId,
    created_by_username
}) {
    const isEdit = !!quotation;
    const [form, setForm] = useState({
        quotation_date: '',
        expire_date: '',
        customer_name: '',
        customer_id: null,
        customer_tax_id: '',
        customer_address: '',
        project_name: '',
        notes: '',
        items: [{ ...blankItem }],
        discount: 0,
    });

    const [accounts, setAccounts] = useState([]);
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [apiError, setApiError] = useState('');

    // เตรียม Options สำหรับ VAT Select (รวมค่าที่มีอยู่ในรายการ เพื่อให้ dropdown แสดงค่าที่เคยเลือกไว้)
    const vatRates = Array.from(new Set([
        ...baseVatRates,
        ...form.items.map(it => String(it?.item_vat_percent ?? blankItem.item_vat_percent))
    ])).map(value => ({ value, label: value }));

    // โหลดบัญชี/สินค้า
    useEffect(() => {
        const fetchAccounts = async () => {
            try {
                const res = await axios.get(
                    `${process.env.REACT_APP_API_URL}/api/chart-of-accounts-sub`,
                    { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
                );
                setAccounts(res.data || []);
            } catch (err) {
                Swal.fire('โหลดบัญชี/สินค้าไม่สำเร็จ', '', 'error');
            }
        };
        fetchAccounts();
    }, []);

    // โหลดลูกค้า
    useEffect(() => {
        const fetchCustomers = async () => {
            try {
                const res = await axios.get(
                    `${process.env.REACT_APP_API_URL}/api/customers`,
                    { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
                );
                setCustomers(res.data || []);
            } catch (err) {
                Swal.fire('โหลดข้อมูลลูกค้าไม่สำเร็จ', '', 'error');
            }
        };
        fetchCustomers();
    }, []);

    // โหลดใบเสนอราคาเดิม
    useEffect(() => {
        if (quotation) {
            setForm(f => ({
                ...f,
                ...quotation,
                quotation_date: quotation.quotation_date ? dayjs(quotation.quotation_date).format('YYYY-MM-DD') : '',
                expire_date: quotation.expire_date ? dayjs(quotation.expire_date).format('YYYY-MM-DD') : '',
                customer_id: quotation.customer_id || null,
                items: (quotation.items && quotation.items.length > 0)
                    ? quotation.items.map(normalizeItem)
                    : [{ ...blankItem }],
            }));
        }
    }, [quotation]);

    // --- INLINE EDITING HANDLERS ---

    const handleItemChange = (idx, field, value) => {
        setForm(prev => {
            const newItems = [...prev.items];
            newItems[idx] = { ...newItems[idx], [field]: value };
            return { ...prev, items: newItems };
        });
    };

    const handleAccountSelect = (idx, option) => {
        setForm(prev => {
            const newItems = [...prev.items];
            const currentItem = newItems[idx];

            newItems[idx] = {
                ...currentItem,
                product_code: option.value,
                // ถ้า Description ว่าง หรือเหมือนรหัสสินค้าเดิม ให้เปลี่ยนตามชื่อบัญชีใหม่
                description: (!currentItem.description || currentItem.description === currentItem.product_code)
                    ? option.label
                    : currentItem.description
            };
            return { ...prev, items: newItems };
        });
    };

    const handleAddItem = () => {
        setForm(prev => ({
            ...prev,
            items: [...prev.items, { ...blankItem }]
        }));
    };

    const handleRemoveItem = (idx) => {
        if (form.items.length <= 1) return;
        setForm(prev => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== idx)
        }));
    };
    const handleAddDescriptionOnly = () => {
        setForm(prev => ({
            ...prev,
            items: [
                ...prev.items,
                {
                    is_description_only: true,   // ⭐ จุดสำคัญที่สุด
                    product_code: "",
                    description: "",
                    quantity: 1,
                    unit_price: 0,
                    item_discount: 0,
                    item_wht_mode: "none",
                    item_wht_value: 0,
                    item_vat_percent: 0,
                    remark: ""
                }
            ]
        }));
    };




    // -------------------------------

    // คำนวณ Summary (Subtotal, VAT, etc.)
    const calculate = (field) => {
        let subtotal = 0, vat = 0, wht = 0;
        for (const it of form.items) {
            const afterDisc = (Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0);
            subtotal += afterDisc;
            vat += afterDisc * (Number(it.item_vat_percent || 0) / 100);
            if (it.item_wht_mode === 'percent') wht += afterDisc * (Number(it.item_wht_value || 0) / 100);
            if (it.item_wht_mode === 'amount') wht += Number(it.item_wht_value || 0);
        }
        subtotal = subtotal || 0;
        vat = vat || 0;
        wht = wht || 0;
        const total = subtotal + vat - wht - Number(form.discount || 0);

        if (field === 'subtotal') return subtotal.toFixed(2);
        if (field === 'vat') return vat.toFixed(2);
        if (field === 'wht') return wht.toFixed(2);
        if (field === 'total') return total.toFixed(2);
        return '';
    };

    // Form Change (Header fields)
    const handleChange = e => {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
    };

    // Customer options
    const customerOptions = customers.map(cust => ({
        value: cust.id,
        label: formatCustomerName(cust),
        ...cust
    }));

    // CANCEL (Soft Delete)
    const handleCancel = async () => {
        if (!quotation?.id) return;
        const result = await Swal.fire({
            title: 'ยกเลิกใบเสนอราคา?',
            text: 'ยืนยันเพื่อเปลี่ยนสถานะเป็น "cancelled"',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ยืนยันยกเลิก',
            cancelButtonText: 'ปิด'
        });
        if (!result.isConfirmed) return;

        setDeleting(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.put(
                `${process.env.REACT_APP_API_URL}/api/quotations/${quotation.id}/status`,
                { status: 'cancelled' },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            try { socket.emit('quotationStatusUpdated', { id: quotation.id, newStatus: 'cancelled', invoice_ref: res?.data?.invoice_ref }); } catch (_) { }
            Swal.fire('สำเร็จ', 'เปลี่ยนสถานะเป็น Cancelled แล้ว', 'success');
            if (onClose) onClose();
            setTimeout(() => { try { window.location(); } catch (_) { } }, 300);
        } catch (err) {
            const msg = err?.response?.data?.error || 'ไม่สามารถยกเลิกใบเสนอราคาได้';
            Swal.fire('เกิดข้อผิดพลาด', msg, 'error');
        } finally {
            setDeleting(false);
        }
    };

    // SUBMIT
    const handleSubmit = async (e) => {
        e.preventDefault();
        setApiError('');
        setLoading(true);

        // คำนวณ summary สุดท้ายก่อนส่ง
        const subtotal = form.items.reduce((sum, it) => {
            const afterDisc = (Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0);
            return sum + afterDisc;
        }, 0);
        const afterDiscount = subtotal - (Number(form.discount) || 0);
        const vat = form.items.reduce(
            (sum, it) => sum + (((Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0)) * (Number(it.item_vat_percent || 0) / 100)),
            0
        );
        const wht = form.items.reduce((sum, it) => {
            const afterDisc = (Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0);
            if (it.item_wht_mode === 'percent')
                return sum + afterDisc * (Number(it.item_wht_value || 0) / 100);
            if (it.item_wht_mode === 'amount')
                return sum + Number(it.item_wht_value || 0);
            return sum;
        }, 0);
        const total = afterDiscount + vat - wht;

        const payload = {
            ...form,
            company_id: companyId,
            team_id: teamId,
            created_by_username,
            customer_id: form.customer_id,
            subtotal,
            vat,
            discount: Number(form.discount) || 0,
            wht,
            total,
            items: form.items.map(it => ({
                ...it,
                is_description_only: it.is_description_only || false,
                quantity: Number(it.quantity) || 1,
                unit_price: Number(it.unit_price) || 0,
                item_discount: Number(it.item_discount) || 0,
                item_wht_value: Number(it.item_wht_value) || 0,
                item_vat_percent: Number(it.item_vat_percent) || 0,
            }))
        };

        try {
            let response;
            const token = localStorage.getItem('token');
            if (isEdit) {
                response = await axios.put(
                    `${process.env.REACT_APP_API_URL}/api/quotations/${quotation.id}`,
                    payload,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                Swal.fire('สำเร็จ', 'อัปเดตใบเสนอราคาแล้ว', 'success');
            } else {
                response = await axios.post(
                    `${process.env.REACT_APP_API_URL}/api/quotations`,
                    payload,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                Swal.fire('สำเร็จ', 'สร้างใบเสนอราคาแล้ว', 'success');
            }
            if (onSubmit) onSubmit(response.data);
        } catch (err) {
            setApiError('เกิดข้อผิดพลาด กรุณาตรวจสอบข้อมูล');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Card className="shadow-sm mb-3">
            <Card.Header>
                {isEdit ? 'แก้ไขใบเสนอราคา' : 'สร้างใบเสนอราคา'}
            </Card.Header>
            <Form className="p-3" onSubmit={handleSubmit}>
                {apiError && <Alert variant="danger">{apiError}</Alert>}

                {/* Header Form Section */}
                <Row>
                    <Col md={4}>
                        <FloatingLabel label="วันที่ใบเสนอราคา">
                            <Form.Control
                                type="date"
                                name="quotation_date"
                                value={form.quotation_date}
                                onChange={handleChange}
                                required
                            />
                        </FloatingLabel>
                    </Col>
                    <Col md={4}>
                        <FloatingLabel label="วันหมดอายุ/วันสิ้นสุดเสนอราคา">
                            <Form.Control
                                type="date"
                                name="expire_date"
                                value={form.expire_date}
                                onChange={handleChange}
                            />
                        </FloatingLabel>
                    </Col>
                    <Col md={4}>
                        <FloatingLabel>
                            <CreatableSelect
                                options={customerOptions}
                                isClearable
                                classNamePrefix="select"
                                placeholder="เลือกชื่อลูกค้า หรือพิมพ์เพิ่ม"
                                value={customerOptions.find(opt => opt.label === form.customer_name) || (form.customer_name ? { label: form.customer_name, value: null } : null)}
                                onChange={opt => {
                                    if (opt && opt.value) {
                                        // เลือกลูกค้าเดิม
                                        const fullAddress = [
                                            opt.address || '',
                                            opt.subdistrict ? `แขวง/ตำบล ${opt.subdistrict}` : '',
                                            opt.district ? `เขต/อำเภอ ${opt.district}` : '',
                                            opt.province ? `จังหวัด ${opt.province}` : '',
                                            opt.zipcode || ''
                                        ].filter(Boolean).join(' ');

                                        setForm(f => ({
                                            ...f,
                                            customer_name: opt.label,
                                            customer_id: opt.value,
                                            customer_tax_id: opt.tax_id || '',
                                            customer_address: fullAddress,
                                        }));
                                    } else if (opt && opt.label) {
                                        // คีย์เอง (option ใหม่)
                                        setForm(f => ({
                                            ...f,
                                            customer_name: opt.label,
                                            customer_id: null,
                                            customer_tax_id: '',
                                            customer_address: '',
                                        }));
                                    } else {
                                        // clear
                                        setForm(f => ({
                                            ...f,
                                            customer_name: '',
                                            customer_id: null,
                                            customer_tax_id: '',
                                            customer_address: '',
                                        }));
                                    }
                                }}
                                onCreateOption={inputValue => {
                                    setForm(f => ({
                                        ...f,
                                        customer_name: inputValue,
                                        customer_id: null,
                                        customer_tax_id: '',
                                        customer_address: '',
                                    }));
                                }}
                                styles={{ zIndex: 10 }}
                            />
                        </FloatingLabel>
                    </Col>
                </Row>

                <Row className="mt-2">
                    <Col md={4}>
                        <FloatingLabel label="เลขผู้เสียภาษี">
                            <Form.Control
                                type="text"
                                name="customer_tax_id"
                                value={form.customer_tax_id}
                                onChange={e => {
                                    const taxId = e.target.value;
                                    setForm(f => ({ ...f, customer_tax_id: taxId }));
                                    if (/^\d{10,13}$/.test(taxId)) {
                                        const found = customers.find(cus => cus.tax_id === taxId);
                                        if (found) {
                                            const fullAddress = [
                                                found.address || '',
                                                found.subdistrict ? `แขวง/ตำบล ${found.subdistrict}` : '',
                                                found.district ? `เขต/อำเภอ ${found.district}` : '',
                                                found.province ? `จังหวัด ${found.province}` : '',
                                                found.zipcode || ''
                                            ].filter(Boolean).join(' ');
                                            setForm(f => ({
                                                ...f,
                                                customer_name: formatCustomerName(found),
                                                customer_tax_id: found.tax_id,
                                                customer_address: fullAddress
                                            }));
                                            Swal.fire('พบข้อมูลลูกค้า', `ชื่อลูกค้า: ${formatCustomerName(found)}`, 'success');
                                        }
                                    }
                                }}
                            />
                        </FloatingLabel>
                    </Col>
                    <Col md={8}>
                        <FloatingLabel label="ที่อยู่ลูกค้า">
                            <Form.Control
                                type="text"
                                name="customer_address"
                                value={form.customer_address}
                                onChange={handleChange}
                            />
                        </FloatingLabel>
                    </Col>
                </Row>

                <Row className="mt-2">
                    <Col md={6}>
                        <FloatingLabel label="ชื่อโครงการ">
                            <Form.Control
                                type="text"
                                name="project_name"
                                value={form.project_name}
                                onChange={handleChange}
                            />
                        </FloatingLabel>
                    </Col>
                </Row>
                <FloatingLabel className="mt-2" label="หมายเหตุ">
                    <Form.Control
                        type="text"
                        name="notes"
                        value={form.notes}
                        onChange={handleChange}
                    />
                </FloatingLabel>

                {/* --- รายการสินค้า/บริการ แบบแก้ไขได้ในตาราง (Inline Edit) --- */}
                <Card className="mb-2 shadow-sm mt-3">
                    <Card.Header className="bg-light">
                        <div className="d-flex justify-content-between align-items-center">
                            <span className="fw-bold">รายการสินค้า/บริการ</span>
                        </div>
                    </Card.Header>
                    <Card.Body className="p-0">
                        <Table bordered hover responsive size="sm" className="mb-0 align-middle">
                            <thead className="table-light text-center">
                                <tr>
                                    <th style={{ width: '40px' }}>#</th>
                                    <th style={{ minWidth: '250px' }}>สินค้า/บัญชี</th>
                                    <th style={{ minWidth: '80px' }}>จำนวน</th>
                                    <th style={{ minWidth: '100px' }}>ราคา/หน่วย</th>
                                    <th style={{ minWidth: '100px' }}>ส่วนลด</th>
                                    <th style={{ minWidth: '80px' }}>WHT</th>
                                    <th style={{ minWidth: '80px' }}>WHT ค่า</th>
                                    <th style={{ minWidth: '80px' }}>VAT (%)</th>
                                    <th style={{ minWidth: '150px' }}>หมายเหตุ</th>
                                    <th style={{ width: '50px' }}></th>
                                </tr>
                            </thead>
                            <tbody>
                                {form.items.map((it, idx) => {

                                    // ⭐ ถ้าเป็นแถวรายละเอียดแบบ Invoice (description-only)
                                    if (it.is_description_only) {
                                        return (
                                            <tr key={idx}>
                                                <td className="text-center">{idx + 1}</td>

                                                {/* ช่องรายละเอียด */}
                                                <td>
                                                    <Form.Control
                                                        type="text"
                                                        size="sm"
                                                        placeholder="รายละเอียด..."
                                                        value={it.description || ''}
                                                        onChange={e => handleItemChange(idx, 'description', e.target.value)}
                                                    />
                                                </td>

                                                {/* ช่องอื่นเว้นว่างเพื่อให้ layout ไม่พัง */}
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td></td>
                                                <td></td>

                                                <td className="text-center">
                                                    <Button
                                                        variant="outline-danger"
                                                        size="sm"
                                                        className="rounded-circle"
                                                        onClick={() => handleRemoveItem(idx)}
                                                    >
                                                        <i className="bi bi-trash" />
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    }

                                    // ⭐ แถวรายการปกติ
                                    return (
                                        <tr key={idx}>
                                            <td className="text-center">{idx + 1}</td>

                                            <td>
                                                {/* Select Product/Account */}
                                                <div style={{ marginBottom: '4px' }}>
                                                    <Select
                                                        options={accounts.map(a => ({
                                                            value: a.product_code || a.account_code,
                                                            label: `${a.product_code || a.account_code} - ${a.product_name || a.account_name_th}`
                                                        }))}
                                                        value={it.product_code ? {
                                                            value: it.product_code,
                                                            label: accounts.find(a => (a.product_code || a.account_code) === it.product_code)
                                                                ? `${it.product_code} - ${(accounts.find(a => (a.product_code || a.account_code) === it.product_code)?.product_name ||
                                                                    accounts.find(a => (a.product_code || a.account_code) === it.product_code)?.account_name_th)}`
                                                                : it.product_code
                                                        } : null}
                                                        onChange={option => handleAccountSelect(idx, option)}
                                                        placeholder="เลือก/ค้นหา..."
                                                        menuPortalTarget={document.body}
                                                        styles={{
                                                            menuPortal: base => ({ ...base, zIndex: 9999 }),
                                                            control: base => ({ ...base, minHeight: '30px' })
                                                        }}
                                                    />
                                                </div>

                                                {/* Description Input */}
                                                <Form.Control
                                                    type="text"
                                                    size="sm"
                                                    placeholder="รายละเอียด..."
                                                    value={it.description || ''}
                                                    onChange={e => handleItemChange(idx, 'description', e.target.value)}
                                                />
                                            </td>

                                            <td>
                                                <Form.Control
                                                    type="number" size="sm" className="text-end" min="1"
                                                    value={it.quantity}
                                                    onChange={e => handleItemChange(idx, 'quantity', e.target.value)}
                                                />
                                            </td>

                                            <td>
                                                <Form.Control
                                                    type="number" size="sm" className="text-end" min="0" step="0.01"
                                                    value={it.unit_price}
                                                    onChange={e => handleItemChange(idx, 'unit_price', e.target.value)}
                                                />
                                            </td>

                                            <td>
                                                <Form.Control
                                                    type="number" size="sm" className="text-end" min="0" step="0.01"
                                                    value={it.item_discount}
                                                    onChange={e => handleItemChange(idx, 'item_discount', e.target.value)}
                                                />
                                            </td>

                                            <td>
                                                <Form.Select
                                                    size="sm"
                                                    value={it.item_wht_mode}
                                                    onChange={e => handleItemChange(idx, 'item_wht_mode', e.target.value)}
                                                >
                                                    {whtModes.map(m => (
                                                        <option key={m.value} value={m.value}>{m.label}</option>
                                                    ))}
                                                </Form.Select>
                                            </td>

                                            <td>
                                                <Form.Control
                                                    type="number" size="sm" className="text-end" min="0"
                                                    value={it.item_wht_value}
                                                    onChange={e => handleItemChange(idx, 'item_wht_value', e.target.value)}
                                                    disabled={it.item_wht_mode === 'none'}
                                                />
                                            </td>

                                            <td>
                                                <Form.Select
                                                    size="sm"
                                                    value={String(it.item_vat_percent ?? '')}
                                                    onChange={e => handleItemChange(idx, 'item_vat_percent', e.target.value)}
                                                >
                                                    {vatRates.map(v => (
                                                        <option key={v.value} value={v.value}>{v.label}</option>
                                                    ))}
                                                </Form.Select>
                                            </td>

                                            <td>
                                                <Form.Control
                                                    type="text"
                                                    size="sm"
                                                    value={it.remark || ''}
                                                    onChange={e => handleItemChange(idx, 'remark', e.target.value)}
                                                />
                                            </td>

                                            <td className="text-center">
                                                <Button
                                                    variant="outline-danger"
                                                    size="sm"
                                                    className="rounded-circle"
                                                    onClick={() => handleRemoveItem(idx)}
                                                    disabled={form.items.length <= 1}
                                                >
                                                    <i className="bi bi-trash" />
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })}

                                {/* ⭐ ปุ่มเพิ่มรายการ + เพิ่มรายละเอียด */}
                                <tr>
                                    <td colSpan={10} className="text-center bg-white">
                                        <Button
                                            variant="outline-primary"
                                            size="sm"
                                            className="rounded-pill px-4"
                                            onClick={handleAddItem}
                                        >
                                            <i className="bi bi-plus-circle me-1" /> เพิ่มรายการ
                                        </Button>

                                        <Button
                                            variant="outline-secondary"
                                            size="sm"
                                            className="rounded-pill px-4 ms-2"
                                            onClick={handleAddDescriptionOnly}
                                        >
                                            <i className="bi bi-journal-text me-1" /> เพิ่มรายละเอียด
                                        </Button>
                                    </td>
                                </tr>
                            </tbody>

                        </Table>
                    </Card.Body>
                </Card>

                {/* Summary Footer */}
                <Row className="mt-3 mb-2">
                    <Col md={3}>
                        <FloatingLabel label="ส่วนลดทั้งบิล">
                            <Form.Control
                                type="number"
                                name="discount"
                                value={form.discount}
                                onChange={e => setForm(f => ({ ...f, discount: e.target.value }))}
                                step="0.01"
                                min="0"
                            />
                        </FloatingLabel>
                    </Col>
                    <Col md={3}>
                        <InputGroup>
                            <InputGroup.Text>รวมเงิน</InputGroup.Text>
                            <Form.Control value={calculate('subtotal')} readOnly className="text-end fw-bold" />
                        </InputGroup>
                    </Col>
                    <Col md={3}>
                        <InputGroup>
                            <InputGroup.Text>VAT</InputGroup.Text>
                            <Form.Control value={calculate('vat')} readOnly className="text-end" />
                        </InputGroup>
                    </Col>
                    <Col md={3}>
                        <InputGroup>
                            <InputGroup.Text className="bg-primary text-white border-primary">ยอดสุทธิ</InputGroup.Text>
                            <Form.Control value={calculate('total')} readOnly className="text-end fw-bold text-primary" />
                        </InputGroup>
                    </Col>
                </Row>

                <div className="d-flex mt-4 justify-content-between border-top pt-3">
                    <div>
                        {isEdit &&
                            <Button variant="danger" onClick={handleCancel} disabled={deleting}>
                                {deleting ? <Spinner size="sm" /> : 'ยกเลิกใบเสนอราคา'}
                            </Button>
                        }
                    </div>
                    <div>
                        <Button type="submit" variant="success" disabled={loading} className="px-4">
                            {loading ? <Spinner size="sm" /> : (isEdit ? 'บันทึกการเปลี่ยนแปลง' : 'สร้างใบเสนอราคา')}
                        </Button>
                        {' '}
                        <Button variant="secondary" onClick={onClose}>ปิด</Button>
                    </div>
                </div>
            </Form>
        </Card>
    );
}
