import React, { useState, useEffect } from 'react';
import {
    Form, Button, Row, Col, Card, Spinner, Alert, Table
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';

function CreditNoteFormEdit({ creditNoteId, onClose }) {
    const token = localStorage.getItem('token');

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        credit_note_no: '',
        credit_note_date: '',
        reason: '',
        note: '',
        iv_ref: '',
        quotation_id: '',
        vat_percent: 0,

    });
    const [items, setItems] = useState([]);

    // โหลดข้อมูล Credit Note + items
    useEffect(() => {
        async function fetchCreditNote() {
            setLoading(true);
            try {
                const res = await axios.get(
                    `${process.env.REACT_APP_API_URL}/api/credit-notes/${creditNoteId}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                setForm({
                    credit_note_no: res.data.credit_note_no,
                    credit_note_date: res.data.credit_note_date?.slice(0, 10) || '',
                    reason: res.data.reason || '',
                    note: res.data.note || '',
                    iv_ref: res.data.invoice_ref || '',
                    quotation_id: res.data.quotation_id || '',
                    vat_percent: res.data.vat_percent || 0,

                });
                setItems(
                    (res.data.items || []).map(it => ({
                        ...it,
                        cn_description: it.description,
                        cn_quantity: it.quantity,
                        cn_unit_price: it.unit_price,
                    }))
                );
            } catch (err) {
                Swal.fire('ไม่พบข้อมูล', err.response?.data?.error || err.message, 'error');
                if (onClose) onClose();
            } finally {
                setLoading(false);
            }
        }
        if (creditNoteId) fetchCreditNote();
    }, [creditNoteId, token, onClose]);

    // handle change ในฟอร์ม
    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
    };

    // handle แก้ไขสินค้า
    const handleItemChange = (idx, field, value) => {
        setItems(arr =>
            arr.map((item, i) =>
                i === idx ? { ...item, [field]: value } : item
            )
        );
    };

    // คำนวณยอดรวม
    const amount = items.reduce(
        (sum, it) => sum + (Number(it.cn_quantity || 0) * Number(it.cn_unit_price || 0)),
        0
    );
    // const vat_percent = form.vat_percent ?? 0; // หาก backend ส่ง vat_percent มาด้วย
    const vat_amount = form.vat_percent ? amount * (Number(form.vat_percent) / 100) : 0;


    // บันทึกข้อมูล (PUT)
    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const payload = {
                credit_note_date: form.credit_note_date,
                reason: form.reason,
                note: form.note,
                items: items.map(it => ({
                    id: it.id, // ต้องมี id เพื่อ backend จะ update
                    description: it.cn_description,
                    quantity: it.cn_quantity,
                    unit_price: it.cn_unit_price,
                    remark: it.remark,
                })),
            };
            await axios.put(
                `${process.env.REACT_APP_API_URL}/api/credit-notes/${creditNoteId}`,
                payload,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            Swal.fire('บันทึกสำเร็จ', '', 'success');
            if (onClose) onClose();
        } catch (err) {
            Swal.fire('บันทึกไม่สำเร็จ', err.response?.data?.error || err.message, 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        const result = await Swal.fire({
            title: 'ลบใบลดหนี้?',
            text: 'คุณแน่ใจหรือไม่ว่าต้องการลบใบลดหนี้นี้? ข้อมูลนี้จะไม่สามารถกู้คืนได้',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ใช่, ลบเลย',
            cancelButtonText: 'ยกเลิก'
        });
        if (result.isConfirmed) {
            try {
                setSaving(true);
                await axios.delete(
                    `${process.env.REACT_APP_API_URL}/api/credit-notes/${creditNoteId}`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                Swal.fire('ลบสำเร็จ', 'ใบลดหนี้ถูกลบแล้ว', 'success');
                if (onClose) onClose();
            } catch (err) {
                Swal.fire('ลบไม่สำเร็จ', err.response?.data?.error || err.message, 'error');
            } finally {
                setSaving(false);
            }
        }
    };

    if (loading) return (
        <div className="text-center py-5">
            <Spinner animation="border" />
        </div>
    );

    return (
        <Card className="shadow-sm border-0" style={{ maxWidth: 900, margin: '0 auto' }}>
            <Card.Header className="bg-white pb-2 pt-3 px-4 border-0 d-flex justify-content-between align-items-center">
                <span className="fs-5 fw-bold">
                    <i className="bi bi-journal-x me-2 text-danger" />
                    แก้ไขใบลดหนี้ (Credit Note)
                </span>
                <div>
                    <span className="badge bg-light text-dark">{form.credit_note_no}</span>
                    <Button
                        variant="outline-danger"
                        size="sm"
                        className="ms-3"
                        onClick={handleDelete}
                        disabled={saving || loading}
                    >
                        <i className="bi bi-trash"></i> ลบใบลดหนี้
                    </Button>
                </div>
            </Card.Header>

            <Card.Body className="px-4 pt-3 pb-2">
                <Form onSubmit={handleSubmit}>
                    <Row>
                        <Col md={6}>
                            <Form.Group className="mb-3">
                                <Form.Label>
                                    <i className="bi bi-hash me-1" />
                                    เลขที่ใบลดหนี้
                                </Form.Label>
                                <Form.Control
                                    name="credit_note_no"
                                    value={form.credit_note_no}
                                    readOnly
                                    className="bg-light"
                                />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group className="mb-3">
                                <Form.Label>
                                    <i className="bi bi-calendar-date me-1" />
                                    วันที่ใบลดหนี้
                                </Form.Label>
                                <Form.Control
                                    type="date"
                                    name="credit_note_date"
                                    value={form.credit_note_date}
                                    onChange={handleFormChange}
                                    required
                                />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col md={6}>
                            <Form.Group className="mb-3">
                                <Form.Label>
                                    <i className="bi bi-file-earmark me-1" />
                                    เลขที่ใบแจ้งหนี้ (IV)
                                </Form.Label>
                                <Form.Control
                                    name="iv_ref"
                                    value={form.iv_ref}
                                    readOnly
                                    className="bg-light"
                                />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group className="mb-3">
                                <Form.Label>
                                    <i className="bi bi-exclamation-circle me-1" />
                                    เหตุผลในการออกใบลดหนี้ <span className="text-danger">*</span>
                                </Form.Label>
                                <Form.Control
                                    as="textarea"
                                    rows={2}
                                    name="reason"
                                    value={form.reason}
                                    onChange={handleFormChange}
                                    required
                                />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
                        <Col>
                            <Form.Group className="mb-3">
                                <Form.Label>
                                    <i className="bi bi-chat-dots me-1" />
                                    หมายเหตุ (ถ้ามี)
                                </Form.Label>
                                <Form.Control
                                    as="textarea"
                                    rows={2}
                                    name="note"
                                    value={form.note}
                                    onChange={handleFormChange}
                                />
                            </Form.Group>
                        </Col>
                    </Row>

                    {/* รายการสินค้า */}
                    <div className="mb-4">
                        <h6 className="fw-bold text-primary mb-2">
                            <i className="bi bi-box-seam me-1" />
                            รายการที่ต้องการคืน/ลดหนี้ <span className="fw-normal text-muted">(แก้ไขได้ทุกช่อง)</span>
                        </h6>
                        <Table size="sm" hover bordered className="bg-white rounded shadow-sm">
                            <thead>
                                <tr className="align-middle bg-light">
                                    <th>#</th>
                                    <th>สินค้า/บริการ</th>
                                    <th>จำนวนคืน</th>
                                    <th>ราคาต่อหน่วย</th>
                                    <th>ยอดย่อย</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((it, idx) => (
                                    <tr key={it.id || idx}>
                                        <td>{idx + 1}</td>
                                        {/* ชื่อสินค้า */}
                                        <td>
                                            <Form.Control
                                                value={it.cn_description}
                                                onChange={e => handleItemChange(idx, 'cn_description', e.target.value)}
                                                style={{ minWidth: 120, background: '#f9f9f9' }}
                                                placeholder="ชื่อสินค้า/บริการ"
                                            />
                                        </td>
                                        {/* จำนวนคืน */}
                                        <td>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                                value={it.cn_quantity}
                                                onChange={e => handleItemChange(idx, 'cn_quantity', Number(e.target.value))}
                                                style={{ width: 80, background: '#fff3cd' }}
                                            />
                                        </td>
                                        {/* ราคาต่อหน่วย */}
                                        <td>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                                value={it.cn_unit_price}
                                                onChange={e => handleItemChange(idx, 'cn_unit_price', Number(e.target.value))}
                                                style={{ width: 100, background: '#f9f9f9' }}
                                            />
                                        </td>
                                        {/* ยอดย่อย */}
                                        <td className="text-end fw-bold text-success">
                                            {(Number(it.cn_quantity) * Number(it.cn_unit_price)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                ))}
                                {items.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="text-center text-muted">
                                            ไม่พบรายการสินค้า
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colSpan={3} className="text-end fw-bold bg-light">รวมยอดลดหนี้</td>
                                    <td className="text-end fw-bold text-primary">{amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                </tr>
                                {vat_amount > 0 && (
                                    <tr>
                                        <td colSpan={3} className="text-end bg-light">VAT</td>
                                        <td className="text-end">{vat_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    </tr>
                                )}
                                <tr>
                                    <td colSpan={3} className="text-end fw-bold bg-light">ยอดลดหนี้รวม (รวม VAT)</td>
                                    <td className="text-end fw-bold text-success">
                                        {(amount + vat_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </td>
                                </tr>
                            </tfoot>
                        </Table>
                    </div>

                    {/* ปุ่มบันทึก/ยกเลิก */}
                    <div className="d-flex justify-content-end gap-2 pt-2 border-top">
                        <Button variant="outline-secondary" onClick={onClose} disabled={saving}>
                            <i className="bi bi-x-lg"></i> ยกเลิก
                        </Button>
                        <Button type="submit" variant="primary" disabled={saving}>
                            {saving && <Spinner animation="border" size="sm" className="me-1" />}
                            <i className="bi bi-save2 me-1"></i> บันทึกการแก้ไข
                        </Button>
                    </div>
                </Form>
            </Card.Body>
        </Card>
    );
}

export default CreditNoteFormEdit;
