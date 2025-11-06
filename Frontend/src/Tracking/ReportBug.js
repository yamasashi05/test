import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Modal, Button, Form } from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";

const ReportBugPage = () => {
  const navigate = useNavigate();
  const [show, setShow] = useState(true);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        setUserId(parsed.id || null);
      } catch (err) {
        console.error("Error parsing user data:", err);
      }
    }
  }, []);

  const [formData, setFormData] = useState({
    service: "",
    description: "",
    status_code: "0",
    url: null,
  });

  const handleClose = () => {
    setShow(false);
    navigate(-1);
  };

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    setFormData({ ...formData, url: file });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.service.trim() || !formData.description.trim()) {
      Swal.fire({
        icon: "warning",
        title: "⚠️ กรุณากรอกข้อมูลให้ครบ",
        text: "โปรดระบุหัวข้อและรายละเอียดก่อนส่งรายงาน",
        confirmButtonColor: "#3085d6",
      });
      return;
    }

    const formDataToSend = new FormData();
    formDataToSend.append("service", formData.service);
    formDataToSend.append("description", formData.description);
    formDataToSend.append("status_code", formData.status_code);
    formDataToSend.append("report_type", "manual");
    if (userId) formDataToSend.append("user_id", userId);
    if (formData.url) formDataToSend.append("url", formData.url);

    const token = localStorage.getItem("token");

    // 🔄 Loading Popup
    Swal.fire({
      title: "กำลังส่งรายงาน...",
      text: "กรุณารอสักครู่",
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    });

    try {
      const res = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
        formDataToSend,
        {
          headers: {
            "Content-Type": "multipart/form-data",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      console.log("✅ ส่งสำเร็จ:", res.data);

      Swal.fire({
        icon: "success",
        title: "✅ ส่งรายงานสำเร็จ!",
        text: "ขอบคุณที่ช่วยแจ้งปัญหา ทีมงานจะตรวจสอบโดยเร็วที่สุด",
        confirmButtonColor: "#28a745",
        timer: 2000,
        showConfirmButton: false,
      });

      setTimeout(() => handleClose(), 1500);
    } catch (error) {
      console.error("❌ ส่งรายงานไม่สำเร็จ:", error);
      Swal.fire({
        icon: "error",
        title: "❌ ส่งรายงานไม่สำเร็จ",
        text: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้งภายหลัง",
        confirmButtonColor: "#d33",
      });
    }
  };

  return (
    <Modal show={show} onHide={handleClose} centered backdrop="static">
      <Modal.Header closeButton>
        <Modal.Title>🐞 รายงานปัญหาการใช้งาน</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Form onSubmit={handleSubmit}>
          <Form.Group className="mb-3">
            <Form.Label>หัวข้อหรือบริการที่พบปัญหา</Form.Label>
            <Form.Control
              type="text"
              name="service"
              value={formData.service}
              onChange={handleChange}
              placeholder="เช่น ระบบจัดการพนักงาน"
              required
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>รายละเอียดของบั๊ก</Form.Label>
            <Form.Control
              as="textarea"
              rows={4}
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="อธิบายปัญหาที่พบ..."
              required
            />
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>ความเร่งด่วน</Form.Label>
            <Form.Select
              name="status_code"
              value={formData.status_code}
              onChange={handleChange}
            >
              <option value="0">ปกติ</option>
              <option value="1">รีบแก้ไข</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-4">
            <Form.Label>แนบภาพหน้าจอ (ถ้ามี)</Form.Label>
            <Form.Control
              type="file"
              accept="image/*"
              onChange={handleFileChange}
            />
          </Form.Group>

          <div className="d-flex justify-content-end">
            <Button variant="secondary" onClick={handleClose}>
              ยกเลิก
            </Button>
            <Button type="submit" className="ms-2">
              ส่งรายงาน
            </Button>
          </div>
        </Form>
      </Modal.Body>
    </Modal>
  );
};

export default ReportBugPage;
