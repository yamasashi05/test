import React, { useState, useEffect } from 'react';
import { Offcanvas, Nav, Button, Spinner } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';

import QuotationForm from './QuotationForm';
import InvoiceFormCreate from './InvoiceFormCreate';
import QuotationPaper from './QuotationPaper';
import InvoicePaper from './InvoicePaper';
import ReceiptForm from './ReceiptForm';
import ReceiptPaper from './ReceiptPaper';
import { Link } from 'react-router-dom';
import CreditNoteForm from './CreditNoteForm';
import CreditNoteFormEdit from './CreditNoteFormEdit'; // เพิ่มบรรทัดนี้
import CreditNotePaper from './CreditNotePaper';

function QuotationSidebar({
  show,
  onHide,
  mode = 'qt-create',
  quotationData = null,
  companyId,
  teamId,
  company,
  initialReceiptRef = null,
}) {
  const [activeTab, setActiveTab] = useState(mode);
  const token = localStorage.getItem('token');
  const [activeReceiptIndex, setActiveReceiptIndex] = useState(0);
  const [receipts, setReceipts] = useState([]);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [creditNoteIdToEdit, setCreditNoteIdToEdit] = useState(null);
  const [creditNoteLoading, setCreditNoteLoading] = useState(false);
  const [creditNoteSend, setCreditNoteSend] = useState(null);
  const [creditNoteSendLoading, setCreditNoteSendLoading] = useState(false);
  const [creditNoteSendError, setCreditNoteSendError] = useState('');
  function handleInvoiceCreated(invoice) {
    // รีเฟรชข้อมูล, ปิด sidebar/modal
    onHide();
    // หรืออื่นๆ เช่น reload, toast
  }

  function handleInvoiceEdited(invoice) {
    onHide();
  }

  useEffect(() => {
    if (activeTab === 'cn-edit' && quotationData?.id) {
      setCreditNoteLoading(true);
      // 1. ถ้า Quotation มี credit_note_id เลย
      // setCreditNoteIdToEdit(quotationData.credit_note_id);

      // 2. หรือค้นจาก backend ด้วย quotation_id
      axios.get(`${process.env.REACT_APP_API_URL}/api/credit-notes`, {
        params: { quotation_id: quotationData.id },
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => {
          if (Array.isArray(res.data) && res.data.length > 0) {
            setCreditNoteIdToEdit(res.data[0].id); // ใช้ใบลดหนี้ล่าสุด (หรือเลือกจาก list)
          } else {
            setCreditNoteIdToEdit(null);
          }
        })
        .catch(() => setCreditNoteIdToEdit(null))
        .finally(() => setCreditNoteLoading(false));
    } else {
      setCreditNoteIdToEdit(null);
      setCreditNoteLoading(false);
    }
  }, [activeTab, quotationData, token]);

  // Keep tab when show/mode change
  useEffect(() => {
    if (show) setActiveTab(mode);
  }, [show, mode]);

  // โหลดใบเสร็จเมื่อ re-send
  useEffect(() => {
    if (activeTab === 're-send' && quotationData?.id) {
      setReceiptLoading(true);
      axios
        .get(`${process.env.REACT_APP_API_URL}/api/receipts/invoice/${quotationData.id}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
        .then(res => {
          setReceipts(res.data || []);
          setActiveReceiptIndex(0);
          console.log('🧾 Loaded receipts:', res.data);
        })
        .catch(err => {
          setReceipts([]);
          console.error('❌ Error fetching receipts:', err);
        })
        .finally(() => setReceiptLoading(false));
    }

  }, [activeTab, quotationData, token]);

  useEffect(() => {
    if (activeTab === 'cn-send' && quotationData?.id) {
      setCreditNoteSendLoading(true);
      setCreditNoteSendError('');
      axios.get(`${process.env.REACT_APP_API_URL}/api/credit-notes`, {
        params: { quotation_id: quotationData.id },
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => {
          if (Array.isArray(res.data) && res.data.length > 0) {
            // กรณีมีใบลดหนี้ (เอาใบแรก หรือเลือกตามต้องการ)
            return axios.get(`${process.env.REACT_APP_API_URL}/api/credit-notes/${res.data[0].id}`, {
              headers: { Authorization: `Bearer ${token}` }
            });
          } else {
            throw new Error('ไม่พบใบลดหนี้สำหรับใบแจ้งหนี้นี้');
          }
        })
        .then(res2 => {
          setCreditNoteSend(res2.data);
        })
        .catch(err => {
          setCreditNoteSend(null);
          setCreditNoteSendError(err?.response?.data?.error || err.message || 'เกิดข้อผิดพลาด');
        })
        .finally(() => setCreditNoteSendLoading(false));
    } else {
      setCreditNoteSend(null);
      setCreditNoteSendError('');
      setCreditNoteSendLoading(false);
    }
  }, [activeTab, quotationData, token]);


  // reset index ถ้าเกิน (กรณีลบใบเสร็จ)
  useEffect(() => {
    if (activeReceiptIndex >= receipts.length) setActiveReceiptIndex(0);
  }, [receipts, activeReceiptIndex]);

  // clear receipts เมื่อเปลี่ยนไป tab อื่น
  useEffect(() => {
    if (activeTab !== 're-send') {
      setReceipts([]);
      setActiveReceiptIndex(0);
    }
  }, [activeTab]);

  const activeReceipt =
    receipts && receipts.length > 0 && activeReceiptIndex < receipts.length
      ? receipts[activeReceiptIndex]
      : null;

  // Debug log สำคัญ!
  useEffect(() => {
    // console.log('[DEBUG] activeTab:', activeTab);
    // console.log('[DEBUG] receipts:', receipts);
    // console.log('[DEBUG] activeReceiptIndex:', activeReceiptIndex);
    // console.log('[DEBUG] activeReceipt:', activeReceipt);
  }, [activeTab, receipts, activeReceiptIndex, activeReceipt]);

  const canEdit = Boolean(quotationData);
  const canViewInvoice = Boolean(quotationData);
  const canViewReceipt = Boolean(quotationData?.invoice_ref);

  // handle create/edit QT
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
        headers: { Authorization: `Bearer ${token}` }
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
        headers: { Authorization: `Bearer ${token}` }
      });
      Swal.fire('✅ แก้ไขสำเร็จ', `แก้ไขใบเสนอราคาเรียบร้อย`, 'success');
      onHide();
    } catch (err) {
      console.error('❌ PUT error', err);
      Swal.fire('❌ เกิดข้อผิดพลาด', 'ไม่สามารถแก้ไขใบเสนอราคาได้', 'error');
    }
  };

  // tab ชื่อ / mode
  const [docType, modeType] = activeTab.split('-');
  const tabLabels = {
    qt: '📝 ใบเสนอราคา',
    iv: '📄 ใบแจ้งหนี้',
    re: '📥 ใบเสร็จรับเงิน',
    cn: '💳 ใบลดหนี้'        // << เพิ่มบรรทัดนี้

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
      style={{
        width: 'min(100%, 850px)',
        borderTopLeftRadius: '1rem',
        borderBottomLeftRadius: '1rem',
        boxShadow: '0 0 24px rgba(0,0,0,0.12)'
      }}
      className="bg-light"
    >
      <Offcanvas.Header closeButton className="border-bottom shadow-sm">
        <Offcanvas.Title>
          <span className="fw-bold">{tabLabels[docType] || ''}</span>
          <span className="ms-2 text-secondary">{modeLabels[modeType] || ''}</span>
        </Offcanvas.Title>
      </Offcanvas.Header>

      <div className="px-4 pt-3">
        {/* Tabs เอกสารหลัก */}
        <Nav variant="tabs" activeKey={docType} onSelect={(key) => setActiveTab(`${key}-${modeType}`)} className="mb-2">
          <Nav.Item>
            <Nav.Link eventKey="qt" className="d-flex align-items-center gap-2">
              <i className="bi bi-file-earmark-text"></i> QT
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="iv"  className="d-flex align-items-center gap-2">
              <i className="bi bi-file-earmark"></i> IV
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="re" disabled={!canViewReceipt} className="d-flex align-items-center gap-2">
              <i className="bi bi-receipt"></i> RE
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="cn" className="d-flex align-items-center gap-2">
              <i className="bi bi-journal-x"></i> CN
            </Nav.Link>
          </Nav.Item>

        </Nav>

        {/* Sub-tabs สำหรับโหมด */}
        <Nav variant="pills" className="mb-3 gap-2" activeKey={modeType} onSelect={(key) => setActiveTab(`${docType}-${key}`)}>
          <Nav.Item>
            <Nav.Link eventKey="create" className="px-3 py-2">
              <i className="bi bi-plus-circle"></i> สร้าง
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="edit" disabled={!canEdit} className="px-3 py-2">
              <i className="bi bi-pencil-square"></i> แก้ไข
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link eventKey="send" disabled={!canEdit} className="px-3 py-2">
              <i className="bi bi-send"></i> ส่ง
            </Nav.Link>
          </Nav.Item>
        </Nav>
      </div>

      <hr className="mx-4" />

      <Offcanvas.Body className="px-4 pt-3">
        {(() => {
          switch (activeTab) {
            // --- QT TAB ---
            case 'qt-create':
              return <QuotationForm
                onClose={onHide} // หรือฟังก์ชันปิด sidebar/offcanvas
                onSubmit={handleInvoiceCreated} // callback หลัง submit (เช่น refresh หรือปิด modal)
                companyId={companyId}
                teamId={teamId}
              // created_by_username={user?.username}
              />

            case 'qt-edit':
              return <QuotationForm
                mode="edit"
                quotation={quotationData} // ข้อมูลที่จะแก้ไข (object) ถ้าแก้ไข
                onClose={onHide}
                onSubmit={handleInvoiceEdited} // callback หลัง submit
                companyId={companyId}
                teamId={teamId}
              // created_by_username={user?.username}
              />

            case 'qt-send':
              return (
                <>
                  <div className="d-flex justify-content-end mb-3">
                    {quotationData?.id && (
                      <Link to={`/quotation/${quotationData.id}/print`} target="_blank">
                        <Button variant="outline-primary" size="sm">
                          <i className="bi bi-printer me-1"></i> Print
                        </Button>
                      </Link>
                    )}
                  </div>
                  <div className="shadow-sm rounded p-3 bg-white">
                    <QuotationPaper
                      quotation={quotationData || {}}
                      items={quotationData?.items || []}
                      company={company || {}}
                      mode="sidebar"
                    />
                  </div>
                </>
              );

            // --- IV TAB ---
            case 'iv-create':
              return (
                <InvoiceFormCreate
                  onClose={onHide} // หรือฟังก์ชันปิด sidebar/offcanvas
                  onSubmit={handleInvoiceCreated} // callback หลัง submit (เช่น refresh หรือปิด modal)
                  companyId={companyId}
                  teamId={teamId}
                // created_by_username={user?.username}
                />
              );
            case 'iv-edit':
              return (
                <InvoiceFormCreate
                  quotation={quotationData} // ข้อมูลที่จะแก้ไข (object) ถ้าแก้ไข
                  onClose={onHide}
                  onSubmit={handleInvoiceEdited} // callback หลัง submit
                  companyId={companyId}
                  teamId={teamId}
                // created_by_username={user?.username}
                />
              );
            case 'iv-send':
              return (
                <>
                  <div className="d-flex justify-content-end mb-3">
                    {quotationData?.id && (
                      <Link to={`/invoice/${quotationData.id}/print`} target="_blank">
                        <Button variant="outline-primary" size="sm">
                          <i className="bi bi-printer me-1"></i> Print
                        </Button>
                      </Link>
                    )}
                  </div>
                  <div className="shadow-sm rounded p-3 bg-white">
                    <InvoicePaper
                      quotation={quotationData || {}}
                      items={quotationData?.items || []}
                      company={company || {}}
                      mode="sidebar"
                    />
                  </div>
                </>
              );

            // --- RE TAB ---
            case 're-create':
            case 're-edit':
              return (
                <ReceiptForm
                  invoiceId={quotationData?.id}
                  companyId={companyId}
                  teamId={teamId}
                  initialReceiptRef={initialReceiptRef}
                  onSuccess={data => {
                    console.log('🎉 Receipt saved:', data);
                  }}
                  onClose={onHide}
                />
              );

            case 're-send':
              // Show loader ขณะโหลดข้อมูลใบเสร็จ
              if (receiptLoading) {
                return (
                  <div className="d-flex align-items-center gap-2 text-primary mb-3">
                    <Spinner animation="border" size="sm" />
                    <span>กำลังโหลดข้อมูลใบเสร็จ...</span>
                  </div>
                );
              }
              // ถ้าไม่มีใบเสร็จเลย ให้ขึ้นข้อความ
              if (!activeReceipt || !activeReceipt.id) {
                return (
                  <div className="text-muted">
                    ไม่พบใบเสร็จรับเงินสำหรับเอกสารนี้
                  </div>
                );
              }
              // แสดงใบเสร็จเมื่อข้อมูลมาครบ
              return (
                <>
                  <div className="d-flex justify-content-end mb-3">
                    <Link to={`/receipt/${activeReceipt.id}/print`} target="_blank">
                      <Button variant="outline-primary" size="sm">
                        <i className="bi bi-printer me-1"></i> Print
                      </Button>
                    </Link>
                  </div>
                  {receipts.length > 1 && (
                    <div className="mb-3">
                      <select
                        className="form-select form-select-lg"
                        value={activeReceiptIndex}
                        onChange={e => setActiveReceiptIndex(Number(e.target.value))}
                      >
                        {receipts.map((r, idx) => (
                          <option key={r?.id || idx} value={idx}>
                            {r?.receipt_ref || `ใบเสร็จ #${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="shadow-sm rounded p-3 bg-white">
                    <ReceiptPaper
                      receipt={activeReceipt}
                      quotation={quotationData || {}}
                      items={quotationData?.items || []}
                      company={company || {}}
                      mode="sidebar"
                    />
                  </div>
                </>
              );
            // --- CN TAB ---
            case 'cn-create':
              return <CreditNoteForm quotation={quotationData} company={company} onClose={onHide} teamId={teamId} />;
            case 'cn-edit':
              if (creditNoteLoading) {
                return (
                  <div className="d-flex align-items-center gap-2 text-primary mb-3">
                    <Spinner animation="border" size="sm" />
                    <span>กำลังโหลดข้อมูลใบลดหนี้...</span>
                  </div>
                );
              }
              if (!creditNoteIdToEdit) {
                return (
                  <div className="text-muted">
                    ไม่พบใบลดหนี้ที่เกี่ยวข้องกับใบแจ้งหนี้นี้
                  </div>
                );
              }
              return (
                <CreditNoteFormEdit
                  creditNoteId={creditNoteIdToEdit}
                  quotation={quotationData}
                  company={company}
                  onClose={onHide}
                />
              );






            case 'cn-send':
              if (creditNoteSendLoading) {
                return (
                  <div className="d-flex align-items-center gap-2 text-primary mb-3">
                    <Spinner animation="border" size="sm" />
                    <span>กำลังโหลดข้อมูลใบลดหนี้...</span>
                  </div>
                );
              }
              if (creditNoteSendError) {
                return <div className="text-danger">{creditNoteSendError}</div>;
              }
              if (!creditNoteSend) {
                return <div className="text-muted">ไม่พบใบลดหนี้ที่เกี่ยวข้องกับใบแจ้งหนี้นี้</div>;
              }
              return (
                <div className="p-3 bg-white rounded shadow-sm">
                  <div className="mb-3 fw-bold">แสดง/พิมพ์ใบลดหนี้</div>
                  <div className="mb-3 text-end">
                    <Link to={`/credit-note/${creditNoteSend.id}/print`} target="_blank">
                      <Button variant="outline-primary" size="sm">
                        <i className="bi bi-printer me-1"></i> Print
                      </Button>
                    </Link>
                  </div>
                  {/* CreditNotePaper หรือสรุป */}
                  <div className="shadow-sm rounded p-3 bg-white">
                    <CreditNotePaper
                      creditNote={creditNoteSend}
                      quotation={quotationData || {}} // หรือดึง quotation ใหม่ก็ได้
                      items={creditNoteSend?.items || []}
                      company={company || {}}
                      mode="sidebar"
                    />
                  </div>
                </div>
              );

            // ---- DEFAULT ----
            default:
              return <div className="text-muted">กรุณาเลือกเมนูที่ต้องการ</div>;
          }
        })()}
      </Offcanvas.Body>
    </Offcanvas>
  );
}

export default QuotationSidebar;