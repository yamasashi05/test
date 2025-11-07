import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Modal, Button, Form, Image } from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";

const token = localStorage.getItem("token");

const ReportBugPage = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [show, setShow] = useState(true);
  const [userId, setUserId] = useState(null);

  const [formData, setFormData] = useState({
    service: "",
    description: "",
    status_code: "0",
    urls: [], 
    previewUrls: [],
  });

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

  const handleClose = () => {
    setShow(false);
    navigate(-1);
  };

  useEffect(() => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [formData.previewUrls.length]);

  const handleChange = (e) =>
    setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);
    const previews = files.map((file) => URL.createObjectURL(file));

    setFormData((prev) => ({
      ...prev,
      urls: [...(prev.urls || []), ...files],
      previewUrls: [...(prev.previewUrls || []), ...previews],
    }));
  };

  const handleRemoveImage = (index) => {
    setFormData((prev) => {
      const updatedUrls = [...(prev.urls || [])];
      const updatedPreviews = [...(prev.previewUrls || [])];

      updatedUrls.splice(index, 1);
      updatedPreviews.splice(index, 1);

      if (updatedUrls.length === 0 && fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      return { ...prev, urls: updatedUrls, previewUrls: updatedPreviews };
    });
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

    //  แนบไฟล์จริง (field name ต้องตรงกับ upload.array("images", 10))
    formData.urls.forEach((file) => {
      formDataToSend.append("images", file);
    });

    //  แนบ images_path
    const imagesPath = formData.urls.map((f) => f.name);
    formDataToSend.append("images_path", JSON.stringify(imagesPath));

    Swal.fire({
      title: "กำลังส่งรายงาน...",
      text: "กรุณารอสักครู่",
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    });

    try {
      let res;
      if (formData.bugId) {
        // เพิ่มรูปเข้า bug ที่มีอยู่แล้ว
        res = await axios.post(
          `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs/${formData.bugId}/images`,
          formDataToSend,
          {
            headers: {
              "Content-Type": "multipart/form-data",
              Authorization: `Bearer ${token}`,
            },
          }
        );
      } else {
        // สร้าง bug ใหม่
        res = await axios.post(
          `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
          formDataToSend,
          {
            headers: {
              "Content-Type": "multipart/form-data",
              Authorization: `Bearer ${token}`,
            },
          }
        );
      }

      Swal.fire({
        icon: "success",
        title: "✅ อัปโหลดสำเร็จ!",
        text: formData.bugId
          ? "เพิ่มรูปภาพเข้าในรายงานสำเร็จ"
          : "สร้างรายงานใหม่สำเร็จ!",
        confirmButtonColor: "#28a745",
        timer: 2000,
        showConfirmButton: false,
      });

      setTimeout(() => handleClose(), 1500);
    } catch (error) {
      console.error("❌ ส่งรายงานไม่สำเร็จ:", error);
      Swal.fire({
        icon: "error",
        title: "❌ ไม่สำเร็จ",
        text: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้งภายหลัง",
        confirmButtonColor: "#d33",
      });
    }
  };

  return (
    <Modal
      show={show}
      onHide={handleClose}
      centered
      backdrop="static"
      size="lg"
    >
      <Modal.Header closeButton>
        <Modal.Title>🐞 รายงานปัญหาการใช้งาน</Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <Form onSubmit={handleSubmit}>
          {/*  หัวข้อ */}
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

          {/*  รายละเอียด */}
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

          {/*  ความเร่งด่วน */}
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

          {/* 📸 แนบรูปภาพ */}
          <Form.Group className="mb-4">
            <Form.Label>แนบภาพหน้าจอ (หลายไฟล์ได้)</Form.Label>
            <div className="d-flex align-items-center gap-2">
              <Button
                variant="outline-primary"
                onClick={() => fileInputRef.current?.click()}
              >
                📁 Choose Files
              </Button>
            </div>

            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              multiple
              onChange={handleFileChange}
              style={{ display: "none" }}
            />

            {/* ✅ แสดง preview */}
            {formData.previewUrls.length > 0 && (
              <div className="mt-3">
                <div className="fw-semibold mb-2">
                  📷 ตัวอย่างภาพ ({formData.previewUrls.length} ไฟล์)
                </div>
                <div
                  className="d-flex flex-wrap gap-2"
                  style={{ maxHeight: "250px" }}
                >
                  {formData.previewUrls.map((preview, index) => (
                    <div
                      key={index}
                      className="position-relative border rounded p-1"
                      style={{ width: "120px", height: "120px" }}
                    >
                      <Image
                        src={preview}
                        alt={`preview-${index}`}
                        thumbnail
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          borderRadius: "6px",
                        }}
                      />
                      <Button
                        size="sm"
                        variant="danger"
                        className="position-absolute top-0 end-0 rounded-circle d-flex align-items-center justify-content-center"
                        style={{
                          width: "24px",
                          height: "24px",
                          fontSize: "14px",
                          padding: 0,
                          transform: "translate(30%, -30%)", 
                          zIndex: 10,
                        }}
                        onClick={() => handleRemoveImage(index)}
                      >
                        ✕
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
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
