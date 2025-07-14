import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, Form, Button, Row, Col, Alert, FloatingLabel, Spinner } from 'react-bootstrap';
import 'bootstrap-icons/font/bootstrap-icons.css';
import Swal from 'sweetalert2';

function InvoiceForm({ quotation, onClose }) {
    const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
    const [paymentMethod, setPaymentMethod] = useState('เต็มจำนวน');
    const [dueDate, setDueDate] = useState('');
    const [whtMode, setWhtMode] = useState('none');
    const [whtValue, setWhtValue] = useState(0);

    const isDisabled = !quotation?.invoice_ref; // ✅ ป้องกันกรอกถ้าไม่มี IV

    useEffect(() => {
        const fetchInvoiceData = async () => {
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`, {
                    headers: {
                        Authorization: `Bearer ${localStorage.getItem('token')}`,
                    },
                });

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
                console.error('เกิดข้อผิดพลาดในการโหลดข้อมูล invoice:', err);
            }
        };

        if (quotation?.id) {
            fetchInvoiceData();
        }
    }, [quotation?.id]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isDisabled) return;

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
            console.error('❌ บันทึกใบแจ้งหนี้ล้มเหลว:', error);
            Swal.fire({
                icon: 'error',
                title: 'เกิดข้อผิดพลาด',
                text: 'ไม่สามารถบันทึกใบแจ้งหนี้ได้',
            });
        }
    };

    return (

        <Card className="shadow-sm border-0 p-4">
            <h5 className="fw-bold mb-4">
                <i className="bi bi-file-earmark-text me-2" />ข้อมูลใบแจ้งหนี้ (Invoice)
            </h5>
            <Alert variant="light">
                <strong>เลขที่ใบเสนอราคา:</strong> {quotation?.quotation_no || ' - '}
                {quotation?.invoice_ref && (
                    <> | <strong>Ref:</strong> {quotation.invoice_ref}</>
                )}
            </Alert>

            {!quotation?.invoice_ref && (
                <Alert variant="warning" className="mb-3">
                    <i className="bi bi-exclamation-triangle-fill me-2" />
                    ยังไม่มีการยืนยันใบเสนอราคา กรุณายืนยันก่อนออกใบแจ้งหนี้
                </Alert>
            )}

            <Form onSubmit={handleSubmit}>
                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Label><i className="bi bi-calendar-date me-2" />วันที่ออกใบแจ้งหนี้</Form.Label>
                        <Form.Control
                            type="date"
                            value={invoiceDate}
                            onChange={(e) => setInvoiceDate(e.target.value)}
                            disabled={isDisabled}
                        />
                    </Col>

                    <Col md={6}>
                        <Form.Label><i className="bi bi-calendar-event me-2" />วันครบกำหนดชำระ</Form.Label>
                        <Form.Control
                            type="date"
                            value={dueDate}
                            onChange={(e) => setDueDate(e.target.value)}
                            disabled={isDisabled}
                        />
                    </Col>
                </Row>

                <Row className="mb-3">
                    <Col md={6}>
                        <Form.Label><i className="bi bi-credit-card me-2" />วิธีการชำระเงิน</Form.Label>
                        <Form.Select
                            value={paymentMethod}
                            onChange={(e) => setPaymentMethod(e.target.value)}
                            disabled={isDisabled}
                        >
                            <option>เต็มจำนวน</option>
                            <option>ผ่อน</option>
                        </Form.Select>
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
                                <option value="none">ไม่มี</option>
                                <option value="percent">ระบุเป็น %</option>
                                <option value="amount">ระบุจำนวน</option>
                                <option value="1">1%</option>
                                <option value="1.5">1.5%</option>
                                <option value="3">3%</option>
                                <option value="5">5%</option>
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
                {/* 🔢 สรุปรายละเอียดทางการเงิน */}
                <Row className="mt-4">
                    <Col md={4}>
                        <div><strong>ยอดก่อนหักภาษี (Subtotal):</strong></div>
                        <div>{Number(quotation.subtotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท</div>
                    </Col>
                    <Col md={4}>
                        <div><strong>ยอดหัก ณ ที่จ่าย (WHT):</strong></div>
                        <div>
                            {whtMode === 'percent'
                                ? `${(quotation.subtotal * (whtValue / 100)).toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท (${whtValue}%)`
                                : whtMode === 'amount'
                                    ? `${Number(whtValue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} บาท`
                                    : '0.00 บาท'}
                        </div>
                    </Col>
                    <Col md={4}>
                        <div><strong>ยอดสุทธิ (หลังหักภาษี):</strong></div>
                        <div>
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

                <div className="text-end mt-4">
                    <Button variant="primary" type="submit" disabled={isDisabled}>
                        <i className="bi bi-save me-2" />บันทึกใบแจ้งหนี้
                    </Button>
                </div>
            </Form>
        </Card>
    );
}

export default InvoiceForm;

