import React, { useState, useEffect, } from 'react';
import { Form, Row, Col, Button, Card, FloatingLabel } from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios'; // ✅ เพิ่มบรรทัดนี้
import socket from '../../socket'; // ✅ นำเข้า socket.io client
import Select from 'react-select';

function QuotationForm({ onSubmit, defaultData = null, onClose }) {
  const [formData, setFormData] = useState({
    quotation_date: '',
    customer_name: '',
    customer_address: '',
    customer_tax_id: '',
    contact_name: '',
    contact_phone: '',
    project_name: '',
    discount: 0,
    wht_mode: 'none', // none, percent, amount
    wht_value: 0,
    vat: 0,
    vat_percent: 0, // ✅ เพิ่ม VAT
    notes: '',
  });
  const token = localStorage.getItem('token'); // 🔐 ต้องแน่ใจว่ามี JWT token
  const [items, setItems] = useState([
    {
      description: '',
      quantity: 1,
      unit_price: 0,
      showDetails: false, // 👈 toggle แสดงรายละเอียดเพิ่มเติม
      remark: ''
    }
  ]);
  // const [accounts, setAccounts] = useState([]);


  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  const addItem = () => setItems([...items, { description: '', quantity: 1, unit_price: 0 }]);
  const removeItem = (i) => setItems(items.filter((_, idx) => idx !== i));

  const subtotal = items.reduce(
    (sum, i) => sum + (parseFloat(i.quantity) || 0) * (parseFloat(i.unit_price) || 0),
    0
  );
  const afterDiscount = subtotal - (parseFloat(formData.discount) || 0);
  const vatPercent = parseFloat(formData.vat_percent || 0);
  const vat = (afterDiscount * vatPercent) / 100;

  const whtPercent = parseFloat(formData.wht_value);
  const wht =
    formData.wht_mode === 'percent' && !isNaN(whtPercent)
      ? (afterDiscount * whtPercent) / 100
      : formData.wht_mode === 'amount' && !isNaN(whtPercent)
        ? whtPercent
        : 0;
  // const total = afterDiscount - wht;
  const [accounts, setAccounts] = useState([]);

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

  useEffect(() => {
    if (defaultData) {
      setFormData({
        quotation_date: defaultData.quotation_date?.split('T')[0] || '',
        customer_name: defaultData.customer_name || '',
        customer_address: defaultData.customer_address || '',
        customer_tax_id: defaultData.customer_tax_id || '',
        contact_name: defaultData.contact_name || '',
        contact_phone: defaultData.contact_phone || '',
        project_name: defaultData.project_name || '',
        discount: defaultData.discount || 0,
        wht_mode:
          defaultData.withholding_percent > 0
            ? 'percent'
            : defaultData.withholding_amount > 0
              ? 'amount'
              : 'none',
        wht_value: defaultData.withholding_percent || defaultData.withholding_amount || 0,
        // vat: defaultData.vat || 0, // ✅ ลบออกเพราะใช้ vat_percent แทน
        vat_percent: defaultData.vat_percent || 0, // ✅ เพิ่มบรรทัดนี้
        notes: defaultData.notes || '',
      });

      if (defaultData.items && Array.isArray(defaultData.items)) {
        setItems(defaultData.items);
      }
    }
  }, [defaultData]);

  const total = afterDiscount + vat - wht;

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.quotation_date || !formData.customer_name || !formData.customer_address) {
      Swal.fire('กรุณากรอกข้อมูลที่จำเป็น', '', 'warning');
      return;
    }
    const afterDiscount = subtotal - (parseFloat(formData.discount) || 0);
    const vat = (afterDiscount * parseFloat(formData.vat_percent || 0)) / 100;

    // ✅ แยกคำนวณ
    const withholding_percent = formData.wht_mode === 'percent' ? parseFloat(formData.wht_value) || 0 : 0;
    const withholding_amount = formData.wht_mode === 'percent'
      ? (afterDiscount * withholding_percent) / 100
      : formData.wht_mode === 'amount'
        ? parseFloat(formData.wht_value) || 0
        : 0;

    const total = afterDiscount + vat - withholding_amount;

    const payload = {
      ...formData,
      items,
      subtotal,
      afterDiscount,
      wht,
      vat,
      total,
      withholding_percent,
      withholding_amount
    };
// console.log("Payload",payload)
    const token = localStorage.getItem('token');

    try {
      if (defaultData?.id) {
        await axios.put(`${process.env.REACT_APP_API_URL}/api/quotations/${defaultData.id}`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        socket.emit('quotationUpdated', { id: defaultData.id });
        Swal.fire('✅ แก้ไขสำเร็จ', '', 'success');
      } else {
        onSubmit(payload); // สำหรับสร้างใหม่
      }
      onClose();
    } catch (err) {
      Swal.fire('❌ เกิดข้อผิดพลาด', 'ไม่สามารถบันทึกได้', 'error');
    }
  };


  const handleDelete = async () => {
    const confirm = await Swal.fire({
      title: 'คุณแน่ใจหรือไม่?',
      text: 'เอกสารนี้จะถูกลบถาวร',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ใช่, ลบเลย',
      cancelButtonText: 'ยกเลิก',
    });

    if (confirm.isConfirmed) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/quotations/${defaultData.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        socket.emit('quotationDeleted', { id: defaultData.id }); // ✅ emit event ลบ
        Swal.fire('ลบสำเร็จ', '', 'success');

        onClose(); // ปิดหน้าต่าง
      } catch (err) {
        console.error('❌ Delete error:', err);
        Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถลบได้', 'error');
      }
    }
  };

  return (
    <Form onSubmit={handleSubmit} className="p-3">
      <h4 className="mb-4 fw-bold text-primary">📝 ใบเสนอราคา</h4>

      <Row className="mb-3">
        <Col md={6}>
          <FloatingLabel label="📅 วันที่">
            <Form.Control type="date" name="quotation_date" value={formData.quotation_date} onChange={handleChange} required />
          </FloatingLabel>
        </Col>
      </Row>

      <FloatingLabel label="👤 ชื่อลูกค้า *" className="mb-3">
        <Form.Control name="customer_name" value={formData.customer_name} onChange={handleChange} required />
      </FloatingLabel>

      <FloatingLabel label="🏠 ที่อยู่ลูกค้า *" className="mb-3">
        <Form.Control name="customer_address" as="textarea" rows={2} value={formData.customer_address} onChange={handleChange} required />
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

      <FloatingLabel label="📌 ชื่อโปรเจกต์" className="mb-3">
        <Form.Control name="project_name" value={formData.project_name} onChange={handleChange} />
      </FloatingLabel>

      <h5 className="mt-4 mb-3 text-success">📦 รายการสินค้า</h5>

      {items.map((item, index) => (
        <Card key={index} className="mb-3 shadow-sm border-0">
          <Card.Body>
            <Row className="g-2 align-items-end">
              <Col md={5}>
                <Form.Group className="mb-2">
                  <Form.Label>เลือกรายการบัญชี</Form.Label>
                  <Select
                    options={accounts.map((a) => ({
                      value: { code: a.account_number, name: a.account_name }, // 👈 เก็บเป็น object
                      label: `${a.account_number} - ${a.account_name}`,
                    }))}
                    value={accounts
                      .map((a) => ({
                        value: { code: a.account_number, name: a.account_name },
                        label: `${a.account_number} - ${a.account_name}`,
                      }))
                      .find((opt) => opt.value.code === item.product_code && opt.value.name === item.description) || null}
                    onChange={(selected) => {
                      // 👇 เก็บแยกเป็น 2 ฟิลด์
                      handleItemChange(index, 'product_code', selected.value.code);
                      handleItemChange(index, 'description', selected.value.name);
                    }}
                    placeholder="พิมพ์เลขบัญชีหรือชื่อบัญชี..."
                    isSearchable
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
              <Col md={2}>
                <FloatingLabel label="รวม">
                  <Form.Control
                    plaintext
                    readOnly
                    className="fw-bold text-end"
                    value={(item.quantity * item.unit_price).toFixed(2)}
                  />
                </FloatingLabel>
              </Col>
              <Col md={1} className="text-end">
                <Button variant="outline-danger" onClick={() => removeItem(index)}>
                  <i className="bi bi-trash-fill" />
                </Button>
              </Col>
            </Row>

            <div className="d-flex justify-content-between mt-2">
              <small className="text-muted"># รายการที่ {index + 1}</small>
              <Button
                variant="link"
                className="p-0 text-decoration-none"
                onClick={() => handleItemChange(index, 'showDetails', !item.showDetails)}
              >
                {item.showDetails ? '🔽 ซ่อนรายละเอียด' : '➕ เพิ่มรายละเอียด'}
              </Button>
            </div>

            {item.showDetails && (
              <Row className="mt-3">
                <Col md={12}>
                  <FloatingLabel label="หมายเหตุเพิ่มเติม">
                    <Form.Control
                      value={item.remark || ''}
                      onChange={(e) => handleItemChange(index, 'remark', e.target.value)}
                    />
                  </FloatingLabel>
                </Col>
              </Row>
            )}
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
            <Form.Select
              name="wht_mode"
              value={formData.wht_mode}
              onChange={(e) => {
                const val = e.target.value;
                if (!isNaN(parseFloat(val))) {
                  // 🔴 ปัญหาคือคุณตั้งค่า wht_value แต่ไม่ได้เซต wht_mode เป็น 'percent'
                  setFormData(prev => ({
                    ...prev,
                    wht_mode: 'percent',            // ✅ fix
                    wht_value: parseFloat(val)      // ✅ fix
                  }));
                } else {
                  setFormData(prev => ({ ...prev, wht_mode: val, wht_value: 0 }));
                }
              }}
            >
              <option value="none">ไม่มี</option>
              <option value="percent">ระบุเป็น %</option>
              <option value="amount">ระบุจำนวน</option>
              <option value="1">1%</option>
              <option value="1.5">1.5%</option>
              <option value="3">3%</option>
              <option value="5">5%</option>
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
        <Col>➕ VAT ({formData.vat_percent || 0}%): <strong>{vat.toFixed(2)}</strong> บาท</Col>
        <Col>✅ ยอดสุทธิ: <strong>{total.toFixed(2)}</strong> บาท</Col>
      </Row>


      <FloatingLabel label="หมายเหตุ" className="mb-4">
        <Form.Control as="textarea" name="notes" value={formData.notes} onChange={handleChange} />
      </FloatingLabel>

      <div className="d-flex justify-content-between mt-4">
        <div>
          {defaultData && (
            <Button variant="outline-danger" onClick={handleDelete}>
              🗑 ลบเอกสาร
            </Button>
          )}
        </div>
        <div className="d-flex gap-2">
          <Button variant="outline-secondary" onClick={onClose}>❌ ยกเลิก</Button>
          <Button type="submit" variant="primary">✅ บันทึก</Button>
        </div>
      </div>
    </Form>
  );

}

export default QuotationForm;
