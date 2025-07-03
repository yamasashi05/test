import React, { useState, useEffect } from 'react';
import { Modal, Button, Table, Form, Dropdown } from 'react-bootstrap';

export default function ItemModal({ show, onClose, items, onEdit, onDelete, editItem, onSaveEdit }) {
  const [form, setForm] = useState(editItem || {});
  const [template, setTemplate] = useState('invoice');
  const [selectedItems, setSelectedItems] = useState([]);

  useEffect(() => {
    setForm(editItem || {});
  }, [editItem]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = () => {
    if (form.item_name && form.item_unit && form.item_unit_cost) {
      onSaveEdit(form);
    } else {
      alert('กรุณากรอกข้อมูลให้ครบถ้วน');
    }
  };

  const handleSelectItem = (id) => {
    setSelectedItems((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedItems(items.map(item => item.id));
    } else {
      setSelectedItems([]);
    }
  };

  const handleExport = () => {
    if (selectedItems.length === 0) {
      alert('กรุณาเลือกรายการสินค้า');
      return;
    }
    alert(`Export รายการ ${selectedItems.join(', ')} ด้วย Template: ${template}`);
    // ต่อไป: ส่ง selectedItems และ template ไป backend
  };

  return (
    <Modal show={show} onHide={onClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>📦 รายการสินค้าในใบแจ้งหนี้</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <Dropdown>
            <Dropdown.Toggle variant="secondary" id="dropdown-template">
              Template: {template}
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Item onClick={() => setTemplate('invoice')}>🧾 Invoice</Dropdown.Item>
              <Dropdown.Item onClick={() => setTemplate('expense')}>💸 Expense</Dropdown.Item>
              <Dropdown.Item onClick={() => setTemplate('upload')}>📁 Upload Template</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
          <Button variant="primary" onClick={handleExport}>📤 Export</Button>
        </div>

        <Table bordered responsive>
          <thead>
            <tr>
              <th>
                <Form.Check
                  type="checkbox"
                  checked={selectedItems.length === items.length && items.length > 0}
                  onChange={handleSelectAll}
                />
              </th>
              <th>ลำดับ</th>
              <th>ชื่อสินค้า</th>
              <th>จำนวน</th>
              <th>ราคาต่อหน่วย</th>
              <th>รวม</th>
              <th>แก้ไข</th>
              <th>ลบ</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <Form.Check
                    type="checkbox"
                    checked={selectedItems.includes(item.id)}
                    onChange={() => handleSelectItem(item.id)}
                  />
                </td>
                <td>{item.item_no}</td>
                <td>{item.item_name}</td>
                <td>{item.item_unit}</td>
                <td>{item.item_unit_cost}</td>
                <td>{item.item_total_cost}</td>
                <td>
                  <Button variant="warning" size="sm" onClick={() => onEdit(item)}>✏️</Button>
                </td>
                <td>
                  <Button variant="danger" size="sm" onClick={() => onDelete(item)}>🗑️</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>

        {editItem && (
          <div className="mt-4 p-3 border bg-light">
            <h5>✏️ แก้ไขสินค้า</h5>
            <Form>
              <Form.Group className="mb-2">
                <Form.Label>ชื่อสินค้า</Form.Label>
                <Form.Control name="item_name" value={form.item_name || ''} onChange={handleChange} />
              </Form.Group>
              <Form.Group className="mb-2">
                <Form.Label>จำนวน</Form.Label>
                <Form.Control name="item_unit" value={form.item_unit || ''} onChange={handleChange} />
              </Form.Group>
              <Form.Group className="mb-2">
                <Form.Label>ราคาต่อหน่วย</Form.Label>
                <Form.Control name="item_unit_cost" value={form.item_unit_cost || ''} onChange={handleChange} />
              </Form.Group>
              <Form.Label>รวม (item_total_cost)</Form.Label>
              <Form.Control
                name="item_total_cost"
                value={form.item_total_cost || ''}
                onChange={handleChange}
              />
              <Button variant="success" onClick={handleSubmit}>💾 บันทึก</Button>
            </Form>
          </div>
        )}
      </Modal.Body>
    </Modal>
  );
}
