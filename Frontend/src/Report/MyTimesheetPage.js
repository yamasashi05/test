// src/pages/MyTimesheetPage.jsx
// Revamped: Inline Edit + Continue + Break Intervals + Assignments Picker + Styling + Assignment Detail Modal
// + Start sets assignment to in_progress
// + In entries list: Submit for review -> stop timer immediately then set assignment to ready_for_review
// + Linkify: descriptions & modal now render clickable links

import React, { useEffect, useMemo, useState, useCallback } from "react";
import "./MyTimesheetPage.css";
import axios from "axios";
import dayjs from "dayjs";
import "dayjs/locale/th";
import Swal from "sweetalert2";
import Sidebar from "../Components/Sidebar";

// ====== CONFIG ======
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

// ====== i18n (th/en) ======
const STR = {
  th: {
    pageTitle: "Daily Report (ของฉัน)",
    user: "ผู้ใช้",
    date: "วันที่",
    totalLive: "ระยะเวลา",
    totalClosed: "บันทึกปิดแล้ว",
    netTime: "เวลาสุทธิ (Net)",
    runningSection: "งานที่กำลังจับเวลา",
    startNew: "▶️ เริ่มงานใหม่",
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
    stop: "หยุด",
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
    startPromptTitle: "เริ่มทำอะไร (ToDo)?",
    startPromptPlaceholder: "พิมพ์สิ่งที่ทำ…",
    startPromptConfirm: "เริ่มจับเวลา",
    startPromptCancel: "ยกเลิก",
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
    checklist: "เช็คลิสต์",
    addItem: "เพิ่มข้อย่อย",
    itemPlaceholder: "พิมพ์รายละเอียด…",
    syncDesc: "Sync → Description",
    today: "วันนี้",
    search: "ค้นหา…",
    source: "แหล่งที่มา",
    now: "ตอนนี้",
    // new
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
    // review flow
    submitForReview: "ส่งตรวจ",
    submittedForReview: "ส่งงานให้ผู้รีวิวแล้ว",
    // finish (removed UI, keep string harmless)
    finish: "เสร็จสิ้น",
    finishedOk: "ทำเครื่องหมายเสร็จสิ้นแล้ว",
  },
  en: {
    pageTitle: "Daily Report (My Page)",
    user: "User",
    date: "Date",
    totalLive: "Today Total (live)",
    totalClosed: "Closed total",
    netTime: "Net time",
    runningSection: "Running tasks",
    startNew: "▶️ Start new",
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
    stop: "Stop",
    delete: "Delete",
    edit: "Edit",
    save: "Save",
    cancel: "Cancel",
    pause: "Pause",
    resume: "Resume",
    onBreak: "On break",
    breakTotal: "Break total",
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
    startPromptTitle: "What are you starting?",
    startPromptPlaceholder: "Type a description...",
    startPromptConfirm: "Start",
    startPromptCancel: "Cancel",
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
    checklist: "Checklist",
    addItem: "Add item",
    itemPlaceholder: "Type detail…",
    syncDesc: "Sync → Description",
    today: "Today",
    search: "Search…",
    source: "Source",
    now: "Now",
    // new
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
    // review flow
    submitForReview: "Submit for review",
    submittedForReview: "Submitted for review",
    // finish (removed UI)
    finish: "Complete",
    finishedOk: "Marked as complete",
  },
};

const today = () => dayjs().format("YYYY-MM-DD");
const toISO = (d) => dayjs(d).format("YYYY-MM-DDTHH:mm:ss"); // for local storage
const toSQL = (d) => dayjs(d).format("YYYY-MM-DD HH:mm:ss"); // for DB payload
const fmt = (mins, lang) => {
  const m = Math.max(0, Math.round(mins || 0));
  const text = lang === "th" ? "ชม." : "hrs";
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} ${text}`;
};

// ===== Linkify: turn plain URLs into <a> =====
function linkify(text) {
  if (!text) return null;
  const parts = [];
  const regex = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
  let last = 0;
  let m;
  let k = 0;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const url = m[0];
    const href = url.startsWith("http") ? url : `http://${url}`;
    parts.push(
      <a key={`lnk-${k++}`} href={href} target="_blank" rel="noopener noreferrer">
        {url}
      </a>
    );
    last = regex.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

// ===== FIXED: merge intervals (net minutes across entries; ignore breaks) =====
function mergedMinutes(entries, isToday) {
  if (!Array.isArray(entries) || entries.length === 0) return 0;

  const ranges = entries
    .map((e) => {
      const s = dayjs(e.start_time).valueOf();
      const eMs = e.end_time
        ? dayjs(e.end_time).valueOf()
        : isToday
        ? dayjs().valueOf()
        : dayjs(e.start_time).valueOf();
      return { start: Math.min(s, eMs), end: Math.max(s, eMs) };
    })
    .filter((r) => r.end > r.start)
    .sort((a, b) => a.start - b.start);

  if (ranges.length === 0) return 0;

  const merged = [];
  let cur = { ...ranges[0] };
  for (let i = 1; i < ranges.length; i++) {
    const r = ranges[i];
    if (r.start <= cur.end) {
      cur.end = Math.max(cur.end, r.end);
    } else {
      merged.push(cur);
      cur = { ...r };
    }
  }
  merged.push(cur);

  const totalMs = merged.reduce((s, r) => s + (r.end - r.start), 0);
  return Math.round(totalMs / 60000);
}

// ===== Break helpers (local ongoing pause + backend break_minutes) =====
const bkKey = (id) => `ts_break_${id}`; // store ISO start time of current break
const getPausedISO = (id) => localStorage.getItem(bkKey(id));
const setPausedISO = (id, iso) => localStorage.setItem(bkKey(id), iso);
const clearPausedISO = (id) => localStorage.removeItem(bkKey(id));
const pausedDeltaMinutes = (id) => {
  const iso = getPausedISO(id);
  if (!iso) return 0;
  const d = dayjs();
  const s = dayjs(iso);
  return Math.max(0, d.diff(s, "minute"));
};

// local checklist storage
const ckKey = (id) => `ts_ck_${id}`;
const loadCK = (id) => {
  try {
    return JSON.parse(localStorage.getItem(ckKey(id)) || "[]");
  } catch {
    return [];
  }
};
const saveCK = (id, items) =>
  localStorage.setItem(ckKey(id), JSON.stringify(items));

export default function MyTimesheetPage() {
  const [lang, setLang] = useState(localStorage.getItem("ui_lang") || "th");
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({ total_minutes: 0, total_hours: 0 });
  const [error, setError] = useState("");
  const [manual, setManual] = useState({
    description: "",
    startHHmm: "",
    endHHmm: "",
  });
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");

  // inline edit state
  const [editing, setEditing] = useState({ id: null, text: "" });

  // busy flags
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
    submitIds: {}, // for submit-for-review per entry
  });

  // assignment picker state
  const [myAssigns, setMyAssigns] = useState([]);
  const [startDesc, setStartDesc] = useState("");
  const [startAssignId, setStartAssignId] = useState("");
  const [startLoading, setStartLoading] = useState(false);

  // assignment detail modal state
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [modalAssignId, setModalAssignId] = useState(null);
  const [modalAssign, setModalAssign] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  // ===== Assignment Detail Modal helpers =====
  const openAssignmentModal = async (assignId) => {
    setModalAssignId(assignId);
    setModalAssign(null);
    setShowAssignModal(true);
    setModalLoading(true);
    try {
      const { data } = await api.get(`/assign/assignments/${assignId}`);
      setModalAssign(data || null);
    } catch (e) {
      setModalAssign(null);
    } finally {
      setModalLoading(false);
    }
  };

  const closeAssignmentModal = () => {
    setShowAssignModal(false);
    setModalAssignId(null);
    setModalAssign(null);
    setModalLoading(false);
  };

  // dayjs locale
  useEffect(() => {
    dayjs.locale(lang === "th" ? "th" : "en");
    localStorage.setItem("ui_lang", lang);
  }, [lang]);

  // เลือกวันที่
  const [workDate, setWorkDate] = useState(today());

  // live refresh เมื่อมีงานวิ่ง
  const [tick, setTick] = useState(0);

  // auth + me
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

  // ===== LOAD: My Assignments (with fallback)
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
      } catch {
        rows = [];
      }
      if (rows.length === 0) {
        try {
          const { data } = await api.get("/assign/assignments", {
            params: { assignee_username: me.username },
          });
          rows = Array.isArray(data) ? data : [];
        } catch {
          rows = [];
        }
      }

      const keep = new Set(["open", "in_progress", "blocked"]); // not include ready_for_review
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

      setMyAssigns(filtered);
    } finally {
      setStartLoading(false);
    }
  }, [me]);

  // โหลดข้อมูลของวัน (workDate)
  const loadAll = useCallback(
    async (date) => {
      setLoading(true);
      setError("");
      try {
        await api.post("/ts/day/ensure", { date });
        const { data: list } = await api.get("/ts/entries", { params: { date } });
        setEntries(Array.isArray(list) ? list : []);
        const { data: sum } =
          date === today()
            ? await api.get("/ts/summary/today")
            : { data: { total_minutes: 0, total_hours: 0 } };
        setSummary(sum || { total_minutes: 0, total_hours: 0 });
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

  // รายการที่วิ่งอยู่ (เฉพาะวันที่เลือก)
  const runningList = useMemo(
    () => entries.filter((e) => !e.end_time),
    [entries]
  );

  // tick ทุก 1 วิ ถ้ามีงานวิ่ง
  useEffect(() => {
    if (runningList.length === 0) return;
    const id = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(id);
  }, [runningList.length]);

  // เวลาสดของแถว (หักช่วงพักที่กำลังวิ่งอยู่ด้วย)
  const liveMinutes = useCallback((e) => {
    if (!e) return 0;
    const start = dayjs(e.start_time);
    const end = e.end_time ? dayjs(e.end_time) : dayjs(); // now
    const recordedBreak = e.break_minutes || 0;
    const pendingBreak = pausedDeltaMinutes(e.id); // ถ้ากำลังพักอยู่
    return Math.max(0, end.diff(start, "minute") - recordedBreak - pendingBreak);
  }, []);

  // รวมทั้งวัน (sum)
  const sumMinutes = useMemo(() => {
    if (workDate === today()) {
      return entries.reduce((s, e) => s + liveMinutes(e), 0);
    }
    return entries.reduce((s, e) => s + (e.duration_minutes || 0), 0);
  }, [entries, tick, workDate, liveMinutes]);

  // เวลาสุทธิ (net merged intervals)
  const netMinutes = useMemo(
    () => mergedMinutes(entries, workDate === today()),
    [entries, tick, workDate]
  );

  // small goal/progress indicator (8h default)
  const workGoalMinutes = 8 * 60;
  const progressPercent = Math.min(
    100,
    Math.round((sumMinutes / workGoalMinutes) * 100)
  );

  // ====== Actions ======

  // Start (race-proof)
  const handleStartFromBar = async (opts = {}) => {
    const chosenAssignId = opts.assignId ?? startAssignId;
    let desc = (opts.desc ?? startDesc).trim();

    const payload = {
      date: workDate,
      start_time: toSQL(new Date()), // format for DB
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

      // ถ้ามี assignment ให้เปลี่ยนสถานะเป็น in_progress
      if (payload.assignment_id) {
        try {
          await api.patch(`/assign/assignments/${payload.assignment_id}`, {
            status: "in_progress",
          });
          await loadMyAssignments();
        } catch (e) {
          Swal.fire(
            "Oops",
            e?.response?.data?.error || "Update assignment failed",
            "warning"
          );
        }
      }

      setStartDesc("");
      setStartAssignId("");
      await loadAll(workDate);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].startFail, "error");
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
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].stopFail, "error");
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
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].addFail, "error");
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
    } catch {
      Swal.fire("Oops", STR[lang].submitFail, "error");
    } finally {
      setBusy((b) => ({ ...b, submit: false }));
    }
  };

  // Inline edit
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
        const next = { ...b.editIds };
        delete next[id];
        return { ...b, editIds: next };
      });
    }
  };

  // Continue (สร้าง entry ใหม่เวลาปัจจุบัน)
  const handleContinue = async (entry) => {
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
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].startFail, "error");
    } finally {
      setBusy((b) => {
        const next = { ...b.continueIds };
        delete next[entry.id];
        return { ...b, continueIds: next };
      });
    }
  };

  // Pause / Resume
  const handlePause = async (entry) => {
    if (getPausedISO(entry.id)) return; // already paused
    setBusy((b) => ({
      ...b,
      pauseIds: { ...b.pauseIds, [entry.id]: true },
    }));
    try {
      setPausedISO(entry.id, toISO(new Date()));
      setTick((x) => x + 1);
    } finally {
      setBusy((b) => {
        const next = { ...b.pauseIds };
        delete next[entry.id];
        return { ...b, pauseIds: next };
      });
    }
  };

  const handleResume = async (entry) => {
    const iso = getPausedISO(entry.id);
    if (!iso) return; // not paused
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
    } catch (e) {
      Swal.fire(
        "Oops",
        e?.response?.data?.error || STR[lang].breakUpdateFail,
        "error"
      );
    } finally {
      setBusy((b) => {
        const next = { ...b.resumeIds };
        delete next[entry.id];
        return { ...b, resumeIds: next };
      });
    }
  };

  // ===== Review flow =====

  // 1) Submit assignment from "My Assignments" panel or modal (no entry context)
  const handleSubmitAssignmentForReview = async (assignId) => {
    try {
      await api.patch(`/assign/assignments/${assignId}`, {
        status: "ready_for_review",
      });
      await loadMyAssignments();
      Swal.fire("✓", STR[lang].submittedForReview, "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Update failed", "error");
    }
  };

  // 2) Submit for review from an ENTRY (stop that entry if still running, then set assignment)
  const handleSubmitEntryForReview = async (entry) => {
    if (!entry?.assignment_id) return;
    try {
      setBusy((b) => ({
        ...b,
        submitIds: { ...b.submitIds, [entry.id]: true },
      }));
      // stop if running now
      if (!entry.end_time && workDate === today()) {
        const addBreak = pausedDeltaMinutes(entry.id);
        await api.patch(`/ts/entries/${entry.id}`, {
          end_time: toSQL(new Date()),
          break_minutes: (entry.break_minutes || 0) + addBreak,
        });
        clearPausedISO(entry.id);
      }
      // update assignment status
      await api.patch(`/assign/assignments/${entry.assignment_id}`, {
        status: "ready_for_review",
      });
      await Promise.all([loadAll(workDate), loadMyAssignments()]);
      Swal.fire("✓", STR[lang].submittedForReview, "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Update failed", "error");
    } finally {
      setBusy((b) => {
        const next = { ...b.submitIds };
        delete next[entry.id];
        return { ...b, submitIds: next };
      });
    }
  };

  // ====== UI helpers: checklist expand ======
  const [expanded, setExpanded] = useState({}); // { [id]: true }
  const toggleExpand = (id) => setExpanded((ex) => ({ ...ex, [id]: !ex[id] }));

  // Checklist operations
  const toggleItem = (entryId, itemId) => {
    const items = loadCK(entryId).map((i) =>
      i.id === itemId ? { ...i, done: !i.done } : i
    );
    saveCK(entryId, items);
    setTick((x) => x + 1);
  };
  const deleteItem = (entryId, itemId) => {
    const items = loadCK(entryId).filter((i) => i.id !== itemId);
    saveCK(entryId, items);
    setTick((x) => x + 1);
  };
  const addItem = async (entryId, text) => {
    const items = loadCK(entryId);
    const newItems = [...items, { id: Date.now(), text, done: false }];
    saveCK(entryId, newItems);
    setExpanded((ex) => ({ ...ex, [entryId]: true }));
    setTick((x) => x + 1);

    try {
      const entry = entries.find((e) => e.id === entryId);
      const line = `- [ ] ${text}`;
      const newDesc = entry?.description ? `${entry.description}\n${line}` : line;
      await api.patch(`/ts/entries/${entryId}`, { description: newDesc });
      await loadAll(workDate);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].addFail, "error");
    }
  };

  // Derived views
  const filteredEntries = useMemo(() => {
    if (!q.trim()) return entries;
    const t = q.trim().toLowerCase();
    return entries.filter((e) =>
      (e.description || "").toLowerCase().includes(t)
    );
  }, [entries, q]);

  // helper
  const ckCount = (id) => {
    const items = loadCK(id);
    const done = items.filter((i) => i.done).length;
    return `${done}/${items.length || 0}`;
  };
  const breakTotal = (e) => (e.break_minutes || 0) + pausedDeltaMinutes(e.id);

  // ====== UI ======
  return (
    <div
      className="container py-4 my-timesheet"
      style={{ maxWidth: 1100, marginTop: 80 }}
    >
      <Sidebar />

      {/* ===== Header / Toolbar ===== */}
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
            title={STR[lang].today}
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

      {/* ===== Top summary bar ===== */}
      <div className="row g-3 mb-3">
        <div className="col-md-7">
          <div className="card h-100 shadow-sm border-0">
            <div
              className="card-header d-flex justify-content-between align-items-center"
              style={{
                background:
                  "linear-gradient(90deg, rgba(25,135,84,0.12) 0%, rgba(25,135,84,0.06) 100%)",
                borderLeft: "6px solid #198754",
              }}
            >
              <div
                className="fw-semibold d-flex align-items-center gap-2"
                style={{ fontSize: "1.1rem" }}
              >
                <span>▶︎ {STR[lang].runningSection}</span>
              </div>
              <div className="d-flex gap-2">
                <button
                  className="btn btn-sm btn-success"
                  onClick={() => handleStartFromBar()}
                  disabled={loading || busy.start}
                  title={STR[lang].startNew}
                >
                  {busy.start ? "…" : STR[lang].startNew}
                </button>
                {runningList.length > 0 && workDate === today() && (
                  <button
                    className="btn btn-danger"
                    onClick={handleStopAll}
                    disabled={loading || busy.stopAll}
                  >
                    {busy.stopAll ? "…" : STR[lang].stopAll}
                  </button>
                )}
              </div>
            </div>

            {/* StartBar */}
            <div className="card-body border-bottom">
              <div className="row g-2 align-items-end">
                <div className="col-md-7">
                  <label className="form-label small text-muted mb-1">
                    {STR[lang].todo}
                  </label>
                  <input
                    className="form-control"
                    placeholder={STR[lang].startPromptPlaceholder}
                    value={startDesc}
                    onChange={(e) => setStartDesc(e.target.value)}
                  />
                </div>
                {/* <div className="col-md-5">
                  <label className="form-label small text-muted mb-1">
                    {STR[lang].pickAssignment}
                  </label>
                  <div className="input-group">
                    <select
                      className="form-select"
                      value={startAssignId}
                      onChange={(e) => setStartAssignId(e.target.value)}
                    >
                      <option value="">
                        {lang === "th" ? "— ไม่เชื่อม —" : "— None —"}
                      </option>
                      {myAssigns.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.company_name ? `[${a.company_name}] ` : ""}
                          {a.title}
                          {a.due_date
                            ? ` • ${dayjs(a.due_date).format("DD/MM")}`
                            : ""}
                        </option>
                      ))}
                    </select>
                    <button
                      className="btn btn-outline-secondary"
                      type="button"
                      onClick={loadMyAssignments}
                      title="รีเฟรชรายการมอบหมาย"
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
                  {startLoading && (
                    <div className="small text-muted mt-1">
                      Loading assignments…
                    </div>
                  )}
                </div> */}
              </div>
            </div>

            <div className="card-body">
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
                        <th style={{ width: 380 }} className="text-end"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {runningList.map((e) => {
                        const paused = !!getPausedISO(e.id);
                        return (
                          <tr key={e.id}>
                            <td data-label={STR[lang].startTime}>
                              {dayjs(e.start_time).format("HH:mm")}
                            </td>
                            <td data-label={STR[lang].todo}>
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
                                  {STR[lang].breakTotal}:{" "}
                                  {fmt(breakTotal(e), lang)}
                                </div>
                              )}
                            </td>
                            <td data-label={STR[lang].totalLive}>
                              <div>{fmt(liveMinutes(e), lang)}</div>
                              {!paused && breakTotal(e) > 0 && (
                                <div className="small text-muted">
                                  {STR[lang].breakTotal}:{" "}
                                  {fmt(breakTotal(e), lang)}
                                </div>
                              )}
                            </td>
                            <td
                              data-label={lang === "th" ? "จัดการ" : "Actions"}
                              className="text-end"
                            >
                              <div className="d-flex justify-content-end align-items-center gap-2">
                                {workDate === today() && (
                                  <div className="btn-group">
                                    {!paused ? (
                                      <button
                                        className="btn btn-sm btn-outline-warning"
                                        onClick={() => handlePause(e)}
                                        disabled={loading || busy.pauseIds[e.id]}
                                        title={STR[lang].pause}
                                      >
                                        {busy.pauseIds[e.id]
                                          ? "…"
                                          : STR[lang].pause}
                                      </button>
                                    ) : (
                                      <button
                                        className="btn btn-sm btn-outline-success"
                                        onClick={() => handleResume(e)}
                                        disabled={
                                          loading || busy.resumeIds[e.id]
                                        }
                                        title={STR[lang].resume}
                                      >
                                        {busy.resumeIds[e.id]
                                          ? "…"
                                          : STR[lang].resume}
                                      </button>
                                    )}
                                    <button
                                      className="btn btn-sm btn-danger"
                                      onClick={() => handleStop(e.id)}
                                      disabled={loading || busy.stopIds[e.id]}
                                      title={STR[lang].stop}
                                    >
                                      {busy.stopIds[e.id]
                                        ? "…"
                                        : STR[lang].stop}
                                    </button>
                                  </div>
                                )}

                                {/* NEW: Submit for review directly from a running entry */}
                                {e.assignment_id && (
                                  <button
                                    className="btn btn-sm btn-outline-primary"
                                    onClick={() => handleSubmitEntryForReview(e)}
                                    disabled={loading || busy.submitIds[e.id]}
                                    title={STR[lang].submitForReview}
                                  >
                                    {busy.submitIds[e.id] ? "…" : STR[lang].submitForReview}
                                  </button>
                                )}

                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  onClick={() => toggleExpand(e.id)}
                                  title={STR[lang].checklist}
                                >
                                  {STR[lang].checklist}{" "}
                                  <span className="ms-1 badge text-bg-light">
                                    {ckCount(e.id)}
                                  </span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {/* expanded checklist rows */}
                      {runningList.map((e) =>
                        expanded[e.id] ? (
                          <tr key={`${e.id}-ck`}>
                            <td colSpan={4}>
                              <ChecklistEditor
                                lang={lang}
                                entry={e}
                                onAdd={addItem}
                                onToggle={toggleItem}
                                onDelete={deleteItem}
                              />
                            </td>
                          </tr>
                        ) : null
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summary */}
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
                      <div className="text-muted small">
                        {STR[lang].totalTodayLive}
                      </div>
                      <div style={{ fontSize: "1.6rem", fontWeight: 700 }}>
                        {fmt(sumMinutes, lang)}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="text-muted small">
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
                      style={{ width: `${progressPercent}%` }}
                      aria-valuenow={progressPercent}
                      aria-valuemin="0"
                      aria-valuemax="100"
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <div className="d-flex gap-2 flex-wrap">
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

      {/* ===== My Assignments (quick panel) ===== */}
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
                      <div
                        className="spinner-border spinner-border-sm me-2"
                        role="status"
                      />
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
                          <div className="fw-semibold">
                            {a.company_name || "-"}
                          </div>
                          {/* <div className="small text-muted">{a.tax_id || ""}</div> */}
                        </td>
                        <td>
                          <div className="fw-semibold">{a.title}</div>
                          <div className="small text-muted" style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                            {linkify(a.description)}
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${prioCls}`}>
                            {a.priority}
                          </span>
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
                                const desc = `${
                                  a.company_name ? `[${a.company_name}] ` : ""
                                }${a.title}`.trim();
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
                            {/* ส่งตรวจ (assignment-level) */}
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleSubmitAssignmentForReview(a.id)}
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

      {/* Manual add */}
      <div className="card mb-4 shadow-sm border-0">
        <div
          className="card-header fw-semibold d-flex justify-content-between align-items-center"
          style={{
            background:
              "linear-gradient(90deg, rgba(253,126,20,0.12) 0%, rgba(253,126,20,0.06) 100%)",
            borderLeft: "6px solid #fd7e14",
          }}
        >
          <span>✍️ {STR[lang].addManual}</span>
          <div className="text-muted small">
            {STR[lang].source}: <code>manual</code>
          </div>
        </div>
        <div className="card-body">
          <form className="row g-3 align-items-end" onSubmit={handleAddManual}>
            <div className="col-12">
              <label className="form-label">{STR[lang].todo}</label>
              <input
                className="form-control"
                value={manual.description}
                onChange={(e) =>
                  setManual((s) => ({ ...s, description: e.target.value }))
                }
                placeholder={STR[lang].startPromptPlaceholder}
              />
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label">{STR[lang].startTime}</label>
              <div className="input-group">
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
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label">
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
                      setManual((s) => ({
                        ...s,
                        endHHmm: dayjs().format("HH:mm"),
                      }))
                    }
                    title={STR[lang].now}
                  >
                    {STR[lang].now}
                  </button>
                )}
              </div>
            </div>
            <div className="col-12 col-md-3">
              <button
                className="btn btn-primary w-100"
                disabled={loading || busy.add}
              >
                {busy.add ? "…" : STR[lang].add}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Entries (all of selected day) */}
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
            <thead
              className="table-light"
              style={{ position: "sticky", top: 0, zIndex: 1 }}
            >
              <tr>
                <th style={{ width: 120 }}>{STR[lang].startTime}</th>
                <th style={{ width: 120 }}>
                  {lang === "th" ? "เวลาจบ" : "End"}
                </th>
                <th style={{ width: 110 }}>
                  {lang === "th" ? "ระยะเวลา" : "Duration"}
                </th>
                <th>{STR[lang].todo}</th>
                <th style={{ width: 130 }}>{STR[lang].source}</th>
                <th style={{ width: 420 }} className="text-end">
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
                const minutes =
                  isRunning && workDate === today()
                    ? liveMinutes(e)
                    : e.duration_minutes || 0;
                const isEditing = editing.id === e.id;
                const paused = !!getPausedISO(e.id);
                return (
                  <React.Fragment key={e.id}>
                    <tr>
                      <td data-label={STR[lang].startTime}>
                        {dayjs(e.start_time).format("HH:mm")}
                      </td>
                      <td data-label={STR[lang].endTime}>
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
                          <>
                            <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                              {linkify(e.description)}
                            </div>
                            {e.assignment_id && (
                              <>
                                {" "}
                                <span className="ms-2 badge text-bg-info">
                                  #{e.assignment_id}
                                </span>
                                <button
                                  className="btn btn-link btn-sm p-0 ms-2"
                                  onClick={() =>
                                    openAssignmentModal(e.assignment_id)
                                  }
                                  title={STR[lang].goToAssignment}
                                >
                                  {STR[lang].open}
                                </button>
                              </>
                            )}
                            {paused && (
                              <span className="ms-2 badge text-bg-warning">
                                {STR[lang].onBreak}
                              </span>
                            )}
                          </>
                        )}
                      </td>
                      <td data-label={STR[lang].source}>
                        <span className="badge text-bg-light">
                          {e.assignment_id ? "assignment" : e.source || "-"}
                        </span>
                      </td>
                      <td
                        data-label={lang === "th" ? "จัดการ" : "Actions"}
                        className="text-end"
                      >
                        {isEditing ? (
                          <>
                            <button
                              className="btn btn-sm btn-primary me-2"
                              onClick={saveEdit}
                              disabled={loading || busy.editIds[e.id]}
                            >
                              {busy.editIds[e.id] ? "…" : STR[lang].save}
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary me-2"
                              onClick={cancelEdit}
                            >
                              {STR[lang].cancel}
                            </button>
                          </>
                        ) : (
                          <>
                            {isRunning && workDate === today() ? (
                              <>
                                {!paused ? (
                                  <button
                                    className="btn btn-sm btn-outline-warning me-2"
                                    onClick={() => handlePause(e)}
                                    disabled={loading || busy.pauseIds[e.id]}
                                  >
                                    {busy.pauseIds[e.id]
                                      ? "…"
                                      : STR[lang].pause}
                                  </button>
                                ) : (
                                  <button
                                    className="btn btn-sm btn-outline-success me-2"
                                    onClick={() => handleResume(e)}
                                    disabled={loading || busy.resumeIds[e.id]}
                                  >
                                    {busy.resumeIds[e.id]
                                      ? "…"
                                      : STR[lang].resume}
                                  </button>
                                )}
                                <button
                                  className="btn btn-sm btn-danger me-2"
                                  onClick={() => handleStop(e.id)}
                                  disabled={loading || busy.stopIds[e.id]}
                                >
                                  {busy.stopIds[e.id] ? "…" : STR[lang].stop}
                                </button>
                                {/* Running entry - submit for review (will stop first) */}
                                {e.assignment_id && (
                                  <button
                                    className="btn btn-sm btn-outline-primary me-2"
                                    onClick={() => handleSubmitEntryForReview(e)}
                                    disabled={loading || busy.submitIds[e.id]}
                                    title={STR[lang].submitForReview}
                                  >
                                    {busy.submitIds[e.id] ? "…" : STR[lang].submitForReview}
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                {/* NOT RUNNING:
                                    - Remove "Complete" system entirely
                                    - Show "Submit for review" ONLY when entry has assignment
                                */}
                                {e.assignment_id && (
                                  <button
                                    className="btn btn-sm btn-success me-2"
                                    onClick={() => handleSubmitEntryForReview(e)}
                                    disabled={loading || busy.submitIds[e.id]}
                                    title={STR[lang].submitForReview}
                                  >
                                    {busy.submitIds[e.id] ? "…" : STR[lang].submitForReview}
                                  </button>
                                )}

                                <button
                                  className="btn btn-sm btn-outline-success me-2"
                                  onClick={() => handleContinue(e)}
                                  disabled={loading || busy.continueIds[e.id]}
                                  title={STR[lang].continue}
                                >
                                  {busy.continueIds[e.id]
                                    ? "…"
                                    : STR[lang].continue}
                                </button>
                                <button
                                  className="btn btn-sm btn-outline-primary me-2"
                                  onClick={() => startEdit(e)}
                                  disabled={loading}
                                >
                                  {STR[lang].edit}
                                </button>
                              </>
                            )}
                            <button
                              className="btn btn-sm btn-outline-secondary me-2"
                              onClick={() => toggleExpand(e.id)}
                            >
                              {STR[lang].checklist}{" "}
                              <span className="ms-1 badge text-bg-light">
                                {ckCount(e.id)}
                              </span>
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDelete(e.id)}
                              disabled={loading || busy.deleteIds[e.id]}
                            >
                              {busy.deleteIds[e.id] ? "…" : STR[lang].delete}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>

                    {expanded[e.id] && (
                      <tr>
                        <td colSpan={6}>
                          <ChecklistEditor
                            lang={lang}
                            entry={e}
                            onAdd={addItem}
                            onToggle={toggleItem}
                            onDelete={deleteItem}
                          />
                        </td>
                      </tr>
                    )}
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

      {/* ===== Assignment Detail Modal ===== */}
      {showAssignModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          onClick={closeAssignmentModal}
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
                  {STR[lang].assignment}{" "}
                  <span className="badge text-bg-dark">#{modalAssignId}</span>
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={closeAssignmentModal}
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
                    {/* Header summary */}
                    <div className="d-flex justify-content-between flex-wrap mb-3">
                      <div>
                        <div className="fw-semibold" style={{ fontSize: "1.1rem" }}>
                          {modalAssign.title}
                        </div>
                        <div className="text-muted small">
                          {STR[lang].company}:{" "}
                          <strong>{modalAssign.company_name || "-"}</strong>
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

                    {/* Meta grid */}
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
                        <div
                          className={`fw-semibold ${
                            modalAssign.due_date &&
                            dayjs(modalAssign.due_date).isBefore(dayjs(), "day") &&
                            !["done", "cancelled"].includes(
                              (modalAssign.status || "").toLowerCase()
                            )
                              ? "text-danger"
                              : ""
                          }`}
                        >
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

                    {/* Description (linkified) */}
                    <div className="p-3 rounded-3 border bg-light">
                      <div className="small text-muted mb-1">
                        {STR[lang].detail}
                      </div>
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
                        onClick={() => {
                          const desc = `${
                            modalAssign.company_name
                              ? `[${modalAssign.company_name}] `
                              : ""
                          }${modalAssign.title}`.trim();
                          handleStartFromBar({
                            assignId: modalAssign.id,
                            desc,
                          });
                          closeAssignmentModal();
                        }}
                      >
                        ▶︎ {STR[lang].start}
                      </button>
                      {/* ส่งตรวจ (assignment-level) */}
                      <button
                        className="btn btn-outline-primary"
                        onClick={async () => {
                          try {
                            await api.patch(
                              `/assign/assignments/${modalAssign.id}`,
                              { status: "ready_for_review" }
                            );
                            await loadMyAssignments();
                            Swal.fire("✓", STR[lang].submittedForReview, "success");
                            closeAssignmentModal();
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
                    </>
                  )}
                  <button
                    className="btn btn-secondary"
                    onClick={closeAssignmentModal}
                  >
                    {STR[lang].cancel}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ===== /Assignment Detail Modal ===== */}
    </div>
  );
}

// ===== small presentational chip =====
function StatChip({ label, value }) {
  return (
    <div className="d-inline-flex align-items-center gap-2 px-3 py-2 border rounded-3 bg-light">
      <span className="text-muted small">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

// ============ Checklist Editor (inline) ============
function ChecklistEditor({ lang, entry, onAdd, onToggle, onDelete }) {
  const items = loadCK(entry.id);
  const [text, setText] = useState("");

  return (
    <div className="p-3 bg-light rounded border">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="fw-semibold">
          {lang === "th" ? "เช็คลิสต์ของรายการ" : "Entry checklist"}
        </div>
      </div>
      <div className="d-flex gap-2 mb-3">
        <input
          className="form-control"
          placeholder={STR[lang].itemPlaceholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && text.trim()) {
              onAdd(entry.id, text.trim());
              setText("");
            }
          }}
        />
        <button
          className="btn btn-secondary"
          onClick={() => {
            if (text.trim()) {
              onAdd(entry.id, text.trim());
              setText("");
            }
          }}
        >
          {STR[lang].addItem}
        </button>
      </div>
      <ul className="list-group">
        {items.length === 0 && (
          <li className="list-group-item text-muted">
            {lang === "th" ? "ยังไม่มีข้อย่อย" : "No items"}
          </li>
        )}
        {items.map((it) => (
          <li
            key={it.id}
            className="list-group-item d-flex align-items-center justify-content-between"
          >
            <div className="form-check">
              <input
                type="checkbox"
                className="form-check-input me-2"
                checked={!!it.done}
                onChange={() => onToggle(entry.id, it.id)}
                id={`ck_${entry.id}_${it.id}`}
              />
              <label
                htmlFor={`ck_${entry.id}_${it.id}`}
                className="form-check-label"
              >
                {it.text}
              </label>
            </div>
            <button
              className="btn btn-sm btn-outline-danger"
              onClick={() => onDelete(entry.id, it.id)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
