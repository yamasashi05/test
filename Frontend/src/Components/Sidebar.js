import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {Collapse } from "react-bootstrap";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";

// --- Import Icons ---
import { GrSettingsOption } from "react-icons/gr";
import { TbReport,TbChartRadar } from "react-icons/tb";
import {
  BsFileSpreadsheetFill,
  BsBoxArrowRight,
  BsMoonStars,
  BsList,
  BsGlobe,
  BsLine,
  BsChevronDown,
  BsFileEarmarkText,
} from "react-icons/bs";
import { MdAttachMoney, MdCalendarMonth} from "react-icons/md";
import { AiOutlineReconciliation, AiOutlineTeam } from "react-icons/ai";
import {
  FaWpforms,
  FaUsersCog,
  FaRegBuilding,
  FaChartPie,
  FaChartBar,
  FaUserFriends,
  FaClipboardList,
  FaRegEdit,
} from "react-icons/fa";

import "./Sidebar.css";

const MySwal = withReactContent(Swal);

// --- Language Strings ---
const lang = {
  th: {
    menu: "เมนู",
    darkMode: "Dark",
    lightMode: "Light",
    toggleLanguage: "English",
    logoutConfirm: "คุณแน่ใจหรือไม่?",
    logoutText: "คุณต้องการออกจากระบบใช่หรือไม่?",
    logoutSuccess: "ออกจากระบบเรียบร้อย",
    logoutButton: "ใช่, ออกจากระบบ",
    cancelButton: "ยกเลิก",
    menuItems: [
      { icon: <TbReport />, label: "รายงานประจำวัน", path: "/my-timesheet" },
      { icon: <BsFileSpreadsheetFill />, label: "การบริหารและการมอบหมายตารางเวลา", path: "/timesheet-dashboard" },
      { icon: <MdAttachMoney />, label: "การเงิน", path: "/:companyId/sme-dashboard" },
      {
        icon: <FaWpforms />,
        label: "การบัญชี",
        isDropdown: true,
        subItems: [
          { icon: <FaRegEdit />, label: "การลงทะเบียน", path: "/registration" },
          { icon: <MdCalendarMonth />, label: "แดชบอร์ดรายเดือน", path: "/dashboardformonth" },
          { icon: <FaChartPie />, label: "แดชบอร์ดรายปี", path: "/dashboard/2024" },
        ],
      },
      { icon: <BsFileEarmarkText />, label: "OCR", path: "/ocr" },
      { icon: <AiOutlineReconciliation />, label: "กระทบยอด", path: "/reconcile" },
      { icon: <BsLine />, label: "ไลน์", path: "/linegroup" },
      {
        icon: <GrSettingsOption />,
        label: "การตั้งค่า",
        isDropdown: true,
        subItems: [
          { icon: <AiOutlineTeam />, label: "การจัดการทีม", path: "/dashboardsme" },
          { icon: <FaRegBuilding />, label: "การจัดการบริษัท", path: "/CRUDSMECompany" },
          { icon: <TbChartRadar />, label: "ผังบัญชี", path: "/ChartOfAccounts" },
          { icon: <FaChartBar />, label: "ผังบัญชีย่อย", path: "/ChartOfAccountSub" },
          { icon: <FaUserFriends />, label: "ลูกค้า", path: "/CustomerCRUD" },
          { icon: <FaClipboardList />, label: "Logs", path: "/logsviewer" },
          { icon: <FaUsersCog />, label: "สิทธิ์ผู้ใช้", path: "/adminpage" },
        ],
      },
      { icon: <BsBoxArrowRight />, label: "ออกจากระบบ" },
    ],
  },
  en: {
    menu: "Menu",
    darkMode: "Dark",
    lightMode: "Light",
    toggleLanguage: "ภาษาไทย",
    logoutConfirm: "Are you sure?",
    logoutText: "Do you want to log out?",
    logoutSuccess: "Logged out successfully",
    logoutButton: "Yes, Log out",
    cancelButton: "Cancel",
    menuItems: [
      { icon: <TbReport />, label: "Daily Report", path: "/my-timesheet" },
      { icon: <BsFileSpreadsheetFill />, label: "Timesheet Admin & Assignment", path: "/timesheet-dashboard" },
      { icon: <MdAttachMoney />, label: "Finance", path: "/:companyId/sme-dashboard" },
      {
        icon: <FaWpforms />,
        label: "Accounting",
        isDropdown: true,
        subItems: [
          { icon: <FaRegEdit />, label: "Registration", path: "/registration" },
          { icon: <MdCalendarMonth />, label: "Monthly Dashboard", path: "/dashboardformonth" },
          { icon: <FaChartPie />, label: "Year Dashboard", path: "/dashboard/2024" },
        ],
      },
      { icon: <BsFileEarmarkText />, label: "OCR", path: "/ocr" },
      { icon: <AiOutlineReconciliation />, label: "Reconcile", path: "/reconcile" },
      { icon: <BsLine />, label: "Line", path: "/linegroup" },
      {
        icon: <GrSettingsOption />,
        label: "Setting",
        isDropdown: true,
        subItems: [
          { icon: <AiOutlineTeam />, label: "Team Management", path: "/dashboardsme" },
          { icon: <FaRegBuilding />, label: "Company Management", path: "/CRUDSMECompany" },
          { icon: <TbChartRadar />, label: "Chart of Accounts", path: "/ChartOfAccounts" },
          { icon: <FaChartBar />, label: "Chart of Account Sub", path: "/ChartOfAccountSub" },
          { icon: <FaUserFriends />, label: "Customer", path: "/CustomerCRUD" },
          { icon: <FaClipboardList />, label: "Logs", path: "/logsviewer" },
          { icon: <FaUsersCog />, label: "Role Permission", path: "/adminpage" },
        ],
      },
      { icon: <BsBoxArrowRight />, label: "Log out" },
    ],
  },
};

export default function Sidebar() {
  const [isCollapsed, setIsCollapsed] = useState(() =>
    JSON.parse(localStorage.getItem("sidebarCollapsed") || "false")
  );
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "th");
  const [darkMode, setDarkMode] = useState(() =>
    JSON.parse(localStorage.getItem("darkMode") || "false")
  );

  const [openDropdown, setOpenDropdown] = useState(null); // tracks which dropdown is open
  const dropdownRef = useRef(null);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const handleLanguageChange = (e) =>
      setLanguage(e.detail || localStorage.getItem("language") || "th");
    const handleStorageChange = (e) => {
      if (e.key === "language") setLanguage(e.newValue || "th");
    };
    window.addEventListener("language-changed", handleLanguageChange);
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("language-changed", handleLanguageChange);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-bs-theme", darkMode ? "dark" : "light");
    localStorage.setItem("darkMode", JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem("sidebarCollapsed", JSON.stringify(isCollapsed));
  }, [isCollapsed]);

  useEffect(() => {
    if (isCollapsed) {
      document.body.classList.add("sidebar-collapsed");
      document.body.classList.remove("sidebar-expanded");
    } else {
      document.body.classList.add("sidebar-expanded");
      document.body.classList.remove("sidebar-collapsed");
    }
    return () => {
      document.body.classList.remove("sidebar-expanded", "sidebar-collapsed");
    };
  }, [isCollapsed]);

  useEffect(() => {
    if (isMobileOpen) {
      document.body.classList.add("sidebar-mobile-open");
    } else {
      document.body.classList.remove("sidebar-mobile-open");
    }
    return () => {
      document.body.classList.remove("sidebar-mobile-open");
    };
  }, [isMobileOpen]);

  const handleLogout = useCallback(() => {
    MySwal.fire({
      title: lang[language].logoutConfirm,
      text: lang[language].logoutText,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: lang[language].logoutButton,
      cancelButtonText: lang[language].cancelButton,
      reverseButtons: true,
    }).then((result) => {
      if (result.isConfirmed) {
        MySwal.fire({
          toast: true,
          position: "top-end",
          icon: "success",
          title: lang[language].logoutSuccess,
          showConfirmButton: false,
          timer: 2000,
        });
        navigate("/logout");
      }
    });
  }, [language, navigate]);

  const toggleLanguage = () => {
    const newLang = language === "th" ? "en" : "th";
    setLanguage(newLang);
    localStorage.setItem("language", newLang);
    window.dispatchEvent(new CustomEvent("language-changed", { detail: newLang }));
  };

  const { navItems, logoutItem } = useMemo(() => {
    const allItems = lang[language].menuItems;
    const logoutLabel = allItems[allItems.length - 1].label;
    const nav = allItems.filter((item) => item.label !== logoutLabel);
    const logout = {
      ...allItems.find((item) => item.label === logoutLabel),
      onClick: handleLogout,
    };
    return { navItems: nav, logoutItem: logout };
  }, [language, handleLogout]);

  const isActive = (path) => path && location.pathname === path;
  const isDropdownActive = (subItems = []) => subItems.some((item) => isActive(item.path));

  const handleNavigate = (path) => {
    if (path) {
      navigate(path);
      setIsMobileOpen(false);
      setOpenDropdown(null);
    }
  };

  return (
    <>
      <button
        type="button"
        className="mobile-sidebar-toggle"
        onClick={() => setIsMobileOpen(true)}
        aria-label="Open sidebar"
      >
        <BsList size={24} />
      </button>

      <div
        className={`sidebar-backdrop ${isMobileOpen ? "show" : ""}`}
        onClick={() => setIsMobileOpen(false)}
      />

      <nav
        className={`gemini-sidebar ${isCollapsed ? "collapsed" : ""} ${
          isMobileOpen ? "open" : ""
        }`}
        ref={dropdownRef}
      >
        <div className="sidebar-header">
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label="Toggle sidebar"
          >
            <BsList />
          </button>
        </div>

        <div className="sidebar-menu-wrapper">
          <ul className="sidebar-menu">
            {navItems.map((item, idx) =>
              item.isDropdown ? (
                <li key={idx} className="dropdown-item">
                  <button
                    type="button"
                    className={`menu-item w-100 ${
                      isDropdownActive(item.subItems) ? "active" : ""
                    }`}
                    onClick={() =>
                      setOpenDropdown((prev) =>
                        prev === item.label ? null : item.label
                      )
                    }
                    title={isCollapsed ? item.label : undefined}
                  >
                    <span className="menu-icon">{item.icon}</span>
                    <span className="menu-label">{item.label}</span>
                    <span
                      className={`menu-chevron ${
                        openDropdown === item.label ? "open" : ""
                      }`}
                    >
                      <BsChevronDown />
                    </span>
                  </button>

                  {/* Expanded Mode */}
                  <Collapse in={openDropdown === item.label && !isCollapsed}>
                    <ul className="sidebar-submenu">
                      {item.subItems.map((subItem, subIdx) => (
                        <li key={subIdx}>
                          <button
                            type="button"
                            className={`menu-item w-100 ${
                              isActive(subItem.path) ? "active" : ""
                            }`}
                            onClick={() => handleNavigate(subItem.path)}
                          >
                            <span className="menu-icon">{subItem.icon}</span>
                            <span className="menu-label">{subItem.label}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Collapse>

                  {/* Collapsed Mode */}
                  {isCollapsed && openDropdown === item.label && (
                    <ul className="sidebar-submenu floating-submenu">
                      {item.subItems.map((subItem, subIdx) => (
                        <li key={subIdx}>
                          <button
                            type="button"
                            className={`menu-item w-100 ${
                              isActive(subItem.path) ? "active" : ""
                            }`}
                            onClick={() => handleNavigate(subItem.path)}
                          >
                            <span className="menu-icon">{subItem.icon}</span>
                            <span className="menu-label">{subItem.label}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ) : (
                <li key={idx}>
                  <button
                    type="button"
                    className={`menu-item ${isActive(item.path) ? "active" : ""}`}
                    onClick={() => handleNavigate(item.path)}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <span className="menu-icon">{item.icon}</span>
                    <span className="menu-label">{item.label}</span>
                  </button>
                </li>
              )
            )}
          </ul>
        </div>

        <div className="sidebar-footer">
          <ul className="sidebar-menu">
            <li>
              <button
                type="button"
                className="menu-item"
                onClick={toggleLanguage}
                title={isCollapsed ? lang[language].toggleLanguage : undefined}
              >
                <span className="menu-icon">
                  <BsGlobe />
                </span>
                <span className="menu-label">{lang[language].toggleLanguage}</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className="menu-item"
                onClick={() => setDarkMode((v) => !v)}
                title={
                  isCollapsed
                    ? darkMode
                      ? lang[language].lightMode
                      : lang[language].darkMode
                    : undefined
                }
              >
                <span className="menu-icon">
                  <BsMoonStars />
                </span>
                <span className="menu-label">
                  {darkMode ? lang[language].lightMode : lang[language].darkMode}
                </span>
              </button>
            </li>
            {logoutItem && (
              <li>
                <button
                  type="button"
                  className="menu-item"
                  onClick={logoutItem.onClick}
                  title={isCollapsed ? logoutItem.label : undefined}
                >
                  <span className="menu-icon">{logoutItem.icon}</span>
                  <span className="menu-label">{logoutItem.label}</span>
                </button>
              </li>
            )}
          </ul>
        </div>
      </nav>
    </>
  );
}