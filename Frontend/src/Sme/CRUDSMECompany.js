import React, { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Button, Modal, Form, Table } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import Sidebar from '../Components/Sidebar';

function CRUDSMECompany() {
  const [companies, setCompanies] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const initialForm = {
    company_name: '', tax_id: '', name_en: '', address: '', branch: '',
    tel: '', email: '', account_name: '', bank: '', account_id: '', qr_code: '', website: ''
  };
  const [formData, setFormData] = useState(initialForm);

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => { fetchCompanies(); }, []);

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
        await axios.put(
          `${process.env.REACT_APP_API_URL}/api/sme_company/${editingCompany.id}`,
          formData, { headers }
        );
        Swal.fire('สำเร็จ', 'แก้ไขข้อมูลบริษัทเรียบร้อยแล้ว', 'success');
      } else {
        await axios.post(`${process.env.REACT_APP_API_URL}/api/sme_company`, formData, { headers });
        Swal.fire('สำเร็จ', 'เพิ่มบริษัทใหม่เรียบร้อย', 'success');
      }
      setShowModal(false);
      setEditingCompany(null);
      setFormData(initialForm);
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

  // ฟอร์มรวม input หลาย field แบบ DRY
  const renderInput = (label, key, type = 'text', required = false) => (
    <Form.Group className="mb-2" controlId={key}>
      <Form.Label>{label}</Form.Label>
      <Form.Control
        type={type}
        value={formData[key] ?? ''}
        onChange={e => setFormData({ ...formData, [key]: e.target.value })}
        required={required}
      />
    </Form.Group>
  );

  return (
    <Container className="py-4">
      <Sidebar />
      <Row className="mb-3">
        <Col><h4>🏢 บริษัท SME</h4></Col>
        <Col className="text-end">
          <Button onClick={() => {
            setShowModal(true);
            setEditingCompany(null);
            setFormData(initialForm);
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
                <th>คำนำหน้า</th>
                <th>ชื่อบริษัท</th>
                <th>ชื่ออังกฤษ</th>
                <th>เลขผู้เสียภาษี</th>
                <th>เบอร์โทร</th>
                <th>Email</th>
                <th>เว็บไซต์</th>
                
              </tr>
            </thead>
            <tbody>
              {companies.length === 0 ? (
                <tr><td colSpan="8" className="text-center">ไม่มีข้อมูล</td></tr>
              ) : (
                companies.map((c, idx) => (
                  <tr key={c.id}>
                    <td>{idx + 1}</td>
                    <td>{c.prefix}</td>
                    <td>{c.company_name}</td>
                    <td>{c.name_en}</td>
                    <td>{c.tax_id}</td>
                    <td>{c.tel}</td>
                    <td>{c.email}</td>
                    <td>{c.website}</td>
                    
                    <td>
                      <Button
                        variant="outline-primary" size="sm"
                        onClick={() => {
                          setEditingCompany(c);
                          setFormData({
                            prefix: c.prefix || '',
                            company_name: c.company_name || '',
                            tax_id: c.tax_id || '',
                            name_en: c.name_en || '',
                            address: c.address || '',
                            branch: c.branch || '',
                            tel: c.tel || '',
                            email: c.email || '',
                            account_name: c.account_name || '',
                            bank: c.bank || '',
                            account_id: c.account_id || '',
                            qr_code: c.qr_code || '',
                            website: c.website || '',
                            
                          });
                          setShowModal(true);
                        }}
                      >✏️ แก้ไข</Button>{' '}
                      <Button
                        variant="outline-danger" size="sm"
                        onClick={() => handleDelete(c.id)}
                      >🗑 ลบ</Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </Card.Body>
      </Card>

      <Modal show={showModal} onHide={() => setShowModal(false)} scrollable>
        <Modal.Header closeButton>
          <Modal.Title>{editingCompany ? '✏️ แก้ไขบริษัท' : '➕ เพิ่มบริษัทใหม่'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {renderInput('คำนำหน้า', 'prefix')}
          {renderInput('ชื่อบริษัท', 'company_name', 'text', true)}
          {renderInput('ชื่ออังกฤษ', 'name_en')}
          {renderInput('เลขผู้เสียภาษี', 'tax_id')}
          {renderInput('ที่อยู่', 'address')}
          {renderInput('สาขา', 'branch')}
          {renderInput('เบอร์โทร', 'tel')}
          {renderInput('Email', 'email')}
          {renderInput('ชื่อบัญชี', 'account_name')}
          {renderInput('ธนาคาร', 'bank')}
          {renderInput('เลขที่บัญชี', 'account_id')}
          {renderInput('QR Code (URL/Path)', 'qr_code')}
          {renderInput('เว็บไซต์', 'website')}
          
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
