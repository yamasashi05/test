import React, { useState, useEffect } from 'react';
import {
    Form, Button, Row, Col, Card, Spinner, Alert, Table
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import Select from 'react-select';

function CreditNoteForm({ quotation, company, teamId, onClose }) {
    const token = localStorage.getItem('token');
    const [form, setForm] = useState({
        credit_note_date: new Date().toISOString().slice(0, 10),
        reason: '',
        note: '',
        iv_id: quotation?.id || '',
        iv_ref: quotation?.invoice_ref || '',
    });

    const [allIVs, setAllIVs] = useState([]);
    const [items, setItems] = useState([]);
    const [loadingItems, setLoadingItems] = useState(false);
    const [saving, setSaving] = useState(false);

    // โหลด IV (ใบแจ้งหนี้) ทั้งหมด
    useEffect(() => {
        async function fetchIVs() {
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations`, {
                    params: {
                        company_id: company?.id,
                        team_id: teamId || quotation?.team_id,
                        is_invoice: 1
                    },
                    headers: { Authorization: `Bearer ${token}` }
                });
                setAllIVs(res.data?.data || []);
            } catch (err) {
                setAllIVs([]);
                console.error('❌ ดึงรายชื่อ IV ไม่สำเร็จ', err);
            }
        }
        if (company?.id && (teamId || quotation?.team_id)) fetchIVs();
    }, [company, teamId, quotation, token]);

    // เมื่อเลือก IV แล้วโหลดรายละเอียดสินค้า
    useEffect(() => {
        async function fetchIVDetail() {
            if (!form.iv_id) return;
            setLoadingItems(true);
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${form.iv_id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setForm(f => ({
                    ...f,
                    iv_ref: res.data.invoice_ref,
                }));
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
    }, [form.iv_id, token]);

    // preload ถ้ามี quotation มาเป็น props
    useEffect(() => {
        if (quotation?.id && (!form.iv_id || form.iv_id !== quotation.id)) {
            setForm(f => ({
                ...f,
                iv_id: quotation.id,
                iv_ref: quotation.invoice_ref,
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
    }, [quotation]);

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
    const vat_percent = quotation?.vat_percent || 0;
    const vat_amount = vat_percent ? amount * (Number(vat_percent) / 100) : 0;

    // บันทึกข้อมูล
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (items.filter(it => Number(it.cn_quantity) > 0).length === 0) {
            Swal.fire('กรุณาระบุจำนวนคืนอย่างน้อย 1 รายการ', '', 'warning');
            return;
        }
        setSaving(true);
        try {
            const payload = {
                quotation_id: form.iv_id,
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
            const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/credit-notes`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            Swal.fire('✅ บันทึกสำเร็จ', `เลขที่ใบลดหนี้: ${res.data.credit_note_no}`, 'success');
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
                <span className="fs-5 fw-bold">
                    <i className="bi bi-journal-x me-2 text-danger" />
                    สร้างใบลดหนี้ (Credit Note)
                </span>
            </Card.Header>
            <Card.Body className="px-4 pt-3 pb-2">
                <Form onSubmit={handleSubmit}>
                    {/* เลือก Invoice */}
                    <Row>
                        <Col md={8}>
                            <Form.Group className="mb-3">
                                <Form.Label>
                                    <i className="bi bi-file-earmark-text me-1" />
                                    ค้นหาใบแจ้งหนี้ (Invoice) <span className="text-danger">*</span>
                                </Form.Label>
                                <Select
                                    name="iv_id"
                                    classNamePrefix="select"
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
                                    placeholder="หมายเหตุเพิ่มเติม"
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
                                    <th>จำนวนใน IV</th>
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
                                        {/* จำนวนใน IV */}
                                        <td>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                                
                                                value={it.quantity || ""}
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
                                                placeholder = "0"
                                                value={it.cn_quantity || ""}
                                                onChange={e =>
                                                    handleItemChange(
                                                        idx,
                                                        'cn_quantity',
                                                        Math.max(0, Math.min(Number(e.target.value), it.quantity))
                                                    )
                                                }
                                                style={{ width: 80, background: '#fff3cd' }}
                                                // placeholder="จำนวนคืน"
                                            />
                                        </td>
                                        {/* ราคาต่อหน่วย */}
                                        <td>
                                            <Form.Control
                                                type="number"
                                                min={0}
                                             
                                                value={it.cn_unit_price || ""}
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
