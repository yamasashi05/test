// src/components/ReportBug.jsx
import { useState } from "react";
import { Form, Button, Modal } from "react-bootstrap";

const ReportBug = ({ show, onClose }) => {
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    severity: "low",
    images: [],
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleImageChange = (e) => {
    setFormData({
      ...formData,
      images: Array.from(e.target.files),
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log("📨 Bug Report:", formData);
    alert("✅ รายงานบั๊กถูกส่งเรียบร้อยแล้ว!");
    onClose(); // ปิด modal หลังส่ง
  };

  return (
    <Modal show={show} onHide={onClose} centered size="lg" backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>🐞 รายงานบั๊ก (Report a Bug)</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Form onSubmit={handleSubmit}>
          {/* หัวข้อ */}
          <Form.Group className="mb-3">
            <Form.Label>หัวข้อปัญหา</Form.Label>
            <Form.Control
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              required
              placeholder="เช่น ปุ่มบันทึกไม่ทำงาน"
            />
          </Form.Group>

          {/* รายละเอียด */}
          <Form.Group className="mb-3">
            <Form.Label>รายละเอียดของบั๊ก</Form.Label>
            <Form.Control
              as="textarea"
              rows={4}
              name="description"
              value={formData.description}
              onChange={handleChange}
              required
              placeholder="อธิบายปัญหาที่เกิดขึ้น..."
            />
          </Form.Group>

          {/* แนบรูป */}
          <Form.Group className="mb-3">
            <Form.Label>แนบรูปภาพ (ถ้ามี)</Form.Label>
            <Form.Control
              type="file"
              multiple
              accept="image/*"
              onChange={handleImageChange}
            />
          </Form.Group>

          {/* ความรุนแรง */}
          <Form.Group className="mb-4">
            <Form.Label>ระดับความรุนแรง</Form.Label>
            <Form.Select
              name="severity"
              value={formData.severity}
              onChange={handleChange}
            >
              <option value="low">ต่ำ</option>
              <option value="medium">ปานกลาง</option>
              <option value="high">สูง</option>
              <option value="critical">วิกฤต</option>
            </Form.Select>
          </Form.Group>

          {/* ปุ่ม */}
          <div className="d-flex justify-content-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              ยกเลิก
            </Button>
            <Button variant="primary" type="submit">
              ส่งรายงาน
            </Button>
          </div>
        </Form>
      </Modal.Body>
    </Modal>
  );
};

export default ReportBug;
