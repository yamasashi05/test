// src/pages/TimesheetDashboard.js
// MyAssignmentsPage + Admin Dashboard (with auto-load users, highlights, drill-down)
// ✅ Modern Bootstrap 5 UI, Card view, Linkify, Clamp/Expand, react-select, recharts
// ✅ Companies + Tags (with add company modal)
// ✅ Reports: Weekly/Monthly + Graphs, Heatmap, Compliance, Category/Company views
// ✅ Preset (localStorage) for Reports
// ✅ NEW: Due Alerts (toast+banner), Quick Filters, Progress bar, D-Day badges, Skeletons

import React, { useEffect, useMemo, useState, useRef } from "react";
import axios from "axios";
import dayjs from "dayjs";
import Swal from "sweetalert2";
import "dayjs/locale/th";
import "dayjs/locale/en";
import "./TimesheetDashboard.css";
import Select from "react-select";
import AsyncSelect from "react-select/async";
import useAssignmentsSocket from "./useAssignmentsSocket";
import TimesheetDashboardAssign from "./TimesheetDashboardAssign";
import UserTimerSheetDashboard from './UserTimesheetDashboard';

import {
  ResponsiveContainer,
  LineChart, Line,
  AreaChart, Area,
  BarChart, Bar,
  CartesianGrid,
  XAxis, YAxis,
  Tooltip, Legend,
} from "recharts";
import { css } from "@emotion/react";

// ====== Language strings (EN/TH) ======
const T = {
  th: {
    title: "การบริหารและการมอบหมายตารางเวลา",
    dashboard: "แดชบอร์ด",
    user: "ผู้ใช้",
    tabs: {
      assignments: "งานที่ได้รับมอบหมาย",
      companies: "บริษัท",
      categories: "หมวดหมู่",
      reports: "รายงาน",
      users: "ผู้ใช้",
      reminders: "การแจ้งเตือน",
      export: "ส่งออก",
    },
    noAccess: "คุณไม่มีสิทธิ์เข้าถึงแท็บนี้",
    forbiddenTitle: "ถูกจำกัดการเข้าถึง",
    forbiddenText: "คุณไม่มีสิทธิ์เข้าถึงส่วนนี้",
    statusRFR: "Ready for Review (รอตรวจ)",
    filters: {
      onlyMine: "เฉพาะงานของฉัน",
      company: "บริษัท",
      companyPh: "พิมพ์ชื่อบริษัท…",
      category: "หมวดงาน",
      status: "สถานะ",
      assignee: "ผู้รับงาน",
      reviewer: "ผู้รีวิว",
      search: "คำค้น (ชื่อ/รายละเอียด)",
      searchPh: "เช่น ยื่นแบบ ภงด.50",
      from: "From",
      to: "To",
      find: "ค้นหา",
      all: "-- ทั้งหมด --",
    },
    due: {
      banner: "งานใกล้ครบ/ครบกำหนด:",
      soon: (n) => `Soon ≤ ${n} วัน:`,
      today: "Today:",
      overdue: "Overdue:",
      filters: { all: "ทั้งหมด", soon: "ใกล้ครบกำหนด", today: "วันนี้", overdue: "Overdue" },
      threshold: "Threshold",
      thresholds: { d1: "≤ 1 วัน", d3: "≤ 3 วัน", d7: "≤ 7 วัน" },
      none: "✅ ไม่มีงานที่ใกล้ครบกำหนดในช่วงที่เลือก",
    },
    form: {
      new: "สร้าง Assignment ใหม่",
      edit: "แก้ไข Assignment",
      company: "บริษัท",
      companyPh: "พิมพ์ชื่อบริษัท…",
      title: "ชื่อเรื่อง",
      description: "รายละเอียด (วางลิงก์เว็บได้ เช่น https://example.com)",
      descriptionPh: "พิมพ์รายละเอียดงาน ใส่ลิงก์ได้ เช่น https://example.com หรือ www.example.com",
      preview: "Preview:",
      category: "หมวดงาน",
      none: "-- none --",
      priority: "Priority",
      statusFree: "สถานะ (เลือกได้อิสระ)",
      assignee: "ผู้รับงาน (เลือกจากรายชื่อ)",
      selectUser: "เลือกผู้ใช้…",
      reviewerAuto: "ผู้รีวิว (อัตโนมัติ: บัญชีที่ล็อกอิน)",
      dueDate: "กำหนดส่ง",
    },
    list: {
      title: (cur, total) => `รายการ Assignments (${cur}/${total})`,
    },
  },
  en: {
    title: "Timesheet Admin & Assignments",
    dashboard: "Dashboard",
    user: "User",
    tabs: {
      assignments: "Assignments",
      companies: "Companies",
      categories: "Categories",
      reports: "Reports",
      users: "Users",
      reminders: "Reminders",
      export: "Export",
    },
    noAccess: "You do not have permission to access this tab",
    forbiddenTitle: "Forbidden",
    forbiddenText: "You are not authorized to access this section",
    statusRFR: "Ready for Review",
    filters: {
      onlyMine: "Only my assignments",
      company: "Company",
      companyPh: "Type company name…",
      category: "Category",
      status: "Status",
      assignee: "Assignee",
      reviewer: "Reviewer",
      search: "Search (title/description)",
      searchPh: "e.g., File PND.50",
      from: "From",
      to: "To",
      find: "Search",
      all: "-- All --",
    },
    due: {
      banner: "Due alerts:",
      soon: (n) => `Soon ≤ ${n} days:`,
      today: "Today:",
      overdue: "Overdue:",
      filters: { all: "All", soon: "Due Soon", today: "Today", overdue: "Overdue" },
      threshold: "Threshold",
      thresholds: { d1: "≤ 1 day", d3: "≤ 3 days", d7: "≤ 7 days" },
      none: "✅ No near-due work in the selected range",
    },
    form: {
      new: "Create New Assignment",
      edit: "Edit Assignment",
      company: "Company",
      companyPh: "Type company name…",
      title: "Title",
      description: "Description (links allowed e.g. https://example.com)",
      descriptionPh: "Describe the task; you can paste links like https://example.com or www.example.com",
      preview: "Preview:",
      category: "Category",
      none: "-- none --",
      priority: "Priority",
      statusFree: "Status",
      assignee: "Assignee (from user list)",
      selectUser: "Select user…",
      reviewerAuto: "Reviewer (auto: logged-in)",
      dueDate: "Due Date",
    },
    list: {
      title: (cur, total) => `Assignments (${cur}/${total})`,
    },
  },
};

// ====== API client ======
const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:3000";
const api = axios.create({ baseURL: `${API_BASE}/api` });
api.interceptors.request.use((cfg) => {
  const t = localStorage.getItem("token");
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
api.interceptors.response.use(
  (r) => r,
  (err) => {
    const s = err?.response?.status;
    if (s === 401) {
      window.location.href = "/login";
    } else if (s === 403) {
      try {
        const lang = localStorage.getItem("language") || "th";
        Swal.fire(T[lang]?.forbiddenTitle || "Forbidden", T[lang]?.forbiddenText || "You are not authorized to access this section", "warning");
      } catch (_) {
        Swal.fire("Forbidden", "You are not authorized to access this section", "warning");
      }
    }
    return Promise.reject(err);
  }
);

const ADMIN_BASE = "/ts/admin";
const ASSIGN_BASE = "/assign";

const today = () => dayjs().format("YYYY-MM-DD");
const addDays = (d, n) => dayjs(d).add(n, "day").format("YYYY-MM-DD");
const monthStart = () => dayjs().startOf("month").format("YYYY-MM-DD");
const monthEnd = () => dayjs().endOf("month").format("YYYY-MM-DD");
const yearStart = () => dayjs().startOf("year").format("YYYY-MM-DD");
const yearEnd = () => dayjs().endOf("year").format("YYYY-MM-DD");
const fmtDate = (d) => (d ? dayjs(d).format("DD MMM YYYY") : "-");
const fmtDateTime = (d) => (d ? dayjs(d).format("DD MMM YYYY HH:mm") : "-");
const toSQL = (d = new Date()) => dayjs(d).format("YYYY-MM-DD HH:mm:ss");

// ✅ สถานะงาน (UI เลือกได้อิสระ)
const STATUS_OPTIONS = ["Open", "In Progress", "Blocked", "Ready for Review", "Done", "Cancelled"];
const statusLabel = (s, lang) => {
  const l = lang || (typeof localStorage !== "undefined" ? localStorage.getItem("language") || "th" : "th");
  return s === "Ready for Review" ? (T[l]?.statusRFR || s) : s;
};

// Progress bar mapping ตามสถานะ
const STATUS_PROGRESS = {
  open: 10,
  in_progress: 50,
  blocked: 20,
  ready_for_review: 80,
  done: 100,
  cancelled: 0,
};

// ====== react-select helpers ======
const rsStyles = {
  control: (base) => ({ ...base, minHeight: 38 }),
  valueContainer: (base) => ({ ...base, paddingTop: 0, paddingBottom: 0 }),
  indicatorsContainer: (base) => ({ ...base, height: 38 }),
  menu: (base) => ({ ...base, zIndex: 9999 }),
  menuPortal: (base) => ({ ...base, zIndex: 9999 }),
};



const companyToOption = (c) => ({
  value: c.company_id,
  label: `${c.company_name}${c.tax_id ? ` (${c.tax_id})` : ""}`,
  company: c,
});
const userToOption = (u) => ({ value: u.username, label: u.username });

// ====== Safe Linkify ======
function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
function linkifyHtml(text) {
  if (!text) return "";
  const urlRe = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
  let html = "";
  let last = 0;
  const src = String(text);
  for (const m of src.matchAll(urlRe)) {
    const i = m.index ?? 0;
    const url = m[0];
    html += escapeHtml(src.slice(last, i));
    const href = url.startsWith("http") ? url : `http://${url}`;
    const safeHref = href.replace(/"/g, "&quot;");
    html += `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a>`;
    last = i + url.length;
  }
  html += escapeHtml(src.slice(last));
  return html.replace(/\n/g, "<br/>");
}

// ====== Reusable UI ======
function Section({ title, children, right, accent = "#0d6efd" }) {
  return (
    <div className="card mb-4 shadow-sm border-0">
      <div
        className="card-header d-flex justify-content-between align-items-center"
        style={{
          background: "linear-gradient(90deg, rgba(13,110,253,0.12) 0%, rgba(13,110,253,0.06) 100%)",
          borderLeft: `6px solid ${accent}`,
        }}
      >
        <div className="d-flex align-items-center gap-2">
          <span className="badge rounded-pill" style={{ backgroundColor: accent }}>
            &nbsp;
          </span>
          <strong className="text-dark">{title}</strong>
        </div>
        <div>{right}</div>
      </div>
      <div className="card-body">{children}</div>
    </div>
  );
}

function Field({ label, children, className }) {
  return (
    <div className={`mb-2 ${className || ""}`}>
      <label className="form-label small text-muted mb-1">{label}</label>
      {children}
    </div>
  );
}

function Pill({ children, variant = "light" }) {
  const cls =
    variant === "danger"
      ? "text-bg-danger"
      : variant === "success"
        ? "text-bg-success"
        : variant === "warning"
          ? "text-bg-warning"
          : variant === "primary"
            ? "text-bg-primary"
            : "text-bg-light";
  return <span className={`badge ${cls} me-1`}>{children}</span>;
}

function RowActions({ children }) {
  return <div className="d-flex gap-2 justify-content-end">{children}</div>;
}

function SpinnerInline() {
  return (
    <span className="ms-2">
      <span className="spinner-border spinner-border-sm" role="status" />
    </span>
  );
}

// Skeleton Loading สำหรับการ์ด
function CardSkeleton() {
  return (
    <div className="col-12 col-md-6 col-lg-4">
      <div className="card h-100 shadow border-0" style={{ borderRadius: 16, minHeight: 320 }}>
        <div className="card-body">
          <div className="placeholder-glow">
            <span className="placeholder col-8"></span>
            <span className="placeholder col-6"></span>
            <div className="mt-3">
              <span className="placeholder col-12"></span>
              <span className="placeholder col-10"></span>
              <span className="placeholder col-9"></span>
            </div>
            <div className="mt-3 d-flex gap-2">
              <span className="placeholder col-3"></span>
              <span className="placeholder col-3"></span>
              <span className="placeholder col-3"></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============== MAIN PAGE ===============
export default function TimesheetDashboard() {
  const [me, setMe] = useState(null);
  const [tab, setTab] = useState("assign"); // assign | company | categories | reports | users | reminders | export
  const [booting, setBooting] = useState(true);
  const [users, setUsers] = useState([]);
  const [usersBusy, setUsersBusy] = useState(false);
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "th");

  useEffect(() => {
    const handleLanguageChange = (e) => setLanguage(e?.detail || localStorage.getItem("language") || "th");
    const handleStorage = (e) => { if (e.key === "language") setLanguage(e.newValue || "th"); };
    window.addEventListener("language-changed", handleLanguageChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("language-changed", handleLanguageChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  useEffect(() => {
    dayjs.locale(language === "th" ? "th" : "en");
  }, [language]);

  useEffect(() => {
    (async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        window.location.href = "/login";
        return;
      }
      try {
        const { data } = await api.get("/me");
        setMe(data);
      } catch {
        window.location.href = "/login";
        return;
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  // 🔹 โหลดรายชื่อผู้ใช้หนึ่งครั้งจาก /api/users
  useEffect(() => {
    const loadUsers = async () => {
      try {
        setUsersBusy(true);
        const { data } = await api.get("/users");
        setUsers(Array.isArray(data) ? data : []);
      } catch (e) {
        setUsers([]);
      } finally {
        setUsersBusy(false);
      }
    };
    loadUsers();
  }, []);

  const isMgr = me?.role === "manager" || me?.role === "admin";

  const L = T[language] || T.th;

  return (
    <div className="container py-4" style={{ maxWidth: 1240, marginTop: 80 }}>
      <header className="d-flex flex-wrap align-items-center justify-content-between mb-3 gap-2">
        <div>
          <h4 className="mb-0">
            {T[language]?.title || "Timesheet Admin & Assignments"}{" "}
            <span className="badge text-bg-primary ms-2">{T[language]?.dashboard || "Dashboard"}</span>
          </h4>
          <div className="text-muted small">
            {T[language]?.user || "User"}: <strong>{me?.username || "-"}</strong>{" "}
            {me?.role && <span className="ms-2 badge text-bg-secondary">{me.role}</span>}
          </div>
        </div>
        <div className="btn-group">
          <button
            className={`btn btn-sm ${tab === "assign" ? "btn-dark" : "btn-outline-dark"}`}
            onClick={() => setTab("assign")}
          >
            {T[language]?.tabs?.assignments || "Assignments"}
          </button>
          <button
            className={`btn btn-sm ${tab === "company" ? "btn-dark" : "btn-outline-dark"}`}
            onClick={() => setTab("company")}
          >
            {T[language]?.tabs?.companies || "Companies"}
          </button>
          {isMgr && (
            <>
              <button
                className={`btn btn-sm ${tab === "categories" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("categories")}
              >
                {T[language]?.tabs?.categories || "Categories"}
              </button>
              <button
                className={`btn btn-sm ${tab === "reports" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("reports")}
              >
                {T[language]?.tabs?.reports || "Reports"}
              </button>
              <button
                className={`btn btn-sm ${tab === "users" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("users")}
              >
                {T[language]?.tabs?.users || "Users"}
              </button>
              <button
                className={`btn btn-sm ${tab === "reminders" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("reminders")}
              >
                {T[language]?.tabs?.reminders || "Reminders"}
              </button>
              <button
                className={`btn btn-sm ${tab === "export" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("export")}
              >
                {T[language]?.tabs?.export || "Export"}
              </button>
            </>
          )}
        </div>
      </header>

      {booting && (
        <div className="text-center my-5">
          <div className="spinner-border" role="status" />
        </div>
      )}

      {!booting && (
        <>
          {tab === "assign" && (
            <AssignmentsPane
              users={users}
              usersBusy={usersBusy}
              me={me}
              isMgr={isMgr}
              language={language}
              L={L}
              enableSocket={tab === "assign"}
            />
          )}
          {tab === "company" && <CompaniesPane />}
          {isMgr && tab === "categories" && (
            <CategoriesPane users={users} usersBusy={usersBusy} />
          )}
          {isMgr && tab === "reports" && <ReportsPane users={users} usersBusy={usersBusy} />}
          {isMgr && tab === "users" && (
            <UsersPane autoUsers={users} usersBusy={usersBusy} />
          )}
          {isMgr && tab === "reminders" && (
            <RemindersPane users={users} usersBusy={usersBusy} />
          )}
          {isMgr && tab === "export" && <ExportPane users={users} usersBusy={usersBusy} />}
          {!isMgr &&
            ["categories", "reports", "users", "reminders", "export"].includes(tab) && (
              <div className="alert alert-warning">{T[language]?.noAccess || "You do not have permission to access this tab"}</div>
            )}
        </>
      )}
    </div>
  );
}

/* =========================================
   ASSIGNMENTS (Enhanced with Due Alerts + Quick Filters)
========================================= */
function AssignmentsPane({ users = [], usersBusy = false, me = null, isMgr = false, enableSocket = false, language: languageProp, L: Lprop }) {
  const language = languageProp || ((typeof localStorage !== 'undefined' && localStorage.getItem('language')) || 'th');
  const L = Lprop || T[language] || T.th;
  // filters
  const [pickCompany, setPickCompany] = useState(null);
  const [categories, setCategories] = useState([]);
  const [pickCategory, setPickCategory] = useState("");
  const [status, setStatus] = useState("");
  const userOptions = useMemo(() => users.map(userToOption), [users]);
  const [assigneeOpt, setAssigneeOpt] = useState(null);
  const [reviewerOpt, setReviewerOpt] = useState(null);
  const [q, setQ] = useState("");
  const [startIds, setStartIds] = useState({}); // { [assignId]: true }

  // Quick filter: date presets
  const [df, setDf] = useState(monthStart());
  const [dt, setDt] = useState(monthEnd());

  // NEW: Quick toggle - only my assignments
  const [onlyMine, setOnlyMine] = useState(false);

  // NEW: Due filter & threshold
  const [dueFilter, setDueFilter] = useState("all"); // all|soon|today|overdue
  const [dueThreshold, setDueThreshold] = useState(3); // days

  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(false);

  const [suggest, setSuggest] = useState([]); // assignees suggestion (by category)
  const [openSuggest, setOpenSuggest] = useState(false);
  const suggestRef = useRef(null);

  const [formBusy, setFormBusy] = useState(false);
  const [form, setForm] = useState({
    id: null,
    company_id: "",
    title: "",
    description: "",
    category_id: "",
    priority: "Normal",
    status: "Open", // ✅ เลือกได้อิสระ
    assignee_username: "",
    reviewer_username: me?.username || "",
    due_date: "",
  });

  // react-select values for form
  const [formCompanyOpt, setFormCompanyOpt] = useState(null);
  const [formAssigneeOpt, setFormAssigneeOpt] = useState(null);

  // ===== Helpers เฉพาะ Card View =====
  // ===== Modern card helpers =====
  const initials = (u) => (u ? u.slice(0, 2).toUpperCase() : "?");
  const colorFor = (u) => {
    const palette = [205, 280, 160, 20, 340, 120, 255];
    const idx = (u ? Array.from(u).reduce((s, c) => s + c.charCodeAt(0), 0) : 0) % palette.length;
    return `hsl(${palette[idx]} 70% 45%)`;
  };
  const statusColor = (s) =>
    s === "Done" ? "#198754" :
      s === "Blocked" ? "#fd7e14" :
        s === "Ready for Review" ? "#0d6efd" :
          s === "Cancelled" ? "#6c757d" :
            s === "In Progress" ? "#0d6efd" : "#20c997";

  // ✅ Helper: format seconds → HH:MM:SS
  const fmtDuration = (seconds) => {
    if (!seconds || seconds <= 0) return "00:00:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
  };


  function TextEllipsis({ children, lines = 1, title, style }) {
    const base = { overflow: "hidden", wordBreak: "break-word", overflowWrap: "anywhere" };
    const multi =
      lines > 1
        ? { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines }
        : { whiteSpace: "nowrap", textOverflow: "ellipsis" };
    return (
      <div title={title ?? (typeof children === "string" ? children : undefined)} style={{ ...base, ...multi, ...style }}>
        {children}
      </div>
    );
  }

  function HtmlClamp({ html = "", lines = 3 }) {
    const ref = React.useRef(null);
    const [expanded, setExpanded] = React.useState(false);
    const [clamped, setClamped] = React.useState(false);
    React.useEffect(() => {
      const el = ref.current;
      if (!el) return;
      const id = requestAnimationFrame(() => {
        if (!expanded) setClamped(el.scrollHeight > el.clientHeight + 2);
        else setClamped(false);
      });
      return () => cancelAnimationFrame(id);
    }, [html, lines, expanded]);
    const style = !expanded
      ? { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden", wordBreak: "break-word", overflowWrap: "anywhere" }
      : { wordBreak: "word-break", overflowWrap: "anywhere" };
    return (
      <div>
        <div ref={ref} className="small text-muted" style={style} dangerouslySetInnerHTML={{ __html: html }} />
        <div className="mt-1 d-flex gap-2">
          {clamped && !expanded && (
            <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setExpanded(true)}>
              แสดงเพิ่มเติม
            </button>
          )}
          {expanded && (
            <button type="button" className="btn btn-link btn-sm p-0" onClick={() => setExpanded(false)}>
              ย่อ
            </button>
          )}
        </div>
      </div>
    );
  }

  const prioBadge = (p) =>
    p === "Urgent" ? "Danger" : p === "High" ? "Warning" : p === "Low" ? "Secondary" : "Primary";

  const statusBg = (s) =>
    s === "Done"
      ? "rgba(25,135,84,.12)"
      : s === "Blocked"
        ? "rgba(255,193,7,.15)"
        : s === "Ready for Review"
          ? "rgba(13,110,253,.12)"
          : s === "Cancelled"
            ? "rgba(108,117,125,.12)"
            : "rgba(13,110,253,.06)";

  // NEW: Due helpers
  const daysUntil = (d) => (d ? dayjs(d).diff(dayjs(), "day") : null);
  const isOverdue = (r) => r.due_date && dayjs(r.due_date).isBefore(dayjs(), "day") && !["Done", "Cancelled"].includes(r.status);
  const isDueToday = (r) => r.due_date && dayjs(r.due_date).isSame(dayjs(), "day") && !["Done", "Cancelled"].includes(r.status);
  const isDueSoon = (r) => {
    if (!r.due_date || ["Done", "Cancelled"].includes(r.status)) return false;
    const d = daysUntil(r.due_date);
    return d !== null && d > 0 && d <= dueThreshold;
  };
  const dueBadge = (r) => {
    if (!r.due_date) return null;
    const d = daysUntil(r.due_date);
    if (isOverdue(r)) return <span className="badge text-bg-danger">D+{Math.abs(d)}</span>;
    if (isDueToday(r)) return <span className="badge text-bg-warning">D-Day</span>;
    if (isDueSoon(r)) return <span className="badge text-bg-warning">D-{d}</span>;
    return <span className="badge text-bg-secondary">D-{d}</span>;
  };
  const cardBorderColor = (r) =>
    isOverdue(r) ? "#dc3545" : isDueToday(r) ? "#fd7e14" : isDueSoon(r) ? "#ffc107" : r.status === "done" ? "#198754" : "#20c997";

  const toSnakeCase = (title) => {
    if (!title) return "";
    return title
      .toLowerCase()
      .replace(/ /g, "_")
      .replace(/[^a-z0-9_]/g, "");
  };

  // close suggestion when clicking outside
  useEffect(() => {
    function handleClick(e) {
      if (suggestRef.current && !suggestRef.current.contains(e.target)) {
        setOpenSuggest(false);
      }
    }
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  // load categories
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`${ASSIGN_BASE}/categories`);
        setCategories(data || []);
      } catch { }
    })();
  }, []);

  // async company options loader
  const loadCompanyOptions = async (input) => {
    try {
      const { data } = await api.get(`${ASSIGN_BASE}/companies`, { params: { q: input || "" } });
      return (data || []).map(companyToOption);
    } catch {
      return [];
    }
  };

  // Toast-once ref
  const shownToastRef = useRef(false);

  const reload = async () => {
    setLoading(true);
    try {
      const params = {
        q: q || undefined,
        company_id: pickCompany?.value || undefined,
        category_id: pickCategory || undefined,
        status: status || undefined,
        date_from: df || undefined,
        date_to: dt || undefined,
      };
      const { data } = await api.get(`${ASSIGN_BASE}/assignments`, { params });
      let filteredData = data || [];

      // Apply client-side filtering for assignee and reviewer
      if (onlyMine && me?.username) {
        filteredData = filteredData.filter(
          (assignment) =>
            (assignment.assignee_username || "") === me.username ||
            (assignment.reviewer_username || "") === me.username
        );
      } else {
        if (assigneeOpt?.value) {
          filteredData = filteredData.filter(
            (assignment) => (assignment.assignee_username || "") === assigneeOpt.value
          );
        }
        if (reviewerOpt?.value) {
          filteredData = filteredData.filter(
            (assignment) => (assignment.reviewer_username || "") === reviewerOpt.value
          );
        }
      }

      setAssignments(filteredData);

      // Show toast if no results match the filters
      if (filteredData.length === 0 && (assigneeOpt?.value || reviewerOpt?.value)) {
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "info",
          title: "ไม่พบงาน",
          text: `ไม่มีงานที่ตรงกับตัวกรองผู้รับงาน${assigneeOpt?.label ? ` (${assigneeOpt.label})` : ""}${reviewerOpt?.label ? ` และผู้รีวิว (${reviewerOpt.label})` : ""
            }`,
          showConfirmButton: false,
          timer: 3000,
        });
      }

      // Toast for near-due assignments
      const near = filteredData.filter((r) => isDueToday(r) || isDueSoon(r) || isOverdue(r));
      if (!shownToastRef.current && near.length > 0) {
        shownToastRef.current = true;
        const top3 = near
          .slice(0, 3)
          .map(
            (r) =>
              `<div class="text-start"><strong>${escapeHtml(r.title || "-")}</strong><br/><span class="text-muted small">${escapeHtml(
                r.company_name || "-"
              )}</span> • <span class="badge bg-dark">${fmtDate(r.due_date)}</span></div>`
          )
          .join("");
        Swal.fire({
          toast: true,
          position: "top-end",
          icon: "warning",
          title: `มีงานใกล้ครบกำหนด ${near.length} รายการ`,
          html: top3,
          showConfirmButton: false,
          timer: 6000,
          timerProgressBar: true,
        });
      }
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to load assignments", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    reload();
  }, [q, pickCompany, pickCategory, status, assigneeOpt, reviewerOpt, df, dt, onlyMine]);

  // ===== Real-time (Socket) เฉพาะ Assignments =====
  useAssignmentsSocket({
    baseUrl: API_BASE,                             // ใช้ URL เดียวกับ REST
    token: localStorage.getItem("token"),          // JWT ที่คุณตั้งใน axios interceptor
    username: me?.username,                        // join room user:{username}
    enabled: enableSocket && !!me?.username,       // เปิดเมื่ออยู่แท็บ Assignments และรู้ username แล้ว
    onSoftReload: () => reload(),                  // ให้ refetch ตาม filter ปัจจุบัน (ถูกและชัวร์)
    onPatch: ({ id, diff } = {}) => {
      if (!id || !diff) return;

      // ถ้า field ที่มีผลต่อการกรองเปลี่ยนไป → ควร reload
      const affectFilters = ["status", "assignee_username", "company_id", "category_id", "priority", "due_date", "title", "description"];
      let needReload = affectFilters.some(k => Object.prototype.hasOwnProperty.call(diff, k));

      setAssignments((prev) => {
        const idx = prev.findIndex((r) => r.id === id);
        if (idx === -1) {
          needReload = true; // แถวอาจหลุดจากหน้าปัจจุบัน ให้รีโหลดครั้งนึง
          return prev;
        }
        const next = prev.slice();
        next[idx] = { ...prev[idx], ...diff };
        return next;
      });

      if (needReload) reload();
    },
    onDueAlert: ({ id, kind, title, company_name, due_date } = {}) => {
      // Toast แจ้งเตือนแบบเรียลไทม์
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: kind === "overdue" ? "error" : "warning",
        title: kind === "today" ? "D-Day" : kind === "overdue" ? "Overdue" : "Due Soon",
        html: `<div class="text-start">
               <strong>${(title || "-").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</strong><br/>
               <span class="text-muted small">${(company_name || "-").replaceAll("<", "&lt;").replaceAll(">", "&gt;")}</span>
               • <span class="badge bg-dark">${due_date || "-"}</span>
             </div>`,
        showConfirmButton: false,
        timer: 6000,
        timerProgressBar: true,
      });
    },
  });

  useEffect(() => {
    reload(); // initial
    // eslint-disable-next-line
  }, []);

  // load suggested assignees when category changes
  useEffect(() => {
    if (!form.category_id) {
      setSuggest([]);
      return;
    }
    (async () => {
      try {
        const { data } = await api.get(`${ASSIGN_BASE}/suggest/assignees`, {
          params: { category_id: form.category_id },
        });
        setSuggest(data || []);
      } catch {
        setSuggest([]);
      }
    })();
  }, [form.category_id]);

  // sync reviewer เป็นบัญชีที่ล็อกอิน (เฉพาะกรณีฟอร์มสร้างใหม่)
  useEffect(() => {
    if (me?.username && !form.id) {
      setForm((f) => ({ ...f, reviewer_username: me.username }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const clearForm = () => {
    setForm({
      id: null,
      company_id: "",
      title: "",
      description: "",
      category_id: "",
      priority: "Normal",
      status: "Open",
      assignee_username: "",
      reviewer_username: me?.username || "",
      due_date: "",
    });
    setFormCompanyOpt(null);
    setFormAssigneeOpt(null);
  };


  // --- แทนที่ fillForEdit เดิม ---
  const fillForEdit = (row) => {
    setForm({
      id: row.id,
      company_id: row.company_id,
      title: row.title || "",
      description: row.description || "",
      category_id: row.category_id || "",
      priority: row.priority || "Normal",
      status: row.status || "Open",
      assignee_username: row.assignee_username || "",
      reviewer_username: row.reviewer_username || me?.username || "",
      due_date: row.due_date || "",
      _orig_status: row.status || "open", // ✅ เก็บสถานะเดิม
    });
    setFormCompanyOpt(
      row.company_id
        ? { value: row.company_id, label: `${row.company_name}${row.tax_id ? ` (${row.tax_id})` : ""}` }
        : null
    );
    setFormAssigneeOpt(row.assignee_username ? { value: row.assignee_username, label: row.assignee_username } : null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };



  const doDelete = async (row) => {
    const c = await Swal.fire({
      title: "ลบงานนี้?",
      text: row.title,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
    });
    if (!c.isConfirmed) return;
    try {
      await api.delete(`${ASSIGN_BASE}/assignments/${row.id}`);
      await reload();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Delete failed", "error");
    }
  };

  // --- แทนที่ doSave เดิม ---
  const doSave = async (ev) => {
    ev.preventDefault();
    if (!form.company_id || !form.title) {
      Swal.fire("Oops", "กรอก company และ title ให้ครบ", "warning");
      return;
    }
    try {
      setFormBusy(true);
      const payload = {
        // copy เฉพาะฟิลด์ที่ต้องใช้ (กันส่ง _orig_status ไป)
        id: form.id ?? null,
        company_id: form.company_id,
        title: form.title,
        description: form.description,
        category_id: form.category_id,
        priority: form.priority,
        status: form.status,
        assignee_username: form.assignee_username,
        reviewer_username: me?.username || form.reviewer_username || null,
        due_date: form.due_date || null,
      };

      if (form.id) {
        // ✅ ถ้าสถานะไม่เปลี่ยน ให้ลบ status ออกจาก payload
        if ((form._orig_status || null) === (form.status || null)) {
          delete payload.status;
        }
        await api.patch(`${ASSIGN_BASE}/assignments/${form.id}`, payload);
      } else {
        await api.post(`${ASSIGN_BASE}/assignments`, payload);
      }
      clearForm();
      await reload();
      Swal.fire("✓", "บันทึกงานเรียบร้อย", "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Save failed", "error");
    } finally {
      setFormBusy(false);
    }
  };
  // --- แทนที่ quickStatus เดิม ---
  const quickStatus = async (row, newStatus) => {
    // ✅ กันกรณีส่งสถานะเดิมซ้ำ


    if ((row?.status || "") === newStatus) {
      Swal.fire("Info", "งานนี้อยู่ในสถานะนี้อยู่แล้ว", "info");
      return;
    }
    try {
      await api.patch(`${ASSIGN_BASE}/assignments/${row.id}`, {
        status: newStatus,
        reviewer_username: me?.username || row.reviewer_username || null,
      });
      await reload();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Update failed", "error");
    }
  };
  const startTimerForAssignment = async (row) => {
    if (!row?.id) return;

    // กันกดซ้ำ
    if (startIds[row.id]) return;
    setStartIds((m) => ({ ...m, [row.id]: true }));

    try {
      // สร้างคำอธิบายจากบริษัท + ชื่อเรื่อง (เหมือนฝั่ง Timesheet)
      const desc = `${row.company_name ? `[${row.company_name}] ` : ""}${row.title || ""}`.trim();

      // 1) เริ่มจับเวลาทันที (วันนี้, ตอนนี้)
      await api.post(`/ts/entries`, {
        date: today(),
        start_time: toSQL(new Date()),
        source: "timer",
        assignment_id: row.id,
        description: desc || row.title || "(no title)",
      });

      // 2) อัปเดตสถานะ assignment → in_progress (คง reviewer เดิมไว้ ถ้ามี)
      try {
        await api.patch(`${ASSIGN_BASE}/assignments/${row.id}`, {
          status: "in_progress",
          reviewer_username: me?.username || row.reviewer_username || null,
        });
      } catch (_) {
        // เงียบได้ ไม่ critical
      }

      // 3) รีโหลดรายการให้ sync กับ server และแจ้งผู้ใช้
      await reload();
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: "เริ่มจับเวลาแล้ว",
        text: `#${row.id} ${row.title || ""}`,
        timer: 2500,
        showConfirmButton: false,
      });
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "เริ่มจับเวลาไม่สำเร็จ", "error");
    } finally {
      setStartIds((m) => {
        const n = { ...m };
        delete n[row.id];
        return n;
      });
    }
  };

  const catNameById = (id) => {
    const c = categories.find((c) => String(c.id) === String(id));
    if (!c) return "-";
    return language === 'en' ? (c.name_en || c.name_th) : c.name_th;
  };

  const statusBadgeClass = (s) =>
    s === "done"
      ? "text-bg-success"
      : s === "blocked"
        ? "text-bg-warning"
        : s === "cancelled"
          ? "text-bg-secondary"
          : s === "ready_for_review"
            ? "text-bg-primary"
            : "text-bg-info";

  // ===== Derived: counters + filtered by dueFilter
  const nearCounts = useMemo(() => {
    const list = assignments || [];
    const c = { soon: 0, today: 0, overdue: 0 };
    list.forEach((r) => {
      if (isOverdue(r)) c.overdue++;
      else if (isDueToday(r)) c.today++;
      else if (isDueSoon(r)) c.soon++;
    });
    return c;
  }, [assignments, dueThreshold]);

  const filteredAssignments = useMemo(() => {
    const list = assignments || [];
    if (dueFilter === "all") return list;
    if (dueFilter === "overdue") return list.filter((r) => isOverdue(r));
    if (dueFilter === "today") return list.filter((r) => isDueToday(r));
    if (dueFilter === "soon") return list.filter((r) => isDueSoon(r));
    return list;
  }, [assignments, dueFilter, dueThreshold]);

  // Quick dates
  const setPreset = (type) => {
    if (type === "month") { setDf(monthStart()); setDt(monthEnd()); }
    else if (type === "7") { setDf(addDays(today(), -6)); setDt(today()); }
    else if (type === "30") { setDf(addDays(today(), -29)); setDt(today()); }
    else if (type === "year") { setDf(yearStart()); setDt(yearEnd()); }
  };

  // ถ้า toggle onlyMine -> sync assigneeOpt
  useEffect(() => {
    if (onlyMine && me?.username) {
      setAssigneeOpt({ value: me.username, label: me.username });
    } else if (!onlyMine) {
      setAssigneeOpt(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlyMine, me?.username]);

  return (
    <>
      <Section
        title="ค้นหา/กรอง Assignments"
        accent="#6610f2"
        right={
          <div className="d-flex gap-2">
            <button className="btn btn-sm btn-outline-secondary" onClick={reload} disabled={loading}>
              ↻ Refresh {loading && <SpinnerInline />}
            </button>
          </div>
        }
      >
        {/* Quick filters row */}
        <div className="row g-2 align-items-end mb-2">
          <div className="col-lg-6">
            <div className="btn-group" role="group" aria-label="Date presets">
              <input type="radio" className="btn-check" name="preset" id="presetMonth" onChange={() => setPreset("month")} />
              <label className="btn btn-sm btn-outline-dark" htmlFor="presetMonth">เดือนนี้</label>

              <input type="radio" className="btn-check" name="preset" id="preset7" onChange={() => setPreset("7")} />
              <label className="btn btn-sm btn-outline-dark" htmlFor="preset7">7 วัน</label>

              <input type="radio" className="btn-check" name="preset" id="preset30" onChange={() => setPreset("30")} />
              <label className="btn btn-sm btn-outline-dark" htmlFor="preset30">30 วัน</label>

              <input type="radio" className="btn-check" name="preset" id="presetYear" onChange={() => setPreset("year")} />
              <label className="btn btn-sm btn-outline-dark" htmlFor="presetYear">ปีนี้</label>
            </div>
          </div>
          <div className="col-lg-6 d-flex justify-content-lg-end">
            <div className="btn-group" role="group" aria-label="My toggle">
              <input type="checkbox" className="btn-check" id="onlyMine" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
              <label className={`btn btn-sm ${onlyMine ? "btn-dark" : "btn-outline-dark"}`} htmlFor="onlyMine">
                {L.filters.onlyMine}
              </label>
            </div>
          </div>
        </div>

        <div className="row g-2 align-items-end">
          <div className="col-md-4">
            <Field label={L.filters.company}>
              <AsyncSelect
                cacheOptions
                defaultOptions
                loadOptions={loadCompanyOptions}
                value={pickCompany}
                onChange={setPickCompany}
                isClearable
                placeholder={L.filters.companyPh}
                styles={rsStyles}
                classNamePrefix="react-select"
              />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label={L.filters.category}>
              <select className="form-select" value={pickCategory} onChange={(e) => setPickCategory(e.target.value)}>
                <option value="">{L.filters.all}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {(typeof localStorage !== 'undefined' && localStorage.getItem('language')) === 'en' ? (c.name_en || c.name_th) : c.name_th}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="col-md-2">
            <Field label={L.filters.status}>
              <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">{L.filters.all}</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={toSnakeCase(s)}>
                    {statusLabel(s)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="col-md-2">
            <Field label={L.filters.assignee}>
              <Select
                options={userOptions}
                value={assigneeOpt}
                onChange={setAssigneeOpt}
                isClearable={!onlyMine}
                isDisabled={onlyMine}
                isLoading={usersBusy}
                placeholder={onlyMine ? me?.username : L.form.selectUser}
                styles={rsStyles}
                classNamePrefix="react-select"
              />
              {usersBusy && <div className="form-text">{language === 'th' ? 'กำลังโหลดรายชื่อผู้ใช้…' : 'Loading users…'}</div>}
            </Field>
          </div>
          <div className="col-md-2">
            <Field label={L.filters.reviewer}>
              <Select
                options={userOptions}
                value={reviewerOpt}
                onChange={setReviewerOpt}
                isClearable={!onlyMine}
                isDisabled={onlyMine}
                isLoading={usersBusy}
                placeholder={L.form.selectUser}
                styles={rsStyles}
                classNamePrefix="react-select"
              />
              {usersBusy && <div className="form-text">{language === 'th' ? 'กำลังโหลดรายชื่อผู้ใช้…' : 'Loading users…'}</div>}
            </Field>
          </div>
          <div className="col-md-3">
            <Field label={L.filters.search}>
              <input
                className="form-control"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={L.filters.searchPh}
              />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label={L.filters.from}>
              <input type="date" className="form-control" value={df} onChange={(e) => setDf(e.target.value)} />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label={L.filters.to}>
              <input type="date" className="form-control" value={dt} onChange={(e) => setDt(e.target.value)} />
            </Field>
          </div>
          <div className="col-md-2">
            <button className="btn btn-dark w-100" onClick={reload} disabled={loading}>
              {L.filters.find} {loading && <SpinnerInline />}
            </button>
          </div>
        </div>

        {/* NEW: Due alert banner + filter toggles */}
        <div className="mt-3">
          {(nearCounts.soon + nearCounts.today + nearCounts.overdue > 0) ? (
            <div className="alert alert-warning d-flex flex-wrap justify-content-between align-items-center">
              <div className="mb-2 mb-md-0">
                🔔 {L.due.banner}{" "}
                <span className="badge text-bg-warning me-1">{L.due.soon(dueThreshold)} {nearCounts.soon}</span>
                <span className="badge text-bg-warning me-1">{L.due.today} {nearCounts.today}</span>
                <span className="badge text-bg-danger">{L.due.overdue} {nearCounts.overdue}</span>
              </div>
              <div className="d-flex flex-wrap gap-2">
                <div className="btn-group" role="group" aria-label="Due filters">
                  <input className="btn-check" type="radio" name="due" id="dueAll" checked={dueFilter === "all"} onChange={() => setDueFilter("all")} />
                  <label className="btn btn-sm btn-outline-dark" htmlFor="dueAll">{L.due.filters.all}</label>

                  <input className="btn-check" type="radio" name="due" id="dueSoon" checked={dueFilter === "soon"} onChange={() => setDueFilter("soon")} />
                  <label className="btn btn-sm btn-outline-dark" htmlFor="dueSoon">{L.due.filters.soon}</label>

                  <input className="btn-check" type="radio" name="due" id="dueToday" checked={dueFilter === "today"} onChange={() => setDueFilter("today")} />
                  <label className="btn btn-sm btn-outline-dark" htmlFor="dueToday">{L.due.filters.today}</label>

                  <input className="btn-check" type="radio" name="due" id="dueOver" checked={dueFilter === "overdue"} onChange={() => setDueFilter("overdue")} />
                  <label className="btn btn-sm btn-outline-dark" htmlFor="dueOver">{L.due.filters.overdue}</label>
                </div>
                <div className="input-group input-group-sm" style={{ width: 190 }}>
                  <span className="input-group-text">{L.due.threshold}</span>
                  <select className="form-select" value={dueThreshold} onChange={(e) => setDueThreshold(Number(e.target.value) || 3)}>
                    <option value={1}>{L.due.thresholds.d1}</option>
                    <option value={3}>{L.due.thresholds.d3}</option>
                    <option value={7}>{L.due.thresholds.d7}</option>
                  </select>
                </div>
              </div>
            </div>
          ) : (
            <div className="alert alert-success">{L.due.none}</div>
          )}
        </div>

        <hr />

        {/* ----- FORM ----- */}
        <form className="row g-2" onSubmit={doSave}>
          <div className="col-12">
            <strong>{form.id ? L.form.edit : L.form.new}</strong>{" "}
            {form.id && <Pill variant="primary">ID #{form.id}</Pill>}
          </div>
          <div className="col-md-3">
            <Field label={L.form.company}>
              <AsyncSelect
                cacheOptions
                defaultOptions
                loadOptions={loadCompanyOptions}
                value={formCompanyOpt}
                onChange={(opt) => {
                  setFormCompanyOpt(opt);
                  setForm((f) => ({ ...f, company_id: opt?.value || "" }));
                }}
                isClearable
                placeholder={L.form.companyPh}
                styles={rsStyles}
                classNamePrefix="react-select"
              />
            </Field>
          </div>
          <div className="col-md-4">
            <Field label={L.form.title}>
              <input
                className="form-control"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </Field>
          </div>

          {/* รายละเอียด + ลิงก์ */}
          <div className="col-md-5">
            <Field label={L.form.description}>
              <textarea
                rows={3}
                className="form-control"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder={L.form.descriptionPh}
              />
              <div className="form-text">{L.form.preview}</div>
              <div
                className="small border rounded p-2 bg-light"
                style={{ maxHeight: 120, overflowY: "auto", fontSize: 13 }}
                dangerouslySetInnerHTML={{ __html: linkifyHtml(form.description) }}
              />
            </Field>
          </div>

          <div className="col-md-2">
            <Field label={L.form.category}>
              <select
                className="form-select"
                value={form.category_id}
                onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
              >
                <option value="">{L.form.none}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {(typeof localStorage !== 'undefined' && localStorage.getItem('language')) === 'en' ? (c.name_en || c.name_th) : c.name_th}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="col-md-2">
            <Field label={L.form.priority}>
              <select
                className="form-select"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              >
                {["Low", "Normal", "High", "Urgent"].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {/* สถานะอิสระ */}
          <div className="col-md-3">
            <Field label={L.form.statusFree}>
              <Select
                options={STATUS_OPTIONS.map((s) => ({ value: s, label: statusLabel(s) }))}
                value={{ value: form.status, label: statusLabel(form.status) }}
                onChange={(opt) => setForm((f) => ({ ...f, status: opt?.value || "open" }))}
                isClearable={false}
                styles={rsStyles}
                classNamePrefix="react-select"
                menuPortalTarget={document.body} // Add this prop
              />
            </Field>
          </div>

          {/* ผู้รับงาน + แนะนำ */}
          <div className="col-md-3" ref={suggestRef}>
            <Field label={L.form.assignee}>
              <div className="input-group">
                <Select
                  options={userOptions}
                  value={formAssigneeOpt}
                  onChange={(opt) => {
                    setFormAssigneeOpt(opt);
                    setForm((f) => ({ ...f, assignee_username: opt?.value || "" }));
                  }}
                  isClearable
                  isLoading={usersBusy}
                  placeholder={L.form.selectUser}
                  styles={rsStyles}
                  classNamePrefix="react-select"
                  className="flex-grow-1"
                  menuPortalTarget={document.body} // <<< ADD THIS LINE
                />
                {suggest.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setOpenSuggest((x) => !x)}
                    title="แนะนำ (ตามหมวดงาน)"
                  >
                    แนะนำ ▾
                  </button>
                )}
              </div>
              {openSuggest && suggest.length > 0 && (
                <div className="border rounded bg-white shadow-sm mt-1" style={{ zIndex: 10 }}>
                  {suggest.map((s, i) => (
                    <button
                      key={i}
                      type="button"
                      className="dropdown-item"
                      onClick={() => {
                        const opt = { value: s.username, label: s.username };
                        setFormAssigneeOpt(opt);
                        setForm((f) => ({ ...f, assignee_username: s.username }));
                        setOpenSuggest(false);
                      }}
                    >
                      {s.username} {s.role === "lead" && <span className="badge text-bg-dark ms-1">lead</span>}
                    </button>
                  ))}
                </div>
              )}
              {usersBusy && <div className="form-text">{language === 'th' ? 'กำลังโหลดรายชื่อผู้ใช้…' : 'Loading users…'}</div>}
            </Field>
          </div>

          {/* ผู้รีวิว (ล็อกอิน) */}
          <div className="col-md-3">
            <Field label={L.form.reviewerAuto}>
              <input className="form-control" value={me?.username || ""} disabled />
            </Field>
          </div>

          <div className="col-md-2">
            <Field label={L.form.dueDate}>
              <input
                type="date"
                className="form-control"
                value={form.due_date || ""}
                onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))}
              />
            </Field>
          </div>
          <div className="col-md-3 d-flex align-items-end gap-2">
            <button className="btn btn-primary" disabled={formBusy}>
              {formBusy ? "กำลังบันทึก..." : form.id ? "บันทึกการแก้ไข" : "สร้าง"}
            </button>
            <button className="btn btn-outline-secondary" type="button" onClick={clearForm} disabled={formBusy}>
              ล้างฟอร์ม
            </button>
          </div>
        </form>
      </Section>

      {/* ===== Card View ===== */}
      <Section title={L.list.title(filteredAssignments.length, assignments.length)} accent="#20c997">
        {loading && (
          <div className="row g-4">
            {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
          </div>
        )}
        {!loading && filteredAssignments.length === 0 && (
          <div className="text-center text-muted py-4">ไม่พบข้อมูล</div>
        )}

        {!loading && filteredAssignments.length > 0 && (
          <div className="row g-4">
            {filteredAssignments.map((r) => {
              const pct = STATUS_PROGRESS[r.status] ?? 0;
              const barColor = statusColor(r.status);

              return (
                <div key={r.id} className="col-12 col-md-6 col-lg-4">
                  <div
                    className="ts-card card h-100 border-0"
                    style={{
                      background: statusBg(r.status),
                      borderLeft: `6px solid ${cardBorderColor(r)}`,
                      minHeight: 340,
                      display: "flex",
                      flexDirection: "column",
                    }}
                  >
                    {/* Hover toolbar */}
                    <div className="ts-toolbar">
                      <button
                        className="btn btn-sm ts-ghost-btn"
                        onClick={() => startTimerForAssignment(r)}
                        title="เริ่ม/ทำต่อ"
                        disabled={!!startIds[r.id]}
                      >
                        {startIds[r.id] ? "…" : "▶︎"}
                      </button>                      <button className="btn btn-sm ts-ghost-btn" onClick={() => quickStatus(r, "blocked")} title="ติดขัด">⛔</button>
                      <button className="btn btn-sm ts-ghost-btn" onClick={() => quickStatus(r, "ready_for_review")} title="ส่งตรวจ">📝</button>
                      <button className="btn btn-sm ts-ghost-btn" onClick={() => quickStatus(r, "done")} title="เสร็จสิ้น">✓</button>
                    </div>

                    {/* Header */}
                    <div className="ts-card-header">
                      <div className="d-flex justify-content-between align-items-start">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <TextEllipsis lines={2} className="ts-title">
                            {r.title}
                          </TextEllipsis>
                          <div className="ts-meta mt-1">
                            <span className="ts-chip">
                              <span className="dot" style={{ background: barColor }} />
                              {r.company_name || "-"}
                              {r.tax_id && <span className="text-muted"> ({r.tax_id})</span>}
                            </span>
                            <span className="ts-chip">
                              📅 {fmtDate(r.due_date)}
                            </span>
                            <span className="ts-chip">
                              {dueBadge(r)}
                            </span>
                          </div>
                        </div>
                        <div className="text-end">
                          <span className={`badge text-bg-${prioBadge(r.priority)} ms-2`} style={{ fontSize: 13 }}>
                            {r.priority}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Body */}
                    {/* Body */}
                    <div className="card-body pt-2" style={{ flex: 1, minHeight: 120 }}>
                      {r.description && (
                        <HtmlClamp html={linkifyHtml(r.description)} lines={4} />
                      )}

                      {/* Badges */}
                      <div className="ts-badges">
                        <span className="ts-chip">
                          🏷️ <strong className="ms-1">{catNameById(r.category_id)}</strong>
                        </span>
                        <span className="ts-chip">
                          <span className="ts-avatar" style={{ background: colorFor(r.assignee_username) }}>
                            {initials(r.assignee_username)}
                          </span>
                          {r.assignee_username || "-"}
                        </span>
                        <span className={`badge ${statusBadgeClass(r.status)}`}>{statusLabel(r.status)}</span>
                      </div>

                      {/* Progress */}
                      <div className="mt-3 ts-progress" role="progressbar"
                        aria-valuemin="0" aria-valuemax="100" aria-valuenow={pct}>
                        <span style={{ width: `${pct}%`, background: barColor }} />
                      </div>
                      <div className="d-flex justify-content-between align-items-center mt-1 small text-muted">
                        <span>Progress</span>
                        <span className="fw-semibold">{pct}%</span>
                      </div>

                      {/* ✅ เวลา final_time_seconds */}
                      {r.final_time_seconds !== undefined && (
                        <div className="mt-2 small">
                          ⏱ <strong>{fmtDuration(r.final_time_seconds)}</strong>
                        </div>
                      )}

                      <div className="ts-divider" />
                      <div className="d-flex justify-content-between align-items-center">
                        <div className="small text-muted">
                          สร้างโดยรีวิว: <strong>{r.reviewer_username || "-"}</strong>
                        </div>
                        <div className="d-flex gap-2">
                          <button className="btn btn-sm btn-outline-primary"
                            onClick={() => fillForEdit(r)} title="แก้ไข">แก้ไข</button>
                          <button className="btn btn-sm btn-outline-danger"
                            onClick={() => doDelete(r)} title="ลบ">ลบ</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

          </div>
        )}
        {filteredAssignments.length > 10 && (
          <div className="text-center mt-3">
            <span className="badge text-bg-light px-3 py-2" style={{ fontSize: 15 }}>
              แสดง {filteredAssignments.length} รายการ — ใช้ตัวกรองเพื่อค้นหา/จำกัดผลลัพธ์
            </span>
          </div>
        )}
      </Section >
    </>
  );
}

/* =========================================
   COMPANIES + TAGS (+ Add/Edit Company Modal)
========================================= */
function CompaniesPane() {
  const [q, setQ] = useState("");
  const [companies, setCompanies] = useState([]);
  const [sel, setSel] = useState(null);
  const [tags, setTags] = useState([]);
  const [newTag, setNewTag] = useState("");
  const [loading, setLoading] = useState(false);

  // Busy state สำหรับการลบรายแถว
  const [delBusyId, setDelBusyId] = useState(null);

  // Modal: Add Company
  const [showAdd, setShowAdd] = useState(false);
  const [addBusy, setAddBusy] = useState(false);
  const [addForm, setAddForm] = useState({ company_name: "", tax_id: "" });

  // Modal: Edit Company
  const [showEdit, setShowEdit] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [editForm, setEditForm] = useState({ company_id: null, company_name: "", tax_id: "" });

  const openAdd = () => setShowAdd(true);
  const closeAdd = () => {
    setShowAdd(false);
    setAddForm({ company_name: "", tax_id: "" });
  };

  const openEdit = (company) => {
    setEditForm({ ...company });
    setShowEdit(true);
  };
  const closeEdit = () => {
    setShowEdit(false);
    setEditForm({ company_id: null, company_name: "", tax_id: "" });
  };

  const search = async () => {
    try {
      setLoading(true);
      const { data } = await api.get(`/assign/companies`, { params: { q } });
      setCompanies(data || []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Load companies failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const loadTags = async (company_id) => {
    try {
      const { data } = await api.get(`/assign/companies/${company_id}/tags`);
      setTags(data || []);
    } catch {
      setTags([]);
    }
  };

  const addTag = async () => {
    if (!sel) return;
    if (!newTag.trim()) return;
    try {
      await api.post(`/assign/companies/${sel.company_id}/tags`, { tag: newTag.trim() });
      setNewTag("");
      await loadTags(sel.company_id);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Add tag failed", "error");
    }
  };

  const delTag = async (t) => {
    if (!sel) return;
    try {
      await api.delete(`/assign/companies/${sel.company_id}/tags/${encodeURIComponent(t)}`);
      await loadTags(sel.company_id);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Delete tag failed", "error");
    }
  };

  // ✅ เพิ่มบริษัทใหม่
  const doAddCompany = async (e) => {
    e?.preventDefault?.();
    if (!addForm.company_name.trim()) {
      Swal.fire("Oops", "กรอกชื่อบริษัท", "warning");
      return;
    }
    try {
      setAddBusy(true);
      await api.post(`/assign/companies`, {
        company_name: addForm.company_name.trim(),
        ...(addForm.tax_id.trim() ? { tax_id: addForm.tax_id.trim() } : {}),
      });
      Swal.fire("✓", "เพิ่มบริษัทเรียบร้อย", "success");
      closeAdd();
      await search();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Add company failed", "error");
    } finally {
      setAddBusy(false);
    }
  };

  // ✏️ แก้ไขบริษัท
  const doUpdateCompany = async (e) => {
    e?.preventDefault?.();
    if (!editForm.company_name.trim()) {
      Swal.fire("Oops", "กรอกชื่อบริษัท", "warning");
      return;
    }
    try {
      setEditBusy(true);
      await api.put(`/assign/companies/${editForm.company_id}`, {
        company_name: editForm.company_name.trim(),
        ...(editForm.tax_id?.trim() ? { tax_id: editForm.tax_id.trim() } : {}),
      });
      Swal.fire("✓", "แก้ไขข้อมูลเรียบร้อย", "success");
      closeEdit();
      await search();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Update company failed", "error");
    } finally {
      setEditBusy(false);
    }
  };

  // 🗑️ ลบบริษัท
  const doDeleteCompany = async (company) => {
    const c = await Swal.fire({
      title: "ลบบริษัทนี้?",
      html: `<div class="text-start">
               <div class="fw-semibold">${company.company_name}</div>
               <div class="text-muted small">Tax ID: ${company.tax_id || "-"}</div>
             </div>`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#dc3545",
    });
    if (!c.isConfirmed) return;

    try {
      setDelBusyId(company.company_id);
      await api.delete(`/assign/companies/${company.company_id}`);
      setCompanies((prev) => prev.filter((x) => x.company_id !== company.company_id));
      if (sel?.company_id === company.company_id) {
        setSel(null);
        setTags([]);
      }
      Swal.fire("✓", "ลบบริษัทเรียบร้อย", "success");
    } catch (e) {
      const status = e?.response?.status;
      const msg =
        e?.response?.data?.error ||
        (status === 409
          ? "ไม่สามารถลบได้: บริษัทถูกอ้างอิงในงาน (assignments)"
          : "Delete company failed");
      Swal.fire("Oops", msg, "error");
    } finally {
      setDelBusyId(null);
    }
  };

  return (
    <>
      <Section
        title="ค้นหาบริษัท"
        accent="#fd7e14"
        right={
          <button className="btn btn-sm btn-dark" onClick={openAdd}>
            + เพิ่มบริษัท
          </button>
        }
      >
        <div className="row g-2">
          <div className="col-md-7">
            <div className="input-group">
              <input
                className="form-control"
                placeholder="ชื่อหรือเลขผู้เสียภาษี"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && search()}
              />
              <button className="btn btn-outline-dark" onClick={search}>
                ค้นหา {loading && <SpinnerInline />}
              </button>
            </div>
          </div>
        </div>

        <div className="table-responsive mt-3">
          <table className="table table-sm align-middle">
            <thead className="table-light">
              <tr>
                <th>บริษัท</th>
                <th>Tax ID</th>
                <th style={{ width: 320 }} className="text-end">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.company_id}>
                  <td className="fw-semibold">{c.company_name}</td>
                  <td>{c.tax_id || "-"}</td>
                  <td className="text-end">
                    <div className="btn-group">
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => {
                          setSel(c);
                          loadTags(c.company_id);
                        }}
                        disabled={delBusyId === c.company_id}
                      >
                        จัดการแท็ก
                      </button>
                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => openEdit(c)}
                        disabled={delBusyId === c.company_id}
                      >
                        แก้ไข
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => doDeleteCompany(c)}
                        disabled={delBusyId === c.company_id}
                        title="ลบบริษัทนี้"
                      >
                        {delBusyId === c.company_id ? (
                          <>
                            กำลังลบ…
                            <SpinnerInline />
                          </>
                        ) : (
                          "ลบ"
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {companies.length === 0 && (
                <tr>
                  <td colSpan={3} className="text-center text-muted py-4">
                    พิมพ์เพื่อค้นหา…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>

      {sel && (
        <Section
          title={`แท็กของบริษัท: ${sel.company_name} (${sel.tax_id || "-"})`}
          accent="#198754"
          right={
            <button
              className="btn btn-sm btn-outline-danger"
              onClick={() => doDeleteCompany(sel)}
              disabled={delBusyId === sel.company_id}
              title="ลบบริษัทนี้"
            >
              {delBusyId === sel.company_id ? (
                <>
                  กำลังลบ…
                  <SpinnerInline />
                </>
              ) : (
                "ลบบริษัทนี้"
              )}
            </button>
          }
        >
          <div className="mb-2">
            {tags.map((t, i) => (
              <span key={`${t}-${i}`} className="badge text-bg-light me-2">
                {t}{" "}
                <button
                  className="btn btn-sm btn-link text-danger p-0 ms-1"
                  onClick={() => delTag(t)}
                >
                  ลบ
                </button>
              </span>
            ))}
            {tags.length === 0 && <span className="text-muted">ยังไม่มีแท็ก</span>}
          </div>
          <div className="input-group" style={{ maxWidth: 420 }}>
            <input
              className="form-control"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              placeholder="เพิ่มแท็กใหม่…"
            />
            <button className="btn btn-dark" onClick={addTag}>
              เพิ่ม
            </button>
          </div>
        </Section>
      )}

      {/* Modal: Add Company */}
      {showAdd && (
        <div
          className="modal d-block"
          tabIndex="-1"
          onClick={closeAdd}
          style={{ backgroundColor: "rgba(0,0,0,0.35)" }}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">เพิ่มบริษัทใหม่</h5>
                <button type="button" className="btn-close" onClick={closeAdd} />
              </div>
              <form onSubmit={doAddCompany}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">
                      ชื่อบริษัท <span className="text-danger">*</span>
                    </label>
                    <input
                      className="form-control"
                      value={addForm.company_name}
                      onChange={(e) =>
                        setAddForm((f) => ({ ...f, company_name: e.target.value }))
                      }
                      placeholder="เช่น เนส คอร์ปอเรชั่น (ประเทศไทย) จำกัด"
                      required
                    />
                  </div>
                  <div className="mb-2">
                    <label className="form-label">Tax ID (ไม่บังคับ)</label>
                    <input
                      className="form-control"
                      value={addForm.tax_id}
                      onChange={(e) =>
                        setAddForm((f) => ({ ...f, tax_id: e.target.value }))
                      }
                      placeholder="เช่น 0105559999999"
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={closeAdd}>
                    ยกเลิก
                  </button>
                  <button type="submit" className="btn btn-dark" disabled={addBusy}>
                    บันทึก {addBusy && <SpinnerInline />}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Company */}
      {showEdit && (
        <div
          className="modal d-block"
          tabIndex="-1"
          onClick={closeEdit}
          style={{ backgroundColor: "rgba(0,0,0,0.35)" }}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">แก้ไขข้อมูลบริษัท</h5>
                <button type="button" className="btn-close" onClick={closeEdit} />
              </div>
              <form onSubmit={doUpdateCompany}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">
                      ชื่อบริษัท <span className="text-danger">*</span>
                    </label>
                    <input
                      className="form-control"
                      value={editForm.company_name}
                      onChange={(e) =>
                        setEditForm((f) => ({ ...f, company_name: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="mb-2">
                    <label className="form-label">Tax ID (ไม่บังคับ)</label>
                    <input
                      className="form-control"
                      value={editForm.tax_id || ""}
                      onChange={(e) =>
                        setEditForm((f) => ({ ...f, tax_id: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={closeEdit}>
                    ยกเลิก
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={editBusy}>
                    บันทึก {editBusy && <SpinnerInline />}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


/* =========================================
   CATEGORIES + MEMBERS
========================================= */
function CategoriesPane({ users = [], usersBusy = false }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ id: null, code: "", name_th: "", name_en: "", is_active: 1 });
  const [members, setMembers] = useState([]);
  const [selId, setSelId] = useState(null);
  const [newMem, setNewMem] = useState({ username: "", role: "member" });

  const [newMemOpt, setNewMemOpt] = useState(null);
  const [busy, setBusy] = useState(false);

  const userOptions = useMemo(() => users.map(userToOption), [users]);

  const load = async () => {
    try {
      const { data } = await api.get(`/assign/categories`);
      setRows(data || []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Load categories failed", "error");
    }
  };
  useEffect(() => {
    load();
  }, []);

  const edit = (r) =>
    setForm({
      id: r.id,
      code: r.code,
      name_th: r.name_th,
      name_en: r.name_en || "",
      is_active: r.is_active ? 1 : 0,
    });
  const reset = () => setForm({ id: null, code: "", name_th: "", name_en: "", is_active: 1 });

  const save = async (e) => {
    e.preventDefault();
    if (!form.code || !form.name_th) return Swal.fire("Oops", "กรอก code/name_th", "warning");
    try {
      setBusy(true);
      if (form.id) await api.patch(`/assign/categories/${form.id}`, form);
      else await api.post(`/assign/categories`, form);
      reset();
      await load();
    } catch (err) {
      Swal.fire("Oops", err?.response?.data?.error || "Save failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const loadMembers = async (id) => {
    setSelId(id);
    try {
      const { data } = await api.get(`/assign/categories/${id}/members`);
      setMembers(data || []);
    } catch {
      setMembers([]);
    }
  };

  const addMember = async () => {
    if (!selId) return;
    if (!newMem.username) return;
    try {
      await api.post(`/assign/categories/${selId}/members`, newMem);
      setNewMem({ username: "", role: "member" });
      setNewMemOpt(null);
      await loadMembers(selId);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Add member failed", "error");
    }
  };

  const delMember = async (username) => {
    if (!selId) return;
    try {
      await api.delete(`/assign/categories/${selId}/members/${encodeURIComponent(username)}`);
      await loadMembers(selId);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Remove member failed", "error");
    }
  };

  return (
    <>
      <Section title="หมวดงาน (Work Categories)" accent="#6f42c1">
        <form className="row g-2" onSubmit={save}>
          <div className="col-md-2">
            <Field label="Code">
              <input className="form-control" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} />
            </Field>
          </div>
          <div className="col-md-4">
            <Field label="ชื่อ (TH)">
              <input className="form-control" value={form.name_th} onChange={(e) => setForm((f) => ({ ...f, name_th: e.target.value }))} />
            </Field>
          </div>
          <div className="col-md-4">
            <Field label="Name (EN)">
              <input className="form-control" value={form.name_en} onChange={(e) => setForm((f) => ({ ...f, name_en: e.target.value }))} />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="Active">
              <select className="form-select" value={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: Number(e.target.value) }))}>
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </select>
            </Field>
          </div>
          <div className="col-12 d-flex gap-2">
            <button className="btn btn-dark" disabled={busy}>
              {busy ? "กำลังบันทึก..." : form.id ? "บันทึกแก้ไข" : "เพิ่มใหม่"}
            </button>
            <button type="button" className="btn btn-outline-secondary" onClick={reset} disabled={busy}>
              ล้าง
            </button>
          </div>
        </form>

        <div className="table-responsive mt-3">
          <table className="table table-sm align-middle">
            <thead className="table-light">
              <tr>
                <th>Code</th>
                <th>Name TH</th>
                <th>Name EN</th>
                <th>Active</th>
                <th style={{ width: 220 }} className="text-end">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="fw-semibold">{r.code}</td>
                  <td>{r.name_th}</td>
                  <td>{r.name_en || "-"}</td>
                  <td>{r.is_active ? <span className="badge text-bg-success">Yes</span> : <span className="badge text-bg-secondary">No</span>}</td>
                  <td className="text-end">
                    <RowActions>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => edit(r)}>
                        แก้ไข
                      </button>
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => loadMembers(r.id)}>
                        สมาชิก
                      </button>
                    </RowActions>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted py-4">
                    ยังไม่มีหมวดงาน
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>

      {selId && (
        <Section title={`สมาชิกหมวดงาน #${selId}`} accent="#20c997">
          <div className="row g-2 align-items-end">
            <div className="col-md-4">
              <Field label="username">
                <Select
                  options={userOptions}
                  value={newMemOpt}
                  onChange={(opt) => {
                    setNewMem((m) => ({ ...m, username: opt?.value || "" }));
                    setNewMemOpt(opt);
                  }}
                  isClearable
                  isLoading={usersBusy}
                  placeholder="เลือกผู้ใช้…"
                  styles={rsStyles}
                  classNamePrefix="react-select"
                />
                {usersBusy && <div className="form-text">กำลังโหลดรายชื่อผู้ใช้…</div>}
              </Field>
            </div>
            <div className="col-md-3">
              <Field label="บทบาท">
                <select className="form-select" value={newMem.role} onChange={(e) => setNewMem((m) => ({ ...m, role: e.target.value }))}>
                  <option value="member">member</option>
                  <option value="lead">lead</option>
                </select>
              </Field>
            </div>
            <div className="col-md-3">
              <button className="btn btn-dark w-100" onClick={addMember}>
                เพิ่ม/อัปเดต
              </button>
            </div>
          </div>

          <div className="table-responsive mt-3">
            <table className="table table-sm">
              <thead className="table-light">
                <tr>
                  <th>username</th>
                  <th>role</th>
                  <th style={{ width: 140 }} className="text-end">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.username}>
                    <td>{m.username}</td>
                    <td>{m.role}</td>
                    <td className="text-end">
                      <button className="btn btn-sm btn-outline-danger" onClick={() => delMember(m.username)}>
                        ลบ
                      </button>
                    </td>
                  </tr>
                ))}
                {members.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center text-muted py-4">
                      ยังไม่มีสมาชิก
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </>
  );
}

/* =========================================
   REPORTS (from timesheet_admin.js) + Graphs + Compliance + Drill-down
========================================= */
function ReportsPane({ users = [], usersBusy = false }) {
  const language = (typeof localStorage !== 'undefined' && localStorage.getItem('language')) || 'th';
  // summary/day
  const [day, setDay] = useState(today());
  const [dayData, setDayData] = useState(null);
  const [busyDay, setBusyDay] = useState(false);

  // ผู้ใช้ (สำหรับกรอง/ส่งออก)
  const userOptions = useMemo(() => users.map(userToOption), [users]);
  const [username, setUsername] = useState("");
  const [usernameOpt, setUsernameOpt] = useState(null);

  // --- Monthly per user ---
  const [mUsersYM, setMUsersYM] = useState(dayjs().format("YYYY-MM")); // YYYY-MM
  const [mUsersBusy, setMUsersBusy] = useState(false);
  const [mUsersRows, setMUsersRows] = useState([]);

  // breakdown รายวันภายในเดือน (modal)
  const [mShowDaily, setMShowDaily] = useState(false);
  const [mDailyUser, setMDailyUser] = useState("");
  const [mDailyBusy, setMDailyBusy] = useState(false);
  const [mDailyRows, setMDailyRows] = useState([]); // [{ work_date, total_minutes, net_minutes }]

  const ymToRange2 = (ym) => {
    const base = dayjs(`${ym}-01`);
    return {
      df: base.startOf("month").format("YYYY-MM-DD"),
      dt: base.endOf("month").format("YYYY-MM-DD"),
    };
  };

  // helper แปลงนาที → ชั่วโมงทศนิยม
  const minToHours = (mins) => Math.round(((mins || 0) / 60) * 100) / 100;

  // โหลดสรุป “ต่อผู้ใช้” ทั้งเดือน (เรียง net_minutes desc)
  const loadMonthlyPerUser = async () => {
    if (!mUsersYM) return;
    const { df, dt } = ymToRange2(mUsersYM);
    try {
      setMUsersBusy(true);
      const { data } = await api.get(`${ADMIN_BASE}/summary/range`, {
        params: {
          date_from: df,
          date_to: dt,
          group: "user",
          net: 1,
          username: username || undefined,
        },
      });
      const rows = (data?.rows || [])
        .map((r) => ({
          ...r,
          _net_hours: minToHours(r.net_minutes),
          _total_hours: minToHours(r.total_minutes),
          _pct: (r.total_minutes || 0) > 0 ? (r.net_minutes || 0) / (r.total_minutes || 1) : 0,
        }))
        .sort((a, b) => (b.net_minutes || 0) - (a.net_minutes || 0) || a.username?.localeCompare(b.username || "") || 0);
      setMUsersRows(rows);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "โหลดสรุปรายเดือน (ต่อผู้ใช้) ไม่สำเร็จ", "error");
      setMUsersRows([]);
    } finally {
      setMUsersBusy(false);
    }
  };

  // เปิด modal รายวันของ user ในเดือนนั้น
  const openMonthlyDaily = async (u) => {
    const { df, dt } = ymToRange2(mUsersYM);
    setMDailyUser(u);
    setMShowDaily(true);
    setMDailyRows([]);
    try {
      setMDailyBusy(true);
      const { data } = await api.get(`${ADMIN_BASE}/summary/range`, {
        params: { date_from: df, date_to: dt, group: "day", username: u, net: 1 },
      });
      const rows = (data?.rows || []).sort((a, b) => (a.work_date || "").localeCompare(b.work_date || ""));
      setMDailyRows(rows);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "โหลดรายวันของผู้ใช้นี้ไม่สำเร็จ", "error");
    } finally {
      setMDailyBusy(false);
    }
  };
  const closeMonthlyDaily = () => {
    setMShowDaily(false);
    setMDailyRows([]);
    setMDailyUser("");
  };

  useEffect(() => {
    setUsername(usernameOpt?.value || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usernameOpt]);

  // drill-down entries
  const [showEntries, setShowEntries] = useState(false);
  const [entriesUser, setEntriesUser] = useState("");
  const [entriesDate, setEntriesDate] = useState("");
  const [entries, setEntries] = useState([]);
  const [entriesBusy, setEntriesBusy] = useState(false);

  // ===== Daily summary =====
  const loadDay = async () => {
    try {
      setBusyDay(true);
      const { data } = await api.get(`${ADMIN_BASE}/summary/day`, { params: { date: day } });
      setDayData(data || null);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Load fail", "error");
    } finally {
      setBusyDay(false);
    }
  };

  // entries drill-down (รายรายการในวันนั้น)
  const openEntries = async (u, d) => {
    setEntriesUser(u);
    setEntriesDate(d);
    setShowEntries(true);
    setEntries([]);
    try {
      setEntriesBusy(true);
      const { data } = await api.get(`${ADMIN_BASE}/entries`, { params: { username: u, date: d } });
      setEntries(data || []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Load entries failed", "error");
      setEntries([]);
    } finally {
      setEntriesBusy(false);
    }
  };
  const closeEntries = () => {
    setShowEntries(false);
    setEntries([]);
  };

  // ===== Export: Monthly Excel (รวมแผ่น Monthly Entries ที่มี Description) =====
  const exportMonthlyExcel = async (forUser) => {
    if (!mUsersYM) return;
    const { df, dt } = ymToRange2(mUsersYM);
    const fileName = `timesheet_monthly_${mUsersYM}${forUser ? `_${forUser}` : ""}.xlsx`;
    try {
      const resp = await api.get(`${ADMIN_BASE}/export/monthly-excel`, {
        params: { date_from: df, date_to: dt, username: forUser || undefined },
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([resp.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Export Excel ล้มเหลว", "error");
    }
  };

  return (
    <>
      <UserTimerSheetDashboard />
      <TimesheetDashboardAssign api={api} />

      {/* ===== Daily summary ===== */}
      <Section
        title="สรุปรายวัน (ต่อผู้ใช้)"
        accent="#0d6efd"
        right={
          <button className="btn btn-sm btn-primary" onClick={loadDay}>
            โหลด {busyDay && <SpinnerInline />}
          </button>
        }
      >
        <div className="row g-2 align-items-end">
          <div className="col-md-3">
            <Field label="วันที่">
              <input type="date" className="form-control" value={day} onChange={(e) => setDay(e.target.value)} />
            </Field>
          </div>
        </div>
        {dayData && (
          <>
            <div className="mb-2 text-muted">
              วันที่: <strong>{dayData.date}</strong>
            </div>
            <div className="mb-2">
              รวมผู้ใช้งาน: <strong>{dayData.overall?.active_users || 0}</strong> คน | รวมเวลา(นาที):{" "}
              <strong>{dayData.overall?.total_minutes_sum || 0}</strong>
            </div>
            <div className="table-responsive">
              <table className="table table-sm align-middle">
                <thead className="table-light">
                  <tr>
                    <th>username</th>
                    <th>todos</th>
                    <th>total(min)</th>
                    <th>net(min)</th>
                    <th>first</th>
                    <th>last</th>
                    <th style={{ width: 130 }} className="text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(dayData.byUser || []).map((r) => (
                    <tr key={r.username}>
                      <td className="fw-semibold">{r.username}</td>
                      <td>{r.todos_count}</td>
                      <td>{r.total_minutes}</td>
                      <td>{r.net_minutes}</td>
                      <td>{fmtDateTime(r.first_start)}</td>
                      <td>{fmtDateTime(r.last_end)}</td>
                      <td className="text-end">
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => openEntries(r.username, dayData.date)}>
                          ดูรายการ
                        </button>
                      </td>
                    </tr>
                  ))}
                  {(dayData.byUser || []).length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center text-muted py-4">
                        ไม่มีข้อมูล
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Section>

      {/* ===== Monthly per user ===== */}
      <Section
        title="สรุปรายเดือน (ต่อผู้ใช้)"
        accent="#495057"
        right={
          <div className="d-flex gap-2">
            <button
              className="btn btn-sm btn-success"
              onClick={() => exportMonthlyExcel(username || undefined)}
              title="Export Excel (มีแผ่น Monthly Entries + Description)"
            >
              Export Excel
            </button>
            <button className="btn btn-sm btn-dark" onClick={loadMonthlyPerUser}>
              โหลด {mUsersBusy && <SpinnerInline />}
            </button>
          </div>
        }
      >
        <div className="row g-2 align-items-end">
          <div className="col-md-3">
            <Field label="เดือน">
              <input type="month" className="form-control" value={mUsersYM} onChange={(e) => setMUsersYM(e.target.value)} />
            </Field>
          </div>
          <div className="col-md-3">
            <Field label="username (ตัวเลือก)">
              <Select
                options={userOptions}
                value={usernameOpt}
                onChange={setUsernameOpt}
                isClearable
                isLoading={usersBusy}
                placeholder="-- ทั้งหมด --"
                styles={rsStyles}
                classNamePrefix="react-select"
              />
            </Field>
          </div>
          <div className="col-md-3 d-flex align-items-end">
            <button className="btn btn-outline-secondary w-100" onClick={loadMonthlyPerUser} disabled={mUsersBusy}>
              โหลด {mUsersBusy && <SpinnerInline />}
            </button>
          </div>
        </div>

        {/* Summary bar */}
        {mUsersRows.length > 0 && (
          <div className="mt-2 text-muted">
            รวมผู้ใช้: <strong>{mUsersRows.length}</strong>{" "}
            | รวมเวลา Net (ชั่วโมง): <strong>{mUsersRows.reduce((s, r) => s + (r._net_hours || 0), 0).toFixed(2)}</strong>{" "}
            | รวมเวลา Net (นาที): <strong>{mUsersRows.reduce((s, r) => s + (r.net_minutes || 0), 0)}</strong>
          </div>
        )}

        <div className="table-responsive mt-2">
          <table className="table table-sm align-middle">
            <thead className="table-light">
              <tr>
                <th style={{ width: 70 }}>#</th>
                <th>username</th>
                <th className="text-end">net(min)</th>
                <th className="text-end">total(min)</th>
                <th className="text-end">net(hrs)</th>
                <th className="text-end">total(hrs)</th>
                <th className="text-end">% net/total</th>
                <th style={{ width: 140 }} className="text-end">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {mUsersRows.map((r, i) => (
                <tr key={r.username || i}>
                  <td>{i + 1}</td>
                  <td className="fw-semibold">{r.username || "-"}</td>
                  <td className="text-end">{r.net_minutes ?? 0}</td>
                  <td className="text-end">{r.total_minutes ?? 0}</td>
                  <td className="text-end">{r._net_hours.toFixed(2)}</td>
                  <td className="text-end">{r._total_hours.toFixed(2)}</td>
                  <td className="text-end">{(r._pct * 100).toFixed(1)}%</td>
                  <td className="text-end">
                    <button
                      className="btn btn-sm btn-outline-secondary me-2"
                      onClick={() => r.username && openMonthlyDaily(r.username)}
                      disabled={!r.username}
                      title="ดูรายวันในเดือนนี้"
                    >
                      ดูรายวัน
                    </button>
                    <button
                      className="btn btn-sm btn-outline-success"
                      onClick={() => r.username && exportMonthlyExcel(r.username)}
                      disabled={!r.username}
                      title="Export Excel เฉพาะผู้ใช้นี้ (รวม Description)"
                    >
                      Export
                    </button>
                  </td>
                </tr>
              ))}
              {mUsersRows.length === 0 && !mUsersBusy && (
                <tr>
                  <td colSpan={8} className="text-center text-muted py-4">
                    ยังไม่มีข้อมูล — กด “โหลด”
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>

      {/* Modal: รายวันของผู้ใช้ในเดือน */}
      {mShowDaily && (
        <div className="modal d-block" tabIndex="-1" onClick={closeMonthlyDaily} style={{ backgroundColor: "rgba(0,0,0,0.35)" }}>
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="monthlyDailyTitle">
              <div className="modal-header">
                <h5 id="monthlyDailyTitle" className="modal-title">
                  รายวัน: <span className="badge text-bg-secondary">{mDailyUser}</span>{" "}
                  <span className="ms-1 badge text-bg-info">{dayjs(`${mUsersYM}-01`).format("MMMM YYYY")}</span>
                </h5>
                <button type="button" className="btn-close" onClick={closeMonthlyDaily} aria-label="Close" />
              </div>
              <div className="modal-body">
                {mDailyBusy ? (
                  <div className="text-center my-4">
                    <div className="spinner-border" role="status" />
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm">
                      <thead className="table-light">
                        <tr>
                          <th>date</th>
                          <th className="text-end">total(min)</th>
                          <th className="text-end">net(min)</th>
                          <th style={{ width: 160 }} className="text-end">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {mDailyRows.map((d, j) => (
                          <tr key={d.work_date || j}>
                            <td>{d.work_date || "-"}</td>
                            <td className="text-end">{d.total_minutes ?? 0}</td>
                            <td className="text-end">{d.net_minutes ?? 0}</td>
                            <td className="text-end">
                              {/* ใช้ modal เดิมของรายวัน: openEntries(username, date) */}
                              <button
                                className="btn btn-sm btn-outline-secondary me-2"
                                onClick={() => mDailyUser && d.work_date && openEntries(mDailyUser, d.work_date)}
                              >
                                ดูรายการ
                              </button>
                              <button
                                className="btn btn-sm btn-outline-success"
                                onClick={() => exportMonthlyExcel(mDailyUser)}
                              >
                                Export เดือนนี้ (ผู้ใช้นี้)
                              </button>
                            </td>
                          </tr>
                        ))}
                        {mDailyRows.length === 0 && (
                          <tr>
                            <td colSpan={4} className="text-center text-muted py-4">
                              ไม่มีข้อมูล
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={closeMonthlyDaily}>
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drill-down Modal */}
      {showEntries && (
        <div className="modal d-block" tabIndex="-1" onClick={closeEntries} style={{ backgroundColor: "rgba(0,0,0,0.35)" }}>
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  Entries: <span className="badge text-bg-secondary">{entriesUser}</span>{" "}
                  <span className="ms-1 badge text-bg-info">{entriesDate}</span>
                </h5>
                <button type="button" className="btn-close" onClick={closeEntries} />
              </div>
              <div className="modal-body">
                {entriesBusy ? (
                  <div className="text-center my-4">
                    <div className="spinner-border" role="status" />
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm">
                      <thead className="table-light">
                        <tr>
                          <th>Start</th>
                          <th>End</th>
                          <th>Minutes</th>
                          <th>Activity</th>
                          <th>Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entries.map((e) => (
                          <tr key={e.id}>
                            <td>{dayjs(e.start_time).format("HH:mm")}</td>
                            <td>{e.end_time ? dayjs(e.end_time).format("HH:mm") : "-"}</td>
                            <td>{e.duration_minutes ?? "-"}</td>
                            <td>{e.activity_code || "-"}</td>
                            <td>
                              <div dangerouslySetInnerHTML={{ __html: linkifyHtml(e.description || "-") }} />
                            </td>
                          </tr>
                        ))}
                        {entries.length === 0 && (
                          <tr>
                            <td colSpan={5} className="text-center text-muted py-4">
                              ไม่มีรายการ
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={closeEntries}>
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}


/* =========================================
   USERS (จาก /api/users — โหลดอัตโนมัติ)
========================================= */
function UsersPane({ autoUsers = [], usersBusy = false }) {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [rows, setRows] = useState(autoUsers || []);
  const [busy, setBusy] = useState(false);

  // โหลดอัตโนมัติครั้งแรกจาก props
  useEffect(() => {
    setRows(autoUsers || []);
  }, [autoUsers]);

  // ค้นหา/กรองแบบเรียลไทม์
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        setBusy(true);
        const params = {};
        if (q) params.q = q;
        if (role) params.role = role;
        const { data } = await api.get(`/users`, { params });
        setRows(Array.isArray(data) ? data : []);
      } catch (e) {
        const fallback = (autoUsers || []).filter((u) => {
          const okQ =
            !q ||
            u.username?.toLowerCase().includes(q.toLowerCase()) ||
            u.email?.toLowerCase().includes(q.toLowerCase());
          const okRole = !role || String(u.role) === role;
          return okQ && okRole;
        });
        setRows(fallback);
      } finally {
        setBusy(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [q, role, autoUsers]);

  return (
    <Section
      title="Users"
      accent="#0dcaf0"
      right={<span className="text-muted small">{usersBusy ? "กำลังโหลด…" : ""}</span>}
    >
      <div className="row g-2 align-items-end">
        <div className="col-md-4">
          <Field label="คำค้น (username/email)">
            <input className="form-control" value={q} onChange={(e) => setQ(e.target.value)} />
          </Field>
        </div>
        <div className="col-md-3">
          <Field label="Role">
            <select className="form-select" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">-- All --</option>
              <option value="admin">admin</option>
              <option value="manager">manager</option>
              <option value="head">head</option>
              <option value="member">member</option>
              <option value="employee">employee</option>
            </select>
          </Field>
        </div>
      </div>

      <div className="table-responsive mt-3">
        <table className="table table-sm">
          <thead className="table-light">
            <tr>
              <th>username</th>
              <th>email</th>
              <th>role</th>
              <th>team</th>
              <th>created</th>
              <th style={{ width: 140 }} className="text-end">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.username}>
                <td className="fw-semibold">{u.username}</td>
                <td>{u.email || "-"}</td>
                <td>
                  <span
                    className={
                      "badge " +
                      (u.role === "admin"
                        ? "text-bg-danger"
                        : u.role === "manager"
                          ? "text-bg-primary"
                          : u.role === "head"
                            ? "text-bg-warning"
                            : "text-bg-secondary")
                    }
                  >
                    {u.role || "-"}
                  </span>
                </td>
                <td>{u.team || "-"}</td>
                <td className="text-end">
                  <div className="btn-group">
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      title="คัดลอกอีเมล"
                      onClick={() => {
                        if (u.email) {
                          navigator.clipboard?.writeText(u.email);
                          Swal.fire("✓", "คัดลอกอีเมลแล้ว", "success");
                        }
                      }}
                    >
                      Copy Email
                    </button>
                    <button
                      className="btn btn-sm btn-outline-dark"
                      title="คัดลอก username"
                      onClick={() => {
                        navigator.clipboard?.writeText(u.username);
                        Swal.fire("✓", "คัดลอก username แล้ว", "success");
                      }}
                    >
                      Copy User
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center text-muted py-4">
                  ไม่พบผู้ใช้
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

/* =========================================
   REMINDERS (Server email via reminderScheduler)
   - ใช้ endpoints:
     GET    /ts/admin/reminders/subscribers
     POST   /ts/admin/reminders/subscribers   { username, emailOverride, active }
     DELETE /ts/admin/reminders/subscribers/:username
     POST   /ts/admin/reminders/test-send     { username }
========================================= */
function RemindersPane({ users = [], usersBusy = false }) {
  const [subs, setSubs] = useState([]);
  const [listBusy, setListBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [delBusyUser, setDelBusyUser] = useState(null);
  const [testBusyUser, setTestBusyUser] = useState(null);

  // form
  const [form, setForm] = useState({ username: "", emailOverride: "", active: true });
  const userOptions = useMemo(() => users.map(userToOption), [users]);
  const [userOpt, setUserOpt] = useState(null);

  const loadSubs = async () => {
    try {
      setListBusy(true);
      const { data } = await api.get(`${ADMIN_BASE}/reminders/subscribers`);
      setSubs(Array.isArray(data) ? data : []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "โหลดรายชื่อผู้รับเตือนล้มเหลว", "error");
    } finally {
      setListBusy(false);
    }
  };
  useEffect(() => { loadSubs(); }, []);

  const resetForm = () => {
    setForm({ username: "", emailOverride: "", active: true });
    setUserOpt(null);
  };

  const saveSub = async (e) => {
    e?.preventDefault?.();
    if (!form.username) return Swal.fire("Oops", "เลือกหรือกรอก username ก่อน", "warning");
    try {
      setSaveBusy(true);
      await api.post(`${ADMIN_BASE}/reminders/subscribers`, {
        username: form.username,
        emailOverride: form.emailOverride || null,
        active: !!form.active,
      });
      await loadSubs();
      Swal.fire("✓", "บันทึกผู้รับเตือนเรียบร้อย", "success");
      resetForm();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "บันทึกล้มเหลว", "error");
    } finally {
      setSaveBusy(false);
    }
  };

  const delSub = async (username) => {
    const c = await Swal.fire({
      title: "ลบผู้รับอีเมลนี้?",
      text: username,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: "#dc3545",
    });
    if (!c.isConfirmed) return;
    try {
      setDelBusyUser(username);
      await api.delete(`${ADMIN_BASE}/reminders/subscribers/${encodeURIComponent(username)}`);
      setSubs((s) => s.filter((x) => x.username !== username));
      Swal.fire("✓", "ลบแล้ว", "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "ลบล้มเหลว", "error");
    } finally {
      setDelBusyUser(null);
    }
  };

  const testSend = async (username) => {
    try {
      setTestBusyUser(username);
      await api.post(`${ADMIN_BASE}/reminders/test-send`, { username });
      Swal.fire("✓", `ส่งทดสอบไปยัง ${username} แล้ว`, "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "ส่งทดสอบล้มเหลว", "error");
    } finally {
      setTestBusyUser(null);
    }
  };

  // คลิกแถวเพื่อแก้ไข
  const fillEdit = (r) => {
    setForm({
      username: r.username,
      emailOverride: r.email_override || "",
      active: !!r.active,
    });
    setUserOpt({ value: r.username, label: r.username });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <Section
      title="Reminders (อีเมลจากเซิร์ฟเวอร์)"
      accent="#ffc107"
      right={<span className="text-muted small">{listBusy ? "กำลังโหลด…" : `${subs.length} รายการ`}</span>}
    >
      <form className="row g-2" onSubmit={saveSub}>
        <div className="col-md-4">
          <Field label="username">
            <Select
              options={userOptions}
              value={userOpt}
              onChange={(opt) => {
                setUserOpt(opt);
                setForm((f) => ({ ...f, username: opt?.value || "" }));
              }}
              isClearable
              isLoading={usersBusy}
              placeholder="เลือกผู้ใช้…"
              styles={rsStyles}
              classNamePrefix="react-select"
            />
            <div className="form-text">* เลือกผู้ใช้ที่จะรับอีเมลเตือน</div>
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="อีเมลที่ใช้ส่ง (Override — ไม่บังคับ)">
            <input
              className="form-control"
              value={form.emailOverride}
              onChange={(e) => setForm((f) => ({ ...f, emailOverride: e.target.value }))}
              placeholder="ปล่อยว่างเพื่อใช้อีเมลใน users"
            />
          </Field>
        </div>
        <div className="col-md-2">
          <Field label="Active?">
            <select
              className="form-select"
              value={form.active ? 1 : 0}
              onChange={(e) => setForm((f) => ({ ...f, active: Number(e.target.value) === 1 }))}
            >
              <option value={1}>ใช้งาน</option>
              <option value={0}>ปิด</option>
            </select>
          </Field>
        </div>
        <div className="col-md-2 d-flex align-items-end gap-2">
          <button className="btn btn-dark" disabled={saveBusy}>
            {saveBusy ? "กำลังบันทึก…" : "เพิ่ม/อัปเดต"}
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={resetForm} disabled={saveBusy}>
            ล้าง
          </button>
        </div>
      </form>

      <div className="alert alert-info my-3">
        ระบบจะส่งอีเมลเตือนเวลา <strong>17:30 น. (Asia/Bangkok)</strong> ทุกวัน โดยใช้ Gmail (ตั้งค่า <code>EMAIL_USER</code> / <code>EMAIL_PASS</code> เป็น App Password)
      </div>

      <div className="table-responsive">
        <table className="table table-sm align-middle">
          <thead className="table-light">
            <tr>
              <th>username</th>
              <th>email override</th>
              <th>active</th>
              <th style={{ width: 260 }} className="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            {subs.map((r) => (
              <tr key={r.username}>
                <td className="fw-semibold">{r.username}</td>
                <td>{r.email_override || <span className="text-muted">— ใช้อีเมลใน users —</span>}</td>
                <td>
                  {r.active ? (
                    <span className="badge text-bg-success">ON</span>
                  ) : (
                    <span className="badge text-bg-secondary">OFF</span>
                  )}
                </td>
                <td className="text-end">
                  <div className="btn-group">
                    <button
                      className="btn btn-sm btn-outline-primary"
                      onClick={() => testSend(r.username)}
                      disabled={testBusyUser === r.username}
                      title="ส่งเมลทดสอบทันที"
                    >
                      {testBusyUser === r.username ? "กำลังส่ง…" : "ทดสอบส่ง"}
                    </button>
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => fillEdit(r)}
                      title="แก้ไข"
                    >
                      แก้ไข
                    </button>
                    <button
                      className="btn btn-sm btn-outline-danger"
                      onClick={() => delSub(r.username)}
                      disabled={delBusyUser === r.username}
                      title="ลบผู้รับเตือน"
                    >
                      {delBusyUser === r.username ? "กำลังลบ…" : "ลบ"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {subs.length === 0 && !listBusy && (
              <tr>
                <td colSpan={4} className="text-center text-muted py-4">ยังไม่มีผู้รับเตือน</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Section>
  );
}


/* =========================================
   EXPORT
   - Export Summary (user/day) & Assignments เป็น CSV
========================================= */
function ExportPane({ users = [], usersBusy = false }) {
  const [mode, setMode] = useState("summary"); // summary | assignments
  const [df, setDf] = useState(monthStart());
  const [dt, setDt] = useState(monthEnd());

  // common filters
  const userOptions = useMemo(() => users.map(userToOption), [users]);
  const [usernameOpt, setUsernameOpt] = useState(null);
  const username = usernameOpt?.value || "";

  // assignments filters
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`${ASSIGN_BASE}/categories`);
        setCategories(data || []);
      } catch {
        setCategories([]);
      }
    })();
  }, []);
  const [pickCompany, setPickCompany] = useState(null);
  const [pickCategory, setPickCategory] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("");

  const loadCompanyOptions = async (input) => {
    try {
      const { data } = await api.get(`${ASSIGN_BASE}/companies`, { params: { q: input || "" } });
      return (data || []).map(companyToOption);
    } catch {
      return [];
    }
  };

  // data
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);

  const fetchData = async () => {
    try {
      setBusy(true);
      if (mode === "summary") {
        const { data } = await api.get(`${ADMIN_BASE}/summary/range`, {
          params: {
            date_from: df,
            date_to: dt,
            group: "user_day",
            username: username || undefined,
            net: 1,
          },
        });
        setRows(data?.rows || []);
      } else {
        const params = {
          q: q || undefined,
          company_id: pickCompany?.value || undefined,
          category_id: pickCategory || undefined,
          status: status || undefined,
          assignee: username || undefined,
          tag: tag || undefined,
          date_from: df || undefined,
          date_to: dt || undefined,
        };
        const { data } = await api.get(`${ASSIGN_BASE}/assignments`, { params });
        setRows(data || []);
      }
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "โหลดข้อมูลไม่สำเร็จ", "error");
    } finally {
      setBusy(false);
    }
  };

  const toCsv = () => {
    if (rows.length === 0) return "";
    if (mode === "summary") {
      const header = ["username", "date", "total_minutes", "net_minutes"];
      const body = rows.map((r) => [
        r.username || "",
        r.work_date || "",
        r.total_minutes ?? "",
        r.net_minutes ?? "",
      ]);
      return [header, ...body].map((r) => r.map(csvCell).join(",")).join("\n");
    } else {
      const header = [
        "id",
        "company_id",
        "company_name",
        "tax_id",
        "title",
        "description",
        "category_id",
        "priority",
        "status",
        "assignee_username",
        "reviewer_username",
        "due_date",
        "created_at",
        "updated_at",
      ];
      const body = rows.map((r) => [
        r.id,
        r.company_id,
        r.company_name || "",
        r.tax_id || "",
        r.title || "",
        (r.description || "").replace(/\r?\n/g, " "),
        r.category_id || "",
        r.priority || "",
        r.status || "",
        r.assignee_username || "",
        r.reviewer_username || "",
        r.due_date || "",
        r.created_at || "",
        r.updated_at || "",
      ]);
      return [header, ...body].map((r) => r.map(csvCell).join(",")).join("\n");
    }
  };
  const csvCell = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    const needsQuote = /[",\n]/.test(s);
    const t = s.replace(/"/g, '""');
    return needsQuote ? `"${t}"` : t;
  };
  const download = () => {
    const csv = toCsv();
    if (!csv) return;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const base = mode === "summary" ? "timesheet_summary" : "assignments";
    a.download = `${base}_${df}_to_${dt}${username ? "_" + username : ""}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // quick presets
  const setPreset = (type) => {
    if (type === "month") {
      setDf(monthStart());
      setDt(monthEnd());
    } else if (type === "7") {
      setDf(addDays(today(), -6));
      setDt(today());
    } else if (type === "30") {
      setDf(addDays(today(), -29));
      setDt(today());
    } else if (type === "year") {
      setDf(yearStart());
      setDt(yearEnd());
    }
  };

  return (
    <Section
      title="Export (CSV)"
      accent="#198754"
      right={
        <div className="d-flex gap-2">
          <button className="btn btn-sm btn-outline-secondary" onClick={() => setPreset("month")}>
            เดือนนี้
          </button>
          <button className="btn btn-sm btn-outline-secondary" onClick={() => setPreset("7")}>
            7 วัน
          </button>
          <button className="btn btn-sm btn-outline-secondary" onClick={() => setPreset("30")}>
            30 วัน
          </button>
          <button className="btn btn-sm btn-outline-secondary" onClick={() => setPreset("year")}>
            ปีนี้
          </button>
        </div>
      }
    >
      <div className="row g-2 align-items-end">
        <div className="col-md-3">
          <Field label="โหมด">
            <select className="form-select" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="summary">Timesheet Summary (user/day)</option>
              <option value="assignments">Assignments</option>
            </select>
          </Field>
        </div>
        <div className="col-md-2">
          <Field label="From">
            <input type="date" className="form-control" value={df} onChange={(e) => setDf(e.target.value)} />
          </Field>
        </div>
        <div className="col-md-2">
          <Field label="To">
            <input type="date" className="form-control" value={dt} onChange={(e) => setDt(e.target.value)} />
          </Field>
        </div>
        <div className="col-md-3">
          <Field label={mode === "assignments" ? "Assignee (optional)" : "username (optional)"}>
            <Select
              options={userOptions}
              value={usernameOpt}
              onChange={setUsernameOpt}
              isClearable
              isLoading={usersBusy}
              placeholder="-- ทั้งหมด --"
              styles={rsStyles}
              classNamePrefix="react-select"
            />
          </Field>
        </div>
        <div className="col-md-2 d-flex align-items-end gap-2">
          <button className="btn btn-dark w-100" onClick={fetchData} disabled={busy}>
            Preview {busy && <SpinnerInline />}
          </button>
        </div>
      </div>

      {mode === "assignments" && (
        <div className="row g-2 align-items-end">
          <div className="col-md-4">
            <Field label="บริษัท">
              <AsyncSelect
                cacheOptions
                defaultOptions
                loadOptions={loadCompanyOptions}
                value={pickCompany}
                onChange={setPickCompany}
                isClearable
                placeholder="พิมพ์ชื่อบริษัท…"
                styles={rsStyles}
                classNamePrefix="react-select"
              />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="หมวดงาน">
              <select className="form-select" value={pickCategory} onChange={(e) => setPickCategory(e.target.value)}>
                <option value="">-- ทั้งหมด --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {(typeof localStorage !== 'undefined' && localStorage.getItem('language')) === 'en' ? (c.name_en || c.name_th) : c.name_th}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="สถานะ">
              <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">-- ทั้งหมด --</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {statusLabel(s)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="แท็กบริษัท">
              <input className="form-control" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="เช่น VIP" />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="คำค้น">
              <input className="form-control" value={q} onChange={(e) => setQ(e.target.value)} />
            </Field>
          </div>
        </div>
      )}

      {/* Preview */}
      <div className="d-flex justify-content-between align-items-center mt-3">
        <div className="small text-muted">
          แสดงตัวอย่าง {rows.length.toLocaleString()} รายการ
        </div>
        <div>
          <button className="btn btn-success" onClick={download} disabled={rows.length === 0}>
            Export CSV
          </button>
        </div>
      </div>

      <div className="table-responsive mt-2">
        {mode === "summary" ? (
          <table className="table table-sm">
            <thead className="table-light">
              <tr>
                <th>username</th>
                <th>date</th>
                <th>total(min)</th>
                <th>net(min)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.username || "-"}</td>
                  <td>{r.work_date || "-"}</td>
                  <td>{r.total_minutes}</td>
                  <td>{r.net_minutes}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-4">
                    ยังไม่มีข้อมูล
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="table table-sm align-middle">
            <thead className="table-light">
              <tr>
                <th>ID</th>
                <th>บริษัท</th>
                <th>เรื่อง</th>
                <th>หมวด</th>
                <th>สถานะ</th>
                <th>ผู้รับ</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="fw-semibold">{r.id}</td>
                  <td>
                    <div className="small">{r.company_name}</div>
                    {r.tax_id && <div className="small text-muted">{r.tax_id}</div>}
                  </td>
                  <td>
                    <div className="fw-semibold">{r.title}</div>
                    {r.description && (
                      <div
                        className="small text-muted"
                        dangerouslySetInnerHTML={{ __html: linkifyHtml(r.description) }}
                      />
                    )}
                  </td>
                  <td>{r.category_id || "-"}</td>
                  <td>
                    <span className={"badge " + (r.status === "done" ? "text-bg-success" : "text-bg-secondary")}>
                      {statusLabel(r.status)}
                    </span>
                  </td>
                  <td>{r.assignee_username || "-"}</td>
                  <td>{fmtDate(r.due_date)}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-4">
                    ยังไม่มีข้อมูล
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </Section>
  );
}



