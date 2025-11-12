import { useState, useEffect, useRef, useMemo } from "react";
import { Button, Form, Image, Card, Container } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";

const ReportBugPage = () => {
  const fileInputRef = useRef(null);
  const [userId, setUserId] = useState(null);
  const [language, setLanguage] = useState(
    () => localStorage.getItem("language") || "th"
  );
  const [formData, setFormData] = useState({
    description: "",
    status_code: "0",
    priority: "",
    urls: [],
    previewUrls: [],
  });

  const token = localStorage.getItem("token");
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit(e);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [formData]);

  const STR = useMemo(
    () => ({
      th: {
        title: "🐞 รายงานปัญหาการใช้งาน",
        desc: "รายละเอียดของบั๊ก",
        urgency: "ความเร่งด่วน",
        normal: "ปกติ",
        urgent: "รีบแก้ไข",
        attach: "แนบภาพหน้าจอ (หลายไฟล์ได้)",
        choose: "📁 เลือกไฟล์",
        preview: "📷 ตัวอย่างภาพ",
        cancel: "ยกเลิก",
        submit: "ส่งรายงาน",
        uploading: "กำลังส่งรายงาน...",
        wait: "กรุณารอสักครู่",
        successTitle: "✅ อัปโหลดสำเร็จ!",
        successText: "สร้างรายงานใหม่สำเร็จ!",
        errorTitle: "❌ ไม่สำเร็จ",
        errorText: "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้งภายหลัง",
        warningTitle: "⚠️ กรุณากรอกข้อมูลให้ครบ",
        warningText: "โปรดระบุหัวข้อและรายละเอียดก่อนส่งรายงาน",
        placeholders: {
          service: "เช่น ระบบจัดการพนักงาน",
          desc: "อธิบายปัญหาที่พบ...",
        },
      },
      en: {
        title: "🐞 Report a Bug",
        desc: "Bug Details",
        urgency: "Priority",
        normal: "Normal",
        urgent: "Urgent",
        attach: "Attach Screenshots (Multiple allowed)",
        choose: "📁 Choose Files",
        preview: "📷 Preview",
        cancel: "Cancel",
        submit: "Submit",
        uploading: "Submitting report...",
        wait: "Please wait",
        successTitle: "✅ Uploaded Successfully!",
        successText: "New bug report created successfully!",
        errorTitle: "❌ Failed",
        errorText: "An error occurred. Please try again later.",
        warningTitle: "⚠️ Please complete all fields",
        warningText: "You must fill in both the title and description.",
        placeholders: {
          service: "e.g. Employee Management System",
          desc: "Describe the issue you encountered...",
        },
      },
    }),
    []
  );

  useEffect(() => {
    const onLangEvt = (e) =>
      setLanguage(e.detail || localStorage.getItem("language") || "th");
    const onStorage = (e) => {
      if (e.key === "language") setLanguage(e.newValue || "th");
    };
    window.addEventListener("language-changed", onLangEvt);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangEvt);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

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

  useEffect(() => {
    if (fileInputRef.current) fileInputRef.current.value = "";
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
      if (updatedUrls.length === 0 && fileInputRef.current)
        fileInputRef.current.value = "";
      return { ...prev, urls: updatedUrls, previewUrls: updatedPreviews };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const formDataToSend = new FormData();
    formDataToSend.append("description", formData.description);
    formDataToSend.append("status_code", formData.status_code);
    formDataToSend.append("priority", formData.priority);
    formDataToSend.append("report_type", "manual");
    if (userId) formDataToSend.append("user_id", userId);

    formData.urls.forEach((file) => {
      formDataToSend.append("images", file);
    });

    const imagesPath = formData.urls.map((f) => f.name);
    formDataToSend.append("images_path", JSON.stringify(imagesPath));

    Swal.fire({
      title: STR[language].uploading,
      text: STR[language].wait,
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

      await Swal.fire({
        icon: "success",
        title: STR[language].successTitle,
        text: STR[language].successText,
        timer: 1500,
        showConfirmButton: false,
      });

      if (window.history.length > 1) {
        navigate(-1);
      } else {
        navigate("/");
      }
    } catch (error) {
      console.error("❌ ส่งรายงานไม่สำเร็จ:", error);
      Swal.fire({
        icon: "error",
        title: STR[language].errorTitle,
        text: STR[language].errorText,
        confirmButtonColor: "#d33",
      });
    }
  };

  const handlePasteImage = (event) => {
    const items = event.clipboardData.items;
    const imageFiles = [];

    for (const item of items) {
      if (item.type.indexOf("image") !== -1) {
        const file = item.getAsFile();
        imageFiles.push(file);
      }
    }

    if (imageFiles.length > 0) {
      const previews = imageFiles.map((file) => URL.createObjectURL(file));

      setFormData((prev) => ({
        ...prev,
        urls: [...(prev.urls || []), ...imageFiles],
        previewUrls: [...(prev.previewUrls || []), ...previews],
      }));

      Swal.fire({
        icon: "success",
        title: "📸 แทรกรูปจากคลิปบอร์ดแล้ว!",
        text: `${imageFiles.length} ไฟล์ถูกเพิ่มเรียบร้อย`,
        timer: 1200,
        showConfirmButton: false,
      });
    }
  };

  return (
    <Container className="py-4 mt-5">
      <Card className="shadow-lg mx-auto" style={{ maxWidth: "720px" }}>
        <Card.Body>
          <h4 className="text-center mb-4">{STR[language].title}</h4>

          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3">
              <Form.Label>{STR[language].desc}</Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                name="description"
                value={formData.description}
                onChange={handleChange}
                onPaste={handlePasteImage}
                placeholder={STR[language].placeholders.desc}
                required
              />
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>{STR[language].urgency}</Form.Label>
              <Form.Select
                name="priority"
                value={formData.priority}
                onChange={handleChange}
              >
                <option value="normal">{STR[language].normal}</option>
                <option value="urgent">{STR[language].urgent}</option>
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-4">
              <Form.Label>{STR[language].attach}</Form.Label>
              <div className="d-flex align-items-center gap-2">
                <Button
                  variant="outline-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {STR[language].choose}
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

              {formData.previewUrls.length > 0 && (
                <div className="mt-3">
                  <div className="fw-semibold mb-2">
                    {STR[language].preview} ({formData.previewUrls.length} ไฟล์)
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
              <Button variant="secondary" onClick={() => navigate(-1)}>
                {STR[language].cancel}
              </Button>
              <Button type="submit" className="ms-2">
                {STR[language].submit}
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default ReportBugPage;
