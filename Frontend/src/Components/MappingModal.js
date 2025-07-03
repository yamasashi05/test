import React, { useState } from 'react';
import { Modal, Button, Form, Spinner, Table, Row, Col } from 'react-bootstrap';
import axios from 'axios';

const invoiceFields = [
  'id', 'invoice_type', 'invoice_book', 'invoice_id', 'invoice_date', 'purchase_order_id',
  'issuer_name', 'issuer_address', 'issuer_tax_id', 'issuer_phone',
  'customer_name', 'customer_address', 'customer_tax_id', 'customer_phone',
  'total_cost', 'discount', 'total_cost_after_discount', 'vat', 'grand_total', 'created_at'
];

const itemFields = [
  'id', 'invoice_id', 'item_no', 'item_code', 'item_name', 'item_unit', 'item_unit_cost', 'item_total_cost'
];

const templateDefaults = {
  invoice: 2,
  expense: 2
};

export default function MappingModal({ show, onClose, selectedIds }) {
  const [templateType, setTemplateType] = useState('invoice');
  const [headerRow, setHeaderRow] = useState(templateDefaults.invoice);
  const [startRow, setStartRow] = useState(3);
  const [headers, setHeaders] = useState([]);
  const [mapping, setMapping] = useState({});
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState([]);
  const [templateFile, setTemplateFile] = useState(null);

  const handleFetchHeaders = async () => {
    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('row', headerRow);
      if (templateFile) {
        formData.append('templateFile', templateFile);
      } else {
        formData.append('template', templateType);
      }
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/template/headers`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      setHeaders(res.data.headers);
      if (res.data.mapping) {
        setMapping(res.data.mapping);
      }
    } catch (err) {
      console.error('Failed to fetch headers:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePreview = async () => {
    try {
      setLoading(true);
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/template/preview`, {
        template: templateType,
        row: headerRow,
        startRow,
        mapping,
        ids: selectedIds
      });
      setPreview(res.data.preview);
      if (res.data.headers) {
        setHeaders(res.data.headers);
      }
    } catch (err) {
      console.error('Preview failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    try {
      setLoading(true);
      const formData = new FormData();
      formData.append('row', headerRow);
      formData.append('startRow', startRow);
      formData.append('mapping', JSON.stringify(mapping));
      formData.append('ids', JSON.stringify(selectedIds));
      formData.append('template', templateType);
      if (templateFile) {
        formData.append('templateFile', templateFile);
      }
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/template/export`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'exported_template.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
      onClose();
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const allFields = [...invoiceFields, ...itemFields];

  const getHeaderName = (col) => {
    const found = headers.find(h => h.col === col);
    if (!found) return col;
    if (typeof found.name === 'object' && found.name.richText) {
      return found.name.richText.map(rt => rt.text).join('');
    }
    return found.name || col;
  };

  return (
    <Modal show={show} onHide={onClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>📤 Export ด้วย Template</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form.Group className="mb-3">
          <Form.Label>เลือก Template</Form.Label>
          <Form.Select
            value={templateType}
            onChange={(e) => {
              const selected = e.target.value;
              setTemplateType(selected);
              setHeaderRow(templateDefaults[selected] || 1);
              setTemplateFile(null);
              setMapping({});
              setHeaders([]);
            }}>
            <option value="invoice">📟 ใบแจ้งหนี้ (Invoice)</option>
            <option value="expense">💸 ค่าใช้จ่าย (Expense)</option>
          </Form.Select>
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>หรือ Upload Template (.xlsx)</Form.Label>
          <Form.Control type="file" accept=".xlsx" onChange={(e) => setTemplateFile(e.target.files[0])} />
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>กำหนด Header Row</Form.Label>
          <Form.Control type="number" value={headerRow} onChange={(e) => setHeaderRow(Number(e.target.value))} />
          <Button variant="secondary" onClick={handleFetchHeaders} className="mt-2">ดึง Header</Button>
        </Form.Group>

        <Form.Group className="mb-3">
          <Form.Label>เริ่มกรอกข้อมูลจากแถวที่</Form.Label>
          <Form.Control type="number" value={startRow} onChange={(e) => setStartRow(Number(e.target.value))} />
        </Form.Group>

        {headers.length > 0 && (
          <div className="mb-3">
            <h5>กำหนด Mapping</h5>
            <Row xs={1} md={2} lg={4} className="g-3">
              {headers.map((h, idx) => (
                <Col key={idx}>
                  <Form.Group>
                    <Form.Label>{h.col} - {typeof h.name === 'object' && h.name.richText ? h.name.richText.map(rt => rt.text).join('') : h.name}</Form.Label>
                    <Form.Select
                      value={mapping[h.col] || ''}
                      onChange={(e) => setMapping({ ...mapping, [h.col]: e.target.value })}
                    >
                      <option value=''>-- เลือก field จากภานถาน --</option>
                      {allFields.map((field, i) => (
                        <option key={i} value={field}>{field}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              ))}
            </Row>
          </div>
        )}

        <Button variant="info" className="me-2" onClick={handlePreview} disabled={headers.length === 0}>🔍 Preview</Button>
        <Button variant="success" onClick={handleExport} disabled={headers.length === 0}>📅 Export</Button>

        {loading && <Spinner animation="border" className="ms-3" />}

        {preview.length > 0 && (
          <div className="mt-4">
            <h5>🔎 ตัวอย่างข้อมูล</h5>
            <Table striped bordered hover size="sm">
              <thead>
                <tr>
                  {Object.keys(preview[0] || {}).map((key, idx) => (
                    <th key={idx}>{key} - {getHeaderName(key)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.map((row, idx) => (
                  <tr key={idx}>
                    {Object.entries(row).map(([key, val], i) => (
                      <td key={i}>{String(val)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Modal.Body>
    </Modal>
  );
}
