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
  const handleUpdate = async (formData) => {
    if (!quotationData?.id) return;
    try {
      const payload = {
        ...formData,
        company_id: quotationData.company_id, // หรือใช้ companyId ก็ได้ถ้าเหมือนกัน
        team_id: quotationData.team_id,
        vat: formData.vat || 0,
        invoice_ref: formData.invoice_ref || '',
        sales_channel: formData.sales_channel || '',
        sales_person: formData.sales_person || '',
        withholding_percent:
          formData.wht_mode === 'percent' ? parseFloat(formData.wht_value || 0) : 0,
        withholding_amount:
          formData.wht_mode === 'amount' ? parseFloat(formData.wht_value || 0) : 0,
      };

      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/quotations/${quotationData.id}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      Swal.fire('✅ แก้ไขสำเร็จ', `แก้ไขใบเสนอราคาเรียบร้อย`, 'success');
      onHide(); // ปิด Sidebar
    } catch (err) {
      console.error('❌ PUT error', err);
      Swal.fire('❌ เกิดข้อผิดพลาด', 'ไม่สามารถแก้ไขใบเสนอราคาได้', 'error');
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
            <QuotationForm
              defaultData={quotationData}
              onSubmit={handleUpdate}
              onClose={onHide}
            />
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
