import React, { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Row, Col, Spinner } from 'react-bootstrap';
import Swal from 'sweetalert2';
import axios from 'axios';
import Sidebar from '../Components/Sidebar';

// ฟิลด์ลูกค้าตามฐานข้อมูล
const initialForm = {
  customer_code: '',
  nationality: '',
  tax_id: '',
  branch: '',
  entity_type: '',
  business_type: '',
  prefix: '',
  name: '',
  surname: '',
  contact_name: '',
  address: '',
  subdistrict: '',
  district: '',
  province: '',
  country: '',
  zipcode: ''
};

const apiUrl = `${process.env.REACT_APP_API_URL}/api/customers`;

const getTokenHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
});

export default function CustomerCRUD() {
  const [customers, setCustomers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [isEdit, setIsEdit] = useState(false);
  const [loading, setLoading] = useState(false);

  // โหลดรายชื่อลูกค้า
  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await axios.get(apiUrl, getTokenHeader());
      setCustomers(res.data);
    } catch {
      Swal.fire('โหลดข้อมูลผิดพลาด', '', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCustomers(); }, []);

  // เปิด modal เพิ่ม/แก้ไข
  const handleShowModal = (customer = null) => {
    if (customer) {
      setForm({ ...customer });
      setIsEdit(true);
    } else {
      setForm(initialForm);
      setIsEdit(false);
    }
    setShowModal(true);
  };

  // ปิด modal
  const handleCloseModal = () => setShowModal(false);

  // บันทึกข้อมูล
  const handleSave = async () => {
    try {
      if (isEdit) {
        await axios.put(`${apiUrl}/${form.customer_code}`, form, getTokenHeader());
        Swal.fire('บันทึกสำเร็จ', '', 'success');
      } else {
        await axios.post(apiUrl, form, getTokenHeader());
        Swal.fire('เพิ่มลูกค้าสำเร็จ', '', 'success');
      }
      handleCloseModal();
      fetchCustomers();
    } catch {
      Swal.fire('เกิดข้อผิดพลาด', '', 'error');
    }
  };

  // ลบลูกค้า
  const handleDelete = async (customer_code) => {
    const result = await Swal.fire({
      title: 'ลบลูกค้า?',
      text: 'ต้องการลบลูกค้านี้หรือไม่',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });
    if (result.isConfirmed) {
      try {
        await axios.delete(`${apiUrl}/${customer_code}`, getTokenHeader());
        Swal.fire('ลบสำเร็จ', '', 'success');
        fetchCustomers();
      } catch {
        Swal.fire('ลบไม่สำเร็จ', '', 'error');
      }
    }
  };

  return (
    
      
      <div>
        <Sidebar />
        <div className="d-flex justify-content-between mb-2">
          <h5>รายชื่อลูกค้า</h5>
          <Button variant="primary" onClick={() => handleShowModal()}>เพิ่มลูกค้า</Button>
      </div>
      <Table striped bordered hover responsive size="sm">
        <thead>
          <tr>
            <th>รหัสลูกค้า</th>
            <th>ชื่อ</th>
            <th>ประเภท</th>
            <th>เลขผู้เสียภาษี</th>
            <th>ประเทศ</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr><td colSpan={6}><Spinner /></td></tr>
          ) : customers.length === 0 ? (
            <tr><td colSpan={6} className="text-center">ไม่มีข้อมูล</td></tr>
          ) : customers.map(c => (
            <tr key={c.customer_code}>
              <td>{c.customer_code}</td>
              <td>{c.prefix} {c.name} {c.surname}</td>
              <td>{c.entity_type} {c.business_type}</td>
              <td>{c.tax_id}</td>
              <td>{c.country}</td>
              <td>
                <Button size="sm" variant="warning" onClick={() => handleShowModal(c)}>แก้ไข</Button>{' '}
                <Button size="sm" variant="danger" onClick={() => handleDelete(c.customer_code)}>ลบ</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      {/* Modal ฟอร์มลูกค้า */}
      <Modal show={showModal} onHide={handleCloseModal} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{isEdit ? 'แก้ไขลูกค้า' : 'เพิ่มลูกค้า'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Row>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>รหัสลูกค้า</Form.Label>
                  <Form.Control
                    value={form.customer_code}
                    name="customer_code"
                    onChange={e => setForm(f => ({ ...f, customer_code: e.target.value }))}
                    disabled={isEdit}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>ชื่อ</Form.Label>
                  <Form.Control
                    value={form.name}
                    name="name"
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group className="mb-2">
                  <Form.Label>นามสกุล</Form.Label>
                  <Form.Control
                    value={form.surname}
                    name="surname"
                    onChange={e => setForm(f => ({ ...f, surname: e.target.value }))}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>เลขผู้เสียภาษี</Form.Label>
                  <Form.Control
                    value={form.tax_id}
                    name="tax_id"
                    onChange={e => setForm(f => ({ ...f, tax_id: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>สาขา</Form.Label>
                  <Form.Control
                    value={form.branch}
                    name="branch"
                    onChange={e => setForm(f => ({ ...f, branch: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>ประเภทบุคคล</Form.Label>
                  <Form.Control
                    value={form.entity_type}
                    name="entity_type"
                    onChange={e => setForm(f => ({ ...f, entity_type: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>ประเภทธุรกิจ</Form.Label>
                  <Form.Control
                    value={form.business_type}
                    name="business_type"
                    onChange={e => setForm(f => ({ ...f, business_type: e.target.value }))}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>คำนำหน้า</Form.Label>
                  <Form.Control
                    value={form.prefix}
                    name="prefix"
                    onChange={e => setForm(f => ({ ...f, prefix: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>ชื่อผู้ติดต่อ</Form.Label>
                  <Form.Control
                    value={form.contact_name}
                    name="contact_name"
                    onChange={e => setForm(f => ({ ...f, contact_name: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-2">
                  <Form.Label>ที่อยู่</Form.Label>
                  <Form.Control
                    value={form.address}
                    name="address"
                    onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>แขวง/ตำบล</Form.Label>
                  <Form.Control
                    value={form.subdistrict}
                    name="subdistrict"
                    onChange={e => setForm(f => ({ ...f, subdistrict: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>เขต/อำเภอ</Form.Label>
                  <Form.Control
                    value={form.district}
                    name="district"
                    onChange={e => setForm(f => ({ ...f, district: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>จังหวัด</Form.Label>
                  <Form.Control
                    value={form.province}
                    name="province"
                    onChange={e => setForm(f => ({ ...f, province: e.target.value }))}
                  />
                </Form.Group>
              </Col>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>ประเทศ</Form.Label>
                  <Form.Control
                    value={form.country}
                    name="country"
                    onChange={e => setForm(f => ({ ...f, country: e.target.value }))}
                  />
                </Form.Group>
              </Col>
            </Row>
            <Row>
              <Col md={3}>
                <Form.Group className="mb-2">
                  <Form.Label>รหัสไปรษณีย์</Form.Label>
                  <Form.Control
                    value={form.zipcode}
                    name="zipcode"
                    onChange={e => setForm(f => ({ ...f, zipcode: e.target.value }))}
                  />
                </Form.Group>
              </Col>
            </Row>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="success" onClick={handleSave}>
            {isEdit ? 'อัปเดต' : 'บันทึก'}
          </Button>
          <Button variant="secondary" onClick={handleCloseModal}>ยกเลิก</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
