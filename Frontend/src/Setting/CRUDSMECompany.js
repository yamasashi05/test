import React, { useEffect, useState } from 'react';
import { Container, Row, Col, Card, Button, Modal, Form, Table } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';

// ✅ สร้าง axios instance ผูก baseURL + token อัตโนมัติ
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:3000';
const api = axios.create({ baseURL: `${API_BASE}/api` });
api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem('token');
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});

function CRUDSMECompany() {
  const [companies, setCompanies] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);

  // ✅ เพิ่ม prefix ใน initialForm
  const initialForm = {
    company_name: '',
    prefix: '',            // ⬅️ สำคัญ
    tax_id: '',
    name_en: '',
    address: '',
    branch: '',
    tel: '',
    email: '',
    account_name: '',
    bank: '',
    account_id: '',
    qr_code: '',
    website: '',
    vat: '',
    wht: ''
  };
  const [formData, setFormData] = useState(initialForm);

  useEffect(() => { fetchCompanies(); }, []);

  const toastErr = (title, err) => {
    const msg = err?.response?.data?.error || err?.message || 'Unknown error';
    Swal.fire(title, msg, 'error');
  };

  const fetchCompanies = async () => {
    try {
      const res = await api.get('/sme_company'); // ถ้า backend เปิด public GET จะผ่านได้, ถ้าต้อง auth ก็ได้อยู่เพราะ interceptor ใส่ token
      setCompanies(res.data || []);
    } catch (err) {
      toastErr('โหลดข้อมูลบริษัทไม่สำเร็จ', err);
    }
  };

  const handleSave = async () => {
    if (!String(formData.company_name || '').trim()) {
      Swal.fire('กรอกไม่ครบ', 'กรุณากรอกชื่อบริษัท', 'warning');
      return;
    }
    try {
      if (editingCompany) {
        await api.put(`/sme_company/${editingCompany.id}`, formData);
        Swal.fire('สำเร็จ', 'แก้ไขข้อมูลบริษัทเรียบร้อยแล้ว', 'success');
      } else {
        await api.post('/sme_company', formData);
        Swal.fire('สำเร็จ', 'เพิ่มบริษัทใหม่เรียบร้อย', 'success');
      }
      setShowModal(false);
      setEditingCompany(null);
      setFormData(initialForm);
      fetchCompanies();
    } catch (err) {
      // โชว์รายละเอียด error จาก backend (เช่น 401/403/duplicate ฯลฯ)
      toastErr('บันทึกข้อมูลบริษัทไม่สำเร็จ', err);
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
        await api.delete(`/sme_company/${id}`);
        Swal.fire('ลบแล้ว', 'ลบบริษัทเรียบร้อย', 'success');
        fetchCompanies();
      } catch (err) {
        toastErr('ไม่สามารถลบบริษัทได้', err);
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
                <th>VAT (%)</th>
                <th>WHT (%)</th>
                <th>จัดการ</th>
                
              </tr>
            </thead>
            <tbody>
              {companies.length === 0 ? (
                <tr><td colSpan="11" className="text-center">ไม่มีข้อมูล</td></tr>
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
                    <td>{c.vat ?? '-'}</td>
                    <td>{c.wht ?? '-'}</td>
                    
                    <td style={{ whiteSpace: 'nowrap' }}>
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
                            vat: c.vat ?? '',
                            wht: c.wht ?? ''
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
          {renderInput('VAT (%)', 'vat', 'number')}
          {renderInput('WHT (%)', 'wht', 'number')}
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
