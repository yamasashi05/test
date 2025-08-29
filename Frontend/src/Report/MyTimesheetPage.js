// src/pages/MyTimesheetPage.jsx
// // ✅ FRONTEND matched to backend WITH checklist endpoints
// ✅ Enforce: only ONE active (not-paused) entry at a time
// ✅ Running card: "Assign to me" (self-assign only) with company & category selectors

import React, { useEffect, useMemo, useState, useCallback } from "react";
import "./MyTimesheetPage.css";
import axios from "axios";
import dayjs from "dayjs";
import "dayjs/locale/th";
import Swal from "sweetalert2";
import Sidebar from "../Components/Sidebar";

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
    if (s === 401 || s === 403) window.location.href = "/login";
    return Promise.reject(err);
  }
);

const STR = {
  th: {
    pageTitle: "Daily Report (ของฉัน)",
    user: "ผู้ใช้",
    date: "วันที่",
    totalLive: "ระยะเวลา",
    totalClosed: "บันทึกปิดแล้ว",
    netTime: "เวลาสุทธิ (Net)",
    runningSection: "งานที่กำลังจับเวลา",
    stopAll: "⏹ หยุดทั้งหมด",
    noRunning: "ไม่มีงานที่กำลังจับเวลา",
    addManual: "เพิ่มรายการ (กรอกเวลาเอง)",
    todo: "งานที่ทำ",
    startTime: "เวลาเริ่ม",
    endTime: "เวลาเริ่ม/จบ",
    add: "เพิ่มรายการ",
    listAll: "รายการทั้งหมดของวัน",
    notePlaceholder: "โน้ตส่งรายวัน (ไม่บังคับ)",
    refresh: "↻ รีเฟรช",
    submitDay: "ส่งรายวัน",
    start: "เริ่ม",
    stop: "เสร็จสิ้น",
    delete: "ลบ",
    edit: "แก้ไข",
    save: "บันทึก",
    cancel: "ยกเลิก",
    pause: "พัก",
    resume: "กลับมาทำงาน",
    onBreak: "กำลังพัก",
    breakTotal: "พัก",
    breakUpdateFail: "อัปเดตช่วงพักไม่สำเร็จ",
    totalTodayLive: "รวมวันนี้ (สด)",
    noEntries: "ยังไม่มีรายการในวันนี้",
    hLabel: "ชม.",
    confirmDeleteTitle: "ลบรายการนี้?",
    confirmDeleteText: "คุณแน่ใจหรือไม่ว่าต้องการลบรายการนี้",
    confirmYes: "ใช่, ลบเลย",
    confirmCancel: "ยกเลิก",
    confirmStopAllTitle: (n) => `หยุดงานทั้งหมด ${n} รายการ?`,
    confirmStopAllText:
      "ระบบจะปิดเวลาของงานที่กำลังจับเวลาทั้งหมด ณ ตอนนี้",
    mustFill: "กรอกข้อมูลให้ครบ",
    endAfterStart: "เวลาจบต้องหลังเวลาเริ่ม",
    submitOk: "ส่งรายงานวันนี้แล้ว",
    submitFail: "ส่งรายงานไม่สำเร็จ",
    loadFail: "โหลดข้อมูลไม่สำเร็จ",
    startFail: "เริ่มจับเวลาไม่สำเร็จ",
    stopFail: "หยุดจับเวลาไม่สำเร็จ",
    addFail: "เพิ่มรายการไม่สำเร็จ",
    deleteFail: "ลบไม่สำเร็จ",
    pickDate: "เลือกวันที่",
    lang: "ภาษา",
    runningBadge: "กำลังทำ",
    today: "วันนี้",
    search: "ค้นหา…",
    source: "แหล่งที่มา",
    now: "ตอนนี้",
    assignments: "งานที่มอบหมายให้ฉัน",
    assignment: "มอบหมาย",
    pickAssignment: "เชื่อมกับงานที่มอบหมาย",
    company: "บริษัท",
    priority: "ความเร่งด่วน",
    due: "ครบกำหนด",
    goToAssignment: "ดูรายละเอียดงาน",
    continue: "ทำต่อ",
    open: "เปิด",
    detail: "รายละเอียด",
    status: "สถานะ",
    category: "หมวดงาน",
    reviewer: "ผู้รีวิว",
    assignee: "ผู้รับงาน",
    created: "สร้างเมื่อ",
    updated: "อัปเดตเมื่อ",
    submitForReview: "ส่งตรวจ",
    submittedForReview: "ส่งงานให้ผู้รีวิวแล้ว",
    finish: "เสร็จสิ้น",
    finishedOk: "ทำเครื่องหมายเสร็จสิ้นแล้ว",
    modeTimer: "จับเวลา",
    modeManual: "กรอกเวลาเอง",
    quickStart: "เริ่มทันที",
    startTodayOnly:
      "เริ่มจับเวลาได้เฉพาะ “วันนี้” – ระบบสลับวันที่เป็นวันนี้ให้แล้ว",
    autoPaused: "พัก (สลับงาน)",
    autoPausedTitle: "งานนี้ถูกพักโดยอัตโนมัติเมื่อคุณสลับไปทำงานอื่น",
    oneRunningHint:
      "ระบบอนุญาตให้วิ่งได้ทีละ 1 งาน — เมื่อเริ่มงานใหม่ งานที่กำลังวิ่งจะถูกปิดทันที",

    // === Checklist ===
    checklist: "เช็กลิสต์",
    manageChecklist: "เช็กลิสต์",
    addItem: "เพิ่มรายการย่อย",
    itemPh: "พิมพ์รายการย่อย…",
    timed: "จับเวลา",
    timeSpent: "เวลาที่ใช้",
    confirmed: "ยืนยันแล้ว",
    startSubtask: "เริ่มงานย่อย",
    stopSubtask: "หยุดงานย่อย",
    doneSubtask: "เสร็จ (ยืนยันเวลา)",
    statusOpen: "พร้อมทำ",
    statusDoing: "กำลังทำ",
    statusDone: "เสร็จแล้ว",
    saveChecklist: "บันทึกเช็กลิสต์",
    unsaved: "มีการแก้ไขที่ยังไม่บันทึก",
    cannotStartPast:
      "เริ่มงานย่อยได้เฉพาะ “วันนี้” — กรุณาเปลี่ยนวันที่เป็นวันนี้ก่อน",
    remove: "ลบ",
    up: "ขึ้น",
    down: "ลง",
    noneChecklist: "ยังไม่มีเช็กลิสต์",

    // === Self-assign ===
    selfAssignBtn: "มอบหมายให้ฉัน",
    selfAssignTitle: "มอบหมายงานให้ตัวเอง",
    saTitle: "ชื่อเรื่อง (จำเป็น)",
    saDesc: "รายละเอียด",
    saPriority: "ความเร่งด่วน",
    saDue: "กำหนดส่ง",
    saCompany: "บริษัท (จำเป็น)",
    saPickCompany: "— เลือกบริษัท —",
    saNoCompanies: "ยังไม่มีบริษัทให้เลือก",
    saCategory: "หมวดงาน",
    saPickCategory: "— เลือกหมวด —",
    saNoCategories: "— ไม่มีหมวด —",
    saCreate: "สร้างและลิงก์",
    saCancel: "ยกเลิก",
    saCreated: "สร้างและลิงก์งานมอบหมายเรียบร้อย",
    saFail: "สร้างงานมอบหมายไม่สำเร็จ",
    onlySelfNote: "มอบหมายได้เฉพาะผู้ใช้ปัจจุบันเท่านั้น",
    saRequired: "กรุณากรอกชื่อเรื่องและเลือกบริษัท",
  },
  en: {
    pageTitle: "Daily Report (My Page)",
    user: "User",
    date: "Date",
    totalLive: "Today Total (live)",
    totalClosed: "Closed total",
    netTime: "Net time",
    runningSection: "Running tasks",
    stopAll: "⏹ Stop all",
    noRunning: "No running tasks",
    addManual: "Add entry (manual time)",
    todo: "ToDo / What did you do",
    startTime: "Start time",
    endTime: "Start/End",
    add: "Add entry",
    listAll: "All entries of the day",
    notePlaceholder: "Daily note (optional)",
    refresh: "↻ Refresh",
    submitDay: "Submit",
    start: "Start",
    stop: "Finish",
    delete: "Delete",
    edit: "Edit",
    save: "Save",
    cancel: "Cancel",
    pause: "Pause",
    resume: "Resume",
    onBreak: "On break",
    breakTotal: "Break",
    breakUpdateFail: "Failed to update break",
    totalTodayLive: "Today total (live)",
    noEntries: "No entries for this day",
    hLabel: "hrs",
    confirmDeleteTitle: "Delete this entry?",
    confirmDeleteText: "Are you sure you want to delete this entry?",
    confirmYes: "Yes, delete it",
    confirmCancel: "Cancel",
    confirmStopAllTitle: (n) => `Stop all ${n} running tasks?`,
    confirmStopAllText:
      "All running entries will be closed at the current time.",
    mustFill: "Please fill all required fields.",
    endAfterStart: "End time must be after start time.",
    submitOk: "Submitted today's report",
    submitFail: "Failed to submit",
    loadFail: "Failed to load",
    startFail: "Failed to start timer",
    stopFail: "Failed to stop timer",
    addFail: "Failed to add entry",
    deleteFail: "Failed to delete",
    pickDate: "Pick date",
    lang: "Language",
    runningBadge: "Running",
    today: "Today",
    search: "Search…",
    source: "Source",
    now: "Now",
    assignments: "My Assignments",
    assignment: "Assignment",
    pickAssignment: "Link to assignment",
    company: "Company",
    priority: "Priority",
    due: "Due",
    goToAssignment: "Open",
    continue: "Continue",
    open: "Open",
    detail: "Detail",
    status: "Status",
    category: "Category",
    reviewer: "Reviewer",
    assignee: "Assignee",
    created: "Created",
    updated: "Updated",
    submitForReview: "Submit for review",
    submittedForReview: "Submitted for review",
    finish: "Complete",
    finishedOk: "Marked as complete",
    modeTimer: "Timer",
    modeManual: "Manual",
    quickStart: "Quick start",
    startTodayOnly: 'Timer can start for "today" only — switched to today.',
    autoPaused: "Paused (switched)",
    autoPausedTitle:
      "This entry was auto-paused when you switched to another task",
    oneRunningHint:
      "Only one task can run at a time — starting a new one stops the previous immediately.",

    // Checklist
    checklist: "Checklist",
    manageChecklist: "Checklist",
    addItem: "Add item",
    itemPh: "Type checklist item…",
    timed: "Timed",
    timeSpent: "Time spent",
    confirmed: "Confirmed",
    startSubtask: "Start subtask",
    stopSubtask: "Stop subtask",
    doneSubtask: "Done (confirm)",
    statusOpen: "Open",
    statusDoing: "In progress",
    statusDone: "Done",
    saveChecklist: "Save checklist",
    unsaved: "You have unsaved changes",
    cannotStartPast:
      "You can start a subtask only on Today. Please switch date to Today.",
    remove: "Remove",
    up: "Up",
    down: "Down",
    noneChecklist: "No checklist items yet",

    // Self-assign
    selfAssignBtn: "Assign to me",
    selfAssignTitle: "Assign to myself",
    saTitle: "Title (required)",
    saDesc: "Description",
    saPriority: "Priority",
    saDue: "Due date",
    saCompany: "Company (required)",
    saPickCompany: "— Select company —",
    saNoCompanies: "No companies available",
    saCategory: "Category",
    saPickCategory: "— Select category —",
    saNoCategories: "— No categories —",
    saCreate: "Create & link",
    saCancel: "Cancel",
    saCreated: "Assignment created & linked",
    saFail: "Failed to create assignment",
    onlySelfNote: "You can assign only to the current user.",
    saRequired: "Please enter title and select company.",
  },
};

const today = () => dayjs().format("YYYY-MM-DD");
const toISO = (d) => dayjs(d).format("YYYY-MM-DDTHH:mm:ss");
const toSQL = (d) => dayjs(d).format("YYYY-MM-DD HH:mm:ss");
const fmt = (mins, lang) => {
  const m = Math.max(0, Math.round(mins || 0));
  const text = lang === "th" ? "ชม." : "hrs";
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} ${text}`;
};
const genUid = () =>
  `ck-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

function linkify(text) {
  if (!text) return null;
  const parts = [];
  const regex = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
  let last = 0,
    m,
    k = 0;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const url = m[0];
    const href = url.startsWith("http") ? url : `http://${url}`;
    parts.push(
      <a
        key={`lnk-${k++}`}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {url}
      </a>
    );
    last = regex.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function mergedMinutes(entries, isToday) {
  if (!Array.isArray(entries) || entries.length === 0) return 0;
  const ranges = entries
    .map((e) => {
      const s = dayjs(e.start_time).valueOf();
      const eMs = e.end_time
        ? dayjs(e.end_time).valueOf()
        : isToday
          ? dayjs().valueOf()
          : s;
      return { start: Math.min(s, eMs), end: Math.max(s, eMs) };
    })
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start);
  if (ranges.length === 0) return 0;
  const merged = [];
  let cur = { ...ranges[0] };
  for (let i = 1; i < ranges.length; i++) {
    const r = ranges[i];
    if (r.start <= cur.end) cur.end = Math.max(cur.end, r.end);
    else {
      merged.push(cur);
      cur = { ...r };
    }
  }
  merged.push(cur);
  const totalMs = merged.reduce((s, r) => s + (r.end - r.start), 0);
  return Math.round(totalMs / 60000);
}

// ===== Break helpers =====
const bkKey = (id) => `ts_break_${id}`;
const getPausedISO = (id) => localStorage.getItem(bkKey(id));
const setPausedISO = (id, iso) => localStorage.setItem(bkKey(id), iso);
const clearPausedISO = (id) => localStorage.removeItem(bkKey(id));
const pausedDeltaMinutes = (id) => {
  const iso = getPausedISO(id);
  if (!iso) return 0;
  return Math.max(0, dayjs().diff(dayjs(iso), "minute"));
};

function MoreMenu({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div className="menu-popup" onMouseLeave={onClose}>
      {children}
    </div>
  );
}

function MenuItem({ icon, label, hint, onClick, danger }) {
  return (
    <div
      className="menu-item"
      onClick={onClick}
      style={{ color: danger ? "#dc3545" : "inherit" }}
    >
      <span style={{ width: 18, textAlign: "center" }}>{icon}</span>
      <span>{label}</span>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

/** Compact, minimal actions for each entry row */
function ActionCell({
  e,
  lang,
  isRunning,
  paused,
  isOpenCk,
  loading,
  busy,
  ckStat,
  onToggleChecklist,
  onPause,
  onResume,
  onStop,
  onContinue,
  onEdit,
  onOpenAssign,
  onSubmitReview,
  onSelfAssign,
  onDelete,
}) {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const t = (th, en) => (lang === "th" ? th : en);

  const ckLoaded = !!ckStat?.loaded;
  const ckTotal = ckStat?.total ?? 0;
  const ckDone = ckStat?.done ?? 0;
  const ckPending = ckStat?.pending ?? 0;

  const ckBadge = ckLoaded ? `(${ckDone}/${ckTotal})` : "";
  const ckTitle = ckLoaded
    ? `${t("เช็กลิสต์", "Checklist")} • ${t(
      "ยังไม่ทำ",
      "Pending"
    )}: ${ckPending}, ${t("ทำแล้ว", "Done")}: ${ckDone}, ${t(
      "ทั้งหมด",
      "Total"
    )}: ${ckTotal}`
    : t("เช็กลิสต์", "Checklist");

  return (
    <div className="action-bar">
      <button
        className={`btn-ghost primary ${isOpenCk ? "active" : ""}`}
        onClick={onToggleChecklist}
        title={ckTitle}
        aria-label={ckTitle}
      >
        📝{ckBadge}
      </button>

      {isRunning ? (
        <>
          {!paused ? (
            <button
              className="btn-ghost warning"
              onClick={onPause}
              disabled={loading || busy?.pause}
              title={t("พัก", "Pause")}
              aria-label={t("พัก", "Pause")}
            >
              ⏸
            </button>
          ) : (
            <button
              className="btn-ghost success"
              onClick={onResume}
              disabled={loading || busy?.resume}
              title={t("กลับมาทำงาน", "Resume")}
              aria-label={t("กลับมาทำงาน", "Resume")}
            >
              ▶︎
            </button>
          )}

          <button
            className="btn btn-sm btn-danger"
            onClick={onStop}
            disabled={loading || busy?.stop}
            title={t("เสร็จสิ้น", "Finish")}
          >
            {busy?.stop ? "…" : t("เสร็จสิ้น", "Finish")}
          </button>
        </>
      ) : (
        <>
          <button
            className="btn btn-sm btn-outline-success"
            onClick={onContinue}
            disabled={loading || busy?.continue}
            title={t("ทำต่อ", "Continue")}
          >
            {busy?.continue ? "…" : t("ทำต่อ", "Continue")}
          </button>
        </>
      )}

      <div className="menu">
        <button
          className="btn-ghost kebab"
          onClick={() => setMenuOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title={t("จัดการ", "Actions")}
        >
          ⋯
        </button>
        <MoreMenu open={menuOpen} onClose={() => setMenuOpen(false)}>
          {!e.assignment_id && (
            <MenuItem
              icon="➕"
              label={t("มอบหมายให้ฉัน", "Assign to me")}
              onClick={() => {
                setMenuOpen(false);
                onSelfAssign();
              }}
            />
          )}
          {e.assignment_id && (
            <MenuItem
              icon="↗︎"
              label={t("เปิด Assignment", "Open Assignment")}
              onClick={() => {
                setMenuOpen(false);
                onOpenAssign();
              }}
              hint={`#${e.assignment_id}`}
            />
          )}
          {!isRunning && (
            <MenuItem
              icon="✎"
              label={t("แก้ไขคำอธิบาย", "Edit description")}
              onClick={() => {
                setMenuOpen(false);
                onEdit();
              }}
            />
          )}
          {e.assignment_id && (
            <MenuItem
              icon="✓"
              label={t("ส่งตรวจ", "Submit for review")}
              onClick={() => {
                setMenuOpen(false);
                onSubmitReview();
              }}
            />
          )}
          <MenuItem
            icon="🗑"
            label={t("ลบ", "Delete")}
            danger
            onClick={() => {
              setMenuOpen(false);
              onDelete();
            }}
          />
        </MoreMenu>
      </div>
    </div>
  );
}

export default function MyTimesheetPage() {
  const [lang, setLang] = useState(localStorage.getItem("ui_lang") || "th");
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({ total_minutes: 0, total_hours: 0 });
  const [error, setError] = useState("");
  const [mode, setMode] = useState("timer");
  const [manual, setManual] = useState({
    description: "",
    startHHmm: "",
    endHHmm: "",
  });
  const [startDesc, setStartDesc] = useState("");
  const [startAssignId, setStartAssignId] = useState("");
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState({ id: null, text: "" });
  const [busy, setBusy] = useState({
    start: false,
    stopAll: false,
    add: false,
    submit: false,
    stopIds: {},
    deleteIds: {},
    editIds: {},
    resumeIds: {},
    pauseIds: {},
    continueIds: {},
    submitIds: {},
  });

  // === Checklist states ===
  const [openChecklist, setOpenChecklist] = useState(() => new Set());
  const [ckMap, setCkMap] = useState(() => ({}));
  const [ckBusy, setCkBusy] = useState({
    load: {},
    save: {},
    act: {},
  });

  const [myAssigns, setMyAssigns] = useState([]);
  const [startLoading, setStartLoading] = useState(false);

  const [workDate, setWorkDate] = useState(today());
  const [tick, setTick] = useState(0);

  // === Self-assign modal states ===
  const [showSelfAssign, setShowSelfAssign] = useState(false);
  const [saEntry, setSaEntry] = useState(null);
  const [saForm, setSaForm] = useState({
    title: "",
    description: "",
    priority: "normal",
    due_date: "",
    company_id: "",
    category_code: "",
  });
  const [saLoading, setSaLoading] = useState(false);

  // === Companies & Categories for self-assign ===
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  useEffect(() => {
    dayjs.locale(lang === "th" ? "th" : "en");
    localStorage.setItem("ui_lang", lang);
  }, [lang]);

  useEffect(() => {
    const boot = async () => {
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
      }
    };
    boot();
  }, []);

  const loadCompanies = useCallback(async () => {
    setLoadingCompanies(true);
    try {
      let list = null;
      try {
        const { data } = await api.get("/assign/companies");
        list = data;
      } catch { }
      if (!Array.isArray(list)) {
        try {
          const { data } = await api.get("/companies");
          list = data;
        } catch { }
      }
      const rows = Array.isArray(list) ? list : [];
      const normalized = rows
        .map((c) => ({
          id: c.id ?? c.company_id ?? c.code ?? c.tax_id,
          name:
            c.name ??
            c.company_name ??
            (c.tax_id ? `Company ${c.tax_id}` : null),
          tax_id: c.tax_id ?? c.vat ?? null,
        }))
        .filter((c) => c.id != null && c.name);
      setCompanies(normalized);
    } finally {
      setLoadingCompanies(false);
    }
  }, []);

  const loadCategories = useCallback(async () => {
    setLoadingCategories(true);
    try {
      let list = null;
      try {
        const { data } = await api.get("/assign/categories");
        list = data;
      } catch { }
      if (!Array.isArray(list)) {
        try {
          const { data } = await api.get("/assign/categories/codes");
          list = data;
        } catch { }
      }

      let rows = [];
      if (Array.isArray(list)) {
        if (list.length && typeof list[0] === "string") {
          // ถ้า API คืนมาเป็น array ของ string
          rows = list.map((code) => ({ code, name: code, name_th: code }));
        } else {
          // ถ้า API คืนมาเป็น object
          rows = list.map((x) => ({
            code: x.code ?? x.category_code ?? x.id ?? x.name,
            name: x.name ?? x.title ?? x.code, // อังกฤษ (fallback เดิม)
            name_th: x.name_th ?? x.title_th ?? x.local_name_th ?? x.th_name ?? null, // ไทย
          }));
        }
      }
      setCategories(rows);
    } finally {
      setLoadingCategories(false);
    }
  }, []);


  useEffect(() => {
    if (me) {
      // preload for modal
      loadCompanies();
      loadCategories();
    }
  }, [me, loadCompanies, loadCategories]);

  const loadMyAssignments = useCallback(async () => {
    if (!me?.username) return;
    setStartLoading(true);
    try {
      let rows = [];
      try {
        const { data } = await api.get("/assign/assignments", {
          params: { assignee: me.username },
        });
        rows = Array.isArray(data) ? data : [];
      } catch { }
      if (rows.length === 0) {
        try {
          const { data } = await api.get("/assign/assignments", {
            params: { assignee_username: me.username },
          });
          rows = Array.isArray(data) ? data : [];
        } catch { }
      }
      const keep = new Set(["open", "in_progress", "blocked"]);
      const prioRank = { urgent: 4, high: 3, normal: 2, low: 1 };
      const statRank = {
        open: 1,
        in_progress: 2,
        blocked: 3,
        done: 9,
        cancelled: 10,
      };
      const filtered = rows.filter((r) =>
        keep.has((r.status || "").toLowerCase())
      );
      filtered.sort((a, b) => {
        const sa = statRank[a.status] ?? 99,
          sb = statRank[b.status] ?? 99;
        if (sa !== sb) return sa - sb;
        const pa = prioRank[a.priority] ?? 0,
          pb = prioRank[b.priority] ?? 0;
        if (pa !== pb) return pb - pa;
        const ad = a.due_date ? dayjs(a.due_date).valueOf() : Infinity;
        const bd = b.due_date ? dayjs(b.due_date).valueOf() : Infinity;
        if (ad !== bd) return ad - bd;
        const au = a.updated_at ? dayjs(a.updated_at).valueOf() : 0;
        const bu = b.updated_at ? dayjs(b.updated_at).valueOf() : 0;
        return bu - au;
      });
      setMyAssigns(filtered);
    } finally {
      setStartLoading(false);
    }
  }, [me]);

  const loadAll = useCallback(
    async (date) => {
      setLoading(true);
      setError("");
      try {
        await api.post("/ts/day/ensure", { date });
        const { data: list } = await api.get("/ts/entries", { params: { date } });
        setEntries(Array.isArray(list) ? list : []);
        let sum = { total_minutes: 0, total_hours: 0 };
        if (date === today()) {
          const { data } = await api.get("/ts/summary/today");
          sum = data || sum;
        } else {
          try {
            const { data } = await api.get("/ts/summary/day", { params: { date } });
            sum = data || sum;
          } catch { }
        }
        setSummary(sum);
      } catch (e) {
        setError(e?.response?.data?.error || e.message || STR[lang].loadFail);
      } finally {
        setLoading(false);
      }
    },
    [lang]
  );

  useEffect(() => {
    if (me) {
      loadAll(workDate);
      loadMyAssignments();
    }
  }, [me, workDate, loadAll, loadMyAssignments]);

  const runningList = useMemo(
    () => entries.filter((e) => !e.end_time),
    [entries]
  );

  const autoPausedIds = useMemo(() => {
    if (runningList.length !== 1) return new Set();
    const runMs = dayjs(runningList[0].start_time).valueOf();
    return new Set(
      entries
        .filter((e) => e.end_time && dayjs(e.end_time).valueOf() === runMs)
        .map((e) => e.id)
    );
  }, [entries, runningList]);

  useEffect(() => {
    if (runningList.length === 0) return;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [runningList.length]);

  const liveMinutes = useCallback((e) => {
    if (!e) return 0;
    const start = dayjs(e.start_time);
    const end = e.end_time ? dayjs(e.end_time) : dayjs();
    const recordedBreak = e.break_minutes || 0;
    const pendingBreak = pausedDeltaMinutes(e.id);
    return Math.max(
      0,
      end.diff(start, "minute") - recordedBreak - pendingBreak
    );
  }, []);

  const openAssignmentModal = useCallback(async (assignId) => {
    setModalAssignId(assignId);
    setShowAssignModal(true);
    setModalAssign(null);
    setModalLoading(true);
    try {
      const { data } = await api.get(`/assign/assignments/${assignId}`);
      setModalAssign(data || null);
    } catch {
      setModalAssign(null);
    } finally {
      setModalLoading(false);
    }
  }, []);

  const sumMinutes = useMemo(() => {
    const isTodayFlag = workDate === today();
    return entries.reduce((s, e) => {
      const base =
        isTodayFlag && !e.end_time ? liveMinutes(e) : e.duration_minutes || 0;
      return s + base + (e.confirmed_minutes || 0);
    }, 0);
  }, [entries, tick, workDate, liveMinutes]);

  const netMinutes = useMemo(
    () => mergedMinutes(entries, workDate === today()),
    [entries, tick, workDate]
  );

  const workGoalMinutes = 8 * 60;
  const progressPercent = Math.min(
    100,
    Math.round((sumMinutes / workGoalMinutes) * 100)
  );

  // clear paused key for ended entries
  useEffect(() => {
    const ended = new Set(entries.filter((e) => e.end_time).map((e) => String(e.id)));
    Object.keys(localStorage)
      .filter((k) => k.startsWith("ts_break_"))
      .forEach((k) => {
        const id = k.replace("ts_break_", "");
        if (ended.has(id)) localStorage.removeItem(k);
      });
  }, [entries]);

  // === SINGLE-ACTIVE HELPERS ===
  const pauseAllExcept = useCallback(
    (keepId) => {
      const nowIso = toISO(new Date());
      entries.forEach((x) => {
        if (!x.end_time && String(x.id) !== String(keepId) && !getPausedISO(x.id)) {
          setPausedISO(x.id, nowIso);
        }
      });
      setTick((t) => t + 1);
    },
    [entries]
  );

  const resumeSingle = useCallback(
    async (entry) => {
      pauseAllExcept(entry.id);
      const iso = getPausedISO(entry.id);
      if (!iso) return;
      const addMin = Math.max(0, dayjs().diff(dayjs(iso), "minute"));
      setBusy((b) => ({
        ...b,
        resumeIds: { ...b.resumeIds, [entry.id]: true },
      }));
      try {
        await api.patch(`/ts/entries/${entry.id}`, {
          break_minutes: (entry.break_minutes || 0) + addMin,
        });
        clearPausedISO(entry.id);
        await loadAll(workDate);
      } catch (err) {
        Swal.fire(
          "Oops",
          err?.response?.data?.error || STR[lang].breakUpdateFail,
          "error"
        );
      } finally {
        setBusy((b) => {
          const n = { ...b.resumeIds };
          delete n[entry.id];
          return { ...b, resumeIds: n };
        });
      }
    },
    [lang, loadAll, pauseAllExcept, workDate]
  );

  useEffect(() => {
    const notPaused = entries.filter((e) => !e.end_time && !getPausedISO(e.id));
    if (notPaused.length > 1) {
      pauseAllExcept(notPaused[0].id);
    }
  }, [entries, pauseAllExcept]);

  // ===== Actions (entries) =====
  const handleStartFromBar = async (opts = {}) => {
    if (workDate !== today()) {
      setWorkDate(today());
      Swal.fire("Info", STR[lang].startTodayOnly, "info");
      return;
    }
    const chosenAssignId = opts.assignId ?? startAssignId;
    let desc = (opts.desc ?? startDesc).trim();
    const payload = {
      date: workDate,
      start_time: toSQL(new Date()),
      source: "timer",
    };
    if (chosenAssignId) {
      const picked = myAssigns.find(
        (a) => String(a.id) === String(chosenAssignId)
      );
      const companyTxt = picked?.company_name ? `[${picked.company_name}] ` : "";
      if (!desc) desc = `${companyTxt}${picked?.title || ""}`.trim();
      if (picked?.id) payload.assignment_id = picked.id;
    }
    if (!desc) {
      Swal.fire("Oops", STR[lang].mustFill, "warning");
      return;
    }
    payload.description = desc;

    try {
      setBusy((b) => ({ ...b, start: true }));
      await api.post("/ts/entries", payload);
      if (payload.assignment_id) {
        try {
          await api.patch(`/assign/assignments/${payload.assignment_id}`, {
            status: "in_progress",
          });
          await loadMyAssignments();
        } catch { }
      }
      setStartDesc("");
      setStartAssignId("");
      await loadAll(workDate);
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].startFail,
        "error"
      );
    } finally {
      setBusy((b) => ({ ...b, start: false }));
    }
  };

  const handleStop = async (id) => {
    const entry = entries.find((x) => x.id === id);
    const pendingBreak = pausedDeltaMinutes(id);
    try {
      setBusy((b) => ({ ...b, stopIds: { ...b.stopIds, [id]: true } }));
      await api.patch(`/ts/entries/${id}`, {
        end_time: toSQL(new Date()),
        break_minutes: (entry?.break_minutes || 0) + pendingBreak,
      });
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].stopFail,
        "error"
      );
    } finally {
      clearPausedISO(id);
      await loadAll(workDate);
      setBusy((b) => {
        const next = { ...b.stopIds };
        delete next[id];
        return { ...b, stopIds: next };
      });
    }
  };

  const handleStopAll = async () => {
    if (runningList.length === 0) return;
    const c = await Swal.fire({
      title: STR[lang].confirmStopAllTitle(runningList.length),
      text: STR[lang].confirmStopAllText,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: STR[lang].confirmYes,
      cancelButtonText: STR[lang].confirmCancel,
    });
    if (!c.isConfirmed) return;
    try {
      setBusy((b) => ({ ...b, stopAll: true }));
      await Promise.all(
        runningList.map((e) =>
          api.patch(`/ts/entries/${e.id}`, {
            end_time: toSQL(new Date()),
            break_minutes: (e.break_minutes || 0) + pausedDeltaMinutes(e.id),
          })
        )
      );
      runningList.forEach((e) => clearPausedISO(e.id));
      await loadAll(workDate);
    } catch {
      Swal.fire("Oops", STR[lang].stopFail, "error");
    } finally {
      setBusy((b) => ({ ...b, stopAll: false }));
    }
  };

  const handleAddManual = async (ev) => {
    ev.preventDefault();
    const { description, startHHmm, endHHmm } = manual;
    if (!description.trim() || !startHHmm || !endHHmm) {
      Swal.fire("Oops", STR[lang].mustFill, "warning");
      return;
    }
    if (endHHmm <= startHHmm) {
      Swal.fire("Oops", STR[lang].endAfterStart, "warning");
      return;
    }
    const start = `${workDate} ${startHHmm}:00`;
    const end = `${workDate} ${endHHmm}:00`;

    try {
      setBusy((b) => ({ ...b, add: true }));
      await api.post("/ts/entries", {
        date: workDate,
        description: description.trim(),
        start_time: start,
        end_time: end,
        source: "manual",
        break_minutes: 0,
      });
      setManual({ description: "", startHHmm: "", endHHmm: "" });
      await loadAll(workDate);
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].addFail,
        "error"
      );
    } finally {
      setBusy((b) => ({ ...b, add: false }));
    }
  };

  const handleDelete = async (id) => {
    const c = await Swal.fire({
      title: STR[lang].confirmDeleteTitle,
      text: STR[lang].confirmDeleteText,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: STR[lang].confirmYes,
      cancelButtonText: STR[lang].confirmCancel,
    });
    if (!c.isConfirmed) return;
    try {
      setBusy((b) => ({ ...b, deleteIds: { ...b.deleteIds, [id]: true } }));
      await api.delete(`/ts/entries/${id}`);
      clearPausedISO(id);
      setOpenChecklist((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
      setCkMap((m) => {
        const n = { ...m };
        delete n[id];
        return n;
      });
      await loadAll(workDate);
    } catch {
      Swal.fire("Oops", STR[lang].deleteFail, "error");
    } finally {
      setBusy((b) => {
        const next = { ...b.deleteIds };
        delete next[id];
        return { ...b, deleteIds: next };
      });
    }
  };

  const handleSubmitDay = async () => {
    try {
      setBusy((b) => ({ ...b, submit: true }));
      await api.post("/ts/day/submit", { date: workDate, note: note || null });
      Swal.fire("✓", STR[lang].submitOk, "success");
      await loadAll(workDate);
    } catch (e) {
      const msg = e?.response?.data?.detail || STR[lang].submitFail;
      Swal.fire("Oops", msg, "error");
    } finally {
      setBusy((b) => ({ ...b, submit: false }));
    }
  };

  const startEdit = (entry) =>
    setEditing({ id: entry.id, text: entry.description || "" });
  const cancelEdit = () => setEditing({ id: null, text: "" });
  const saveEdit = async () => {
    const id = editing.id;
    if (!id) return;
    try {
      setBusy((b) => ({ ...b, editIds: { ...b.editIds, [id]: true } }));
      await api.patch(`/ts/entries/${id}`, {
        description: (editing.text || "").trim(),
      });
      setEditing({ id: null, text: "" });
      await loadAll(workDate);
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].addFail,
        "error"
      );
    } finally {
      setBusy((b) => {
        const next = { ...b.editIds };
        delete next[id];
        return { ...b, editIds: next };
      });
    }
  };

  const handleContinue = async (entry) => {
    if (workDate !== today()) {
      setWorkDate(today());
      Swal.fire("Info", STR[lang].startTodayOnly, "info");
      return;
    }
    try {
      setBusy((b) => ({
        ...b,
        continueIds: { ...b.continueIds, [entry.id]: true },
      }));
      const payload = {
        date: workDate,
        description: entry.description || "",
        start_time: toSQL(new Date()),
        source: "timer",
      };
      if (entry.assignment_id) payload.assignment_id = entry.assignment_id;
      await api.post("/ts/entries", payload);
      await loadAll(workDate);
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].startFail,
        "error"
      );
    } finally {
      setBusy((b) => {
        const n = { ...b.continueIds };
        delete n[entry.id];
        return { ...b, continueIds: n };
      });
    }
  };

  // ===== Self-assign handlers =====
  const openSelfAssign = (entry) => {
    setSaEntry(entry);
    setSaForm({
      title: (entry.description || "").slice(0, 120),
      description: entry.description || "",
      priority: "normal",
      due_date: "",
      company_id: "",
      category_code: "",
    });
    if (!companies.length) loadCompanies();
    if (!categories.length) loadCategories();
    setShowSelfAssign(true);
  };

  const submitSelfAssign = async () => {
    if (!me?.username || !saEntry) return;
    const title = (saForm.title || "").trim();
    if (!title || !saForm.company_id) {
      Swal.fire("Oops", STR[lang].saRequired, "warning");
      return;
    }
    setSaLoading(true);
    try {
      // 1) create assignment (assignee = me only)
      const payload = {
        title,
        description: (saForm.description || "").trim(),
        priority: saForm.priority || "normal",
        status: "in_progress",
        assignee_username: me.username, // self only
        company_id: saForm.company_id, // REQUIRED
      };
      if (saForm.due_date) payload.due_date = saForm.due_date;
      if (saForm.category_code) payload.category_code = saForm.category_code;

      const { data: created } = await api.post("/assign/assignments", payload);
      const newId = created?.id;
      // 2) link timesheet entry to this assignment
      if (newId) {
        try {
          await api.patch(`/ts/entries/${saEntry.id}`, { assignment_id: newId });
        } catch { }
      }
      await loadMyAssignments();
      await loadAll(workDate);
      setShowSelfAssign(false);
      setSaEntry(null);
      Swal.fire("✓", STR[lang].saCreated, "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].saFail, "error");
    } finally {
      setSaLoading(false);
    }
  };

  // ===== Assign flow from entry row =====
  const handleSubmitEntryForReview = async (entry) => {
    if (!entry?.assignment_id) {
      Swal.fire(
        "Info",
        lang === "th"
          ? "รายการนี้ไม่ได้เชื่อม Assignment"
          : "This entry has no assignment.",
        "info"
      );
      return;
    }
    const id = entry.id;
    try {
      setBusy((b) => ({ ...b, submitIds: { ...b.submitIds, [id]: true } }));
      await api.patch(`/assign/assignments/${entry.assignment_id}`, {
        status: "ready_for_review",
      });
      await loadMyAssignments();
      Swal.fire("✓", STR[lang].submittedForReview, "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Update failed", "error");
    } finally {
      setBusy((b) => {
        const next = { ...b.submitIds };
        delete next[id];
        return { ...b, submitIds: next };
      });
    }
  };

  // Assignment modal (view)
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [modalAssignId, setModalAssignId] = useState(null);
  const [modalAssign, setModalAssign] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  const filteredEntries = useMemo(() => {
    if (!q.trim()) return entries;
    const t = q.trim().toLowerCase();
    return entries.filter((e) =>
      (e.description || "").toLowerCase().includes(t)
    );
  }, [entries, q]);

  const breakTotal = (e) => (e.break_minutes || 0) + pausedDeltaMinutes(e.id);

  // ===== Checklist helpers =====
  const markDirty = (entryId, dirty = true) => {
    setCkMap((m) => ({ ...m, [entryId]: { ...(m[entryId] || {}), dirty } }));
  };

  const loadChecklist = useCallback(
    async (entryId) => {
      setCkBusy((b) => ({ ...b, load: { ...b.load, [entryId]: true } }));
      try {
        const { data } = await api.get(`/ts/entries/${entryId}/checklist`);
        const items = Array.isArray(data?.items) ? data.items : [];
        setCkMap((m) => ({
          ...m,
          [entryId]: {
            items: items.map((it) => ({ ...it })),
            confirmed_minutes: data?.confirmed_minutes || 0,
            dirty: false,
          },
        }));
      } catch (e) {
        Swal.fire(
          "Oops",
          e?.response?.data?.error || STR[lang].loadFail,
          "error"
        );
      } finally {
        setCkBusy((b) => {
          const n = { ...b.load };
          delete n[entryId];
          return { ...b, load: n };
        });
      }
    },
    [lang]
  );

  const toggleChecklist = async (entryId) => {
    setOpenChecklist((s) => {
      const n = new Set(s);
      if (n.has(entryId)) n.delete(entryId);
      else n.add(entryId);
      return n;
    });
    if (!ckMap[entryId]) await loadChecklist(entryId);
  };

  const saveChecklist = async (entryId) => {
    const pack = ckMap[entryId];
    if (!pack) return;
    setCkBusy((b) => ({ ...b, save: { ...b.save, [entryId]: true } }));
    try {
      const payload = {
        items: (pack.items || []).map((it, idx) => ({
          id: it.id || genUid(),
          text: (it.text || "").slice(0, 500),
          done: !!it.done,
          timed: !!it.timed,
          order: Number.isFinite(it.order) ? it.order : idx,
        })),
      };
      await api.put(`/ts/entries/${entryId}/checklist`, payload);
      await loadChecklist(entryId);
      markDirty(entryId, false);
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].loadFail,
        "error"
      );
    } finally {
      setCkBusy((b) => {
        const n = { ...b.save };
        delete n[entryId];
        return { ...b, save: n };
      });
    }
  };

  const withSaveIfDirty = async (entryId, fn) => {
    const pack = ckMap[entryId];
    if (pack?.dirty) {
      await saveChecklist(entryId);
    }
    await fn();
    await loadChecklist(entryId);
  };

  const actKey = (entryId, itemUid) => `${entryId}::${itemUid}`;
  const setActBusy = (key, v) =>
    setCkBusy((b) => ({ ...b, act: { ...b.act, [key]: v } }));

  const startItem = async (entryId, item) => {
    if (workDate !== today()) {
      Swal.fire("Info", STR[lang].cannotStartPast, "info");
      return;
    }
    const key = actKey(entryId, item.id || "");
    setActBusy(key, true);
    try {
      await withSaveIfDirty(entryId, async () => {
        const itemId = item.id || genUid();
        await api.post(`/ts/entries/${entryId}/checklist/${itemId}/start`);
      });
      await loadAll(workDate);
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].startFail,
        "error"
      );
    } finally {
      setActBusy(key, false);
    }
  };

  const stopItem = async (entryId, item) => {
    const key = actKey(entryId, item.id || "");
    setActBusy(key, true);
    try {
      await withSaveIfDirty(entryId, async () => {
        await api.post(`/ts/entries/${entryId}/checklist/${item.id}/stop`);
      });
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].stopFail,
        "error"
      );
    } finally {
      setActBusy(key, false);
    }
  };

  const doneItem = async (entryId, item) => {
    const key = actKey(entryId, item.id || "");
    setActBusy(key, true);
    try {
      await withSaveIfDirty(entryId, async () => {
        await api.post(`/ts/entries/${entryId}/checklist/${item.id}/done`);
      });
      await loadAll(workDate);
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].stopFail,
        "error"
      );
    } finally {
      setActBusy(key, false);
    }
  };

  const addCkItem = (entryId) => {
    const uid = genUid();
    setCkMap((m) => {
      const pack = m[entryId] || {
        items: [],
        confirmed_minutes: 0,
        dirty: false,
      };
      const items = [
        ...pack.items,
        {
          id: uid,
          text: "",
          timed: true,
          done: false,
          order: pack.items?.length || 0,
        },
      ];
      return { ...m, [entryId]: { ...pack, items } };
    });
    markDirty(entryId, true);
  };

  const removeCkItem = (entryId, uid) => {
    setCkMap((m) => {
      const pack = m[entryId];
      if (!pack) return m;
      const items = (pack.items || []).filter((it) => it.id !== uid);
      return { ...m, [entryId]: { ...pack, items } };
    });
    markDirty(entryId, true);
  };

  const moveCkItem = (entryId, uid, dir) => {
    setCkMap((m) => {
      const pack = m[entryId];
      if (!pack) return m;
      const arr = [...(pack.items || [])];
      const idx = arr.findIndex((x) => x.id === uid);
      const ni =
        dir === "up"
          ? Math.max(0, idx - 1)
          : Math.min(arr.length - 1, idx + 1);
      if (ni === idx) return m;
      const tmp = arr[idx];
      arr[idx] = arr[ni];
      arr[ni] = tmp;
      arr.forEach((x, i) => (x.order = i));
      return { ...m, [entryId]: { ...pack, items: arr, dirty: true } };
    });
  };

  const patchCkItem = (entryId, uid, patch) => {
    setCkMap((m) => {
      const pack = m[entryId];
      if (!pack) return m;
      const arr = (pack.items || []).map((it) =>
        it.id === uid ? { ...it, ...patch } : it
      );
      return { ...m, [entryId]: { ...pack, items: arr, dirty: true } };
    });
  };

  const renderStatusBadge = (it) => {
    const st =
      it.status || (it.done ? "done" : it.has_open ? "in_progress" : "open");
    if (st === "done")
      return (
        <span className="badge text-bg-success">
          {STR[lang].statusDone}
        </span>
      );
    if (st === "in_progress")
      return (
        <span className="badge text-bg-warning text-dark">
          {STR[lang].statusDoing}
        </span>
      );
    return (
      <span className="badge text-bg-secondary">
        {STR[lang].statusOpen}
      </span>
    );
  };

  const renderChecklistRow = (entry) => {
    const pack = ckMap[entry.id];
    const items = pack?.items || [];
    const dirty = !!pack?.dirty;
    const saving = !!ckBusy.save[entry.id];
    const loadingPack = !!ckBusy.load[entry.id];

    return (
      <tr>
        <td colSpan={6} className="bg-light">
          <div className="p-3 rounded-3 border">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <div className="d-flex align-items-center gap-2">
                <strong>📝 {STR[lang].checklist}</strong>
                {dirty && (
                  <span className="badge text-bg-warning text-dark">
                    {STR[lang].unsaved}
                  </span>
                )}
              </div>
              <div className="d-flex gap-2">
                <button
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => addCkItem(entry.id)}
                  disabled={loadingPack || saving}
                >
                  + {STR[lang].addItem}
                </button>
                <button
                  className="btn btn-sm btn-dark"
                  onClick={() => saveChecklist(entry.id)}
                  disabled={!dirty || saving}
                  title={STR[lang].saveChecklist}
                >
                  {saving ? "…" : STR[lang].saveChecklist}
                </button>
              </div>
            </div>

            {loadingPack ? (
              <div className="text-muted small py-3">
                <span className="spinner-border spinner-border-sm me-2" /> Loading…
              </div>
            ) : items.length === 0 ? (
              <div className="text-muted">{STR[lang].noneChecklist}</div>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: 64 }}>#</th>
                      <th>{STR[lang].todo}</th>
                      <th style={{ width: 120 }}>{STR[lang].timed}</th>
                      <th style={{ width: 160 }}>{STR[lang].timeSpent}</th>
                      <th style={{ width: 160 }}>{STR[lang].confirmed}</th>
                      <th style={{ width: 240 }} className="text-end">
                        {STR[lang].status}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it, i) => {
                      const key = actKey(entry.id, it.id || "");
                      const acting = !!ckBusy.act[key];
                      const hasUid = !!it.id;
                      const canStart = !it.done && it.timed;
                      const canStop = it.has_open === true;
                      const canDone =
                        !it.done && (it.time_spent_minutes || 0) >= 0;
                      return (
                        <tr key={it.id || `tmp-${i}`}>
                          <td>
                            <div className="btn-group">
                              <button
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => moveCkItem(entry.id, it.id, "up")}
                                disabled={i === 0}
                                title={STR[lang].up}
                              >
                                ↑
                              </button>
                              <button
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => moveCkItem(entry.id, it.id, "down")}
                                disabled={i === items.length - 1}
                                title={STR[lang].down}
                              >
                                ↓
                              </button>
                            </div>
                          </td>
                          <td>
                            <input
                              className="form-control form-control-sm"
                              value={it.text || ""}
                              placeholder={STR[lang].itemPh}
                              onChange={(e) =>
                                patchCkItem(entry.id, it.id, { text: e.target.value })
                              }
                            />
                          </td>
                          <td>
                            <div className="form-check">
                              <input
                                className="form-check-input"
                                type="checkbox"
                                id={`timed-${entry.id}-${i}`}
                                checked={!!it.timed}
                                onChange={(e) =>
                                  patchCkItem(entry.id, it.id, { timed: !!e.target.checked })
                                }
                              />
                              <label className="form-check-label" htmlFor={`timed-${entry.id}-${i}`}>
                                {STR[lang].timed}
                              </label>
                            </div>
                          </td>
                          <td>
                            <div className="fw-semibold">
                              {fmt(it.time_spent_minutes || 0, lang)}
                            </div>
                          </td>
                          <td>
                            <div className="fw-semibold">
                              {fmt(it.confirmed_minutes || 0, lang)}
                            </div>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex align-items-center gap-2">
                              {renderStatusBadge(it)}
                              {!it.done && canStart && (
                                <button
                                  className="btn btn-sm btn-outline-success"
                                  onClick={() => startItem(entry.id, it)}
                                  disabled={acting}
                                  title={STR[lang].startSubtask}
                                >
                                  {acting ? "…" : "▶︎"}
                                </button>
                              )}
                              {canStop && (
                                <button
                                  className="btn btn-sm btn-outline-warning"
                                  onClick={() => stopItem(entry.id, it)}
                                  disabled={acting || !hasUid}
                                  title={STR[lang].stopSubtask}
                                >
                                  ⏸
                                </button>
                              )}
                              {!it.done && (
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => doneItem(entry.id, it)}
                                  disabled={acting || !hasUid}
                                  title={STR[lang].doneSubtask}
                                >
                                  ✓
                                </button>
                              )}
                              <button
                                className="btn btn-sm btn-outline-danger"
                                onClick={() => removeCkItem(entry.id, it.id)}
                                title={STR[lang].remove}
                              >
                                {STR[lang].remove}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="container py-4 my-timesheet" style={{ maxWidth: 1100, marginTop: 80 }}>
      <Sidebar />

      {/* Header */}
      <header className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-1">
            {STR[lang].pageTitle}{" "}
            <span className="badge text-bg-primary ms-2">MyPage</span>
          </h4>
          <div className="text-muted small">
            {STR[lang].user}: <strong>{me?.username}</strong> • {STR[lang].date}:{" "}
            <strong>{dayjs(workDate).locale(lang).format("DD MMM YYYY")}</strong>
          </div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <label className="form-label m-0">{STR[lang].pickDate}</label>
          <input
            type="date"
            className="form-control"
            style={{ width: 180 }}
            value={workDate}
            max={today()}
            onChange={(e) => setWorkDate(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => setWorkDate(today())}
          >
            {STR[lang].today}
          </button>
          <div className="vr mx-2" />
          <label className="form-label m-0">{STR[lang].lang}</label>
          <button
            className="btn btn-outline-secondary"
            onClick={() => setLang((x) => (x === "th" ? "en" : "th"))}
            type="button"
          >
            {lang === "th" ? "TH" : "EN"}
          </button>
        </div>
      </header>

      {/* Top row */}
      <div className="row g-3 mb-3">
        {/* LEFT: Running / Manual */}
        <div className="col-md-7">
          <div className="card h-100 shadow-sm border-0 ts-card">
            <div
              className="card-header d-flex flex-wrap justify-content-between align-items-center gap-2 ts-card-header"
              style={{
                background:
                  "linear-gradient(90deg, rgba(25,135,84,0.12) 0%, rgba(25,135,84,0.06) 100%)",
                borderLeft: "6px solid #198754",
              }}
            >
              <div className="fw-semibold d-flex align-items-center gap-2" style={{ fontSize: "1.05rem" }}>
                <span>⚡ {STR[lang].runningSection}</span>
                {runningList.length > 0 && (
                  <span className="badge text-bg-success">{runningList.length}</span>
                )}
              </div>
              <div className="d-flex align-items-center gap-2">
                <div role="tablist" className="ts-seg">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "timer"}
                    className={`ts-seg-btn ${mode === "timer" ? "is-active" : ""}`}
                    onClick={() => setMode("timer")}
                  >
                    {STR[lang].modeTimer}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "manual"}
                    className={`ts-seg-btn ${mode === "manual" ? "is-active" : ""}`}
                    onClick={() => setMode("manual")}
                  >
                    {STR[lang].modeManual}
                  </button>
                </div>
                {runningList.length > 0 && workDate === today() && (
                  <button
                    className="btn btn-danger ms-2"
                    onClick={handleStopAll}
                    disabled={loading || busy.stopAll}
                  >
                    {busy.stopAll ? "…" : STR[lang].stopAll}
                  </button>
                )}
              </div>
            </div>

            <div className="card-body">
              <div className="small text-muted mt-2">{STR[lang].oneRunningHint}</div>

              {mode === "timer" && (
                <div>
                  <div className="ts-form-grid">
                    <div className="ts-form-col span-2">
                      <label className="form-label small text-muted mb-1">
                        {STR[lang].todo}
                      </label>
                      <input
                        className="form-control"
                        placeholder={lang === "th" ? "พิมพ์รายละเอียด…" : "Type detail…"}
                        value={startDesc}
                        onChange={(e) => setStartDesc(e.target.value)}
                      />
                    </div>
                    <div className="ts-form-col">
                      <label className="form-label small text-muted mb-1">
                        {STR[lang].pickAssignment}
                      </label>
                      <div className="input-group">
                        <select
                          className="form-select"
                          value={startAssignId}
                          onChange={(e) => setStartAssignId(e.target.value)}
                        >
                          <option value="">{lang === "th" ? "— ไม่เชื่อม —" : "— None —"}</option>
                          {myAssigns.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.company_name ? `[${a.company_name}] ` : ""}
                              {a.title}
                              {a.due_date ? ` • ${dayjs(a.due_date).format("DD/MM")}` : ""}
                            </option>
                          ))}
                        </select>
                        <button
                          className="btn btn-outline-secondary"
                          type="button"
                          onClick={loadMyAssignments}
                          disabled={startLoading}
                        >
                          {startLoading ? "…" : "↻"}
                        </button>
                      </div>
                      {startAssignId && (
                        <div className="form-text">
                          {STR[lang].assignment}: #{startAssignId}
                        </div>
                      )}
                    </div>
                    <div className="ts-form-col flex-end">
                      <button
                        className="btn btn-success w-100"
                        onClick={() => handleStartFromBar()}
                        disabled={loading || busy.start}
                        title={STR[lang].quickStart}
                      >
                        {busy.start ? "…" : `▶︎ ${STR[lang].start}`}
                      </button>
                    </div>
                  </div>

                  {/* Running list */}
                  <div className="mt-3 ts-divider" />
                  {runningList.length === 0 ? (
                    <div className="text-muted">{STR[lang].noRunning}</div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th style={{ width: 120 }}>{STR[lang].startTime}</th>
                            <th style={{ width: 300 }}>{STR[lang].todo}</th>
                            <th style={{ width: 200 }}>{STR[lang].totalLive}</th>
                            <th style={{ width: 500 }} className="text-end"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {runningList.map((e) => {
                            const paused = !!getPausedISO(e.id);
                            return (
                              <tr key={e.id}>
                                <td>{dayjs(e.start_time).format("HH:mm")}</td>
                                <td>
                                  <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                                    {linkify(e.description)}
                                  </div>
                                  {e.assignment_id && (
                                    <span className="ms-2 badge text-bg-info">
                                      {STR[lang].assignment} #{e.assignment_id}
                                    </span>
                                  )}
                                  {paused && (
                                    <div className="small text-muted mt-1">
                                      <span className="badge text-bg-warning me-2">
                                        {STR[lang].onBreak}
                                      </span>
                                      {STR[lang].breakTotal}: {fmt(breakTotal(e), lang)}
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <div>{fmt(liveMinutes(e), lang)}</div>
                                  {!paused && breakTotal(e) > 0 && (
                                    <div className="small text-muted">
                                      {STR[lang].breakTotal}: {fmt(breakTotal(e), lang)}
                                    </div>
                                  )}
                                </td>
                                <td className="text-end">
                                  <div className="d-flex justify-content-end align-items-center gap-2 flex-wrap">
                                    {workDate === today() && (
                                      <div className="btn-group">
                                        {!paused ? (
                                          <button
                                            className="btn btn-sm btn-outline-warning"
                                            onClick={() => {
                                              setBusy((b) => ({
                                                ...b,
                                                pauseIds: { ...b.pauseIds, [e.id]: true },
                                              }));
                                              setPausedISO(e.id, toISO(new Date()));
                                              setTick((x) => x + 1);
                                              setBusy((b) => {
                                                const n = { ...b.pauseIds };
                                                delete n[e.id];
                                                return { ...b, pauseIds: n };
                                              });
                                            }}
                                            disabled={loading || busy.pauseIds[e.id]}
                                          >
                                            {busy.pauseIds[e.id] ? "…" : STR[lang].pause}
                                          </button>
                                        ) : (
                                          <button
                                            className="btn btn-sm btn-outline-success"
                                            onClick={() => resumeSingle(e)}
                                            disabled={loading || busy.resumeIds[e.id]}
                                          >
                                            {busy.resumeIds[e.id] ? "…" : STR[lang].resume}
                                          </button>
                                        )}
                                        <button
                                          className="btn btn-sm btn-danger"
                                          onClick={() => handleStop(e.id)}
                                          disabled={loading || busy.stopIds[e.id]}
                                        >
                                          {busy.stopIds[e.id] ? "…" : STR[lang].stop}
                                        </button>
                                      </div>
                                    )}

                                    {/* Self-assign only (no assignment yet) */}
                                    {!e.assignment_id && (
                                      <button
                                        className="btn btn-sm btn-outline-dark"
                                        onClick={() => openSelfAssign(e)}
                                        title={STR[lang].selfAssignTitle}
                                      >
                                        ➕ {STR[lang].selfAssignBtn}
                                      </button>
                                    )}

                                    {e.assignment_id && (
                                      <button
                                        className="btn btn-sm btn-outline-primary"
                                        onClick={() => handleSubmitEntryForReview(e)}
                                        disabled={loading || busy.submitIds[e.id]}
                                      >
                                        {busy.submitIds[e.id] ? "…" : STR[lang].submitForReview}
                                      </button>
                                    )}
                                    <button
                                      className="btn btn-sm btn-outline-secondary"
                                      onClick={() => openAssignmentModal(e.assignment_id)}
                                      disabled={!e.assignment_id}
                                      title={STR[lang].goToAssignment}
                                    >
                                      {STR[lang].open} {e.assignment_id ? `#${e.assignment_id}` : ""}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {mode === "manual" && (
                <form className="ts-form-grid" onSubmit={handleAddManual}>
                  <div className="ts-form-col span-3">
                    <label className="form-label small text-muted mb-1">
                      {STR[lang].todo}
                    </label>
                    <input
                      className="form-control"
                      value={manual.description}
                      onChange={(e) =>
                        setManual((s) => ({ ...s, description: e.target.value }))
                      }
                      placeholder={lang === "th" ? "พิมพ์รายละเอียด…" : "Type detail…"}
                      required
                    />
                  </div>
                  <div className="ts-form-col">
                    <label className="form-label small text-muted mb-1">
                      {STR[lang].startTime}
                    </label>
                    <input
                      type="time"
                      className="form-control"
                      value={manual.startHHmm}
                      onChange={(e) =>
                        setManual((s) => ({ ...s, startHHmm: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="ts-form-col">
                    <label className="form-label small text-muted mb-1">
                      {lang === "th" ? "เวลาจบ" : "End time"}
                    </label>
                    <div className="input-group">
                      <input
                        type="time"
                        className="form-control"
                        value={manual.endHHmm}
                        onChange={(e) =>
                          setManual((s) => ({ ...s, endHHmm: e.target.value }))
                        }
                        required
                      />
                      {workDate === today() && (
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            setManual((s) => ({ ...s, endHHmm: dayjs().format("HH:mm") }))
                          }
                        >
                          {STR[lang].now}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="ts-form-col flex-end">
                    <button className="btn btn-primary w-100" disabled={loading || busy.add}>
                      {busy.add ? "…" : STR[lang].add}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Summary */}
        <div className="col-md-5">
          <div className="card h-100 shadow-sm border-0">
            <div
              className="card-header"
              style={{
                background:
                  "linear-gradient(90deg, rgba(13,110,253,0.12) 0%, rgba(13,110,253,0.06) 100%)",
                borderLeft: "6px solid #0d6efd",
              }}
            >
              <strong>Summary</strong>
            </div>
            <div className="card-body">
              <div className="d-flex flex-column h-100 justify-content-between">
                <div>
                  <div className="d-flex align-items-end justify-content-between">
                    <div>
                      <div className="text-muted small">{STR[lang].totalTodayLive}</div>
                      <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>
                        {fmt(sumMinutes, lang)}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="text-muted small">{STR[lang].runningSection}</div>
                      <div style={{ fontSize: "1.25rem", fontWeight: 600 }}>
                        {runningList.length}
                      </div>
                    </div>
                  </div>
                  <div className="progress my-2" style={{ height: 8 }}>
                    <div
                      className="progress-bar"
                      role="progressbar"
                      style={{ width: `${progressPercent}%` }}
                      aria-valuenow={progressPercent}
                      aria-valuemin="0"
                      aria-valuemax="100"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="d-flex gap-2 flex-wrap">
                    <StatChip label={STR[lang].netTime} value={fmt(netMinutes, lang)} />
                    <StatChip
                      label={STR[lang].totalClosed}
                      value={fmt(summary?.total_minutes || 0, lang)}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Assignments */}
      <div className="card mb-4 shadow-sm border-0">
        <div
          className="card-header d-flex align-items-center justify-content-between"
          style={{
            background:
              "linear-gradient(90deg, rgba(102,16,242,0.12) 0%, rgba(102,16,242,0.06) 100%)",
            borderLeft: "6px solid #6610f2",
          }}
        >
          <strong>📌 {STR[lang].assignments}</strong>
          <button
            className="btn btn-sm btn-outline-secondary"
            onClick={loadMyAssignments}
            disabled={startLoading}
          >
            {startLoading ? "…" : "↻"}
          </button>
        </div>
        <div className="card-body">
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead className="table-light">
                <tr>
                  <th>{STR[lang].company}</th>
                  <th>{STR[lang].todo}</th>
                  <th>{STR[lang].priority}</th>
                  <th>{STR[lang].due}</th>
                  <th className="text-end" style={{ width: 360 }}>
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {startLoading && (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-3">
                      <div className="spinner-border spinner-border-sm me-2" role="status" />
                      Loading…
                    </td>
                  </tr>
                )}
                {!startLoading &&
                  myAssigns.map((a) => {
                    const overdue =
                      a.due_date &&
                      dayjs(a.due_date).isBefore(dayjs(), "day") &&
                      !["done", "cancelled"].includes(a.status);
                    const prioCls =
                      a.priority === "urgent"
                        ? "text-bg-danger"
                        : a.priority === "high"
                          ? "text-bg-warning"
                          : a.priority === "low"
                            ? "text-bg-secondary"
                            : "text-bg-primary";
                    return (
                      <tr key={a.id} className={overdue ? "table-warning" : ""}>
                        <td>
                          <div className="fw-semibold">{a.company_name || "-"}</div>
                        </td>
                        <td>
                          <div className="fw-semibold">{a.title}</div>
                          <div
                            className="small text-muted"
                            style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                          >
                            {linkify(a.description)}
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${prioCls}`}>{a.priority}</span>
                        </td>
                        <td className={overdue ? "text-danger fw-semibold" : ""}>
                          {a.due_date ? dayjs(a.due_date).format("DD MMM") : "-"}
                        </td>
                        <td className="text-end">
                          <div className="btn-group">
                            <button
                              className="btn btn-sm btn-outline-success"
                              title={STR[lang].start}
                              onClick={() => {
                                const desc = `${a.company_name ? `[${a.company_name}] ` : ""}${a.title}`.trim();
                                setMode("timer");
                                setStartAssignId(String(a.id));
                                setStartDesc(desc);
                                handleStartFromBar({ assignId: a.id, desc });
                              }}
                            >
                              ▶︎ {STR[lang].start}
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => openAssignmentModal(a.id)}
                              title={STR[lang].goToAssignment}
                            >
                              {STR[lang].open} #{a.id}
                            </button>
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={async () => {
                                try {
                                  await api.patch(`/assign/assignments/${a.id}`, {
                                    status: "ready_for_review",
                                  });
                                  await loadMyAssignments();
                                  Swal.fire("✓", STR[lang].submittedForReview, "success");
                                } catch (e) {
                                  Swal.fire(
                                    "Oops",
                                    e?.response?.data?.error || "Update failed",
                                    "error"
                                  );
                                }
                              }}
                            >
                              {STR[lang].submitForReview}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                {!startLoading && myAssigns.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center text-muted py-3">
                      — ไม่มีงานค้าง —
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Entries list */}
      <div className="card shadow-sm border-0">
        <div
          className="fw-semibold d-flex flex-wrap gap-2 justify-content-between align-items-center"
          style={{
            marginBottom: 11,
            background:
              "linear-gradient(90deg, rgba(108,117,125,0.12) 0%, rgba(108,117,125,0.06) 100%)",
            borderLeft: "6px solid #6c757d",
            padding: "10px 12px",
          }}
        >
          <span>📒 {STR[lang].listAll}</span>
          <div className="d-flex gap-2 align-items-center">
            <input
              className="form-control form-control-sm"
              placeholder={STR[lang].search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ width: 220 }}
            />
            <input
              className="form-control form-control-sm"
              placeholder={STR[lang].notePlaceholder}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{ width: 260 }}
            />
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => loadAll(workDate)}
              disabled={loading}
            >
              {STR[lang].refresh}
            </button>
            <button
              className="btn btn-sm btn-dark"
              onClick={handleSubmitDay}
              disabled={loading || busy.submit}
            >
              {busy.submit ? "…" : STR[lang].submitDay}
            </button>
          </div>
        </div>

        <div className="table-responsive" style={{ maxHeight: 520 }}>
          <table className="table table-sm align-middle mb-0">
            <thead className="table-light" style={{ position: "sticky", top: 0, zIndex: 1 }}>
              <tr>
                <th style={{ width: 70 }}>{STR[lang].startTime}</th>
                <th style={{ width: 70 }}>{lang === "th" ? "เวลาจบ" : "End"}</th>
                <th style={{ width: 95 }}>{lang === "th" ? "ระยะเวลา" : "Duration"}</th>
                <th>{STR[lang].todo}</th>
                <th style={{ width: 130 }}>{STR[lang].source}</th>
                <th style={{ width: 260 }} className="text-end">
                  {lang === "th" ? "จัดการ" : "Actions"}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-4">
                    {STR[lang].noEntries}
                  </td>
                </tr>
              )}

              {filteredEntries.map((e) => {
                const isRunning = !e.end_time;
                const minutesBase =
                  isRunning && workDate === today()
                    ? liveMinutes(e)
                    : e.duration_minutes || 0;
                const minutes = minutesBase + (e.confirmed_minutes || 0);
                const isEditing = editing.id === e.id;
                const paused = !!getPausedISO(e.id);
                const isOpenCk = openChecklist.has(e.id);
                const num = (v) => (v == null ? 0 : Number(v));
                const autoPaused = autoPausedIds.has(e.id);

                const ckPack = ckMap[e.id];
                const totalCk = ckPack?.items?.length ?? num(e.checklist_total);
                const doneCk = ckPack
                  ? ckPack.items.filter((it) => !!it.done).length
                  : num(e.checklist_done);
                const pendingCk = Math.max(0, totalCk - doneCk);
                const ckLoadedForBadge =
                  !!ckPack ||
                  Number.isFinite(num(e.checklist_total)) ||
                  Number.isFinite(num(e.checklist_done));

                return (
                  <React.Fragment key={e.id}>
                    <tr>
                      <td>{dayjs(e.start_time).format("HH:mm")}</td>
                      <td>
                        {isRunning ? (
                          <span className="badge bg-warning text-dark">
                            {STR[lang].runningBadge}
                          </span>
                        ) : (
                          dayjs(e.end_time).format("HH:mm")
                        )}
                      </td>
                      <td>
                        <div>{fmt(minutes, lang)}</div>
                        {isRunning && breakTotal(e) > 0 && (
                          <div className="small text-muted">
                            {STR[lang].breakTotal}: {fmt(breakTotal(e), lang)}
                          </div>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            className="form-control form-control-sm"
                            value={editing.text}
                            autoFocus
                            onChange={(ev) =>
                              setEditing((p) => ({
                                ...p,
                                text: ev.target.value,
                              }))
                            }
                            onKeyDown={(ev) => {
                              if (ev.key === "Enter") saveEdit();
                              if (ev.key === "Escape") cancelEdit();
                            }}
                          />
                        ) : (
                          <>
                            <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                              {linkify(e.description)}
                            </div>
                            {autoPaused && (
                              <span
                                className="ms-2 badge text-bg-secondary"
                                title={STR[lang].autoPausedTitle}
                              >
                                {STR[lang].autoPaused}
                              </span>
                            )}
                          </>
                        )}
                      </td>
                      <td>
                        <span className="badge text-bg-light">
                          {e.assignment_id ? "assignment" : e.source || "-"}
                        </span>
                      </td>
                      <td className="text-end">
                        <ActionCell
                          e={e}
                          lang={lang}
                          isRunning={isRunning}
                          paused={paused}
                          isOpenCk={isOpenCk}
                          loading={loading}
                          ckStat={{
                            total: totalCk,
                            done: doneCk,
                            pending: pendingCk,
                            loaded: ckLoadedForBadge,
                          }}
                          busy={{
                            pause: busy.pauseIds[e.id],
                            resume: busy.resumeIds[e.id],
                            stop: busy.stopIds[e.id],
                            continue: busy.continueIds[e.id],
                            submit: busy.submitIds[e.id],
                            edit: busy.editIds[e.id],
                            del: busy.deleteIds[e.id],
                          }}
                          onToggleChecklist={() => toggleChecklist(e.id)}
                          onPause={() => {
                            if (getPausedISO(e.id)) return;
                            setBusy((b) => ({
                              ...b,
                              pauseIds: { ...b.pauseIds, [e.id]: true },
                            }));
                            setPausedISO(e.id, toISO(new Date()));
                            setTick((x) => x + 1);
                            setBusy((b) => {
                              const n = { ...b.pauseIds };
                              delete n[e.id];
                              return { ...b, pauseIds: n };
                            });
                          }}
                          onResume={() => resumeSingle(e)}
                          onStop={() => handleStop(e.id)}
                          onContinue={() => handleContinue(e)}
                          onEdit={() => startEdit(e)}
                          onOpenAssign={() => openAssignmentModal(e.assignment_id)}
                          onSubmitReview={() => handleSubmitEntryForReview(e)}
                          onSelfAssign={() => openSelfAssign(e)}
                          onDelete={() => handleDelete(e.id)}
                        />
                      </td>
                    </tr>

                    {isOpenCk && renderChecklistRow(e)}
                  </React.Fragment>
                );
              })}
            </tbody>
            <tfoot className="table-light" style={{ position: "sticky", bottom: 0 }}>
              <tr>
                <th colSpan={2}>{STR[lang].totalTodayLive}</th>
                <th>{fmt(sumMinutes, lang)}</th>
                <th colSpan={3} className="text-end">
                  <span className="me-3">
                    {STR[lang].netTime}: {fmt(netMinutes, lang)}
                  </span>
                </th>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {loading && (
        <div className="text-center mt-3">
          <div className="spinner-border" role="status" />
        </div>
      )}
      {error && (
        <div className="alert alert-danger mt-3" role="alert">
          {error}
        </div>
      )}

      {/* Assignment View Modal */}
      {showAssignModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          onClick={() => setShowAssignModal(false)}
          style={{ backgroundColor: "rgba(0,0,0,0.35)" }}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div
                className="modal-header"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(102,16,242,0.12) 0%, rgba(102,16,242,0.06) 100%)",
                  borderLeft: "6px solid #6610f2",
                }}
              >
                <h5 className="modal-title">
                  Assignment <span className="badge text-bg-dark">#{modalAssignId}</span>
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowAssignModal(false)} />
              </div>
              <div className="modal-body">
                {modalLoading ? (
                  <div className="text-center my-4">
                    <div className="spinner-border" role="status" />
                  </div>
                ) : !modalAssign ? (
                  <div className="alert alert-warning mb-0">ไม่พบข้อมูล Assignment นี้</div>


                ) : (
                  <>
                    <div className="d-flex justify-content-between flex-wrap mb-3">
                      <div>
                        <div className="fw-semibold" style={{ fontSize: "1.1rem" }}>
                          {modalAssign.title}
                        </div>
                        <div className="text-muted small">
                          {STR[lang].company}: <strong>{modalAssign.company_name || "-"}</strong>{" "}
                          {modalAssign.tax_id && (
                            <span className="ms-2">({modalAssign.tax_id})</span>
                          )}
                        </div>
                      </div>
                      <div className="text-end">
                        <span className="badge text-bg-info me-2">
                          {STR[lang].status}: {modalAssign.status || "-"}
                        </span>
                        <span className="badge text-bg-secondary">
                          {STR[lang].priority}: {modalAssign.priority || "-"}
                        </span>
                      </div>
                    </div>

                    <div className="row g-2 mb-3">
                      <div className="col-md-4">
                        <div className="small text-muted">{STR[lang].category}</div>
                        <div className="fw-semibold">{modalAssign.category_code || "-"}</div>
                      </div>
                      <div className="col-md-4">
                        <div className="small text-muted">{STR[lang].assignee}</div>
                        <div className="fw-semibold">{modalAssign.assignee_username || "-"}</div>
                      </div>
                      <div className="col-md-4">
                        <div className="small text-muted">{STR[lang].reviewer}</div>
                        <div className="fw-semibold">{modalAssign.reviewer_username || "-"}</div>
                      </div>
                      <div className="col-md-4">
                        <div className="small text-muted">{STR[lang].due}</div>
                        <div className="fw-semibold">
                          {modalAssign.due_date ? dayjs(modalAssign.due_date).format("DD MMM YYYY") : "-"}
                        </div>
                      </div>
                      <div className="col-md-4">
                        <div className="small text-muted">{STR[lang].created}</div>
                        <div className="fw-semibold">
                          {modalAssign.created_at ? dayjs(modalAssign.created_at).format("DD MMM YYYY HH:mm") : "-"}
                        </div>
                      </div>
                      <div className="col-md-4">
                        <div className="small text-muted">{STR[lang].updated}</div>
                        <div className="fw-semibold">
                          {modalAssign.updated_at ? dayjs(modalAssign.updated_at).format("DD MMM YYYY HH:mm") : "-"}
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-3 border bg-light">
                      <div className="small text-muted mb-1">{STR[lang].detail}</div>
                      <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        {linkify(modalAssign.description || "-")}
                      </div>
                    </div>
                  </>
                )}
              </div>
              <div className="modal-footer d-flex justify-content-between">
                <div className="text-muted small">
                  {modalAssign?.category_code && (
                    <span className="badge text-bg-light me-2">{modalAssign.category_code}</span>
                  )}
                  {modalAssign?.priority && (
                    <span className="badge text-bg-light">
                      {STR[lang].priority}: {modalAssign.priority}
                    </span>
                  )}
                </div>
                <div className="d-flex gap-2">
                  {modalAssign && (
                    <>
                      <button
                        className="btn btn-outline-success"
                        onClick={() => {
                          const desc = `${modalAssign.company_name ? `[${modalAssign.company_name}] ` : ""}${modalAssign.title}`.trim();
                          setMode("timer");
                          setStartAssignId(String(modalAssign.id));
                          setStartDesc(desc);
                          handleStartFromBar({ assignId: modalAssign.id, desc });
                          setShowAssignModal(false);
                        }}
                      >
                        ▶︎ {STR[lang].start}
                      </button>
                      <button
                        className="btn btn-outline-primary"
                        onClick={async () => {
                          try {
                            await api.patch(`/assign/assignments/${modalAssign.id}`, {
                              status: "ready_for_review",
                            });
                            await loadMyAssignments();
                            Swal.fire("✓", STR[lang].submittedForReview, "success");
                            setShowAssignModal(false);
                          } catch (e) {
                            Swal.fire("Oops", e?.response?.data?.error || "Update failed", "error");
                          }
                        }}
                      >
                        {STR[lang].submitForReview}
                      </button>
                    </>
                  )}
                  <button className="btn btn-secondary" onClick={() => setShowAssignModal(false)}>
                    {STR[lang].cancel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Self-Assign Modal (assign to myself only) */}
      {showSelfAssign && (
        <div
          className="modal d-block"
          tabIndex="-1"
          onClick={() => !saLoading && setShowSelfAssign(false)}
          style={{ backgroundColor: "rgba(0,0,0,0.35)" }}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content">
              <div
                className="modal-header"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(25,135,84,0.12) 0%, rgba(25,135,84,0.06) 100%)",
                  borderLeft: "6px solid #198754",
                }}
              >
                <h5 className="modal-title">
                  {STR[lang].selfAssignTitle}
                  <span className="badge text-bg-dark ms-2">{me?.username}</span>
                </h5>
                <button type="button" className="btn-close" onClick={() => !saLoading && setShowSelfAssign(false)} />
              </div>

              <div className="modal-body">
                <div className="alert alert-secondary py-2 mb-3">
                  {STR[lang].onlySelfNote}
                </div>

                <div className="row g-3">
                  <div className="col-md-8">
                    <label className="form-label">{STR[lang].saTitle}</label>
                    <input
                      className="form-control"
                      value={saForm.title}
                      onChange={(e) => setSaForm((s) => ({ ...s, title: e.target.value }))}
                      placeholder={lang === "th" ? "ระบุชื่อเรื่อง…" : "Enter title…"}
                      maxLength={200}
                      required
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">{STR[lang].saPriority}</label>
                    <select
                      className="form-select"
                      value={saForm.priority}
                      onChange={(e) => setSaForm((s) => ({ ...s, priority: e.target.value }))}
                    >
                      <option value="urgent">urgent</option>
                      <option value="high">high</option>
                      <option value="normal">normal</option>
                      <option value="low">low</option>
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">{STR[lang].saCompany}</label>
                    <div className="input-group">
                      <select
                        className="form-select"
                        value={saForm.company_id}
                        onChange={(e) => setSaForm((s) => ({ ...s, company_id: e.target.value }))}
                        required
                      >
                        <option value="">{STR[lang].saPickCompany}</option>
                        {companies.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}{c.tax_id ? ` (${c.tax_id})` : ""}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={loadCompanies}
                        disabled={loadingCompanies}
                        title={STR[lang].refresh}
                      >
                        {loadingCompanies ? "…" : "↻"}
                      </button>
                    </div>
                    {!companies.length && (
                      <div className="form-text text-danger">{STR[lang].saNoCompanies}</div>
                    )}
                  </div>

                  <div className="col-md-6">
                    <label className="form-label">{STR[lang].saCategory}</label>
                    <div className="input-group">
                      <select
                        className="form-select"
                        value={saForm.category_code}
                        onChange={(e) => setSaForm((s) => ({ ...s, category_code: e.target.value }))}
                      >
                        <option value="">{STR[lang].saPickCategory}</option>
                        {categories.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.name_th || c.name || c.code}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={loadCategories}
                        disabled={loadingCategories}
                        title={STR[lang].refresh}
                      >
                        {loadingCategories ? "…" : "↻"}
                      </button>
                    </div>
                    {!categories.length && (
                      <div className="form-text">{STR[lang].saNoCategories}</div>
                    )}
                  </div>

                  <div className="col-md-4">
                    <label className="form-label">{STR[lang].saDue}</label>
                    <input
                      type="date"
                      className="form-control"
                      value={saForm.due_date}
                      onChange={(e) => setSaForm((s) => ({ ...s, due_date: e.target.value }))}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label">{STR[lang].saDesc}</label>
                    <textarea
                      className="form-control"
                      rows={4}
                      value={saForm.description}
                      onChange={(e) => setSaForm((s) => ({ ...s, description: e.target.value }))}
                      placeholder={lang === "th" ? "รายละเอียดเพิ่มเติม…" : "Optional description…"}
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  className="btn btn-dark"
                  onClick={submitSelfAssign}
                  disabled={saLoading}
                >
                  {saLoading ? "…" : STR[lang].saCreate}
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => !saLoading && setShowSelfAssign(false)}
                  disabled={saLoading}
                >
                  {STR[lang].saCancel}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// === small stat chip ===
function StatChip({ label, value }) {
  return (
    <div className="d-inline-flex align-items-center gap-2 px-3 py-2 border rounded-3 bg-light">
      <span className="text-muted small">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
