import React, { useState } from 'react';
import { Form, Row, Col, Button } from 'react-bootstrap';
import Swal from 'sweetalert2';

function QuotationForm({ onSubmit }) {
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
    notes: '',
  });

  const [items, setItems] = useState([
    { description: '', quantity: 1, unit_price: 0 },
  ]);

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
  const whtPercent = parseFloat(formData.wht_value);
  const wht =
    formData.wht_mode === 'percent' && !isNaN(whtPercent)
      ? (afterDiscount * whtPercent) / 100
      : formData.wht_mode === 'amount' && !isNaN(whtPercent)
        ? whtPercent
        : 0;
  // const total = afterDiscount - wht;


  const total = afterDiscount - wht;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.quotation_date || !formData.customer_name || !formData.customer_address) {
      Swal.fire('กรุณากรอกข้อมูลที่จำเป็น', '', 'warning');
      return;
    }
    const payload = { ...formData, items, subtotal, afterDiscount, wht, total };
    onSubmit(payload);
  };

  return (
    <Form onSubmit={handleSubmit}>
      <h5 className="mb-3">📝 สร้างใบเสนอราคา</h5>

      <Row className="mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>วันที่</Form.Label>
            <Form.Control type="date" name="quotation_date" value={formData.quotation_date} onChange={handleChange} required />
          </Form.Group>
        </Col>
      </Row>

      <Form.Group className="mb-3">
        <Form.Label>ชื่อลูกค้า *</Form.Label>
        <Form.Control name="customer_name" value={formData.customer_name} onChange={handleChange} required />
      </Form.Group>

      <Form.Group className="mb-3">
        <Form.Label>ที่อยู่ลูกค้า *</Form.Label>
        <Form.Control name="customer_address" as="textarea" rows={2} value={formData.customer_address} onChange={handleChange} required />
      </Form.Group>

      <Row className="mb-3">
        <Col>
          <Form.Group>
            <Form.Label>เลขประจำตัวผู้เสียภาษี</Form.Label>
            <Form.Control name="customer_tax_id" value={formData.customer_tax_id} onChange={handleChange} />
          </Form.Group>
        </Col>
        <Col>
          <Form.Group>
            <Form.Label>ผู้ติดต่อ</Form.Label>
            <Form.Control name="contact_name" value={formData.contact_name} onChange={handleChange} />
          </Form.Group>
        </Col>
        <Col>
          <Form.Group>
            <Form.Label>เบอร์โทร</Form.Label>
            <Form.Control name="contact_phone" value={formData.contact_phone} onChange={handleChange} />
          </Form.Group>
        </Col>
      </Row>

      <Form.Group className="mb-3">
        <Form.Label>ชื่อโปรเจกต์</Form.Label>
        <Form.Control name="project_name" value={formData.project_name} onChange={handleChange} />
      </Form.Group>

      <h6 className="mt-4">📦 รายการสินค้า</h6>
      {items.map((item, index) => (
        <Row key={index} className="align-items-end mb-2">
          <Col md={6}>
            <Form.Control
              placeholder="รายการ"
              value={item.description}
              onChange={(e) => handleItemChange(index, 'description', e.target.value)}
            />
          </Col>
          <Col md={2}>
            <Form.Control
              type="number"
              placeholder="จำนวน"
              value={item.quantity}
              onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
            />
          </Col>
          <Col md={2}>
            <Form.Control
              type="number"
              placeholder="ราคาต่อหน่วย"
              value={item.unit_price}
              onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
            />
          </Col>
          <Col md={1}>
            <Form.Control plaintext readOnly value={(item.quantity * item.unit_price).toFixed(2)} />
          </Col>
          <Col md={1}>
            <Button variant="danger" onClick={() => removeItem(index)}>🗑</Button>
          </Col>
        </Row>
      ))}
      <Button variant="secondary" onClick={addItem}>➕ เพิ่มรายการ</Button>

      <Row className="mt-4">
        <Col md={4}>
          <Form.Group>
            <Form.Label>ส่วนลด</Form.Label>
            <Form.Control type="number" name="discount" value={formData.discount} onChange={handleChange} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group>
            <Form.Label>หัก ณ ที่จ่าย</Form.Label>
            <Form.Select
              name="wht_mode"
              value={formData.wht_mode}
              onChange={(e) => {
                const val = e.target.value;
                if (!isNaN(parseFloat(val))) {
                  setFormData(prev => ({
                    ...prev,
                    wht_mode: 'percent',
                    wht_value: parseFloat(val)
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

          </Form.Group>
        </Col>
        <Col md={4}>
          {(formData.wht_mode === 'percent' || formData.wht_mode === 'amount') && (
            <Form.Group>
              <Form.Label>ระบุค่า</Form.Label>
              <Form.Control
                type="number"
                name="wht_value"
                value={formData.wht_value}
                onChange={handleChange}
              />
            </Form.Group>
          )}
        </Col>
      </Row>

      <Row className="mt-3">
        <Col>มูลค่ารวม: {subtotal.toFixed(2)} บาท</Col>
        <Col>หลังหักส่วนลด: {afterDiscount.toFixed(2)} บาท</Col>
        <Col>ยอดสุทธิ: {total.toFixed(2)} บาท</Col>
      </Row>

      <Form.Group className="mt-3">
        <Form.Label>หมายเหตุ</Form.Label>
        <Form.Control as="textarea" name="notes" value={formData.notes} onChange={handleChange} />
      </Form.Group>

      <div className="mt-3 d-flex justify-content-end">
        <Button type="submit" variant="primary">✅ บันทึก</Button>
      </div>
    </Form>
  );
}

export default QuotationForm;
