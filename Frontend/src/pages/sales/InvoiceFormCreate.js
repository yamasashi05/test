import React, { useState, useEffect } from 'react';
import {
    Form, Button, FloatingLabel, Row, Col, Card, Spinner, Alert, Table, InputGroup, Modal
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import Select from 'react-select';
import axios from 'axios';
// ใช้ icon จาก bootstrap
import 'bootstrap-icons/font/bootstrap-icons.css';
import dayjs from 'dayjs';

const blankItem = {
    product_code: '',
    description: '',
    quantity: 1,
    unit_price: 0,
    item_discount: 0,
    item_wht_mode: 'none',
    item_wht_value: 0,
    item_vat_percent: 7,
    remark: ''
};

const whtModes = [
    { value: 'none', label: 'ไม่มี' },
    { value: 'percent', label: '%' },
    { value: 'amount', label: 'จำนวนเงิน' },
];

// ============= ItemModal =============
function ItemModal({ show, onHide, onSave, accounts, initialItem }) {
    const [item, setItem] = useState(initialItem || blankItem);

    useEffect(() => {
        setItem(initialItem || blankItem);
    }, [initialItem, show]);

    // คำนวณ Net
    const afterDiscount = (Number(item.unit_price) * Number(item.quantity || 1)) - Number(item.item_discount || 0);
    const vat = afterDiscount * (Number(item.item_vat_percent || 0) / 100);
    const wht = item.item_wht_mode === 'percent'
        ? afterDiscount * (Number(item.item_wht_value || 0) / 100)
        : (item.item_wht_mode === 'amount' ? Number(item.item_wht_value || 0) : 0);
    const net = afterDiscount + vat - wht;

    return (
        <Form onSubmit={e => { e.preventDefault(); onSave(item); }}>
            <Modal show={show} onHide={onHide} centered size="lg" backdrop="static" contentClassName="rounded-4">
                <Modal.Header closeButton className="border-bottom-0">
                    <Modal.Title>
                        <i className="bi bi-calculator text-primary me-2" />
                        {initialItem ? 'แก้ไข' : 'เพิ่ม'} รายการสินค้า
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body className="pb-0">
                    <Row className="mb-3">
                        <Col md={7}>
                            <Form.Label>บัญชี <span className="text-danger">*</span></Form.Label>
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
                                    setItem(it => ({
                                        ...it,
                                        product_code: selected.value.code,
                                        description: selected.value.name,
                                    }));
                                }}
                                placeholder="ค้นหาบัญชี/ชื่อบัญชี..."
                                isSearchable
                                menuPortalTarget={document.body}
                                styles={{
                                    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                                    control: (base) => ({
                                        ...base, borderRadius: 14, minHeight: 40, borderColor: "#ced4da"
                                    }),
                                }}
                            />
                        </Col>
                        <Col md={5}>
                            <FloatingLabel label="รายละเอียดเพิ่มเติม">
                                <Form.Control
                                    type="text"
                                    value={item.remark || ''}
                                    placeholder="รายละเอียด"
                                    onChange={e => setItem(it => ({ ...it, remark: e.target.value }))}
                                    autoComplete="off"
                                />
                            </FloatingLabel>
                        </Col>
                    </Row>
                    <Row className="gy-2 align-items-end">
                        <Col md={2}>
                            <FloatingLabel label="จำนวน *">
                                <Form.Control
                                    type="number"
                                    min="1"
                                    value={item.quantity}
                                    onChange={e => setItem(it => ({ ...it, quantity: e.target.value }))}
                                    autoFocus
                                />
                            </FloatingLabel>
                        </Col>
                        <Col md={2}>
                            <FloatingLabel label="ราคา/หน่วย *">
                                <Form.Control
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.unit_price}
                                    onChange={e => setItem(it => ({ ...it, unit_price: e.target.value }))}
                                />
                            </FloatingLabel>
                        </Col>
                        <Col md={2}>
                            <FloatingLabel label="ส่วนลด">
                                <Form.Control
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.item_discount}
                                    onChange={e => setItem(it => ({ ...it, item_discount: e.target.value }))}
                                />
                            </FloatingLabel>
                        </Col>
                        <Col md={2}>
                            <FloatingLabel label="WHT">
                                <Form.Select
                                    value={item.item_wht_mode}
                                    onChange={e => setItem(it => ({ ...it, item_wht_mode: e.target.value }))}
                                >
                                    {whtModes.map(opt =>
                                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                                    )}
                                </Form.Select>
                            </FloatingLabel>
                        </Col>
                        <Col md={2}>
                            <FloatingLabel label="WHT (%)">
                                <Form.Control
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.item_wht_value}
                                    onChange={e => setItem(it => ({ ...it, item_wht_value: e.target.value }))}
                                    disabled={item.item_wht_mode === 'none'}
                                />
                            </FloatingLabel>
                        </Col>
                        <Col md={2}>
                            <FloatingLabel label="VAT (%)">
                                <Form.Control
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.item_vat_percent}
                                    onChange={e => setItem(it => ({ ...it, item_vat_percent: e.target.value }))}
                                />
                            </FloatingLabel>
                        </Col>
                    </Row>
                    <Row className="mt-3 mb-2">
                        <Col md={7} className="d-flex align-items-center gap-2 text-muted small">
                            <i className="bi bi-patch-question-fill" />
                            กรอกเฉพาะตัวเลข, * จำเป็น, WHT (%) = หัก ณ ที่จ่าย, VAT = ภาษีมูลค่าเพิ่ม
                        </Col>
                        <Col md={5}>
                            <InputGroup>
                                <InputGroup.Text>รวมสุทธิ</InputGroup.Text>
                                <Form.Control
                                    value={net.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    readOnly
                                    className="bg-light border-0 fw-bold"
                                    style={{ textAlign: 'right', fontSize: 18, color: "#155724" }}
                                />
                                <InputGroup.Text>บาท</InputGroup.Text>
                            </InputGroup>
                        </Col>
                    </Row>
                </Modal.Body>
                <Modal.Footer className="border-top-0">
                    <Button variant="secondary" onClick={onHide}>
                        ยกเลิก
                    </Button>
                    <Button
                        variant="success"
                        onClick={() => onSave(item)}
                        disabled={!item.product_code || !item.quantity || !item.unit_price}
                        size="lg"
                        className="px-4 rounded-3"
                        type="submit"
                    >
                        {initialItem ? 'บันทึก' : 'เพิ่ม'}
                    </Button>
                </Modal.Footer>
            </Modal>
        </Form>
    );
}

// ============= Main Component =============
export default function InvoiceFormCreate({
    quotation = null,
    onClose,
    onSubmit,
    companyId,
    teamId,
    created_by_username
}) {
    const isEdit = !!quotation;
    const [form, setForm] = useState({
        invoice_date: '',
        due_date: '',
        payment_method: '',
        customer_name: '',
        customer_tax_id: '',
        customer_address: '',
        project_name: '',
        notes: '',
        items: [{ ...blankItem }],
        discount: 0,
        vat_percent: 0,         // เพิ่ม!
        wht_mode: 'none',       // เพิ่ม!
        wht_value: 0,           // เพิ่ม!
    });

    function toDateString(date) {
        if (!date) return '';
        return dayjs(date).format('YYYY-MM-DD');
    }



    // State
    const [accounts, setAccounts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [apiError, setApiError] = useState('');

    // Modal state for items
    const [showModal, setShowModal] = useState(false);
    const [editingIdx, setEditingIdx] = useState(null);
    const [editingItem, setEditingItem] = useState(null);

    // Load Chart of Accounts
    useEffect(() => {
        const fetchAccounts = async () => {
            try {
                const res = await axios.get(
                    `${process.env.REACT_APP_API_URL}/api/chart-of-accounts`,
                    { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
                );
                setAccounts(res.data || []);
            } catch (err) {
                console.error('❌ โหลดบัญชีผิดพลาด:', err);
            }
        };
        fetchAccounts();
    }, []);

    // Load existing invoice for Edit
    useEffect(() => {
        if (quotation) {
            setForm({
                invoice_date: toDateString(quotation.invoice_date),
                due_date: toDateString(quotation.due_date),
                payment_method: quotation.payment_method || '',
                customer_name: quotation.customer_name || '',
                customer_tax_id: quotation.customer_tax_id || '',
                customer_address: quotation.customer_address || '',
                project_name: quotation.project_name || '',
                notes: quotation.notes || '',
                discount: quotation.discount || 0,
                items: (quotation.items && quotation.items.length > 0)
                    ? quotation.items.map(item => ({ ...blankItem, ...item }))
                    : [{ ...blankItem }],
            });
        }

    }, [quotation]);

    // =========== Summary =============
    const calculate = (field) => {
        let subtotal = 0, vat = 0, wht = 0;
        for (const it of form.items) {
            const afterDisc = (Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0);
            subtotal += afterDisc;
            vat += afterDisc * (Number(it.item_vat_percent || 0) / 100);
            if (it.item_wht_mode === 'percent') wht += afterDisc * (Number(it.item_wht_value || 0) / 100);
            if (it.item_wht_mode === 'amount') wht += Number(it.item_wht_value || 0);
        }
        subtotal = subtotal || 0;
        vat = vat || 0;
        wht = wht || 0;
        const total = subtotal + vat - wht - Number(form.discount || 0);

        if (field === 'subtotal') return subtotal.toFixed(2);
        if (field === 'vat') return vat.toFixed(2);
        if (field === 'wht') return wht.toFixed(2);
        if (field === 'total') return total.toFixed(2);
        return '';
    };

    // =========== Handler ============
    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(f => ({ ...f, [name]: value }));
    };

    // ================== Handler สำหรับรายการสินค้า (Modal) ==================
    const handleEditItem = (idx) => {
        setEditingIdx(idx);
        setEditingItem(form.items[idx]);
        setShowModal(true);
    };
    const handleAddItem = () => {
        setEditingIdx(null);
        setEditingItem({ ...blankItem });
        setShowModal(true);
    };
    const handleRemoveItem = idx => {
        Swal.fire({
            title: 'ลบรายการนี้?',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ลบ',
            cancelButtonText: 'ยกเลิก'
        }).then(result => {
            if (result.isConfirmed) {
                setForm(f => ({
                    ...f,
                    items: f.items.filter((_, i) => i !== idx)
                }));
            }
        });
    };
    const handleSaveItem = (item) => {
        setShowModal(false);
        setForm(f => {
            let items = [...f.items];
            if (editingIdx === null) items.push(item);
            else items[editingIdx] = item;
            return { ...f, items };
        });
        setEditingIdx(null);
        setEditingItem(null);
    };

    // =========== Submit ===========
    const handleSubmit = async (e) => {
        e.preventDefault();
        setApiError('');
        setLoading(true);

        const subtotal = form.items.reduce((sum, it) => {
            const afterDisc = (Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0);
            return sum + afterDisc;
        }, 0);
        const afterDiscount = subtotal - (Number(form.discount) || 0);
        const vat = afterDiscount * (Number(form.items[0]?.item_vat_percent || 0) / 100); // สมมติทุกบรรทัด VAT เท่ากัน
        const wht_mode = form.items[0]?.item_wht_mode || 'none'; // สมมติทุกบรรทัดเหมือนกัน
        let withholding_percent = 0, withholding_amount = 0;
        if (wht_mode === 'percent') {
            withholding_percent = Number(form.items[0]?.item_wht_value || 0);
            withholding_amount = afterDiscount * (withholding_percent / 100);
        } else if (wht_mode === 'amount') {
            withholding_amount = Number(form.items[0]?.item_wht_value || 0);
        }
        const total = afterDiscount + vat - withholding_amount;
        const discount = form.items.reduce((sum, it) => sum + Number(it.item_discount || 0), 0);

        const payload = {
            ...form,
            company_id: companyId,
            team_id: teamId,
            created_by_username,
            items: form.items.map(it => ({
                ...it,
                quantity: Number(it.quantity) || 1,
                unit_price: Number(it.unit_price) || 0,
                item_discount: Number(it.item_discount) || 0,
                item_wht_value: Number(it.item_wht_value) || 0,
                item_vat_percent: Number(it.item_vat_percent) || 0,
            })),
            subtotal,
            discount,           // 👈 ผลรวม item_discount
            vat_percent: Number(form.items[0]?.item_vat_percent || 0),
            vat,
            total,
            withholding_percent,
            withholding_amount,
            wht_mode
        };


        try {
            let response;
            const token = localStorage.getItem('token');
            if (isEdit) {
                response = await axios.put(
                    `${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`,
                    payload,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                Swal.fire('สำเร็จ', 'อัปเดตใบแจ้งหนี้แล้ว', 'success');
            } else {
                response = await axios.post(
                    `${process.env.REACT_APP_API_URL}/api/invoices`,
                    payload,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                Swal.fire('สำเร็จ', 'สร้างใบแจ้งหนี้แล้ว', 'success');
            }
            if (onSubmit) onSubmit(response.data);
        } catch (err) {
            setApiError('เกิดข้อผิดพลาด กรุณาตรวจสอบข้อมูล');
        } finally {
            setLoading(false);
        }
    };



    // =========== Delete ===========
    const handleDelete = async () => {
        Swal.fire({
            title: 'แน่ใจหรือไม่?',
            text: 'ต้องการลบใบแจ้งหนี้นี้ถาวร',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ลบ',
            cancelButtonText: 'ยกเลิก'
        }).then(async result => {
            if (result.isConfirmed) {
                setDeleting(true);
                try {
                    await axios.delete(
                        `${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`,
                        { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
                    );
                    Swal.fire('ลบแล้ว', 'ใบแจ้งหนี้ถูกลบสำเร็จ', 'success');
                    if (onClose) onClose();
                } catch {
                    Swal.fire('ผิดพลาด', 'ไม่สามารถลบได้', 'error');
                } finally {
                    setDeleting(false);
                }
            }
        });
    };

    // ================== Render ==================
    return (
        <Card className="shadow-sm mb-3">
            <Card.Header>
                {isEdit ? 'แก้ไขใบแจ้งหนี้' : 'สร้างใบแจ้งหนี้'}
            </Card.Header>
            <Form className="p-3" onSubmit={handleSubmit}>
                {apiError && <Alert variant="danger">{apiError}</Alert>}
                <Row>
                    <Col md={4}><FloatingLabel label="วันที่ใบแจ้งหนี้">
                        <Form.Control
                            type="date"
                            name="invoice_date"
                            value={form.invoice_date}
                            onChange={handleChange}
                            required
                        />
                    </FloatingLabel></Col>
                    <Col md={4}><FloatingLabel label="วันครบกำหนด">
                        <Form.Control
                            type="date"
                            name="due_date"
                            value={form.due_date}
                            onChange={handleChange}
                        />
                    </FloatingLabel></Col>
                    <Col md={4}><FloatingLabel label="ชื่อลูกค้า">
                        <Form.Control
                            type="text"
                            name="customer_name"
                            value={form.customer_name}
                            onChange={handleChange}
                            required
                        />
                    </FloatingLabel></Col>
                </Row>
                <Row className="mt-2">
                    <Col md={4}><FloatingLabel label="เลขผู้เสียภาษี">
                        <Form.Control
                            type="text"
                            name="customer_tax_id"
                            value={form.customer_tax_id}
                            onChange={handleChange}
                        />
                    </FloatingLabel></Col>
                    <Col md={8}><FloatingLabel label="ที่อยู่ลูกค้า">
                        <Form.Control
                            type="text"
                            name="customer_address"
                            value={form.customer_address}
                            onChange={handleChange}
                        />
                    </FloatingLabel></Col>
                </Row>
                <Row className="mt-2">
                    <Col md={6}><FloatingLabel label="ชื่อโครงการ">
                        <Form.Control
                            type="text"
                            name="project_name"
                            value={form.project_name}
                            onChange={handleChange}
                        />
                    </FloatingLabel></Col>
                    <Col md={6}><FloatingLabel label="วิธีชำระเงิน">
                        <Form.Control
                            type="text"
                            name="payment_method"
                            value={form.payment_method}
                            onChange={handleChange}
                        />
                    </FloatingLabel></Col>
                </Row>
                <FloatingLabel className="mt-2" label="หมายเหตุ">
                    <Form.Control
                        type="text"
                        name="notes"
                        value={form.notes}
                        onChange={handleChange}
                    />
                </FloatingLabel>
                {/* ===== Section: รายการสินค้า Table ===== */}
                <Card className="mb-2 shadow-sm mt-3">
                    <Card.Header>
                        <div className="d-flex justify-content-between align-items-center">
                            <span>รายการสินค้า</span>
                            <Button variant="primary" size="sm" onClick={handleAddItem} style={{ fontWeight: 600 }}>
                                <i className="bi bi-plus-circle me-1" /> เพิ่มสินค้า
                            </Button>
                        </div>
                    </Card.Header>
                    <Card.Body className="p-0">
                        <Table bordered hover responsive size="sm" className="mb-0 align-middle text-center">
                            <thead className="table-light">
                                <tr>
                                    <th>#</th>
                                    <th>บัญชี</th>
                                    <th>จำนวน</th>
                                    <th>ราคา/หน่วย</th>
                                    <th>ส่วนลด</th>
                                    <th>WHT</th>
                                    <th>WHT (%)</th>
                                    <th>VAT (%)</th>
                                    <th>รายละเอียด</th>
                                    <th></th>
                                </tr>
                            </thead>
                            <tbody>
                                {form.items.map((it, idx) => (
                                    <tr key={idx}>
                                        <td>{idx + 1}</td>
                                        <td className="text-start">{it.product_code} - {it.description}</td>
                                        <td>{it.quantity}</td>
                                        <td>{Number(it.unit_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                        <td>{Number(it.item_discount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                        <td>{it.item_wht_mode === 'none' ? 'ไม่' : (it.item_wht_mode === 'percent' ? '%' : 'จำนวน')}</td>
                                        <td>{Number(it.item_wht_value).toLocaleString()}</td>
                                        <td>{Number(it.item_vat_percent).toLocaleString()}</td>
                                        <td>{it.remark?.length > 0 ? <span title={it.remark}>{it.remark.slice(0, 14)}{it.remark.length > 14 ? '…' : ''}</span> : '-'}</td>
                                        <td>
                                            <Button variant="info" size="sm" className="me-1" onClick={() => handleEditItem(idx)}>
                                                <i className="bi bi-pencil-square" /> แก้ไข
                                            </Button>
                                            {form.items.length > 1 && (
                                                <Button variant="danger" size="sm" onClick={() => handleRemoveItem(idx)}>
                                                    <i className="bi bi-trash" />
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </Table>
                    </Card.Body>
                </Card>
                {/* ======= Item Modal ======= */}
                <ItemModal
                    show={showModal}
                    onHide={() => setShowModal(false)}
                    onSave={handleSaveItem}
                    accounts={accounts}
                    initialItem={editingItem}
                />

                {/* ===== Section: Summary ===== */}
                <Row className="mt-3 mb-2">
                    <Col md={3}>
                        <FloatingLabel label="ส่วนลดทั้งบิล">
                            <Form.Control
                                type="number"
                                name="discount"
                                value={form.discount}
                                onChange={handleChange}
                                step="0.01"
                                min="0"
                            />
                        </FloatingLabel>
                    </Col>
                    <Col md={3}>
                        <InputGroup>
                            <InputGroup.Text>รวมเงิน</InputGroup.Text>
                            <Form.Control value={calculate('subtotal')} readOnly />
                        </InputGroup>
                    </Col>
                    <Col md={3}>
                        <InputGroup>
                            <InputGroup.Text>VAT</InputGroup.Text>
                            <Form.Control value={calculate('vat')} readOnly />
                        </InputGroup>
                    </Col>
                    <Col md={3}>
                        <InputGroup>
                            <InputGroup.Text>ยอดสุทธิ</InputGroup.Text>
                            <Form.Control value={calculate('total')} readOnly />
                        </InputGroup>
                    </Col>
                </Row>
                <div className="d-flex mt-3 justify-content-between">
                    <div>
                        {isEdit &&
                            <Button variant="danger" onClick={handleDelete} disabled={deleting}>
                                {deleting ? <Spinner size="sm" /> : 'ลบใบแจ้งหนี้'}
                            </Button>
                        }
                    </div>
                    <div>
                        <Button type="submit" variant="success" disabled={loading}>
                            {loading ? <Spinner size="sm" /> : (isEdit ? 'บันทึก' : 'สร้างใบแจ้งหนี้')}
                        </Button>{' '}
                        <Button variant="secondary" onClick={onClose}>ปิด</Button>
                    </div>
                </div>
            </Form>
        </Card>
    );
}
