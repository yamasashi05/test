import React, { useState, useEffect } from 'react';
import { Form, Row, Col, Button, Card, FloatingLabel } from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import Select from 'react-select';

function InvoiceFormCreate({ onSubmit, onClose }) {
    const [formData, setFormData] = useState({
        invoice_date: new Date().toISOString().slice(0, 10),
        due_date: '',
        payment_method: 'โอน',
        customer_name: '',
        customer_address: '',
        customer_tax_id: '',
        contact_name: '',
        contact_phone: '',
        project_name: '',
        discount: 0,
        wht_mode: 'none',
        wht_value: 0,
        vat_percent: 0,
        notes: '',
    });

    const [items, setItems] = useState([
        { description: '', quantity: 1, unit_price: 0, showDetails: false, remark: '', account_number: '' },
    ]);

    const [accounts, setAccounts] = useState([]);
    const token = localStorage.getItem('token');

    useEffect(() => {
        const fetchAccounts = async () => {
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/chart-of-accounts`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setAccounts(res.data || []);
            } catch (err) {
                console.error('❌ โหลดบัญชีผิดพลาด:', err);
            }
        };
        fetchAccounts();
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleItemChange = (index, field, value) => {
        const newItems = [...items];
        newItems[index][field] = value;
        setItems(newItems);
    };

    const addItem = () => setItems([...items, { description: '', quantity: 1, unit_price: 0, remark: '', account_number: '' }]);
    const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i));

    const subtotal = items.reduce(
        (sum, i) => sum + (parseFloat(i.quantity) || 0) * (parseFloat(i.unit_price) || 0),
        0
    );

    const afterDiscount = subtotal - (parseFloat(formData.discount) || 0);
    const vat = (afterDiscount * parseFloat(formData.vat_percent || 0)) / 100;

    const whtPercent = parseFloat(formData.wht_value);
    const wht =
        formData.wht_mode === 'percent' && !isNaN(whtPercent)
            ? (afterDiscount * whtPercent) / 100
            : formData.wht_mode === 'amount' && !isNaN(whtPercent)
                ? whtPercent
                : 0;

    const total = afterDiscount + vat - wht;

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.invoice_date || !formData.customer_name || !formData.customer_address) {
            Swal.fire('กรุณากรอกข้อมูลที่จำเป็น', '', 'warning');
            return;
        }

        const payload = {
            ...formData,
            items,
            subtotal,
            afterDiscount,
            vat,
            total,
            withholding_percent: formData.wht_mode === 'percent' ? whtPercent : 0,
            withholding_amount: formData.wht_mode === 'amount' ? wht : 0,
        };

        try {
            await axios.post(`${process.env.REACT_APP_API_URL}/api/invoices`, payload, {
                headers: { Authorization: `Bearer ${token}` },
            });
            Swal.fire('✅ สร้างใบแจ้งหนี้สำเร็จ', '', 'success');
            onSubmit?.();
            onClose?.();
        } catch (err) {
            console.error(err);
            Swal.fire('❌ บันทึกไม่สำเร็จ', '', 'error');
        }
    };

    const productOptions = accounts.map((acc) => ({
        value: acc.account_number,
        label: `${acc.account_number} - ${acc.account_name}`,
    }));

    return (
        <Form onSubmit={handleSubmit} className="p-3">
            <h4 className="mb-4 fw-bold text-primary">🧾 ใบแจ้งหนี้</h4>

            <Row className="mb-3">
                <Col md={6}>
                    <FloatingLabel label="📅 วันที่ออกใบแจ้งหนี้">
                        <Form.Control type="date" name="invoice_date" value={formData.invoice_date} onChange={handleChange} required />
                    </FloatingLabel>
                </Col>
                <Col md={6}>
                    <FloatingLabel label="📆 กำหนดชำระ">
                        <Form.Control type="date" name="due_date" value={formData.due_date} onChange={handleChange} />
                    </FloatingLabel>
                </Col>
            </Row>

            <FloatingLabel label="ชื่อลูกค้า *" className="mb-3">
                <Form.Control name="customer_name" value={formData.customer_name} onChange={handleChange} required />
            </FloatingLabel>

            <FloatingLabel label="ที่อยู่ลูกค้า *" className="mb-3">
                <Form.Control as="textarea" name="customer_address" value={formData.customer_address} onChange={handleChange} rows={2} required />
            </FloatingLabel>

            <Row className="mb-3">
                <Col md={4}>
                    <FloatingLabel label="เลขประจำตัวผู้เสียภาษี">
                        <Form.Control name="customer_tax_id" value={formData.customer_tax_id} onChange={handleChange} />
                    </FloatingLabel>
                </Col>
                <Col md={4}>
                    <FloatingLabel label="ผู้ติดต่อ">
                        <Form.Control name="contact_name" value={formData.contact_name} onChange={handleChange} />
                    </FloatingLabel>
                </Col>
                <Col md={4}>
                    <FloatingLabel label="เบอร์โทร">
                        <Form.Control name="contact_phone" value={formData.contact_phone} onChange={handleChange} />
                    </FloatingLabel>
                </Col>
            </Row>

            <h5 className="mt-4 mb-3 text-success">📦 รายการสินค้า</h5>
            {items.map((item, index) => (
                <Card key={index} className="mb-3 shadow-sm border-0">
                    <Card.Body>
                        <Row className="g-2 align-items-end">
                            <Col md={4}>
                                <Form.Group>
                                    <Form.Label>รายสินค้า</Form.Label>
                                    <Select
                                        options={productOptions}
                                        value={productOptions.find((opt) => opt.value === item.account_number)}
                                        onChange={(selected) => {
                                            handleItemChange(index, 'account_number', selected?.value || '');
                                            handleItemChange(index, 'description', selected?.label || '');
                                        }}
                                        placeholder="เลือกสินค้า..."
                                        menuPortalTarget={document.body}
                                        styles={{
                                            menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                                        }}
                                    />
                                </Form.Group>
                            </Col>
                            <Col md={2}>
                                <FloatingLabel label="จำนวน">
                                    <Form.Control
                                        type="number"
                                        value={item.quantity}
                                        onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                    />
                                </FloatingLabel>
                            </Col>
                            <Col md={2}>
                                <FloatingLabel label="ราคาต่อหน่วย">
                                    <Form.Control
                                        type="number"
                                        value={item.unit_price}
                                        onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
                                    />
                                </FloatingLabel>
                            </Col>
                            <Col md={3}>
                                <FloatingLabel label="หมายเหตุ / รายละเอียด">
                                    <Form.Control
                                        value={item.remark}
                                        onChange={(e) => handleItemChange(index, 'remark', e.target.value)}
                                    />
                                </FloatingLabel>
                            </Col>
                            <Col md={1} className="text-end">
                                <Button variant="outline-danger" onClick={() => removeItem(index)}>
                                    <i className="bi bi-trash-fill" />
                                </Button>
                            </Col>
                        </Row>
                    </Card.Body>
                </Card>
            ))}

            <Button variant="outline-secondary" className="mb-4" onClick={addItem}>
                ➕ เพิ่มรายการสินค้า
            </Button>

            <Row className="mb-4">
                <Col md={4}>
                    <FloatingLabel label="ส่วนลด">
                        <Form.Control type="number" name="discount" value={formData.discount} onChange={handleChange} />
                    </FloatingLabel>
                </Col>
                <Col md={4}>
                    <FloatingLabel label="หัก ณ ที่จ่าย">
                        <Form.Select name="wht_mode" value={formData.wht_mode} onChange={handleChange}>
                            <option value="none">ไม่มี</option>
                            <option value="percent">ระบุเป็น %</option>
                            <option value="amount">ระบุจำนวน</option>
                        </Form.Select>
                    </FloatingLabel>
                </Col>
                <Col md={4}>
                    {(formData.wht_mode === 'percent' || formData.wht_mode === 'amount') && (
                        <FloatingLabel label="ระบุค่า">
                            <Form.Control
                                type="number"
                                name="wht_value"
                                value={formData.wht_value}
                                onChange={handleChange}
                            />
                        </FloatingLabel>
                    )}
                </Col>
                <Col md={4}>
                    <FloatingLabel label="VAT (%)">
                        <Form.Control
                            type="number"
                            name="vat_percent"
                            value={formData.vat_percent}
                            onChange={handleChange}
                        />
                    </FloatingLabel>
                </Col>
            </Row>

            <Row className="text-end mb-3 text-secondary small">
                <Col>🧮 มูลค่ารวม: <strong>{subtotal.toFixed(2)}</strong> บาท</Col>
                <Col>💸 หลังหักส่วนลด: <strong>{afterDiscount.toFixed(2)}</strong> บาท</Col>
                <Col>➕ VAT: <strong>{vat.toFixed(2)}</strong> บาท</Col>
                <Col>✅ ยอดสุทธิ: <strong>{total.toFixed(2)}</strong> บาท</Col>
            </Row>

            <FloatingLabel label="หมายเหตุ" className="mb-4">
                <Form.Control as="textarea" name="notes" value={formData.notes} onChange={handleChange} />
            </FloatingLabel>

            <div className="d-flex justify-content-between mt-4">
                <Button variant="outline-secondary" onClick={onClose}>❌ ยกเลิก</Button>
                <Button type="submit" variant="primary">✅ บันทึก</Button>
            </div>
        </Form>
    );
}

export default InvoiceFormCreate;