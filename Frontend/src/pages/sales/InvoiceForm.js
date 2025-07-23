import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
    Card,
    Form,
    Button,
    Row,
    Col,
    Alert,
    FloatingLabel,
    Spinner,
    Container,
    Badge,
    OverlayTrigger,
    Tooltip,
} from 'react-bootstrap';
import 'bootstrap-icons/font/bootstrap-icons.css';
import Swal from 'sweetalert2';

function InvoiceForm({ quotation, onClose }) {
    const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
    const [paymentMethod, setPaymentMethod] = useState('เต็มจำนวน');
    const [dueDate, setDueDate] = useState('');
    const [whtMode, setWhtMode] = useState('none');
    const [whtValue, setWhtValue] = useState(0);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const isDisabled = !quotation?.invoice_ref || saving;

    useEffect(() => {
        const fetchInvoiceData = async () => {
            setLoading(true);
            setError('');
            try {
                const res = await axios.get(
                    `${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`,
                    {
                        headers: {
                            Authorization: `Bearer ${localStorage.getItem('token')}`,
                        },
                    }
                );
                const data = res.data;
                if (data) {
                    setInvoiceDate(data.invoice_date || new Date().toISOString().slice(0, 10));
                    setDueDate(data.due_date || '');
                    setPaymentMethod(data.payment_method || 'เต็มจำนวน');
                    setWhtMode(data.wht_mode || 'none');
                    if (data.wht_mode === 'percent') {
                        setWhtValue(data.withholding_percent || 0);
                    } else if (data.wht_mode === 'amount') {
                        setWhtValue(data.withholding_amount || 0);
                    } else {
                        setWhtValue(0);
                    }
                }
            } catch (err) {
                setError('เกิดข้อผิดพลาดในการโหลดข้อมูลใบแจ้งหนี้');
            } finally {
                setLoading(false);
            }
        };

        if (quotation?.id) {
            fetchInvoiceData();
        }
    }, [quotation?.id]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isDisabled) return;
        setSaving(true);
        setError('');
        try {
            await axios.put(
                `${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`,
                {
                    invoice_date: invoiceDate,
                    due_date: dueDate,
                    payment_method: paymentMethod,
                    wht_mode: whtMode,
                    wht_value: whtValue,
                },
                {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem('token')}`,
                    },
                }
            );
            Swal.fire({
                icon: 'success',
                title: 'บันทึกสำเร็จ',
                text: 'ใบแจ้งหนี้ถูกบันทึกเรียบร้อยแล้ว',
                timer: 2000,
                showConfirmButton: false,
            });
            onClose?.();
        } catch (error) {
            setError('ไม่สามารถบันทึกใบแจ้งหนี้ได้');
            Swal.fire({
                icon: 'error',
                title: 'เกิดข้อผิดพลาด',
                text: 'ไม่สามารถบันทึกใบแจ้งหนี้ได้',
            });
        } finally {
            setSaving(false);
        }
    };

    // Modern WHT options
    const whtOptions = [
        { value: 'none', label: 'ไม่มี' },
        { value: 'percent', label: 'ระบุเป็น %' },
        { value: 'amount', label: 'ระบุจำนวน' },
        { value: '1', label: '1%' },
        { value: '1.5', label: '1.5%' },
        { value: '3', label: '3%' },
        { value: '5', label: '5%' },
    ];

    // Tooltip helper
    const renderTooltip = (msg) => (
        <Tooltip>{msg}</Tooltip>
    );

    return (
        <Container fluid className="p-0">
            <Card className="shadow border-0 p-4 rounded-4" style={{ maxWidth: 700, margin: 'auto' }}>
                <div className="d-flex align-items-center mb-4">
                    <i className="bi bi-file-earmark-text fs-3 text-primary me-3" />
                    <h4 className="fw-bold mb-0">ข้อมูลใบแจ้งหนี้ (Invoice)</h4>
                    {saving && <Spinner animation="border" size="sm" className="ms-3" />}
                </div>
                <Alert variant="light" className="d-flex align-items-center justify-content-between">
                    <span>
                        <strong>เลขที่ใบเสนอราคา:</strong> {quotation?.quotation_no || ' - '}
                        {quotation?.invoice_ref && (
                            <> | <strong>Ref:</strong> <Badge bg="info">{quotation.invoice_ref}</Badge></>
                        )}
                    </span>
                    <OverlayTrigger
                        placement="left"
                        overlay={renderTooltip('ข้อมูลใบเสนอราคาที่เชื่อมโยงกับใบแจ้งหนี้')}
                    >
                        <i className="bi bi-info-circle text-secondary" />
                    </OverlayTrigger>
                </Alert>
                {!quotation?.invoice_ref && (
                    <Alert variant="warning" className="mb-3">
                        <i className="bi bi-exclamation-triangle-fill me-2" />
                        ยังไม่มีการยืนยันใบเสนอราคา กรุณายืนยันก่อนออกใบแจ้งหนี้
                    </Alert>
                )}
                {error && (
                    <Alert variant="danger" className="mb-3">
                        <i className="bi bi-x-circle me-2" />
                        {error}
                    </Alert>
                )}
                {loading ? (
                    <div className="text-center my-5">
                        <Spinner animation="border" variant="primary" />
                    </div>
                ) : (
                    <Form onSubmit={handleSubmit} autoComplete="off">
                        <Row className="mb-3">
                            <Col md={6}>
                                <FloatingLabel label="วันที่ออกใบแจ้งหนี้">
                                    <Form.Control
                                        type="date"
                                        value={invoiceDate}
                                        onChange={(e) => setInvoiceDate(e.target.value)}
                                        disabled={isDisabled}
                                    />
                                </FloatingLabel>
                            </Col>
                            <Col md={6}>
                                <FloatingLabel label="วันครบกำหนดชำระ">
                                    <Form.Control
                                        type="date"
                                        value={dueDate}
                                        onChange={(e) => setDueDate(e.target.value)}
                                        disabled={isDisabled}
                                    />
                                </FloatingLabel>
                            </Col>
                        </Row>
                        <Row className="mb-3">
                            <Col md={6}>
                                <FloatingLabel label="วิธีการชำระเงิน">
                                    <Form.Select
                                        value={paymentMethod}
                                        onChange={(e) => setPaymentMethod(e.target.value)}
                                        disabled={isDisabled}
                                    >
                                        <option>เต็มจำนวน</option>
                                        <option>ผ่อน</option>
                                    </Form.Select>
                                </FloatingLabel>
                            </Col>
                            <Col md={6}>
                                <FloatingLabel label="หัก ณ ที่จ่าย">
                                    <Form.Select
                                        value={
                                            whtMode === 'percent' && [1, 1.5, 3, 5].includes(whtValue)
                                                ? String(whtValue)
                                                : whtMode
                                        }
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            if (!isNaN(parseFloat(val))) {
                                                setWhtMode('percent');
                                                setWhtValue(parseFloat(val));
                                            } else {
                                                setWhtMode(val);
                                                setWhtValue(0);
                                            }
                                        }}
                                        disabled={isDisabled}
                                    >
                                        {whtOptions.map(opt => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </Form.Select>
                                    {(whtMode === 'percent' || whtMode === 'amount') && (
                                        <Form.Control
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={whtValue}
                                            onChange={(e) => setWhtValue(parseFloat(e.target.value) || 0)}
                                            placeholder={whtMode === 'percent' ? 'ระบุ %' : 'ระบุจำนวน'}
                                            className="mt-2"
                                            disabled={isDisabled}
                                        />
                                    )}
                                </FloatingLabel>
                            </Col>
                        </Row>
                        <Card className="mt-4 mb-3 border-0 shadow-sm bg-light">
                            <Card.Body>
                                <Row>
                                    <Col md={4} className="mb-2 mb-md-0">
                                        <div className="fw-semibold text-secondary">ยอดก่อนหักภาษี (Subtotal):</div>
                                        <div className="fs-5 text-dark">
                                            {Number(quotation.subtotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท
                                        </div>
                                    </Col>
                                    <Col md={4} className="mb-2 mb-md-0">
                                        <div className="fw-semibold text-secondary">ยอดหัก ณ ที่จ่าย (WHT):</div>
                                        <div className="fs-5 text-dark">
                                            {whtMode === 'percent'
                                                ? `${(quotation.subtotal * (whtValue / 100)).toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท (${whtValue}%)`
                                                : whtMode === 'amount'
                                                    ? `${Number(whtValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท`
                                                    : '0.00 บาท'}
                                        </div>
                                    </Col>
                                    <Col md={4}>
                                        <div className="fw-semibold text-secondary">ยอดสุทธิ (หลังหักภาษี):</div>
                                        <div className="fs-5 text-success">
                                            {(() => {
                                                const subtotal = Number(quotation.subtotal || 0);
                                                const wht = whtMode === 'percent'
                                                    ? subtotal * (whtValue / 100)
                                                    : whtMode === 'amount'
                                                        ? Number(whtValue || 0)
                                                        : 0;
                                                return `${(subtotal - wht).toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท`;
                                            })()}
                                        </div>
                                    </Col>
                                </Row>
                            </Card.Body>
                        </Card>
                        <div className="d-flex justify-content-between align-items-center mt-4">
                            <Button
                                variant="outline-secondary"
                                onClick={() => onClose?.()}
                                disabled={saving}
                            >
                                <i className="bi bi-x-lg me-2" /> ยกเลิก
                            </Button>
                            <Button
                                variant="primary"
                                type="submit"
                                disabled={isDisabled}
                                className="px-4"
                            >
                                <i className="bi bi-save me-2" />
                                {saving ? 'กำลังบันทึก...' : 'บันทึกใบแจ้งหนี้'}
                            </Button>
                        </div>
                    </Form>
                )}
            </Card>
        </Container>
    );
}

export default InvoiceForm;
