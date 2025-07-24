import React, { useState, useEffect } from 'react';
import {
    Form, Button, FloatingLabel, Row, Col, Card, Nav, Badge,
    OverlayTrigger, Tooltip, Spinner, Alert
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';

function ReceiptForm({ invoiceId, onSuccess, onClose }) {
    const [invoice, setInvoice] = useState(null);
    const [receipts, setReceipts] = useState([]);
    const [activeReceiptIndex, setActiveReceiptIndex] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const token = localStorage.getItem('token');
    const totalPaid = receipts.reduce((sum, r) => sum + parseFloat(r.amount || 0), 0);
    const remaining = (parseFloat(invoice?.total || 0) - totalPaid).toFixed(2);

    useEffect(() => {
        const fetchData = async () => {
            setLoading(true);
            setError('');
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
                    attachment: null,
                    attachment_url: r.attachment ? `${process.env.REACT_APP_API_URL}/${r.attachment}` : null
                }));
                setReceipts(transformed);
                setActiveReceiptIndex(0);
            } catch (err) {
                setError('เกิดข้อผิดพลาดในการโหลดข้อมูล');
                Swal.fire('เกิดข้อผิดพลาดในการโหลดข้อมูล', '', 'error');
            }
            setLoading(false);
        };
        if (invoiceId) fetchData();
    }, [invoiceId]);

    const handleAddReceiptTab = () => {
        const remainingAmount = Math.max(parseFloat(remaining || 0), 0);
        const newReceipt = {
            receipt_date: new Date().toISOString().slice(0, 10),
            payment_method: 'โอน',
            bank_account: '',
            amount: remainingAmount,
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
            setLoading(true);
            try {
                await axios.delete(`${process.env.REACT_APP_API_URL}/api/receipts/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setReceipts(res.data || []);
                setActiveReceiptIndex(0);
                Swal.fire({
                    title: 'ลบเรียบร้อยแล้ว',
                    icon: 'success',
                    timer: 1000,
                    showConfirmButton: false
                });
            } catch (err) {
                Swal.fire('ลบไม่สำเร็จ', '', 'error');
            }
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const re = receipts[activeReceiptIndex];
        if (!re.amount || isNaN(re.amount)) {
            Swal.fire('กรุณาระบุยอดชำระให้ถูกต้อง', '', 'warning');
            return;
        }
        setLoading(true);
        const formData = new FormData();
        formData.append('invoice_id', invoiceId);
        formData.append('receipt_date', re.receipt_date);
        formData.append('payment_method', re.payment_method);
        formData.append('bank_account', re.bank_account);
        formData.append('amount', parseFloat(re.amount));
        formData.append('payment_date', re.payment_date);
        formData.append('receipt_note', re.receipt_note);
        formData.append('receipt_type', re.receipt_type || 'RE');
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
            // if (onClose) onClose();
            Swal.fire({
                title: 'สำเร็จ',
                text: `เลขที่ใบเสร็จ: ${res.data.receipt_ref}`,
                icon: 'success',
                timer: 1000,
                showConfirmButton: false
            });
        } catch (err) {
            Swal.fire('ไม่สามารถบันทึกได้', '', 'error');
        }
        setLoading(false);
    };

    const current = receipts[activeReceiptIndex];

    if (loading) {
        return (
            <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '300px' }}>
                <Spinner animation="border" variant="primary" />
            </div>
        );
    }

    if (error) {
        return (
            <Alert variant="danger" className="mt-4">
                {error}
            </Alert>
        );
    }

    if (!current) {
        return (
            <Card className="p-4 shadow-sm border-0 rounded-4 bg-gradient" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #e0e7ff 100%)' }}>
                <Card.Body className="text-center">
                    <p className="text-muted fs-5">🧾 กรุณากดปุ่ม <strong>➕</strong> เพื่อสร้างใบเสร็จใหม่ก่อน</p>
                    <Button variant="primary" size="lg" onClick={handleAddReceiptTab}>
                        <i className="bi bi-plus-circle me-2"></i> สร้างใบเสร็จ
                    </Button>
                </Card.Body>
            </Card>
        );
    }

    return (
        <Card className="p-4 shadow-lg border-0 rounded-4" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #e0e7ff 100%)' }}>
            <Card.Body>
                <div className="d-flex align-items-center mb-3">
                    <Card.Title className="fw-bold fs-3 text-primary mb-0 flex-grow-1">
                        <i className="bi bi-receipt-cutoff me-2"></i> ฟอร์มบันทึกใบเสร็จรับเงิน
                    </Card.Title>
                    {current?.receipt_ref && (
                        <Badge bg="info" className="fs-6 ms-2">
                            {current.receipt_ref}
                        </Badge>
                    )}
                </div>

                {invoice && (
                    <Card className="mb-3 border-0 shadow-sm rounded-3" style={{ background: '#f1f5f9' }}>
                        <Card.Body className="py-2">
                            <Row>
                                <Col md={4} xs={12} className="mb-2 mb-md-0">
                                    <strong><i className="bi bi-file-earmark-text me-1"></i> เลขที่ใบแจ้งหนี้:</strong>
                                    <div className="fs-6">{invoice.invoice_ref || '-'}</div>
                                </Col>
                                <Col md={4} xs={12} className="mb-2 mb-md-0">
                                    <strong><i className="bi bi-cash-coin me-1"></i> ยอดรวม:</strong>
                                    <div className="fs-6">{parseFloat(invoice.total || 0).toLocaleString()} บาท</div>
                                </Col>
                                <Col md={4} xs={12}>
                                    <strong><i className="bi bi-check2-circle me-1"></i> ยอดที่ชำระแล้ว:</strong>
                                    <div className="fs-6">{totalPaid.toLocaleString()} บาท</div>
                                    <strong><i className="bi bi-wallet2 me-1"></i> ยอดคงเหลือ:</strong>
                                    <span className={remaining > 0 ? 'text-danger fw-bold ms-1' : 'text-success fw-bold ms-1'}>
                                        {remaining} บาท
                                    </span>
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>
                )}

                <Nav variant="pills" className="mb-4 justify-content-center">
                    {receipts.map((r, idx) => (
                        <Nav.Item key={idx}>
                            <OverlayTrigger
                                placement="top"
                                overlay={
                                    <Tooltip>
                                        {r.receipt_ref || `ใบเสร็จ #${idx + 1}`}
                                    </Tooltip>
                                }
                            >
                                <Nav.Link
                                    active={idx === activeReceiptIndex}
                                    onClick={() => setActiveReceiptIndex(idx)}
                                    className="rounded-pill px-4"
                                >
                                    <i className="bi bi-receipt me-1"></i>
                                    {r.receipt_ref ? r.receipt_ref : `#${idx + 1}`}
                                </Nav.Link>
                            </OverlayTrigger>
                        </Nav.Item>
                    ))}
                    <Nav.Item>
                        <Nav.Link onClick={handleAddReceiptTab} className="rounded-pill px-4 text-success">
                            <i className="bi bi-plus-circle me-1"></i>
                        </Nav.Link>
                    </Nav.Item>
                </Nav>

                <Form onSubmit={handleSubmit} className="mt-2">
                    <Row className="mb-3">
                        <Col md={6}>
                            <FloatingLabel label="📅 วันที่ออกใบเสร็จ">
                                <Form.Control
                                    type="date"
                                    value={current.receipt_date || ''}
                                    onChange={(e) => updateActiveReceipt('receipt_date', e.target.value)}
                                    className="shadow-sm"
                                    required
                                />
                            </FloatingLabel>
                        </Col>
                        <Col md={6}>
                            <FloatingLabel label="📆 วันที่รับเงิน">
                                <Form.Control
                                    type="date"
                                    value={current.payment_date || ''}
                                    onChange={(e) => updateActiveReceipt('payment_date', e.target.value)}
                                    className="shadow-sm"
                                />
                            </FloatingLabel>
                        </Col>
                    </Row>
                    <FloatingLabel label="ประเภทใบเสร็จ" className="mb-3">
                        <Form.Select
                            value={current.receipt_type || 'RE'}
                            onChange={e => updateActiveReceipt('receipt_type', e.target.value)}
                            className="shadow-sm"
                        >
                            <option value="RE">RE - ใบเสร็จรับเงิน</option>
                            <option value="TAX">TAX - ใบกำกับภาษี</option>
                            <option value="RI">RI - ใบรับเงิน</option>
                        </Form.Select>
                    </FloatingLabel>

                    <Row className="mb-3">
                        <Col md={6}>
                            <FloatingLabel label="💳 รูปแบบการชำระเงิน">
                                <Form.Select
                                    value={current.payment_method || 'โอน'}
                                    onChange={(e) => updateActiveReceipt('payment_method', e.target.value)}
                                    className="shadow-sm"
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
                                    className="shadow-sm"
                                />
                            </FloatingLabel>
                        </Col>
                    </Row>

                    <FloatingLabel label="💰 ยอดชำระเงิน (บาท)" className="mb-3">
                        <Form.Control
                            type="number"
                            className={`shadow-sm ${isNaN(current.amount) || current.amount === '' ? 'is-invalid' : 'is-valid'}`}
                            min="0"
                            step="0.01"
                            value={current.amount || ''}
                            onChange={(e) => updateActiveReceipt('amount', e.target.value)}
                            placeholder="0.00"
                            required
                        />
                        <Form.Control.Feedback type="invalid">
                            กรุณาระบุยอดชำระให้ถูกต้อง
                        </Form.Control.Feedback>
                    </FloatingLabel>

                    <Form.Group controlId="attachment" className="mb-3">
                        <Form.Label>📎 แนบหลักฐานการชำระเงิน</Form.Label>
                        <Form.Control
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            onChange={(e) => updateActiveReceipt('attachment', e.target.files[0])}
                            className="shadow-sm"
                        />
                        {current.attachment_url && (
                            <div className="mt-2">
                                <a
                                    href={current.attachment_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-outline-primary btn-sm rounded-pill"
                                >
                                    <i className="bi bi-file-earmark-arrow-down me-1"></i> ดูไฟล์แนบเดิม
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
                            className="shadow-sm"
                        />
                    </FloatingLabel>

                    <div className="d-flex justify-content-end gap-2 mt-4">
                        {current.id && (
                            <Button variant="danger" onClick={() => handleDelete(current.id)} className="rounded-pill px-4">
                                <i className="bi bi-trash me-1"></i> ลบ
                            </Button>
                        )}
                        <Button variant="outline-secondary" onClick={onClose} className="rounded-pill px-4">
                            <i className="bi bi-x-circle me-1"></i> ยกเลิก
                        </Button>
                        <Button type="submit" variant="primary" className="rounded-pill px-4">
                            <i className="bi bi-save me-1"></i>
                            {current.id ? 'แก้ไขใบเสร็จ' : 'บันทึกใบเสร็จ'}
                        </Button>
                    </div>
                </Form>
            </Card.Body>
        </Card>
    );
}

export default ReceiptForm;
