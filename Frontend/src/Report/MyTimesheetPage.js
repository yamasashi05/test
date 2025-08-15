
// src/pages/MyTimesheetPage.jsx (revamped + Inline Edit + Continue + Break Intervals)
import React, { useEffect, useMemo, useState, useCallback } from "react";
import "./MyTimesheetPage.css";
import axios from "axios";
import dayjs from "dayjs";
import "dayjs/locale/th";
import Swal from "sweetalert2";
import Sidebar from '../Components/Sidebar';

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
    endTime: "เวลาจบ",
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
    confirmStopAllText: "ระบบจะปิดเวลาของงานที่กำลังจับเวลาทั้งหมด ณ ตอนนี้",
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
    // new strings
    today: "วันนี้",
    search: "ค้นหา…",
    source: "แหล่งที่มา",
    now: "ตอนนี้",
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
    endTime: "End time",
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
    confirmStopAllText: "All running entries will be closed at the current time.",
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
    // new strings
    today: "Today",
    search: "Search…",
    source: "Source",
    now: "Now",
  },
};

const today = () => dayjs().format("YYYY-MM-DD");
const toISO = (d) => dayjs(d).format("YYYY-MM-DDTHH:mm:ss");
const fmt = (mins, lang) => {
  const m = Math.max(0, Math.round(mins || 0));
  const text = lang === "th" ? "ชม." : "hrs";
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")} ${text}`;
};

// merge intervals (net minutes)
function mergedMinutes(entries, isToday) {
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

  let total = 0;
  let cur = null;
  
  if (cur) total += cur.end - cur.start;
  return Math.round(total / 60000);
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
const saveCK = (id, items) => localStorage.setItem(ckKey(id), JSON.stringify(items));

export default function MyTimesheetPage() {
  const [lang, setLang] = useState(localStorage.getItem("ui_lang") || "th");
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({ total_minutes: 0, total_hours: 0 });
  const [error, setError] = useState("");
  const [manual, setManual] = useState({ description: "", startHHmm: "", endHHmm: "" });
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");

  // inline edit state
  const [editing, setEditing] = useState({ id: null, text: "" });

  // busy flags (กันกดซ้ำ)
  const [busy, setBusy] = useState({
    start: false,
    stopAll: false,
    add: false,
    submit: false,
    stopIds: {}, // { [id]: true }
    deleteIds: {}, // { [id]: true }
    editIds: {}, // { [id]: true }
    contIds: {}, // { [id]: true }
    pauseIds: {}, // { [id]: true }
    resumeIds: {}, // { [id]: true }
  });

  // เปลี่ยนภาษา dayjs
  useEffect(() => {
    dayjs.locale(lang === "th" ? "th" : "en");
    localStorage.setItem("ui_lang", lang);
  }, [lang]);

  // เลือกวันที่ (ดูย้อนหลังได้) — default วันนี้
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

  // โหลดข้อมูลของวัน (workDate)
  const loadAll = useCallback(
    async (date) => {
      setLoading(true);
      setError("");
      try {
        // ensure day exists (today auto-create)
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
    if (me) loadAll(workDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, workDate]);

  // รายการที่วิ่งอยู่ (เฉพาะวันที่เลือก)
  const runningList = useMemo(() => entries.filter((e) => !e.end_time), [entries]);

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
  const progressPercent = Math.min(100, Math.round((sumMinutes / workGoalMinutes) * 100));

  // ====== Actions ======
  const handleLangToggle = () => setLang((prev) => (prev === "th" ? "en" : "th"));

  const handleStart = async () => {
    const { value: desc, isConfirmed } = await Swal.fire({
      title: STR[lang].startPromptTitle,
      input: "textarea",
      inputPlaceholder: STR[lang].startPromptPlaceholder,
      showCancelButton: true,
      confirmButtonText: STR[lang].startPromptConfirm,
      cancelButtonText: STR[lang].startPromptCancel,
    });
    if (!isConfirmed || !desc || !String(desc).trim()) return;

    try {
      setBusy((b) => ({ ...b, start: true }));
      await api.post("/ts/entries", {
        date: workDate,
        description: String(desc).trim(),
        start_time: toISO(new Date()),
        source: "timer",
      });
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
        end_time: toISO(new Date()),
        break_minutes: (entry?.break_minutes || 0) + pendingBreak,
      });
      clearPausedISO(id);
      await loadAll(workDate);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].stopFail, "error");
    } finally {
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
            end_time: toISO(new Date()),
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
    const start = `${workDate}T${startHHmm}:00`;
    const end = `${workDate}T${endHHmm}:00`;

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

  

  // Inline edit handlers
  const startEdit = (entry) => setEditing({ id: entry.id, text: entry.description || "" });
  const cancelEdit = () => setEditing({ id: null, text: "" });
  const saveEdit = async () => {
    const id = editing.id;
    if (!id) return;
    try {
      setBusy((b) => ({ ...b, editIds: { ...b.editIds, [id]: true } }));
      await api.patch(`/ts/entries/${id}`, { description: (editing.text || "").trim() });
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

  // Pause / Resume handlers
  const handlePause = async (entry) => {
    if (getPausedISO(entry.id)) return; // already paused
    setBusy((b) => ({ ...b, pauseIds: { ...b.pauseIds, [entry.id]: true } }));
    try {
      setPausedISO(entry.id, toISO(new Date()));
      setTick((x) => x + 1); // refresh view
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
    setBusy((b) => ({ ...b, resumeIds: { ...b.resumeIds, [entry.id]: true } }));
    try {
      await api.patch(`/ts/entries/${entry.id}`, {
        break_minutes: (entry.break_minutes || 0) + addMin,
      });
      clearPausedISO(entry.id);
      await loadAll(workDate);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].breakUpdateFail, "error");
    } finally {
      setBusy((b) => {
        const next = { ...b.resumeIds };
        delete next[entry.id];
        return { ...b, resumeIds: next };
      });
    }
  };

  // ====== UI helpers: checklist expand state ======
  const [expanded, setExpanded] = useState({}); // { [id]: true }
  const toggleExpand = (id) => setExpanded((ex) => ({ ...ex, [id]: !ex[id] }));

  // Checklist operations
  const toggleItem = (entryId, itemId) => {
    const items = loadCK(entryId).map((i) => (i.id === itemId ? { ...i, done: !i.done } : i));
    saveCK(entryId, items);
    setTick((x) => x + 1);
  };
  const deleteItem = (entryId, itemId) => {
    const items = loadCK(entryId).filter((i) => i.id !== itemId);
    saveCK(entryId, items);
    setTick((x) => x + 1);
  };
  // add item and auto-sync to entry description + auto-expand checklist
  const addItem = async (entryId, text) => {
    const items = loadCK(entryId);
    const newItems = [...items, { id: Date.now(), text, done: false }];
    saveCK(entryId, newItems);
    // expand the checklist under the entry so it's visible immediately
    setExpanded((ex) => ({ ...ex, [entryId]: true }));
    setTick((x) => x + 1);

    // append the new item to the entry description on the server
    try {
      const entry = entries.find((e) => e.id === entryId);
      const line = `- [ ] ${text}`;
      const newDesc = (entry?.description || "")
        ? `${entry.description}\n${line}`
        : line;
      await api.patch(`/ts/entries/${entryId}`, { description: newDesc });
      await loadAll(workDate);
    } catch (e) {
      // keep local checklist even if server sync fails
      Swal.fire("Oops", e?.response?.data?.error || STR[lang].addFail, "error");
    }
  };

  // ====== Derived views ======
  const filteredEntries = useMemo(() => {
    if (!q.trim()) return entries;
    const t = q.trim().toLowerCase();
    return entries.filter((e) => (e.description || "").toLowerCase().includes(t));
  }, [entries, q]);

  

  // helper: checklist count
  const ckCount = (id) => {
    const items = loadCK(id);
    const done = items.filter((i) => i.done).length;
    return `${done}/${items.length || 0}`;
  };

  // helper: break label
  const breakTotal = (e) => (e.break_minutes || 0) + pausedDeltaMinutes(e.id);

  return (
    <div className="container py-4 my-timesheet" style={{ maxWidth: 1100, marginTop: 80 }}>
        <Sidebar />
      {/* ===== Header / Toolbar ===== */}
      <header className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-3">
        <div>
          <h4 className="mb-1">{STR[lang].pageTitle}</h4>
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
            title={STR[lang].today}
          >
            {STR[lang].today}
          </button>
          <div className="vr mx-2" />
          <label className="form-label m-0">{STR[lang].lang}</label>
          <button className="btn btn-outline-secondary" onClick={handleLangToggle} type="button">
            {lang === "th" ? "TH" : "EN"}
          </button>
        </div>
      </header>

      {/* ===== Top summary bar ===== */}
      <div className="row g-3 mb-3">
        <div className="col-md-7">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <div className="fw-semibold d-flex align-items-center gap-2" style={{ fontSize: "1.2rem" }}>
                  <span>{STR[lang].runningSection}</span>
                </div>
                <div className="d-flex gap-2">
                    <button className="btn btn-sm btn-success " onClick={handleStart} disabled={loading || busy.start}>
                    {busy.start ? "…" : STR[lang].startNew}
                  </button>
                  {runningList.length > 0 && workDate === today() && (
                    <button className="btn btn-danger" onClick={handleStopAll} disabled={loading || busy.stopAll}>
                      {busy.stopAll ? "…" : STR[lang].stopAll}
                    </button>
                  )}
                </div>
              </div>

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
                        <th style={{ width: 300 }} className="text-end"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {runningList.map((e) => {
                        const paused = !!getPausedISO(e.id);
                        return (
                          <tr key={e.id}>
                            <td data-label={STR[lang].startTime}>{dayjs(e.start_time).format("HH:mm")}</td>
                            <td data-label={STR[lang].todo}>
                              {e.description}
                              {paused && (
                                <div className="small text-muted mt-1">
                                  <span className="badge text-bg-warning me-2">{STR[lang].onBreak}</span>
                                  {STR[lang].breakTotal}: {fmt(breakTotal(e), lang)}
                                </div>
                              )}
                            </td>
                            <td data-label={STR[lang].totalLive}>
                              <div>{fmt(liveMinutes(e), lang)}</div>
                              {!paused && breakTotal(e) > 0 && (
                                <div className="small text-muted">{STR[lang].breakTotal}: {fmt(breakTotal(e), lang)}</div>
                              )}
                            </td>
                            <td data-label={lang === 'th' ? 'จัดการ' : 'Actions'} className="text-end">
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
                                        {busy.pauseIds[e.id] ? "…" : STR[lang].pause}
                                      </button>
                                    ) : (
                                      <button
                                        className="btn btn-sm btn-outline-success"
                                        onClick={() => handleResume(e)}
                                        disabled={loading || busy.resumeIds[e.id]}
                                        title={STR[lang].resume}
                                      >
                                        {busy.resumeIds[e.id] ? "…" : STR[lang].resume}
                                      </button>
                                    )}
                                    <button
                                      className="btn btn-sm btn-danger"
                                      onClick={() => handleStop(e.id)}
                                      disabled={loading || busy.stopIds[e.id]}
                                      title={STR[lang].stop}
                                    >
                                      {busy.stopIds[e.id] ? "…" : STR[lang].stop}
                                    </button>
                                  </div>
                                )}

                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  onClick={() => toggleExpand(e.id)}
                                  title={STR[lang].checklist}
                                >
                                  {STR[lang].checklist} <span className="ms-1 badge text-bg-light">{ckCount(e.id)}</span>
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
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex flex-column h-100 justify-content-between">
                <div>
                  <div className="d-flex align-items-end justify-content-between">
                    <div>
                      <div className="text-muted small">{STR[lang].totalTodayLive}</div>
                      <div style={{ fontSize: '1.6rem', fontWeight: 700 }}>{fmt(sumMinutes, lang)}</div>
                    </div>
                    <div className="text-end">
                      <div className="text-muted small">{STR[lang].runningSection}</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>{runningList.length}</div>
                    </div>
                  </div>

                  
                </div>

                <div className="mt-3">
                  <div className="d-flex gap-2">
                    <StatChip label={STR[lang].netTime} value={fmt(netMinutes, lang)} />
                    <StatChip label={STR[lang].totalClosed} value={fmt(summary?.total_minutes || 0, lang)} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Manual add */}
      <div className="card mb-4">
        <div className="card-header fw-semibold d-flex justify-content-between align-items-center">
          <span>{STR[lang].addManual}</span>
          <div className="text-muted small">{STR[lang].source}: <code>manual</code></div>
        </div>
        <div className="card-body">
          <form className="row g-3 align-items-end" onSubmit={handleAddManual}>
            <div className="col-12">
              <label className="form-label">{STR[lang].todo}</label>
              <input
                className="form-control"
                value={manual.description}
                onChange={(e) => setManual((s) => ({ ...s, description: e.target.value }))}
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
                  onChange={(e) => setManual((s) => ({ ...s, startHHmm: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label">{STR[lang].endTime}</label>
              <div className="input-group">
                <input
                  type="time"
                  className="form-control"
                  value={manual.endHHmm}
                  onChange={(e) => setManual((s) => ({ ...s, endHHmm: e.target.value }))}
                  required
                />
                {workDate === today() && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setManual((s) => ({ ...s, endHHmm: dayjs().format("HH:mm") }))}
                    title={STR[lang].now}
                  >
                    {STR[lang].now}
                  </button>
                )}
              </div>
            </div>
            <div className="col-12 col-md-3">
              <button className="btn btn-primary w-100" disabled={loading || busy.add}>
                {busy.add ? "…" : STR[lang].add}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Entries (all of selected day) */}
      <div className="card">
        <div className=" fw-semibold d-flex flex-wrap gap-2 justify-content-between align-items-center" style={{ marginBottom: 11 }}>
          <span>{STR[lang].listAll}</span>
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
            <button className="btn btn-sm btn-outline-secondary" onClick={() => loadAll(workDate)} disabled={loading}>
              {STR[lang].refresh}
            </button>
            <button className="btn btn-sm btn-dark" onClick={handleSubmitDay} disabled={loading || busy.submit}>
              {busy.submit ? "…" : STR[lang].submitDay}
            </button>
          </div>
        </div>

        <div className="table-responsive" style={{ maxHeight: 520 }}>
          <table className="table table-sm align-middle mb-0">
            <thead className="table-light" style={{ position: "sticky", top: 0, zIndex: 1 }}>
              <tr>
                <th style={{ width: 120 }}>{STR[lang].startTime}</th>
                <th style={{ width: 120 }}>{STR[lang].endTime}</th>
                <th style={{ width: 110 }}>{lang === "th" ? "ระยะเวลา" : "Duration"}</th>
                <th>{STR[lang].todo}</th>
                <th style={{ width: 130 }}>{STR[lang].source}</th>
                <th style={{ width: 340 }} className="text-end">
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
                const minutes = isRunning && workDate === today() ? liveMinutes(e) : e.duration_minutes || 0;
                const isEditing = editing.id === e.id;
                const paused = !!getPausedISO(e.id);
                return (
                  <React.Fragment key={e.id}>
                    <tr>
                      <td data-label={STR[lang].startTime}>{dayjs(e.start_time).format("HH:mm")}</td>
                      <td data-label={STR[lang].endTime}>
                        {isRunning ? (
                          <span className="badge bg-warning text-dark">{STR[lang].runningBadge}</span>
                        ) : (
                          dayjs(e.end_time).format("HH:mm")
                        )}
                      </td>
                      <td data-label={lang === 'th' ? 'ระยะเวลา' : 'Duration'}>
                        <div>{fmt(minutes, lang)}</div>
                        {isRunning && breakTotal(e) > 0 && (
                          <div className="small text-muted">{STR[lang].breakTotal}: {fmt(breakTotal(e), lang)}</div>
                        )}
                      </td>
                      <td data-label={STR[lang].todo}>
                        {isEditing ? (
                          <input
                            className="form-control form-control-sm"
                            value={editing.text}
                            autoFocus
                            onChange={(ev) => setEditing((p) => ({ ...p, text: ev.target.value }))}
                            onKeyDown={(ev) => {
                              if (ev.key === "Enter") saveEdit();
                              if (ev.key === "Escape") cancelEdit();
                            }}
                          />
                        ) : (
                          <>
                            {e.description}
                            {paused && (
                              <span className="ms-2 badge text-bg-warning">{STR[lang].onBreak}</span>
                            )}
                          </>
                        )}
                      </td>
                      <td data-label={STR[lang].source}>
                        <span className="badge text-bg-light">{e.source || "-"}</span>
                      </td>
                      <td data-label={lang === 'th' ? 'จัดการ' : 'Actions'} className="text-end">
                        {isEditing ? (
                          <>
                            <button
                              className="btn btn-sm btn-primary me-2"
                              onClick={saveEdit}
                              disabled={loading || busy.editIds[e.id]}
                            >
                              {busy.editIds[e.id] ? "…" : STR[lang].save}
                            </button>
                            <button className="btn btn-sm btn-outline-secondary me-2" onClick={cancelEdit}>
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
                                    {busy.pauseIds[e.id] ? "…" : STR[lang].pause}
                                  </button>
                                ) : (
                                  <button
                                    className="btn btn-sm btn-outline-success me-2"
                                    onClick={() => handleResume(e)}
                                    disabled={loading || busy.resumeIds[e.id]}
                                  >
                                    {busy.resumeIds[e.id] ? "…" : STR[lang].resume}
                                  </button>
                                )}
                                <button
                                  className="btn btn-sm btn-danger me-2"
                                  onClick={() => handleStop(e.id)}
                                  disabled={loading || busy.stopIds[e.id]}
                                >
                                  {busy.stopIds[e.id] ? "…" : STR[lang].stop}
                                </button>
                              </>
                            ) : null}
                            <button
                              className="btn btn-sm btn-outline-secondary me-2"
                              onClick={() => toggleExpand(e.id)}
                            >
                              {STR[lang].checklist} <span className="ms-1 badge text-bg-light">{ckCount(e.id)}</span>
                            </button>
                            {!isRunning && (
                              <button
                                className="btn btn-sm btn-outline-primary me-2"
                                onClick={() => startEdit(e)}
                                disabled={loading}
                              >
                                {STR[lang].edit}
                              </button>
                            )}
                            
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
          <li key={it.id} className="list-group-item d-flex align-items-center justify-content-between">
            <div className="form-check">
              <input
                type="checkbox"
                className="form-check-input me-2"
                checked={!!it.done}
                onChange={() => onToggle(entry.id, it.id)}
                id={`ck_${entry.id}_${it.id}`}
              />
              <label htmlFor={`ck_${entry.id}_${it.id}`} className="form-check-label">
                {it.text}
              </label>
            </div>
            <button className="btn btn-sm btn-outline-danger" onClick={() => onDelete(entry.id, it.id)}>
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
