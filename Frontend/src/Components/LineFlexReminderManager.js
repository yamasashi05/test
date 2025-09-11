// Components/LineFlexReminderManager.js
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Select from "react-select";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import api from "../api"; // axios instance กลาง (มี baseURL/headers แล้ว)
const MySwal = withReactContent(Swal);

/* -------------------- Helpers -------------------- */
const pad2 = (n) => String(n).padStart(2, "0");
const toISODate = (d) => {
  if (!d) return "";
  const dt = (d instanceof Date) ? d : new Date(d);
  if (Number.isNaN(+dt)) return "";
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
};
const today = () => toISODate(new Date());
const parseNum = (v, def = 0) => Number.isFinite(+v) ? +v : def;

const diffDays = (fromISO, toISO) => {
  const a = new Date(fromISO);
  const b = new Date(toISO);
  if (Number.isNaN(+a) || Number.isNaN(+b)) return null;
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.floor((a.setHours(0, 0, 0, 0) - b.setHours(0, 0, 0, 0)) / msPerDay);
};

// YYYY-MM-DD -> "10 ก.ย. 68" (พ.ศ. 2 หลัก)
const fmtDueTH_D_MMM_YY = (iso = "") => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return String(iso || "");
  const y = Number(m[1]); const mm = Number(m[2]); const dd = Number(m[3]);
  const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const mShort = TH_MONTHS[Math.max(1, mm) - 1] || "";
  const yyBE = String((y + 543) % 100).padStart(2, '0');
  return `${dd} ${mShort} ${yyBE}`;
};

const fmtThaiShort = (iso = "") => fmtDueTH_D_MMM_YY(iso);

// label แสดง group/user
const idType = (id = "") => id.startsWith("C") ? "group" : (id.startsWith("U") ? "user" : "unknown");
const labelForDest = (it = {}) => it?.label || it?.displayName || it?.groupName || it?.name || it?.title || it?.id || "-";

// theme สีตามความเร่งด่วน (Day-)
const headerColorByDM = (dMinus) => {
  if (dMinus <= 0) return "#FF6B6E"; // วันครบกำหนด / เกินกำหนด: แดง
  if (dMinus <= 3) return "#F7B538"; // ใกล้ครบกำหนด: เหลือง
  return "#27ACB2"; // ยังพอมีเวลา: เขียว/ฟ้า
};

// สร้าง Flex bubble preview (FE build) — ให้หน้าตาแมทช์ backend
function buildReminderFlex({ title, details, due_date, dashboard_url }, dMinus = 3) {
  const headerBg = headerColorByDM(dMinus);
  const dueDisp = fmtDueTH_D_MMM_YY(due_date);

  // ปุ่มจริงในส่งจริงจะเป็น postback พร้อม HMAC ที่ backend เซ็น
  // ใน preview นี้แสดง label เฉย ๆ
  const btns = [
    {
      type: "button", style: "primary", height: "sm",
      action: { type: "uri", label: "🌐 Go on Website", uri: "https://ornthai.com/linegroup" }
    }
  ];
  if (dashboard_url) {
    btns.push({ type: "button", style: "link", height: "sm", action: { type: "uri", label: "🔗 เปิดในแดชบอร์ด", uri: dashboard_url } });
  }

  return {
    type: "bubble",
    size: "mega",
    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: headerBg,
      paddingAll: "12px",
      contents: [
        { type: "text", text: "📌 Reminder", weight: "bold", size: "sm", color: "#FFFFFF" },
        { type: "text", text: title || "(ไม่มีชื่อเรื่อง)", weight: "bold", size: "md", color: "#FFFFFF", wrap: true },
        { type: "text", text: `Due: ${dueDisp}  •  D-${Math.max(0, dMinus)}`, size: "xs", color: "#FFFFFF", margin: "sm" }
      ]
    },
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      paddingAll: "12px",
      contents: [
        ...(details ? [{ type: "text", text: details, size: "sm", color: "#333333", wrap: true }] : []),
        { type: "separator", margin: "md" },
        { type: "box", layout: "vertical", spacing: "sm", margin: "sm", contents: btns }
      ]
    }
  };
}

const isHttpsUrl = (u) => {
  try { return new URL(String(u)).protocol === "https:"; } catch { return false; }
};

/* -------------------- Main Component -------------------- */
export default function LineFlexReminderManager() {
  const [loading, setLoading] = useState(false);
  const [destinations, setDestinations] = useState([]); // [{id,label,type,pictureUrl}]
  const [tasks, setTasks] = useState([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("open"); // open|done|all
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  // form state
  const [editing, setEditing] = useState(null); // task object if editing
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [dueDate, setDueDate] = useState(today());
  const [dashboardUrl, setDashboardUrl] = useState("");
  const [remindDays, setRemindDays] = useState([7, 3, 1, 0]); // default
  const [customDay, setCustomDay] = useState(""); // เพิ่ม D- แบบกำหนดเอง
  const [targets, setTargets] = useState([]); // react-select [{value:id,label:..,type:..}]

  const [previewDM, setPreviewDM] = useState(3); // preview D-?
  const [busySave, setBusySave] = useState(false);
  const [busyRunNow, setBusyRunNow] = useState(false);

  // load destinations (groups/users)
  const loadDestinations = useCallback(async () => {
    try {
      const { data } = await api.get("/linegroup/destinations");
      if (data?.ok && Array.isArray(data.items)) {
        setDestinations(data.items.map(x => ({
          ...x,
          type: x.type || idType(x.id),
          label: labelForDest(x)
        })));
      }
    } catch (e) {
      console.error("destinations error:", e);
    }
  }, []);
  useEffect(() => { loadDestinations(); }, [loadDestinations]);

  const destOptions = useMemo(() => {
    const groups = destinations.filter(d => d.type === "group").map(d => ({ value: d.id, label: d.label || d.id, type: "group" }));
    const users = destinations.filter(d => d.type === "user").map(d => ({ value: d.id, label: d.label || d.id, type: "user" }));
    return [
      { label: "Groups", options: groups },
      { label: "Users", options: users }
    ];
  }, [destinations]);

  // load tasks
  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/linegroup/tasks", {
        params: { status, q, from: dateFrom || undefined, to: dateTo || undefined, page: 1, limit: 100 }
      });
      if (data?.items) setTasks(data.items);
      else setTasks([]);
    } catch (e) {
      console.error("tasks error:", e);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [status, q, dateFrom, dateTo]);
  useEffect(() => { loadTasks(); }, [loadTasks]);

  // handle save
  const onSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return MySwal.fire("กรอกชื่อเรื่อง", "โปรดใส่ชื่อเรื่องของงาน", "warning");
    if (!dueDate) return MySwal.fire("กรอก Due Date", "โปรดเลือกวันครบกำหนด", "warning");
    if (!targets.length) return MySwal.fire("เลือกผู้รับ", "โปรดเลือกกลุ่มหรือผู้ใช้ปลายทางอย่างน้อย 1 รายการ", "warning");
    if (!remindDays.length) return MySwal.fire("วันเตือนล่วงหน้า", "โปรดเลือกอย่างน้อย 1 ค่า (เช่น 7,3,1,0)", "warning");

    // เตือนเรื่อง http (LINE ปุ่ม uri ต้องเป็น https)
    if (dashboardUrl && !isHttpsUrl(dashboardUrl)) {
      const ok = await MySwal.fire({
        title: "ลิงก์แดชบอร์ดไม่ใช่ HTTPS",
        text: "LINE ไม่อนุญาตลิงก์ http ในปุ่ม Flex — คุณยังต้องการบันทึก (ปุ่มจะไม่ถูกส่ง)?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "บันทึกต่อ",
        cancelButtonText: "ยกเลิก"
      });
      if (!ok.isConfirmed) return;
    }

    setBusySave(true);
    try {
      const payload = {
        title: title.trim(),
        details: details.trim(),
        due_date: dueDate,
        target_peer_ids: targets.map(t => t.value),
        remind_days: remindDays.map(Number).sort((a, b) => a - b),
        dashboard_url: dashboardUrl.trim() || null
      };
      if (editing?.id) {
        await api.patch(`/linegroup/tasks/${editing.id}`, payload);
      } else {
        await api.post(`/linegroup/tasks`, payload);
      }
      setEditing(null);
      setTitle(""); setDetails(""); setDueDate(today()); setDashboardUrl("");
      setTargets([]); setRemindDays([7, 3, 1, 0]); setCustomDay("");
      MySwal.fire("บันทึกแล้ว", "รายการงานถูกบันทึกเรียบร้อย", "success");
      loadTasks();
    } catch (e) {
      console.error(e);
      MySwal.fire("บันทึกไม่สำเร็จ", String(e?.response?.data?.error || e?.message || e), "error");
    } finally {
      setBusySave(false);
    }
  };

  const onEdit = (t) => {
    setEditing(t);
    setTitle(t.title || "");
    setDetails(t.details || "");
    setDueDate(toISODate(t.due_date || t.dueDate));
    setDashboardUrl(t.dashboard_url || "");
    const ids = Array.isArray(t.target_peer_ids) ? t.target_peer_ids : (t.target_peer_ids_json || []);
    setTargets((ids || []).map(id => ({ value: id, label: labelForDest(destinations.find(d => d.id === id)) || id })));
    setRemindDays(Array.isArray(t.remind_days) ? t.remind_days : (t.remind_days_json || [7, 3, 1, 0]));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onDone = async (t) => {
    const c = await MySwal.fire({ title: "ปิดงานนี้?", text: t.title, icon: "question", showCancelButton: true, confirmButtonText: "ปิดงาน", cancelButtonText: "ยกเลิก" });
    if (!c.isConfirmed) return;
    try {
      await api.patch(`/linegroup/tasks/${t.id}/complete`, {});
      MySwal.fire("สำเร็จ", "ปิดงานเรียบร้อย ✅", "success");
      loadTasks();
    } catch (e) {
      MySwal.fire("ผิดพลาด", String(e?.response?.data?.error || e?.message || e), "error");
    }
  };

  const onSnooze = async (t, days = 1) => {
    try {
      await api.patch(`/linegroup/tasks/${t.id}/snooze`, { days });
      MySwal.fire("เลื่อนแจ้งเตือนแล้ว", `เลื่อน ${days} วัน ⏰`, "success");
      loadTasks();
    } catch (e) {
      MySwal.fire("ผิดพลาด", String(e?.response?.data?.error || e?.message || e), "error");
    }
  };

  const onMute = async (t, mute = true) => {
    try {
      await api.patch(`/linegroup/tasks/${t.id}/mute`, { mute });
      MySwal.fire(mute ? "ปิดการเตือน" : "เปิดการเตือน", mute ? "จะไม่เตือนงานนี้อีก" : "กลับมาเตือนได้ตามรอบ", "success");
      loadTasks();
    } catch (e) {
      MySwal.fire("ผิดพลาด", String(e?.response?.data?.error || e?.message || e), "error");
    }
  };

  // แสดงผลลัพธ์การส่งทดสอบแบบละเอียด (ตาม backend ใหม่: {to,ok,status,requestId,body})
  const showTestPushResult = (resp) => {
    if (!resp) return;
    const { ok, d_minus, count, results, error, status, body } = resp;
    if (ok && Array.isArray(results) && results.length) {
      const rows = results.map((r, i) =>
        `<tr>
          <td class="text-muted">${i + 1}</td>
          <td><code>${escapeHtml(String(r.to || '-'))}</code></td>
          <td>${r.ok ? '<span class="badge text-bg-success">OK</span>' : `<span class="badge text-bg-danger">ERR</span>`}</td>
          <td>${escapeHtml(String(r.status || ''))}</td>
          <td class="small">${escapeHtml(String(r.requestId || '-'))}</td>
          <td class="text-break small">${escapeHtml(typeof r.body === 'string' ? r.body : JSON.stringify(r.body || {}))}</td>
        </tr>`).join("");
      MySwal.fire({
        title: `ผลการส่งทดสอบ (D-${d_minus ?? '-'})`,
        html: `
          <div class="text-start">
            <div class="mb-2 small text-muted">รวมปลายทาง: ${count ?? results.length}</div>
            <div class="table-responsive" style="max-height:360px;overflow:auto">
              <table class="table table-sm table-bordered align-middle">
                <thead class="table-light">
                  <tr>
                    <th>#</th><th>Peer</th><th>OK</th><th>Status</th><th>RequestId</th><th>Body</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>
            </div>
          </div>`,
        width: 900
      });
    } else if (ok) {
      MySwal.fire("ส่งแล้ว", `ส่ง ${count || 0} ปลายทาง${d_minus !== undefined ? ` (D-${d_minus})` : ""}`, "success");
    } else {
      MySwal.fire("ผิดพลาด", `${String(error || `HTTP ${status || ''}`)}\n${typeof body === 'string' ? body : JSON.stringify(body || {})}`, "error");
    }
  };

  // Manual Test Push (ส่ง Flex ของ task รายการนั้น)
  const onTestPush = async (t) => {
    const peerIds = (Array.isArray(t.target_peer_ids) ? t.target_peer_ids : (t.target_peer_ids_json || [])) || [];
    const options = peerIds.map(pid => {
      const lab = labelForDest(destinations.find(d => d.id === pid)) || pid;
      return `<option value="${pid}">${escapeHtml(lab)} (${pid})</option>`;
    }).join("");

    const { value: confirmed } = await MySwal.fire({
      title: "ส่งทดสอบ Reminder",
      html: `
        <div class="text-start">
          <div class="mb-2">
            <label class="form-label small">D- (เว้นว่างให้ระบบคำนวณเอง)</label>
            <input id="dm" type="number" min="0" class="form-control" placeholder="เช่น 3">
          </div>
          <div class="mb-2">
            <label class="form-label small">ปลายทาง (ว่าง = ทั้งหมดในรายการนี้)</label>
            <select id="peer" class="form-select">
              <option value="">— ส่งให้ทั้งหมด —</option>
              ${options}
            </select>
          </div>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "ส่งทดสอบ",
      cancelButtonText: "ยกเลิก",
      preConfirm: () => {
        const dmEl = document.getElementById("dm");
        const peerEl = document.getElementById("peer");
        const dmVal = dmEl?.value?.trim();
        const d_minus = dmVal === "" ? undefined : Number(dmVal);
        if (dmVal !== "" && (!Number.isFinite(d_minus) || d_minus < 0 || d_minus > 365)) {
          MySwal.showValidationMessage("กรอก D- เป็นจำนวนเต็ม 0..365 หรือปล่อยว่าง");
          return false;
        }
        return { d_minus, peer_id: peerEl?.value || undefined };
      }
    });

    if (!confirmed) return;
    try {
      const payload = { task_id: t.id };
      if (confirmed.d_minus !== undefined) payload.d_minus = confirmed.d_minus;
      if (confirmed.peer_id) payload.peer_id = confirmed.peer_id;

      const { data } = await api.post("/linegroup/reminder/test-push", payload);
      showTestPushResult(data);
    } catch (e) {
      MySwal.fire("ผิดพลาด", String(e?.response?.data?.error || e?.message || e), "error");
    }
  };

  // Run scheduler now (manual sweep)
  const onRunNow = async () => {
    setBusyRunNow(true);
    try {
      const { data } = await api.post("/linegroup/reminder/run-now", {});
      if (data?.ok) {
        MySwal.fire("Scheduler ทำงานแล้ว", `วันที่ ${data.date}\nCandidates: ${data.totalCandidates}\nSent: ${data.totalSent}`, "success");
      } else {
        throw new Error(data?.error || "run-now failed");
      }
    } catch (e) {
      MySwal.fire("ผิดพลาด", String(e?.response?.data?.error || e?.message || e), "error");
    } finally {
      setBusyRunNow(false);
    }
  };

  // Preview Flex (FE build)
  const previewFlex = useMemo(() => {
    return buildReminderFlex({ title, details, due_date: dueDate, dashboard_url: dashboardUrl }, parseNum(previewDM, 3));
  }, [title, details, dueDate, dashboardUrl, previewDM]);

  const dayChip = (d) => (
    <label key={d} className={`badge me-2 ${remindDays.includes(d) ? "text-bg-primary" : "text-bg-secondary"}`} style={{ cursor: "pointer" }}>
      <input
        type="checkbox"
        className="form-check-input me-1"
        checked={remindDays.includes(d)}
        onChange={(e) => {
          setRemindDays((prev) => {
            if (e.target.checked) return [...new Set([...prev, d])].sort((a, b) => a - b);
            return prev.filter(x => x !== d);
          });
        }}
        aria-label={`เตือนล่วงหน้า ${d} วัน`}
        style={{ display: "none" }}
      />
      D-{d}
    </label>
  );

  const addCustomDay = () => {
    const n = Number(customDay);
    if (!Number.isFinite(n) || n < 0 || n > 365) {
      MySwal.fire("รูปแบบไม่ถูกต้อง", "กรุณาใส่ตัวเลข 0..365", "warning");
      return;
    }
    setRemindDays(prev => [...new Set([...prev, n])].sort((a, b) => a - b));
    setCustomDay("");
  };

  /* ---------- Small helpers for Mobile Card View ---------- */
  const dMinusBadgeClass = (dMinus) => (
    dMinus <= 0 ? "badge bg-danger" :
    dMinus <= 3 ? "badge bg-warning text-dark" : "badge bg-info text-dark"
  );
  const cardAccent = (dMinus) => ({
    borderLeft: `6px solid ${headerColorByDM(dMinus)}`,
    borderRadius: 8
  });

  return (
    <div className="container-xxl">
      {/* ===== Top actions ===== */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <h5 className="m-0"><i className="bi bi-bell me-2"></i>LINE Reminder Manager</h5>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary" onClick={loadTasks} disabled={loading}>
            {loading ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-arrow-repeat me-1" />}
            รีเฟรชรายการ
          </button>
          <button className="btn btn-outline-info" onClick={onRunNow} disabled={busyRunNow}>
            {busyRunNow ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-play-circle me-1" />}
            Run Scheduler Now
          </button>
        </div>
      </div>

      {/* ===== Form: Create / Edit ===== */}
      <div className="row g-3">
        <div className="col-12 col-lg-7">
          <div className="card shadow-sm border-0">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="m-0"><i className="bi bi-clipboard2-check me-2"></i>{editing ? "แก้ไขงานเตือนความจำ" : "สร้างงานเตือนความจำ"}</h6>
                {editing && (
                  <button
                    className="btn btn-sm btn-outline-secondary"
                    onClick={() => {
                      setEditing(null); setTitle(""); setDetails(""); setDueDate(today());
                      setTargets([]); setRemindDays([7, 3, 1, 0]); setDashboardUrl(""); setCustomDay("");
                    }}
                  >
                    ยกเลิกแก้ไข
                  </button>
                )}
              </div>
              <form onSubmit={onSubmit} className="needs-validation" noValidate>
                <div className="mb-2">
                    <label className="form-label">ชื่อเรื่องงาน<span className="text-danger">*</span></label>
                    <input className="form-control" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} placeholder="เช่น ส่งเอกสารงบฯ ลูกค้า A รอบ ส.ค." required />
                </div>

                <div className="mb-2">
                  <label className="form-label">รายละเอียด</label>
                  <textarea className="form-control" rows={3} value={details} onChange={e => setDetails(e.target.value)} placeholder="รายละเอียดสั้น ๆ หรือ bullet point" />
                </div>

                <div className="row g-2">
                  <div className="col-12 col-md-4">
                    <label className="form-label">Due Date<span className="text-danger">*</span></label>
                    <input type="date" className="form-control" value={dueDate} onChange={e => setDueDate(e.target.value)} required />
                  </div>
                  <div className="col-12 col-md-8">
                    <label className="form-label">ลิงก์แดชบอร์ด (ถ้ามี)</label>
                    <input
                      type="url"
                      className={`form-control ${dashboardUrl && !isHttpsUrl(dashboardUrl) ? 'is-invalid' : ''}`}
                      value={dashboardUrl}
                      onChange={e => setDashboardUrl(e.target.value)}
                      placeholder="https://your-dashboard/task/123"
                    />
                    {dashboardUrl && !isHttpsUrl(dashboardUrl) && (
                      <div className="invalid-feedback">
                        LINE Flex ปุ่มลิงก์ต้องเป็น <code>https://</code> มิฉะนั้นปุ่มจะไม่ถูกส่ง
                      </div>
                    )}
                  </div>
                </div>

                <div className="mb-2 mt-2">
                  <label className="form-label d-block">เตือนล่วงหน้า</label>
                  {remindDays.map(dayChip)}
                  {[0, 1, 3, 7].filter(d => !remindDays.includes(d)).map(dayChip)}
                  <div className="d-flex align-items-center gap-2 mt-2">
                    <div className="input-group" style={{ maxWidth: 220 }}>
                      <span className="input-group-text">เพิ่ม D-</span>
                      <input
                        type="number" min={0} max={365}
                        className="form-control"
                        value={customDay}
                        onChange={e => setCustomDay(e.target.value)}
                        placeholder="เช่น 14"
                      />
                      <button className="btn btn-outline-primary" type="button" onClick={addCustomDay}>เพิ่ม</button>
                    </div>
                    <button
                      className="btn btn-outline-secondary btn-sm"
                      type="button"
                      onClick={() => setRemindDays([7, 3, 1, 0])}
                      title="คืนค่าแนะนำ"
                    >
                      ใช้ค่าแนะนำ 7,3,1,0
                    </button>
                  </div>
                  <div className="form-text">ระบบ scheduler จะส่งเตือนอัตโนมัติตามวัน D- ที่เลือก</div>
                </div>

                <div className="mb-3">
                  <label className="form-label">ส่งแจ้งเตือนที่กลุ่ม/ผู้ใช้<span className="text-danger">*</span></label>
                  <Select
                    isMulti
                    options={destOptions}
                    value={targets}
                    onChange={setTargets}
                    classNamePrefix="select"
                    placeholder="พิมพ์เพื่อค้นหา…"
                    noOptionsMessage={() => "ไม่พบรายการ"}
                    menuPortalTarget={typeof window !== "undefined" ? document.body : null}
                    styles={{ menuPortal: base => ({ ...base, zIndex: 9999 }) }}
                  />
                </div>

                <div className="d-flex gap-2">
                  <button className="btn btn-primary" type="submit" disabled={busySave}>
                    {busySave ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-save me-2" />}
                    {editing ? "บันทึกการแก้ไข" : "บันทึกงาน"}
                  </button>
                  <button
                    className="btn btn-outline-secondary"
                    type="button"
                    onClick={() => {
                      setTitle(""); setDetails(""); setDueDate(today());
                      setTargets([]); setRemindDays([7, 3, 1, 0]); setDashboardUrl(""); setCustomDay(""); setEditing(null);
                    }}
                  >
                    ล้างฟอร์ม
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* ===== Preview Flex ===== */}
        <div className="col-12 col-lg-5">
          <div className="card shadow-sm border-0">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="m-0"><i className="bi bi-ui-checks-grid me-2"></i>Preview Line Flex</h6>
                <div className="input-group input-group-sm" style={{ maxWidth: 160 }}>
                  <span className="input-group-text">D-</span>
                  <input
                    type="number" className="form-control" min={0}
                    value={previewDM}
                    onChange={e => setPreviewDM(Math.max(0, parseNum(e.target.value, 3)))}
                  />
                </div>
              </div>
              <pre className="bg-light border rounded p-2 small" style={{ maxHeight: 300, overflow: "auto" }}>
                {JSON.stringify(previewFlex, null, 2)}
              </pre>
              <div className="form-text">* ปุ่มใน preview เป็นตัวอย่างเท่านั้น — ตอนส่งจริงจะใช้ postback+HMAC จาก backend</div>
            </div>
          </div>
        </div>
      </div>

      {/* ===== Filters ===== */}
      <div className="card mt-4 border-0 shadow-sm">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-4">
              <label className="form-label">ค้นหา</label>
              <input className="form-control" value={q} onChange={e => setQ(e.target.value)} placeholder="ชื่อเรื่อง/รายละเอียด" />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label">สถานะ</label>
              <select className="form-select" value={status} onChange={e => setStatus(e.target.value)}>
                <option value="open">เปิดอยู่</option>
                <option value="done">เสร็จสิ้น</option>
                <option value="all">ทั้งหมด</option>
              </select>
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label">จากวัน</label>
              <input type="date" className="form-control" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
            </div>
            <div className="col-6 col-md-2">
              <label className="form-label">ถึงวัน</label>
              <input type="date" className="form-control" value={dateTo} onChange={e => setDateTo(e.target.value)} />
            </div>
            <div className="col-6 col-md-2">
              <button className="btn btn-outline-primary w-100" onClick={loadTasks} disabled={loading}>
                {loading ? <span className="spinner-border spinner-border-sm me-2" /> : <i className="bi bi-search me-2" />}
                ค้นหา
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ===== Tasks: Desktop Table + Mobile Cards ===== */}
      <div className="card mt-3 border-0 shadow-sm">
        <div className="card-body">
          {/* Desktop Table (md up) */}
          <div className="d-none d-md-block table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>งาน</th>
                  <th className="text-nowrap">Due</th>
                  <th className="text-nowrap">D-</th>
                  <th className="text-nowrap">เตือน</th>
                  <th>ปลายทาง</th>
                  <th className="text-end">การทำงาน</th>
                </tr>
              </thead>
              <tbody>
                {tasks.length === 0 && !loading && (
                  <tr><td colSpan={6} className="text-center text-muted py-4">— ไม่มีรายการ —</td></tr>
                )}
                {tasks.map(t => {
                  const dMinus = diffDays(toISODate(t.due_date), today());
                  const remindList = Array.isArray(t.remind_days) ? t.remind_days : (t.remind_days_json || []);
                  const targetList = Array.isArray(t.target_peer_ids) ? t.target_peer_ids : (t.target_peer_ids_json || []);
                  return (
                    <tr key={t.id}>
                      <td style={{ minWidth: 240 }}>
                        <div className="fw-semibold">{t.title}</div>
                        {t.details ? <div className="text-muted small">{t.details}</div> : null}
                        <div className="mt-1">
                          {t.status === "done" && <span className="badge text-bg-success me-1">เสร็จสิ้น</span>}
                          {t.mute ? <span className="badge text-bg-secondary me-1">Muted</span> : null}
                          {t.snooze_until ? <span className="badge text-bg-warning-subtle border me-1">Snooze ถึง {new Date(t.snooze_until).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}</span> : null}
                        </div>
                      </td>
                      <td className="text-nowrap">{fmtThaiShort(toISODate(t.due_date))}</td>
                      <td className="text-nowrap">
                        {dMinus !== null ? (
                          <span className={
                            dMinus <= 0 ? "badge text-bg-danger" :
                              dMinus <= 3 ? "badge text-bg-warning" : "badge text-bg-info"
                          }>
                            D-{dMinus}
                          </span>
                        ) : <span className="text-muted">-</span>}
                      </td>
                      <td className="text-nowrap">
                        {remindList?.map((d, i) => (
                          <span key={i} className="badge text-bg-light border me-1">D-{d}</span>
                        ))}
                      </td>
                      <td style={{ minWidth: 220 }}>
                        <div className="small">
                          {targetList?.map((id, i) => (
                            <span key={i} className="badge text-bg-primary-subtle border text-dark me-1">
                              {labelForDest(destinations.find(d => d.id === id)) || id}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <button className="btn btn-outline-success" title="งานเสร็จแล้ว" onClick={() => onDone(t)} disabled={t.status === "done"} aria-label="งานเสร็จแล้ว">
                            <i className="bi bi-check2-circle" />
                          </button>
                          <button className="btn btn-outline-secondary" title="เลื่อน 1 วัน" onClick={() => onSnooze(t, 1)} aria-label="เลื่อน 1 วัน">
                            <i className="bi bi-alarm" />
                          </button>
                          <button className="btn btn-outline-secondary" title={t.mute ? "ยกเลิก Mute" : "Mute งานนี้"} onClick={() => onMute(t, !t.mute)} aria-label="Mute/Unmute">
                            <i className={t.mute ? "bi bi-bell" : "bi bi-bell-slash"} />
                          </button>
                          <button className="btn btn-outline-primary" title="แก้ไข" onClick={() => onEdit(t)} aria-label="แก้ไข">
                            <i className="bi bi-pencil-square" />
                          </button>
                          <button className="btn btn-outline-dark" title="Preview Flex (D-3)" onClick={() => {
                            const flex = buildReminderFlex(t, 3);
                            MySwal.fire({
                              title: "Preview Flex",
                              html: `<pre style="text-align:left;max-height:320px;overflow:auto">${escapeHtml(JSON.stringify(flex, null, 2))}</pre>`,
                              width: 700
                            });
                          }} aria-label="Preview Flex">
                            <i className="bi bi-ui-checks-grid" />
                          </button>
                          <button className="btn btn-outline-warning" title="ส่งทดสอบ" onClick={() => onTestPush(t)} aria-label="ส่งทดสอบ">
                            <i className="bi bi-send-check" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {loading && (
                  <tr><td colSpan={6} className="text-center py-4">
                    <span className="spinner-border" role="status" aria-hidden="true"></span>
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards (xs - sm) */}
          <div className="d-block d-md-none">
            {loading && (
              <div className="text-center py-4">
                <span className="spinner-border" role="status" aria-hidden="true"></span>
              </div>
            )}
            {!loading && tasks.length === 0 && (
              <div className="text-center text-muted py-4">— ไม่มีรายการ —</div>
            )}

            {!loading && tasks.map((t) => {
              const dMinus = diffDays(toISODate(t.due_date), today());
              const remindList = Array.isArray(t.remind_days) ? t.remind_days : (t.remind_days_json || []);
              const targetList = Array.isArray(t.target_peer_ids) ? t.target_peer_ids : (t.target_peer_ids_json || []);
              return (
                <div key={t.id} className="card mb-2 shadow-sm" style={cardAccent(dMinus ?? 999)}>
                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-start">
                      <h6 className="fw-bold mb-1 me-2" style={{ lineHeight: 1.3 }}>{t.title}</h6>
                      {dMinus !== null ? (
                        <span className={`${dMinusBadgeClass(dMinus)} ms-2`}>D-{dMinus}</span>
                      ) : <span className="badge bg-secondary ms-2">D-?</span>}
                    </div>

                    {t.details && <div className="small text-muted mb-2">{t.details}</div>}

                    <div className="mb-2">
                      <span className="badge bg-light text-dark me-1">📅 {fmtThaiShort(toISODate(t.due_date))}</span>
                      {t.status === "done" && <span className="badge bg-success ms-1">เสร็จสิ้น</span>}
                      {t.mute && <span className="badge bg-secondary ms-1">Muted</span>}
                      {t.snooze_until && (
                        <span className="badge bg-warning text-dark ms-1">
                          Snooze ถึง {new Date(t.snooze_until).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}
                        </span>
                      )}
                    </div>

                    {remindList?.length > 0 && (
                      <div className="mb-2">
                        {remindList.map((d, i) => (
                          <span key={i} className="badge bg-secondary me-1">D-{d}</span>
                        ))}
                      </div>
                    )}

                    {targetList?.length > 0 && (
                      <div className="mb-2">
                        {targetList.map((id, i) => (
                          <span key={i} className="badge bg-primary-subtle text-dark border me-1">
                            {labelForDest(destinations.find(d => d.id === id)) || id}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="btn-group btn-group-sm w-100">
                      <button
                        className="btn btn-outline-success"
                        onClick={() => onDone(t)}
                        disabled={t.status === "done"}
                        aria-label="งานเสร็จแล้ว"
                        title="งานเสร็จแล้ว"
                      >
                        ✓
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        onClick={() => onSnooze(t, 1)}
                        aria-label="เลื่อน 1 วัน"
                        title="เลื่อน 1 วัน"
                      >
                        ⏰
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        onClick={() => onMute(t, !t.mute)}
                        aria-label="Mute/Unmute"
                        title={t.mute ? "ยกเลิก Mute" : "Mute งานนี้"}
                      >
                        {t.mute ? "🔔" : "🔕"}
                      </button>
                      <button
                        className="btn btn-outline-primary"
                        onClick={() => onEdit(t)}
                        aria-label="แก้ไข"
                        title="แก้ไข"
                      >
                        ✎
                      </button>
                      <button
                        className="btn btn-outline-dark"
                        onClick={() => {
                          const flex = buildReminderFlex(t, 3);
                          MySwal.fire({
                            title: "Preview Flex",
                            html: `<pre style="text-align:left;max-height:320px;overflow:auto">${escapeHtml(JSON.stringify(flex, null, 2))}</pre>`,
                            width: 700
                          });
                        }}
                        aria-label="Preview Flex"
                        title="Preview Flex (D-3)"
                      >
                        🧩
                      </button>
                      <button
                        className="btn btn-outline-warning"
                        onClick={() => onTestPush(t)}
                        aria-label="ส่งทดสอบ"
                        title="ส่งทดสอบ"
                      >
                        🚀
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="my-4 small text-muted">
        เคล็ดลับ: ใช้ D-7/D-3 เป็นการเตือนชุดแรก และ D-1/Day-0 สำหรับ Escalation ไปยังกลุ่มผู้จัดการ
      </div>
    </div>
  );
}

/* ---- small util: escape html for preview ---- */
function escapeHtml(s = "") {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
