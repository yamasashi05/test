import React, { useEffect, useState } from 'react';
import {
    Form, Button, Row, Col, Card, Badge, Spinner, Alert, Table
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import Select from 'react-select';

function CreditNoteFormEdit({
    creditNoteId,    // ต้องส่ง id เข้ามา
    company,
    teamId,
    onClose,
    afterSave,       // optional: callback หลัง save สำเร็จ
}) {
    const token = localStorage.getItem('token');
    const [form, setForm] = useState(null);   // null = loading, {} = ready
    const [items, setItems] = useState([]);
    const [allIVs, setAllIVs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadingIVs, setLoadingIVs] = useState(false);
    const [loadingItems, setLoadingItems] = useState(false);

    // ดึงข้อมูล credit note ตาม id (และ items)
    useEffect(() => {
        if (!creditNoteId) {
            setForm({});  // ถ้าไม่มี id ให้ form เป็น object ว่าง ปิด spinner
            setItems([]);
            setLoading(false);
            return;
        }
        setLoading(true);
        axios.get(`${process.env.REACT_APP_API_URL}/api/credit-notes/${creditNoteId}`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => {
                const data = res.data;
                setForm({
                    credit_note_no: data.credit_note_no || '',
                    credit_note_date: data.credit_note_date?.slice(0, 10) || new Date().toISOString().slice(0, 10),
                    reason: data.reason || '',
                    note: data.note || '',
                    iv_id: data.quotation_id || '',
                    iv_ref: data.invoice_ref || '',
                });
                setItems((data.items || []).map(it => ({
                    ...it,
                    cn_quantity: it.quantity,
                    cn_unit_price: it.unit_price,
                    cn_description: it.description || it.ref_description || "",
                })));
            })
            .catch(err => {
                setForm({});  // ปิด spinner ด้วย
                setItems([]);
                Swal.fire('Error', err.response?.data?.error || err.message, 'error');
            })
            .finally(() => setLoading(false));
    }, [creditNoteId, token]);

    // โหลด IV (invoice) รายชื่อทั้งหมด (ไว้ให้แก้ไข IV ที่อ้างถึงได้)
    useEffect(() => {
        async function fetchIVs() {
            setLoadingIVs(true);
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations`, {
                    params: {
                        company_id: company?.id,
                        team_id: teamId,    // แก้แบบนี้
                        is_invoice: 1
                    },
                    headers: { Authorization: `Bearer ${token}` }
                });
                setAllIVs(res.data?.data || []);
            } catch (err) {
                setAllIVs([]);
            } finally {
                setLoadingIVs(false);

            }
        }
        if (company?.id && teamId) fetchIVs();
        // eslint-disable-next-line
    }, [company, teamId, token]);

    if (!form) {
        return <div className="text-center my-5"><Spinner /> กำลังโหลดข้อมูลใบลดหนี้...</div>;
    }

    // เปลี่ยนค่าในฟอร์ม
    const handleFormChange = (e) => {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
    };

    // เปลี่ยนค่าในตารางรายการ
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
    // VAT (สมมุติใช้ 7% จาก iv)
    const selectedIV = allIVs.find(iv => iv.id === form.iv_id);
    const vat_percent = Number(selectedIV?.vat_percent) || 0;
    const vat_amount = vat_percent ? amount * (Number(vat_percent) / 100) : 0;

    // handle submit (PUT)
    const handleSubmit = async (e) => {
        e.preventDefault();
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
                        id: it.id,                      // id ของ credit_note_items
                        ref_item_id: it.ref_item_id,    // รหัสต้นทางในใบ IV (optional)
                        product_code: it.product_code,
                        description: it.cn_description,
                        quantity: it.cn_quantity,
                        unit_price: it.cn_unit_price,
                        remark: it.remark,
                    })),
            };
            await axios.put(`${process.env.REACT_APP_API_URL}/api/credit-notes/${creditNoteId}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            Swal.fire('✅ บันทึกสำเร็จ', 'แก้ไขใบลดหนี้เรียบร้อย', 'success');
            if (afterSave) afterSave();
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
export default CreditNoteFormEdit;
