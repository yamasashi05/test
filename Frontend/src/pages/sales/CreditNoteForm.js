import React, { useState, useEffect } from 'react';
import {
    Form, Button, FloatingLabel, Row, Col, Card, Nav, Badge,
    OverlayTrigger, Tooltip, Spinner, Alert, Table
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import Select from 'react-select';

function CreditNoteForm({ quotation, company, teamId, onClose }) {
    const token = localStorage.getItem('token');
    const [form, setForm] = useState({
        credit_note_no: '',
        credit_note_date: new Date().toISOString().slice(0, 10),
        reason: '',
        note: '',
        iv_id: quotation?.id || '',      // รหัส invoice เริ่มต้น (ถ้ามี)
        iv_ref: quotation?.invoice_ref || '', // เลขที่ใบแจ้งหนี้ (invoice_ref)
    });

    const [allIVs, setAllIVs] = useState([]);   // รายการ IV (quotation ที่เป็นใบแจ้งหนี้)
    const [items, setItems] = useState([]);     // สินค้าใน IV
    const [loadingItems, setLoadingItems] = useState(false);
    const [saving, setSaving] = useState(false);

    // 1. โหลดรายชื่อ IV (เฉพาะบริษัทนี้)
    useEffect(() => {
        async function fetchIVs() {
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations`, {
                    params: {
                        company_id: company?.id,
                        team_id: teamId || quotation?.team_id,    // ✅ ต้องมี team_id ด้วย!
                        is_invoice: 1
                    },
                    headers: { Authorization: `Bearer ${token}` }
                });
                setAllIVs(res.data?.data || []); // แก้ตาม structure backend (ถ้า res.data มี .data)
            } catch (err) {
                setAllIVs([]);
                console.error('❌ ดึงรายชื่อ IV ไม่สำเร็จ', err);
            }
        }
        if (company?.id && (teamId || quotation?.team_id)) fetchIVs();
    }, [company, teamId, quotation, token]);

    // 2. โหลดรายละเอียด IV และ items เมื่อเลือก
    useEffect(() => {
        async function fetchIVDetail() {
            if (!form.iv_id) return;
            setLoadingItems(true);
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${form.iv_id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                // set iv_ref อัตโนมัติ
                setForm(f => ({
                    ...f,
                    iv_ref: res.data.invoice_ref,
                    credit_note_no: `CN-${res.data.invoice_ref || ''}` // ตัวอย่าง auto gen
                }));
                // set items
                setItems(
                    (res.data.items || []).map(it => ({
                        ...it,
                        cn_quantity: 0,
                        cn_unit_price: it.unit_price,
                        cn_description: it.description
                    }))
                );
            } catch (err) {
                setItems([]);
                console.error('❌ ดึงข้อมูล IV ไม่สำเร็จ', err);
            } finally {
                setLoadingItems(false);
            }
        }
        if (form.iv_id) fetchIVDetail();
        // eslint-disable-next-line
    }, [form.iv_id, token]);

    // ถ้าเปิดฟอร์มพร้อมกับ quotationData, preload
    useEffect(() => {
        if (quotation?.id && (!form.iv_id || form.iv_id !== quotation.id)) {
            setForm(f => ({
                ...f,
                iv_id: quotation.id,
                iv_ref: quotation.invoice_ref,
                credit_note_no: `CN-${quotation.invoice_ref || ''}-${new Date().getFullYear()}`
            }));
            setItems(
                (quotation.items || []).map(it => ({
                    ...it,
                    cn_quantity: 0,
                    cn_unit_price: it.unit_price,
                    cn_description: it.description
                }))
            );
        }
        // eslint-disable-next-line
    }, [quotation]);

    // handle เปลี่ยนค่าในฟอร์ม
    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
    };

    // handle เปลี่ยนจำนวนสินค้า/ราคา/คำอธิบายในรายการ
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
    // VAT
    const vat_percent = quotation?.vat_percent || 0;
    const vat_amount = vat_percent ? amount * (Number(vat_percent) / 100) : 0;

    // handle submit
    const handleSubmit = async (e) => {
        e.preventDefault();
        // if (!form.credit_note_no || amount <= 0) {
        //     Swal.fire('กรุณากรอกเลขที่ใบลดหนี้ และจำนวนคืนมากกว่า 0', '', 'warning');
        //     return;
        // }
        setSaving(true);
        try {
            const payload = {
                quotation_id: form.iv_id,
                credit_note_no: form.credit_note_no,
                credit_note_date: form.credit_note_date,
                amount: amount,
                vat_amount: vat_amount,
                reason: form.reason,
                note: form.note,
                items: items
                    .filter(it => Number(it.cn_quantity) > 0)
                    .map(it => ({
                        ref_item_id: it.id,
                        product_code: it.product_code,
                        description: it.cn_description,
                        quantity: it.cn_quantity,
                        unit_price: it.cn_unit_price,
                        remark: it.remark,
                    })),
            };
            await axios.post(`${process.env.REACT_APP_API_URL}/api/credit-notes`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            Swal.fire('✅ บันทึกสำเร็จ', 'สร้างใบลดหนี้เรียบร้อย', 'success');
            if (onClose) onClose();
        } catch (err) {
            Swal.fire('❌ เกิดข้อผิดพลาด', err.response?.data?.error || err.message, 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <Card className="shadow-sm border-0" style={{ maxWidth: 900, margin: '0 auto' }}>
            <Card.Header className="bg-white pb-2 pt-3 px-4 border-0">
                <div className="d-flex justify-content-between align-items-center">
                    <span className="fs-5 fw-bold">
                        <i className="bi bi-journal-x me-2 text-danger" />
                        สร้างใบลดหนี้ (Credit Note)
                    </span>
                    <Badge bg="light" text="dark" className="fw-normal">
                        <i className="bi bi-hash"></i> {form.credit_note_no || 'CN-XXXX'}
                    </Badge>
                </div>
            </Card.Header>
            <Card.Body className="px-4 pt-3 pb-2">
                <Form onSubmit={handleSubmit}>
                    {/* เลือก Invoice (react-select) */}
                    <Row>
                        <Col md={8}>
                            <Form.Group className="mb-3">
                                <Form.Label>
                                    <i className="bi bi-file-earmark-text me-1" />
                                    ค้นหาใบแจ้งหนี้ (Invoice) <span className="text-danger">*</span>
                                </Form.Label>
                                <Select
                                    name="iv_id"
                                    value={allIVs.find(iv => iv.id === form.iv_id) || null}
                                    onChange={option =>
                                        setForm(f => ({
                                            ...f,
                                            iv_id: option ? option.id : '',
                                            iv_ref: option ? (option.invoice_ref || option.quotation_no) : '',
                                        }))
                                    }
                                    options={allIVs}
                                    getOptionLabel={iv =>
                                        `${iv.invoice_ref || iv.quotation_no} : ${iv.customer_name || ''}`
                                    }
                                    getOptionValue={iv => iv.id}
                                    placeholder="ค้นหาเลขที่ IV หรือชื่อลูกค้า..."
                                    isClearable
                                    className="mb-2"
                                    styles={{
                                        control: (base) => ({
                                            ...base,
                                            borderRadius: 10,
                                            borderColor: '#dee2e6',
                                            minHeight: 44,
                                            boxShadow: 'none'
                                        }),
                                        menu: provided => ({ ...provided, zIndex: 9999 }),
                                        container: provided => ({ ...provided, minWidth: 200 }),
                                    }}
                                />
                            </Form.Group>
                        </Col>
                        <Col md={4}>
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
                                    onChange={handleFormChange}
                                    readOnly
                                    className="bg-light"
                                />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
                            <Form.Group className="mb-3">
                                <Form.Label>
                                    <i className="bi bi-journal-x me-1" />
                                    เลขที่ใบลดหนี้ <span className="text-danger">*</span>
                                </Form.Label>
                                <Form.Control
                                    name="credit_note_no"
                                    value={form.credit_note_no}
                                    onChange={handleFormChange}
                                    required
                                    autoFocus
                                />
                            </Form.Group>
                        </Col>
                    </Row>
                    <Row>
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
                                    placeholder="ระบุเหตุผล..."
                                />
                            </Form.Group>
                        </Col>
                        <Col md={6}>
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
                                    placeholder="หมายเหตุเพิ่มเติม"
                                />
                            </Form.Group>
                        </Col>
                    </Row>

                    {/* Step 2: รายการสินค้า */}
                    <div className="mb-4">
                        <h6 className="fw-bold text-primary mb-2">
                            <i className="bi bi-box-seam me-1" />
                            รายการที่ต้องการคืน/ลดหนี้ <span className="fw-normal text-muted">(แก้ไขได้ทุกช่อง)</span>
                        </h6>
                        {loadingItems && (
                            <Alert variant="info" className="py-2 px-3 mb-2">
                                <Spinner size="sm" /> กำลังโหลดรายการสินค้า...
                            </Alert>
                        )}
                        <Table size="sm" hover bordered className="bg-white rounded shadow-sm">
                            <thead>
                                <tr className="align-middle bg-light">
                                    <th>#</th>
                                    <th>สินค้า/บริการ</th>
                                    <th>จำนวนใน IV</th> {/* <== ปรับให้แก้ไขได้ */}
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
                                        {/* จำนวนใน IV (ปรับเป็นแก้ไขได้) */}
                                        <td>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                                value={it.quantity}
                                                onChange={e => handleItemChange(idx, 'quantity', Number(e.target.value))}
                                                style={{ width: 80, background: '#f9f9f9' }}
                                                placeholder="จำนวนใน IV"
                                            />
                                        </td>
                                        {/* จำนวนคืน */}
                                        <td>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                                max={it.quantity}
                                                value={it.cn_quantity}
                                                onChange={e =>
                                                    handleItemChange(
                                                        idx,
                                                        'cn_quantity',
                                                        Math.max(0, Math.min(Number(e.target.value), it.quantity))
                                                    )
                                                }
                                                style={{ width: 80, background: '#fff3cd' }}
                                                placeholder="จำนวนคืน"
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
                                                placeholder="ราคา/หน่วย"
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
                                        <td colSpan={6} className="text-center text-muted">
                                            ไม่พบรายการสินค้าในใบแจ้งหนี้นี้
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot>
                                <tr>
                                    <td colSpan={4} className="text-end fw-bold bg-light">รวมยอดลดหนี้</td>
                                    <td className="text-end fw-bold text-primary">{amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                </tr>
                                {vat_amount > 0 && (
                                    <tr>
                                        <td colSpan={4} className="text-end bg-light">VAT</td>
                                        <td className="text-end">{vat_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                    </tr>
                                )}
                                <tr>
                                    <td colSpan={4} className="text-end fw-bold bg-light">ยอดลดหนี้รวม (รวม VAT)</td>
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
                            <i className="bi bi-save2 me-1"></i> บันทึกใบลดหนี้
                        </Button>
                    </div>
                </Form>
            </Card.Body>
        </Card>
    );
}

export default CreditNoteForm;
