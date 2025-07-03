import React, { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Button, Modal, Form, Table } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';

function CRUDSMECompany() {
  const [companies, setCompanies] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [formData, setFormData] = useState({
    company_name: '',
    tax_id: ''
  });

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    fetchCompanies();
  }, []);

  const fetchCompanies = async () => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company`, { headers });
      setCompanies(res.data || []);
    } catch {
      Swal.fire('ผิดพลาด', 'โหลดข้อมูลบริษัทไม่สำเร็จ', 'error');
    }
  };

  const handleSave = async () => {
    try {
      if (editingCompany) {
        await axios.put(`${process.env.REACT_APP_API_URL}/api/sme_company/${editingCompany.id}`, formData, { headers });
        Swal.fire('สำเร็จ', 'แก้ไขข้อมูลบริษัทเรียบร้อยแล้ว', 'success');
      } else {
        await axios.post(`${process.env.REACT_APP_API_URL}/api/sme_company`, formData, { headers });
        Swal.fire('สำเร็จ', 'เพิ่มบริษัทใหม่เรียบร้อย', 'success');
      }
      setShowModal(false);
      setEditingCompany(null);
      setFormData({ company_name: '', tax_id: '' });
      fetchCompanies();
    } catch {
      Swal.fire('ผิดพลาด', 'บันทึกข้อมูลบริษัทไม่สำเร็จ', 'error');
    }
  };

  const handleDelete = async (id) => {
    const confirm = await Swal.fire({
      title: 'ลบบริษัท?',
      text: 'คุณแน่ใจหรือไม่ว่าต้องการลบบริษัทนี้',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });

    if (confirm.isConfirmed) {
      try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/sme_company/${id}`, { headers });
        Swal.fire('ลบแล้ว', 'ลบบริษัทเรียบร้อย', 'success');
        fetchCompanies();
      } catch {
        Swal.fire('ผิดพลาด', 'ไม่สามารถลบบริษัทได้', 'error');
      }
    }
  };

  return (
    <Container className="py-4">
      <Row className="mb-3">
        <Col><h4>🏢 บริษัท SME</h4></Col>
        <Col className="text-end">
          <Button onClick={() => {
            setShowModal(true);
            setEditingCompany(null);
            setFormData({ company_name: '', tax_id: '' });
          }}>
            ➕ เพิ่มบริษัท
          </Button>
        </Col>
      </Row>

      <Card>
        <Card.Body>
          <Table responsive bordered hover>
            <thead>
              <tr>
                <th>#</th>
                <th>ชื่อบริษัท</th>
                <th>เลขผู้เสียภาษี</th>
                <th>จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {companies.length === 0 ? (
                <tr><td colSpan="4" className="text-center">ไม่มีข้อมูล</td></tr>
              ) : (
                companies.map((c, idx) => (
                  <tr key={c.id}>
                    <td>{idx + 1}</td>
                    <td>{c.company_name}</td>
                    <td>{c.tax_id}</td>
                    <td>
                      <Button
                        variant="outline-primary"
                        size="sm"
                        onClick={() => {
                          setEditingCompany(c);
                          setFormData({ company_name: c.company_name, tax_id: c.tax_id });
                          setShowModal(true);
                        }}
                      >
                        ✏️ แก้ไข
                      </Button>{' '}
                      <Button
                        variant="outline-danger"
                        size="sm"
                        onClick={() => handleDelete(c.id)}
                      >
                        🗑 ลบ
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </Card.Body>
      </Card>

      <Modal show={showModal} onHide={() => setShowModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>{editingCompany ? '✏️ แก้ไขบริษัท' : '➕ เพิ่มบริษัทใหม่'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>ชื่อบริษัท</Form.Label>
            <Form.Control
              type="text"
              value={formData.company_name}
              onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
            />
          </Form.Group>
          <Form.Group>
            <Form.Label>เลขผู้เสียภาษี</Form.Label>
            <Form.Control
              type="text"
              value={formData.tax_id}
              onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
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

export default CRUDSMECompany;
