// src/pages/sales/QuotationSidebar.js

import React, { useState, useEffect } from "react";
import { Offcanvas, Nav, Button, Spinner } from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";

import QuotationForm from "./QuotationForm";
import InvoiceFormCreate from "./InvoiceFormCreate";
import QuotationPaper from "./QuotationPaper";
import InvoicePaper from "./InvoicePaper";
import ReceiptForm from "./ReceiptForm";
import ReceiptPaper from "./ReceiptPaper";
import { Link } from "react-router-dom";
import CreditNoteForm from "./CreditNoteForm";
import CreditNoteFormEdit from "./CreditNoteFormEdit"; // เพิ่มบรรทัดนี้
import CreditNotePaper from "./CreditNotePaper";
import useSignatureImage from "./useSignatureImage";

const MIN_SIDEBAR_WIDTH = 480;
// Match the Sales Dashboard container cap so the panel can stretch to a similar width
const MAX_SIDEBAR_WIDTH = 1380;

function QuotationSidebar({
  show,
  onHide,
  mode = "qt-create",
  quotationData = null,
  companyId,
  teamId,
  company,
  creditNoteIdToEdit, // Prop for editing credit notes
}) {
  const [activeTab, setActiveTab] = useState(mode);
  const token = localStorage.getItem("token");
  const [activeReceiptIndex, setActiveReceiptIndex] = useState(0);
  const [receipts, setReceipts] = useState([]);
  const [receiptLoading, setReceiptLoading] = useState(false);
  // const [creditNoteIdToEdit, setCreditNoteIdToEdit] = useState(null); // This state should be managed by parent
  const [creditNoteLoading, setCreditNoteLoading] = useState(false);
  const [creditNoteSend, setCreditNoteSend] = useState(null);
  const [creditNoteSendLoading, setCreditNoteSendLoading] = useState(false);
  const [creditNoteSendError, setCreditNoteSendError] = useState("");
  const signatureImage = useSignatureImage();

  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : MAX_SIDEBAR_WIDTH
  );
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    if (typeof window === "undefined") return 850;
    const initial = Math.min(window.innerWidth * 0.9, MAX_SIDEBAR_WIDTH);
    const maxAllowed = Math.min(MAX_SIDEBAR_WIDTH, window.innerWidth - 24);
    return Math.max(MIN_SIDEBAR_WIDTH, Math.min(initial, maxAllowed));
  });
  const [isResizing, setIsResizing] = useState(false);

  function handleInvoiceCreated(invoice) {
    onHide();
  }

  function handleInvoiceEdited(invoice) {
    // onHide();
  }

  // Keep tab in sync with the mode prop from the parent page
  useEffect(() => {
    if (show) {
      setActiveTab(mode);
    }
  }, [show, mode]);

  // Load receipts when viewing the receipt tab for an existing document
  useEffect(() => {
    if (activeTab === "re-send" && quotationData?.id) {
      setReceiptLoading(true);
      axios
        .get(
          `${process.env.REACT_APP_API_URL}/api/receipts/invoice/${quotationData.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        )
        .then((res) => {
          setReceipts(res.data || []);
          setActiveReceiptIndex(0);
        })
        .catch((err) => {
          setReceipts([]);
          console.error("❌ Error fetching receipts:", err);
        })
        .finally(() => setReceiptLoading(false));
    }
  }, [activeTab, quotationData, token]);

  // Load credit note for viewing
  useEffect(() => {
    if (activeTab === "cn-send" && quotationData?.id) {
      setCreditNoteSendLoading(true);
      setCreditNoteSendError("");
      axios
        .get(`${process.env.REACT_APP_API_URL}/api/credit-notes`, {
          params: { quotation_id: quotationData.id },
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => {
          if (Array.isArray(res.data) && res.data.length > 0) {
            return axios.get(
              `${process.env.REACT_APP_API_URL}/api/credit-notes/${res.data[0].id}`,
              {
                headers: { Authorization: `Bearer ${token}` },
              }
            );
          } else {
            throw new Error("ไม่พบใบลดหนี้สำหรับใบแจ้งหนี้นี้");
          }
        })
        .then((res2) => {
          setCreditNoteSend(res2.data);
        })
        .catch((err) => {
          setCreditNoteSend(null);
          setCreditNoteSendError(
            err?.response?.data?.error || err.message || "เกิดข้อผิดพลาด"
          );
        })
        .finally(() => setCreditNoteSendLoading(false));
    } else {
      setCreditNoteSend(null);
      setCreditNoteSendError("");
      setCreditNoteSendLoading(false);
    }
  }, [activeTab, quotationData, token]);
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleResize = () => {
      const vw = window.innerWidth;
      setViewportWidth(vw);
      setSidebarWidth((prev) => {
        const maxAllowed = Math.min(MAX_SIDEBAR_WIDTH, vw - 24);
        return Math.min(Math.max(MIN_SIDEBAR_WIDTH, prev), maxAllowed);
      });
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!isResizing || typeof window === "undefined") return undefined;
    const handleMouseMove = (e) => {
      const vw = window.innerWidth;
      const maxAllowed = Math.min(MAX_SIDEBAR_WIDTH, vw - 24);
      const newWidth = Math.min(
        Math.max(MIN_SIDEBAR_WIDTH, vw - e.clientX),
        maxAllowed
      );
      setSidebarWidth(newWidth);
    };
    const handleMouseUp = () => setIsResizing(false);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

  // Reset receipt index if it goes out of bounds
  useEffect(() => {
    if (activeReceiptIndex >= receipts.length) setActiveReceiptIndex(0);
  }, [receipts, activeReceiptIndex]);

  // Clear receipts when switching to another tab
  useEffect(() => {
    if (activeTab !== "re-send") {
      setReceipts([]);
      setActiveReceiptIndex(0);
    }
  }, [activeTab]);

  const activeReceipt =
    receipts && receipts.length > 0 && activeReceiptIndex < receipts.length
      ? receipts[activeReceiptIndex]
      : null;

  const [docType, modeType] = activeTab.split("-");
  const canCreate = modeType === "create";

  const canEdit = Boolean(quotationData);
  const canViewInvoice = Boolean(quotationData);
  const canViewReceipt = Boolean(
    quotationData?.invoice_ref ||
      (quotationData?.status === "approved" && quotationData?.id)
  );
  const canViewCreditNote = Boolean(
    quotationData?.invoice_ref ||
      (quotationData?.status === "approved" && quotationData?.id)
  );

  const tabLabels = {
    qt: "📝 ใบเสนอราคา",
    iv: "📄 ใบแจ้งหนี้",
    re: "📥 ใบเสร็จรับเงิน",
    cn: "💳 ใบลดหนี้",
  };
  const modeLabels = {
    create: "➕ สร้าง",
    edit: "📝 แก้ไข",
    send: "📤 ส่ง",
  };
  const maxAllowedWidth = Math.min(MAX_SIDEBAR_WIDTH, viewportWidth - 24);
  const computedSidebarWidth = Math.min(
    Math.max(MIN_SIDEBAR_WIDTH, sidebarWidth),
    maxAllowedWidth
  );

  return (
    <Offcanvas
      show={show}
      onHide={onHide}
      placement="end"
      scroll
      backdrop={false}
      style={{
        width: computedSidebarWidth,
        borderTopLeftRadius: "1rem",
        borderBottomLeftRadius: "1rem",
        boxShadow: "0 0 24px rgba(0,0,0,0.12)",
      }}
      className="bg-light"
    >
      <div
        className="position-absolute top-0 start-0 h-100"
        style={{
          width: 10,
          cursor: "ew-resize",
          transform: "translateX(-4px)",
          zIndex: 1060,
        }}
        onMouseDown={(e) => {
          e.preventDefault();
          setIsResizing(true);
        }}
      >
        <div
          className="h-100 mx-auto"
          style={{
            width: 2,
            backgroundColor: "rgba(0,0,0,0.1)",
          }}
        />
      </div>
      <Offcanvas.Header closeButton className="border-bottom shadow-sm">
        <Offcanvas.Title>
          <span className="fw-bold">{tabLabels[docType] || ""}</span>
          <span className="ms-2 text-secondary">
            {modeLabels[modeType] || ""}
          </span>
        </Offcanvas.Title>
      </Offcanvas.Header>

      <div className="px-4 pt-3">
        {/* Main Document Tabs */}
        <Nav
          variant="tabs"
          activeKey={docType}
          onSelect={(key) => setActiveTab(`${key}-${modeType}`)}
          className="mb-2"
        >
          <Nav.Item>
            <Nav.Link eventKey="qt" className="d-flex align-items-center gap-2">
              <i className="bi bi-file-earmark-text"></i> QT
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link
              eventKey="iv"
              disabled={!canViewInvoice && !canCreate}
              className="d-flex align-items-center gap-2"
            >
              <i className="bi bi-file-earmark"></i> IV
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link
              eventKey="re"
              disabled={!canViewReceipt && !canCreate}
              className="d-flex align-items-center gap-2"
            >
              <i className="bi bi-receipt"></i> RE
            </Nav.Link>
          </Nav.Item>
          <Nav.Item>
            <Nav.Link
              eventKey="cn"
              disabled={!canViewCreditNote && !canCreate}
              className="d-flex align-items-center gap-2"
            >
              <i className="bi bi-journal-x"></i> CN
            </Nav.Link>
          </Nav.Item>
        </Nav>

        {/* Sub-tabs for mode */}
        <Nav
          variant="pills"
          className="mb-3 gap-2"
          activeKey={modeType}
          onSelect={(key) => setActiveTab(`${docType}-${key}`)}
        >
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
            case "qt-create":
              return (
                <QuotationForm
                  onClose={onHide}
                  onSubmit={(data) => {}}
                  companyId={companyId}
                  teamId={teamId}
                />
              );
            case "qt-edit":
              return (
                <QuotationForm
                  mode="edit"
                  quotation={quotationData}
                  onClose={onHide}
                  onSubmit={(data) => {}}
                  companyId={companyId}
                  teamId={teamId}
                />
              );
            case "qt-send":
              return (
                <>
                  <div className="d-flex justify-content-end mb-3">
                    {quotationData?.id && (
                      <Link
                        to={`/quotation/${quotationData.id}/print`}
                        target="_blank"
                      >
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
            case "iv-create":
              return (
                <InvoiceFormCreate
                  onClose={onHide}
                  onSubmit={(data) => {}}
                  companyId={companyId}
                  teamId={teamId}
                />
              );
            case "iv-edit":
              return (
                <InvoiceFormCreate
                  quotation={quotationData}
                  onClose={onHide}
                  onSubmit={(data) => {}}
                  companyId={companyId}
                  teamId={teamId}
                />
              );
            case "iv-send":
              return (
                <>
                  <div className="d-flex justify-content-end mb-3">
                    {quotationData?.id && (
                      <Link
                        to={`/invoice/${quotationData.id}/print`}
                        target="_blank"
                      >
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
            case "re-create":
            case "re-edit":
              return (
                <ReceiptForm
                  invoiceId={quotationData?.id}
                  companyId={companyId}
                  teamId={teamId}
                  onSuccess={(data) => console.log("🎉 Receipt saved:", data)}
                  onClose={onHide}
                />
              );
            case "re-send":
              if (receiptLoading)
                return (
                  <div className="text-center">
                    <Spinner animation="border" />
                  </div>
                );
              if (!activeReceipt || !activeReceipt.id)
                return (
                  <div className="text-muted">
                    ไม่พบใบเสร็จรับเงินสำหรับเอกสารนี้
                  </div>
                );
              return (
                <>
                  <div className="d-flex justify-content-end mb-3">
                    <Link
                      to={`/receipt/${activeReceipt.id}/print`}
                      target="_blank"
                    >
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
                        onChange={(e) =>
                          setActiveReceiptIndex(Number(e.target.value))
                        }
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
            case "cn-create":
              return (
                <CreditNoteForm
                  quotation={quotationData}
                  company={company}
                  onClose={onHide}
                  teamId={teamId}
                />
              );
            case "cn-edit":
              if (!creditNoteIdToEdit)
                return (
                  <div className="text-muted">ไม่พบใบลดหนี้ที่เกี่ยวข้อง</div>
                );
              return (
                <CreditNoteFormEdit
                  creditNoteId={creditNoteIdToEdit}
                  quotation={quotationData}
                  company={company}
                  onClose={onHide}
                />
              );
            case "cn-send":
              if (creditNoteSendLoading)
                return (
                  <div className="text-center">
                    <Spinner animation="border" />
                  </div>
                );
              if (creditNoteSendError)
                return <div className="text-danger">{creditNoteSendError}</div>;
              if (!creditNoteSend)
                return <div className="text-muted">ไม่พบใบลดหนี้</div>;
              return (
                <div className="p-3 bg-white rounded shadow-sm">
                  <div className="mb-3 text-end">
                    <Link
                      to={`/credit-note/${creditNoteSend.id}/print`}
                      target="_blank"
                    >
                      <Button variant="outline-primary" size="sm">
                        <i className="bi bi-printer me-1"></i> Print
                      </Button>
                    </Link>
                  </div>
                  <div className="shadow-sm rounded p-3 bg-white">
                    <CreditNotePaper
                      creditNote={creditNoteSend}
                      quotation={quotationData || {}}
                      items={creditNoteSend?.items || []}
                      company={company || {}}
                      mode="sidebar"
                    />
                  </div>
                </div>
              );

            default:
              return <div className="text-muted">กรุณาเลือกเมนูที่ต้องการ</div>;
          }
        })()}
      </Offcanvas.Body>
    </Offcanvas>
  );
}

export default QuotationSidebar;
