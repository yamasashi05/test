import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Table, Button, Form, Modal, Spinner, Row, Col, Dropdown, DropdownButton, ButtonGroup } from 'react-bootstrap';
import ItemModal from './ItemModal';
import MappingModal from './MappingModal';
import ExportCustomRentButton from './ExportCustomRentButton'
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
  const MySwal = withReactContent(Swal);
  const [lastSelectedIndex, setLastSelectedIndex] = useState(null);

  const handleRowClick = (e, index, id) => {
    if (e.shiftKey && lastSelectedIndex !== null) {
      const start = Math.min(lastSelectedIndex, index);
      const end = Math.max(lastSelectedIndex, index);
      const newSelected = invoices.slice(start, end + 1).map(inv => inv.id);
      setSelectedIds(prev => Array.from(new Set([...prev, ...newSelected])));
    } else {
      setSelectedIds(prev => (
        prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
      ));
      setLastSelectedIndex(index);
    }
  };

  const token = localStorage.getItem('token');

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
  const handleEditInvoice = (inv) => {
    setEditingInvoice(inv);
    setInvoiceForm(inv);
  };

  const fetchItems = async (invoiceId) => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/ocr-results/${invoiceId}/items`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setItems(res.data);
      setSelectedInvoiceId(invoiceId);
      setShowModal(true);
    } catch (err) {
      console.error('Failed to fetch items:', err);
    }
  };

  const handleEditItem = (item) => {
    setEditItem(item);
  };
  const handleSortById = () => {
    const sorted = [...invoices].sort((a, b) => sortAsc ? a.id - b.id : b.id - a.id);
    setInvoices(sorted);
    setSortAsc(!sortAsc);
  };

  const handleDeleteItem = async (item) => {
    const result = await MySwal.fire({
      title: 'คุณแน่ใจหรือไม่?',
      text: `ลบรายการ "${item.item_name}" ใช่หรือไม่?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ใช่, ลบเลย',
      cancelButtonText: 'ยกเลิก',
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


  const handleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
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
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      MySwal.fire('สำเร็จ', 'อัปเดตข้อมูลเรียบร้อยแล้ว', 'success');

      // รีโหลด invoice ทั้งหมด หรืออัปเดตรายการใน list
      setInvoices((prev) =>
        prev.map((inv) => (inv.id === invoiceForm.id ? { ...inv, ...invoiceForm } : inv))
      );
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
        MySwal.fire('ลบสำเร็จ', 'ใบแจ้งหนี้ถูกลบแล้ว', 'success');
      } catch (err) {
        console.error('❌ Failed to delete invoice:', err);
        MySwal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถลบใบแจ้งหนี้ได้', 'error');
      }
    }
  };
  const handleExportTaxInvoice = async () => {
    try {
      if (selectedIds.length === 0) {
        return alert('กรุณาเลือกรายการใบแจ้งหนี้');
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

  return (

    <div className="container py-4">
      <Sidebar />
      <h3 className="mb-3">📄 รายการใบแจ้งหนี้ OCR</h3>
      {/* ✅ ปุ่ม Export: responsive */}
      <div className="col-12 col-md-auto">
        <Dropdown as={ButtonGroup}>
          <Dropdown.Toggle variant="primary" className="w-100">
            📤 Export
          </Dropdown.Toggle>
          <Dropdown.Menu>
            <Dropdown.Item onClick={() => setShowMappingModal(true)} disabled={selectedIds.length === 0}>
              ✏️ Export แบบกำหนดเอง
            </Dropdown.Item>
            <Dropdown.Item onClick={handleExportInvoiceOnly} disabled={selectedIds.length === 0}>
              🧾 Export เฉพาะใบแจ้งหนี้
            </Dropdown.Item>
            <Dropdown.Item onClick={handleExportTaxInvoice} disabled={selectedIds.length === 0}>
              📄 Export ใบกำกับภาษี (รุ่งอรุณแมนชั่น)
            </Dropdown.Item>
            <Dropdown.Divider />
            <Dropdown.Item as="div">
              <ExportCustomRentButton selectedIds={selectedIds} />
            </Dropdown.Item>
          </Dropdown.Menu>
        </Dropdown>
      </div>
      <p></p>

      {/* ✅ ตาราง */}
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
                    checked={selectedIds.length === invoices.length}
                    onChange={handleSelectAll}
                  />
                </th>
                <th onClick={handleSortById} style={{ cursor: 'pointer' }}>
                  ID {sortAsc ? '⬇️' : '⬆️'}
                </th>
                <th>เลขใบแจ้งหนี้</th>
                <th>วันที่</th>
                <th>ชื่อผู้ออก</th>
                <th>ดูสินค้า</th>
                <th>แก้ไข</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv, index) => (
                <tr key={inv.id} onClick={(e) => handleRowClick(e, index, inv.id)}>
                  <td>
                    <Form.Check checked={selectedIds.includes(inv.id)} />
                  </td>
                  <td>{inv.id}</td>
                  <td>{inv.invoice_id}</td>
                  <td>{inv.invoice_date}</td>
                  <td>{inv.issuer_name}</td>
                  <td>
                    <Button variant="outline-info" size="sm" onClick={() => fetchItems(inv.id)}>
                      📦 ดูสินค้า
                    </Button>
                  </td>
                  <td className="d-flex gap-1 flex-wrap">
                    <Button variant="warning" size="sm" onClick={() => handleEditInvoice(inv)}>✏️</Button>
                    <Button variant="danger" size="sm" onClick={() => handleDeleteInvoice(inv)}>🗑</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}

      {/* ✅ Modal ต่าง ๆ */}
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

      <Modal show={!!editingInvoice} onHide={() => setEditingInvoice(null)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>✏️ แก้ไขใบแจ้งหนี้</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form>
            <Row>
              {[
                { label: "ประเภทใบแจ้งหนี้", name: "invoice_type" },
                { label: "เล่มใบแจ้งหนี้", name: "invoice_book" },
                { label: "เลขใบแจ้งหนี้", name: "invoice_id" },
                { label: "วันที่", name: "invoice_date", type: "date" },
                { label: "เลขที่ใบสั่งซื้อ", name: "purchase_order_id" },
                { label: "ชื่อผู้ออก", name: "issuer_name" },
                { label: "ที่อยู่ผู้ออก", name: "issuer_address" },
                { label: "เลขผู้เสียภาษีผู้ออก", name: "issuer_tax_id" },
                { label: "เบอร์โทรผู้ออก", name: "issuer_phone" },
                { label: "ชื่อลูกค้า", name: "customer_name" },
                { label: "ที่อยู่ลูกค้า", name: "customer_address" },
                { label: "เลขผู้เสียภาษีลูกค้า", name: "customer_tax_id" },
                { label: "เบอร์โทรลูกค้า", name: "customer_phone" },
                { label: "ยอดรวม", name: "total_cost", type: "number" },
                { label: "ส่วนลด", name: "discount", type: "number" },
                { label: "ยอดหลังหักส่วนลด", name: "total_cost_after_discount", type: "number" },
                { label: "ภาษีมูลค่าเพิ่ม (VAT)", name: "vat", type: "number" },
                { label: "Grand Total", name: "grand_total", type: "number" }
              ].map((field, idx) => (
                <Col md={6} xs={12} key={idx}>
                  <Form.Group className="mb-2">
                    <Form.Label>{field.label}</Form.Label>
                    <Form.Control
                      type={field.type || "text"}
                      name={field.name}
                      value={invoiceForm[field.name] || ""}
                      onChange={(e) =>
                        setInvoiceForm({ ...invoiceForm, [field.name]: e.target.value })
                      }
                    />
                  </Form.Group>
                </Col>
              ))}
            </Row>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setEditingInvoice(null)}>ยกเลิก</Button>
          <Button variant="success" onClick={handleUpdateInvoice}>💾 บันทึก</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );

}
