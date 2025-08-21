import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Modal, Button, Row, Col } from "react-bootstrap";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import {
  BsHouseDoor,
  BsFileEarmarkText,
  BsPersonCircle,
  BsBell,
  BsBoxArrowRight,
  BsShieldLock,
  BsClipboardData,
  BsMoonStars,
  BsList,
  BsFileText,
  BsBarChart,
  BsSend
} from "react-icons/bs";
import "./Sidebar.css";

const MySwal = withReactContent(Swal);

export default function Sidebar() {
  const [show, setShow] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem("darkMode");
    return saved ? JSON.parse(saved) : false;
  });

  const navigate = useNavigate();
  const location = useLocation();

  const handleClose = () => setShow(false);
  const handleShow = () => setShow(true);

  const handleLogout = () => {
    MySwal.fire({
      title: "คุณแน่ใจหรือไม่?",
      text: "คุณต้องการออกจากระบบใช่หรือไม่?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ใช่, ออกจากระบบ",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true,
      showClass: { popup: "animate__animated animate__fadeInDown" },
      hideClass: { popup: "animate__animated animate__fadeOutUp" },
    }).then((result) => {
      if (result.isConfirmed) {
        MySwal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: "ออกจากระบบเรียบร้อย",
          showConfirmButton: false,
          timer: 2000,
          timerProgressBar: true,
        });
        navigate("/login");
      }
    });
  };

  // ใช้ data-bs-theme ให้ธีมของ Bootstrap เปลี่ยนทั้งชุดอัตโนมัติ
  useEffect(() => {
    document.documentElement.setAttribute(
      "data-bs-theme",
      darkMode ? "dark" : "light"
    );
    localStorage.setItem("darkMode", JSON.stringify(darkMode));
  }, [darkMode]);

  const menuItems = useMemo(
    () => [
      { icon: <BsHouseDoor />, label: "หน้าแรก", path: "/" },
      { icon: <BsFileEarmarkText />, label: "OCR", path: "/ocr" },
      { icon: <BsPersonCircle />, label: "ผู้ใช้งาน", path: "/users" },
      { icon: <BsBell />, label: "แจ้งเตือน", path: "/notifications" },
      { icon: <BsShieldLock />, label: "Role Permission", path: "/adminpage" },
      { icon: <BsClipboardData />, label: "Reconcile", path: "/reconcile" },
      { icon: <BsBarChart />, label: "Report-Dashboard", path: "/timesheet-dashboard" },
      { icon: <BsFileText />, label: "Report", path: "/my-timesheet" },
      { icon: <BsClipboardData />, label: "Finance", path: "/teams/dashboardt" },
      { icon: <BsSend />, label: "LINE Group Sender", path: "/line-group" },
      { icon: <BsBoxArrowRight />, label: "ออกจากระบบ", onClick: handleLogout },
    ],
    [darkMode]
  );

  const handleClick = (item) => {
    if (item.onClick) item.onClick();
    else if (item.path) navigate(item.path);
    handleClose();
  };

  const isActive = (path) =>
    path && (location.pathname === path || location.pathname.startsWith(path));

  return (
    <>
      {/* ปุ่มเปิดเมนู (FAB) */}
      <button
        type="button"
        className="btn btn-primary btn-circle shadow position-fixed top-0 start-0 m-3 z-3"
        onClick={handleShow}
        aria-label="เปิดเมนู"
      >
        <BsList size={22} />
      </button>

      {/* Modal เมนู */}
      <Modal
        show={show}
        onHide={handleClose}
        centered
        size="lg"
        fullscreen="md-down"
        contentClassName="rounded-4 shadow-lg border-0"
      >
        <Modal.Header closeButton className="border-0 pb-0">
          <div className="w-100 d-flex align-items-center justify-content-between">
            <h5 className="mb-0 fw-semibold">เมนู</h5>
            <Button
              variant={darkMode ? "outline-light" : "outline-dark"}
              size="sm"
              className="rounded-pill px-3"
              onClick={() => setDarkMode((v) => !v)}
            >
              <BsMoonStars className="me-2" />
              {darkMode ? "Light" : "Dark"}
            </Button>
          </div>
        </Modal.Header>

        <Modal.Body className="pt-3">
          <Row className="g-3">
            {menuItems.map((item, idx) => (
              <Col key={idx} xs={6} sm={4} md={3} lg={3}>
                <button
                  type="button"
                  onClick={() => handleClick(item)}
                  className={
                    "menu-card w-100 text-center p-3 rounded-4 border bg-body " +
                    (isActive(item.path) ? "menu-card-active" : "")
                  }
                >
                  <div className="menu-icon mx-auto mb-2">
                    {/* ขนาดไอคอนคุมด้วย CSS ให้เท่ากันทุกอัน */}
                    {item.icon}
                  </div>
                  <div className="small text-truncate">{item.label}</div>
                </button>
              </Col>
            ))}
          </Row>
        </Modal.Body>
      </Modal>
    </>
  );
}
