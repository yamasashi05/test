import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  Table,
  Button,
  Form,
  Modal,
  Spinner,
  Row,
  Col,
  Dropdown,
  ButtonGroup,
} from "react-bootstrap";
import ItemModal from "./ItemModal";
import MappingModal from "./MappingModal";
import ExportCustomRentButton from "./ExportCustomRentButton";
import ExportNewInvoiceButton from "./ExportNewInvoiceButton";
import ExportReceiveInventoryButton from "./ExportReceiveInventoryButton";
import ExportCustomerButton from "./ExportCustomerButton";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import Sidebar from "./Sidebar";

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
  const [searchTerm, setSearchTerm] = useState(""); // 🔍 Search term
  const [itemsByInvoice, setItemsByInvoice] = useState({}); // ✅ เก็บ items แยกตาม invoice id

  const MySwal = withReactContent(Swal);
  const token = localStorage.getItem("token");
  const apiUrl = process.env.REACT_APP_API_URL; // ✅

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
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/ocr-results`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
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
      const res = await axios.get(
        `${apiUrl}/api/ocr-results/${invoiceId}/items`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setItems(res.data);
      setItemsByInvoice((prev) => ({ ...prev, [invoiceId]: res.data })); // ✅ cache ไว้ตาม id
      setSelectedInvoiceId(invoiceId);
      setShowModal(true);
    } catch (err) {
      console.error("Failed to fetch items:", err);
    }
  };

  const handleEditItem = (item) => {
    setEditItem(item);
  };

  const handleSortById = () => {
    const sorted = [...invoices].sort((a, b) =>
      sortAsc ? a.id - b.id : b.id - a.id
    );
    setInvoices(sorted);
    setSortAsc(!sortAsc);
  };

  const handleDeleteItem = async (item) => {
    const result = await MySwal.fire({
      title: "Are you sure?",
      text: `ลบรายการ "${item.item_name}" ใช่หรือไม่?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete now.",
      cancelButtonText: "Cancle",
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(
          `${process.env.REACT_APP_API_URL}/api/ocr-items/${item.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        MySwal.fire("สำเร็จ!", "ลบรายการแล้ว", "success");
      } catch (err) {
        console.error("Failed to delete item:", err);
        MySwal.fire("ล้มเหลว", "ไม่สามารถลบรายการได้", "error");
      }
    }
  };

  const handleSaveEdit = async (updatedItem) => {
    try {
      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/ocr-results/items/${updatedItem.id}`,
        updatedItem,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setItems((prev) =>
        prev.map((i) => (i.id === updatedItem.id ? updatedItem : i))
      );
      setEditItem(null);
    } catch (err) {
      console.error("Failed to update item:", err);
    }
  };

  const handleExportInvoiceOnly = async () => {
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

      formData.append("ids", JSON.stringify(selectedIds));
      formData.append("template", "invoice");
      formData.append("startRow", 7);
      formData.append("mapping", JSON.stringify(defaultMapping));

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
    } catch (err) {
      console.error("Failed to export invoice only:", err);
      MySwal.fire("ล้มเหลว", "Export ไม่สำเร็จ", "error");
    }
  };

  const handleSelectAll = () => {
    if (selectedIds.length === invoices.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(invoices.map((inv) => inv.id));
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const handleUpdateInvoice = async () => {
    try {
      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/ocr-results/${invoiceForm.id}`,
        invoiceForm,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      MySwal.fire("สำเร็จ", "อัปเดตข้อมูลเรียบร้อยแล้ว", "success");
      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoiceForm.id ? { ...inv, ...invoiceForm } : inv
        )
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
        await axios.delete(
          `${process.env.REACT_APP_API_URL}/api/ocr-results/${invoice.id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        setInvoices((prev) => prev.filter((inv) => inv.id !== invoice.id));
        MySwal.fire("Successfully", "Invoice has been deleted", "success");
      } catch (err) {
        console.error("❌ Failed to delete invoice:", err);
        MySwal.fire("เกิดข้อผิดพลาด", "Unable to delete invoice", "error");
      }
    }
  };

  const handleExportTaxInvoice = async () => {
    try {
      if (selectedIds.length === 0) {
        return alert("Please select the invoice item");
      }

      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/template/export-tax-invoice`,
        { ids: selectedIds },
        {
          responseType: "blob",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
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
    } catch (err) {
      console.error("❌ Failed to export tax invoice:", err);
      alert("เกิดข้อผิดพลาดในการ export ใบกำกับภาษี");
    }
  };

  // 🔍 Filter invoices based on search term
  const filteredInvoices = invoices.filter(
    (inv) =>
      inv.invoice_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.issuer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.invoice_date?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="container py-4">
      <Sidebar />
      <h3 className="mb-3">📄 OCR Invoice List</h3>

      {/* 🔍 Search Box */}
      <div className="mb-3">
        <Form.Control
          type="text"
          placeholder="🔍 Search by invoice number, issuer, or date..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <Row className="align-items-center mb-3">
        <Col xs="auto">
          <Dropdown as={ButtonGroup}>
            <Dropdown.Toggle variant="primary" className="w-100">
              📤 Export
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Item
                onClick={() => setShowMappingModal(true)}
                disabled={selectedIds.length === 0}
              >
                ✏️ Custom Edit
              </Dropdown.Item>
              <Dropdown.Item
                onClick={handleExportInvoiceOnly}
                disabled={selectedIds.length === 0}
              >
                🧾 Export only invoices
              </Dropdown.Item>
              <Dropdown.Item
                onClick={handleExportTaxInvoice}
                disabled={selectedIds.length === 0}
              >
                📄 Export tax invoice (รุ่งอรุณแมนชั่น)
              </Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item as="div">
                <ExportCustomRentButton selectedIds={selectedIds} />
              </Dropdown.Item>
              <Dropdown.Item as="div">
                <ExportNewInvoiceButton
                  selectedIds={selectedIds}
                  invoices={invoices}
                  items={itemsByInvoice}
                  apiUrl={apiUrl}
                  token={token}
                />
              </Dropdown.Item>
              <Dropdown.Item as="div">
                <ExportCustomerButton
                  selectedIds={selectedIds}
                  invoices={invoices}
                  items={itemsByInvoice}
                  apiUrl={apiUrl}
                  token={token}
                />
              </Dropdown.Item>
              <Dropdown.Item as="div">
                <ExportReceiveInventoryButton
                  selectedIds={selectedIds}
                  invoices={invoices}
                  items={itemsByInvoice}
                  apiUrl={apiUrl}
                  token={token}
                />
              </Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </Col>

        {/* ข้อความทางขวา */}
        <Col className="text-end">
          <span
            style={{ transform: "translateY(10px)", display: "inline-block" }}
          >
            พบทั้งหมด {filteredInvoices.length} รายการ
          </span>
        </Col>
      </Row>

      {loading ? (
        <Spinner animation="border" variant="primary" />
      ) : (
        <>
          <div className="table-responsive">
            <Table bordered hover>
              <thead>
                <tr>
                  <th>
                    <Form.Check
                      type="checkbox"
                      checked={selectedIds.length === invoices.length}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th
                    className="text-center"
                    onClick={handleSortById}
                    style={{ cursor: "pointer" }}
                  >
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
                  <tr
                    key={inv.id}
                    onClick={(e) => handleRowClick(e, index, inv.id)}
                  >
                    <td>
                      <Form.Check checked={selectedIds.includes(inv.id)} />
                    </td>
                    <td style={{ minWidth: "60px" }}>{inv.id}</td>
                    <td>{inv.invoice_id}</td>
                    <td>{inv.invoice_date}</td>
                    <td>{inv.issuer_name}</td>
                    <td>
                      <Button
                        variant="outline-info"
                        size="sm"
                        onClick={() => fetchItems(inv.id)}
                        style={{ minWidth: "110px" }}
                      >
                        📦 ดูสินค้า
                      </Button>
                    </td>
                    <td
                      className="d-flex gap-1 flex-wrap "
                      style={{ minWidth: "100px" }}
                    >
                      <Button
                        variant="warning"
                        size="sm"
                        onClick={() => handleEditInvoice(inv)}
                      >
                        ✏️
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDeleteInvoice(inv)}
                      >
                        🗑
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}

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
        selectedIds={selectedIds}
      />

      <Modal
        show={!!editingInvoice}
        onHide={() => setEditingInvoice(null)}
        size="lg"
      >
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
                {
                  label: "Total after discount",
                  name: "total_cost_after_discount",
                  type: "number",
                },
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
