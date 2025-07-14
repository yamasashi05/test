import React, { useState, useEffect } from 'react';
import { Offcanvas, Nav } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';

import QuotationForm from './QuotationForm';
import InvoiceForm from './InvoiceForm';
import ReceiptForm from './ReceiptForm';
import QuotationPaper from './QuotationPaper';
import InvoiceFormCreate from './InvoiceFormCreate'; // ✅ นำเข้าใหม่

function QuotationSidebar({ show, onHide, mode = 'create', quotationData = null, companyId, teamId }) {
  const [activeTab, setActiveTab] = useState(mode);
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (show) setActiveTab(mode);
  }, [show, mode]);

  const canEdit = Boolean(quotationData);
  const canViewInvoice = canEdit;
  const canViewReceipt = Boolean(quotationData?.invoice_ref);

  const handleCreate = async (formData) => {
    try {
      const payload = {
        ...formData,
        company_id: companyId,
        team_id: teamId,
        vat: 0,
        invoice_ref: '',
        sales_channel: '',
        sales_person: '',
        withholding_percent: formData.wht_mode === 'percent' ? parseFloat(formData.wht_value || 0) : 0,
        withholding_amount: formData.wht_mode === 'amount' ? parseFloat(formData.wht_value || 0) : 0,
      };

      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/quotations`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      Swal.fire('✅ บันทึกสำเร็จ', `เลขที่ใบเสนอราคา: ${res.data.quotation_no}`, 'success');
      onHide();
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
        company_id: quotationData.company_id,
        team_id: quotationData.team_id,
        vat: formData.vat || 0,
        invoice_ref: formData.invoice_ref || '',
        sales_channel: formData.sales_channel || '',
        sales_person: formData.sales_person || '',
        withholding_percent: formData.wht_mode === 'percent' ? parseFloat(formData.wht_value || 0) : 0,
        withholding_amount: formData.wht_mode === 'amount' ? parseFloat(formData.wht_value || 0) : 0,
      };

      await axios.put(`${process.env.REACT_APP_API_URL}/api/quotations/${quotationData.id}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      Swal.fire('✅ แก้ไขสำเร็จ', `แก้ไขใบเสนอราคาเรียบร้อย`, 'success');
      onHide();
    } catch (err) {
      console.error('❌ PUT error', err);
      Swal.fire('❌ เกิดข้อผิดพลาด', 'ไม่สามารถแก้ไขใบเสนอราคาได้', 'error');
    }
  };

  return (
    <Offcanvas
      show={show}
      onHide={onHide}
      placement="end"
      scroll
      backdrop={false}
      style={{ width: 'min(100%, 800px)', borderTopLeftRadius: '1rem', borderBottomLeftRadius: '1rem' }}
    >
      <Offcanvas.Header closeButton>
        <Offcanvas.Title>
          {{
            create: '📝 สร้างใบเสนอราคา',
            edit: '✏️ แก้ไขใบเสนอราคา',
            send: '📤 ส่งใบเสนอราคา',
            invoice: '📄 ใบแจ้งหนี้',
            receipt: '📥 ใบเสร็จรับเงิน',
          }[activeTab]}
        </Offcanvas.Title>
      </Offcanvas.Header>

      {/* Top Tabs */}
      <Nav variant="tabs" activeKey={activeTab} onSelect={(key) => setActiveTab(key)}>
        <Nav.Item><Nav.Link eventKey="edit" disabled={!canEdit}>✏️ QT</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="invoice" disabled={!canViewInvoice}>📄 IV</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="receipt" disabled={!canViewReceipt}>📥 RE</Nav.Link></Nav.Item>
      </Nav>

      <Offcanvas.Body className="d-flex">
        {/* Side Icons */}
        <Nav variant="pills" className="flex-column me-4" style={{ minWidth: '45px' }}>
          <Nav.Item><Nav.Link active={activeTab === 'create'} onClick={() => setActiveTab('create')}>📝</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link active={activeTab === 'edit'} onClick={() => setActiveTab('edit')} disabled={!canEdit}>✏️</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link active={activeTab === 'send'} onClick={() => setActiveTab('send')} disabled={!canEdit}>📤</Nav.Link></Nav.Item>
        </Nav>

        <div className="flex-grow-1">
          {activeTab === 'create' && (
            <QuotationForm onSubmit={handleCreate} onClose={onHide} />
          )}


          {activeTab === 'invoice-create' && (
            <InvoiceFormCreate
              onClose={onHide}
              companyId={companyId}
              teamId={teamId}
            />
          )}


          {activeTab === 'edit' && quotationData && (
            <QuotationForm defaultData={quotationData} onSubmit={handleUpdate} onClose={onHide} />
          )}

          {activeTab === 'invoice' && quotationData && (
            quotationData.invoice_ref
              ? <InvoiceForm
                quotation={quotationData}
                onClose={onHide}
                companyId={companyId}
                teamId={teamId}
                created_by_username={quotationData.created_by_username || 'ไม่ทราบ'}
              />
              : <InvoiceFormCreate
                quotation={quotationData}
                onClose={onHide}
              />
          )}


          {activeTab === 'receipt' && quotationData && (
            <ReceiptForm
              invoiceId={quotationData.id}
              companyId={companyId}
              teamId={teamId}
              onSuccess={(data) => console.log('🎉 Receipt saved:', data)}
              onClose={onHide}
            />
          )}

          {activeTab === 'send' && quotationData && (
            <QuotationPaper
              quotation={quotationData}
              items={quotationData.items || []}
            />
          )}
        </div>
      </Offcanvas.Body>
    </Offcanvas>
  );
}

export default QuotationSidebar;
