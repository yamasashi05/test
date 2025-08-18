import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, Button, Row, Col } from 'react-bootstrap';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import {
  BsHouseDoor, BsFileEarmarkText, BsPersonCircle,
  BsBell, BsBoxArrowRight, BsShieldLock, BsClipboardData, BsMoonStars
} from 'react-icons/bs';

const MySwal = withReactContent(Swal);

export default function Sidebar() {
  const [show, setShow] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('darkMode') === 'true';
  });

  const navigate = useNavigate();

  const handleClose = () => setShow(false);
  const handleShow = () => setShow(true);

  const handleLogout = () => {
    MySwal.fire({
      title: 'คุณแน่ใจหรือไม่?',
      text: 'คุณต้องการออกจากระบบใช่หรือไม่?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ใช่, ออกจากระบบ',
      cancelButtonText: 'ยกเลิก',
      reverseButtons: true,
      showClass: { popup: 'animate__animated animate__fadeInDown' },
      hideClass: { popup: 'animate__animated animate__fadeOutUp' }
    }).then(result => {
      if (result.isConfirmed) {
        MySwal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: 'ออกจากระบบเรียบร้อย',
          showConfirmButton: false,
          timer: 2000,
          timerProgressBar: true,
        });
        navigate('/logout');
      }
    });
  };

  useEffect(() => {
    document.body.classList.toggle('dark-mode', darkMode);
    localStorage.setItem('darkMode', darkMode);
  }, [darkMode]);

  const menuItems = [
    { icon: <BsHouseDoor size={40} />, label: 'หน้าแรก', path: '/' },
    { icon: <BsFileEarmarkText size={40} />, label: 'OCR', path: '/ocr' },
    { icon: <BsPersonCircle size={40} />, label: 'ผู้ใช้งาน', path: '/users' },
    { icon: <BsBell size={40} />, label: 'แจ้งเตือน', path: '/notifications' },
    { icon: <BsShieldLock size={40} />, label: 'Role Permission', path: '/adminpage' },
    { icon: <BsClipboardData size={40} />, label: 'Reconcile', path: '/reconcile' },
    {
      icon: <BsMoonStars size={40} />,
      label: darkMode ? '☀️ Light Mode' : '🌙 Dark Mode',
      onClick: () => setDarkMode(prev => !prev)
    },
    { icon: <BsClipboardData size={40} />, label: 'Finance', path: '/teams/dashboardt' },
    { icon: <BsBoxArrowRight size={40} />, label: 'ออกจากระบบ', onClick: handleLogout },
  ];

  const handleClick = (item) => {
    if (item.onClick) {
      item.onClick();
    } else {
      navigate(item.path);
    }
    handleClose();
  };

  return (
    <>
      {/* ปุ่ม ☰ */}
      <div className="position-fixed top-0 start-0 m-3 z-3">
        <Button variant="primary" onClick={handleShow}>
          <i className="bi bi-list"></i>
        </Button>
      </div>

      {/* Modal เมนู */}
      <Modal show={show} onHide={handleClose} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>เมนู</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="text-center">
            {menuItems.map((item, index) => (
              <Col key={index} xs={6} sm={4} md={3} lg={2} className="mb-4">
                <div
                  className="p-3 border rounded shadow-sm bg-light menu-hover"
                  style={{
                    cursor: 'pointer',
                    transition: 'all 0.2s ease-in-out',
                  }}
                  onClick={() => handleClick(item)}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.backgroundColor = '#e9f5ff')
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.backgroundColor = '#f8f9fa')
                  }
                >
                  <div className="mb-2 text-primary">{item.icon}</div>
                  <div style={{ fontSize: '0.9rem' }}>{item.label}</div>
                </div>
              </Col>
            ))}
          </Row>
        </Modal.Body>
      </Modal>
    </>
  );
}
