import React, { useState, useEffect } from 'react';
import { Offcanvas, Nav, Button } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';

import QuotationForm from './QuotationForm';
import InvoiceForm from './InvoiceForm';
import InvoicePaper from './InvoicePaper';
import ReceiptForm from './ReceiptForm';
import QuotationPaper from './QuotationPaper';
import InvoiceFormCreate from './InvoiceFormCreate';
import { Link } from 'react-router-dom';

function QuotationSidebar({ show, onHide, mode = 'qt-create', quotationData = null, companyId, teamId, company }) {
  const [activeTab, setActiveTab] = useState(mode);
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (show) setActiveTab(mode);
  }, [show, mode]);

  const canEdit = Boolean(quotationData);
  const canViewInvoice = Boolean(quotationData);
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

  const [docType, modeType] = activeTab.split('-');

  const tabLabels = {
    qt: '📝 ใบเสนอราคา',
    iv: '📄 ใบแจ้งหนี้',
    re: '📥 ใบเสร็จรับเงิน',
  };

  const modeLabels = {
    create: '➕ สร้าง',
    edit: '📝 แก้ไข',
    send: '📤 ส่ง',
  };

  return (
    <Offcanvas
      show={show}
      onHide={onHide}
      placement="end"
      scroll
      backdrop={false}
      style={{ width: 'min(100%, 850px)', borderTopLeftRadius: '1rem', borderBottomLeftRadius: '1rem' }}
    >
      <Offcanvas.Header closeButton>
        <Offcanvas.Title>
          {tabLabels[docType] || ''} - {modeLabels[modeType] || ''}
        </Offcanvas.Title>
      </Offcanvas.Header>

      {/* Tabs เอกสารหลัก */}
      <Nav variant="tabs" activeKey={docType} onSelect={(key) => setActiveTab(`${key}-${modeType}`)}>
        <Nav.Item><Nav.Link eventKey="qt">📝 QT</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="iv" disabled={!canViewInvoice}>📄 IV</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="re" disabled={!canViewReceipt}>📥 RE</Nav.Link></Nav.Item>
      </Nav>

      {/* Sub-tabs สำหรับโหมด */}
      <Nav variant="pills" className="mt-2 px-3" activeKey={modeType} onSelect={(key) => setActiveTab(`${docType}-${key}`)}>
        <Nav.Item><Nav.Link eventKey="create">➕ สร้าง</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="edit" disabled={!canEdit}>📝 แก้ไข</Nav.Link></Nav.Item>
        <Nav.Item><Nav.Link eventKey="send" disabled={!canEdit}>📤 ส่ง</Nav.Link></Nav.Item>
      </Nav>

      <Offcanvas.Body className="px-4 pt-3">
        {(() => {
          switch (activeTab) {
            case 'qt-create':
              return <QuotationForm onSubmit={handleCreate} onClose={onHide} />;

            case 'qt-edit':
              return <QuotationForm defaultData={quotationData} onSubmit={handleUpdate} onClose={onHide} />;

            case 'qt-send':
              return (
                <>
                  <div className="d-flex justify-content-end mb-2">
                    {quotationData?.id && (
                      <Link to={`/quotation/${quotationData.id}/print`} target="_blank">
                        <Button>Print</Button>
                      </Link>
                    )}
                  </div>
                  <QuotationPaper
                    quotation={quotationData || {}}
                    items={quotationData?.items || []}
                    company={company || {}}   // << ส่ง {} เสมอถ้าไม่มี
                    mode="sidebar"
                  />
                </>
              );

            case 'iv-create':
              return <InvoiceFormCreate quotation={quotationData} onClose={onHide} companyId={companyId} teamId={teamId} />;

            case 'iv-edit':
              return (
                <InvoiceFormCreate
                  quotation={quotationData}
                  onClose={onHide}
                  companyId={companyId}
                  teamId={teamId}
                // created_by_username={quotationData.created_by_username || 'ไม่ทราบ'}
                />
              );
            case 'iv-send':
              return (
                <>
                  <div className="d-flex justify-content-end mb-2">
                    {quotationData?.id && (
                      <Link to={`/invoice/${quotationData.id}/print`} target="_blank">
                        <Button>Print</Button>
                      </Link>
                    )}
                  </div>
                  <InvoicePaper
                    quotation={quotationData || {}}
                    items={quotationData?.items || []}
                    company={company || {}}   // << ส่ง {} เสมอถ้าไม่มี
                    mode="sidebar"
                  />
                </>
              );
            case 're-create':
            case 're-edit':
              return <ReceiptForm invoiceId={quotationData.id} companyId={companyId} teamId={teamId} onSuccess={(data) => console.log('🎉 Receipt saved:', data)} onClose={onHide} />;

            case 're-send':
              return <div className="text-muted">📥 แสดงใบเสร็จ (ยังไม่รองรับ)</div>; // เพิ่มภายหลัง

            default:
              return <div className="text-muted">กรุณาเลือกเมนูที่ต้องการ</div>;
          }
        })()}
      </Offcanvas.Body>
    </Offcanvas>
  );
}

export default QuotationSidebar;
