import React, { useState, useEffect } from 'react';
import { useRef } from 'react';
import {
  Card, Table, Button, FloatingLabel, Row, Col, Form, InputGroup, Alert, Spinner
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import dayjs from 'dayjs';
import ItemListModal from './ItemListModal';
import Select from 'react-select';
import CreatableSelect from 'react-select/creatable';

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

// เพิ่มฟังก์ชันสำหรับ format ชื่อลูกค้า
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
    customer_id: null,
    customer_tax_id: '',
    customer_address: '',
    project_name: '',
    notes: '',
    items: [{ ...blankItem }],
    discount: 0
  });

  const [accounts, setAccounts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [showEditItemsModal, setShowEditItemsModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [apiError, setApiError] = useState('');
  const invoiceRefInput = useRef(null);
  const itemsTouchedRef = useRef(false);
  const [taxDefaults, setTaxDefaults] = useState({
    vatPercent: blankItem.item_vat_percent,
    whtMode: blankItem.item_wht_mode,
    whtValue: blankItem.item_wht_value,
  });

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

  // โหลด settings VAT/WHT ของ SME ที่ออกบิล เพื่อใช้เป็นค่าเริ่มต้นให้รายการ
  useEffect(() => {
    let cancelled = false;

    const loadIssuerTaxConfig = async () => {
      if (!companyId) {
        if (!cancelled) {
          setTaxDefaults({
            vatPercent: blankItem.item_vat_percent,
            whtMode: blankItem.item_wht_mode,
            whtValue: blankItem.item_wht_value,
          });
        }
        return;
      }

      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}`,
          token ? { headers: { Authorization: `Bearer ${token}` } } : undefined
        );
        if (cancelled) return;

        const vatPercent = Number.isFinite(Number(res.data?.vat))
          ? Number(res.data.vat)
          : blankItem.item_vat_percent;
        const rawWht = Number.isFinite(Number(res.data?.wht))
          ? Number(res.data.wht)
          : blankItem.item_wht_value;
        const whtMode = rawWht > 0 ? 'percent' : 'none';
        const normalizedDefaults = {
          vatPercent,
          whtMode,
          whtValue: whtMode === 'percent' ? rawWht : 0,
        };
        setTaxDefaults(normalizedDefaults);

        if (!cancelled && !isEdit && !itemsTouchedRef.current) {
          setForm(curr => ({
            ...curr,
            items: (curr.items && curr.items.length ? curr.items : [{ ...blankItem }]).map(item => ({
              ...item,
              item_vat_percent: normalizedDefaults.vatPercent,
              item_wht_mode: normalizedDefaults.whtMode,
              item_wht_value: normalizedDefaults.whtValue,
            })),
          }));
        }
      } catch (err) {
        console.error('โหลดข้อมูล SME ไม่สำเร็จ:', err);
        if (!cancelled) {
          setTaxDefaults({
            vatPercent: blankItem.item_vat_percent,
            whtMode: blankItem.item_wht_mode,
            whtValue: blankItem.item_wht_value,
          });
        }
      }
    };

    loadIssuerTaxConfig();

    return () => { cancelled = true; };
  }, [companyId, isEdit]);

  // โหลดรายชื่อลูกค้า (customers)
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

  // โหลดใบแจ้งหนี้เดิม
  useEffect(() => {
    if (quotation) {
      setForm(f => ({
        ...f,
        ...quotation,
        invoice_date: quotation.invoice_date ? dayjs(quotation.invoice_date).format('YYYY-MM-DD') : '',
        due_date: quotation.due_date ? dayjs(quotation.due_date).format('YYYY-MM-DD') : '',
        customer_id: quotation.customer_id || null, // Add customer_id
        items: (quotation.items && quotation.items.length > 0)
          ? quotation.items.map(item => ({ ...blankItem, ...item }))
          : [{ ...blankItem }],
      }));
    }
    // eslint-disable-next-line
  }, [quotation]);

  // If editing and invoice_ref exists, focus/scroll to it when form mounts
  useEffect(() => {
    if (quotation && invoiceRefInput.current) {
      try {
        invoiceRefInput.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        invoiceRefInput.current.focus && invoiceRefInput.current.focus();
      } catch (err) {
        // ignore
      }
    }
  }, [quotation]);

  // Summary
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

  // Modal: แก้ไขรายการสินค้า
  const handleEditItems = () => setShowEditItemsModal(true);
  const handleSaveItems = (items) => {
    itemsTouchedRef.current = true;
    setForm(f => ({ ...f, items }));
    setShowEditItemsModal(false);
  };

  // Header Form Change
  const handleChange = e => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
  };

  // เปลี่ยนลูกค้าด้วย React-Select
  const customerOptions = customers.map(cust => ({
    value: cust.id,
    label: formatCustomerName(cust),
    ...cust
  }));

  // DELETE invoice
  const handleDelete = async () => {
    const result = await Swal.fire({
      title: 'ลบใบแจ้งหนี้?',
      text: 'คุณต้องการลบใบแจ้งหนี้นี้ถาวรหรือไม่',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });
    if (result.isConfirmed) {
      setDeleting(true);
      try {
        const token = localStorage.getItem('token');
        await axios.delete(
          `${process.env.REACT_APP_API_URL}/api/invoices/${quotation.id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        Swal.fire('ลบสำเร็จ', '', 'success');
        if (onClose) onClose();
      } catch (err) {
        Swal.fire('ลบไม่สำเร็จ', '', 'error');
      } finally {
        setDeleting(false);
      }
    }
  };

  // Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError('');
    setLoading(true);

    // --- Prepare payload ---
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

  return (
    <Card className="shadow-sm mb-3">
      <Card.Header>
        {isEdit ? 'แก้ไขใบแจ้งหนี้' : 'สร้างใบแจ้งหนี้'}
      </Card.Header>
      <Form className="p-3" onSubmit={handleSubmit}>
        {apiError && <Alert variant="danger">{apiError}</Alert>}

        <Row>
          <Col md={4}>
            <FloatingLabel label="วันที่ใบแจ้งหนี้">
              <Form.Control
                type="date"
                name="invoice_date"
                value={form.invoice_date}
                onChange={handleChange}
                required
              />
            </FloatingLabel>
          </Col>
          {/* Show Invoice Ref when editing */}
          {isEdit && (
            <Col md={4}>
              <FloatingLabel label="เลขที่ใบแจ้งหนี้">
                <Form.Control
                  type="text"
                  name="invoice_ref"
                  ref={invoiceRefInput}
                  value={form.invoice_ref || ''}
                  readOnly
                />
              </FloatingLabel>
            </Col>
          )}
          <Col md={4}>
            <FloatingLabel label="วันครบกำหนด">
              <Form.Control
                type="date"
                name="due_date"
                value={form.due_date}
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
                    // กรณีเลือกจากรายชื่อเดิม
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
                    // กรณีคีย์ชื่อเอง (option ใหม่)
                    setForm(f => ({
                      ...f,
                      customer_name: opt.label,
                      customer_id: null,
                      customer_tax_id: '',
                      customer_address: '',
                    }));
                  } else {
                    // กรณี clear เลือก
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
                  // ตรวจสอบความยาวเลขผู้เสียภาษี (10/13 หลัก)
                  if (/^\d{10,13}$/.test(taxId)) {
                    const found = customers.find(cus => cus.tax_id === taxId);
                    if (found) {
                      // เติมข้อมูลให้อัตโนมัติ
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
          <Col md={6}>
            <FloatingLabel label="วิธีชำระเงิน">
              <Form.Control
                type="text"
                name="payment_method"
                value={form.payment_method}
                onChange={handleChange}
              />
            </FloatingLabel>
          </Col>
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
              <span>รายการสินค้า</span>
              <Button variant="info" size="sm" onClick={handleEditItems}>
                <i className="bi bi-pencil-square" /> แก้ไขรายการสินค้า
              </Button>
            </div>
          </Card.Header>
          <Card.Body className="p-0">
            <Table bordered hover responsive size="sm" className="mb-0 align-middle text-center">
              <thead className="table-light">
                <tr>
                  <th>#</th>
                  <th>บัญชี/รหัสสินค้า</th>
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
          defaultVatPercent={taxDefaults.vatPercent}
          defaultWhtMode={taxDefaults.whtMode}
          defaultWhtValue={taxDefaults.whtValue}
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
              <Button variant="danger" onClick={handleDelete} disabled={deleting}>
                {deleting ? <Spinner size="sm" /> : 'ลบใบแจ้งหนี้'}
              </Button>
            }
          </div>
          <div>
            <Button type="submit" variant="success" disabled={loading}>
              {loading ? <Spinner size="sm" /> : (isEdit ? 'บันทึก' : 'สร้างใบแจ้งหนี้')}
            </Button>
            {' '}
            <Button variant="secondary" onClick={onClose}>ปิด</Button>
          </div>
        </div>
      </Form>
    </Card>
  );
}
