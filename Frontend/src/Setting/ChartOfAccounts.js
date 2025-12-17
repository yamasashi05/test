import React, { useEffect, useState } from 'react';
import { Container, Table, Button, Modal, Form } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx-js-style';

function ChartOfAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [formData, setFormData] = useState({
    account_code: '',
    sub_account_code: '',
    account_name_th: '',
    account_name_en: ''
  });

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  // โหลดบัญชี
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
    // eslint-disable-next-line
  }, []);

  const exportToExcel = () => {
    if (!accounts.length) {
      Swal.fire('ไม่มีข้อมูล', 'ไม่พบรายการบัญชีสำหรับส่งออก', 'info');
      return;
    }

    const header = [
      '#',
      'รหัสบัญชี',
      'รหัสบัญชีย่อย',
      'ชื่อบัญชี (ไทย)',
      'ชื่อบัญชี (อังกฤษ)'
    ];

    const rows = accounts.map((acc, idx) => [
      idx + 1,
      acc.account_code || '',
      acc.sub_account_code || '',
      acc.account_name_th || '',
      acc.account_name_en || ''
    ]);

    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 12 },
      { wch: 14 },
      { wch: 32 },
      { wch: 28 }
    ];

    const applyTableStyles = (worksheet, headerRows = 1) => {
      if (!worksheet['!ref']) return;
      const range = XLSX.utils.decode_range(worksheet['!ref']);
      const border = {
        top: { style: 'thin', color: { rgb: '333333' } },
        bottom: { style: 'thin', color: { rgb: '333333' } },
        left: { style: 'thin', color: { rgb: '333333' } },
        right: { style: 'thin', color: { rgb: '333333' } }
      };
      const headerBorder = {
        top: { style: 'medium', color: { rgb: '111111' } },
        bottom: { style: 'medium', color: { rgb: '111111' } },
        left: { style: 'thin', color: { rgb: '333333' } },
        right: { style: 'thin', color: { rgb: '333333' } }
      };
      const headerFill = { patternType: 'solid', fgColor: { rgb: '0A4FA5' } };
      const zebraFill = { patternType: 'solid', fgColor: { rgb: 'EEF3FB' } };
      const baseAlignment = { vertical: 'center', wrapText: true };

      for (let r = range.s.r; r <= range.e.r; r += 1) {
        for (let c = range.s.c; c <= range.e.c; c += 1) {
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = worksheet[addr];
          if (!cell) continue;

          const isHeader = r < headerRows;
          const isOddRow = (r - headerRows) % 2 === 0;
          cell.s = {
            ...(cell.s || {}),
            font: isHeader
              ? { bold: true, color: { rgb: 'FFFFFF' }, sz: 12 }
              : { color: { rgb: '111111' }, sz: 10 },
            fill: isHeader
              ? headerFill
              : isOddRow
              ? zebraFill
              : { patternType: 'solid', fgColor: { rgb: 'FFFFFF' } },
            alignment: {
              ...baseAlignment,
              horizontal: c === 0 ? 'center' : isHeader ? 'center' : 'left'
            },
            border: isHeader ? headerBorder : border
          };
        }
      }

      worksheet['!rows'] = worksheet['!rows'] || [];
      worksheet['!rows'][0] = { hpt: 18 };
    };

    applyTableStyles(ws);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ChartOfAccounts');
    const timestamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
    XLSX.writeFile(wb, `chart_of_accounts_${timestamp}.xlsx`);
  };

  // บันทึกบัญชี (ทั้งเพิ่มและแก้ไข)
  const handleSave = async () => {
    // Validation
    if (!formData.account_code || !formData.account_name_th) {
      Swal.fire('กรุณากรอก "รหัสบัญชี" และ "ชื่อบัญชี (ไทย)"', '', 'warning');
      return;
    }
    if (formData.account_code.length < 4) {
      Swal.fire('รหัสบัญชีควรมีอย่างน้อย 4 หลัก', '', 'warning');
      return;
    }
    // ตรวจห้ามรหัสบัญชีหลักซ้ำ (ตอนเพิ่มใหม่)
    if (!editingAccount && accounts.some(a => a.account_code === formData.account_code && a.sub_account_code === formData.sub_account_code)) {
      Swal.fire('รหัสบัญชีและรหัสบัญชีย่อยนี้ถูกใช้ไปแล้ว', '', 'warning');
      return;
    }
    // ตรวจห้ามบัญชีย่อยซ้ำ (optional: อาจ disable ได้ถ้าจะใช้ได้มากกว่า 1)
    if (!editingAccount && formData.sub_account_code) {
      if (accounts.some(a => a.sub_account_code === formData.sub_account_code)) {
        Swal.fire('รหัสบัญชีย่อยซ้ำกับบัญชีอื่น', '', 'warning');
        return;
      }
    }
    try {
      if (editingAccount) {
        await axios.put(
          `${process.env.REACT_APP_API_URL}/api/chart-of-accounts/${editingAccount.id}`,
          formData,
          { headers }
        );
        Swal.fire('สำเร็จ', 'อัปเดตบัญชีแล้ว', 'success');
      } else {
        await axios.post(`${process.env.REACT_APP_API_URL}/api/chart-of-accounts`, formData, { headers });
        Swal.fire('สำเร็จ', 'เพิ่มบัญชีใหม่แล้ว', 'success');
      }
      setShowModal(false);
      setEditingAccount(null);
      setFormData({ account_code: '', sub_account_code: '', account_name_th: '', account_name_en: '' });
      fetchAccounts();
    } catch (err) {
      Swal.fire('ผิดพลาด', err.response?.data?.error || 'ไม่สามารถบันทึกข้อมูลได้', 'error');
    }
  };

  // ลบบัญชี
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

  // เปิด Modal สำหรับเพิ่ม/แก้ไข
  const openModal = (acc = null) => {
    setShowModal(true);
    setEditingAccount(acc);
    setFormData(acc
      ? {
          account_code: acc.account_code,
          sub_account_code: acc.sub_account_code || '',
          account_name_th: acc.account_name_th,
          account_name_en: acc.account_name_en || ''
        }
      : { account_code: '', sub_account_code: '', account_name_th: '', account_name_en: '' }
    );
  };

  const exportBtnStyle = {
    background: 'linear-gradient(90deg, #0fb36c, #0da95f)',
    border: 'none',
    color: '#fff',
    fontWeight: 700,
    padding: '10px 18px',
    borderRadius: 12,
    boxShadow: '0 6px 14px rgba(15, 179, 108, 0.28)',
    letterSpacing: 0.2
  };

  return (
    <Container className="py-4">
      <h4>📘 ผังบัญชี (Chart of Accounts)</h4>
      <div className="d-flex gap-2 mb-3">
        <Button onClick={() => openModal(null)}>
          ➕ เพิ่มบัญชี
        </Button>
        <Button style={exportBtnStyle} onClick={exportToExcel}>
          ⬇️ Export Excel
        </Button>
      </div>

      <Table striped bordered hover responsive>
        <thead>
          <tr>
            <th>#</th>
            <th>รหัสบัญชี</th>
            <th>รหัสบัญชีย่อย</th>
            <th>ชื่อบัญชี (ไทย)</th>
            <th>ชื่อบัญชี (อังกฤษ)</th>
            <th>การจัดการ</th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((acc, idx) => (
            <tr key={acc.id}>
              <td>{idx + 1}</td>
              <td>{acc.account_code}</td>
              <td>{acc.sub_account_code || '-'}</td>
              <td>{acc.account_name_th}</td>
              <td>{acc.account_name_en}</td>
              <td>
                <Button size="sm" variant="outline-primary" className="me-2"
                  onClick={() => openModal(acc)}>
                  ✏️ แก้ไข
                </Button>
                <Button size="sm" variant="outline-danger" onClick={() => handleDelete(acc.id)}>🗑 ลบ</Button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>

      {/* Modal */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{editingAccount ? '✏️ แก้ไขบัญชี' : '➕ เพิ่มบัญชีใหม่'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>รหัสบัญชีหลัก (account_code) <span className="text-danger">*</span></Form.Label>
            <Form.Control
              type="text"
              value={formData.account_code}
              onChange={e => setFormData({ ...formData, account_code: e.target.value })}
              disabled={!!editingAccount}
              autoFocus
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>รหัสบัญชีย่อย (sub_account_code)</Form.Label>
            <Form.Control
              type="text"
              value={formData.sub_account_code}
              onChange={e => setFormData({ ...formData, sub_account_code: e.target.value })}
              maxLength={10}
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>ชื่อบัญชี (ไทย) <span className="text-danger">*</span></Form.Label>
            <Form.Control
              type="text"
              value={formData.account_name_th}
              onChange={e => setFormData({ ...formData, account_name_th: e.target.value })}
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>ชื่อบัญชี (อังกฤษ)</Form.Label>
            <Form.Control
              type="text"
              value={formData.account_name_en}
              onChange={e => setFormData({ ...formData, account_name_en: e.target.value })}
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
