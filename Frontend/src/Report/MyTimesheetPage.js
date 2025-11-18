// src/pages/MyTimesheetPage.jsx
// ✅ FRONTEND matched to backend WITH checklist endpoints
// ✅ Enforce: only ONE active (not-paused) entry at a time
// ✅ Start panel: "Assign to me" (self-assign) with company & category BEFORE Start
// ✅ Review Queue — assignments I created OR I am reviewer, in ready_for_review
// ✅ Mobile-first: tables collapse to cards on small screens

import React, { useEffect, useMemo, useState, useCallback } from "react";
import "./MyTimesheetPage.css";
import axios from "axios";
import dayjs from "dayjs";
import "dayjs/locale/th";
import Swal from "sweetalert2";
import { createPortal } from "react-dom";
import Select from "react-select";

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
    confirmStopAllText: "ระบบจะปิดเวลาของงานที่กำลังจับเวลาทั้งหมด ณ ตอนนี้",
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

    // Checklist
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

    // Self-assign (Start Panel)
    startAssignTitle: "Assign ให้ฉัน (ก่อนเริ่ม)",
    saTitle: "ชื่อเรื่อง (ใช้จากช่องงานที่ทำ)",
    saPriority: "ความเร่งด่วน",
    saDue: "กำหนดส่ง",
    saCompany: "บริษัท (จำเป็น)",
    saPickCompany: "— เลือกบริษัท —",
    saNoCompanies: "ยังไม่มีบริษัทให้เลือก",
    saCategory: "หมวดงาน",
    saPickCategory: "— เลือกหมวด —",
    saNoCategories: "— ไม่มีหมวด —",
    saOn: "Assign to me",
    saNeedCompany: "กรุณาเลือกบริษัทก่อนเริ่ม",

    // Review Queue
    reviewQueueTitle: "งานที่ฉันมอบหมาย/หรือฉันเป็นผู้รีวิว (รอตรวจ)",
    reviewQueueHint: "แสดงเฉพาะงานที่อยู่ในสถานะ ready_for_review",
    reviewCategory: "หมวด (รอตรวจ)",
    reviewAge: "เวลาที่รอ",
    reviewApprove: "อนุมัติ",
    reviewSendBack: "ส่งกลับ",
    reviewEmpty: "— ไม่มีงานรอตรวจ —",
    reviewSince: "ตั้งแต่",
    reviewUpdated: "อัปเดต",
    reviewAll: "ทั้งหมด",
    reviewFilter: "กรองหมวด",
    reviewApprovedOk: "อนุมัติและปิดงานแล้ว",
    reviewSentBackOk: "ส่งกลับให้แก้ไขแล้ว",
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
    startTime: "Start",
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

    startAssignTitle: "Assign to me (before start)",
    saTitle: "Title (from ToDo field)",
    saPriority: "Priority",
    saDue: "Due date",
    saCompany: "Company (required)",
    saPickCompany: "— Select company —",
    saNoCompanies: "No companies available",
    saCategory: "Category",
    saPickCategory: "— Select category —",
    saNoCategories: "— No categories —",
    saOn: "Assign to me",
    saNeedCompany: "Please select company before starting",

    reviewQueueTitle: "Assigned by me / I'm reviewer (Ready for review)",
    reviewQueueHint: "Showing only assignments with status ready_for_review",
    reviewCategory: "Category (review)",
    reviewAge: "Waiting time",
    reviewApprove: "Approve",
    reviewSendBack: "Send back",
    reviewEmpty: "— No items in review queue —",
    reviewSince: "since",
    reviewUpdated: "updated",
    reviewAll: "All",
    reviewFilter: "Filter category",
    reviewApprovedOk: "Approved & closed",
    reviewSentBackOk: "Sent back to assignee",
  },
};

const readLangFromStorage = () => {
  if (typeof window === "undefined") return "th";
  return (
    localStorage.getItem("language") || localStorage.getItem("ui_lang") || "th"
  );
};

const today = () => dayjs().format("YYYY-MM-DD");
const toISO = (d) => dayjs(d).format("YYYY-MM-DDTHH:mm:ss");
const toSQL = (d) => dayjs(d).format("YYYY-MM-DD HH:mm:ss");
const fmt = (mins, lang) => {
  const m = Math.max(0, Math.round(mins || 0));
  const text = lang === "th" ? "ชม." : "hrs";
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} ${text}`;
};
const fmtLong = (mins, lang) => {
  const m = Math.max(0, Math.round(mins || 0));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d > 0)
    return `${d}d ${h}:${String(mm).padStart(2, "0")} ${
      lang === "th" ? "ชม." : "hrs"
    }`;
  return fmt(m, lang);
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

function MoreMenu({ open, onClose, children, anchorRef }) {
  if (!open) return null;
  const rect = anchorRef?.current?.getBoundingClientRect?.();
  const top = (rect?.bottom || 0) + 6;
  // Align to the right of trigger; fallback left margin if rect missing
  const left = Math.max(8, rect ? rect.right - 240 : 0);
  return createPortal(
    <div
      className="menu-popup"
      onMouseLeave={onClose}
      style={{ position: "fixed", top, left, zIndex: 2000 }}
    >
      {children}
    </div>,
    document.body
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

/** Compact actions per entry */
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
  const menuBtnRef = React.useRef(null);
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
        <button
          className="btn btn-sm btn-outline-success"
          onClick={onContinue}
          disabled={loading || busy?.continue}
          title={t("ทำต่อ", "Continue")}
        >
          {busy?.continue ? "…" : t("ทำต่อ", "Continue")}
        </button>
      )}

      <div className="menu">
        <button
          className="btn-ghost kebab"
          onClick={() => setMenuOpen((v) => !v)}
          ref={menuBtnRef}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title={t("จัดการ", "Actions")}
        >
          ⋯
        </button>
        <MoreMenu
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          anchorRef={menuBtnRef}
        >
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
          <div className="menu-sep" />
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
function PortalModal({ open, onClose, children, size = "modal-lg" }) {
  if (!open) return null;
  return createPortal(
    <div
      className="modal d-block"
      tabIndex="-1"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0,0,0,0.35)",
        zIndex: 2000, // ให้ชนะ sidebar/card ใด ๆ
      }}
    >
      <div
        className={`modal-dialog ${size} modal-dialog-centered`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-content">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export default function MyTimesheetPage() {
  const [lang, setLang] = useState(readLangFromStorage);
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
    reviewActIds: {},
  });

  // Checklist
  const [openChecklist, setOpenChecklist] = useState(() => new Set());
  const [ckMap, setCkMap] = useState(() => ({}));
  const [ckBusy, setCkBusy] = useState({ load: {}, save: {}, act: {} });

  // Review queue
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewQueue, setReviewQueue] = useState([]);
  const [reviewCat, setReviewCat] = useState("");

  const [workDate, setWorkDate] = useState(today());
  const [tick, setTick] = useState(0);

  // Start Panel (self-assign before start)
  const [todo, setTodo] = useState("");
  const [saOn, setSaOn] = useState(true);
  const [companies, setCompanies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [saCompany, setSaCompany] = useState("");
  const [saCategory, setSaCategory] = useState("");
  const [saPriority, setSaPriority] = useState("normal");
  const [saDue, setSaDue] = useState("");

  // For assignment viewing
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [modalAssignId, setModalAssignId] = useState(null);
  const [modalAssign, setModalAssign] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  // My assignments list
  const [myAssigns, setMyAssigns] = useState([]);
  const [assignLoading, setAssignLoading] = useState(false);

  // inline Start panel inside Running/Timer
  const [startPanelOpen, setStartPanelOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onLangEvt = (e) => {
      const next = e?.detail || readLangFromStorage();
      setLang((prev) => (next && prev !== next ? next : prev));
    };
    const onStorage = (e) => {
      if (e.key === "language" || e.key === "ui_lang") {
        const next = e.newValue || readLangFromStorage();
        setLang((prev) => (next && prev !== next ? next : prev));
      }
    };
    window.addEventListener("language-changed", onLangEvt);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangEvt);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!lang) return;
    dayjs.locale(lang === "th" ? "th" : "en");
    const prevLang = localStorage.getItem("language");
    localStorage.setItem("ui_lang", lang);
    localStorage.setItem("language", lang);
    if (prevLang !== lang) {
      try {
        window.dispatchEvent(
          new CustomEvent("language-changed", { detail: lang })
        );
      } catch (err) {}
    }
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

  const loadAll = useCallback(
    async (date) => {
      setLoading(true);
      setError("");
      try {
        await api.post("/ts/day/ensure", { date });
        const { data: list } = await api.get("/ts/entries", {
          params: { date },
        });
        setEntries(Array.isArray(list) ? list : []);
        let sum = { total_minutes: 0, total_hours: 0 };
        if (date === today()) {
          const { data } = await api.get("/ts/summary/today");
          sum = data || sum;
        } else {
          try {
            const { data } = await api.get("/ts/summary/day", {
              params: { date },
            });
            sum = data || sum;
          } catch {}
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

  const loadCompanies = useCallback(async () => {
    try {
      const { data } = await api.get("/assign/companies");
      setCompanies(Array.isArray(data) ? data : []);
    } catch {}
  }, []);
  const loadCategories = useCallback(async () => {
    try {
      const { data } = await api.get("/assign/categories");
      const rows = Array.isArray(data) ? data : [];
      setCategories(rows);
    } catch {}
  }, []);

  useEffect(() => {
    if (me) {
      loadCompanies();
      loadCategories();
    }
  }, [me, loadCompanies, loadCategories]);

  // Review queue loader — backend has no assigner filter; fetch then filter client-side
  const loadReviewQueue = useCallback(async () => {
    if (!me?.username) return;
    setReviewLoading(true);
    try {
      const { data } = await api.get("/assign/assignments", {
        params: { status: "ready_for_review" },
      });
      const list = (Array.isArray(data) ? data : []).filter(
        (r) =>
          r.reviewer_username === me.username || r.created_by === me.username
      );
      const ts = (a) =>
        a.ready_for_review_at ||
        a.submitted_for_review_at ||
        a.status_changed_at ||
        a.updated_at ||
        a.created_at ||
        null;
      list.sort(
        (a, b) =>
          (ts(a) ? dayjs(ts(a)).valueOf() : 0) -
          (ts(b) ? dayjs(ts(b)).valueOf() : 0)
      );
      setReviewQueue(list);
    } finally {
      setReviewLoading(false);
    }
  }, [me]);

  // Load assignments where I'm the assignee
  const loadMyAssignments = useCallback(async () => {
    if (!me?.username) return;
    setAssignLoading(true);
    try {
      const tryFetch = async (params) => {
        try {
          const { data } = await api.get("/assign/assignments", { params });
          return Array.isArray(data) ? data : [];
        } catch {
          return [];
        }
      };

      let rows = await tryFetch({ assignee_username: me.username });
      if (!rows.length) rows = await tryFetch({ assignee: me.username });

      const keep = new Set(["open", "in_progress", "blocked"]);
      rows = rows.filter((r) => keep.has((r.status || "").toLowerCase()));

      const prioRank = { urgent: 4, high: 3, normal: 2, low: 1 };
      const statRank = {
        open: 1,
        in_progress: 2,
        blocked: 3,
        done: 9,
        cancelled: 10,
      };
      rows.sort((a, b) => {
        const sa = statRank[a.status] ?? 99;
        const sb = statRank[b.status] ?? 99;
        if (sa !== sb) return sa - sb;
        const pa = prioRank[a.priority] ?? 0;
        const pb = prioRank[b.priority] ?? 0;
        if (pa !== pb) return pb - pa;
        const ad = a.due_date ? dayjs(a.due_date).valueOf() : Infinity;
        const bd = b.due_date ? dayjs(b.due_date).valueOf() : Infinity;
        if (ad !== bd) return ad - bd;
        const au = a.updated_at ? dayjs(a.updated_at).valueOf() : 0;
        const bu = b.updated_at ? dayjs(b.updated_at).valueOf() : 0;
        return bu - au;
      });

      setMyAssigns(rows);
    } finally {
      setAssignLoading(false);
    }
  }, [me]);

  useEffect(() => {
    if (me) {
      loadAll(workDate);
      loadReviewQueue();
      loadMyAssignments();
    }
    const id1 = setInterval(() => setTick((x) => x + 1), 1000);
    const id2 = setInterval(() => setTick((x) => x + 1), 60000);
    return () => {
      clearInterval(id1);
      clearInterval(id2);
    };
  }, [me, workDate, loadAll, loadReviewQueue, loadMyAssignments]);

  const runningList = useMemo(
    () => entries.filter((e) => !e.end_time),
    [entries]
  );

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

  const onDeleteEntry = useCallback(
    async (id) => {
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
        setBusy((b) => ({
          ...b,
          deleteIds: { ...b.deleteIds, [id]: true },
        }));
        await api.delete(`/ts/entries/${id}`);
        clearPausedISO(id);
        await loadAll(workDate);
      } catch {
        Swal.fire("Oops", STR[lang].deleteFail, "error");
      } finally {
        setBusy((b) => {
          const n = { ...b.deleteIds };
          delete n[id];
          return { ...b, deleteIds: n };
        });
      }
    },
    [lang, loadAll, workDate]
  );

  const stopEntry = useCallback(
    async (e) => {
      try {
        const now = new Date();
        await api.patch(`/ts/entries/${e.id}`, {
          end_time: toSQL(now),
          break_minutes: (e.break_minutes || 0) + pausedDeltaMinutes(e.id),
        });
      } catch {
        Swal.fire("Oops", STR[lang].stopFail, "error");
      }
    },
    [lang]
  );

  const stopAllRunning = useCallback(async () => {
    if (!runningList.length) return;
    const ok = await Swal.fire({
      icon: "warning",
      title: STR[lang].confirmStopAllTitle(runningList.length),
      text: STR[lang].confirmStopAllText,
      showCancelButton: true,
      confirmButtonText: STR[lang].confirmYes,
      cancelButtonText: STR[lang].confirmCancel,
    }).then((r) => r.isConfirmed);
    if (!ok) return;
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
  }, [runningList, lang, workDate, loadAll]);
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [startMode, setStartMode] = useState("timer"); // "timer" | "manual"

  // ADD: submit from Quick Start Modal
  const handleQuickSubmit = useCallback(async () => {
    // ใช้ค่าเดิมจาก state: todo, saOn, saCompany, saCategory, saPriority, saDue, manual
    const title = (todo || "").trim();
    if (!title) {
      Swal.fire("Oops", STR[lang].mustFill, "warning");
      return;
    }

    try {
      let assignment_id = null;
      if (saOn) {
        if (!saCompany) {
          Swal.fire("Oops", STR[lang].saNeedCompany, "warning");
          return;
        }
        const payload = {
          company_id: Number(saCompany),
          title,
          description: title,
          category_id: saCategory ? Number(saCategory) : null,
          priority: saPriority || "normal",
          status: "in_progress",
          assignee_username: me.username,
          reviewer_username: me.username,
          due_date: saDue || null,
        };
        const { data: a } = await api.post("/assign/assignments", payload);
        assignment_id = a?.id || a?.assignment_id || null;
      }

      if (startMode === "timer") {
        // ข้อกำหนดเดิม: เริ่มได้เฉพาะ "วันนี้"
        if (workDate !== today()) {
          setWorkDate(today());
          Swal.fire("Info", STR[lang].startTodayOnly, "info");
          return;
        }
        // ปิดงานที่วิ่งอยู่ให้หมด
        for (const e of runningList) await stopEntry(e);

        // เริ่มจับเวลา
        await api.post("/ts/entries", {
          date: workDate,
          description: title,
          start_time: toSQL(new Date()),
          source: "timer",
          ...(assignment_id ? { assignment_id } : {}),
        });
      } else {
        // manual mode — ใช้เวลา start/end จาก manual
        const { startHHmm, endHHmm } = manual;
        if (!startHHmm || !endHHmm) {
          Swal.fire("Oops", STR[lang].mustFill, "warning");
          return;
        }
        if (endHHmm <= startHHmm) {
          Swal.fire("Oops", STR[lang].endAfterStart, "warning");
          return;
        }
        await api.post("/ts/entries", {
          date: workDate,
          description: title,
          start_time: `${workDate} ${startHHmm}:00`,
          end_time: `${workDate} ${endHHmm}:00`,
          source: "manual",
          break_minutes: 0,
          ...(assignment_id ? { assignment_id } : {}),
        });
      }

      // reset & reload
      setTodo("");
      setManual({ description: "", startHHmm: "", endHHmm: "" });
      await loadAll(workDate);
      setStartModalOpen(false);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].addFail, "error");
    }
  }, [
    startMode,
    todo,
    saOn,
    saCompany,
    saCategory,
    saPriority,
    saDue,
    manual,
    me?.username,
    workDate,
    runningList,
    stopEntry,
    loadAll,
    lang,
  ]);

  // ===== Self-assign start handler =====
  const handleStart = useCallback(async () => {
    if (workDate !== today()) {
      setWorkDate(today());
      Swal.fire("Info", STR[lang].startTodayOnly, "info");
      return;
    }
    const title = (todo || "").trim();
    if (!title) {
      Swal.fire("Oops", STR[lang].mustFill, "warning");
      return;
    }
    try {
      // ensure only one running: stop all
      for (const e of runningList) await stopEntry(e);

      let assignment_id = null;
      if (saOn) {
        if (!saCompany) {
          Swal.fire("Oops", STR[lang].saNeedCompany, "warning");
          return;
        }
        const payload = {
          company_id: Number(saCompany),
          title,
          description: title,
          category_id: saCategory ? Number(saCategory) : null,
          priority: saPriority,
          status: "in_progress",
          assignee_username: me.username,
          reviewer_username: me.username,
          due_date: saDue || null,
        };
        const { data: a } = await api.post("/assign/assignments", payload);
        assignment_id = a?.id || a?.assignment_id || null;
      }

      // start entry
      const body = {
        date: workDate,
        description: title,
        start_time: toSQL(new Date()),
        source: "timer",
      };
      if (assignment_id) body.assignment_id = assignment_id;
      await api.post("/ts/entries", body);
      setTodo("");
      await loadAll(workDate);
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].startFail,
        "error"
      );
    }
  }, [
    workDate,
    lang,
    todo,
    saOn,
    saCompany,
    saCategory,
    saPriority,
    saDue,
    me?.username,
    runningList,
    stopEntry,
    loadAll,
  ]);

  // ===== resume/pause helpers to enforce single active (not-paused) =====
  const pauseAllExcept = useCallback(
    (keepId) => {
      const nowIso = toISO(new Date());
      entries.forEach((x) => {
        if (
          !x.end_time &&
          String(x.id) !== String(keepId) &&
          !getPausedISO(x.id)
        ) {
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
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].addFail, "error");
    } finally {
      setBusy((b) => ({ ...b, add: false }));
    }
  };

  const companyOptions = companies.map((c) => ({
    value: String(c.company_id),
    label: c.company_name,
  }));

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
        const n = { ...b.stopIds };
        delete n[id];
        return { ...b, stopIds: n };
      });
    }
  };

  // Start timer bound to a specific assignment
  const startFromAssignment = useCallback(
    async (a) => {
      if (workDate !== today()) {
        setWorkDate(today());
        Swal.fire("Info", STR[lang].startTodayOnly, "info");
        return;
      }
      try {
        for (const e of runningList) await stopEntry(e);
        try {
          await api.patch(`/assign/assignments/${a.id}`, {
            status: "in_progress",
          });
        } catch {}
        const desc = `${a.company_name ? `[${a.company_name}] ` : ""}${
          a.title
        }`.trim();
        await api.post("/ts/entries", {
          date: workDate,
          description: desc,
          start_time: toSQL(new Date()),
          source: "timer",
          assignment_id: a.id,
        });
        await Promise.all([loadAll(workDate), loadMyAssignments()]);
      } catch (e) {
        Swal.fire(
          "Oops",
          e?.response?.data?.error || STR[lang].startFail,
          "error"
        );
      }
    },
    [workDate, lang, runningList, stopEntry, loadAll, loadMyAssignments]
  );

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

  // Submit assignment for review
  const submitAssignmentForReview = useCallback(
    async (a) => {
      try {
        await api.patch(`/assign/assignments/${a.id}`, {
          status: "ready_for_review",
        });
        await Promise.all([loadMyAssignments(), loadReviewQueue()]);
        Swal.fire("✓", STR[lang].submittedForReview, "success");
      } catch (e) {
        Swal.fire("Oops", e?.response?.data?.error || "Update failed", "error");
      }
    },
    [loadMyAssignments, loadReviewQueue, lang]
  );

  // Checklist loaders & actions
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
      return { ...m, [entryId]: { ...pack, items, dirty: true } };
    });
  };
  const removeCkItem = (entryId, uid) => {
    setCkMap((m) => {
      const pack = m[entryId];
      if (!pack) return m;
      const items = (pack.items || []).filter((it) => it.id !== uid);
      return { ...m, [entryId]: { ...pack, items, dirty: true } };
    });
  };
  const moveCkItem = (entryId, uid, dir) => {
    setCkMap((m) => {
      const pack = m[entryId];
      if (!pack) return m;
      const arr = [...(pack.items || [])];
      const idx = arr.findIndex((x) => x.id === uid);
      const ni =
        dir === "up" ? Math.max(0, idx - 1) : Math.min(arr.length - 1, idx + 1);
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
        <span className="badge text-bg-success">{STR[lang].statusDone}</span>
      );
    if (st === "in_progress")
      return (
        <span className="badge text-bg-warning text-dark">
          {STR[lang].statusDoing}
        </span>
      );
    return (
      <span className="badge text-bg-secondary">{STR[lang].statusOpen}</span>
    );
  };

  // Helpers for Review Queue
  const readyTs = (a) =>
    a.ready_for_review_at ||
    a.submitted_for_review_at ||
    a.status_changed_at ||
    a.updated_at ||
    a.created_at ||
    null;
  const waitMinutes = (a) =>
    Math.max(
      0,
      dayjs().diff(readyTs(a) ? dayjs(readyTs(a)) : dayjs(), "minute")
    );
  const reviewCatsAgg = useMemo(() => {
    const map = {};
    reviewQueue.forEach((a) => {
      const code = a.category_code || "-";
      const w = waitMinutes(a);
      if (!map[code]) map[code] = { count: 0, total: 0, oldest: 0 };
      map[code].count += 1;
      map[code].total += w;
      map[code].oldest = Math.max(map[code].oldest, w);
    });
    return Object.entries(map)
      .map(([code, v]) => ({ code, ...v }))
      .sort((a, b) => b.count - a.count);
  }, [reviewQueue, tick]);
  const reviewFiltered = useMemo(
    () =>
      !reviewCat
        ? reviewQueue
        : reviewQueue.filter((a) => (a.category_code || "-") === reviewCat),
    [reviewQueue, reviewCat]
  );

  const approveReview = async (a) => {
    setBusy((b) => ({
      ...b,
      reviewActIds: { ...b.reviewActIds, [a.id]: true },
    }));
    try {
      await api.patch(`/assign/assignments/${a.id}`, { status: "done" });
      await loadReviewQueue();
      Swal.fire("✓", STR[lang].reviewApprovedOk, "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Update failed", "error");
    } finally {
      setBusy((b) => {
        const n = { ...b.reviewActIds };
        delete n[a.id];
        return { ...b, reviewActIds: n };
      });
    }
  };
  const sendBackReview = async (a) => {
    const ask = await Swal.fire({
      title: STR[lang].reviewSendBack,
      input: "textarea",
      inputLabel: lang === "th" ? "หมายเหตุ (ถ้ามี)" : "Comment (optional)",
      inputPlaceholder: lang === "th" ? "บอกสิ่งที่ต้องแก้…" : "What to fix…",
      showCancelButton: true,
      confirmButtonText: STR[lang].reviewSendBack,
      cancelButtonText: STR[lang].cancel,
    });
    if (!ask.isConfirmed) return;
    setBusy((b) => ({
      ...b,
      reviewActIds: { ...b.reviewActIds, [a.id]: true },
    }));
    try {
      try {
        await api.patch(`/assign/assignments/${a.id}`, {
          status: "changes_requested",
          review_comment: ask.value || null,
        });
      } catch {
        await api.patch(`/assign/assignments/${a.id}`, {
          status: "in_progress",
          review_comment: ask.value || null,
        });
      }
      await loadReviewQueue();
      Swal.fire("✓", STR[lang].reviewSentBackOk, "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Update failed", "error");
    } finally {
      setBusy((b) => {
        const n = { ...b.reviewActIds };
        delete n[a.id];
        return { ...b, reviewActIds: n };
      });
    }
  };

  // Modal open for assignment view
  const openAssignmentModal = useCallback(async (assignId) => {
    if (!assignId) return;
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

  useEffect(() => {
    const ended = new Set(
      entries.filter((e) => e.end_time).map((e) => String(e.id))
    );
    Object.keys(localStorage)
      .filter((k) => k.startsWith("ts_break_"))
      .forEach((k) => {
        const id = k.replace("ts_break_", "");
        if (ended.has(id)) localStorage.removeItem(k);
      });
  }, [entries]);

  const filteredEntries = useMemo(() => {
    if (!q.trim()) return entries;
    const t = q.trim().toLowerCase();
    return entries.filter((e) =>
      (e.description || "").toLowerCase().includes(t)
    );
  }, [entries, q]);
  const breakTotal = (e) => (e.break_minutes || 0) + pausedDeltaMinutes(e.id);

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
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].addFail, "error");
    } finally {
      setBusy((b) => {
        const n = { ...b.editIds };
        delete n[id];
        return { ...b, editIds: n };
      });
    }
  };

  const truncate = (str, n = 20) => {
    if (!str) return "";
    return str.length > n ? str.slice(0, n) + "…" : str;
  };

  return (
    <div
      className="container py-4 my-timesheet"
      style={{ maxWidth: 1100, marginTop: 80 }}
    >
      {/* Header */}
      <header className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-1">
            {STR[lang].pageTitle}{" "}
            <span className="badge text-bg-primary ms-2">MyPage</span>
          </h4>
          <div className="text-muted small">
            {STR[lang].user}: <strong>{me?.username}</strong> • {STR[lang].date}
            :{" "}
            <strong>
              {dayjs(workDate).locale(lang).format("DD MMM YYYY")}
            </strong>
          </div>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap">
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
        </div>
      </header>

      {/* Running / Manual */}
      <div className="row g-3 mb-3">
        <div className="col-lg-7">
          <div className="card h-100 shadow-sm border-0">
            <div
              className="fw-semibold d-flex flex-wrap gap-2 justify-content-between align-items-center summary-card-header-green "
              style={{
                background: "#19875422",
                border: "none",
                position: "relative",
                padding: "0.9rem 1rem 0.9rem 1rem",
                padding: "8px 12px",
                borderRadius: "6px",
              }}
            >
              <div
                className="fw-semibold d-flex align-items-center gap-2"
                style={{ fontSize: "1.2rem" }}
              >
                <span>💼 {STR[lang].runningSection}</span>
                {runningList.length > 0 && (
                  <span className="badge text-bg-success">
                    {runningList.length}
                  </span>
                )}
              </div>
              <div className="d-flex align-items-center gap-2">
                {runningList.length > 0 && workDate === today() && (
                  <button
                    className="btn btn-outline-danger"
                    onClick={stopAllRunning}
                    disabled={loading || busy.stopAll}
                  >
                    {busy.stopAll ? "…" : STR[lang].stopAll}
                  </button>
                )}
                {/* Quick Start Modal */}
                {startModalOpen && (
                  <PortalModal
                    open={startModalOpen}
                    onClose={() => setStartModalOpen(false)}
                  >
                    <div
                      className="modal-header"
                      style={{
                        background: "var(--app-surface-bg)",
                      }}
                    >
                      <h5 className="modal-title">▶︎ {STR[lang].quickStart}</h5>
                      <button
                        type="button"
                        className="btn-close"
                        onClick={() => setStartModalOpen(false)}
                      />
                    </div>
                    <div
                      className="small text-muted mt-2 "
                      style={{ marginLeft: "1rem" }}
                    >
                      {STR[lang].oneRunningHint}
                    </div>
                    <div className="modal-body">
                      {/* เลือกโหมด */}
                      <div className="d-flex gap-2 mb-3">
                        <div
                          className="btn-group"
                          role="group"
                          aria-label="mode"
                        >
                          <input
                            type="radio"
                            className="btn-check"
                            id="qs-mode-timer"
                            autoComplete="off"
                            checked={startMode === "timer"}
                            onChange={() => setStartMode("timer")}
                          />
                          <label
                            className="btn btn-outline-primary"
                            htmlFor="qs-mode-timer"
                          >
                            {STR[lang].modeTimer}
                          </label>

                          <input
                            type="radio"
                            className="btn-check"
                            id="qs-mode-manual"
                            autoComplete="off"
                            checked={startMode === "manual"}
                            onChange={() => setStartMode("manual")}
                          />
                          <label
                            className="btn btn-outline-primary"
                            htmlFor="qs-mode-manual"
                          >
                            {STR[lang].modeManual}
                          </label>
                        </div>
                      </div>

                      {/* ฟอร์ม */}
                      <div className="row g-2">
                        <div className="col-12">
                          <label className="form-label small">
                            {STR[lang].todo}
                          </label>
                          <textarea
                            className="form-control"
                            rows={2}
                            placeholder={STR[lang].saTitle}
                            value={todo}
                            onChange={(e) => setTodo(e.target.value)}
                          />
                        </div>

                        {/* Assign to me */}
                        <div className="col-12 d-flex align-items-center justify-content-between">
                          <strong className="small">
                            {STR[lang].startAssignTitle}
                          </strong>
                          <div className="form-check form-switch">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              id="qs-saOn"
                              checked={saOn}
                              onChange={(e) => setSaOn(e.target.checked)}
                            />
                            <label
                              className="form-check-label small"
                              htmlFor="qs-saOn"
                            >
                              {STR[lang].saOn}
                            </label>
                          </div>
                        </div>

                        <div className="col-12 col-sm-6 col-md-4">
                          <label className="form-label small">
                            {STR[lang].saCompany}
                          </label>
                          <Select
                            classNamePrefix="select"
                            options={companyOptions}
                            value={
                              companyOptions.find(
                                (o) => o.value === String(saCompany || "")
                              ) || null
                            }
                            onChange={(opt) =>
                              setSaCompany(opt ? opt.value : "")
                            }
                            isDisabled={!saOn}
                            isClearable
                            menuPortalTarget={document.body}
                            menuPosition="fixed"
                            styles={{
                              menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                            }}
                            placeholder={
                              companies.length
                                ? STR[lang].saPickCompany
                                : STR[lang].saNoCompanies
                            }
                          />
                        </div>

                        <div className="col-6 col-md-3">
                          <label className="form-label small">
                            {STR[lang].saCategory}
                          </label>
                          <select
                            className="form-select"
                            value={saCategory}
                            onChange={(e) => setSaCategory(e.target.value)}
                            disabled={!saOn}
                          >
                            <option value="">
                              {categories.length
                                ? STR[lang].saPickCategory
                                : STR[lang].saNoCategories}
                            </option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} — {c.name_th || c.name_en || c.code}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="col-6 col-md-2">
                          <label className="form-label small">
                            {STR[lang].saPriority}
                          </label>
                          <select
                            className="form-select"
                            value={saPriority}
                            onChange={(e) => setSaPriority(e.target.value)}
                            disabled={!saOn}
                          >
                            <option value="low">low</option>
                            <option value="normal">normal</option>
                            <option value="high">high</option>
                            <option value="urgent">urgent</option>
                          </select>
                        </div>

                        <div className="col-6 col-md-3 col-lg-3">
                          <label className="form-label small">
                            {STR[lang].saDue}
                          </label>
                          <input
                            type="date"
                            className="form-control"
                            value={saDue}
                            onChange={(e) => setSaDue(e.target.value)}
                            disabled={!saOn}
                          />
                        </div>

                        {/* เวลาเริ่ม/จบ แสดงเฉพาะโหมด manual */}
                        {startMode === "manual" && (
                          <>
                            <div className="col-6 col-md-3">
                              <label className="form-label small">
                                {STR[lang].startTime}
                              </label>
                              <input
                                type="time"
                                className="form-control"
                                value={manual.startHHmm}
                                onChange={(e) =>
                                  setManual((s) => ({
                                    ...s,
                                    startHHmm: e.target.value,
                                  }))
                                }
                              />
                            </div>
                            <div className="col-6 col-md-3">
                              <label className="form-label small">
                                {lang === "th" ? "เวลาจบ" : "End time"}
                              </label>
                              <div className="input-group">
                                <input
                                  type="time"
                                  className="form-control"
                                  value={manual.endHHmm}
                                  onChange={(e) =>
                                    setManual((s) => ({
                                      ...s,
                                      endHHmm: e.target.value,
                                    }))
                                  }
                                />
                                {workDate === today() && (
                                  <button
                                    type="button"
                                    className="btn btn-outline-secondary"
                                    onClick={() =>
                                      setManual((s) => ({
                                        ...s,
                                        endHHmm: dayjs().format("HH:mm"),
                                      }))
                                    }
                                  >
                                    {STR[lang].now}
                                  </button>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="modal-footer">
                      <button
                        className="btn btn-success"
                        onClick={handleQuickSubmit}
                      >
                        {startMode === "timer"
                          ? `▶︎ ${STR[lang].start}`
                          : STR[lang].add}
                      </button>
                      <button
                        className="btn btn-secondary"
                        onClick={() => setStartModalOpen(false)}
                      >
                        {STR[lang].cancel}
                      </button>
                    </div>
                  </PortalModal>
                )}

                {/* Quick Start → open modal */}
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => {
                    setStartMode("timer"); // default
                    setStartModalOpen(true);
                  }}
                >
                  + {STR[lang].quickStart}
                </button>
              </div>
            </div>
            <div className="card-body" style={{ marginTop: "0px" }}>
              {mode === "timer" && (
                <>
                  {startPanelOpen && (
                    <div
                      id="assignStartForm"
                      className="border rounded-3 p-3 bg-light mt-2"
                    >
                      <div className="row g-2">
                        <div className="col-12">
                          <label className="form-label small">
                            {STR[lang].todo}
                          </label>
                          <textarea
                            className="form-control"
                            rows={2}
                            placeholder={STR[lang].saTitle}
                            value={todo}
                            onChange={(e) => setTodo(e.target.value)}
                          />
                        </div>
                        <div className="col-12 col-sm-6 col-md-4">
                          <label className="form-label small">
                            {STR[lang].saCompany}
                          </label>
                          <select
                            className="form-select"
                            value={saCompany}
                            onChange={(e) => setSaCompany(e.target.value)}
                            disabled={!saOn}
                          >
                            <option value="">
                              {companies.length
                                ? STR[lang].saPickCompany
                                : STR[lang].saNoCompanies}
                            </option>
                            {companies.map((c) => (
                              <option key={c.company_id} value={c.company_id}>
                                {c.company_name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-6 col-md-3">
                          <label className="form-label small">
                            {STR[lang].saCategory}
                          </label>
                          <select
                            className="form-select"
                            value={saCategory}
                            onChange={(e) => setSaCategory(e.target.value)}
                            disabled={!saOn}
                          >
                            <option value="">
                              {categories.length
                                ? STR[lang].saPickCategory
                                : STR[lang].saNoCategories}
                            </option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.code} — {c.name_th || c.name_en || c.code}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-6 col-md-2">
                          <label className="form-label small">
                            {STR[lang].saPriority}
                          </label>
                          <select
                            className="form-select"
                            value={saPriority}
                            onChange={(e) => setSaPriority(e.target.value)}
                            disabled={!saOn}
                          >
                            <option value="low">low</option>
                            <option value="normal">normal</option>
                            <option value="high">high</option>
                            <option value="urgent">urgent</option>
                          </select>
                        </div>
                        <div className="col-6 col-md-2">
                          <label className="form-label small">
                            {STR[lang].saDue}
                          </label>
                          <input
                            type="date"
                            className="form-control"
                            value={saDue}
                            onChange={(e) => setSaDue(e.target.value)}
                            disabled={!saOn}
                          />
                        </div>
                        <div className="col-12 col-md-1 d-grid">
                          <label className="form-label small opacity-0">
                            .
                          </label>
                          <button
                            className="btn btn-success"
                            onClick={handleStart}
                            disabled={loading || busy.start}
                          >
                            {busy.start ? "…" : `▶︎ ${STR[lang].start}`}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Now Working */}
                  <div className="mt-3 ts-divider" />
                  {runningList.length === 0 ? (
                    <div
                      className="text-muted"
                      style={{
                        textAlign: "center",
                        fontSize: "1.5rem",
                        marginTop: "3rem",
                      }}
                    >
                      {STR[lang].noRunning}
                    </div>
                  ) : (
                    <div className="table-responsive table-mobile">
                      <table className="table align-middle mb-0">
                        <thead
                          className="text-allign-center"
                          style={{ borderBottom: "2px solid #e5e7eb" }}
                        >
                          <tr>
                            <th style={{ width: 120 }}>
                              {STR[lang].startTime}
                            </th>
                            {/* ปล่อยให้รายละเอียดกว้างเต็ม */}
                            <th>{STR[lang].todo}</th>
                            <th style={{ width: 180 }} className="text-end">
                              {STR[lang].totalLive}
                            </th>
                          </tr>
                        </thead>

                        <tbody style={{ borderBottom: "2px solid #ffffffff" }}>
                          {runningList.map((e) => {
                            const paused = !!getPausedISO(e.id);
                            return (
                              <React.Fragment key={e.id}>
                                {/* แถวหลัก: เวลาเริ่ม / รายละเอียด / เวลารวม */}
                                <tr>
                                  <td data-label={STR[lang].startTime}>
                                    {dayjs(e.start_time).format("HH:mm")}
                                  </td>

                                  <td data-label={STR[lang].todo}>
                                    <div
                                      style={{
                                        whiteSpace: "pre-wrap",
                                        wordBreak: "break-word",
                                      }}
                                    >
                                      {linkify(e.description)}
                                    </div>

                                    {e.assignment_id && (
                                      <span className="ms-2 badge text-bg-info">
                                        {STR[lang].assignment} #
                                        {e.assignment_id}
                                      </span>
                                    )}

                                    {paused && (
                                      <div className="small text-muted mt-1">
                                        <span className="badge text-bg-warning me-2">
                                          {STR[lang].onBreak}
                                        </span>
                                        {STR[lang].breakTotal}:{" "}
                                        {fmt(breakTotal(e), lang)}
                                      </div>
                                    )}
                                  </td>

                                  <td
                                    data-label={STR[lang].totalLive}
                                    className="text-end"
                                  >
                                    <div>{fmt(liveMinutes(e), lang)}</div>
                                    {!paused && breakTotal(e) > 0 && (
                                      <div className="small text-muted">
                                        {STR[lang].breakTotal}:{" "}
                                        {fmt(breakTotal(e), lang)}
                                      </div>
                                    )}
                                  </td>
                                </tr>

                                {/* แถวล่างสำหรับปุ่ม: พัก/เล่นต่อ/หยุด + ปุ่มเปิด assignment */}
                                <tr>
                                  <td colSpan={3} className="pt-2 pb-3">
                                    <div
                                      className="d-flex justify-content-between align-items-center flex-wrap gap-2"
                                      style={{
                                        borderTop: "1px dashed #e5e7eb",
                                        paddingTop: 8,
                                      }}
                                    >
                                      {/* ซ้าย: ปุ่มไป Assignment (ถ้ามี) */}
                                      <div>
                                        {e.assignment_id && (
                                          <button
                                            className="btn btn-sm btn-outline-dark"
                                            onClick={() =>
                                              openAssignmentModal(
                                                e.assignment_id
                                              )
                                            }
                                            title={STR[lang].goToAssignment}
                                            style={{ marginTop: "30px" }}
                                          >
                                            {STR[lang].open} #{e.assignment_id}
                                          </button>
                                        )}
                                      </div>

                                      {/* ขวา: ปุ่มพัก/เล่นต่อ/หยุด */}
                                      <div>
                                        {workDate === today() && (
                                          <div
                                            className="btn-group"
                                            style={{ marginTop: "30px" }}
                                          >
                                            {!paused ? (
                                              <button
                                                className="btn btn-sm btn-outline-warning"
                                                onClick={() => {
                                                  setBusy((b) => ({
                                                    ...b,
                                                    pauseIds: {
                                                      ...b.pauseIds,
                                                      [e.id]: true,
                                                    },
                                                  }));
                                                  setPausedISO(
                                                    e.id,
                                                    toISO(new Date())
                                                  );
                                                  setTick((x) => x + 1);
                                                  setBusy((b) => {
                                                    const n = { ...b.pauseIds };
                                                    delete n[e.id];
                                                    return {
                                                      ...b,
                                                      pauseIds: n,
                                                    };
                                                  });
                                                }}
                                                disabled={
                                                  loading || busy.pauseIds[e.id]
                                                }
                                              >
                                                {busy.pauseIds[e.id]
                                                  ? "…"
                                                  : STR[lang].pause}
                                              </button>
                                            ) : (
                                              <button
                                                className="btn btn-sm btn-outline-success"
                                                onClick={() => resumeSingle(e)}
                                                disabled={
                                                  loading ||
                                                  busy.resumeIds[e.id]
                                                }
                                              >
                                                {busy.resumeIds[e.id]
                                                  ? "…"
                                                  : STR[lang].resume}
                                              </button>
                                            )}

                                            <button
                                              className="btn btn-sm btn-danger"
                                              onClick={() => handleStop(e.id)}
                                              disabled={
                                                loading || busy.stopIds[e.id]
                                              }
                                            >
                                              {busy.stopIds[e.id]
                                                ? "…"
                                                : STR[lang].stop}
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Summary */}
        <div className="col-lg-5">
          <div className="card h-100 shadow-sm border-0">
            <div
              className="summary-card-header fw-semibold d-flex flex-wrap gap-2 justify-content-between align-items-center"
              style={{
                background: "#0d6efd22",
                borderLeft: "6px solid #0d6efd",
                border: "none",
                position: "relative",
                padding: "0.9rem 1rem 0.9rem 1rem",
                padding: "10px 12px",
                borderRadius: "6px",
              }}
            >
              <strong className="summary-title" style={{ fontSize: "1.2rem" }}>
                📜 Summary
              </strong>
            </div>
            <div className="card-body " style={{ marginTop: "-10px" }}>
              <div className="d-flex flex-column h-100 justify-content-between">
                <div>
                  <div className="d-flex align-items-end justify-content-between">
                    <div>
                      <div
                        className="text-muted small"
                        style={{ marginBottom: "10px", marginTop: "40px" }}
                      >
                        {STR[lang].totalTodayLive}
                      </div>
                      <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>
                        {fmt(sumMinutes, lang)}
                      </div>
                    </div>
                    <div className="text-end">
                      <div
                        className="text-muted small"
                        style={{ marginBottom: "10px", marginTop: "40px" }}
                      >
                        {STR[lang].runningSection}
                      </div>
                      <div style={{ fontSize: "1.25rem", fontWeight: 600 }}>
                        {runningList.length}
                      </div>
                    </div>
                  </div>
                  <div className="progress my-2" style={{ height: 8 }}>
                    <div
                      className="progress-bar"
                      role="progressbar"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((sumMinutes / (8 * 60)) * 100)
                        )}%`,
                      }}
                      aria-valuemin="0"
                      aria-valuemax="100"
                    />
                  </div>
                </div>
                <div className="mt-3">
                  <div
                    className="d-flex gap-3 flex-wrap"
                    style={{
                      width: "200%",
                      marginLeft: "-3%",
                      marginBottom: "0%",
                    }}
                  >
                    <StatChip
                      label={STR[lang].netTime}
                      value={fmt(netMinutes, lang)}
                    />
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

      {/* ===== My Assignments (assignee = me) ===== */}
      <div className="mb-4">
        <div className="card h-100 shadow-sm border-0">
          <div
            className=" summary-card-header-purple fw-semibold d-flex flex-wrap gap-2 justify-content-between align-items-center"
            style={{
              background: "#6610f222",
              borderLeft: "6px solid #6610f2",
              border: "none",
              position: "relative",
              padding: "0.9rem 1rem 0.9rem 1rem",
              padding: "10px 12px",
              borderRadius: "6px",
            }}
          >
            <strong className="summary-title" style={{ fontSize: "1.2rem" }}>
              📌 {STR[lang].assignments}
            </strong>
            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={loadMyAssignments}
              disabled={assignLoading}
            >
              {assignLoading ? "…" : "↻"}
            </button>
          </div>

          <div className="card-body">
            <div className="table-responsive table-mobile table-stack">
              <table className="table table-sm align-middle">
                <thead
                  className="table-light"
                  style={{ borderBottom: "2px solid #e5e7eb" }}
                >
                  <tr>
                    <th style={{ minWidth: 150 }}>{STR[lang].company}</th>
                    <th style={{ minWidth: 400 }}>{STR[lang].todo}</th>
                    <th style={{ minWidth: 120 }}>{STR[lang].priority}</th>
                    <th style={{ minWidth: 100 }}>{STR[lang].due}</th>
                    <th className="text-end" style={{ width: 360 }}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {assignLoading && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-3">
                        <span
                          className="spinner-border spinner-border-sm me-2"
                          role="status"
                        />
                        Loading…
                      </td>
                    </tr>
                  )}

                  {!assignLoading &&
                    myAssigns.map((a) => {
                      const overdue =
                        a.due_date &&
                        dayjs(a.due_date).isBefore(dayjs(), "day") &&
                        !["done", "cancelled"].includes(
                          (a.status || "").toLowerCase()
                        );
                      const prioCls =
                        a.priority === "urgent"
                          ? "text-bg-danger"
                          : a.priority === "high"
                          ? "text-bg-warning"
                          : a.priority === "low"
                          ? "text-bg-secondary"
                          : "text-bg-primary";
                      return (
                        <tr
                          key={a.id}
                          className={overdue ? "table-warning" : ""}
                        >
                          <td data-label={STR[lang].company}>
                            <div className="fw-semibold">
                              {a.company_name || "-"}
                            </div>
                          </td>
                          <td data-label={STR[lang].todo}>
                            <div className="fw-semibold assignment-title">
                              {a.title}
                            </div>
                            <div className="small assignment-title">
                              {linkify(a.description)}
                            </div>
                          </td>
                          <td
                            data-label={STR[lang].priority}
                            style={{ textAlign: "center" }}
                          >
                            <span className={`badge ${prioCls}`}>
                              {a.priority || "-"}
                            </span>
                          </td>
                          <td
                            data-label={STR[lang].due}
                            className={overdue ? "text-danger fw-semibold" : ""}
                            style={{ textAlign: "center" }}
                          >
                            {a.due_date
                              ? dayjs(a.due_date).format("DD MMM")
                              : "-"}
                          </td>
                          <td
                            className="text-end"
                            data-label={lang === "th" ? "จัดการ" : "Actions"}
                          >
                            <div className="btn-group">
                              <button
                                className="btn btn-sm btn-outline-success"
                                title={STR[lang].start}
                                onClick={() => startFromAssignment(a)}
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
                                onClick={() => submitAssignmentForReview(a)}
                              >
                                {STR[lang].submitForReview}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                  {!assignLoading && myAssigns.length === 0 && (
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
      </div>

      {/* ===== Review Queue ===== */}
      <div className="mb-4">
        <div className="card h-100 shadow-sm border-0">
          <div
            className=" summary-card-header-yellow fw-semibold d-flex flex-wrap gap-2 justify-content-between align-items-center"
            style={{
              background: "#ffc10722",
              borderLeft: "6px solid #6610f2",
              border: "none",
              position: "relative",
              padding: "0.9rem 1rem 0.9rem 1rem",
              padding: "10px 12px",
              borderRadius: "6px",
            }}
          >
            <div className="d-flex align-items-center gap-2">
              <strong className="summary-title" style={{ fontSize: "1.2rem" }}>
                🧐 {STR[lang].reviewQueueTitle}
              </strong>
              <span className="badge text-bg-dark">{reviewQueue.length}</span>
            </div>

            <div className="d-flex align-items-center gap-2">
              <label
                className="form-label m-0 small"
                style={{ minWidth: "80px" }}
              >
                {STR[lang].reviewFilter}
              </label>
              <select
                className="form-select form-select-sm"
                style={{ minWidth: 180 }}
                value={reviewCat}
                onChange={(e) => setReviewCat(e.target.value)}
              >
                <option value="">{STR[lang].reviewAll} </option>
                {[
                  ...new Set(reviewQueue.map((x) => x.category_code || "-")),
                ].map((code) => (
                  <option key={code} value={code}>
                    {categories.find((c) => c.code === code)?.name_th ||
                      categories.find((c) => c.code === code)?.name_en ||
                      code ||
                      code}
                  </option>
                ))}
              </select>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={loadReviewQueue}
                disabled={reviewLoading}
                title={STR[lang].refresh}
              >
                {reviewLoading ? "…" : "↻"}
              </button>
            </div>
          </div>

          {/* Category summary chips */}
          <div className="px-3 pt-3">
            {reviewCatsAgg.length > 0 ? (
              <div className="d-flex flex-wrap gap-2">
                {reviewCatsAgg.map((g) => {
                  const label =
                    categories.find((c) => c.code === g.code)?.name_th ||
                    categories.find((c) => c.code === g.code)?.name_en ||
                    g.code;
                  const avg = g.count ? Math.round(g.total / g.count) : 0;
                  return (
                    <div
                      key={g.code}
                      className="d-inline-flex align-items-center gap-2 px-3 py-2 border rounded-3 bg-light"
                    >
                      <strong>{label}</strong>
                      <span className="badge text-bg-primary">{g.count}</span>
                      <span className="text-muted small">
                        {fmtLong(avg, lang)} avg • {fmtLong(g.oldest, lang)} max
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-muted small">
                {STR[lang].reviewQueueHint}
              </div>
            )}
          </div>

          <div className="card-body">
            {/* Desktop */}
            <div className="table-responsive d-none d-lg-block">
              <table className="table table-sm align-middle">
                <thead className="table-light">
                  <tr>
                    <th style={{ minWidth: 150 }}>{STR[lang].company}</th>
                    <th style={{ minWidth: 300 }}>{STR[lang].todo}</th>
                    <th style={{ minWidth: 100 }}>{STR[lang].category}</th>
                    <th style={{ minWidth: 100, textAlign: "center" }}>
                      {STR[lang].assignee}
                    </th>
                    <th style={{ minWidth: 150 }}>{STR[lang].reviewAge}</th>
                    <th className="text-end" style={{ width: 280 }}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {reviewLoading && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-3">
                        <span className="spinner-border spinner-border-sm me-2" />{" "}
                        Loading…
                      </td>
                    </tr>
                  )}
                  {!reviewLoading &&
                    reviewFiltered.map((a) => {
                      const catLabel =
                        categories.find(
                          (c) => c.code === (a.category_code || "-")
                        )?.name_th ||
                        categories.find(
                          (c) => c.code === (a.category_code || "-")
                        )?.name_en ||
                        a.category_code ||
                        "-";
                      const w = waitMinutes(a);
                      const readyAt = readyTs(a);
                      return (
                        <tr key={a.id}>
                          <td className="fw-semibold">
                            {a.company_name || "-"}
                          </td>
                          <td>
                            <div
                              className="small text-muted"
                              style={{
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                maxWidth: 350,
                              }}
                              title={a.description} // hover ดูเต็ม
                            >
                              {truncate(a.description, 20)}
                            </div>
                          </td>

                          <td>
                            <span className="badge text-bg-secondary">
                              {catLabel}
                            </span>
                          </td>
                          <td style={{ textAlign: "center" }}>
                            {a.assignee_username || "-"}
                          </td>
                          <td>
                            <div className="fw-semibold">
                              {fmtLong(w, lang)}
                            </div>
                            <div
                              className="small text-muted"
                              style={{ minWidth: "120px" }}
                            >
                              {STR[lang].reviewSince}:{" "}
                              {readyAt
                                ? dayjs(readyAt).format("DD MMM HH:mm")
                                : "-"}
                            </div>
                          </td>
                          <td className="text-end">
                            <div className="btn-group">
                              <button
                                className="btn btn-sm btn-success"
                                onClick={() => approveReview(a)}
                                disabled={!!busy.reviewActIds[a.id]}
                              >
                                {busy.reviewActIds[a.id]
                                  ? "…"
                                  : STR[lang].reviewApprove}
                              </button>
                              <button
                                className="btn btn-sm btn-outline-warning"
                                onClick={() => sendBackReview(a)}
                                disabled={!!busy.reviewActIds[a.id]}
                              >
                                {STR[lang].reviewSendBack}
                              </button>
                              <button
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => openAssignmentModal(a.id)}
                              >
                                {STR[lang].open} #{a.id}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  {!reviewLoading && reviewFiltered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-3">
                        {STR[lang].reviewEmpty}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="d-lg-none">
            {reviewLoading && (
              <div className="text-center text-muted py-3">
                <span className="spinner-border spinner-border-sm me-2" />{" "}
                Loading…
              </div>
            )}
            {!reviewLoading && reviewFiltered.length === 0 && (
              <div className="text-center text-muted py-3">
                {STR[lang].reviewEmpty}
              </div>
            )}
            {!reviewLoading &&
              reviewFiltered.map((a) => {
                const catLabel =
                  categories.find((c) => c.code === (a.category_code || "-"))
                    ?.name_th ||
                  categories.find((c) => c.code === (a.category_code || "-"))
                    ?.name_en ||
                  a.category_code ||
                  "-";
                const w = waitMinutes(a);
                const readyAt = readyTs(a);
                return (
                  <div
                    key={a.id}
                    className="border rounded-3 p-3 mb-2 card-mobile"
                  >
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div className="fw-semibold">{a.title}</div>
                        <div className="small text-muted">
                          {a.company_name || "-"}
                        </div>
                      </div>
                      <span className="badge text-bg-secondary">
                        {catLabel}
                      </span>
                    </div>
                    {a.description && (
                      <div
                        className="mt-2 small"
                        style={{
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                        }}
                      >
                        {linkify(a.description)}
                      </div>
                    )}
                    <div className="d-flex justify-content-between align-items-center mt-2">
                      <div className="small">
                        👤 {a.assignee_username || "-"}
                        <div className="text-muted">
                          ⏱ {fmtLong(w, lang)} • {STR[lang].reviewSince}{" "}
                          {readyAt
                            ? dayjs(readyAt).format("DD MMM HH:mm")
                            : "-"}
                        </div>
                      </div>
                      <div className="btn-group">
                        <button
                          className="btn btn-sm btn-success"
                          onClick={() => approveReview(a)}
                          disabled={!!busy.reviewActIds[a.id]}
                          title={STR[lang].reviewApprove}
                        >
                          {busy.reviewActIds[a.id] ? "…" : "✓"}
                        </button>
                        <button
                          className="btn btn-sm btn-outline-warning"
                          onClick={() => sendBackReview(a)}
                          disabled={!!busy.reviewActIds[a.id]}
                          title={STR[lang].reviewSendBack}
                        >
                          ↩︎
                        </button>
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => openAssignmentModal(a.id)}
                          title={STR[lang].open}
                        >
                          ↗︎
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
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
          <div className="d-flex gap-2 align-items-center flex-wrap">
            <input
              className="form-control form-control-sm"
              placeholder={STR[lang].search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ width: 220, maxWidth: "100%" }}
            />
            <input
              className="form-control form-control-sm"
              placeholder={STR[lang].notePlaceholder}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{ width: 260, maxWidth: "100%" }}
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
              onClick={async () => {
                try {
                  setBusy((b) => ({ ...b, submit: true }));
                  await api.post("/ts/day/submit", {
                    date: workDate,
                    note: note || null,
                  });
                  Swal.fire("✓", STR[lang].submitOk, "success");
                  await loadAll(workDate);
                } catch (e) {
                  Swal.fire(
                    "Oops",
                    e?.response?.data?.detail || STR[lang].submitFail,
                    "error"
                  );
                } finally {
                  setBusy((b) => ({ ...b, submit: false }));
                }
              }}
              disabled={loading || busy.submit}
            >
              {busy.submit ? "…" : STR[lang].submitDay}
            </button>
          </div>
        </div>

        <div
          className="table-responsive table-mobile table-stack"
          style={{ maxHeight: 520 }}
        >
          <table className="table table-sm align-middle mb-0">
            <thead className="table-light sticky-top">
              <tr>
                <th style={{ width: 70 }}>{STR[lang].startTime}</th>
                <th style={{ width: 70 }}>
                  {lang === "th" ? "เวลาจบ" : "End"}
                </th>
                <th style={{ width: 95 }}>
                  {lang === "th" ? "ระยะเวลา" : "Duration"}
                </th>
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
                      <td data-label={STR[lang].startTime}>
                        {dayjs(e.start_time).format("HH:mm")}
                      </td>
                      <td data-label={lang === "th" ? "เวลาจบ" : "End"}>
                        {isRunning ? (
                          <span className="badge bg-warning text-dark">
                            {STR[lang].runningBadge}
                          </span>
                        ) : (
                          dayjs(e.end_time).format("HH:mm")
                        )}
                      </td>
                      <td data-label={lang === "th" ? "ระยะเวลา" : "Duration"}>
                        <div>{fmt(minutes, lang)}</div>
                        {isRunning && breakTotal(e) > 0 && (
                          <div className="small text-muted">
                            {STR[lang].breakTotal}: {fmt(breakTotal(e), lang)}
                          </div>
                        )}
                      </td>
                      <td data-label={STR[lang].todo}>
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
                          <div
                            style={{
                              whiteSpace: "pre-wrap",
                              wordBreak: "break-word",
                            }}
                          >
                            {linkify(e.description)}
                          </div>
                        )}
                      </td>
                      <td data-label={STR[lang].source}>
                        <span className="badge text-bg-light">
                          {e.assignment_id ? "assignment" : e.source || "-"}
                        </span>
                      </td>
                      <td
                        className="text-end"
                        data-label={lang === "th" ? "จัดการ" : "Actions"}
                      >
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
                          onOpenAssign={() =>
                            openAssignmentModal(e.assignment_id)
                          }
                          onSubmitReview={async () => {
                            if (!e.assignment_id) {
                              Swal.fire(
                                "Info",
                                lang === "th"
                                  ? "รายการนี้ไม่ได้เชื่อม Assignment"
                                  : "This entry has no assignment.",
                                "info"
                              );
                              return;
                            }
                            try {
                              setBusy((b) => ({
                                ...b,
                                submitIds: { ...b.submitIds, [e.id]: true },
                              }));
                              await api.patch(
                                `/assign/assignments/${e.assignment_id}`,
                                {
                                  status: "ready_for_review",
                                }
                              );
                              Swal.fire(
                                "✓",
                                STR[lang].submittedForReview,
                                "success"
                              );
                            } catch (ex) {
                              Swal.fire(
                                "Oops",
                                ex?.response?.data?.error || "Update failed",
                                "error"
                              );
                            } finally {
                              setBusy((b) => {
                                const n = { ...b.submitIds };
                                delete n[e.id];
                                return { ...b, submitIds: n };
                              });
                            }
                          }}
                          onSelfAssign={() => {
                            setMode("timer");
                            setStartPanelOpen(true);
                          }}
                          onDelete={() => onDeleteEntry(e.id)}
                        />
                      </td>
                    </tr>

                    {isOpenCk && (
                      <tr>
                        <td colSpan={6} className="bg-light">
                          <div className="p-3 rounded-3 border">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <div className="d-flex align-items-center gap-2">
                                <strong>📝 {STR[lang].checklist}</strong>
                                {ckMap[e.id]?.dirty && (
                                  <span className="badge text-bg-warning text-dark">
                                    {STR[lang].unsaved}
                                  </span>
                                )}
                              </div>
                              <div className="d-flex gap-2">
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => addCkItem(e.id)}
                                  disabled={
                                    !!ckBusy.load[e.id] || !!ckBusy.save[e.id]
                                  }
                                >
                                  + {STR[lang].addItem}
                                </button>
                                <button
                                  className="btn btn-sm btn-dark"
                                  onClick={() => saveChecklist(e.id)}
                                  disabled={
                                    !ckMap[e.id]?.dirty || !!ckBusy.save[e.id]
                                  }
                                  title={STR[lang].saveChecklist}
                                >
                                  {ckBusy.save[e.id]
                                    ? "…"
                                    : STR[lang].saveChecklist}
                                </button>
                              </div>
                            </div>

                            {ckBusy.load[e.id] ? (
                              <div className="text-muted small py-3">
                                <span className="spinner-border spinner-border-sm me-2" />{" "}
                                Loading…
                              </div>
                            ) : (ckMap[e.id]?.items?.length || 0) === 0 ? (
                              <div className="text-muted">
                                {STR[lang].noneChecklist}
                              </div>
                            ) : (
                              <div className="table-responsive table-mobile">
                                <table className="table table-sm align-middle mb-0">
                                  <thead className="table-light">
                                    <tr>
                                      <th style={{ width: 64 }}>#</th>
                                      <th>{STR[lang].todo}</th>
                                      <th style={{ width: 120 }}>
                                        {STR[lang].timed}
                                      </th>
                                      <th style={{ width: 160 }}>
                                        {STR[lang].timeSpent}
                                      </th>
                                      <th style={{ width: 160 }}>
                                        {STR[lang].confirmed}
                                      </th>
                                      <th
                                        style={{ width: 240 }}
                                        className="text-end"
                                      >
                                        {STR[lang].status}
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(ckMap[e.id]?.items || []).map((it, i) => {
                                      const key = `${e.id}::${it.id || ""}`;
                                      const acting = !!ckBusy.act[key];
                                      const hasUid = !!it.id;
                                      const canStart = !it.done && it.timed;
                                      const canStop = it.has_open === true;
                                      const canDone =
                                        !it.done &&
                                        (it.time_spent_minutes || 0) >= 0;
                                      return (
                                        <tr key={it.id || `tmp-${i}`}>
                                          <td data-label="#">
                                            <div className="btn-group">
                                              <button
                                                className="btn btn-sm btn-outline-secondary"
                                                onClick={() =>
                                                  moveCkItem(e.id, it.id, "up")
                                                }
                                                disabled={i === 0}
                                                title={STR[lang].up}
                                              >
                                                ↑
                                              </button>
                                              <button
                                                className="btn btn-sm btn-outline-secondary"
                                                onClick={() =>
                                                  moveCkItem(
                                                    e.id,
                                                    it.id,
                                                    "down"
                                                  )
                                                }
                                                disabled={
                                                  i ===
                                                  (ckMap[e.id]?.items?.length ||
                                                    1) -
                                                    1
                                                }
                                                title={STR[lang].down}
                                              >
                                                ↓
                                              </button>
                                            </div>
                                          </td>
                                          <td data-label={STR[lang].todo}>
                                            <input
                                              className="form-control form-control-sm"
                                              value={it.text || ""}
                                              placeholder={STR[lang].itemPh}
                                              onChange={(ev) =>
                                                patchCkItem(e.id, it.id, {
                                                  text: ev.target.value,
                                                })
                                              }
                                            />
                                          </td>
                                          <td data-label={STR[lang].timed}>
                                            <div className="form-check">
                                              <input
                                                className="form-check-input"
                                                type="checkbox"
                                                id={`timed-${e.id}-${i}`}
                                                checked={!!it.timed}
                                                onChange={(ev) =>
                                                  patchCkItem(e.id, it.id, {
                                                    timed: !!ev.target.checked,
                                                  })
                                                }
                                              />
                                              <label
                                                className="form-check-label"
                                                htmlFor={`timed-${e.id}-${i}`}
                                              >
                                                {STR[lang].timed}
                                              </label>
                                            </div>
                                          </td>
                                          <td data-label={STR[lang].timeSpent}>
                                            <div className="fw-semibold">
                                              {fmt(
                                                it.time_spent_minutes || 0,
                                                lang
                                              )}
                                            </div>
                                          </td>
                                          <td data-label={STR[lang].confirmed}>
                                            <div className="fw-semibold">
                                              {fmt(
                                                it.confirmed_minutes || 0,
                                                lang
                                              )}
                                            </div>
                                          </td>
                                          <td
                                            data-label={STR[lang].status}
                                            className="text-end"
                                          >
                                            <div className="d-inline-flex align-items-center gap-2">
                                              {renderStatusBadge(it)}
                                              {!it.done && canStart && (
                                                <button
                                                  className="btn btn-sm btn-outline-success"
                                                  onClick={() =>
                                                    startItem(e.id, it)
                                                  }
                                                  disabled={acting}
                                                  title={STR[lang].startSubtask}
                                                >
                                                  {acting ? "…" : "▶︎"}
                                                </button>
                                              )}
                                              {canStop && (
                                                <button
                                                  className="btn btn-sm btn-outline-warning"
                                                  onClick={() =>
                                                    stopItem(e.id, it)
                                                  }
                                                  disabled={acting || !hasUid}
                                                  title={STR[lang].stopSubtask}
                                                >
                                                  ⏸
                                                </button>
                                              )}
                                              {!it.done && (
                                                <button
                                                  className="btn btn-sm btn-outline-primary"
                                                  onClick={() =>
                                                    doneItem(e.id, it)
                                                  }
                                                  disabled={acting || !hasUid}
                                                  title={STR[lang].doneSubtask}
                                                >
                                                  ✓
                                                </button>
                                              )}
                                              <button
                                                className="btn btn-sm btn-outline-danger"
                                                onClick={() =>
                                                  removeCkItem(e.id, it.id)
                                                }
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
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
            <tfoot className="sticky-bottom custom-tfoot">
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
        <PortalModal
          open={showAssignModal}
          onClose={() => setShowAssignModal(false)}
          size="modal-lg"
        >
          <div
            className="modal-header"
            style={{
              background:
                "linear-gradient(90deg, rgba(102,16,242,0.12) 0%, rgba(102,16,242,0.06) 100%)",
              borderLeft: "6px solid #6610f2",
            }}
          >
            <h5 className="modal-title">
              Assignment{" "}
              <span className="badge text-bg-dark">#{modalAssignId}</span>
            </h5>
            <button
              type="button"
              className="btn-close"
              onClick={() => setShowAssignModal(false)}
            />
          </div>
          <div className="modal-body">
            {modalLoading ? (
              <div className="text-center my-4">
                <div className="spinner-border" role="status" />
              </div>
            ) : !modalAssign ? (
              <div className="alert alert-warning mb-0">
                ไม่พบข้อมูล Assignment นี้
              </div>
            ) : (
              <>
                <div className="d-flex justify-content-between flex-wrap mb-3">
                  <div>
                    <div className="fw-semibold" style={{ fontSize: "1.1rem" }}>
                      {modalAssign.title}
                    </div>
                    <div className="text-muted small">
                      {STR[lang].company}:{" "}
                      <strong>{modalAssign.company_name || "-"}</strong>{" "}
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
                    <div className="fw-semibold">
                      {modalAssign.category_code || "-"}
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="small text-muted">{STR[lang].assignee}</div>
                    <div className="fw-semibold">
                      {modalAssign.assignee_username || "-"}
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="small text-muted">{STR[lang].reviewer}</div>
                    <div className="fw-semibold">
                      {modalAssign.reviewer_username || "-"}
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="small text-muted">{STR[lang].due}</div>
                    <div className="fw-semibold">
                      {modalAssign.due_date
                        ? dayjs(modalAssign.due_date).format("DD MMM YYYY")
                        : "-"}
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="small text-muted">{STR[lang].created}</div>
                    <div className="fw-semibold">
                      {modalAssign.created_at
                        ? dayjs(modalAssign.created_at).format(
                            "DD MMM YYYY HH:mm"
                          )
                        : "-"}
                    </div>
                  </div>
                  <div className="col-md-4">
                    <div className="small text-muted">{STR[lang].updated}</div>
                    <div className="fw-semibold">
                      {modalAssign.updated_at
                        ? dayjs(modalAssign.updated_at).format(
                            "DD MMM YYYY HH:mm"
                          )
                        : "-"}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-3 border bg-light">
                  <div className="small text-muted mb-1">
                    {STR[lang].detail}
                  </div>
                  <div
                    style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
                  >
                    {linkify(modalAssign.description || "-")}
                  </div>
                </div>
              </>
            )}
          </div>
          <div className="modal-footer d-flex justify-content-between">
            <div className="text-muted small">
              {modalAssign?.category_code && (
                <span className="badge text-bg-light me-2">
                  {modalAssign.category_code}
                </span>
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
                    onClick={async () => {
                      if (workDate !== today()) {
                        setWorkDate(today());
                        Swal.fire("Info", STR[lang].startTodayOnly, "info");
                        return;
                      }
                      for (const r of runningList) await stopEntry(r);
                      await api.post("/ts/entries", {
                        date: workDate,
                        description: modalAssign.title,
                        start_time: toSQL(new Date()),
                        source: "timer",
                        assignment_id: modalAssign.id,
                      });
                      await loadAll(workDate);
                      setShowAssignModal(false);
                    }}
                  >
                    ▶︎ {STR[lang].start}
                  </button>
                  <button
                    className="btn btn-outline-primary"
                    onClick={async () => {
                      try {
                        await api.patch(
                          `/assign/assignments/${modalAssign.id}`,
                          {
                            status: "ready_for_review",
                          }
                        );
                        Swal.fire("✓", STR[lang].submittedForReview, "success");
                        await loadReviewQueue();
                        setShowAssignModal(false);
                      } catch (ex) {
                        Swal.fire(
                          "Oops",
                          ex?.response?.data?.error || "Update failed",
                          "error"
                        );
                      }
                    }}
                  >
                    {STR[lang].submitForReview}
                  </button>
                </>
              )}
              <button
                className="btn btn-secondary"
                onClick={() => setShowAssignModal(false)}
              >
                {STR[lang].cancel}
              </button>
            </div>
          </div>
        </PortalModal>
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
