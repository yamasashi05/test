import React, { useState, useEffect } from 'react';
import { Offcanvas, Nav } from 'react-bootstrap';
import QuotationForm from './QuotationForm';
import axios from 'axios';
import Swal from 'sweetalert2';
function QuotationSidebar({ show, onHide, mode = 'create', quotationData = null, companyId, teamId }) {
  const [activeTab, setActiveTab] = useState(mode);

  useEffect(() => {
    if (show) setActiveTab(mode);
  }, [show, mode]);

  const token = localStorage.getItem('token'); // 🔐 ต้องแน่ใจว่ามี JWT token

  const handleCreate = async (formData) => {
    try {
      const payload = {
        ...formData,
        company_id: companyId,
        team_id: teamId,
        vat: 0, // ถ้ายังไม่มี VAT
        invoice_ref: '',
        sales_channel: '',
        sales_person: '',
        withholding_percent:
          formData.wht_mode === 'percent' ? parseFloat(formData.wht_value || 0) : 0,
        withholding_amount:
          formData.wht_mode === 'amount' ? parseFloat(formData.wht_value || 0) : 0,
      };

      const res = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/quotations`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      Swal.fire('✅ บันทึกสำเร็จ', `เลขที่ใบเสนอราคา: ${res.data.quotation_no}`, 'success');
      onHide(); // ปิด Sidebar

    } catch (err) {
      console.error('❌ POST error', err);
      Swal.fire('❌ เกิดข้อผิดพลาด', 'ไม่สามารถบันทึกใบเสนอราคาได้', 'error');
    }
  };

  return (
    <Offcanvas show={show} onHide={onHide} placement="end" scroll backdrop={false} style={{ width: '800px' }}>
      <Offcanvas.Header closeButton>
        <Offcanvas.Title>
          {activeTab === 'create' && '📝 สร้างใบเสนอราคา'}
          {activeTab === 'edit' && '✏️ แก้ไขใบเสนอราคา'}
          {activeTab === 'send' && '📤 ส่งใบเสนอราคา'}
        </Offcanvas.Title>
      </Offcanvas.Header>

      <Offcanvas.Body className="d-flex">
        <Nav variant="pills" className="flex-column me-4" style={{ minWidth: '45px' }}>
          <Nav.Item><Nav.Link active={activeTab === 'create'} onClick={() => setActiveTab('create')}>📝</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link active={activeTab === 'edit'} onClick={() => setActiveTab('edit')} disabled={!quotationData}>✏️</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link active={activeTab === 'send'} onClick={() => setActiveTab('send')} disabled={!quotationData}>📤</Nav.Link></Nav.Item>
        </Nav>

        <div className="flex-grow-1">
          {activeTab === 'create' && (
            <QuotationForm onSubmit={handleCreate} onClose={onHide} />
          )}
          {activeTab === 'edit' && quotationData && (
            <QuotationForm defaultData={quotationData} onSubmit={data => console.log('Edit:', data)} />
          )}
          {activeTab === 'send' && quotationData && (
            <div><h5>📤 ส่งใบเสนอราคา</h5><p>อยู่ระหว่างพัฒนา</p></div>
          )}
        </div>
      </Offcanvas.Body>
    </Offcanvas>
  );
}


export default QuotationSidebar;
