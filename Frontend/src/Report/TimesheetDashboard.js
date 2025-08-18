// src/pages/TimesheetDashboard.js
// MyAssignmentsPage + Admin Dashboard (with auto-load users, highlights, drill-down)
// ✅ ปรับปรุง: ทำให้เลือกสถานะได้อิสระ (ไม่มีเงื่อนไขฝั่ง UI)
// ✅ ปรับปรุง: ช่อง "รายละเอียด" รองรับลิงก์เว็บ — แสดงเป็นลิงก์คลิกได้ + มีตัวอย่าง Preview
// ✅ ใช้ react-select / react-select/async สำหรับ Company & User pickers

import React, { useEffect, useMemo, useState, useRef } from "react";
import axios from "axios";
import dayjs from "dayjs";
import Swal from "sweetalert2";
import "dayjs/locale/th";
import "./MyTimesheetPage.css"; // ใช้สไตล์ร่วม (bootstrap อยู่แล้ว)
import Sidebar from "../Components/Sidebar";
import Select from "react-select";
import AsyncSelect from "react-select/async";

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
      Swal.fire("Forbidden", "คุณไม่มีสิทธิ์เข้าถึงส่วนนี้", "warning");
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
const fmtDate = (d) => (d ? dayjs(d).format("DD MMM YYYY") : "-");
const fmtDateTime = (d) => (d ? dayjs(d).format("DD MMM YYYY HH:mm") : "-");

// ✅ สถานะงาน (UI เลือกได้อิสระ)
const STATUS_OPTIONS = ["open", "in_progress", "blocked", "ready_for_review", "done", "cancelled"];
const statusLabel = (s) => (s === "ready_for_review" ? "ready_for_review (รอตรวจ)" : s);

// ====== react-select helpers ======
const rsStyles = {
  control: (base) => ({ ...base, minHeight: 38 }),
  valueContainer: (base) => ({ ...base, paddingTop: 0, paddingBottom: 0 }),
  indicatorsContainer: (base) => ({ ...base, height: 38 }),
  menu: (base) => ({ ...base, zIndex: 5 }),
};
const companyToOption = (c) => ({
  value: c.company_id,
  label: `${c.company_name}${c.tax_id ? ` (${c.tax_id})` : ""}`,
  company: c,
});
const userToOption = (u) => ({ value: u.username, label: u.username });

// ====== Safe Linkify (ทำข้อความให้มีลิงก์คลิกได้แบบปลอดภัย) ======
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
  // รองรับขึ้นบรรทัดใหม่
  return html.replace(/\n/g, "<br/>");
}

// ====== Reusable UI ======
function Section({ title, children, right, accent = "#0d6efd" }) {
  return (
    <div className="card mb-4 shadow-sm border-0">
      <div
        className="card-header d-flex justify-content-between align-items-center"
        style={{
          background:
            "linear-gradient(90deg, rgba(13,110,253,0.12) 0%, rgba(13,110,253,0.06) 100%)",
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

// =============== MAIN PAGE ===============
export default function TimesheetDashboard() {
  const [me, setMe] = useState(null);
  const [tab, setTab] = useState("assign"); // assign | company | categories | reports | users | reminders | export
  const [booting, setBooting] = useState(true);
  const [users, setUsers] = useState([]);
  const [usersBusy, setUsersBusy] = useState(false);
  const [lang] = useState("th");
  dayjs.locale("th");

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

  return (
    <div className="container py-4" style={{ maxWidth: 1240, marginTop: 80 }}>
      <Sidebar />
      <header className="d-flex align-items-center justify-content-between mb-3">
        <div>
          <h4 className="mb-0">
            Timesheet Admin & Assignments{" "}
            <span className="badge text-bg-primary ms-2">Dashboard</span>
          </h4>
          <div className="text-muted small">
            ผู้ใช้: <strong>{me?.username || "-"}</strong>{" "}
            {me?.role && <span className="ms-2 badge text-bg-secondary">{me.role}</span>}
          </div>
        </div>
        <div className="btn-group">
          <button
            className={`btn btn-sm ${tab === "assign" ? "btn-dark" : "btn-outline-dark"}`}
            onClick={() => setTab("assign")}
          >
            Assignments
          </button>
          <button
            className={`btn btn-sm ${tab === "company" ? "btn-dark" : "btn-outline-dark"}`}
            onClick={() => setTab("company")}
          >
            Companies
          </button>
          {isMgr && (
            <>
              <button
                className={`btn btn-sm ${tab === "categories" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("categories")}
              >
                Categories
              </button>
              <button
                className={`btn btn-sm ${tab === "reports" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("reports")}
              >
                Reports
              </button>
              <button
                className={`btn btn-sm ${tab === "users" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("users")}
              >
                Users
              </button>
              <button
                className={`btn btn-sm ${tab === "reminders" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("reminders")}
              >
                Reminders
              </button>
              <button
                className={`btn btn-sm ${tab === "export" ? "btn-dark" : "btn-outline-dark"}`}
                onClick={() => setTab("export")}
              >
                Export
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
            <AssignmentsPane users={users} usersBusy={usersBusy} me={me} isMgr={isMgr} />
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
              <div className="alert alert-warning">คุณไม่มีสิทธิ์เข้าถึงแท็บนี้</div>
            )}
        </>
      )}
    </div>
  );
}

/* =========================================
   ASSIGNMENTS
========================================= */
function AssignmentsPane({ users = [], usersBusy = false, me = null, isMgr = false }) {
  // filters
  const [pickCompany, setPickCompany] = useState(null);
  const [categories, setCategories] = useState([]);
  const [pickCategory, setPickCategory] = useState("");
  const [status, setStatus] = useState("");
  const userOptions = useMemo(() => users.map(userToOption), [users]);
  const [assigneeOpt, setAssigneeOpt] = useState(null);
  const [tag, setTag] = useState("");
  const [q, setQ] = useState("");

  // ✅ default เป็นทั้งเดือนปัจจุบัน
  const [df, setDf] = useState(monthStart());
  const [dt, setDt] = useState(monthEnd());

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
    priority: "normal",
    status: "open", // ✅ เลือกได้อิสระ
    assignee_username: "",
    reviewer_username: me?.username || "",
    due_date: "",
  });

  // react-select values for form
  const [formCompanyOpt, setFormCompanyOpt] = useState(null);
  const [formAssigneeOpt, setFormAssigneeOpt] = useState(null);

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
      } catch {}
    })();
  }, []);

  // async company options loader
  const loadCompanyOptions = async (input) => {
    try {
      const { data } = await api.get(`${ASSIGN_BASE}/companies`, {
        params: { q: input || "" },
      });
      return (data || []).map(companyToOption);
    } catch {
      return [];
    }
  };

  const reload = async () => {
    setLoading(true);
    try {
      const params = {
        q: q || undefined,
        company_id: pickCompany?.value || undefined,
        category_id: pickCategory || undefined,
        status: status || undefined,
        assignee: assigneeOpt?.value || undefined,
        tag: tag || undefined,
        date_from: df || undefined,
        date_to: dt || undefined,
      };
      const { data } = await api.get(`${ASSIGN_BASE}/assignments`, { params });
      setAssignments(data || []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to load assignments", "error");
    } finally {
      setLoading(false);
    }
  };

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
      priority: "normal",
      status: "open",
      assignee_username: "",
      reviewer_username: me?.username || "",
      due_date: "",
    });
    setFormCompanyOpt(null);
    setFormAssigneeOpt(null);
  };

  const fillForEdit = (row) => {
    setForm({
      id: row.id,
      company_id: row.company_id,
      title: row.title || "",
      description: row.description || "",
      category_id: row.category_id || "",
      priority: row.priority || "normal",
      status: row.status || "open",
      assignee_username: row.assignee_username || "",
      reviewer_username: row.reviewer_username || me?.username || "",
      due_date: row.due_date || "",
    });
    setFormCompanyOpt(
      row.company_id
        ? {
            value: row.company_id,
            label: `${row.company_name}${row.tax_id ? ` (${row.tax_id})` : ""}`,
          }
        : null
    );
    setFormAssigneeOpt(
      row.assignee_username ? { value: row.assignee_username, label: row.assignee_username } : null
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const doSave = async (ev) => {
    ev.preventDefault();
    if (!form.company_id || !form.title) {
      Swal.fire("Oops", "กรอก company และ title ให้ครบ", "warning");
      return;
    }
    try {
      setFormBusy(true);
      const payload = { ...form, reviewer_username: me?.username || form.reviewer_username };
      if (form.id) {
        await api.patch(`${ASSIGN_BASE}/assignments/${form.id}`, payload);
      } else {
        await api.post(`${ASSIGN_BASE}/assignments`, payload);
      }
      clearForm();
      await reload();
      Swal.fire("✓", "บันทึกงานเรียบร้อย", "success");
    } catch (e) {
      // ถ้า backend มีข้อจำกัดเรื่องการเปลี่ยนสถานะ จะเห็นข้อความ error ตรงนี้
      Swal.fire("Oops", e?.response?.data?.error || "Save failed", "error");
    } finally {
      setFormBusy(false);
    }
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

  // ปุ่มลัดเปลี่ยนสถานะ (อิสระทั้งหมด)
  const quickStatus = async (row, newStatus) => {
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

  const isOverdue = (r) =>
    r.due_date && dayjs(r.due_date).isBefore(dayjs(), "day") && !["done", "cancelled"].includes(r.status);

  // helper: map category_id -> name_th
  const catNameById = (id) => categories.find((c) => String(c.id) === String(id))?.name_th || "-";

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

  return (
    <>
      <Section
        title="ค้นหา/กรอง Assignments"
        accent="#6610f2"
        right={
          <button className="btn btn-sm btn-outline-secondary" onClick={reload} disabled={loading}>
            ↻ Refresh {loading && <SpinnerInline />}
          </button>
        }
      >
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
              />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="หมวดงาน">
              <select
                className="form-select"
                value={pickCategory}
                onChange={(e) => setPickCategory(e.target.value)}
              >
                <option value="">-- ทั้งหมด --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_th}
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
            <Field label="ผู้รับงาน (อัตโนมัติ)">
              <Select
                options={userOptions}
                value={assigneeOpt}
                onChange={setAssigneeOpt}
                isClearable
                isLoading={usersBusy}
                placeholder="เลือกผู้ใช้…"
                styles={rsStyles}
              />
              {usersBusy && <div className="form-text">กำลังโหลดรายชื่อผู้ใช้…</div>}
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="แท็กบริษัท">
              <input
                className="form-control"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="เช่น VIP, GroupA"
              />
            </Field>
          </div>
          <div className="col-md-3">
            <Field label="คำค้น (ชื่อ/รายละเอียด)">
              <input
                className="form-control"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="เช่น ยื่นแบบ ภงด.50"
              />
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
          <div className="col-md-2">
            <button className="btn btn-dark w-100" onClick={reload} disabled={loading}>
              ค้นหา {loading && <SpinnerInline />}
            </button>
          </div>
        </div>

        <hr />

        <form className="row g-2" onSubmit={doSave}>
          <div className="col-12">
            <strong>{form.id ? "แก้ไข Assignment" : "สร้าง Assignment ใหม่"}</strong>{" "}
            {form.id && <Pill variant="primary">ID #{form.id}</Pill>}
          </div>
          <div className="col-md-3">
            <Field label="บริษัท">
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
                placeholder="พิมพ์ชื่อบริษัท…"
                styles={rsStyles}
              />
            </Field>
          </div>
          <div className="col-md-4">
            <Field label="ชื่อเรื่อง">
              <input
                className="form-control"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </Field>
          </div>

          {/* ✅ รายละเอียด: textarea + ลิงก์แสดงผลได้ */}
          <div className="col-md-5">
            <Field label="รายละเอียด (วางลิงก์เว็บได้ เช่น https://example.com)">
              <textarea
                rows={3}
                className="form-control"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="พิมพ์รายละเอียดงาน ใส่ลิงก์ได้ เช่น https://example.com หรือ www.example.com"
              />
              <div className="form-text">Preview:</div>
              <div
                className="small border rounded p-2 bg-light"
                dangerouslySetInnerHTML={{ __html: linkifyHtml(form.description) }}
              />
            </Field>
          </div>

          <div className="col-md-2">
            <Field label="หมวดงาน">
              <select
                className="form-select"
                value={form.category_id}
                onChange={(e) => setForm((f) => ({ ...f, category_id: e.target.value }))}
              >
                <option value="">-- none --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_th}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="Priority">
              <select
                className="form-select"
                value={form.priority}
                onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              >
                {["low", "normal", "high", "urgent"].map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {/* ✅ เลือกสถานะได้อิสระ */}
          <div className="col-md-3">
            <Field label="สถานะ (เลือกได้อิสระ)">
              <Select
                options={STATUS_OPTIONS.map((s) => ({ value: s, label: statusLabel(s) }))}
                value={{ value: form.status, label: statusLabel(form.status) }}
                onChange={(opt) => setForm((f) => ({ ...f, status: opt?.value || "open" }))}
                isClearable={false}
                styles={rsStyles}
              />
            </Field>
          </div>

          {/* ผู้รับงาน: มีทั้ง "แนะนำ" และ "รายชื่อทั้งหมด" */}
          <div className="col-md-3" ref={suggestRef}>
            <Field label="ผู้รับงาน (เลือกจากรายชื่อ)">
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
                  placeholder="เลือกผู้ใช้…"
                  styles={rsStyles}
                  className="flex-grow-1"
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
              {usersBusy && <div className="form-text">กำลังโหลดรายชื่อผู้ใช้…</div>}
            </Field>
          </div>

          {/* ผู้รีวิว: ใช้บัญชีที่ล็อกอินอยู่ (อ่านอย่างเดียว) */}
          <div className="col-md-3">
            <Field label="ผู้รีวิว (อัตโนมัติ: บัญชีที่ล็อกอิน)">
              <input className="form-control" value={me?.username || ""} disabled />
            </Field>
          </div>

          <div className="col-md-2">
            <Field label="กำหนดส่ง">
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

      <Section title={`รายการ Assignments (${assignments.length})`} accent="#20c997">
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead className="table-light">
              <tr>
                <th>บริษัท</th>
                <th>เรื่อง</th>
                <th>หมวด</th>
                <th>ผู้รับ</th>
                <th>รีวิว</th>
                <th>prio</th>
                <th>สถานะ</th>
                <th>due</th>
                <th style={{ width: 320 }} className="text-end">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {assignments.length === 0 && (
                <tr>
                  <td colSpan={9} className="text-center text-muted py-4">
                    ไม่พบข้อมูล
                  </td>
                </tr>
              )}
              {assignments.map((r) => (
                <tr key={r.id} className={isOverdue(r) ? "table-warning" : ""}>
                  <td>
                    <div className="fw-semibold">{r.company_name}</div>
                    <div className="text-muted small">{r.tax_id}</div>
                  </td>
                  <td>
                    <div className="fw-semibold">{r.title}</div>
                    {/* ✅ แสดงรายละเอียดเป็นลิงก์ได้ */}
                    <div
                      className="small text-muted"
                      dangerouslySetInnerHTML={{ __html: linkifyHtml(r.description || "") }}
                    />
                  </td>
                  <td>
                    <Pill>{catNameById(r.category_id)}</Pill>
                  </td>
                  <td>{r.assignee_username || "-"}</td>
                  <td>{r.reviewer_username || "-"}</td>
                  <td>
                    <Pill
                      variant={
                        r.priority === "urgent"
                          ? "danger"
                          : r.priority === "high"
                          ? "warning"
                          : r.priority === "low"
                          ? "light"
                          : "primary"
                      }
                    >
                      {r.priority}
                    </Pill>
                  </td>
                  <td>
                    <span className={`badge ${statusBadgeClass(r.status)}`}>{statusLabel(r.status)}</span>
                  </td>
                  <td className={isOverdue(r) ? "text-danger fw-semibold" : ""}>{fmtDate(r.due_date)}</td>
                  <td className="text-end">
                    <RowActions>
                      {/* ✅ ปุ่มลัดสถานะ — แสดงครบเสมอ (อิสระ) */}
                      <div className="btn-group">
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => quickStatus(r, "in_progress")}
                          title="เริ่มงาน / ทำต่อ"
                        >
                          ▶︎
                        </button>
                        <button
                          className="btn btn-sm btn-outline-warning"
                          onClick={() => quickStatus(r, "blocked")}
                          title="ติดขัด"
                        >
                          ⛔
                        </button>
                        <button
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => quickStatus(r, "ready_for_review")}
                          title="ส่งตรวจ"
                        >
                          📝
                        </button>
                        <button
                          className="btn btn-sm btn-outline-success"
                          onClick={() => quickStatus(r, "done")}
                          title="เสร็จสิ้น"
                        >
                          ✓
                        </button>
                      </div>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => fillForEdit(r)}>
                        แก้ไข
                      </button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => doDelete(r)}>
                        ลบ
                      </button>
                    </RowActions>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}

/* =========================================
   COMPANIES + TAGS
========================================= */
function CompaniesPane() {
  const [q, setQ] = useState("");
  const [companies, setCompanies] = useState([]);
  const [sel, setSel] = useState(null);
  const [tags, setTags] = useState([]);
  const [newTag, setNewTag] = useState("");
  const [loading, setLoading] = useState(false);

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

  return (
    <>
      <Section title="ค้นหาบริษัท" accent="#fd7e14" right={null}>
        <div className="row g-2">
          <div className="col-md-6">
            <div className="input-group">
              <input
                className="form-control"
                placeholder="ชื่อหรือเลขผู้เสียภาษี"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <button className="btn btn-dark" onClick={search}>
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
                <th style={{ width: 140 }} className="text-end">
                  เลือก
                </th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.company_id}>
                  <td>{c.company_name}</td>
                  <td>{c.tax_id}</td>
                  <td className="text-end">
                    <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => {
                        setSel(c);
                        loadTags(c.company_id);
                      }}
                    >
                      จัดการแท็ก
                    </button>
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
        <Section title={`แท็กของบริษัท: ${sel.company_name} (${sel.tax_id})`} accent="#198754">
          <div className="mb-2">
            {tags.map((t) => (
              <span key={t} className="badge text-bg-light me-2">
                {t}{" "}
                <button className="btn btn-sm btn-link text-danger p-0 ms-1" onClick={() => delTag(t)}>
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
              <input
                className="form-control"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
              />
            </Field>
          </div>
          <div className="col-md-4">
            <Field label="ชื่อ (TH)">
              <input
                className="form-control"
                value={form.name_th}
                onChange={(e) => setForm((f) => ({ ...f, name_th: e.target.value }))}
              />
            </Field>
          </div>
          <div className="col-md-4">
            <Field label="Name (EN)">
              <input
                className="form-control"
                value={form.name_en}
                onChange={(e) => setForm((f) => ({ ...f, name_en: e.target.value }))}
              />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="Active">
              <select
                className="form-select"
                value={form.is_active}
                onChange={(e) => setForm((f) => ({ ...f, is_active: Number(e.target.value) }))}
              >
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
                  <td>
                    {r.is_active ? (
                      <span className="badge text-bg-success">Yes</span>
                    ) : (
                      <span className="badge text-bg-secondary">No</span>
                    )}
                  </td>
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
                />
                {usersBusy && <div className="form-text">กำลังโหลดรายชื่อผู้ใช้…</div>}
              </Field>
            </div>
            <div className="col-md-3">
              <Field label="บทบาท">
                <select
                  className="form-select"
                  value={newMem.role}
                  onChange={(e) => setNewMem((m) => ({ ...m, role: e.target.value }))}
                >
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
   REPORTS (from timesheet_admin.js) + Drill-down entries
========================================= */
function ReportsPane({ users = [], usersBusy = false }) {
  // summary/day
  const [day, setDay] = useState(today());
  const [dayData, setDayData] = useState(null);
  const [busyDay, setBusyDay] = useState(false);

  // weekly/monthly
  const [df, setDf] = useState(addDays(today(), -30));
  const [dt, setDt] = useState(today());
  const [username, setUsername] = useState("");
  const userOptions = useMemo(() => users.map(userToOption), [users]);
  const [usernameOpt, setUsernameOpt] = useState(null);
  useEffect(() => {
    setUsername(usernameOpt?.value || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usernameOpt]);

  const [weekly, setWeekly] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [busyWM, setBusyWM] = useState(false);

  // range
  const [group, setGroup] = useState("user"); // user | day | user_day
  const [wantNet, setWantNet] = useState(false);
  const [rangeRows, setRangeRows] = useState([]);
  const [busyRange, setBusyRange] = useState(false);

  // drill-down entries
  const [showEntries, setShowEntries] = useState(false);
  const [entriesUser, setEntriesUser] = useState("");
  const [entriesDate, setEntriesDate] = useState("");
  const [entries, setEntries] = useState([]);
  const [entriesBusy, setEntriesBusy] = useState(false);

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
  const loadWeekly = async () => {
    try {
      setBusyWM(true);
      const { data } = await api.get(`${ADMIN_BASE}/summary/weekly`, {
        params: { date_from: df, date_to: dt, username: username || undefined },
      });
      setWeekly(data?.rows || []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Load weekly fail", "error");
    } finally {
      setBusyWM(false);
    }
  };
  const loadMonthly = async () => {
    try {
      setBusyWM(true);
      const { data } = await api.get(`${ADMIN_BASE}/summary/monthly`, {
        params: { date_from: df, date_to: dt, username: username || undefined },
      });
      setMonthly(data?.rows || []); 
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Load monthly fail", "error");
    } finally {
      setBusyWM(false);
    }
  };
  const loadRange = async () => {
    try {
      setBusyRange(true);
      const { data } = await api.get(`${ADMIN_BASE}/summary/range`, {
        params: {
          date_from: df,
          date_to: dt,
          group,
          username: username || undefined,
          net: wantNet ? 1 : 0,
        },
      });
      setRangeRows(data?.rows || []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Load range fail", "error");
    } finally {
      setBusyRange(false);
    }
  };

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

  const rangeColCount =
    (group !== "day" ? 1 : 0) + (group !== "user" ? 1 : 0) + 1 + (wantNet ? 1 : 0);

  return (
    <>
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

      <Section
        title="สรุปรายสัปดาห์/รายเดือน"
        accent="#198754"
        right={
          <div className="d-flex gap-2">
            <button className="btn btn-sm btn-outline-success" onClick={loadWeekly}>
              Weekly {busyWM && <SpinnerInline />}
            </button>
            <button className="btn btn-sm btn-outline-success" onClick={loadMonthly}>
              Monthly {busyWM && <SpinnerInline />}
            </button>
          </div>
        }
      >
        <div className="row g-2 align-items-end">
          <div className="col-md-3">
            <Field label="From">
              <input type="date" className="form-control" value={df} onChange={(e) => setDf(e.target.value)} />
            </Field>
          </div>
          <div className="col-md-3">
            <Field label="To">
              <input type="date" className="form-control" value={dt} onChange={(e) => setDt(e.target.value)} />
            </Field>
          </div>
          <div className="col-md-3">
            <Field label="username (optional)">
              <Select
                options={userOptions}
                value={usernameOpt}
                onChange={setUsernameOpt}
                isClearable
                isLoading={usersBusy}
                placeholder="-- ทั้งหมด --"
                styles={rsStyles}
              />
              {usersBusy && <div className="form-text">กำลังโหลดรายชื่อผู้ใช้…</div>}
            </Field>
          </div>
        </div>

        {weekly.length > 0 && (
          <>
            <h6 className="mt-3">
              Weekly <Pill variant="success">{weekly.length} rows</Pill>
            </h6>
            <div className="table-responsive">
              <table className="table table-sm">
                <thead className="table-light">
                  <tr>
                    <th>Bucket</th>
                    <th>Label</th>
                    <th>Total(min)</th>
                    <th>Net(min)</th>
                  </tr>
                </thead>
                <tbody>
                  {weekly.map((r, i) => (
                    <tr key={i}>
                      <td className="fw-semibold">{r.bucket_key}</td>
                      <td>{r.label}</td>
                      <td>{r.total_minutes}</td>
                      <td>{r.net_minutes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {monthly.length > 0 && (
          <>
            <h6 className="mt-3">
              Monthly <Pill variant="success">{monthly.length} rows</Pill>
            </h6>
            <div className="table-responsive">
              <table className="table table-sm">
                <thead className="table-light">
                  <tr>
                    <th>Month</th>
                    <th>Label</th>
                    <th>Total(min)</th>
                    <th>Net(min)</th>
                  </tr>
                </thead>
                <tbody>
                  {monthly.map((r, i) => (
                    <tr key={i}>
                      <td className="fw-semibold">{r.bucket_key}</td>
                      <td>{r.label}</td>
                      <td>{r.total_minutes}</td>
                      <td>{r.net_minutes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {weekly.length === 0 && monthly.length === 0 && (
          <div className="text-muted">กด Weekly หรือ Monthly เพื่อโหลดข้อมูล</div>
        )}
      </Section>

      <Section
        title="สรุปช่วง (ยืดหยุ่น)"
        accent="#dc3545"
        right={
          <button className="btn btn-sm btn-danger" onClick={loadRange}>
            Load {busyRange && <SpinnerInline />}
          </button>
        }
      >
        <div className="row g-2 align-items-end">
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
          <div className="col-md-2">
            <Field label="Group">
              <select className="form-select" value={group} onChange={(e) => setGroup(e.target.value)}>
                <option value="user">user</option>
                <option value="day">day</option>
                <option value="user_day">user_day</option>
              </select>
            </Field>
          </div>
          <div className="col-md-3">
            <Field label="username (optional)">
              <Select
                options={userOptions}
                value={usernameOpt}
                onChange={setUsernameOpt}
                isClearable
                isLoading={usersBusy}
                placeholder="-- ทั้งหมด --"
                styles={rsStyles}
              />
              {usersBusy && <div className="form-text">กำลังโหลดรายชื่อผู้ใช้…</div>}
            </Field>
          </div>
          <div className="col-md-1">
            <Field label="Net?">
              <input
                type="checkbox"
                className="form-check-input mt-2"
                checked={wantNet}
                onChange={(e) => setWantNet(e.target.checked)}
              />
            </Field>
          </div>
        </div>
        <div className="table-responsive mt-3">
          <table className="table table-sm">
            <thead className="table-light">
              <tr>
                {group !== "day" && <th>username</th>}
                {group !== "user" && <th>date</th>}
                <th>Total(min)</th>
                {wantNet && <th>Net(min)</th>}
              </tr>
            </thead>
            <tbody>
              {rangeRows.map((r, i) => (
                <tr key={i}>
                  {group !== "day" && <td>{r.username || "-"}</td>}
                  {group !== "user" && <td>{r.work_date || "-"}</td>}
                  <td>{r.total_minutes}</td>
                  {wantNet && <td>{r.net_minutes}</td>}
                </tr>
              ))}
              {rangeRows.length === 0 && (
                <tr>
                  <td colSpan={rangeColCount} className="text-center text-muted py-4">
                    ยังไม่มีข้อมูล
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>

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
                              <div
                                dangerouslySetInnerHTML={{ __html: linkifyHtml(e.description || "-") }}
                              />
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

  // โหลดอัตโนมัติครั้งแรกจาก props (มาจาก /api/users แล้ว)
  useEffect(() => {
    setRows(autoUsers || []);
  }, [autoUsers]);

  // ค้นหา/กรองแบบเรียลไทม์ (เรียก /api/users ใหม่ถ้าต้องการ)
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
        // ถ้า backend ยังไม่รองรับ q/role ก็ fallback กรองหน้าเว็บ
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
              <th>verified</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.username}>
                <td className="fw-semibold">{r.username}</td>
                <td>{r.email}</td>
                <td>
                  <Pill variant="light">{r.role}</Pill>
                </td>
                <td>{r.team_id || "-"}</td>
                <td>{r.email_verified ? "✓" : "-"}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center text-muted py-4">
                  ยังไม่มีข้อมูล
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {busy && (
          <div className="text-center text-muted">
            <SpinnerInline />
          </div>
        )}
      </div>
    </Section>
  );
}

/* =========================================
   REMINDERS subscribers (/reminders/*)
========================================= */
function RemindersPane({ users = [], usersBusy = false }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ username: "", emailOverride: "", active: true });
  const [busy, setBusy] = useState(false);

  const userOptions = useMemo(() => users.map(userToOption), [users]);
  const [remUserOpt, setRemUserOpt] = useState(null);

  const load = async () => {
    try {
      const { data } = await api.get(`/ts/admin/reminders/subscribers`);
      setRows(data || []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Load subscribers failed", "error");
    }
  };
  useEffect(() => {
    load();
  }, []);

  const upsert = async () => {
    if (!form.username) return Swal.fire("Oops", "ต้องกรอก username", "warning");
    try {
      setBusy(true);
      await api.post(`/ts/admin/reminders/subscribers`, {
        username: form.username,
        emailOverride: form.emailOverride || null,
        active: !!form.active,
      });
      setForm({ username: "", emailOverride: "", active: true });
      setRemUserOpt(null);
      await load();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Save failed", "error");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (username) => {
    const c = await Swal.fire({
      title: "ลบออกจากผู้รับแจ้งเตือน?",
      text: username,
      icon: "warning",
      showCancelButton: true,
    });
    if (!c.isConfirmed) return;
    try {
      await api.delete(`/ts/admin/reminders/subscribers/${encodeURIComponent(username)}`);
      await load();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Delete failed", "error");
    }
  };
  const testSend = async (username) => {
    try {
      await api.post(`/ts/admin/reminders/test-send`, { username });
      Swal.fire("✓", "ส่งทดสอบแล้ว (ดูที่กล่องอีเมล)", "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Test send failed", "error");
    }
  };

  return (
    <>
      <Section title="Subscribers" accent="#6c757d">
        <div className="row g-2">
          <div className="col-md-3">
            <Field label="username">
              <Select
                options={userOptions}
                value={remUserOpt}
                onChange={(opt) => {
                  setForm((f) => ({ ...f, username: opt?.value || "" }));
                  setRemUserOpt(opt);
                }}
                isClearable
                isLoading={usersBusy}
                placeholder="เลือกผู้ใช้…"
                styles={rsStyles}
              />
              {usersBusy && <div className="form-text">กำลังโหลดรายชื่อผู้ใช้…</div>}
            </Field>
          </div>
          <div className="col-md-4">
            <Field label="email override (optional)">
              <input
                className="form-control"
                value={form.emailOverride}
                onChange={(e) => setForm((f) => ({ ...f, emailOverride: e.target.value }))}
              />
            </Field>
          </div>
          <div className="col-md-2">
            <Field label="Active">
              <select
                className="form-select"
                value={form.active ? 1 : 0}
                onChange={(e) => setForm((f) => ({ ...f, active: Number(e.target.value) === 1 }))}
              >
                <option value={1}>Active</option>
                <option value={0}>Inactive</option>
              </select>
            </Field>
          </div>
          <div className="col-md-3 d-flex align-items-end">
            <button className="btn btn-dark w-100" onClick={upsert} disabled={busy}>
              เพิ่ม/อัปเดต {busy && <SpinnerInline />}
            </button>
          </div>
        </div>

        <div className="table-responsive mt-3">
          <table className="table table-sm">
            <thead className="table-light">
              <tr>
                <th>username</th>
                <th>email override</th>
                <th>active</th>
                <th style={{ width: 220 }} className="text-end">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.username}>
                  <td>{r.username}</td>
                  <td>{r.email_override || "-"}</td>
                  <td>{r.active ? "✓" : "-"}</td>
                  <td className="text-end">
                    <RowActions>
                      <button className="btn btn-sm btn-outline-secondary" onClick={() => testSend(r.username)}>
                        ทดสอบส่ง
                      </button>
                      <button className="btn btn-sm btn-outline-danger" onClick={() => remove(r.username)}>
                        ลบ
                      </button>
                    </RowActions>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center text-muted py-4">
                    ยังไม่มีรายชื่อ
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}

/* =========================================
   EXPORT EXCEL
========================================= */
function ExportPane({ users = [], usersBusy = false }) {
  const [df, setDf] = useState(addDays(today(), -30));
  const [dt, setDt] = useState(today());
  const [username, setUsername] = useState("");

  const userOptions = useMemo(() => users.map(userToOption), [users]);
  const [usernameOpt, setUsernameOpt] = useState(null);
  useEffect(() => {
    setUsername(usernameOpt?.value || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usernameOpt]);

  const doExport = () => {
    if (!df || !dt) return Swal.fire("Oops", "กรอกวันที่ให้ครบ", "warning");
    const qs = new URLSearchParams({
      date_from: df,
      date_to: dt,
      ...(username ? { username } : {}),
    }).toString();
    const url = `${API_BASE}/api/ts/admin/export/excel?${qs}`;
    window.open(url, "_blank");
  };

  return (
    <Section
      title="Export Excel (Entries + Daily Summary)"
      accent="#ffc107"
      right={
        <button className="btn btn-sm btn-warning text-dark" onClick={doExport}>
          ดาวน์โหลด
        </button>
      }
    >
      <div className="row g-2 align-items-end" style={{ maxWidth: 720 }}>
        <div className="col-md-3">
          <Field label="From">
            <input type="date" className="form-control" value={df} onChange={(e) => setDf(e.target.value)} />
          </Field>
        </div>
        <div className="col-md-3">
          <Field label="To">
            <input type="date" className="form-control" value={dt} onChange={(e) => setDt(e.target.value)} />
          </Field>
        </div>
        <div className="col-md-3">
          <Field label="username (optional)">
            <Select
              options={userOptions}
              value={usernameOpt}
              onChange={setUsernameOpt}
              isClearable
              isLoading={usersBusy}
              placeholder="-- ทั้งหมด --"
              styles={rsStyles}
            />
            {usersBusy && <div className="form-text">กำลังโหลดรายชื่อผู้ใช้…</div>}
          </Field>
        </div>
        <div className="col-md-3">
          <button className="btn btn-dark w-100" onClick={doExport}>
            ดาวน์โหลด
          </button>
        </div>
      </div>
      <div className="text-muted small mt-2">
        * ไฟล์จะประกอบด้วยชีต Entries และ Daily Summary ตาม API<code> /export/excel</code>
      </div>
    </Section>
  );
}
