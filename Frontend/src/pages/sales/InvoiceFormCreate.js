import React, { useState, useEffect } from 'react';
import { Form, Row, Col, Button, Card, FloatingLabel, Container } from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import Select from 'react-select';

function InvoiceFormCreate({ quotation, onClose, onSubmit, companyId, teamId, created_by_username }) {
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

    useEffect(() => {
        if (quotation) {
            const {
                invoice_date,
                due_date,
                payment_method,
                customer_name,
                customer_address,
                customer_tax_id,
                contact_name,
                contact_phone,
                project_name,
                discount,
                wht_mode,
                wht_value,
                vat_percent,
                notes,
                items: loadedItems = [],
            } = quotation;

            setFormData({
                invoice_date: invoice_date?.slice(0, 10) || '',
                due_date: due_date?.slice(0, 10) || '',
                payment_method,
                customer_name,
                customer_address,
                customer_tax_id,
                contact_name,
                contact_phone,
                project_name,
                discount,
                wht_mode,
                wht_value,
                vat_percent,
                notes,
            });

            if (loadedItems.length > 0) {
                setItems(
                    loadedItems.map((item) => ({
                        ...item,
                        showDetails: false,
                    }))
                );
            }
        }
    }, [quotation]);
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

        const payload = {
            company_id: companyId,
            team_id: teamId,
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
            if (quotation?.id) {
                await axios.put(`${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`, payload, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                await Swal.fire({
                    title: '✅ อัปเดตใบแจ้งหนี้แล้ว',
                    timer: 1000,
                    timerProgressBar: true,
                    showConfirmButton: false,
                });
            } else {
                await axios.post(`${process.env.REACT_APP_API_URL}/api/invoices`, payload, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                await Swal.fire({
                    title: '✅ สร้างใบแจ้งหนี้สำเร็จ',
                    timer: 1000,
                    timerProgressBar: true,
                    showConfirmButton: false,
                });
            }

            onSubmit?.();
            // onClose?.();
        } catch (err) {
            console.error(err);
            Swal.fire('❌ เกิดข้อผิดพลาดในการบันทึก', '', 'error');
        }
    };

    return (
        <Container className="py-4">
            <Card className="shadow-lg border-0">
                <Card.Body>
                    <Form onSubmit={handleSubmit}>
                        <h4 className="mb-4 fw-bold text-primary text-center">
                            🧾 สร้างใบแจ้งหนี้ (Invoice)
                        </h4>

                        <Card className="mb-4">
                            <Card.Body>
                                <Row className="mb-3">
                                    <Col md={6}>
                                        <FloatingLabel label="📅 วันที่ออกใบแจ้งหนี้ *">
                                            <Form.Control
                                                type="date"
                                                name="invoice_date"
                                                value={formData.invoice_date}
                                                onChange={handleChange}
                                                required
                                            />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={6}>
                                        <FloatingLabel label="📆 กำหนดชำระ">
                                            <Form.Control
                                                type="date"
                                                name="due_date"
                                                value={formData.due_date}
                                                onChange={handleChange}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                </Row>

                                <FloatingLabel label="👤 ชื่อลูกค้า *" className="mb-3">
                                    <Form.Control
                                        name="customer_name"
                                        value={formData.customer_name}
                                        onChange={handleChange}
                                        placeholder="กรอกชื่อลูกค้า"
                                        required
                                    />
                                </FloatingLabel>

                                <FloatingLabel label="🏠 ที่อยู่ลูกค้า *" className="mb-3">
                                    <Form.Control
                                        as="textarea"
                                        name="customer_address"
                                        rows={2}
                                        placeholder="กรอกที่อยู่ลูกค้า"
                                        value={formData.customer_address}
                                        onChange={handleChange}
                                        required
                                    />
                                </FloatingLabel>

                                <Row className="mb-3">
                                    <Col md={4}>
                                        <FloatingLabel label="🧾 เลขประจำตัวผู้เสียภาษี">
                                            <Form.Control
                                                name="customer_tax_id"
                                                value={formData.customer_tax_id}
                                                onChange={handleChange}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={4}>
                                        <FloatingLabel label="👨‍💼 ผู้ติดต่อ">
                                            <Form.Control
                                                name="contact_name"
                                                value={formData.contact_name}
                                                onChange={handleChange}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={4}>
                                        <FloatingLabel label="📞 เบอร์โทรศัพท์">
                                            <Form.Control
                                                name="contact_phone"
                                                value={formData.contact_phone}
                                                onChange={handleChange}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                </Row>

                                <FloatingLabel label="📌 ชื่อโปรเจกต์" className="mb-4">
                                    <Form.Control
                                        name="project_name"
                                        value={formData.project_name}
                                        onChange={handleChange}
                                    />
                                </FloatingLabel>
                            </Card.Body>
                        </Card>

                        <Card className="mb-4">
                            <Card.Body>
                                <h5 className="mb-3 text-success">
                                    📦 รายการสินค้า / บริการ
                                </h5>
                                {items.map((item, index) => (
                                    <Card key={index} className="mb-3 border-0 shadow-sm">
                                        <Card.Body>
                                            <Row className="g-2 align-items-end">
                                                <Col md={5}>
                                                    <Form.Group className="mb-2">
                                                        <Form.Label>📚 รายการบัญชี</Form.Label>
                                                        <Select
                                                            options={accounts.map((a) => ({
                                                                value: { code: a.account_number, name: a.account_name },
                                                                label: `${a.account_number} - ${a.account_name}`,
                                                            }))}
                                                            value={accounts
                                                                .map((a) => ({
                                                                    value: { code: a.account_number, name: a.account_name },
                                                                    label: `${a.account_number} - ${a.account_name}`,
                                                                }))
                                                                .find(
                                                                    (opt) =>
                                                                        opt.value.code === item.product_code &&
                                                                        opt.value.name === item.description
                                                                ) || null}
                                                            onChange={(selected) => {
                                                                handleItemChange(index, 'product_code', selected.value.code);
                                                                handleItemChange(index, 'description', selected.value.name);
                                                            }}
                                                            placeholder="🔍 พิมพ์เลขบัญชีหรือชื่อบัญชี..."
                                                            isSearchable
                                                            menuPortalTarget={document.body}
                                                            styles={{
                                                                menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                                                            }}
                                                        />
                                                    </Form.Group>
                                                </Col>
                                                <Col md={2}>
                                                    <FloatingLabel label="🔢 จำนวน">
                                                        <Form.Control
                                                            type="number"
                                                            value={item.quantity}
                                                            onChange={(e) =>
                                                                handleItemChange(index, 'quantity', e.target.value)
                                                            }
                                                        />
                                                    </FloatingLabel>
                                                </Col>
                                                <Col md={2}>
                                                    <FloatingLabel label="💰 ราคาต่อหน่วย">
                                                        <Form.Control
                                                            type="number"
                                                            value={item.unit_price}
                                                            onChange={(e) =>
                                                                handleItemChange(index, 'unit_price', e.target.value)
                                                            }
                                                        />
                                                    </FloatingLabel>
                                                </Col>
                                                <Col md={2}>
                                                    <FloatingLabel label="📊 รวม">
                                                        <Form.Control
                                                            plaintext
                                                            readOnly
                                                            className="fw-bold text-end"
                                                            value={(item.quantity * item.unit_price).toFixed(2)}
                                                        />
                                                    </FloatingLabel>
                                                </Col>
                                                <Col md={1} className="text-end">
                                                    <Button
                                                        variant="outline-danger"
                                                        onClick={() => removeItem(index)}
                                                        size="sm"
                                                    >
                                                        <i className="bi bi-trash-fill" />
                                                    </Button>
                                                </Col>
                                            </Row>

                                            <div className="d-flex justify-content-between mt-2">
                                                <small className="text-muted"># รายการที่ {index + 1}</small>
                                                <Button
                                                    variant="link"
                                                    className="p-0 text-decoration-none"
                                                    onClick={() =>
                                                        handleItemChange(index, 'showDetails', !item.showDetails)
                                                    }
                                                >
                                                    {item.showDetails
                                                        ? '🔽 ซ่อนรายละเอียด'
                                                        : '➕ เพิ่มรายละเอียด'}
                                                </Button>
                                            </div>

                                            {item.showDetails && (
                                                <Row className="mt-3">
                                                    <Col md={12}>
                                                        <FloatingLabel label="📝 หมายเหตุเพิ่มเติม">
                                                            <Form.Control
                                                                value={item.remark || ''}
                                                                onChange={(e) =>
                                                                    handleItemChange(index, 'remark', e.target.value)
                                                                }
                                                            />
                                                        </FloatingLabel>
                                                    </Col>
                                                </Row>
                                            )}
                                        </Card.Body>
                                    </Card>
                                ))}

                                <Button variant="outline-primary" className="mb-2" onClick={addItem}>
                                    ➕ เพิ่มรายการสินค้า
                                </Button>
                            </Card.Body>
                        </Card>

                        <Card className="mb-4">
                            <Card.Body>
                                <Row className="mb-4">
                                    <Col md={3}>
                                        <FloatingLabel label="💸 ส่วนลด">
                                            <Form.Control
                                                type="number"
                                                name="discount"
                                                value={formData.discount}
                                                onChange={handleChange}
                                            />
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={3}>
                                        <FloatingLabel label="📤 หัก ณ ที่จ่าย">
                                            <Form.Select
                                                name="wht_mode"
                                                value={formData.wht_mode}
                                                onChange={handleChange}
                                            >
                                                <option value="none">ไม่มี</option>
                                                <option value="percent">ระบุเป็น %</option>
                                                <option value="amount">ระบุจำนวน</option>
                                            </Form.Select>
                                        </FloatingLabel>
                                    </Col>
                                    <Col md={3}>
                                        {(formData.wht_mode === 'percent' ||
                                            formData.wht_mode === 'amount') && (
                                                <FloatingLabel label="📐 ระบุค่า">
                                                    <Form.Control
                                                        type="number"
                                                        name="wht_value"
                                                        value={formData.wht_value}
                                                        onChange={handleChange}
                                                    />
                                                </FloatingLabel>
                                            )}
                                    </Col>
                                    <Col md={3}>
                                        <FloatingLabel label="🔺 VAT (%)">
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
                                    <Col>💵 หลังหักส่วนลด: <strong>{afterDiscount.toFixed(2)}</strong> บาท</Col>
                                    <Col>➕ VAT: <strong>{vat.toFixed(2)}</strong> บาท</Col>
                                    <Col>✅ ยอดสุทธิ: <strong>{total.toFixed(2)}</strong> บาท</Col>
                                </Row>
                            </Card.Body>
                        </Card>

                        <Card className="mb-4">
                            <Card.Body>
                                <FloatingLabel label="🗒️ หมายเหตุ">
                                    <Form.Control
                                        as="textarea"
                                        name="notes"
                                        value={formData.notes}
                                        onChange={handleChange}
                                    />
                                </FloatingLabel>
                            </Card.Body>
                        </Card>

                        <div className="d-flex justify-content-between mt-4">
                            <Button variant="outline-secondary" onClick={onClose}>
                                ❌ ยกเลิก
                            </Button>
                            <Button type="submit" variant="primary">
                                ✅ บันทึก
                            </Button>
                        </div>
                    </Form>
                </Card.Body>
            </Card>
        </Container>
    );
}

export default InvoiceFormCreate;