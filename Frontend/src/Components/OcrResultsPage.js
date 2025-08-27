import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Table, Button, Form, Modal, Spinner, Row, Col, Dropdown, ButtonGroup } from 'react-bootstrap';
import ItemModal from './ItemModal';
import MappingModal from './MappingModal';
import ExportCustomRentButton from './ExportCustomRentButton';
import ExportNewInvoiceButton from './ExportNewInvoiceButton';
import ExportReceiveInventoryButton from './ExportReceiveInventoryButton';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import Sidebar from './Sidebar';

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
  const [itemsByInvoice, setItemsByInvoice] = useState({}); // cache items per invoice id

  const MySwal = withReactContent(Swal);
  const token = localStorage.getItem('token');
  const apiUrl = process.env.REACT_APP_API_URL;

  // ---------- Data ----------
  const fetchInvoices = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/ocr-results`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setInvoices(res.data);
    } catch (err) {
      console.error('Failed to fetch invoices:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchItems = async (invoiceId) => {
    try {
      const res = await axios.get(`${apiUrl}/api/ocr-results/${invoiceId}/items`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(res.data);
      setItemsByInvoice(prev => ({ ...prev, [invoiceId]: res.data }));
      setSelectedInvoiceId(invoiceId);
      setShowModal(true);
    } catch (err) {
      console.error('Failed to fetch items:', err);
    }
  };

  useEffect(() => { fetchInvoices(); }, []);

  // ---------- Row / Selection ----------
  // ใช้ listRef (เช่น filteredInvoices) เพื่อให้ Shift-select อิงกับลิสต์ที่ "เห็นจริง"
  const handleRowClick = (e, index, id, listRef) => {
    if (e.shiftKey && lastSelectedIndex !== null) {
      const start = Math.min(lastSelectedIndex, index);
      const end = Math.max(lastSelectedIndex, index);
      const newSelected = listRef.slice(start, end + 1).map(inv => inv.id);
      setSelectedIds(prev => Array.from(new Set([...prev, ...newSelected])));
    } else {
      setSelectedIds(prev => (
        prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
      ));
      setLastSelectedIndex(index);
    }
  };

  // ---------- Sort ----------
  const handleSortById = () => {
    const sorted = [...invoices].sort((a, b) => sortAsc ? a.id - b.id : b.id - a.id);
    setInvoices(sorted);
    setSortAsc(!sortAsc);
  };

  // ---------- Invoice CRUD ----------
  const handleEditInvoice = (inv) => {
    setEditingInvoice(inv);
    setInvoiceForm(inv);
  };

  const handleUpdateInvoice = async () => {
    try {
      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/ocr-results/${invoiceForm.id}`,
        invoiceForm,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      MySwal.fire('สำเร็จ', 'อัปเดตข้อมูลเรียบร้อยแล้ว', 'success');
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceForm.id ? { ...inv, ...invoiceForm } : inv)));
      setEditingInvoice(null);
    } catch (err) {
      console.error('❌ Failed to update invoice:', err);
      MySwal.fire('ล้มเหลว', 'อัปเดตข้อมูลไม่สำเร็จ', 'error');
    }
  };

  const handleDeleteInvoice = async (invoice) => {
    const result = await MySwal.fire({
      title: `🗑 ลบใบแจ้งหนี้ ${invoice.invoice_id}?`,
      text: 'หากลบแล้วจะไม่สามารถกู้คืนได้',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ใช่, ลบเลย',
      cancelButtonText: 'ยกเลิก',
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/ocr-results/${invoice.id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setInvoices((prev) => prev.filter((inv) => inv.id !== invoice.id));
        MySwal.fire('Successfully', 'Invoice has been deleted', 'success');
      } catch (err) {
        console.error('❌ Failed to delete invoice:', err);
        MySwal.fire('เกิดข้อผิดพลาด', 'Unable to delete invoice', 'error');
      }
    }
  };

  // ---------- Items CRUD ----------
  const handleEditItem = (item) => setEditItem(item);

  const handleDeleteItem = async (item) => {
    const result = await MySwal.fire({
      title: 'Are you sure?',
      text: `ลบรายการ "${item.item_name}" ใช่หรือไม่?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete now.',
      cancelButtonText: 'Cancle',
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/ocr-items/${item.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setItems((prev) => prev.filter((i) => i.id !== item.id));
        MySwal.fire('สำเร็จ!', 'ลบรายการแล้ว', 'success');
      } catch (err) {
        console.error('Failed to delete item:', err);
        MySwal.fire('ล้มเหลว', 'ไม่สามารถลบรายการได้', 'error');
      }
    }
  };

  const handleSaveEdit = async (updatedItem) => {
    try {
      await axios.put(`${process.env.REACT_APP_API_URL}/api/ocr-results/items/${updatedItem.id}`, updatedItem, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setItems((prev) => prev.map((i) => (i.id === updatedItem.id ? updatedItem : i)));
      setEditItem(null);
    } catch (err) {
      console.error('Failed to update item:', err);
    }
  };

  // ---------- Export ----------
  const handleExportInvoiceOnly = async () => {
    try {
      const formData = new FormData();
      const defaultMapping = {
        A: 'invoice_id',
        B: 'invoice_date',
        C: 'customer_name',
        D: 'customer_address',
        E: 'customer_tax_id',
        K: 'discount'
      };

      formData.append('ids', JSON.stringify(selectedIds));
      formData.append('template', 'invoice');
      formData.append('startRow', 7);
      formData.append('mapping', JSON.stringify(defaultMapping));

      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/template/export-invoice-only`,
        formData,
        {
          responseType: 'blob',
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'exported_invoice_only.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Failed to export invoice only:', err);
      MySwal.fire('ล้มเหลว', 'Export ไม่สำเร็จ', 'error');
    }
  };

  const handleExportTaxInvoice = async () => {
    try {
      if (selectedIds.length === 0) {
        return alert('Please select the invoice item');
      }

      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/template/export-tax-invoice`,
        { ids: selectedIds },
        {
          responseType: 'blob',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'TaxInvoiceExport.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('❌ Failed to export tax invoice:', err);
      alert('เกิดข้อผิดพลาดในการ export ใบกำกับภาษี');
    }
  };

  // ---------- Search / Filter ----------
  const filteredInvoices = invoices.filter(inv =>
    inv.invoice_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.issuer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    inv.invoice_date?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Select All ที่สัมพันธ์กับผลกรอง (เฉพาะรายการที่ “มองเห็น”)
  const handleSelectAllVisible = () => {
    const visibleIds = filteredInvoices.map(inv => inv.id);
    const allSelected = visibleIds.every(id => selectedIds.includes(id));
    setSelectedIds(prev =>
      allSelected
        ? prev.filter(id => !visibleIds.includes(id)) // เอาเฉพาะที่มองเห็นออก
        : Array.from(new Set([...prev, ...visibleIds])) // ใส่ทั้งหมดที่มองเห็น
    );
  };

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

      <div className="col-12 col-md-auto mb-3">
        <Dropdown as={ButtonGroup}>
          <Dropdown.Toggle variant="primary" className="w-100">
            📤 Export
          </Dropdown.Toggle>
          <Dropdown.Menu>
            <Dropdown.Item onClick={() => setShowMappingModal(true)} disabled={selectedIds.length === 0}>
              ✏️ Custom Edit
            </Dropdown.Item>
            <Dropdown.Item onClick={handleExportInvoiceOnly} disabled={selectedIds.length === 0}>
              🧾 Export only invoices
            </Dropdown.Item>
            <Dropdown.Item onClick={handleExportTaxInvoice} disabled={selectedIds.length === 0}>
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
      </div>

      <div className="glass-card p-3">
        {loading ? (
          <div className="py-5 text-center">
            <Spinner animation="border" role="status" />
            <div className="mt-2 text-muted">กำลังโหลดข้อมูล…</div>
          </div>
        ) : (
          <div className="table-responsive">
            <Table hover className="table-rounded align-middle">
              <thead>
                <tr>
                  <th className="col-check">
                    <Form.Check
                      aria-label="select all visible"
                      checked={
                        filteredInvoices.length > 0 &&
                        filteredInvoices.every(inv => selectedIds.includes(inv.id))
                      }
                      onChange={handleSelectAllVisible}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </th>
                  <th role="button" onClick={handleSortById}>
                    ID {sortAsc ? '⬇️' : '⬆️'}
                  </th>
                  <th>Invoice number</th>
                  <th>Date</th>
                  <th>Issuer</th>
                  <th className="text-center">Items</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((inv, index) => {
                  const isSelected = selectedIds.includes(inv.id);
                  return (
                    <tr
                      key={inv.id}
                      className={isSelected ? 'tr-selected' : ''}
                      onClick={(e) => handleRowClick(e, index, inv.id, filteredInvoices)}
                    >
                      <td>
                        <Form.Check
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            e.stopPropagation();
                            setSelectedIds(prev =>
                              isSelected ? prev.filter(i => i !== inv.id) : [...prev, inv.id]
                            );
                            setLastSelectedIndex(index);
                          }}
                        />
                      </td>
                      <td className="text-muted">#{inv.id}</td>
                      <td className="fw-semibold">{inv.invoice_id || '-'}</td>
                      <td><span className="badge-soft px-3 py-1">{inv.invoice_date || '-'}</span></td>
                      <td>{inv.issuer_name || '-'}</td>
                      <td className="text-center" style={{ minWidth: '120px' }}>
                        <Button
                          variant="outline-info"
                          size="sm"
                          className="btn-soft"
                          onClick={(e) => { e.stopPropagation(); fetchItems(inv.id); }}
                        >
                          📦 ดูสินค้า
                        </Button>
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex gap-2">
                          <Button
                            variant="warning"
                            size="sm"
                            className="btn-soft"
                            onClick={(e) => { e.stopPropagation(); handleEditInvoice(inv); }}
                          >
                            ✏️
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            className="btn-soft"
                            onClick={(e) => { e.stopPropagation(); handleDeleteInvoice(inv); }}
                          >
                            🗑
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {!filteredInvoices.length && (
                  <tr>
                    <td colSpan={7} className="text-center text-muted py-5">
                      ไม่มีข้อมูลที่ตรงกับคำค้นหา…
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        )}
      </div>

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

      <Modal show={!!editingInvoice} onHide={() => setEditingInvoice(null)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>✏️ Edit Invoice</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Row className="g-3">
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
                { label: "Grand Total", name: "grand_total", type: "number" }
              ].map((field, idx) => (
                <Col md={6} xs={12} key={idx}>
                  <Form.Group>
                    <Form.Label className="small text-muted">{field.label}</Form.Label>
                    <Form.Control
                      type={field.type || "text"}
                      name={field.name}
                      className="shadow-sm"
                      style={{ borderRadius: '0.75rem' }}
                      value={invoiceForm[field.name] || ""}
                      onChange={(e) => setInvoiceForm({ ...invoiceForm, [field.name]: e.target.value })}
                    />
                  </Form.Group>
                </Col>
              ))}
            </Row>
          </Form>
        </Modal.Body>
        <Modal.Footer className="d-flex justify-content-between">
          <Button variant="light" className="btn-soft" onClick={() => setEditingInvoice(null)}>ยกเลิก</Button>
          <Button variant="success" className="btn-soft" onClick={handleUpdateInvoice}>💾 บันทึก</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
