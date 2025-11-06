import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import {
  Table,
  Button,
  Form,
  Modal,
  Spinner,
  Row,
  Col,
  Offcanvas,
  Badge,
  OverlayTrigger,
  Tooltip,
  Tabs,
  Tab,
  ButtonGroup,
} from "react-bootstrap";
import ItemModal from "../Components/ItemModal";
import MappingModal from "../Components/MappingModal";
import ExportCustomRentButton from "../Components/ExportCustomRentButton";
import ExportNewInvoiceButton from "../Components/ExportNewInvoiceButton";
import ExportReceiveInventoryButton from "../Components/ExportReceiveInventoryButton";
import ExportExpensesButton from "../Components/ExportExpensesButton";
import ExportCustomerButton from "../Components/ExportCustomerButton";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import useLanguage from "../Components/useLanguage";

export default function OcrResultPage() {
  const [invoices, setInvoices] = useState([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(null);
  const [items, setItems] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showMappingModal, setShowMappingModal] = useState(false);
  const [sortAsc, setSortAsc] = useState(true);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [invoiceForm, setInvoiceForm] = useState({});
  const [lastSelectedIndex, setLastSelectedIndex] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [itemsByInvoice, setItemsByInvoice] = useState({});
  const [showExportPanel, setShowExportPanel] = useState(false);

  // New: UX state for Export Center
  const [exportScope, setExportScope] = useState(
    localStorage.getItem("export_scope") || "selected"
  ); // "selected" | "filtered" | "all"
  const [rememberMapping, setRememberMapping] = useState(
    localStorage.getItem("remember_mapping") === "true"
  );
  const [busy, setBusy] = useState({ tax: false, invOnly: false });
  const [recentAction, setRecentAction] = useState(
    localStorage.getItem("recent_export_action") || "tax"
  );

  const MySwal = withReactContent(Swal);
  const token = localStorage.getItem("token");
  const apiUrl = process.env.REACT_APP_API_URL;
  const { language } = useLanguage();

  const lang = {
    th: {
      deleteAskTitle: "คุณแน่ใจหรือไม่?",
      deleteAskTextItem: (name) => `ลบรายการ "${name}" ใช่หรือไม่?`,
      confirmDeleteNow: "ใช่, ลบทันที",
      cancel: "ยกเลิก",
      deleteSuccessTitle: "สำเร็จ!",
      deleteSuccessText: "ลบรายการแล้ว",
      deleteFailedTitle: "ล้มเหลว",
      deleteFailedText: "ไม่สามารถลบรายการได้",
      exportFailedTitle: "ล้มเหลว",
      exportFailedText: "Export ไม่สำเร็จ",
      mustSelectInvoiceItem: "กรุณาเลือกรายการบิล",
      saveSuccessTitle: "สำเร็จ",
      saveSuccessText: "บันทึกรายการสำเร็จแล้ว",
      saveFailedTitle: "ล้มเหลว",
      saveFailedText: "อัปเดตไม่สำเร็จ",
    },
    en: {
      deleteAskTitle: "Are you sure?",
      deleteAskTextItem: (name) => `Delete item "${name}"?`,
      confirmDeleteNow: "Yes, delete now.",
      cancel: "Cancel",
      deleteSuccessTitle: "Success!",
      deleteSuccessText: "Item deleted",
      deleteFailedTitle: "Failed",
      deleteFailedText: "Unable to delete item",
      exportFailedTitle: "Failed",
      exportFailedText: "Export failed",
      mustSelectInvoiceItem: "Please select the invoice item",
      saveSuccessTitle: "Success",
      saveSuccessText: "Item saved",
      saveFailedTitle: "Failed",
      saveFailedText: "Update failed",
    },
  };
  const t = lang[language] || lang.th;

  // Derived: effective target IDs based on scope
  const filteredInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) =>
          inv.invoice_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          inv.issuer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          inv.invoice_date?.toLowerCase().includes(searchTerm.toLowerCase())
      ),
    [invoices, searchTerm]
  );

  const targetIds = useMemo(() => {
    if (exportScope === "all") return invoices.map((i) => i.id);
    if (exportScope === "filtered") return filteredInvoices.map((i) => i.id);
    return selectedIds; // selected
  }, [exportScope, invoices, filteredInvoices, selectedIds]);

  const targetCount = targetIds.length;
  const hasTarget = targetCount > 0;

  const handleRowClick = (e, index, id) => {
    if (e.shiftKey && lastSelectedIndex !== null) {
      const start = Math.min(lastSelectedIndex, index);
      const end = Math.max(lastSelectedIndex, index);
      const newSelected = invoices.slice(start, end + 1).map((inv) => inv.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...newSelected])));
    } else {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
      );
      setLastSelectedIndex(index);
    }
  };

  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/ocr-results`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setInvoices(res.data);
    } catch (err) {
      console.error("Failed to fetch invoices:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditInvoice = (inv) => {
    setEditingInvoice(inv);
    setInvoiceForm(inv);
  };

  const fetchItems = async (invoiceId) => {
    try {
      const res = await axios.get(`${apiUrl}/api/ocr-results/${invoiceId}/items`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(res.data);
      setItemsByInvoice((prev) => ({ ...prev, [invoiceId]: res.data }));
      setSelectedInvoiceId(invoiceId);
      setShowModal(true);
    } catch (err) {
      console.error("Failed to fetch items:", err);
    }
  };

  const handleEditItem = (item) => setEditItem(item);

  const handleSortById = () => {
    const sorted = [...invoices].sort((a, b) => (sortAsc ? a.id - b.id : b.id - a.id));
    setInvoices(sorted);
    setSortAsc(!sortAsc);
  };

  const handleDeleteItem = async (item) => {
    const result = await MySwal.fire({
      title: t.deleteAskTitle,
      text: t.deleteAskTextItem(item.item_name || ""),
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: t.confirmDeleteNow,
      cancelButtonText: t.cancel,
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/ocr-items/${item.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        MySwal.fire(t.deleteSuccessTitle, t.deleteSuccessText, "success");
      } catch (err) {
        console.error("Failed to delete item:", err);
        MySwal.fire(t.deleteFailedTitle, t.deleteFailedText, "error");
      }
    }
  };

  const handleSaveEdit = async (updatedItem) => {
    try {
      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/ocr-results/items/${updatedItem.id}`,
        updatedItem,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setItems((prev) => prev.map((i) => (i.id === updatedItem.id ? updatedItem : i)));
      setEditItem(null);
    } catch (err) {
      console.error("Failed to update item:", err);
    }
  };

  // ===== Export Actions (with busy state + recent action) =====
  const handleExportInvoiceOnly = async (ids) => {
    setBusy((b) => ({ ...b, invOnly: true }));
    try {
      const formData = new FormData();
      const defaultMapping = {
        A: "invoice_id",
        B: "invoice_date",
        C: "customer_name",
        D: "customer_address",
        E: "customer_tax_id",
        K: "discount",
      };

      formData.append("ids", JSON.stringify(ids));
      formData.append("template", "invoice");
      formData.append("startRow", 7);
      formData.append(
        "mapping",
        JSON.stringify(
          rememberMapping
            ? JSON.parse(localStorage.getItem("invoice_only_mapping") || "null") || defaultMapping
            : defaultMapping
        )
      );

      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/template/export-invoice-only`,
        formData,
        {
          responseType: "blob",
          headers: {
            "Content-Type": "multipart/form-data",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "exported_invoice_only.xlsx");
      document.body.appendChild(link);
      link.click();
      link.remove();
      setRecentAction("invOnly");
      localStorage.setItem("recent_export_action", "invOnly");
    } catch (err) {
      console.error("Failed to export invoice only:", err);
      MySwal.fire(t.exportFailedTitle, t.exportFailedText, "error");
    } finally {
      setBusy((b) => ({ ...b, invOnly: false }));
    }
  };

  const handleExportTaxInvoice = async (ids) => {
    setBusy((b) => ({ ...b, tax: true }));
    try {
      if (ids.length === 0) return alert(t.mustSelectInvoiceItem);

      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/template/export-tax-invoice`,
        { ids },
        {
          responseType: "blob",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        }
      );

      const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "TaxInvoiceExport.xlsx");
      document.body.appendChild(link);
      link.click();
      link.remove();
      setRecentAction("tax");
      localStorage.setItem("recent_export_action", "tax");
    } catch (err) {
      console.error("❌ Failed to export tax invoice:", err);
      alert("เกิดข้อผิดพลาดในการ export ใบกำกับภาษี");
    } finally {
      setBusy((b) => ({ ...b, tax: false }));
    }
  };

  const handleSelectAll = () => {
    if (selectedIds.length === invoices.length) setSelectedIds([]);
    else setSelectedIds(invoices.map((inv) => inv.id));
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  // Persist export options
  useEffect(() => {
    localStorage.setItem("export_scope", exportScope);
  }, [exportScope]);
  useEffect(() => {
    localStorage.setItem("remember_mapping", String(rememberMapping));
  }, [rememberMapping]);

  // Keyboard shortcuts: E to open Export Center, Ctrl/Cmd+A to select all (filtered if scope=filtered)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() === "e" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        setShowExportPanel((s) => !s);
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        if (exportScope === "filtered") setSelectedIds(filteredInvoices.map((i) => i.id));
        else setSelectedIds(invoices.map((i) => i.id));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exportScope, invoices, filteredInvoices]);

  // Update helpers
  const handleUpdateInvoice = async () => {
    try {
      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/ocr-results/${invoiceForm.id}`,
        invoiceForm,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      MySwal.fire("สำเร็จ", "อัปเดตข้อมูลเรียบร้อยแล้ว", "success");
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceForm.id ? { ...inv, ...invoiceForm } : inv))
      );
      setEditingInvoice(null);
    } catch (err) {
      console.error("❌ Failed to update invoice:", err);
      MySwal.fire("ล้มเหลว", "อัปเดตข้อมูลไม่สำเร็จ", "error");
    }
  };

  const handleDeleteInvoice = async (invoice) => {
    const result = await MySwal.fire({
      title: `🗑 ลบใบแจ้งหนี้ ${invoice.invoice_id}?`,
      text: "หากลบแล้วจะไม่สามารถกู้คืนได้",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ใช่, ลบเลย",
      cancelButtonText: "ยกเลิก",
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/ocr-results/${invoice.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setInvoices((prev) => prev.filter((inv) => inv.id !== invoice.id));
        MySwal.fire("Successfully", "Invoice has been deleted", "success");
      } catch (err) {
        console.error("❌ Failed to delete invoice:", err);
        MySwal.fire("เกิดข้อผิดพลาด", "Unable to delete invoice", "error");
      }
    }
  };

  // UI helpers
  const ScopeBadge = () => (
    <Badge bg="light" text="dark" className="ms-2">
      {exportScope === "selected" && `${selectedIds.length} selected`}
      {exportScope === "filtered" && `${filteredInvoices.length} filtered`}
      {exportScope === "all" && `${invoices.length} all`}
    </Badge>
  );

  return (
    <div className="container py-4">
      <h3 className="mb-3">📄 OCR Invoice List</h3>

      {/* Search */}
      <div className="mb-3">
        <Form.Control
          type="text"
          placeholder="🔍 Search by invoice number, issuer, or date..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Sticky Action Bar */}
      <Row className="align-items-center mb-3 g-2">
        <Col xs="auto">
          <OverlayTrigger
            placement="bottom"
            overlay={<Tooltip>กด E เพื่อเปิด/ปิดได้เร็ว ๆ นะคะ</Tooltip>}
          >
            <Button variant="primary" onClick={() => setShowExportPanel(true)}>
              📤 Export Center
              {selectedIds.length > 0 && (
                <Badge bg="light" text="dark" className="ms-2">
                  {selectedIds.length}
                </Badge>
              )}
            </Button>
          </OverlayTrigger>
        </Col>

        <Col xs="auto">
          <ButtonGroup>
            <OverlayTrigger overlay={<Tooltip>เฉพาะรายการที่เลือก</Tooltip>}>
              <Button
                variant={exportScope === "selected" ? "dark" : "outline-dark"}
                onClick={() => setExportScope("selected")}
              >
                Selected
              </Button>
            </OverlayTrigger>
            <OverlayTrigger overlay={<Tooltip>จากผลการค้นหาปัจจุบัน</Tooltip>}>
              <Button
                variant={exportScope === "filtered" ? "dark" : "outline-dark"}
                onClick={() => setExportScope("filtered")}
              >
                Filtered
              </Button>
            </OverlayTrigger>
            <OverlayTrigger overlay={<Tooltip>ทั้งหมดในตาราง</Tooltip>}>
              <Button
                variant={exportScope === "all" ? "dark" : "outline-dark"}
                onClick={() => setExportScope("all")}
              >
                All
              </Button>
            </OverlayTrigger>
          </ButtonGroup>
          <ScopeBadge />
        </Col>

        {/* Count ขวาสุด */}
        <Col className="text-end">
          <span style={{ transform: "translateY(10px)", display: "inline-block" }}>
            พบทั้งหมด {filteredInvoices.length} รายการ
          </span>
        </Col>
      </Row>

      {/* ตาราง */}
      {loading ? (
        <Spinner animation="border" variant="primary" />
      ) : (
        <div className="table-responsive">
          <Table bordered hover>
            <thead>
              <tr>
                <th>
                  <Form.Check
                    type="checkbox"
                    checked={selectedIds.length === invoices.length && invoices.length > 0}
                    onChange={handleSelectAll}
                  />
                </th>
                <th className="text-center" onClick={handleSortById} style={{ cursor: "pointer" }}>
                  ID {sortAsc ? "⬇️" : "⬆️"}
                </th>
                <th>Invoice number</th>
                <th>Date</th>
                <th>Issue name</th>
                <th>View product</th>
                <th className="text-center">Edit</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.map((inv, index) => (
                <tr key={inv.id} onClick={(e) => handleRowClick(e, index, inv.id)}>
                  <td>
                    <Form.Check checked={selectedIds.includes(inv.id)} readOnly />
                  </td>
                  <td style={{ minWidth: "60px" }}>{inv.id}</td>
                  <td>{inv.invoice_id}</td>
                  <td>{inv.invoice_date}</td>
                  <td>{inv.issuer_name}</td>
                  <td>
                    <Button
                      variant="outline-info"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        fetchItems(inv.id);
                      }}
                      style={{ minWidth: "110px" }}
                    >
                      📦 ดูสินค้า
                    </Button>
                  </td>
                  <td className="d-flex gap-1 flex-wrap " style={{ minWidth: "100px" }}>
                    <Button
                      variant="warning"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditInvoice(inv);
                      }}
                    >
                      ✏️
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteInvoice(inv);
                      }}
                    >
                      🗑
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}

      {/* Export Center (Offcanvas) */}
      <Offcanvas
        show={showExportPanel}
        onHide={() => setShowExportPanel(false)}
        placement="end"
        scroll
        backdrop
      >
        <Offcanvas.Header closeButton>
          <Offcanvas.Title>📤 Export Center</Offcanvas.Title>
        </Offcanvas.Header>
        <Offcanvas.Body>
          <p className="text-muted mb-3">
            เลือกช่วงข้อมูลด้านบน (Selected / Filtered / All) ได้เลยค่ะ ตอนนี้เป้าหมายมี <b>{targetCount}</b> รายการ
          </p>

          {/* Quick row */}
          <Row className="mb-3 g-2">
            <Col xs="auto">
              <OverlayTrigger overlay={<Tooltip>ใช้การส่งออกล่าสุดอีกครั้ง</Tooltip>}>
                <span>
                  <Button
                    disabled={!hasTarget}
                    variant="success"
                    onClick={() =>
                      recentAction === "tax"
                        ? handleExportTaxInvoice(targetIds)
                        : handleExportInvoiceOnly(targetIds)
                    }
                  >
                    ⚡ Run Last Export
                  </Button>
                </span>
              </OverlayTrigger>
            </Col>
            
          </Row>

          <Tabs defaultActiveKey="common" id="export-tabs" className="mb-3">
            <Tab eventKey="common" title="Common">
              <div className="d-grid gap-4 mb-3">
                <Button
                  variant="primary"
                  disabled={!hasTarget || busy.tax}
                  onClick={() => handleExportTaxInvoice(targetIds)}
                >
                  {busy.tax ? "กำลังส่งออก…" : "📄 Export tax invoice"}
                </Button>
                <Button
                  variant="outline-primary"
                  disabled={!hasTarget || busy.invOnly}
                  onClick={() => handleExportInvoiceOnly(targetIds)}
                >
                  {busy.invOnly ? "กำลังส่งออก…" : "🧾 Export only invoices"}
                </Button>
                <Button
                  variant="outline-secondary"
                  disabled={!hasTarget}
                  onClick={() => setShowMappingModal(true)}
                >
                  ✏️ Custom Edit (เปิด Mapping)
                </Button>
                  <ExportCustomRentButton selectedIds={targetIds} />
              </div>
            </Tab>

            <Tab eventKey="sme" title="SME">
              <div className="vstack gap-2 mt-2">
                <div className="p-2 border rounded">
                  <small className="text-muted d-block mb-2">สร้างใบกำกับ/ใบแจ้งหนี้ใหม่</small>
                  <ExportNewInvoiceButton
                    selectedIds={targetIds}
                    invoices={invoices}
                    items={itemsByInvoice}
                    apiUrl={apiUrl}
                    token={token}
                  />
                </div>
                <div className="p-2 border rounded">
                  <small className="text-muted d-block mb-2">ข้อมูลลูกค้า</small>
                  <ExportCustomerButton
                    selectedIds={targetIds}
                    invoices={invoices}
                    items={itemsByInvoice}
                    apiUrl={apiUrl}
                    token={token}
                  />
                </div>
                <div className="p-2 border rounded">
                  <small className="text-muted d-block mb-2">รับเข้า/สต็อกสินค้า</small>
                  <ExportReceiveInventoryButton
                    selectedIds={targetIds}
                    invoices={invoices}
                    items={itemsByInvoice}
                    apiUrl={apiUrl}
                    token={token}
                  />
                </div>
                <div className="p-2 border rounded">
                  <small className="text-muted d-block mb-2">ค่าใช้จ่าย</small>
                  <ExportExpensesButton
                    selectedIds={targetIds}
                    invoices={invoices}
                    items={itemsByInvoice}
                    apiUrl={apiUrl}
                    token={token}
                  />
                </div>
              </div>
            </Tab>

            <Tab eventKey="peak" title="Peak">
              <div className="vstack gap-2 mt-2">
                <div className="p-2 border rounded">
                  <small className="text-muted d-block mb-2">ค่าใช้จ่าย</small>
                  <ExportExpensesButton
                    selectedIds={targetIds}
                    invoices={invoices}
                    items={itemsByInvoice}
                    apiUrl={apiUrl}
                    token={token}
                  />
                </div>
              </div>
            </Tab>
          </Tabs>

          {/* Preview of targets */}
          <div className="mt-3">
            <h6 className="mb-2">รายการที่จะส่งออก ({targetCount})</h6>
            <div className="small text-muted mb-2">แสดงตัวอย่าง 10 รายการแรก</div>
            <div className="border rounded p-2" style={{ maxHeight: 220, overflow: "auto" }}>
              <ol className="mb-0">
                {targetIds.slice(0, 10).map((id) => {
                  const inv = invoices.find((x) => x.id === id);
                  return (
                    <li key={id}>
                      #{inv?.id} ·  · {inv?.issuer_name} 
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </Offcanvas.Body>
      </Offcanvas>

      {/* Modals */}
      <ItemModal
        show={showModal}
        onClose={() => setShowModal(false)}
        items={items}
        onEdit={handleEditItem}
        onDelete={handleDeleteItem}
        editItem={editItem}
        onSaveEdit={handleSaveEdit}
      />

      <MappingModal
        show={showMappingModal}
        onClose={() => setShowMappingModal(false)}
        selectedIds={targetIds}
        // When MappingModal saves, you can store mapping like below:
        // onSave={(map) => localStorage.setItem("invoice_only_mapping", JSON.stringify(map))}
      />

      <Modal show={!!editingInvoice} onHide={() => setEditingInvoice(null)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>✏️ Edit Invoice</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Row>
              {[
                { label: "Invoice Type", name: "invoice_type" },
                { label: "Invoice Book", name: "invoice_book" },
                { label: "Invoice ID", name: "invoice_id" },
                { label: "Invoice Date", name: "invoice_date", type: "date" },
                { label: "Purchase Order ID", name: "purchase_order_id" },
                { label: "Issuer Name", name: "issuer_name" },
                { label: "Issuer address", name: "issuer_address" },
                { label: "Issuer tax id", name: "issuer_tax_id" },
                { label: "Issuer phone", name: "issuer_phone" },
                { label: "Customer name", name: "customer_name" },
                { label: "Customer address", name: "customer_address" },
                { label: "Customer tax id", name: "customer_tax_id" },
                { label: "Customer phone", name: "customer_phone" },
                { label: "Total cost", name: "total_cost", type: "number" },
                { label: "Discount", name: "discount", type: "number" },
                { label: "Total after discount", name: "total_cost_after_discount", type: "number" },
                { label: "Value Added Tax (VAT)", name: "vat", type: "number" },
                { label: "Grand Total", name: "grand_total", type: "number" },
              ].map((field, idx) => (
                <Col md={6} xs={12} key={idx}>
                  <Form.Group className="mb-2">
                    <Form.Label>{field.label}</Form.Label>
                    <Form.Control
                      type={field.type || "text"}
                      name={field.name}
                      value={invoiceForm[field.name] || ""}
                      onChange={(e) =>
                        setInvoiceForm({
                          ...invoiceForm,
                          [field.name]: e.target.value,
                        })
                      }
                    />
                  </Form.Group>
                </Col>
              ))}
            </Row>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setEditingInvoice(null)}>
            Cancel
          </Button>
          <Button variant="success" onClick={handleUpdateInvoice}>
            💾 Save
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
