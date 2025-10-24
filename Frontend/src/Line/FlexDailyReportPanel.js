// Components/LineFlexDailyReportFull.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "../api";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
const MySwal = withReactContent(Swal);

/* ---------------- Helpers ---------------- */
const todayStr = () => new Date().toISOString().slice(0, 10);
const pad2 = (n) => String(n).padStart(2, "0");
const mmToHHmm = (mm) => {
  const n = Math.max(0, Number(mm) || 0);
  return `${pad2(Math.floor(n / 60))}:${pad2(n % 60)}`;
};
const timeHHmm = (s) => {
  if (!s) return "-";
  const d = new Date(s);
  if (Number.isNaN(+d)) return "-";
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

// grapheme-safe truncate (ไทย/อิโมจิ)
const PREVIEW_MAX_CHARS = 20;
const seg = (typeof Intl !== "undefined" && Intl.Segmenter)
  ? new Intl.Segmenter("th", { granularity: "grapheme" })
  : null;
const graphemes = (str = "") => {
  if (seg) return Array.from(seg.segment(String(str)), s => s.segment);
  const m = String(str).match(/\P{Mark}\p{Mark}*/gu);
  return m || Array.from(String(str));
};
const cut = (str = "", max = PREVIEW_MAX_CHARS) => {
  const g = graphemes(str);
  return g.length <= max ? str : g.slice(0, max).join("") + "…";
};

// alt text
const buildAlt = ({ date, totalUsers, sumNet }) =>
  `สรุปรายวัน (${date}) รวม ${totalUsers} คน — net ${sumNet} นาที`;

// ไทย → iCal/LINE DOW
const DOWS = [
  { key: "MO", label: "จ" },
  { key: "TU", label: "อ" },
  { key: "WE", label: "พ" },
  { key: "TH", label: "พฤ" },
  { key: "FR", label: "ศ" },
  { key: "SA", label: "ส" },
  { key: "SU", label: "อา" },
];
const labelOfDow = (key) => DOWS.find(d => d.key === key)?.label || key;

// ✅ localStorage helper (จำปลายทางที่เลือก + ค่าพรีวิว)
const usePersistentState = (key, initial) => {
  const [val, setVal] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }, [key, val]);
  return [val, setVal];
};

// Normalize schedule row (snake_case → camelCase)
const normalizeSchedule = (row) => {
  let daysOfWeek = row.daysOfWeek;
  let groupIds = row.groupIds;
  // API may return snake_case fields from MySQL
  if (!daysOfWeek && row.days_of_week) {
    try { daysOfWeek = Array.isArray(row.days_of_week) ? row.days_of_week : JSON.parse(row.days_of_week); }
    catch { daysOfWeek = []; }
  }
  if (!groupIds && row.group_ids) {
    try { groupIds = Array.isArray(row.group_ids) ? row.group_ids : JSON.parse(row.group_ids); }
    catch { groupIds = []; }
  }
  return {
    id: row.id,
    type: row.type || "lineflex-daily-report",
    time: row.time,
    daysOfWeek: Array.isArray(daysOfWeek) ? daysOfWeek : [],
    groupIds: Array.isArray(groupIds) ? groupIds : [],
    active: row.active === 1 || row.active === true || row.active === "1",
    createdAt: row.created_at || row.createdAt,
    updatedAt: row.updated_at || row.updatedAt,
  };
};

/* ---------------- Component ---------------- */
export default function LineFlexDailyReportFull() {
  const [date, setDate] = useState(todayStr());
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);               // from /ts/admin/summary/day (+ desc_preview)
  const [preview, setPreview] = useState(null);       // { carousels:[], bubbles:n }
  const abortRef = useRef(null);                      // ✅ ยกเลิกโหลด/พรีวิว

  // ปลายทาง
  const [destLoading, setDestLoading] = useState(false);
  const [destinations, setDestinations] = useState([]);
  const [selected, setSelected] = usePersistentState("lineflex_selected_ids", []); // ✅ จำค่าที่เลือก
  const [destQ, setDestQ] = useState("");            // ✅ ค้นหา
  const [destType, setDestType] = useState("all");   // ✅ กรองชนิด: all|user|group|room

  // ตั้งเวลา
  const [schedDays, setSchedDays] = usePersistentState("lineflex_sched_days", ["MO","TU","WE","TH","FR"]);
  const [schedTime, setSchedTime] = usePersistentState("lineflex_sched_time", "17:45");
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [schedules, setSchedules] = useState([]);    // ✅ เก็บ list schedule
  const [schedLoading, setSchedLoading] = useState(false);

  // preview (visual)
  const [previewLimit, setPreviewLimit] = usePersistentState("lineflex_preview_limit", 1);

  /* ---------- load destinations ---------- */
  const loadDestinations = useCallback(async () => {
    setDestLoading(true);
    try {
      const { data } = await api.get("/linegroup/destinations");
      const items = Array.isArray(data?.items) ? data.items : [];
      setDestinations(items);

      // ✅ ล้าง id ที่หายไปจากฐาน (กันค้าง)
      const availableIds = new Set(items.map(x => x.id));
      setSelected(prev => prev.filter(id => availableIds.has(id)));
    } catch (e) {
      MySwal.fire("โหลดปลายทางไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    }
    finally { setDestLoading(false); }
  }, [setSelected]);
  useEffect(() => { loadDestinations(); }, [loadDestinations]);

  /* ---------- load schedules ---------- */
  const loadSchedules = useCallback(async () => {
    setSchedLoading(true);
    try {
      const { data } = await api.get("/scheduler/lineflex-daily-report");
      if (data?.ok && Array.isArray(data.items)) {
        setSchedules(data.items.map(normalizeSchedule));
      } else {
        setSchedules([]);
      }
    } catch (e) {
      console.error("loadSchedules error:", e);
    } finally {
      setSchedLoading(false);
    }
  }, []);
  useEffect(() => { loadSchedules(); }, [loadSchedules]);

  /* ---------- enrich desc_preview: ควบคุม concurrency + ยกเลิกได้ ---------- */
  async function enrichWithPreview(list, date, signal) {
    // จำกัด 30 คน (พรีวิว) ✅
    const chunk = list.slice(0, 30);
    const out = new Array(chunk.length);
    let idx = 0;
    const CONCURRENCY = 6; // ✅ เร็วขึ้น แต่อย่าโหลดพร้อมกันเยอะไป

    const worker = async () => {
      while (idx < chunk.length) {
        const i = idx++;
        const r = chunk[i];
        if (signal?.aborted) return;
        try {
          const { data } = await api.get(`/ts/admin/entries`, {
            params: { username: r.username, date },
            signal, // ✅ axios รองรับ AbortController (v1+)
          });
          const entries = Array.isArray(data) ? data : [];
          const picks = [];
          for (const e of entries) {
            if (e.activity_code) picks.push(String(e.activity_code));
            else if (e.description) {
              const txt = String(e.description).replace(/<[^>]+>/g, '').split('\n')[0].trim();
              if (txt) picks.push(txt);
            }
          }
          const trimmed = picks.map(s => cut(s, PREVIEW_MAX_CHARS)).filter(Boolean);
          const seen = new Set();
          const uniq = [];
          for (const s of trimmed) { if (!seen.has(s)) { seen.add(s); uniq.push(s); } }
          out[i] = { ...r, desc_preview: uniq };
        } catch {
          out[i] = r;
        }
      }
    };
    const pool = new Array(CONCURRENCY).fill(0).map(worker);
    await Promise.all(pool);
    if (signal?.aborted) return list;

    // merge กลับ (คงลำดับเดิม)
    const map = new Map((chunk.map((x, i) => [x.username, out[i] || x])));
    return list.map(r => map.get(r.username) || r);
  }

  /* ---------- load day ---------- */
  const loadDay = useCallback(async () => {
    // ✅ ยกเลิกงานก่อนหน้า
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    setLoading(true);
    setRows([]);
    setPreview(null);
    try {
      const { data } = await api.get(`/ts/admin/summary/day`, { params: { date }, signal: abortRef.current.signal });
      let list = Array.isArray(data?.byUser) ? data.byUser : [];

      // ✅ เพิ่มพรีวิวแบบควบคุม concurrency + ยกเลิกได้
      list = await enrichWithPreview(list, date, abortRef.current.signal);
      if (abortRef.current.signal.aborted) return;
      setRows(list);

      // ✅ ขอ JSON ที่ตรง LINE spec จาก BE
      const { data: built } = await api.post(`/linegroup/flex/daily-report/build`, {
        date, rows: list, sortKey: "net_minutes", sortDir: "desc"
      }, { signal: abortRef.current.signal });

      if (!abortRef.current.signal.aborted) {
        if (built?.ok) setPreview({ bubbles: built.bubbles, carousels: built.carousels });
        else setPreview(null);
      }
    } catch (e) {
      if (e?.name === "CanceledError" || e?.message === "canceled") return;
      MySwal.fire("โหลดไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => () => {
    // ✅ cleanup on unmount
    if (abortRef.current) abortRef.current.abort();
  }, []);

  /* ---------- computed ---------- */
  const totalUsers = rows.length;
  const sumTotal = useMemo(() => rows.reduce((s, r) => s + (+r.total_minutes || 0), 0), [rows]);
  const sumNet   = useMemo(() => rows.reduce((s, r) => s + (+r.net_minutes   || 0), 0), [rows]);
  const maxNet   = useMemo(() => Math.max(1, ...rows.map(r => +r.net_minutes || 0)), [rows]);

  // ✅ ปลายทาง: filter + sort
  const destFiltered = useMemo(() => {
    const q = destQ.trim().toLowerCase();
    return destinations
      .filter(d => destType === "all" ? true : d.type === destType)
      .filter(d => !q ? true : (String(d.label || d.id).toLowerCase().includes(q) || String(d.id).toLowerCase().includes(q)))
      .sort((a,b) => (String(a.label||a.id).localeCompare(String(b.label||b.id))));
  }, [destinations, destQ, destType]);

  /* ---------- actions ---------- */
  const toggleSelect = (id) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const selectAllVisible = () => setSelected(prev => {
    const vis = destFiltered.map(d => d.id);
    const set = new Set(prev);
    vis.forEach(id => set.add(id));
    return Array.from(set);
  });
  const clearSelection = () => setSelected([]);

  const pushFlex = async () => {
    if (!selected.length) {
      return MySwal.fire("ยังไม่เลือกปลายทาง", "กรุณาเลือกอย่างน้อย 1 ปลายทาง", "warning");
    }
    if (!rows.length) {
      return MySwal.fire("ไม่มีข้อมูล", "กรุณาโหลดสรุปรายวันก่อน", "info");
    }

    // ✅ แจ้งเตือนเรื่อง HTTPS (ปัญหาคลาสสิกของ LINE images/flex link)
    const { isConfirmed } = await MySwal.fire({
      icon: "question",
      title: "ยืนยันส่งรายงาน",
      html: `จะส่งไปยัง <b>${selected.length}</b> ปลายทาง<br/>วันที่ <b>${date}</b><br/><hr class="my-2"/>
             <div class="small text-start">
               * โปรดแน่ใจว่าเซิร์ฟเวอร์ของคุณเปิดผ่าน <b>HTTPS</b> (BASE_URL เป็น https) เพื่อให้รูป/ไฟล์ใน LINE แสดงผลได้
             </div>`,
      showCancelButton: true,
      confirmButtonText: "ส่งเลย",
      cancelButtonText: "ยกเลิก",
    });
    if (!isConfirmed) return;

    try {
      const alt = buildAlt({ date, totalUsers, sumNet });
      const { data } = await api.post(`/linegroup/flex/daily-report/push`, {
        groupIds: selected, date, rows, altText: alt
      });

      if (data?.ok) {
        MySwal.fire("ส่งแล้ว", `ปลายทาง ${selected.length} รายการ\nบับเบิ้ล ${data.bubbles} • คารูเซล ${data.carousels}`, "success");
      } else {
        throw new Error(data?.error || "ส่งไม่สำเร็จ");
      }
    } catch (e) {
      MySwal.fire("ส่งไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    }
  };

  const toggleDay = (key) => {
    setSchedDays(prev => prev.includes(key) ? prev.filter(x => x !== key) : [...prev, key]);
  };

  const createSchedule = async () => {
    if (!selected.length) {
      return MySwal.fire("ยังไม่เลือกปลายทาง", "กรุณาเลือกอย่างน้อย 1 ปลายทาง", "warning");
    }
    if (!schedDays.length) {
      return MySwal.fire("ยังไม่เลือกวัน", "กรุณาเลือกอย่างน้อย 1 วัน", "warning");
    }
    setScheduleSaving(true);
    try {
      const payload = {
        type: "lineflex-daily-report",
        groupIds: selected,
        time: schedTime,           // "HH:mm"
        daysOfWeek: schedDays,     // ["MO","TU",...]
        params: { dateMode: "auto" },
      };
      // ✅ ใช้ prefix ใหม่ตาม backend: /api/scheduler
      const { data } = await api.post("/scheduler/lineflex-daily-report", payload);
      if (data?.ok) {
        MySwal.fire("ตั้งเวลาแล้ว",
          `ทุก ${schedDays.map(d => labelOfDow(d)).join(", ")} เวลา ${schedTime}`, "success");
        loadSchedules();
      } else {
        throw new Error(data?.error || "สร้างตารางงานไม่สำเร็จ");
      }
    } catch (e) {
      MySwal.fire("ผิดพลาด", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setScheduleSaving(false);
    }
  };

  const deleteSchedule = async (id) => {
    const { isConfirmed } = await MySwal.fire({
      icon: "warning",
      title: "ลบตารางงาน?",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
    });
    if (!isConfirmed) return;
    try {
      const { data } = await api.delete(`/scheduler/lineflex-daily-report/${id}`);
      if (data?.ok) {
        MySwal.fire("ลบแล้ว", "", "success");
        loadSchedules();
      } else {
        throw new Error(data?.error || "ลบไม่สำเร็จ");
      }
    } catch (e) {
      MySwal.fire("ผิดพลาด", e?.response?.data?.error || e?.message || "Error", "error");
    }
  };

  /* ---------- Visual Flex-like Preview (approx) ---------- */
  const BubbleCard = ({ r }) => {
    const username = cut(String(r.username || "-"), 20);
    const net = +r.net_minutes || 0;
    const firstHM = timeHHmm(r.first_start);
    const lastHM  = timeHHmm(r.last_end);
    const lines = Array.isArray(r.desc_preview) ? r.desc_preview : [];
    const todosShown = lines.length || (+r.todos_count || 0);
    const widthPct = Math.max(6, Math.round((net * 100) / Math.max(1, maxNet)));

    const palette = {
      header: "linear-gradient(135deg, #FCEABB 0%, #F8B500 100%)",
      track: "rgba(255,255,255,0.45)",
      bar: "#92400E",
    };
    if (widthPct >= 66) {
      palette.header = "linear-gradient(135deg, #A1C4FD 0%, #C2E9FB 100%)";
      palette.bar = "#1D4ED8";
    } else if (widthPct >= 33) {
      palette.header = "linear-gradient(135deg, #C3F6F1 0%, #90E0EF 100%)";
      palette.bar = "#0284C7";
    }

    return (
      <div
        className="rounded-4 shadow-sm border-0 overflow-hidden bg-white"
        style={{ minWidth: 260, maxWidth: 320 }}
        role="group"
        aria-label={`รายงานของ ${username}`}
      >
        <div className="p-3" style={{ background: palette.header, color: "#0F172A" }}>
          <div className="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div className="fw-semibold text-truncate">{username}</div>
              <div className="small opacity-75">{mmToHHmm(net)} net</div>
            </div>
            <span
              className="badge rounded-pill fw-semibold shadow-sm"
              style={{ background: "rgba(255,255,255,0.85)", color: palette.bar, border: `1px solid ${palette.bar}22` }}
            >
              {widthPct}%
            </span>
          </div>
          <div className="mt-3" style={{ background: palette.track, height: 6, borderRadius: 999 }}>
            <div
              style={{ width: `${widthPct}%`, height: 6, background: palette.bar, borderRadius: 999 }}
            />
          </div>
        </div>
        <div className="p-3">
          <div className="d-flex flex-wrap gap-3 small text-muted">
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-check2-circle text-success" aria-hidden="true" />
              <span>{todosShown} todos</span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-sunrise text-warning" aria-hidden="true" />
              <span>{firstHM}</span>
            </div>
            <div className="d-flex align-items-center gap-2">
              <i className="bi bi-sunset text-primary" aria-hidden="true" />
              <span>{lastHM}</span>
            </div>
          </div>
          {lines.length > 0 && (
            <ul className="small mt-3 mb-0 text-muted" style={{ paddingLeft: "1.1rem" }}>
              {lines.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  };

  const Section = ({ title, subtitle, icon, actions, children }) => (
    <section className="mb-4">
      <div className="bg-white rounded-4 shadow-sm p-4 h-100">
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3 mb-3">
          <div>
            <div className="d-flex align-items-center gap-2 text-primary fw-semibold">
              {icon && <i className={`bi ${icon} fs-5`} aria-hidden="true" />}
              <span>{title}</span>
            </div>
            {subtitle && <p className="text-muted small mb-0">{subtitle}</p>}
          </div>
          {actions && <div className="d-flex flex-wrap gap-2">{actions}</div>}
        </div>
        <div>{children}</div>
      </div>
    </section>
  );

  const StatPill = ({ label, value, icon, tone = "primary" }) => (
    <div className="d-flex align-items-center gap-3 bg-white rounded-4 shadow-sm px-3 py-2 flex-grow-1" style={{ minWidth: 180 }}>
      <span className={`rounded-circle d-inline-flex align-items-center justify-content-center bg-${tone}-subtle text-${tone}`} style={{ width: 40, height: 40 }}>
        <i className={`bi ${icon}`} aria-hidden="true" />
      </span>
      <div>
        <div className={`fw-semibold fs-5 text-${tone}`}>{value}</div>
        <div className="text-muted small">{label}</div>
      </div>
    </div>
  );

  /* ---------- UI ---------- */
  return (
    <div className="card border-0 shadow-lg rounded-4 overflow-hidden">
      <div
        className="card-header border-0 text-white"
        style={{ background: "linear-gradient(135deg, #0f172a 0%, #1d4ed8 45%, #60a5fa 100%)", padding: "1.75rem" }}
      >
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
          <div>
            <div className="d-flex align-items-center gap-3">
              <span className="rounded-circle bg-white bg-opacity-10 p-2 d-inline-flex align-items-center justify-content-center">
                <i className="bi bi-graph-up-arrow fs-4 text-white" aria-hidden="true" />
              </span>
              <div>
                <h2 className="h5 mb-1 text-white">Line Flex รายงานรายวัน</h2>
                <p className="mb-0 text-white-50 small">พรีวิว • ส่งเดี๋ยวนี้ • ตั้งเวลาส่งอัตโนมัติ</p>
              </div>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button
              className="btn btn-light btn-sm"
              onClick={loadDestinations}
              disabled={destLoading}
              aria-label="รีเฟรชปลายทาง"
            >
              {destLoading ? (
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
              ) : (
                <i className="bi bi-people me-2" aria-hidden="true" />
              )}
              รีเฟรชปลายทาง
            </button>
          </div>
        </div>
      </div>

      <div
        className="card-body p-4 p-lg-5"
        style={{ background: "linear-gradient(180deg, #f5f9ff 0%, #ffffff 60%)" }}
      >
        <Section
          title="ตั้งค่ารายงาน"
          subtitle="เลือกวันที่และดึงข้อมูลสรุปจาก Timesheet"
          icon="bi-calendar-event"
        >
          <div className="row g-3 align-items-end">
            <div className="col-12 col-md-4 col-lg-3">
              <label className="form-label" htmlFor="reportDate">วันที่</label>
              <input
                id="reportDate"
                type="date"
                className="form-control"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-4 col-lg-3">
              <button className="btn btn-primary w-100" onClick={loadDay} disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />กำลังโหลด…
                  </>
                ) : (
                  <>โหลดจาก Timesheet</>
                )}
              </button>
            </div>
          </div>

          <div className="mt-4">
            <div className="d-flex flex-wrap gap-3">
              <StatPill label="ผู้ใช้ทั้งหมด" value={totalUsers} icon="bi-people" tone="primary" />
              <StatPill label="เวลารวม (Total)" value={`${mmToHHmm(sumTotal)} ชม.`} icon="bi-hourglass-split" tone="info" />
              <StatPill label="เวลาทำงาน (Net)" value={`${mmToHHmm(sumNet)} ชม.`} icon="bi-lightning-charge" tone="success" />
            </div>
          </div>
        </Section>

        <Section
          title="เลือกปลายทาง"
          subtitle="ค้นหาและเลือกผู้รับที่จะได้รับรายงาน"
          icon="bi-people-fill"
          actions={(
            <>
              <button className="btn btn-outline-success btn-sm" onClick={selectAllVisible}>
                <i className="bi bi-check2-square me-1" aria-hidden="true" /> เลือกที่แสดงทั้งหมด
              </button>
              <button className="btn btn-outline-secondary btn-sm" onClick={clearSelection}>
                <i className="bi bi-eraser me-1" aria-hidden="true" /> ล้างเลือก
              </button>
            </>
          )}
        >
          <div className="row g-3 align-items-end">
            <div className="col-12 col-md-6 col-lg-4">
              <label className="form-label small text-muted" htmlFor="destSearch">ค้นหาชื่อหรือ ID</label>
              <div className="input-group input-group-sm">
                <span className="input-group-text"><i className="bi bi-search" aria-hidden="true" /></span>
                <input
                  id="destSearch"
                  type="text"
                  className="form-control"
                  placeholder="ค้นหาปลายทาง"
                  value={destQ}
                  onChange={(e) => setDestQ(e.target.value)}
                />
              </div>
            </div>
            <div className="col-12 col-sm-6 col-lg-3">
              <label className="form-label small text-muted" htmlFor="destType">ชนิด</label>
              <select
                id="destType"
                className="form-select form-select-sm"
                value={destType}
                onChange={e => setDestType(e.target.value)}
              >
                <option value="all">ทุกชนิด</option>
                <option value="user">user</option>
                <option value="group">group</option>
                <option value="room">room</option>
              </select>
            </div>
          </div>

          <div className="row g-3 mt-2">
            {destFiltered.map((d) => {
              const isActive = selected.includes(d.id);
              return (
                <div className="col-12 col-sm-6 col-lg-4 col-xl-3" key={d.id}>
                  <label
                    className={`w-100 rounded-4 shadow-sm px-3 py-3 d-flex align-items-center gap-3 border ${isActive ? "border-primary bg-primary-subtle" : "border-0 bg-light"}`}
                    role="button"
                  >
                    <input
                      type="checkbox"
                      className="form-check-input m-0"
                      checked={isActive}
                      onChange={() => toggleSelect(d.id)}
                      aria-label={`เลือกปลายทาง ${d.label || d.id}`}
                    />
                    {d.pictureUrl ? (
                      <img
                        src={d.pictureUrl}
                        alt=""
                        width={36}
                        height={36}
                        className="rounded-circle object-fit-cover shadow-sm"
                      />
                    ) : (
                      <span
                        className="rounded-circle d-inline-flex align-items-center justify-content-center bg-primary bg-opacity-10 text-primary"
                        style={{ width: 36, height: 36 }}
                      >
                        <i className="bi bi-person" aria-hidden="true" />
                      </span>
                    )}
                    <div className="flex-grow-1 min-w-0">
                      <div className="fw-semibold text-truncate" title={d.label || d.id}>{d.label || d.id}</div>
                      <div className="text-muted small text-truncate">{d.id}</div>
                    </div>
                    <span className="badge text-uppercase bg-white border text-muted shadow-sm">{d.type}</span>
                  </label>
                </div>
              );
            })}
            {!destinations.length && (
              <div className="col-12">
                <div className="text-center text-muted py-4 border rounded-4 bg-white">— ไม่มีปลายทาง —</div>
              </div>
            )}
          </div>
        </Section>

        <Section
          title="พรีวิวหน้าตา"
          subtitle="เห็นโทนสีและเนื้อหาก่อนกดส่งจริง"
          icon="bi-columns-gap"
          actions={(
            <div className="d-flex align-items-center gap-2">
              <label className="small text-muted mb-0" htmlFor="previewLimit">แสดงคารูเซล</label>
              <select
                id="previewLimit"
                className="form-select form-select-sm"
                style={{ width: 90 }}
                value={previewLimit}
                onChange={e => setPreviewLimit(+e.target.value)}
              >
                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          )}
        >
          {rows.length ? (
            <div className="d-flex flex-wrap gap-3">
              {rows.slice(0, previewLimit * 10).map((r, i) => (
                <BubbleCard r={r} key={i} />
              ))}
            </div>
          ) : (
            <div className="text-muted small">— โหลดข้อมูลแล้วจะมีพรีวิวที่นี่ —</div>
          )}
        </Section>

        <Section
          title="JSON ที่จะส่งให้ LINE"
          subtitle="Flex carousel (แสดงเพียงหน้าแรก)"
          icon="bi-code-slash"
          actions={(
            <div className="d-flex flex-wrap gap-2">
              <button
                className="btn btn-outline-primary btn-sm"
                onClick={() => {
                  if (!preview?.carousels?.length) return;
                  navigator.clipboard.writeText(
                    JSON.stringify({ type: "carousel", contents: preview.carousels[0].contents }, null, 2)
                  );
                  MySwal.fire("ก็อปปี้แล้ว", "คัดลอก JSON ไปยังคลิปบอร์ด", "success");
                }}
                disabled={!preview?.carousels?.length}
              >
                <i className="bi bi-clipboard-check me-1" aria-hidden="true" /> คัดลอก JSON
              </button>
              <button
                className="btn btn-outline-secondary btn-sm"
                onClick={() => {
                  if (!preview?.carousels?.length) return;
                  const blob = new Blob([
                    JSON.stringify({ type: "carousel", contents: preview.carousels[0].contents }, null, 2),
                  ], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `lineflex-daily-${date}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                disabled={!preview?.carousels?.length}
              >
                <i className="bi bi-download me-1" aria-hidden="true" /> ดาวน์โหลด JSON (หน้าแรก)
              </button>
            </div>
          )}
        >
          <pre className="bg-body-tertiary p-3 rounded-4 small" style={{ maxHeight: 320, overflow: "auto" }}>
            {preview?.carousels?.length
              ? JSON.stringify({ type: "carousel", contents: preview.carousels[0].contents }, null, 2)
              : "// โหลดข้อมูลแล้วจะมีตัวอย่าง JSON ที่นี่"}
          </pre>
        </Section>

        <Section
          title="ส่งทันที"
          subtitle="พร้อมแล้วกดส่งรายงานไปยังปลายทางที่เลือก"
          icon="bi-send-check"
        >
          <div className="d-flex flex-wrap gap-3 align-items-center">
            <button
              className="btn btn-success btn-lg px-4"
              onClick={pushFlex}
              disabled={loading || !rows.length || !selected.length}
            >
              <i className="bi bi-send-check me-2" aria-hidden="true" /> ส่ง Flex ไปยัง {selected.length} ปลายทาง
            </button>
            <div className="text-muted small">
              * เกิน 10 คน ระบบจะแบ่งเป็นหลายคารูเซลอัตโนมัติ
            </div>
          </div>
        </Section>

        <Section
          title="ตั้งเวลาส่งอัตโนมัติ"
          subtitle="เลือกวันและเวลาเพื่อส่งรายงานแบบอัตโนมัติ"
          icon="bi-alarm"
        >
          <div className="d-flex flex-wrap gap-2">
            {DOWS.map(d => (
              <button
                key={d.key}
                type="button"
                onClick={() => toggleDay(d.key)}
                className={`btn btn-sm ${schedDays.includes(d.key) ? "btn-primary" : "btn-outline-secondary"}`}
                aria-pressed={schedDays.includes(d.key)}
                aria-label={`เลือกวัน ${d.label}`}
              >
                {d.label}
              </button>
            ))}
            <div className="vr mx-1 d-none d-md-block" />
            <input
              type="time"
              className="form-control form-control-sm"
              style={{ width: 120 }}
              value={schedTime}
              onChange={e => setSchedTime(e.target.value)}
              aria-label="เวลา"
            />
          </div>

          <div className="mt-3 small text-muted" aria-live="polite">
            RRULE:FREQ=WEEKLY;BYDAY={schedDays.join(",")};BYHOUR={Number((schedTime || "00:00").split(":")[0])};BYMINUTE={Number((schedTime || "00:00").split(":")[1])};BYSECOND=0
          </div>

          <div className="mt-3 d-flex flex-wrap gap-3 align-items-center">
            <button
              className="btn btn-warning"
              onClick={createSchedule}
              disabled={scheduleSaving || !selected.length || !schedDays.length}
            >
              {scheduleSaving ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />กำลังบันทึก…
                </>
              ) : (
                <>
                  <i className="bi bi-alarm me-2" aria-hidden="true" /> ตั้งเวลา
                </>
              )}
            </button>
            <div className="text-muted small">
              จะส่งเข้า {selected.length} ปลายทาง เวลา {schedTime} ทุก {schedDays.map(labelOfDow).join(", ")} (Asia/Bangkok)
            </div>
          </div>

          <div className="mt-4">
            <div className="fw-semibold mb-3">ตารางงานที่ตั้งไว้</div>
            {schedLoading ? (
              <div className="text-muted small">
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />กำลังโหลดตารางงาน…
              </div>
            ) : schedules.length ? (
              <div className="table-responsive">
                <table className="table table-sm align-middle">
                  <thead>
                    <tr>
                      <th style={{ width: 80 }}>ID</th>
                      <th>วัน</th>
                      <th style={{ width: 90 }}>เวลา</th>
                      <th style={{ width: 120 }}>ปลายทาง</th>
                      <th style={{ width: 90 }}>สถานะ</th>
                      <th style={{ width: 120 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map(s => (
                      <tr key={s.id}>
                        <td className="text-muted">#{s.id}</td>
                        <td>{s.daysOfWeek.map(labelOfDow).join(", ")}</td>
                        <td><code>{s.time}</code></td>
                        <td>{s.groupIds.length} รายการ</td>
                        <td>
                          {s.active ? (
                            <span className="badge bg-success-subtle text-success">active</span>
                          ) : (
                            <span className="badge bg-secondary-subtle text-secondary">inactive</span>
                          )}
                        </td>
                        <td className="text-end">
                          <button className="btn btn-outline-danger btn-sm" onClick={() => deleteSchedule(s.id)}>
                            <i className="bi bi-trash me-1" aria-hidden="true" /> ลบ
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-muted small">— ยังไม่มีตารางงาน —</div>
            )}
          </div>

          <div className="small text-muted mt-3">
            * ฝั่งเซิร์ฟเวอร์รับที่ <code>POST /api/scheduler/lineflex-daily-report</code> และ Cron จะดึง timesheet ณ เวลา run เพื่อ build + push
          </div>
        </Section>
      </div>
    </div>
  );
}
