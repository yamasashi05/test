// QuotationForm.js
import React, { useState, useEffect } from 'react';
import {
  Card, Table, Button, FloatingLabel, Row, Col, Form, InputGroup, Alert, Spinner
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import socket from '../socket';
import dayjs from 'dayjs';
import ItemListModal from './ItemListModal'; // ต้องมีไฟล์นี้หรือแทนที่ตามโครงสร้างโปรเจกต์ของคุณ
import Select from 'react-select';
import CreatableSelect from 'react-select/creatable';

// โครงสร้างสินค้าเปล่า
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

function formatCustomerName(customer) {
  if (!customer) return '';
  switch (customer.business_type) {
    case 'บริษัทจำกัด':
      return `บริษัท ${customer.name} จำกัด`;
    case 'ห้างหุ้นส่วนจำกัด':
      return `ห้างหุ้นส่วนจำกัด ${customer.name}`;
    case 'สมาคม':
      return `สมาคม ${customer.name}`;
    case 'มูลนิธิ':
      return `มูลนิธิ ${customer.name}`;
    case 'บุคคลธรรมดา':
      return `${customer.prefix || ''} ${customer.name || ''} ${customer.surname || ''}`.replace(/\s+/g, ' ').trim();
    case 'บริษัทมหาชนจำกัด':
      return `บริษัท ${customer.name} จำกัด(มหาชน)`;
    default:
      return customer.name || '';
  }
}

export default function QuotationForm({
  quotation = null,
  onClose,
  onSubmit,
  companyId,
  teamId,
  created_by_username
}) {
  const isEdit = !!quotation;
  const [form, setForm] = useState({
    quotation_date: '',
    expire_date: '',
    customer_name: '',
    customer_id: null,
    customer_tax_id: '',
    customer_address: '',
    project_name: '',
    notes: '',
    items: [{ ...blankItem }],
    discount: 0,
    // payment_term: '',
  });

  const [accounts, setAccounts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [showEditItemsModal, setShowEditItemsModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState('');

  // โหลดบัญชี/สินค้า
  useEffect(() => {
    const fetchAccounts = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/chart-of-accounts-sub`,
          { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
        );
        setAccounts(res.data || []);
      } catch (err) {
        Swal.fire('โหลดบัญชี/สินค้าไม่สำเร็จ', '', 'error');
      }
    };
    fetchAccounts();
  }, []);

  // โหลดลูกค้า
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/customers`,
          { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } }
        );
        setCustomers(res.data || []);
      } catch (err) {
        Swal.fire('โหลดข้อมูลลูกค้าไม่สำเร็จ', '', 'error');
      }
    };
    fetchCustomers();
  }, []);

  // โหลดใบเสนอราคาเดิม
  useEffect(() => {
    if (quotation) {
      setForm(f => ({
        ...f,
        ...quotation,
        quotation_date: quotation.quotation_date ? dayjs(quotation.quotation_date).format('YYYY-MM-DD') : '',
        expire_date: quotation.expire_date ? dayjs(quotation.expire_date).format('YYYY-MM-DD') : '',
        customer_id: quotation.customer_id || null,
        items: (quotation.items && quotation.items.length > 0)
          ? quotation.items.map(item => ({ ...blankItem, ...item }))
          : [{ ...blankItem }],
      }));
    }
    // eslint-disable-next-line
  }, [quotation]);

  // สรุปยอด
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

  // CANCEL quotation by setting status to 'cancelled'
  const handleCancel = async () => {
    if (!quotation?.id) return;
    const result = await Swal.fire({
      title: 'ยกเลิกใบเสนอราคา?',
      text: 'ยืนยันเพื่อเปลี่ยนสถานะเป็น "cancelled"',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ยืนยันยกเลิก',
      cancelButtonText: 'ยกเลิก'
    });
    if (!result.isConfirmed) return;

    setDeleting(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(
        `${process.env.REACT_APP_API_URL}/api/quotations/${quotation.id}/status`,
        { status: 'cancelled' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      try { socket.emit('quotationStatusUpdated', { id: quotation.id, newStatus: 'cancelled', invoice_ref: res?.data?.invoice_ref }); } catch (_) {}
      Swal.fire('สำเร็จ', 'เปลี่ยนสถานะเป็น Cancelled แล้ว', 'success');
      if (onClose) onClose();
      // Ensure list reflects change even if server doesn't echo socket
      setTimeout(() => { try { window.location(); } catch (_) {} }, 300);
    } catch (err) {
      const msg = err?.response?.data?.error || 'ไม่สามารถยกเลิกใบเสนอราคาได้';
      Swal.fire('เกิดข้อผิดพลาด', msg, 'error');
    } finally {
      setDeleting(false);
    }
  };

  // Modal: แก้ไขรายการสินค้า
  const handleEditItems = () => setShowEditItemsModal(true);
  const handleSaveItems = (items) => {
    setForm(f => ({ ...f, items }));
    setShowEditItemsModal(false);
  };

  // Form Change
  const handleChange = e => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
  };

  // Customer options
  const customerOptions = customers.map(cust => ({
    value: cust.id,
    label: formatCustomerName(cust),
    ...cust
  }));

  // CANCEL quotation (soft-cancel)
  const handleDelete = async () => {
    const result = await Swal.fire({
      title: 'ยกเลิกใบเสนอราคา?',
      text: 'การยกเลิกจะเปลี่ยนสถานะเป็น "cancelled" และยังคงอยู่ในระบบ',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ยืนยันยกเลิก',
      cancelButtonText: 'ปิด'
    });
    if (result.isConfirmed) {
      setDeleting(true);
      try {
        const token = localStorage.getItem('token');
        await axios.delete(
          `${process.env.REACT_APP_API_URL}/api/quotations/${quotation.id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        Swal.fire('ยกเลิกสำเร็จ', 'เอกสารถูกเปลี่ยนสถานะเป็นยกเลิก', 'success');
        if (onClose) onClose();
      } catch (err) {
        const msg = err?.response?.data?.error || 'ยกเลิกไม่สำเร็จ';
        Swal.fire('ไม่สามารถยกเลิกได้', msg, 'error');
      } finally {
        setDeleting(false);
      }
    }
  };

  // SUBMIT
  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    setLoading(true);

    // คำนวณ summary
    const subtotal = form.items.reduce((sum, it) => {
      const afterDisc = (Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0);
      return sum + afterDisc;
    }, 0);
    const afterDiscount = subtotal - (Number(form.discount) || 0);
    const vat = form.items.reduce(
      (sum, it) => sum + (((Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0)) * (Number(it.item_vat_percent || 0) / 100)),
      0
    );
    const wht = form.items.reduce((sum, it) => {
      const afterDisc = (Number(it.unit_price) * Number(it.quantity)) - Number(it.item_discount || 0);
      if (it.item_wht_mode === 'percent')
        return sum + afterDisc * (Number(it.item_wht_value || 0) / 100);
      if (it.item_wht_mode === 'amount')
        return sum + Number(it.item_wht_value || 0);
      return sum;
    }, 0);
    const total = afterDiscount + vat - wht;
    const payload = {
      ...form,
      company_id: companyId,
      team_id: teamId,
      created_by_username,
      customer_id: form.customer_id,
      subtotal,
      vat,
      discount: Number(form.discount) || 0,
      wht,
      total,
      items: form.items.map(it => ({
        ...it,
        quantity: Number(it.quantity) || 1,
        unit_price: Number(it.unit_price) || 0,
        item_discount: Number(it.item_discount) || 0,
        item_wht_value: Number(it.item_wht_value) || 0,
        item_vat_percent: Number(it.item_vat_percent) || 0,
      }))
    };
console.log('Payload:', payload);
    try {
      let response;
      const token = localStorage.getItem('token');
      if (isEdit) {
        response = await axios.put(
          `${process.env.REACT_APP_API_URL}/api/quotations/${quotation.id}`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        Swal.fire('สำเร็จ', 'อัปเดตใบเสนอราคาแล้ว', 'success');
      } else {
        response = await axios.post(
          `${process.env.REACT_APP_API_URL}/api/quotations`,
          payload,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        Swal.fire('สำเร็จ', 'สร้างใบเสนอราคาแล้ว', 'success');
      }
      if (onSubmit) onSubmit(response.data);
    } catch (err) {
      setApiError('เกิดข้อผิดพลาด กรุณาตรวจสอบข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-sm mb-3">
      <Card.Header>
        {isEdit ? 'แก้ไขใบเสนอราคา' : 'สร้างใบเสนอราคา'}
      </Card.Header>
      <Form className="p-3" onSubmit={handleSubmit}>
        {apiError && <Alert variant="danger">{apiError}</Alert>}

        <Row>
          <Col md={4}>
            <FloatingLabel label="วันที่ใบเสนอราคา">
              <Form.Control
                type="date"
                name="quotation_date"
                value={form.quotation_date}
                onChange={handleChange}
                required
              />
            </FloatingLabel>
          </Col>
          <Col md={4}>
            <FloatingLabel label="วันหมดอายุ/วันสิ้นสุดเสนอราคา">
              <Form.Control
                type="date"
                name="expire_date"
                value={form.expire_date}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col>
          <Col md={4}>
            <FloatingLabel>
              <CreatableSelect
                options={customerOptions}
                isClearable
                classNamePrefix="select"
                placeholder="เลือกชื่อลูกค้า หรือพิมพ์เพิ่ม"
                value={customerOptions.find(opt => opt.label === form.customer_name) || (form.customer_name ? { label: form.customer_name, value: null } : null)}
                onChange={opt => {
                  if (opt && opt.value) {
                    // เลือกลูกค้าเดิม
                    const fullAddress = [
                      opt.address || '',
                      opt.subdistrict ? `แขวง/ตำบล ${opt.subdistrict}` : '',
                      opt.district ? `เขต/อำเภอ ${opt.district}` : '',
                      opt.province ? `จังหวัด ${opt.province}` : '',
                      opt.zipcode || ''
                    ].filter(Boolean).join(' ');

                    setForm(f => ({
                      ...f,
                      customer_name: opt.label,
                      customer_id: opt.value,
                      customer_tax_id: opt.tax_id || '',
                      customer_address: fullAddress,
                    }));
                  } else if (opt && opt.label) {
                    // คีย์เอง (option ใหม่)
                    setForm(f => ({
                      ...f,
                      customer_name: opt.label,
                      customer_id: null,
                      customer_tax_id: '',
                      customer_address: '',
                    }));
                  } else {
                    // clear
                    setForm(f => ({
                      ...f,
                      customer_name: '',
                      customer_id: null,
                      customer_tax_id: '',
                      customer_address: '',
                    }));
                  }
                }}
                onCreateOption={inputValue => {
                  setForm(f => ({
                    ...f,
                    customer_name: inputValue,
                    customer_id: null,
                    customer_tax_id: '',
                    customer_address: '',
                  }));
                }}
                styles={{ zIndex: 10 }}
              />
            </FloatingLabel>
          </Col>
        </Row>

        <Row className="mt-2">
          <Col md={4}>
            <FloatingLabel label="เลขผู้เสียภาษี">
              <Form.Control
                type="text"
                name="customer_tax_id"
                value={form.customer_tax_id}
                onChange={e => {
                  const taxId = e.target.value;
                  setForm(f => ({ ...f, customer_tax_id: taxId }));
                  // ตรวจสอบและ auto-fill ชื่อลูกค้า/ที่อยู่
                  if (/^\d{10,13}$/.test(taxId)) {
                    const found = customers.find(cus => cus.tax_id === taxId);
                    if (found) {
                      const fullAddress = [
                        found.address || '',
                        found.subdistrict ? `แขวง/ตำบล ${found.subdistrict}` : '',
                        found.district ? `เขต/อำเภอ ${found.district}` : '',
                        found.province ? `จังหวัด ${found.province}` : '',
                        found.zipcode || ''
                      ].filter(Boolean).join(' ');
                      setForm(f => ({
                        ...f,
                        customer_name: formatCustomerName(found),
                        customer_tax_id: found.tax_id,
                        customer_address: fullAddress
                      }));
                      Swal.fire('พบข้อมูลลูกค้า', `ชื่อลูกค้า: ${formatCustomerName(found)}`, 'success');
                    }
                  }
                }}
              />
            </FloatingLabel>
          </Col>
          <Col md={8}>
            <FloatingLabel label="ที่อยู่ลูกค้า">
              <Form.Control
                type="text"
                name="customer_address"
                value={form.customer_address}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col>
        </Row>

        <Row className="mt-2">
          <Col md={6}>
            <FloatingLabel label="ชื่อโครงการ">
              <Form.Control
                type="text"
                name="project_name"
                value={form.project_name}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col>
          {/* <Col md={6}>
            <FloatingLabel label="เงื่อนไขการชำระเงิน">
              <Form.Control
                type="text"
                name="payment_term"
                value={form.payment_term}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col> */}
        </Row>
        <FloatingLabel className="mt-2" label="หมายเหตุ">
          <Form.Control
            type="text"
            name="notes"
            value={form.notes}
            onChange={handleChange}
          />
        </FloatingLabel>

        {/* รายการสินค้า */}
        <Card className="mb-2 shadow-sm mt-3">
          <Card.Header>
            <div className="d-flex justify-content-between align-items-center">
              <span>รายการสินค้า/บริการ</span>
              <Button variant="info" size="sm" onClick={handleEditItems}>
                <i className="bi bi-pencil-square" /> แก้ไขรายการ
              </Button>
            </div>
          </Card.Header>
          <Card.Body className="p-0">
            <Table bordered hover responsive size="sm" className="mb-0 align-middle text-center">
              <thead className="table-light">
                <tr>
                  <th>#</th>
                  <th>รหัสสินค้า</th>
                  <th>รายละเอียด</th>
                  <th>จำนวน</th>
                  <th>ราคา/หน่วย</th>
                  <th>ส่วนลด</th>
                  <th>WHT</th>
                  <th>WHT (%)</th>
                  <th>VAT (%)</th>
                  <th>หมายเหตุ</th>
                </tr>
              </thead>
              <tbody>
                {form.items.map((it, idx) => (
                  <tr key={idx}>
                    <td>{idx + 1}</td>
                    <td className="text-start">{it.product_code}</td>
                    <td>{it.description}</td>
                    <td>{it.quantity}</td>
                    <td>{Number(it.unit_price).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td>{Number(it.item_discount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                    <td>{it.item_wht_mode === 'none' ? 'ไม่' : (it.item_wht_mode === 'percent' ? '%' : 'จำนวน')}</td>
                    <td>{Number(it.item_wht_value).toLocaleString()}</td>
                    <td>{Number(it.item_vat_percent).toLocaleString()}</td>
                    <td>{it.remark || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card.Body>
        </Card>

        {/* ItemListModal */}
        <ItemListModal
          show={showEditItemsModal}
          onHide={() => setShowEditItemsModal(false)}
          items={form.items}
          onSave={handleSaveItems}
          accounts={accounts}
        />

        {/* Summary */}
        <Row className="mt-3 mb-2">
          <Col md={3}>
            <FloatingLabel label="ส่วนลดทั้งบิล">
              <Form.Control
                type="number"
                name="discount"
                value={form.discount}
                onChange={e => setForm(f => ({ ...f, discount: e.target.value }))}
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
              <Button variant="danger" onClick={handleCancel} disabled={deleting}>
                {deleting ? <Spinner size="sm" /> : 'ยกเลิกใบเสนอราคา'}
              </Button>
            }
          </div>
          <div>
            <Button type="submit" variant="success" disabled={loading}>
              {loading ? <Spinner size="sm" /> : (isEdit ? 'บันทึก' : 'สร้างใบเสนอราคา')}
            </Button>
            {' '}
            <Button variant="secondary" onClick={onClose}>ปิด</Button>
          </div>
        </div>
      </Form>
    </Card>
  );
}
