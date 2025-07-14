import React, { useState, useEffect } from 'react';
import { Form, Button, FloatingLabel, Row, Col, Card, Nav } from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';

function ReceiptForm({ invoiceId, onSuccess, onClose }) {
    const [invoice, setInvoice] = useState(null);
    const [receipts, setReceipts] = useState([]);
    const [activeReceiptIndex, setActiveReceiptIndex] = useState(0);

    const token = localStorage.getItem('token');

    const totalPaid = receipts.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0);
    const remaining = (parseFloat(invoice?.total || 0) - totalPaid).toFixed(2);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [invoiceRes, receiptsRes] = await Promise.all([
                    axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${invoiceId}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                    axios.get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`, {
                        headers: { Authorization: `Bearer ${token}` },
                    }),
                ]);

                setInvoice(invoiceRes.data);
                const transformed = (receiptsRes.data || []).map(r => ({
                    ...r,
                    receipt_date: r.receipt_date?.slice(0, 10) || '',
                    payment_date: r.payment_date?.slice(0, 10) || '',
                    attachment: null, // ยังไม่สามารถแปลงไฟล์เดิมเป็น object ได้
                    attachment_url: r.attachment ? `${process.env.REACT_APP_API_URL}/${r.attachment}` : null
                }));

                setReceipts(transformed);
                setActiveReceiptIndex(0);
                console.log('Fetched invoice and receipts:', invoiceRes.data, receiptsRes.data);
            } catch (err) {
                console.error('Error fetching invoice or receipts:', err);
                Swal.fire('เกิดข้อผิดพลาดในการโหลดข้อมูล', '', 'error');
            }
        };

        if (invoiceId) fetchData();
    }, [invoiceId]);

    const handleAddReceiptTab = () => {
        const remainingAmount = Math.max(parseFloat(remaining || 0), 0); // ✅ ป้องกันค่าติดลบ/NaN

        const newReceipt = {
            receipt_date: new Date().toISOString().slice(0, 10),
            payment_method: 'โอน',
            bank_account: '',
            amount: remainingAmount, // ✅ กำหนดยอดเต็มจำนวน
            payment_date: '',
            receipt_note: '',
            attachment: null,
        };

        setReceipts([...receipts, newReceipt]);
        setActiveReceiptIndex(receipts.length);
    };


    const updateActiveReceipt = (field, value) => {
        const updated = [...receipts];
        updated[activeReceiptIndex][field] = value;
        setReceipts(updated);
    };

    const handleDelete = async (id) => {
        const result = await Swal.fire({
            title: 'คุณแน่ใจหรือไม่?',
            text: 'การลบใบเสร็จนี้จะไม่สามารถย้อนกลับได้',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ลบเลย',
            cancelButtonText: 'ยกเลิก'
        });

        if (result.isConfirmed) {
            try {
                await axios.delete(`${process.env.REACT_APP_API_URL}/api/receipts/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setReceipts(res.data || []);
                setActiveReceiptIndex(0);
                Swal.fire('ลบเรียบร้อยแล้ว', '', 'success');
            } catch (err) {
                console.error('Error deleting receipt:', err);
                Swal.fire('ลบไม่สำเร็จ', '', 'error');
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const re = receipts[activeReceiptIndex];

        if (!re.amount || isNaN(re.amount)) {
            Swal.fire('กรุณาระบุยอดชำระให้ถูกต้อง', '', 'warning');
            return;
        }

        const formData = new FormData();
        formData.append('invoice_id', invoiceId);
        formData.append('receipt_date', re.receipt_date);
        formData.append('payment_method', re.payment_method);
        formData.append('bank_account', re.bank_account);
        formData.append('amount', parseFloat(re.amount));
        formData.append('payment_date', re.payment_date);
        formData.append('receipt_note', re.receipt_note);
        if (re.attachment) formData.append('attachment', re.attachment);

        try {
            let res;
            if (re.id) {
                res = await axios.put(`${process.env.REACT_APP_API_URL}/api/receipts/${re.id}`, formData, {
                    headers: { Authorization: `Bearer ${token}` },
                });
            } else {
                res = await axios.post(`${process.env.REACT_APP_API_URL}/api/receipts`, formData, {
                    headers: { Authorization: `Bearer ${token}` },
                });
            }

            const newRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setReceipts(newRes.data || []);
            setActiveReceiptIndex(newRes.data.length - 1);
            if (onSuccess) onSuccess(res.data);
            if (onClose) onClose();

            Swal.fire('สำเร็จ', `เลขที่ใบเสร็จ: ${res.data.receipt_ref}`, 'success');
        } catch (err) {
            console.error('Error saving receipt:', err);
            Swal.fire('ไม่สามารถบันทึกได้', '', 'error');
        }
    };

    const current = receipts[activeReceiptIndex];

    if (!current) {
        return (
            <Card className="p-4 shadow-sm">
                <Card.Body className="text-center">
                    <p className="text-muted">🧾 กรุณากดปุ่ม <strong>➕</strong> เพื่อสร้างใบเสร็จใหม่ก่อน</p>
                    <Button variant="primary" onClick={handleAddReceiptTab}>➕ สร้างใบเสร็จ</Button>
                </Card.Body>
            </Card>
        );
    }

    return (
        <Card className="p-4 shadow-lg border-0 rounded-4">
            <Card.Body>
                <Card.Title className="mb-3 fw-bold fs-4 text-primary">📄 ฟอร์มบันทึกใบเสร็จรับเงิน</Card.Title>

                {current?.receipt_ref && (
                    <p className="text-muted mb-3">
                        <strong>เลขที่ใบเสร็จ:</strong> {current.receipt_ref}
                    </p>
                )}

                {invoice && (
                    <Card className="mb-3 bg-light border-0 shadow-sm">
                        <Card.Body className="py-2">
                            <strong>📄 เลขที่ใบแจ้งหนี้:</strong> {invoice.invoice_ref || '-'}<br />
                            <strong>💰 ยอดรวม:</strong> {parseFloat(invoice.total || 0).toLocaleString()} บาท<br />
                            <strong>✅ ยอดที่ชำระแล้ว:</strong> {totalPaid.toLocaleString()} บาท<br />
                            <strong>🧾 ยอดคงเหลือ:</strong> <span className={remaining > 0 ? 'text-danger fw-bold' : 'text-success fw-bold'}>{remaining} บาท
                            </span>

                        </Card.Body>
                    </Card>
                )}

                <Nav variant="pills" className="mb-3">
                    {receipts.map((r, idx) => (
                        <Nav.Item key={idx}>
                            <Nav.Link
                                active={idx === activeReceiptIndex}
                                onClick={() => setActiveReceiptIndex(idx)}
                                title={r.receipt_ref || `ใบเสร็จ #${idx + 1}`}
                            >
                                {r.receipt_ref ? r.receipt_ref : idx + 1}
                            </Nav.Link>
                        </Nav.Item>
                    ))}
                    <Nav.Item>
                        <Nav.Link onClick={handleAddReceiptTab}>➕</Nav.Link>
                    </Nav.Item>
                </Nav>


                <Form onSubmit={handleSubmit}>
                    <Row className="mb-3">
                        <Col md={6}>
                            <FloatingLabel label="📅 วันที่ออกใบเสร็จ">
                                <Form.Control
                                    type="date"
                                    value={current.receipt_date || ''}
                                    onChange={(e) => updateActiveReceipt('receipt_date', e.target.value)}
                                />
                            </FloatingLabel>
                        </Col>
                        <Col md={6}>
                            <FloatingLabel label="📆 วันที่รับเงิน">
                                <Form.Control
                                    type="date"
                                    value={current.payment_date || ''}
                                    onChange={(e) => updateActiveReceipt('payment_date', e.target.value)}
                                />
                            </FloatingLabel>
                        </Col>
                    </Row>

                    <Row className="mb-3">
                        <Col md={6}>
                            <FloatingLabel label="💳 รูปแบบการชำระเงิน">
                                <Form.Select
                                    value={current.payment_method || 'โอน'}
                                    onChange={(e) => updateActiveReceipt('payment_method', e.target.value)}
                                >
                                    <option value="โอน">โอน</option>
                                    <option value="เงินสด">เงินสด</option>
                                    <option value="เช็ค">เช็ค</option>
                                </Form.Select>
                            </FloatingLabel>
                        </Col>
                        <Col md={6}>
                            <FloatingLabel label="🏦 เข้าบัญชี (ถ้ามี)">
                                <Form.Control
                                    type="text"
                                    value={current.bank_account || ''}
                                    onChange={(e) => updateActiveReceipt('bank_account', e.target.value)}
                                />
                            </FloatingLabel>
                        </Col>
                    </Row>

                    <FloatingLabel label="💰 ยอดชำระเงิน (บาท)" className="mb-3">
                        <Form.Control
                            type="number"
                            className={isNaN(current.amount) || current.amount === '' ? 'is-invalid' : ''}
                            min="0"
                            step="0.01"
                            value={current.amount || ''}
                            onChange={(e) => updateActiveReceipt('amount', e.target.value)}
                            placeholder="0.00"
                        />
                    </FloatingLabel>

                    <Form.Group controlId="attachment" className="mb-3">
                        <Form.Label>📎 แนบหลักฐานการชำระเงิน</Form.Label>
                        <Form.Control
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            onChange={(e) => updateActiveReceipt('attachment', e.target.files[0])}
                        />
                        {current.attachment_url && (
                            <div className="mt-2">
                                <a
                                    href={current.attachment_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-outline-primary btn-sm"
                                >
                                    🔍 ดูไฟล์แนบเดิม
                                </a>
                            </div>
                        )}
                    </Form.Group>

                    <FloatingLabel label="📝 หมายเหตุเพิ่มเติม" className="mb-4">
                        <Form.Control
                            as="textarea"
                            style={{ height: '100px' }}
                            value={current.receipt_note || ''}
                            onChange={(e) => updateActiveReceipt('receipt_note', e.target.value)}
                            placeholder="..."
                        />
                    </FloatingLabel>

                    <div className="d-flex justify-content-end gap-2">
                        {current.id && (
                            <Button variant="danger" onClick={() => handleDelete(current.id)}>🗑 ลบ</Button>
                        )}
                        <Button variant="outline-secondary" onClick={onClose}>❌ ยกเลิก</Button>
                        <Button type="submit" variant="primary">
                            {current.id ? '💾 แก้ไขใบเสร็จ' : '💾 บันทึกใบเสร็จ'}
                        </Button>
                    </div>
                </Form>
            </Card.Body>
        </Card>
    );
}

export default ReceiptForm;
