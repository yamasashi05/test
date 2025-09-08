// Components/LineFlexDailyReportFull.jsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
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

// สร้าง alt text
const buildAlt = ({ date, totalUsers, sumNet }) =>
  `สรุปรายวัน (${date}) รวม ${totalUsers} คน — net ${sumNet} นาที`;

// วันไทย → iCal / LINE style
const DOWS = [
  { key: "MO", label: "จ" },
  { key: "TU", label: "อ" },
  { key: "WE", label: "พ" },
  { key: "TH", label: "พฤ" },
  { key: "FR", label: "ศ" },
  { key: "SA", label: "ส" },
  { key: "SU", label: "อา" },
];

/* ---------------- Component ---------------- */
export default function LineFlexDailyReportFull() {
  const [date, setDate] = useState(todayStr());
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);               // raw from /ts/admin/summary/day (+ desc_preview)
  const [preview, setPreview] = useState(null);       // { carousels:[], bubbles:n }

  // ปลายทาง
  const [destLoading, setDestLoading] = useState(false);
  const [destinations, setDestinations] = useState([]);
  const [selected, setSelected] = useState([]);       // ids

  // ตั้งเวลา
  const [schedDays, setSchedDays] = useState(["MO","TU","WE","TH","FR"]); // ดีฟอลต์ จ-ศ
  const [schedTime, setSchedTime] = useState("17:45");
  const [scheduleSaving, setScheduleSaving] = useState(false);

  // preview (visual) control
  const [previewLimit, setPreviewLimit] = useState(1);  // แสดงกี่คารูเซล (ประมาณ)

  /* ---------- load destinations ---------- */
  const loadDestinations = useCallback(async () => {
    setDestLoading(true);
    try {
      const { data } = await api.get("/linegroup/destinations");
      const items = Array.isArray(data?.items) ? data.items : [];
      setDestinations(items);
    } catch { /* mute */ }
    finally { setDestLoading(false); }
  }, []);
  useEffect(() => { loadDestinations(); }, [loadDestinations]);

  /* ---------- enrich desc_preview (จาก timesheet entries) ---------- */
  async function enrichWithPreview(list, date) {
    // จำกัด 30 คนกัน N+1 มากไป (พรีวิวเฉยๆ)
    const chunk = list.slice(0, 30);
    const out = [];
    for (const r of chunk) {
      try {
        const { data } = await api.get(`/ts/admin/entries`, { params: { username: r.username, date } });
        const entries = Array.isArray(data) ? data : [];
        const picks = [];
        for (const e of entries) {
          if (e.activity_code) picks.push(String(e.activity_code));
          else if (e.description) {
            const txt = String(e.description).replace(/<[^>]+>/g, '').split('\n')[0].trim();
            if (txt) picks.push(txt);
          }
        }
        // ไม่จำกัดจำนวน; ตัด 20 ตัวอักษร/รายการ
        const trimmed = picks
          .map(s => cut(s, PREVIEW_MAX_CHARS))
          .filter(Boolean);
        // unique เบาๆ เพื่อกันซ้ำติดกัน (คงลำดับ)
        const seen = new Set();
        const uniq = [];
        for (const s of trimmed) {
          if (!seen.has(s)) { seen.add(s); uniq.push(s); }
        }
        out.push({ ...r, desc_preview: uniq });
      } catch {
        out.push(r);
      }
    }
    // คืนกลับ merge กับ list เดิม
    const map = new Map(out.map(x => [x.username, x]));
    return list.map(r => map.get(r.username) || r);
  }

  /* ---------- load day ---------- */
  const loadDay = useCallback(async () => {
    setLoading(true);
    setRows([]);
    setPreview(null);
    try {
      const { data } = await api.get(`/ts/admin/summary/day`, { params: { date } });
      let list = Array.isArray(data?.byUser) ? data.byUser : [];
      list = await enrichWithPreview(list, date);
      setRows(list);

      // ขอบิลเดอร์จากฝั่ง BE เพื่อ JSON ที่ตรงสเปก LINE
      const { data: built } = await api.post(`/linegroup/flex/daily-report/build`, {
        date, rows: list, sortKey: "net_minutes", sortDir: "desc"
      });
      if (built?.ok) setPreview({ bubbles: built.bubbles, carousels: built.carousels });
      else setPreview(null);
    } catch (e) {
      MySwal.fire("โหลดไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally { setLoading(false); }
  }, [date]);

  /* ---------- computed ---------- */
  const totalUsers = rows.length;
  const sumTotal = useMemo(() => rows.reduce((s, r) => s + (+r.total_minutes || 0), 0), [rows]);
  const sumNet   = useMemo(() => rows.reduce((s, r) => s + (+r.net_minutes   || 0), 0), [rows]);
  const maxNet   = useMemo(() => Math.max(1, ...rows.map(r => +r.net_minutes || 0)), [rows]);

  /* ---------- actions ---------- */
  const toggleSelect = (id) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const pushFlex = async () => {
    if (!selected.length) {
      return MySwal.fire("ยังไม่เลือกปลายทาง", "กรุณาเลือกอย่างน้อย 1 ปลายทาง", "warning");
    }
    if (!rows.length) {
      return MySwal.fire("ไม่มีข้อมูล", "กรุณาโหลดสรุปรายวันก่อน", "info");
    }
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
      // payload สำหรับ BE จัด cron/queue เอง
      const payload = {
        type: "lineflex-daily-report",
        groupIds: selected,
        time: schedTime,           // "HH:mm" (24h)
        daysOfWeek: schedDays,     // ["MO","TU",...]
        // BE ควรไปสร้าง JSON เองในเวลาจริง (เรียก /ts/admin/summary/day ณ เวลา run)
        // แต่เพื่อ dev convenience แนบพารามิเตอร์ที่จำเป็นไว้ด้วย
        params: { dateMode: "auto" }, // ให้หลังบ้านเลือก "วันนี้" หรือ "เมื่อวาน" ตามเวลา
      };

      // สมมุติเอ็นด์พอยน์ต์สำหรับตั้งเวลางาน (คุณทำ BE รับ payload นี้ได้เลย)
      const { data } = await api.post("/scheduler/lineflex-daily-report", payload);

      if (data?.ok) {
        MySwal.fire("ตั้งเวลาแล้ว", `ทุก ${schedDays.map(d => DOWS.find(x=>x.key===d)?.label || d).join(", ")} เวลา ${schedTime}`, "success");
      } else {
        throw new Error(data?.error || "สร้างตารางงานไม่สำเร็จ");
      }
    } catch (e) {
      // fallback เก็บ localStorage เผื่อยังไม่มี BE
      try {
        const key = "lineflex_schedules";
        const current = JSON.parse(localStorage.getItem(key) || "[]");
        current.push({
          id: `local-${Date.now()}`,
          groupIds: selected,
          daysOfWeek: schedDays,
          time: schedTime,
          createdAt: new Date().toISOString()
        });
        localStorage.setItem(key, JSON.stringify(current));
        MySwal.fire({
          icon: "info",
          title: "บันทึกไว้ในเบราว์เซอร์",
          html: "ยังไม่มีเอ็นด์พอยน์ต์ /scheduler/lineflex-daily-report<br/>ได้บันทึกเป็นร่างในเบราว์เซอร์ให้แล้ว",
        });
      } catch {
        MySwal.fire("ผิดพลาด", e?.response?.data?.error || e?.message || "Error", "error");
      }
    } finally {
      setScheduleSaving(false);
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

    // สีตาม strength (เหมือนฝั่ง BE)
    let headerBg = "#FF6B6E", barBg = "#DE5658", trackBg = "#FAD2A76E";
    if (widthPct >= 66) { headerBg = "#A17DF5"; barBg = "#7D51E4"; trackBg = "#9FD8E36E"; }
    else if (widthPct >= 33) { headerBg = "#27ACB2"; barBg = "#0D8186"; trackBg = "#9FD8E36E"; }

    return (
      <div className="border rounded-3 overflow-hidden" style={{minWidth: 260, maxWidth: 320}}>
        <div className="p-3" style={{ background: headerBg, color: "#fff" }}>
          <div className="fw-semibold">{username}</div>
          <div className="small opacity-75">{mmToHHmm(net)}</div>
          <div className="mt-2" style={{ background: trackBg, height: 6, borderRadius: 4 }}>
            <div style={{ width: `${widthPct}%`, height: 6, background: barBg, borderRadius: 4 }} />
          </div>
        </div>
        <div className="p-3">
          <div className="small text-muted">
            {"todos : "}{todosShown}{"  first: "}{firstHM}{" • last: "}{lastHM}
          </div>
          {lines.length > 0 && (
            <ul className="small mt-2 mb-0" style={{ paddingLeft: "1.1rem" }}>
              {lines.map((t, i) => <li key={i} className="text-muted">{t}</li>)}
            </ul>
          )}
        </div>
      </div>
    );
  };

  /* ---------- UI ---------- */
  return (
    <div className="card shadow-sm">
      <div className="card-header d-flex align-items-center justify-content-between">
        <div>
          <div className="fw-semibold">Line Flex รายงานรายวัน (ต่อผู้ใช้)</div>
          <div className="text-muted small">Preview • ส่งเดี๋ยวนี้ • ตั้งเวลาส่งอัตโนมัติ</div>
        </div>
        <div className="d-flex align-items-center gap-2">
          <button className="btn btn-outline-secondary btn-sm" onClick={loadDestinations} disabled={destLoading}>
            {destLoading ? <span className="spinner-border spinner-border-sm me-1" /> : <i className="bi bi-people me-1" />}
            รีเฟรชปลายทาง
          </button>
        </div>
      </div>

      <div className="card-body">
        {/* Controls */}
        <div className="row g-3 align-items-end">
          <div className="col-md-3">
            <label className="form-label">วันที่</label>
            <input type="date" className="form-control" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="col-md-3">
            <button className="btn btn-primary w-100" onClick={loadDay} disabled={loading}>
              {loading ? <><span className="spinner-border spinner-border-sm me-2" />กำลังโหลด…</> : <>โหลดจาก Timesheet</>}
            </button>
          </div>
        </div>

        {/* Summary */}
        <div className="mt-3 text-muted small">
          ผู้ใช้: <b>{totalUsers}</b> | total(min): <b>{sumTotal}</b> | net(min): <b>{sumNet}</b>
        </div>

        {/* Destinations */}
        <div className="mt-3">
          <div className="fw-semibold mb-2">เลือกปลายทาง</div>
          <div className="row g-2">
            {destinations.map((d) => (
              <div className="col-12 col-sm-6 col-md-4 col-lg-3" key={d.id}>
                <label className="border rounded p-2 w-100 d-flex align-items-center gap-2" role="button">
                  <input
                    type="checkbox"
                    className="form-check-input me-2"
                    checked={selected.includes(d.id)}
                    onChange={() => toggleSelect(d.id)}
                  />
                  {d.pictureUrl ? (
                    <img src={d.pictureUrl} alt="" width={28} height={28} className="rounded-circle object-fit-cover" />
                  ) : (
                    <span className="rounded-circle d-inline-flex align-items-center justify-content-center"
                      style={{ width: 28, height: 28, background: "rgba(0,0,0,.08)" }}>
                      <i className="bi bi-person" />
                    </span>
                  )}
                  <span className="text-truncate">{d.label || d.id}</span>
                  <span className="badge bg-light text-dark ms-auto">{d.type}</span>
                </label>
              </div>
            ))}
            {!destinations.length && <div className="text-muted">— ไม่มีปลายทาง —</div>}
          </div>
        </div>

        {/* Visual Preview */}
        <div className="mt-4">
          <div className="d-flex align-items-center justify-content-between">
            <div className="fw-semibold">พรีวิวหน้าตา (ประมาณการ)</div>
            <div className="d-flex align-items-center gap-2">
              <label className="small text-muted">แสดงคารูเซล</label>
              <select className="form-select form-select-sm" style={{width: 90}}
                value={previewLimit} onChange={e => setPreviewLimit(+e.target.value)}>
                {[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
          </div>
          {rows.length ? (
            <div className="d-flex flex-wrap gap-3 mt-2">
              {rows.slice(0, previewLimit * 10).map((r, i) => <BubbleCard r={r} key={i} />)}
            </div>
          ) : (
            <div className="text-muted small mt-2">— โหลดข้อมูลแล้วจะมีพรีวิวที่นี่ —</div>
          )}
        </div>

        {/* JSON Preview from BE */}
        <div className="mt-4">
          <div className="d-flex align-items-center justify-content-between">
            <div className="fw-semibold">ตัวอย่าง Flex JSON (จาก BE Builder)</div>
            <button
              className="btn btn-outline-secondary btn-sm"
              onClick={() => {
                if (!preview?.carousels) return;
                const blob = new Blob([JSON.stringify({ type: "carousel", contents: preview.carousels?.[0]?.contents || [] }, null, 2)], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url; a.download = `flex_daily_${date}.json`; a.click(); URL.revokeObjectURL(url);
              }}
              disabled={!preview?.carousels?.length}
            >
              <i className="bi bi-download me-1" /> ดาวน์โหลด JSON (หน้าแรก)
            </button>
          </div>
          <pre className="mt-2 bg-light p-3 rounded small" style={{ maxHeight: 320, overflow: "auto" }}>
            {preview?.carousels?.length
              ? JSON.stringify({ type: "carousel", contents: preview.carousels[0].contents }, null, 2)
              : "// โหลดข้อมูลแล้วจะมีตัวอย่าง JSON ที่นี่"}
          </pre>
        </div>

        {/* Actions: Send now */}
        <div className="mt-3 d-flex gap-2">
          <button className="btn btn-success" onClick={pushFlex} disabled={loading || !rows.length || !selected.length}>
            <i className="bi bi-send-check me-1" /> ส่ง Flex ไปยัง {selected.length} ปลายทาง
          </button>
          <div className="text-muted small align-self-center">
            * เกิน 10 คนจะแบ่งเป็นหลายคารูเซลอัตโนมัติ
          </div>
        </div>

        {/* Scheduler */}
        <div className="mt-4 border rounded-3 p-3">
          <div className="fw-semibold mb-2">ตั้งเวลาส่งอัตโนมัติ</div>
          <div className="small text-muted mb-2">ระบุวัน (จ/อ/พ/พฤ/ศ/ส/อา) และเวลา (24 ชม.) เช่น 17:45</div>
          <div className="d-flex flex-wrap gap-2">
            {DOWS.map(d => (
              <button
                key={d.key}
                type="button"
                onClick={() => toggleDay(d.key)}
                className={`btn btn-sm ${schedDays.includes(d.key) ? "btn-primary" : "btn-outline-secondary"}`}
              >
                {d.label}
              </button>
            ))}
            <div className="vr mx-1" />
            <input type="time" className="form-control form-control-sm" style={{width: 120}}
              value={schedTime} onChange={e=>setSchedTime(e.target.value)} />
          </div>

          {/* RRULE preview */}
          <div className="mt-2 small text-muted">
            RRULE:FREQ=WEEKLY;BYDAY={schedDays.join(",")};BYHOUR={Number((schedTime||"00:00").split(":")[0])};BYMINUTE={Number((schedTime||"00:00").split(":")[1])};BYSECOND=0
          </div>

          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-warning" onClick={createSchedule} disabled={scheduleSaving || !selected.length || !schedDays.length}>
              {scheduleSaving ? <><span className="spinner-border spinner-border-sm me-2" />กำลังบันทึก…</> : <><i className="bi bi-alarm me-1" /> ตั้งเวลา</>}
            </button>
            <div className="text-muted small align-self-center">
              จะส่งเข้า {selected.length} ปลายทาง เวลา {schedTime} ทุก {schedDays.map(d => DOWS.find(x=>x.key===d)?.label || d).join(", ")}
            </div>
          </div>
          <div className="small text-muted mt-2">
            * ฝั่งเซิร์ฟเวอร์ควรรับ <code>POST /scheduler/lineflex-daily-report</code> และดึงข้อมูล timesheet ณ เวลา run เพื่อ build + push
          </div>
        </div>
      </div>
    </div>
  );
}
