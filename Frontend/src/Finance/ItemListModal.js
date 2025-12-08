import React, { useState, useEffect } from 'react';
import { Modal, Table, Button, Form } from 'react-bootstrap';
import Select from 'react-select';
import Swal from 'sweetalert2';

const whtModes = [
    { value: 'none', label: 'ไม่มี' },
    { value: 'percent', label: '%' },
    { value: 'amount', label: 'จำนวนเงิน' }
];
const baseVatRates = ['0', '7'];

export default function ItemListModal({
    show,
    onHide,
    items,
    onSave,
    accounts,
    defaultVatPercent = 0,
    defaultWhtMode = 'none',
    defaultWhtValue = 0
}) {
    const [editItems, setEditItems] = useState([]);

    const normalizedVatPercent = Number.isFinite(Number(defaultVatPercent))
        ? Number(defaultVatPercent)
        : 0;
    const normalizedWhtValue = Number.isFinite(Number(defaultWhtValue))
        ? Number(defaultWhtValue)
        : 0;
    const normalizedWhtMode = defaultWhtMode || 'none';
    const vatRates = Array.from(new Set([
        ...baseVatRates,
        String(normalizedVatPercent),
        ...editItems.map(it => String(it?.item_vat_percent ?? normalizedVatPercent))
    ].filter(Boolean))).map(value => ({ value, label: value }));

    useEffect(() => {
        setEditItems(items.map(it => ({ ...it })));
    }, [items, show]);

    const handleChange = (idx, field, value) => {
        setEditItems(list =>
            list.map((it, i) => (i === idx ? { ...it, [field]: value } : it))
        );
    };

    const handleAccountSelect = (idx, option) => {
        setEditItems(list =>
            list.map((it, i) =>
                i === idx
                    ? {
                        ...it,
                        product_code: option.value,
                        description: (!it.description || it.description === it.product_code || it.description === it.old_label)
                            ? option.label
                            : it.description,
                        old_label: option.label
                    }
                    : it
            )
        );
    };

    const handleAddRow = () => {
        setEditItems(list => [
            ...list,
            {
                product_code: '',
                description: '',
                quantity: 1,
                unit_price: 0,
                item_discount: 0,
                item_wht_mode: normalizedWhtMode,
                item_wht_value: normalizedWhtMode === 'percent' ? normalizedWhtValue : 0,
                item_vat_percent: normalizedVatPercent,
                remark: ''
            }
        ]);
    };

    const handleCancel = () => {
        Swal.fire({
            title: 'ต้องการยกเลิกใช่หรือไม่?',
            text: "การแก้ไขทั้งหมดจะไม่ถูกบันทึก",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'ใช่, ยกเลิก',
            cancelButtonText: 'ไม่'
        }).then((result) => {
            if (result.isConfirmed) {
                onHide();
            }
        });
    };

    const handleSave = () => {
        onSave(editItems);
        Swal.fire({
            title: 'บันทึกสำเร็จ!',
            text: 'รายการได้ถูกบันทึกเรียบร้อยแล้ว',
            icon: 'success',
            confirmButtonText: 'ตกลง'
        });
    };

    const handleRemoveRow = idx => {
        if (editItems.length <= 1) return;
        setEditItems(list => list.filter((_, i) => i !== idx));
    };

    return (
        <Modal show={show} onHide={handleCancel} size="xl" centered backdrop="static" contentClassName="rounded-4 shadow-lg border-0">
            <Modal.Header closeButton className="bg-primary text-white rounded-top-4 border-0">
                <Modal.Title className="fw-bold">
                    <i className="bi bi-bag-check-fill me-2" />แก้ไขรายการสินค้า/บริการ
                </Modal.Title>
            </Modal.Header>
            <Modal.Body className="bg-light rounded-bottom-4">
                <Table bordered hover responsive size="sm" className="align-middle bg-white rounded-3 shadow-sm">
                    <thead className="table-light">
                        <tr>
                            <th className="text-center text-nowrap">#</th>
                            <th style={{ minWidth: 280 }}>
                                <div className="fw-bold">สินค้า/บัญชี</div>
                                <div className="text-secondary small">(เลือกและแก้ไขรายละเอียด)</div>
                            </th>
                            <th className="text-center text-nowrap">จำนวน</th>
                            <th className="text-center text-nowrap">ราคา/หน่วย</th>
                            <th className="text-center text-nowrap">ส่วนลด</th>
                            <th className="text-center text-nowrap">WHT</th>
                            <th className="text-center text-nowrap">WHT (%)</th>
                            <th className="text-center text-nowrap">VAT (%)</th>
                            <th className="text-center text-nowrap">หมายเหตุ</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {editItems.map((it, idx) => (
                            <tr key={idx}>
                                <td className="text-center fw-bold">{idx + 1}</td>
                                <td>
                                    <div style={{ marginBottom: 2 }}>
                                        <Select
                                            options={accounts.map(a => ({
                                                value: a.product_code || a.account_code,
                                                label: `${a.product_code || a.account_code} - ${a.product_name || a.account_name_th}`
                                            }))}
                                            value={
                                                it.product_code
                                                    ? {
                                                        value: it.product_code,
                                                        label: accounts.find(a =>
                                                            (a.product_code || a.account_code) === it.product_code
                                                        )
                                                            ? `${it.product_code} - ${(accounts.find(a => (a.product_code || a.account_code) === it.product_code)?.product_name || accounts.find(a => (a.product_code || a.account_code) === it.product_code)?.account_name_th)}`
                                                            : it.product_code
                                                    }
                                                    : null
                                            }
                                            onChange={option => handleAccountSelect(idx, option)}
                                            placeholder="เลือก/ค้นหาสินค้า/บริการ"
                                            isSearchable
                                            classNamePrefix="select"
                                            menuPortalTarget={document.body}
                                            styles={{
                                                menuPortal: base => ({ ...base, zIndex: 9999 }),
                                                control: base => ({
                                                    ...base,
                                                    borderRadius: '0.5rem',
                                                    borderColor: '#ced4da',
                                                    minHeight: '38px'
                                                })
                                            }}
                                        />
                                    </div>
                                    <Form.Control
                                        type="text"
                                        className="mt-1 rounded-3"
                                        value={it.description || ''}
                                        onChange={e => handleChange(idx, 'description', e.target.value)}
                                        placeholder="รายละเอียดเพิ่มเติม (เช่น รายละเอียดงาน/บริการ/รุ่นสินค้า ฯลฯ)"
                                    />
                                </td>
                                <td>
                                    <Form.Control
                                        type="number"
                                        min="1"
                                        className="rounded-3 text-end"
                                        value={it.quantity}
                                        onChange={e => handleChange(idx, 'quantity', e.target.value)}
                                    />
                                </td>
                                <td>
                                    <Form.Control
                                        type="number"
                                        min="0"
                                        step="1"
                                        className="rounded-3 text-end"
                                        value={it.unit_price}
                                        onChange={e => handleChange(idx, 'unit_price', e.target.value)}
                                    />
                                </td>
                                <td>
                                    <Form.Control
                                        type="number"
                                        min="0"
                                        step="1"
                                        className="rounded-3 text-end"
                                        value={it.item_discount}
                                        onChange={e => handleChange(idx, 'item_discount', e.target.value)}
                                    />
                                </td>
                                <td>
                                    <Form.Select
                                        className="rounded-3"
                                        value={it.item_wht_mode}
                                        onChange={e => handleChange(idx, 'item_wht_mode', e.target.value)}
                                    >
                                        {whtModes.map(opt => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </Form.Select>
                                </td>
                                <td>
                                    <Form.Control
                                        type="number"
                                        min="0"
                                        step="1"
                                        className="rounded-3 text-end"
                                        value={it.item_wht_value}
                                        onChange={e => handleChange(idx, 'item_wht_value', e.target.value)}
                                        disabled={it.item_wht_mode === 'none'}
                                    />
                                </td>
                                <td>
                                    <Form.Select
                                        className="rounded-3"
                                        value={String(it.item_vat_percent ?? '')}
                                        onChange={e => handleChange(idx, 'item_vat_percent', e.target.value)}
                                    >
                                        {vatRates.map(opt => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </Form.Select>
                                </td>
                                <td>
                                    <Form.Control
                                        type="text"
                                        className="rounded-3"
                                        value={it.remark || ''}
                                        onChange={e => handleChange(idx, 'remark', e.target.value)}
                                    />
                                </td>
                                <td className="text-center">
                                    <Button
                                        variant="outline-danger"
                                        size="sm"
                                        className="rounded-circle"
                                        onClick={() => handleRemoveRow(idx)}
                                        disabled={editItems.length <= 1}
                                        title="ลบแถวนี้"
                                    >
                                        <i className="bi bi-trash" />
                                    </Button>
                                </td>
                            </tr>
                        ))}
                        <tr>
                            <td colSpan={11} className="text-center bg-light">
                                <Button variant="outline-primary" size="sm" className="rounded-pill px-4 fw-bold" onClick={handleAddRow}>
                                    <i className="bi bi-plus-circle me-1" /> เพิ่มแถว
                                </Button>
                            </td>
                        </tr>
                    </tbody>
                </Table>
            </Modal.Body>
            <Modal.Footer className="bg-white rounded-bottom-4 border-0">
                <Button variant="outline-secondary" className="rounded-pill px-4" onClick={handleCancel}>
                    <i className="bi bi-x-circle me-1" /> ยกเลิก
                </Button>
                <Button
                    variant="success"
                    className="rounded-pill px-4 ms-2 fw-bold"
                    onClick={handleSave}
                >
                    <i className="bi bi-save2 me-1" /> บันทึก
                </Button>
            </Modal.Footer>
        </Modal>
    );
}
