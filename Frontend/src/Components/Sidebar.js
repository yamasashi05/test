import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
  useLayoutEffect,
} from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Collapse } from "react-bootstrap";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import { FaUserGraduate } from "react-icons/fa";
import axios from "axios";

// --- Import Icons ---
import { GrSettingsOption } from "react-icons/gr";
import { TbReport, TbChartRadar, TbContract } from "react-icons/tb";
import {
  BsFileSpreadsheetFill,
  BsBoxArrowRight,
  BsMoonStars,
  BsList,
  BsGlobe,
  BsLine,
  BsChevronDown,
  BsFileEarmarkText,
  BsSun,
  BsX,
} from "react-icons/bs";
import { MdAttachMoney, MdCalendarMonth } from "react-icons/md";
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
  FaRobot,
  FaUserEdit,
  FaUserShield,
  FaBug,
} from "react-icons/fa";
import { FaScrewdriverWrench } from "react-icons/fa6";
import { GiBugleCall } from "react-icons/gi";

import "./Sidebar.css";
import SettingsSideNav from "../Setting/SettingsSideNav";
import api from "../api";
import { isPathAllowedForRole } from "./accessControl";

const MySwal = withReactContent(Swal);
const API_BASE = process.env.REACT_APP_API_URL || "";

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
      {
        icon: <BsFileSpreadsheetFill />,
        label: "การบริหารและการมอบหมายตารางเวลา",
        path: "/timesheet-dashboard",
      },
      {
        icon: <MdAttachMoney />,
        label: "การเงิน",
        path: "/:companyId/sme-dashboard",
      },
      {
        icon: <FaWpforms />,
        label: "การบัญชี",
        isDropdown: true,
        subItems: [
          { icon: <FaRegEdit />, label: "การลงทะเบียน", path: "/registration" },
          {
            icon: <MdCalendarMonth />,
            label: "แดชบอร์ดรายเดือน",
            path: "/dashboardformonth",
          },
          {
            icon: <FaChartPie />,
            label: "ปีงบประมาณ",
            path: "/dashboard/2024",
          },
        ],
      },
      { icon: <BsFileEarmarkText />, label: "OCR", path: "/ocr" },
      {
        icon: <AiOutlineReconciliation />,
        label: "กระทบยอด",
        path: "/reconcile",
      },
      { icon: <BsLine />, label: "ไลน์", path: "/linegroup" },
      { icon: <FaRobot />, label: "ผู้ช่วย AI", action: "open-ai" },
      { icon: <FaUserGraduate />, label: "นักศึกษาฝึกงาน", path: "/intern-dashboard" },
      {
        icon: <FaBug />,
        label: "แจ้งปัญหา",
        isDropdown: true,
        subItems: [
          {
            icon: <GiBugleCall />,
            label: "แจ้งปัญหาการใช้งาน",
            path: "/reportbug",
          },
          {
            icon: <FaScrewdriverWrench />,
            label: "แดชบอร์ดระบบแจ้งปัญหา",
            path: "/bugtracking",
          },
        ],
      },
      {
        icon: <FaBug />,
        label: "แจ้งปัญหา",
        isDropdown: true,
        subItems: [
          {
            icon: <GiBugleCall />,
            label: "แจ้งปัญหาการใช้งาน",
            path: "/reportbug",
          },
          {
            icon: <FaScrewdriverWrench />,
            label: "แดชบอร์ดระบบแจ้งปัญหา",
            path: "/bugtracking",
          },
        ],
      },
      {
        icon: <GrSettingsOption />,
        label: "การตั้งค่า",
        isDropdown: true,
        subItems: [
          { icon: <FaUserEdit />, label: "โปรไฟล์ผู้ใช้", path: "/user-profile" },
          { icon: <TbContract />, label: "สัญญาการบริการ", path: "/service-contract" },
          { icon: <AiOutlineTeam />, label: "การจัดการทีม", path: "/team-management" },
          { icon: <FaRegBuilding />, label: "การจัดการบริษัท", path: "/CRUDSMECompany" },
          { icon: <TbChartRadar />, label: "ผังบัญชี", path: "/ChartOfAccounts" },
          { icon: <FaChartBar />, label: "ผังบัญชีย่อย", path: "/ChartOfAccountSub" },
          { icon: <FaUserFriends />, label: "ลูกค้า", path: "/CustomerCRUD" },
          { icon: <FaClipboardList />, label: "Logs", path: "/logsviewer" },
          { icon: <FaUserShield />, label: "Intern Access", path: "/intern-access" },
          { icon: <FaUsersCog />, label: "สิทธิ์ผู้ใช้", path: "/manage-users" },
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
      {
        icon: <BsFileSpreadsheetFill />,
        label: "Timesheet Admin & Assignment",
        path: "/timesheet-dashboard",
      },
      {
        icon: <MdAttachMoney />,
        label: "Finance",
        path: "/:companyId/sme-dashboard",
      },
      {
        icon: <FaWpforms />,
        label: "Accounting",
        isDropdown: true,
        subItems: [
          { icon: <FaRegEdit />, label: "Registration", path: "/registration" },
          {
            icon: <MdCalendarMonth />,
            label: "Monthly Dashboard",
            path: "/dashboardformonth",
          },
          {
            icon: <FaChartPie />,
            label: "Finance Year",
            path: "/dashboard/2024",
          },
        ],
      },
      { icon: <BsFileEarmarkText />, label: "OCR", path: "/ocr" },
      {
        icon: <AiOutlineReconciliation />,
        label: "Reconcile",
        path: "/reconcile",
      },
      { icon: <BsLine />, label: "Line", path: "/linegroup" },
      { icon: <FaRobot />, label: "AI Assistant", action: "open-ai" },
      { icon: <FaUserGraduate />, label: "Intern", path: "/intern-dashboard" },
      {
        icon: <FaBug />,
        label: "Bug Tracking",
        isDropdown: true,
        subItems: [
          { icon: <GiBugleCall />, label: "Report Bug", path: "/reportbug" },
          {
            icon: <FaScrewdriverWrench />,
            label: "Bug Dashboard",
            path: "/bugtracking",
          },
        ],
      },
      {
        icon: <FaBug />,
        label: "Bug Tracking",
        isDropdown: true,
        subItems: [
          { icon: <GiBugleCall />, label: "Report Bug", path: "/reportbug" },
          {
            icon: <FaScrewdriverWrench />,
            label: "Bug Dashboard",
            path: "/bugtracking",
          },
        ],
      },
      {
        icon: <GrSettingsOption />,
        label: "Setting",
        isDropdown: true,
        subItems: [
          { icon: <FaUserEdit />, label: "User Profile", path: "/user-profile" },
          { icon: <TbContract />, label: "Service Contract", path: "/service-contract" },
          { icon: <AiOutlineTeam />, label: "Team Management", path: "/team-management" },
          { icon: <FaRegBuilding />, label: "Company Management", path: "/CRUDSMECompany" },
          { icon: <TbChartRadar />, label: "Chart of Accounts", path: "/ChartOfAccounts" },
          { icon: <FaChartBar />, label: "Chart of Account Sub", path: "/ChartOfAccountSub" },
          { icon: <FaUserFriends />, label: "Customer", path: "/CustomerCRUD" },
          { icon: <FaClipboardList />, label: "Logs", path: "/logsviewer" },
          { icon: <FaUserShield />, label: "Intern Access", path: "/intern-access" },
          { icon: <FaUsersCog />, label: "Role Permission", path: "/manage-users" },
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
  const [settingsNavOpen, setSettingsNavOpen] = useState(false);
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "th");
  const [darkMode, setDarkMode] = useState(() =>
    JSON.parse(localStorage.getItem("darkMode") || "false")
  );

  const [bugCount, setBugCount] = useState(
  () => Number(localStorage.getItem("bugCount")) || 0
);

  const [openDropdown, setOpenDropdown] = useState(
    () => localStorage.getItem("openDropdown") || null
  ); // tracks which dropdown is open
  const [profileOpen, setProfileOpen] = useState(false); // profile panel open state
  const dropdownRef = useRef(null);
  const dropdownButtonRefs = useRef({});
  const floatingMenuRef = useRef(null);
  const [floatingMenuStyles, setFloatingMenuStyles] = useState(null);
  const mobileToggleRef = useRef(null);
  const navId = "primary-sidebar-navigation";
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [pendingIntern, setPendingIntern] = useState(0);

  const navigate = useNavigate();
  const location = useLocation();


  useEffect(() => {
    const fetchPendingIntern = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/internship-applicants`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        const data = res.data || [];

        const pending = data.filter(i =>
          !i.status ||
          i.status === "pending" ||
          i.status === "รอดำเนินการ"
        ).length;

        setPendingIntern(pending);

      } catch (err) {
        console.error("❌ Error fetching pending intern count:", err);
      }
    };

    fetchPendingIntern(); // ดึงทันทีตอนโหลดหน้า

    const interval = setInterval(fetchPendingIntern, 30000); // ดึงซ้ำทุก 30 วินาที
    return () => clearInterval(interval);

  }, []);

  useEffect(() => {
    // รับ event จากหน้าอื่น
    const handleUpdate = () => {
      const count = Number(localStorage.getItem("bugCount")) || 0;
      setBugCount(count);
    };

    // โหลดค่าเริ่มต้นตอนเปิดหน้า
    handleUpdate();

    // ฟัง event bugCountUpdated
    window.addEventListener("bugCountUpdated", handleUpdate);

    return () => window.removeEventListener("bugCountUpdated", handleUpdate);
  }, []);

  useEffect(() => {
    const fetchBugCount = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/bug-tracking/stats/summary`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        const byProgress = res.data?.by_progress || {};
        const open = Number(byProgress.open || 0);
        const inProgress = Number(byProgress.in_progress || 0);

        const totalUnresolved = open + inProgress;


        localStorage.setItem("bugCount", totalUnresolved);

        window.dispatchEvent(new Event("bugCountUpdated"));
      } catch (err) {
        console.error("❌ Error fetching bug count:", err);
      }
    };


    fetchBugCount();

    // ตั้ง interval ทุก 30 วินาที (อัปเดตอัตโนมัติ)
    const interval = setInterval(fetchBugCount, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
  // รับ event จากหน้าอื่น
  const handleUpdate = () => {
    const count = Number(localStorage.getItem("bugCount")) || 0;
    setBugCount(count);
  };

  // โหลดค่าเริ่มต้นตอนเปิดหน้า
  handleUpdate();

  // ฟัง event bugCountUpdated
  window.addEventListener("bugCountUpdated", handleUpdate);

  return () => window.removeEventListener("bugCountUpdated", handleUpdate);
}, []);

useEffect(() => {
  const fetchBugCount = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/stats/summary`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const byProgress = res.data?.by_progress || {};
      const open = Number(byProgress.open || 0);
      const inProgress = Number(byProgress.in_progress || 0);

      const totalUnresolved = open + inProgress;

    
      localStorage.setItem("bugCount", totalUnresolved);
      
      window.dispatchEvent(new Event("bugCountUpdated"));
    } catch (err) {
      console.error("❌ Error fetching bug count:", err);
    }
  };


  fetchBugCount();

  // ตั้ง interval ทุก 30 วินาที (อัปเดตอัตโนมัติ)
  const interval = setInterval(fetchBugCount, 30000);
  return () => clearInterval(interval);
}, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpenDropdown(null);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const updateFloatingMenuPosition = useCallback(() => {
    if (!isCollapsed || !openDropdown) {
      setFloatingMenuStyles((prev) => (prev ? null : prev));
      return;
    }

    const triggerEl = dropdownButtonRefs.current[openDropdown];
    const menuEl = floatingMenuRef.current;

    if (!triggerEl || !menuEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const viewportHeight =
      window.innerHeight || document.documentElement.clientHeight || 0;
    const margin = 16;
    const naturalHeight = menuEl.scrollHeight;
    const maxHeight = Math.min(
      Math.max(viewportHeight - margin * 2, 120),
      naturalHeight
    );

    let top = triggerRect.top;
    if (top + maxHeight > viewportHeight - margin) {
      top = Math.max(margin, viewportHeight - margin - maxHeight);
    }
    if (top < margin) {
      top = margin;
    }

    const left = triggerRect.right + 12;

    setFloatingMenuStyles((prev) => {
      if (
        prev &&
        prev.top === top &&
        prev.left === left &&
        prev.maxHeight === maxHeight
      ) {
        return prev;
      }
      return { top, left, maxHeight };
    });
  }, [isCollapsed, openDropdown]);

  useLayoutEffect(() => {
    updateFloatingMenuPosition();
  }, [updateFloatingMenuPosition, isCollapsed, openDropdown]);

  useEffect(() => {
    if (!isCollapsed || !openDropdown) return;

    const handleReposition = () => {
      updateFloatingMenuPosition();
    };

    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [isCollapsed, openDropdown, updateFloatingMenuPosition]);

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

  // Fetch user avatar/picture_url for profile image
  const resolveAvatarUrl = useCallback((value) => {
    if (!value || typeof value !== "string") return null;
    if (value.startsWith("data:") || /^https?:\/\//i.test(value)) return value;
    return API_BASE ? `${API_BASE}${value}` : value;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get('/me');
        const raw = res?.data?.profile_picture_url || res?.data?.avatar_url || res?.data?.picture_url || null;
        const resolved = resolveAvatarUrl(raw);
        if (!cancelled) setAvatarUrl(resolved);
      } catch (_) {
        // ignore
      }
    })();
    return () => { cancelled = true; };
  }, [resolveAvatarUrl]);

  useEffect(() => {
    const theme = darkMode ? "dark" : "light";
    document.documentElement.setAttribute("data-bs-theme", theme);
    document.documentElement.style.colorScheme = theme;
    localStorage.setItem("darkMode", JSON.stringify(darkMode));

    if (typeof window !== "undefined") {
      try {
        window.dispatchEvent(
          new CustomEvent("theme-changed", { detail: theme })
        );
      } catch (error) {
        // Ignore dispatch failures (e.g. older browsers without CustomEvent support).
      }
    }
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem("sidebarCollapsed", JSON.stringify(isCollapsed));
  }, [isCollapsed]);

  // Persist which dropdown is open so it stays open across navigation
  useEffect(() => {
    if (openDropdown) {
      localStorage.setItem("openDropdown", openDropdown);
    } else {
      localStorage.removeItem("openDropdown");
    }
  }, [openDropdown]);

  // Listen for requests from SettingsSideNav to close on small screens
  useEffect(() => {
    const closeHandler = () => setSettingsNavOpen(false);
    window.addEventListener("settings-nav-close", closeHandler);
    return () => window.removeEventListener("settings-nav-close", closeHandler);
  }, []);



  useLayoutEffect(() => {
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

  // Add/remove a body class while settings side nav is visible so we can push content right
  useLayoutEffect(() => {
    if (settingsNavOpen) {
      document.body.classList.add("settings-nav-open");
    } else {
      document.body.classList.remove("settings-nav-open");
    }
    return () => document.body.classList.remove("settings-nav-open");
  }, [settingsNavOpen]);

  useLayoutEffect(() => {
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

  const handleToggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => !prev);
    setOpenDropdown(null);
    setFloatingMenuStyles(null);
    setProfileOpen(false);
  }, []);

  const toggleLanguage = () => {
    const newLang = language === "th" ? "en" : "th";
    setLanguage(newLang);
    localStorage.setItem("language", newLang);
    window.dispatchEvent(
      new CustomEvent("language-changed", { detail: newLang })
    );
  };

  // Read user info from localStorage and keep it in state so it updates after login without refresh
  const readUser = useCallback(() => {
    try {
      const lsName =
        localStorage.getItem("name") || localStorage.getItem("username") || "";
      const lsEmail = localStorage.getItem("email") || "";
      const token = localStorage.getItem("token") || "";

      const fromToken = (t) => {
        try {
          const parts = t.split(".");
          if (parts.length < 2) return {};
          const payload = JSON.parse(
            atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))
          );
          return payload || {};
        } catch (e) {
          return {};
        }
      };

      const payload = token ? fromToken(token) : {};

      const name =
        lsName ||
        payload.name ||
        payload.username ||
        payload.preferred_username ||
        "";
      const email = lsEmail || payload.email || "";
      const picture = null; // picture not supplied by current login flow; keep null
      return { name, email, picture };
    } catch (_) {
      return { name: "", email: "", picture: null };
    }
  }, []);

  const [user, setUser] = useState(readUser);

  // Update user when route changes (e.g., after login navigate('/')) or when a custom auth event fires
  useEffect(() => {
    setUser(readUser());
  }, [location.pathname, readUser]);

  useEffect(() => {
    const handleAuthChanged = () => setUser(readUser());
    window.addEventListener("auth-changed", handleAuthChanged);
    // Storage events don't fire in the same tab for setItem, but keep for cross-tab support
    const handleStorage = (e) => {
      if (["token", "username", "name", "email"].includes(e.key)) {
        setUser(readUser());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("auth-changed", handleAuthChanged);
      window.removeEventListener("storage", handleStorage);
    };
  }, [readUser]);

  // Allow email to be updated after fetching from admin users endpoint
  const [fetchedEmail, setFetchedEmail] = useState("");

  useEffect(() => {
    const username = user.name;
    if (!username || user.email) return; // already have email

    let cancelled = false;
    (async () => {
      try {
        // try direct user lookup endpoint (if exists) else fetch /users and match
        // Prefer /users?username=... if API supports query params
        let res;
        try {
          res = await api.get(`/users`, { params: { username } });
        } catch (e) {
          res = await api.get(`/users`);
        }
        const list = res.data || [];
        const found = Array.isArray(list)
          ? list.find((u) => (u.username || u.name) === username)
          : list;
        if (!cancelled && found) setFetchedEmail(found.email || "");
      } catch (err) {
        // ignore failures; leave email empty
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user.name, user.email]);

  const { navItems, logoutItem, settingsItem } = useMemo(() => {
    const allItems = lang[language].menuItems || [];
    const logoutLabel = allItems[allItems.length - 1]?.label;
    const role = (localStorage.getItem("role") || "").trim().toLowerCase();
    const SETTINGS_PATHS = [
      "/service-contract",
      "/team-management",
      "/CRUDSMECompany",
      "/ChartOfAccounts",
      "/ChartOfAccountSub",
      "/CustomerCRUD",
      "/logsviewer",
      "/manage-users",
    ];

    const isSettings = (it) =>
      (it?.isDropdown &&
        Array.isArray(it.subItems) &&
        it.subItems.some((si) => SETTINGS_PATHS.includes(si?.path))) ||
      it?.label === "Setting";

    const settings = allItems.find(isSettings);
    const nav = allItems.filter((item) => item.label !== logoutLabel && item !== settings);

    const checkAllowed = (item) => {
      if (!item) return false;
      if (item.action === "open-ai") return isPathAllowedForRole(role, "/ai-assistant");
      if (item.path === "/user-profile" && role === 'member') return false;
      if (item.path === "/manage-users" && role !== 'admin') return false;
      if (item.path) return isPathAllowedForRole(role, item.path);
      return true; // non-route items (e.g., logout handled elsewhere)
    };

    const filterDropdown = (dropdown) => {
      if (!dropdown?.isDropdown || !Array.isArray(dropdown.subItems)) return null;
      const filteredSubs = dropdown.subItems.filter((si) => checkAllowed(si));
      if (filteredSubs.length === 0) return null;
      return { ...dropdown, subItems: filteredSubs };
    };

    // Filter main navigation items
    const filteredNav = nav
      .map((it) => {
        if (it.isDropdown) {
          const updated = filterDropdown(it);
          return updated; // may be null if nothing allowed
        }
        return checkAllowed(it) ? it : null;
      })
      .filter(Boolean);

    // Filter settings dropdown separately for profile button logic
    const filteredSettings = filterDropdown(settings);
    const logout = {
      ...allItems.find((item) => item.label === logoutLabel),
      onClick: handleLogout,
    };
    return { navItems: filteredNav, logoutItem: logout, settingsItem: filteredSettings };
  }, [language, handleLogout]);

  // Role for conditional UI bits
  const role = (localStorage.getItem("role") || "").trim().toLowerCase();

  const isActive = (path) => path && location.pathname === path;
  const isDropdownActive = (subItems = []) =>
    subItems.some((item) => isActive(item.path));

  // Settings routes (show secondary nav here)
  const settingsPaths = useMemo(
    () => [
      "/service-contract",
      "/team-management",
      "/CRUDSMECompany",
      "/ChartOfAccounts",
      "/ChartOfAccountSub",
      "/CustomerCRUD",
      "/logsviewer",
      "/manage-users",
      "/user-profile",
    ],
    []
  );

  const closeMobileSidebar = useCallback(() => {
    setIsMobileOpen((prev) => {
      if (prev) {
        const focusToggle = () => {
          mobileToggleRef.current?.focus();
        };
        if (
          typeof window !== "undefined" &&
          typeof window.requestAnimationFrame === "function"
        ) {
          window.requestAnimationFrame(focusToggle);
        } else {
          setTimeout(focusToggle, 0);
        }
      }
      return false;
    });
  }, []);

  const handleNavigate = (path) => {
    if (path) {
      navigate(path);
      closeMobileSidebar();
    }
  };

  const handleMenuItemClick = (item, { shouldCloseDropdown = true } = {}) => {
    setSettingsNavOpen(false);

    if (item?.action === "open-ai") {
      handleNavigate("/ai-assistant");
      if (shouldCloseDropdown) setOpenDropdown(null);
      return;
    }

    if (typeof item?.onClick === "function") {
      item.onClick();
      closeMobileSidebar();
      if (shouldCloseDropdown) setOpenDropdown(null);
      return;
    }

    handleNavigate(item?.path);

    if (shouldCloseDropdown) {
      setOpenDropdown(null);
    }
  };

  return (
    <>
      {/* Render settings secondary sidebar only when explicitly toggled */}
      {settingsNavOpen && (
        <SettingsSideNav />
      )}

      <button
        type="button"
        className="mobile-sidebar-toggle"
        onClick={() => setIsMobileOpen(true)}
        ref={mobileToggleRef}
        aria-label="Open sidebar"
        aria-controls={navId}
        aria-expanded={isMobileOpen}
      >
        <BsList size={24} />
      </button>

      <div
        className={`sidebar-backdrop ${isMobileOpen ? "show" : ""}`}
        onClick={closeMobileSidebar}
      />

      <nav
        className={`gemini-sidebar ${isCollapsed ? "collapsed" : ""} ${isMobileOpen ? "open" : ""
          }`}
        ref={dropdownRef}
        id={navId}
      >
        <div className="sidebar-header">
          {/* Logo: click navigates to "/"; drag opens ornthai.com */}
          <a
            className="sidebar-brand"
            href="https://ornthai.com"
            rel="noopener noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              cursor: "pointer",
              marginLeft: 4,
            }}
            onClick={(e) => {
              e.preventDefault();
              setSettingsNavOpen(false);
              window.location.assign("https://ornthai.com");
            }}
            onDragStart={(e) => {
              try {
                e.dataTransfer.setData("text/uri-list", "https://ornthai.com");
                e.dataTransfer.setData("text/plain", "https://ornthai.com");
              } catch (_) {
                /* noop */
              }
            }}
          >
            <img
              src="/oaoffice.jpg"
              alt="OA Office"
              style={{
                width: 40,
                height: 40,
                objectFit: "cover",
                borderRadius: "60%",
              }}
            />
          </a>
          <button
            type="button"
            className="sidebar-close"
            onClick={closeMobileSidebar}
            aria-label="Close sidebar"
            aria-controls={navId}
            aria-expanded={isMobileOpen}
          >
            <BsX size={24} aria-hidden="true" />
          </button>
        </div>

        <div className="sidebar-menu-wrapper">
          <ul className="sidebar-menu">
            {navItems.map((item, idx) => {
              const isSettingsDropdown =
                item.isDropdown &&
                Array.isArray(item.subItems) &&
                item.subItems.some((si) => settingsPaths.includes(si.path));
              if (isSettingsDropdown) {
                const isActiveSettings =
                  settingsNavOpen || location.pathname === "/settings";
                return (
                  <li key={idx}>
                    <button
                      type="button"
                      className={`menu-item ${
                        isActiveSettings ? "active" : ""
                      }`}
                      onClick={() => {
                        setSettingsNavOpen(true);
                        navigate("/settings");
                      }}
                      title={isCollapsed ? item.label : undefined}
                    >
                      <span className="menu-icon">{item.icon}</span>
                      <span className="menu-label">{item.label}</span>
                    </button>
                  </li>
                );
              }
              return item.isDropdown ? (
                <li key={idx} className="dropdown-item">
                  <button
                    type="button"
                    className={`menu-item w-100 ${isDropdownActive(item.subItems) ? "active" : ""
                      }`}
                    onClick={() => {
                      setSettingsNavOpen(false);
                      setOpenDropdown((prev) =>
                        prev === item.label ? null : item.label
                      );
                    }}
                    title={isCollapsed ? item.label : undefined}
                    ref={(node) => {
                      if (node) {
                        dropdownButtonRefs.current[item.label] = node;
                      } else {
                        delete dropdownButtonRefs.current[item.label];
                      }
                    }}
                  >
                    <span className="menu-icon position-relative">
                      {item.icon}
                      {(item.label.toLowerCase().includes("bug") ||
                        item.label.includes("แจ้งปัญหา")) &&
                        bugCount > 0 && (
                          <span
                            className="bug-badge"
                          >
                            {bugCount}
                          </span>
                        )}
                    </span>
                    <span className="menu-label">{item.label}</span>
                    <span
                      className={`menu-chevron ${openDropdown === item.label ? "open" : ""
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
                            className={`menu-item w-100 ${isActive(subItem.path) ? "active" : ""
                              }`}
                            onClick={() =>
                              handleMenuItemClick(subItem, {
                                shouldCloseDropdown:
                                  isCollapsed || isMobileOpen,
                              })
                            }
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
                    <ul
                      className="sidebar-submenu floating-submenu"
                      data-floating="true"
                      ref={floatingMenuRef}
                      style={
                        floatingMenuStyles
                          ? {
                            top: floatingMenuStyles.top,
                            left: floatingMenuStyles.left,
                            maxHeight: floatingMenuStyles.maxHeight,
                          }
                          : undefined
                      }
                    >
                      {item.subItems.map((subItem, subIdx) => (
                        <li key={subIdx}>
                          <button
                            type="button"
                            className={`menu-item w-100 ${isActive(subItem.path) ? "active" : ""
                              }`}
                            onClick={() =>
                              handleMenuItemClick(subItem, {
                                shouldCloseDropdown:
                                  isCollapsed || isMobileOpen,
                              })
                            }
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
                    className={`menu-item ${
                      isActive(item.path) ? "active" : ""
                    }`}
                    onClick={() => handleMenuItemClick(item)}
                    title={isCollapsed ? item.label : undefined}
                  >
                    <span className="menu-icon position-relative">
                      {item.icon}

                      {(item.label.includes("นักศึกษาฝึกงาน") || item.label === "Intern") &&
                        pendingIntern > 0 && (
                          <span className="pending-badge">{pendingIntern}</span>
                        )}
                    </span>

                    <span className="menu-label">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="sidebar-footer">
          <ul className="sidebar-menu">
            {/* Profile button that opens the combined panel */}
            <li className="profile-footer-item">
              <div className="profile-wrapper">
                <button
                  type="button"
                  className="menu-item profile-toggle"
                  style={{ paddingRight: isCollapsed ? undefined : 48 }}
                  onClick={() => setProfileOpen((v) => !v)}
                  title={isCollapsed ? user.name : undefined}
                >
                  <span className="menu-icon">
                    {avatarUrl || user.picture ? (
                      <img
                        src={avatarUrl || user.picture}
                        alt="avatar"
                        className="avatar-img"
                      />
                    ) : (
                      <div className="avatar-fallback">
                        {user.name
                          ? user.name
                              .replace(/\s+/g, "")
                              .slice(0, 2)
                              .toUpperCase()
                          : ""}
                      </div>
                    )}
                  </span>
                  <span className="menu-label">{user.name}</span>
                </button>

                {/* Expand/Collapse control at right corner of the profile row (only when expanded) */}
                {!isCollapsed && (
                  <button
                    type="button"
                    className="profile-collapse-btn"
                    onClick={handleToggleCollapse}
                    title={"Collapse sidebar"}
                    aria-label={"Collapse sidebar"}
                  >
                    {"<<"}
                  </button>
                )}

                {profileOpen && (
                  <div className="profile-panel">
                    <div className="profile-panel__header">
                      <div className="profile-panel__avatar">
                        {avatarUrl || user.picture ? (
                          <img
                            src={avatarUrl || user.picture}
                            alt="avatar"
                            className="profile-panel__avatar-img"
                          />
                        ) : (
                          <div className="profile-panel__avatar-fallback">
                            {user.name
                              ? user.name
                                  .replace(/\s+/g, "")
                                  .slice(0, 2)
                                  .toUpperCase()
                              : ""}
                          </div>
                        )}
                      </div>
                      <div className="profile-panel__details">
                        <div className="profile-panel__name">{user.name}</div>
                        <div className="profile-panel__email">
                          {user.email || fetchedEmail}
                        </div>
                      </div>
                    </div>

                    <div className="profile-panel__actions">
                      {role === "member" && (
                        <button
                          type="button"
                          className="btn btn-sm profile-panel__action-btn"
                          onClick={() => {
                            setSettingsNavOpen(false);
                            setOpenDropdown(null);
                            setProfileOpen(false);
                            navigate("/user-profile");
                          }}
                        >
                          <FaUserEdit /> {language === 'th' ? 'โปรไฟล์ผู้ใช้' : 'User Profile'}
                        </button>
                      )}
                      {settingsItem && (
                        <button
                          type="button"
                          className="btn btn-sm profile-panel__action-btn"
                          onClick={() => {
                            setSettingsNavOpen(true);
                            setOpenDropdown(null);
                            setProfileOpen(false);
                            navigate("/settings");
                          }}
                          title={settingsItem.label || "Setting"}
                        >
                          <GrSettingsOption /> {settingsItem.label || "Setting"}
                        </button>
                      )}

                      <button
                        type="button"
                        className="btn btn-sm profile-panel__action-btn"
                        onClick={toggleLanguage}
                      >
                        <BsGlobe /> {lang[language].toggleLanguage}
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm profile-panel__action-btn"
                        onClick={() => setDarkMode((v) => !v)}
                        title={
                          darkMode
                            ? lang[language].lightMode
                            : lang[language].darkMode
                        }
                      >
                        {darkMode ? <BsSun /> : <BsMoonStars />}
                        {darkMode
                          ? lang[language].lightMode
                          : lang[language].darkMode}
                      </button>

                      <button
                        type="button"
                        className="btn btn-sm profile-panel__action-btn profile-panel__action-btn--primary"
                        onClick={logoutItem ? logoutItem.onClick : handleLogout}
                      >
                        <BsBoxArrowRight />{" "}
                        {logoutItem
                          ? logoutItem.label
                          : lang[language].logoutButton}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </li>

            {/* When collapsed, render a dedicated toggle below the profile */}
            {isCollapsed && (
              <li>
                <button
                  type="button"
                  className="menu-item"
                  onClick={handleToggleCollapse}
                  title={"Expand sidebar"}
                  aria-label={"Expand sidebar"}
                >
                  <span
                    className="menu-icon"
                    aria-hidden="true"
                    style={{ fontWeight: 700, fontSize: 16 }}
                  >
                    {">>"}
                  </span>
                  <span className="menu-label">Expand</span>
                </button>
              </li>
            )}
          </ul>
        </div>
      </nav>
    </>
  );
}
