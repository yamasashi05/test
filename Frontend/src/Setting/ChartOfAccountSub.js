import React, { useEffect, useState } from 'react';
import { Container, Table, Button, Modal, Form, Row, Col, InputGroup } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import Sidebar from '../Components/Sidebar';

function ChartOfAccountSub() {
  const [subAccounts, setSubAccounts] = useState([]);
  const [filterSubId, setFilterSubId] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState({
    sub_account_id: '',
    product_code: '',
    product_type: '',
    product_name: '',
    income_type: '',
    unit: '',
    description: ''
  });

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  // โหลด sub accounts
  const fetchSubAccounts = async () => {
    try {
      const params = filterSubId ? { sub_account_id: filterSubId } : {};
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/chart-of-accounts/sub`, {
        headers,
        params
      });
      setSubAccounts(res.data || []);
    } catch {
      Swal.fire('ผิดพลาด', 'โหลดข้อมูลบัญชีย่อยไม่สำเร็จ', 'error');
    }
  };

  useEffect(() => {
    fetchSubAccounts();
    // eslint-disable-next-line
  }, [filterSubId]);

  // เปิด modal เพิ่ม/แก้ไข
  const openModal = (item = null) => {
    setShowModal(true);
    setEditing(item);
    setFormData(item
      ? {
          sub_account_id: item.sub_account_id,
          product_code: item.product_code,
          product_type: item.product_type || '',
          product_name: item.product_name || '',
          income_type: item.income_type || '',
          unit: item.unit || '',
          description: item.description || ''
        }
      : {
          sub_account_id: '',
          product_code: '',
          product_type: '',
          product_name: '',
          income_type: '',
          unit: '',
          description: ''
        }
    );
  };

  // บันทึกข้อมูล
  const handleSave = async () => {
    if (
      !formData.sub_account_id ||
      !formData.product_code ||
      !formData.product_name
    ) {
      Swal.fire('กรุณากรอก Sub Account, รหัสสินค้า และชื่อสินค้า/บริการ', '', 'warning');
      return;
    }
    try {
      if (editing) {
        // PUT
        await axios.put(
          `${process.env.REACT_APP_API_URL}/api/chart-of-accounts/sub/${editing.sub_account_id}/${editing.product_code}`,
          formData,
          { headers }
        );
        Swal.fire('สำเร็จ', 'อัปเดตข้อมูลแล้ว', 'success');
      } else {
        // POST
        await axios.post(`${process.env.REACT_APP_API_URL}/api/chart-of-accounts/sub`, formData, { headers });
        Swal.fire('สำเร็จ', 'เพิ่มข้อมูลใหม่แล้ว', 'success');
      }
      setShowModal(false);
      setEditing(null);
      setFormData({
        sub_account_id: '',
        product_code: '',
        product_type: '',
        product_name: '',
        income_type: '',
        unit: '',
        description: ''
      });
      fetchSubAccounts();
    } catch (err) {
      Swal.fire('ผิดพลาด', err.response?.data?.error || 'บันทึกข้อมูลล้มเหลว', 'error');
    }
  };

  // ลบข้อมูล
  const handleDelete = async (item) => {
    const confirm = await Swal.fire({
      title: 'ลบข้อมูล?',
      text: `ต้องการลบ "${item.product_name}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });
    if (confirm.isConfirmed) {
      try {
        await axios.delete(
          `${process.env.REACT_APP_API_URL}/api/chart-of-accounts/sub/${item.sub_account_id}/${item.product_code}`,
          { headers }
        );
        Swal.fire('ลบแล้ว', '', 'success');
        fetchSubAccounts();
      } catch {
        Swal.fire('ผิดพลาด', 'ลบข้อมูลไม่สำเร็จ', 'error');
      }
    }
  };

  return (
    <Container className="py-4">
      <Sidebar />
      <h4>📒 บัญชีย่อยสินค้า/บริการ (Chart of Account Sub)</h4>
      <Row className="mb-3 align-items-end">
        <Col md={4}>
          <Form.Label>ค้นหา sub_account_id</Form.Label>
          <InputGroup>
            <Form.Control
              placeholder="ใส่รหัส sub_account เช่น G1"
              value={filterSubId}
              onChange={e => setFilterSubId(e.target.value.trim().toUpperCase())}
              maxLength={10}
            />
            <Button variant="outline-secondary" onClick={fetchSubAccounts}>ค้นหา</Button>
            <Button variant="outline-secondary" onClick={() => {
              setFilterSubId('');
              fetchSubAccounts();
            }}>ล้าง</Button>
          </InputGroup>
        </Col>
        <Col md="auto">
          <Button onClick={() => openModal()} className="mt-4">
            ➕ เพิ่มข้อมูลบัญชีย่อย
          </Button>
        </Col>
      </Row>
      <Table striped bordered hover responsive>
        <thead>
          <tr>
            <th>#</th>
            <th>sub_account_id</th>
            <th>รหัสสินค้า</th>
            <th>ประเภท</th>
            <th>ชื่อสินค้า/บริการ</th>
            <th>ประเภทรายได้</th>
            <th>หน่วย</th>
            <th>คำอธิบาย</th>
            <th>จัดการ</th>
          </tr>
        </thead>
        <tbody>
          {subAccounts.map((row, idx) => (
            <tr key={row.sub_account_id + row.product_code}>
              <td>{idx + 1}</td>
              <td>{row.sub_account_id}</td>
              <td>{row.product_code}</td>
              <td>{row.product_type}</td>
              <td>{row.product_name}</td>
              <td>{row.income_type}</td>
              <td>{row.unit}</td>
              <td>{row.description}</td>
              <td>
                <Button size="sm" variant="outline-primary" className="me-2"
                  onClick={() => openModal(row)}>
                  ✏️
                </Button>
                <Button size="sm" variant="outline-danger"
                  onClick={() => handleDelete(row)}>
                  🗑
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{editing ? 'แก้ไขบัญชีย่อย' : 'เพิ่มบัญชีย่อย'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Sub Account ID <span className="text-danger">*</span></Form.Label>
            <Form.Control
              type="text"
              value={formData.sub_account_id}
              onChange={e => setFormData({ ...formData, sub_account_id: e.target.value.toUpperCase() })}
              maxLength={10}
              disabled={!!editing}
              autoFocus
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>รหัสสินค้า/บริการ (Product Code) <span className="text-danger">*</span></Form.Label>
            <Form.Control
              type="text"
              value={formData.product_code}
              onChange={e => setFormData({ ...formData, product_code: e.target.value.toUpperCase() })}
              maxLength={20}
              disabled={!!editing}
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>ประเภทสินค้า/บริการ</Form.Label>
            <Form.Control
              type="text"
              value={formData.product_type}
              onChange={e => setFormData({ ...formData, product_type: e.target.value })}
              maxLength={50}
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>ชื่อสินค้า/บริการ <span className="text-danger">*</span></Form.Label>
            <Form.Control
              type="text"
              value={formData.product_name}
              onChange={e => setFormData({ ...formData, product_name: e.target.value })}
              maxLength={255}
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>ประเภทรายได้</Form.Label>
            <Form.Control
              type="text"
              value={formData.income_type}
              onChange={e => setFormData({ ...formData, income_type: e.target.value })}
              maxLength={100}
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>หน่วย</Form.Label>
            <Form.Control
              type="text"
              value={formData.unit}
              onChange={e => setFormData({ ...formData, unit: e.target.value })}
              maxLength={50}
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>คำอธิบาย</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={formData.description}
              onChange={e => setFormData({ ...formData, description: e.target.value })}
              maxLength={1000}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>ยกเลิก</Button>
          <Button variant="primary" onClick={handleSave}>บันทึก</Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}

export default ChartOfAccountSub;
