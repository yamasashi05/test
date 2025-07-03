import React, { useEffect, useState } from 'react';
import { Container, Table, Button, Modal, Form } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';

function ChartOfAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [formData, setFormData] = useState({ account_name: '', account_number: '' });

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchAccounts = async () => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/chart-of-accounts`, { headers });
      setAccounts(res.data || []);
    } catch {
      Swal.fire('เกิดข้อผิดพลาด', 'โหลดข้อมูลบัญชีไม่สำเร็จ', 'error');
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleSave = async () => {
    try {
      if (editingAccount) {
        await axios.put(`${process.env.REACT_APP_API_URL}/api/chart-of-accounts/${editingAccount.id}`, formData, { headers });
        Swal.fire('สำเร็จ', 'อัปเดตบัญชีแล้ว', 'success');
      } else {
        await axios.post(`${process.env.REACT_APP_API_URL}/api/chart-of-accounts`, formData, { headers });
        Swal.fire('สำเร็จ', 'เพิ่มบัญชีใหม่แล้ว', 'success');
      }
      setShowModal(false);
      setEditingAccount(null);
      setFormData({ account_name: '', account_number: '' });
      fetchAccounts();
    } catch {
      Swal.fire('ผิดพลาด', 'ไม่สามารถบันทึกข้อมูลได้', 'error');
    }
  };

  const handleDelete = async (id) => {
    const confirm = await Swal.fire({
      title: 'ลบบัญชี?',
      text: 'คุณแน่ใจหรือไม่ว่าจะลบบัญชีนี้?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });
    if (confirm.isConfirmed) {
      try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/chart-of-accounts/${id}`, { headers });
        Swal.fire('ลบแล้ว', '', 'success');
        fetchAccounts();
      } catch {
        Swal.fire('ผิดพลาด', 'ลบข้อมูลไม่สำเร็จ', 'error');
      }
    }
  };

  return (
    <Container className="py-4">
      <h4>📘 ผังบัญชี (Chart of Accounts)</h4>
      <Button className="mb-3" onClick={() => {
        setShowModal(true);
        setEditingAccount(null);
        setFormData({ account_name: '', account_number: '' });
      }}>
        ➕ เพิ่มบัญชี
      </Button>

      <Table striped bordered hover>
        <thead>
          <tr>
            <th>#</th>
            <th>ชื่อบัญชี</th>
            <th>เลขบัญชี</th>
            <th>การจัดการ</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((acc, idx) => (
            <tr key={acc.id}>
              <td>{idx + 1}</td>
              <td>{acc.account_name}</td>
              <td>{acc.account_number}</td>
              <td>
                <Button size="sm" variant="outline-primary" className="me-2"
                  onClick={() => {
                    setEditingAccount(acc);
                    setFormData({
                      account_name: acc.account_name,
                      account_number: acc.account_number
                    });
                    setShowModal(true);
                  }}>
                  ✏️ แก้ไข
                </Button>
                <Button size="sm" variant="outline-danger" onClick={() => handleDelete(acc.id)}>🗑 ลบ</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      {/* Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>{editingAccount ? '✏️ แก้ไขบัญชี' : '➕ เพิ่มบัญชีใหม่'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>ชื่อบัญชี</Form.Label>
            <Form.Control
              type="text"
              value={formData.account_name}
              onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
            />
          </Form.Group>
          <Form.Group>
            <Form.Label>เลขบัญชี</Form.Label>
            <Form.Control
              type="text"
              value={formData.account_number}
              onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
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

export default ChartOfAccounts;
