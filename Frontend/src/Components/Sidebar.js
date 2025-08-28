import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Modal, Button, Row, Col } from "react-bootstrap";  
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import {
  BsFileEarmarkBarGraph,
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
  BsGlobe,
  BsMicrosoftTeams,
  BsLine
} from "react-icons/bs";
import { FaWpforms } from "react-icons/fa";
import { IoTime } from "react-icons/io5";
import { RiTeamFill } from "react-icons/ri";
import { MdDashboardCustomize } from "react-icons/md";
import { FaCalendarDays } from "react-icons/fa6";
import "./Sidebar.css";

const MySwal = withReactContent(Swal);

// Language strings
const lang = {
  th: {
    menu: "เมนู",
    darkMode: "Dark",
    lightMode: "Light",
    logoutConfirm: "คุณแน่ใจหรือไม่?",
    logoutText: "คุณต้องการออกจากระบบใช่หรือไม่?",
    logoutSuccess: "ออกจากระบบเรียบร้อย",
    logoutButton: "ใช่, ออกจากระบบ",
    cancelButton: "ยกเลิก",
    menuItems: [
      { icon: <FaCalendarDays/>, label: "แดชบอร์ด ", path: "/dashboard/:year" },
      { icon: <FaWpforms />, label: "ภาษีรายเดือน", path: "/dashboardformonth" },
      { icon: <BsFileEarmarkText />, label: "OCR", path: "/ocr" },
      { icon: <BsFileEarmarkBarGraph />, label: "การเงิน", path: "/:companyId/sme-dashboard" },
      { icon: <BsClipboardData />, label: "กระทบยอด", path: "/reconcile" },
      { icon: <BsFileText />, label: "รายงาน", path: "/my-timesheet" },
      { icon: <BsBarChart />, label: "รายงานแดชบอร์ด", path: "/timesheet-dashboard" },
      { icon: <BsMicrosoftTeams />, label: "การจัดการทีม", path: "/team-management" },
      { icon: <MdDashboardCustomize/>, label: "แดชบอร์ดทีม", path: "/teams/dashboardt" },
      { icon: <RiTeamFill/>, label: "แดชบอร์ด SME", path: "/dashboardsme" },
      { icon: <BsShieldLock />, label: "การอนุญาตบทบาท", path: "/adminpage" },
      { icon: <IoTime />, label: "บันทึก", path: "/logsviewer" },
      { icon: <BsLine />, label: "ไลน์", path: "/linegroup" },
      { icon: <BsPersonCircle />, label: "ผู้ใช้งาน", path: "/users" },
      { icon: <BsBell />, label: "แจ้งเตือน", path: "/notifications" },
      { icon: <BsBoxArrowRight />, label: "ออกจากระบบ" },
    ]
  },
  en: {
    menu: "Menu",
    darkMode: "Dark",
    lightMode: "Light",
    logoutConfirm: "Are you sure?",
    logoutText: "Do you want to log out?",
    logoutSuccess: "Logged out successfully",
    logoutButton: "Yes, Log out",
    cancelButton: "Cancel",
    menuItems: [
      { icon: <FaCalendarDays/>, label: "Dashboard ", path: "/dashboard/:year" },
      { icon: <FaWpforms/>, label: "TaxMonthly", path: "/dashboardformonth" },
      { icon: <BsFileEarmarkText />, label: "OCR", path: "/ocr" },
      { icon: <BsFileEarmarkBarGraph/>, label: "Finance", path: "/:companyId/sme-dashboard" },
      { icon: <BsClipboardData />, label: "Reconcile", path: "/reconcile" },
      { icon: <BsFileText />, label: "Report", path: "/my-timesheet" },
      { icon: <BsBarChart />, label: "Dashboard Report", path: "/timesheet-dashboard" },
      { icon: <BsMicrosoftTeams />, label: "Team Management", path: "/team-management" },
      { icon: <MdDashboardCustomize/>, label: "Team Dashboard", path: "/teams/dashboardt" },
      { icon: <RiTeamFill/>, label: "Dashboard SME", path: "/dashboardsme" },
      { icon: <BsShieldLock />, label: "Role Permission", path: "/adminpage" },
      { icon: <IoTime />, label: "Logs", path: "/logsviewer" },
      { icon: <BsLine />, label: "Line", path: "/linegroup" },
      { icon: <BsPersonCircle />, label: "Users", path: "/users" },
      { icon: <BsBell />, label: "Notifications", path: "/notifications" },
      { icon: <BsBoxArrowRight />, label: "Log out" },
    ]
  }
};

export default function Sidebar() {
  const [show, setShow] = useState(false);
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "th");
  
  // keep Sidebar in sync when other components change language
  useEffect(() => {
    const onLangChange = (e) => {
      const newLang = (e && e.detail) || localStorage.getItem("language") || "th";
      setLanguage(newLang);
    };
    const onStorage = (e) => {
      if (e.key === "language") setLanguage(e.newValue || "th");
    };
    window.addEventListener("language-changed", onLangChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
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
      title: lang[language].logoutConfirm,
      text: lang[language].logoutText,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: lang[language].logoutButton,
      cancelButtonText: lang[language].cancelButton,
      reverseButtons: true,
      showClass: { popup: "animate__animated animate__fadeInDown" },
      hideClass: { popup: "animate__animated animate__fadeOutUp" },
    }).then((result) => {
      if (result.isConfirmed) {
        MySwal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: lang[language].logoutSuccess,
          showConfirmButton: false,
          timer: 2000,
          timerProgressBar: true,
        });
        navigate("/logout");
      }
    });
  };

  const toggleLanguage = () => {
    const newLang = language === "th" ? "en" : "th";
    setLanguage(newLang);
    localStorage.setItem("language", newLang);
    // notify other components in same window to update language immediately
    try { window.dispatchEvent(new CustomEvent('language-changed', { detail: newLang })); } catch (e) {}
  };

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-bs-theme",
      darkMode ? "dark" : "light"
    );
    localStorage.setItem("darkMode", JSON.stringify(darkMode));
  }, [darkMode]);

  const menuItems = useMemo(
    () => lang[language].menuItems.map(item => ({
      ...item,
      onClick: item.label === lang[language].menuItems[lang[language].menuItems.length - 1].label ? handleLogout : undefined
    })),
    [language]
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
      <button
        type="button"
        className="btn btn-primary btn-circle shadow position-fixed top-0 start-0 m-3 z-3"
        onClick={handleShow}
        aria-label="เปิดเมนู"
      >
        <BsList size={22} />
      </button>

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
            <h5 className="mb-0 fw-semibold">{lang[language].menu}</h5>
            <div className="d-flex align-items-center">
              <Button
                variant="link"
                className="p-0 me-3 text-decoration-none"
                onClick={toggleLanguage}
              >
                <BsGlobe className="me-1" />
                {language === "th" ? "TH" : "EN"}
              </Button>
              <Button
                variant={darkMode ? "outline-light" : "outline-dark"}
                size="sm"
                className="rounded-pill px-3"
                onClick={() => setDarkMode((v) => !v)}
              >
                <BsMoonStars className="me-2" />
                {darkMode ? lang[language].lightMode : lang[language].darkMode}
              </Button>
            </div>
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