import React, { useState, useEffect } from 'react';
import {
    Card, Form, Button, Row, Col, Alert, Table, Container, Spinner
} from 'react-bootstrap';
import Swal from 'sweetalert2';

function InvoiceForm({ quotation, onClose }) {
    const [items, setItems] = useState([]);
    const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
    const [dueDate, setDueDate] = useState('');
    const [paymentMethod, setPaymentMethod] = useState('เต็มจำนวน');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        // Mock: load items from quotation
        if (quotation?.items) {
            setItems(quotation.items.map(item => ({
                ...item,
                vatPercent: item.vatPercent || 7,
                whtPercent: item.whtPercent || 0,
                whtAmount: item.whtAmount || 0,
            })));
        }
    }, [quotation]);

    const handleItemChange = (idx, field, value) => {
        setItems(items => items.map((item, i) =>
            i === idx ? { ...item, [field]: value } : item
        ));
    };

    const calcItem = item => {
        const price = Number(item.price || 0);
        const qty = Number(item.qty || 1);
        const vat = price * qty * (Number(item.vatPercent || 0) / 100);
        const wht = item.whtAmount > 0
            ? Number(item.whtAmount)
            : price * qty * (Number(item.whtPercent || 0) / 100);
        const total = price * qty + vat - wht;
        return { price, qty, vat, wht, total };
    };

    const subtotal = items.reduce((sum, item) => sum + calcItem(item).price * calcItem(item).qty, 0);
    const totalVat = items.reduce((sum, item) => sum + calcItem(item).vat, 0);
    const totalWht = items.reduce((sum, item) => sum + calcItem(item).wht, 0);
    const grandTotal = items.reduce((sum, item) => sum + calcItem(item).total, 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            // ส่งข้อมูล items พร้อม VAT/WHT ไป backend
            // await axios.put(...);
            Swal.fire({
                icon: 'success',
                title: 'บันทึกสำเร็จ',
                text: 'ใบแจ้งหนี้ถูกบันทึกเรียบร้อยแล้ว',
                timer: 2000,
                showConfirmButton: false,
            });
            onClose?.();
        } catch {
            setError('ไม่สามารถบันทึกใบแจ้งหนี้ได้');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Container fluid className="p-0">
            <Card className="shadow border-0 p-4 rounded-4" style={{ maxWidth: 900, margin: 'auto', background: '#f8fafc' }}>
                <h4 className="fw-bold mb-4 text-primary">
                    <i className="bi bi-file-earmark-text me-2" /> ข้อมูลใบแจ้งหนี้
                </h4>
                {error && <Alert variant="danger">{error}</Alert>}
                <Form onSubmit={handleSubmit}>
                    <Row className="mb-3">
                        <Col md={4}>
                            <Form.Label>วันที่ออกใบแจ้งหนี้</Form.Label>
                            <Form.Control type="date" value={invoiceDate} onChange={e => setInvoiceDate(e.target.value)} />
                        </Col>
                        <Col md={4}>
                            <Form.Label>วันครบกำหนดชำระ</Form.Label>
                            <Form.Control type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
                        </Col>
                        <Col md={4}>
                            <Form.Label>วิธีการชำระเงิน</Form.Label>
                            <Form.Select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>
                                <option>เต็มจำนวน</option>
                                <option>ผ่อน</option>
                            </Form.Select>
                        </Col>
                    </Row>
                    <Table bordered hover responsive className="bg-white rounded-3 shadow-sm">
                        <thead className="table-light">
                            <tr>
                                <th>#</th>
                                <th>รายการ</th>
                                <th>จำนวน</th>
                                <th>ราคา/หน่วย</th>
                                <th>VAT (%)</th>
                                <th>WHT (%)</th>
                                <th>WHT (จำนวน)</th>
                                <th>รวม</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items.map((item, idx) => {
                                const { price, qty, vat, wht, total } = calcItem(item);
                                return (
                                    <tr key={idx}>
                                        <td>{idx + 1}</td>
                                        <td>{item.name}</td>
                                        <td>
                                            <Form.Control type="number" min="1" value={qty}
                                                onChange={e => handleItemChange(idx, 'qty', e.target.value)} />
                                        </td>
                                        <td>
                                            <Form.Control type="number" min="0" value={price}
                                                onChange={e => handleItemChange(idx, 'price', e.target.value)} />
                                        </td>
                                        <td>
                                            <Form.Control type="number" min="0" max="100" value={item.vatPercent}
                                                onChange={e => handleItemChange(idx, 'vatPercent', e.target.value)} />
                                        </td>
                                        <td>
                                            <Form.Control type="number" min="0" max="100" value={item.whtPercent}
                                                onChange={e => handleItemChange(idx, 'whtPercent', e.target.value)} />
                                        </td>
                                        <td>
                                            <Form.Control type="number" min="0" value={item.whtAmount}
                                                onChange={e => handleItemChange(idx, 'whtAmount', e.target.value)} />
                                        </td>
                                        <td className="text-end text-success fw-semibold">
                                            {total.toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colSpan={4} className="text-end fw-bold">รวมก่อน VAT/WHT</td>
                                <td colSpan={4} className="text-end">{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท</td>
                            </tr>
                            <tr>
                                <td colSpan={4} className="text-end fw-bold">VAT รวม</td>
                                <td colSpan={4} className="text-end">{totalVat.toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท</td>
                            </tr>
                            <tr>
                                <td colSpan={4} className="text-end fw-bold">WHT รวม</td>
                                <td colSpan={4} className="text-end">{totalWht.toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท</td>
                            </tr>
                            <tr>
                                <td colSpan={4} className="text-end fw-bold text-primary">ยอดสุทธิ</td>
                                <td colSpan={4} className="text-end fs-5 text-primary fw-bold">{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท</td>
                            </tr>
                        </tfoot>
                    </Table>
                    <div className="d-flex justify-content-between mt-4">
                        <Button variant="outline-secondary" onClick={() => onClose?.()} disabled={saving}>
                            <i className="bi bi-x-lg me-2" /> ยกเลิก
                        </Button>
                        <Button variant="primary" type="submit" disabled={saving}>
                            <i className="bi bi-save me-2" />
                            {saving ? <Spinner animation="border" size="sm" /> : 'บันทึกใบแจ้งหนี้'}
                        </Button>
                    </div>
                </Form>
            </Card>
        </Container>
    );
}

export default InvoiceForm;
