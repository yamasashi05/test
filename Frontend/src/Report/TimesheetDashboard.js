// src/pages/TimesheetDashboard.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import dayjs from "dayjs";
import "dayjs/locale/th";

// Chart.js
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Bar } from "react-chartjs-2";

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);

/* =========================
 * API client
 * ========================= */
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

/* =========================
 * i18n
 * ========================= */
const STR = {
  th: {
    title: "Timesheet Dashboard",
    date: "วันที่",
    lang: "ภาษา",
    refresh: "↻ รีเฟรช",
    export: "Export Excel",
    searchUser: "ค้นหาผู้ใช้...",
    dailySummaryTitle: "สรุปรายวัน (การ์ด)",
    total: "รวม (นาที)",
    totalH: "รวม (ชม.)",
    net: "Net (นาที)",
    netH: "Net (ชม.)",
    todos: "จำนวน ToDo",
    details: "ดูรายละเอียด",
    running: "กำลังทำ",
    start: "เริ่ม",
    end: "จบ",
    duration: "ระยะเวลา",
    desc: "สิ่งที่ทำ",
    loading: "กำลังโหลด...",
    noData: "ไม่พบข้อมูล",
    today: "วันนี้",
    chart: "แผนภูมิ",
    hrs: "ชม.",            // <— เพิ่มให้ครบ
    // filter
    filters: "ตัวกรอง",
    maxMins: "เวลาสูงสุด (นาที)",
    maxTodos: "ToDo สูงสุด",
    apply: "ใช้ตัวกรอง",
    clear: "ล้าง",
    // weekly/monthly
    rangeSummaryTitle: "แนวโน้มช่วงเวลา",
    range: "ช่วงวันที่",
    from: "ตั้งแต่",
    to: "ถึง",
    mode: "โหมด",
    weekly: "รายสัปดาห์",
    monthly: "รายเดือน",
    pickUserOpt: "ระบุผู้ใช้ (ถ้าต้องการ)",
    compute: "คำนวณ",
    // reminders
    reminders: "การแจ้งเตือน 17:30 (เวลาไทย)",
    username: "ผู้ใช้",
    emailOverride: "อีเมล (Override - ไม่บังคับ)",
    active: "เปิดใช้งาน",
    addUpdate: "เพิ่ม/อัปเดต",
    delete: "ลบ",
    testSend: "ส่งทดสอบ",
    // excel
    excelTitle: "ส่งออก Excel (ละเอียด)",
    exportExcel: "ส่งออก",
  },
  en: {
    title: "Timesheet Dashboard",
    date: "Date",
    lang: "Language",
    refresh: "↻ Refresh",
    export: "Export Excel",
    searchUser: "Search users...",
    dailySummaryTitle: "Daily Summary (Cards)",
    total: "Total (min)",
    totalH: "Total (hrs)",
    net: "Net (min)",
    netH: "Net (hrs)",
    todos: "ToDo count",
    details: "Details",
    running: "Running",
    start: "Start",
    end: "End",
    duration: "Duration",
    desc: "Description",
    loading: "Loading...",
    noData: "No data",
    today: "Today",
    chart: "Chart",
    hrs: "hrs",           // <— เพิ่มให้ครบ
    // filter
    filters: "Filters",
    maxMins: "Max minutes",
    maxTodos: "Max ToDo",
    apply: "Apply",
    clear: "Clear",
    // weekly/monthly
    rangeSummaryTitle: "Time Trend",
    range: "Range",
    from: "From",
    to: "To",
    mode: "Mode",
    weekly: "Weekly",
    monthly: "Monthly",
    pickUserOpt: "Username (optional)",
    compute: "Compute",
    // reminders
    reminders: "Daily Reminder 17:30 (Thailand)",
    username: "Username",
    emailOverride: "Email (Override - optional)",
    active: "Active",
    addUpdate: "Add/Update",
    delete: "Delete",
    testSend: "Test Send",
    // excel
    excelTitle: "Export Excel (detailed)",
    exportExcel: "Export",
  },
};

const today = () => dayjs().format("YYYY-MM-DD");
const fmtH = (min, label) => `${(min / 60).toFixed(2)} ${label}`;
const toPct = (val, max) => (!max ? 0 : Math.max(0, Math.min(100, Math.round((val / max) * 100))));

/* =========================
 * Component
 * ========================= */
export default function TimesheetDashboard() {
  const [lang, setLang] = useState(localStorage.getItem("ui_lang") || "th");
  useEffect(() => {
    dayjs.locale(lang === "th" ? "th" : "en");
    localStorage.setItem("ui_lang", lang);
  }, [lang]);
  const L = STR[lang];

  // ======= Daily summary =======
  const [date, setDate] = useState(today());
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailyRows, setDailyRows] = useState([]); // { username,todos_count,total_minutes,net_minutes,... }
  const [overallDaily, setOverallDaily] = useState(null);
  const [qUser, setQUser] = useState("");

  // filters (find low time + low todo)
  const [maxMinutes, setMaxMinutes] = useState("");
  const [maxTodos, setMaxTodos] = useState("");
  const [filterOn, setFilterOn] = useState(false);

  // ======= Trend (weekly/monthly) =======
  const [mode, setMode] = useState("weekly"); // weekly | monthly
  const [df, setDf] = useState(dayjs().startOf("month").format("YYYY-MM-DD"));
  const [dt, setDt] = useState(today());
  const [trendUsername, setTrendUsername] = useState("");
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendRows, setTrendRows] = useState([]); // { label,total_minutes,net_minutes }

  // ======= Reminders / Users =======
  const [subs, setSubs] = useState([]); // [{username,email_override,active}]   <-- ย้ายขึ้นมาก่อนใช้
  const [subForm, setSubForm] = useState({ username: "", emailOverride: "", active: true });
  const [subsLoading, setSubsLoading] = useState(false);

  const [users, setUsers] = useState([]);          // จากตาราง users
  const [usersLoading, setUsersLoading] = useState(false);
  const [qUsers, setQUsers] = useState("");        // ช่องค้นหา

  const subsMap = useMemo(
    () => Object.fromEntries((subs || []).map(s => [s.username, s])),
    [subs]
  );

  const usersWithReminder = useMemo(() => {
    let list = (users || []).map(u => {
      const sub = subsMap[u.username];
      const email_effective = (sub?.email_override) || u.email || "";
      return {
        ...u,
        active: !!sub?.active,
        email_effective,
      };
    });
    if (qUsers) {
      const s = qUsers.toLowerCase();
      list = list.filter(
        x =>
          x.username?.toLowerCase().includes(s) ||
          (x.email || "").toLowerCase().includes(s)
      );
    }
    return list.sort((a, b) => a.username.localeCompare(b.username));
  }, [users, subsMap, qUsers]);

  // ======= Chart refs =======
  const dailyChartRef = useRef(null);
  const trendChartRef = useRef(null);

  /* =========================
   * Fetchers
   * ========================= */
  const fetchDailySummary = async () => {
    setDailyLoading(true);
    try {
      // เอา net มาด้วย (ไม่หักพัก)
      const { data } = await api.get("/ts/admin/summary/day", { params: { date, net: 1, break: 0 } });
      setDailyRows(data.byUser || []);
      setOverallDaily(data.overall || null);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to fetch daily summary", "error");
    } finally {
      setDailyLoading(false);
    }
  };

  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const { data } = await api.get("/ts/admin/users");
      setUsers(Array.isArray(data) ? data : []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to fetch users", "error");
    } finally {
      setUsersLoading(false);
    }
  };

  const fetchTrend = async () => {
    if (!df || !dt) return;
    setTrendLoading(true);
    try {
      const params = { date_from: df, date_to: dt };
      if (trendUsername.trim()) params.username = trendUsername.trim();
      const url = mode === "weekly" ? "/ts/admin/summary/weekly" : "/ts/admin/summary/monthly";
      const { data } = await api.get(url, { params });
      setTrendRows(data.rows || []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to fetch trend", "error");
    } finally {
      setTrendLoading(false);
    }
  };

  const fetchSubs = async () => {
    setSubsLoading(true);
    try {
      const { data } = await api.get("/ts/admin/reminders/subscribers");
      setSubs(Array.isArray(data) ? data : []);
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to fetch subscribers", "error");
    } finally {
      setSubsLoading(false);
    }
  };

  const upsertSub = async (ev) => {
    ev.preventDefault();
    try {
      await api.post("/ts/admin/reminders/subscribers", {
        username: subForm.username.trim(),
        emailOverride: subForm.emailOverride.trim() || null,
        active: !!subForm.active,
      });
      setSubForm({ username: "", emailOverride: "", active: true });
      fetchSubs();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to save subscriber", "error");
    }
  };

  const toggleActive = async (user) => {
    try {
      if (user.active) {
        await api.delete(`/ts/admin/reminders/subscribers/${encodeURIComponent(user.username)}`);
      } else {
        await api.post("/ts/admin/reminders/subscribers", {
          username: user.username,
          emailOverride: null,
          active: true,
        });
      }
      fetchSubs();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to toggle", "error");
    }
  };

  const editOverrideEmail = async (user) => {
    const { value: email } = await Swal.fire({
      title: "Override email",
      input: "email",
      inputValue: user.email_effective || user.email || "",
      inputPlaceholder: "user@example.com",
      showCancelButton: true,
      confirmButtonText: "Save",
    });
    if (!email) return;
    try {
      await api.post("/ts/admin/reminders/subscribers", {
        username: user.username,
        emailOverride: email,
        active: true,
      });
      fetchSubs();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to save email", "error");
    }
  };

  const resetEmailOverride = async (user) => {
    try {
      await api.post("/ts/admin/reminders/subscribers", {
        username: user.username,
        emailOverride: null,
        active: true,
      });
      fetchSubs();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to reset email", "error");
    }
  };

  const deleteSub = async (username) => {
    const ok = await Swal.fire({
      icon: "warning",
      title: "Delete?",
      text: username,
      showCancelButton: true,
      confirmButtonText: L.delete,
    });
    if (!ok.isConfirmed) return;
    try {
      await api.delete(`/ts/admin/reminders/subscribers/${encodeURIComponent(username)}`);
      fetchSubs();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to delete subscriber", "error");
    }
  };

  const testSend = async (username) => {
    try {
      await api.post("/ts/admin/reminders/test-send", { username });
      Swal.fire("Done", "Test email sent", "success");
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to send test email", "error");
    }
  };

  const exportExcel = async () => {
    if (!df || !dt) return;
    try {
      const params = new URLSearchParams();
      params.set("date_from", df);
      params.set("date_to", dt);
      if (trendUsername.trim()) params.set("username", trendUsername.trim());
      const { data } = await api.get(`/ts/admin/export/excel?${params.toString()}`, {
        responseType: "blob",
      });
      const blob = new Blob([data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `timesheet_${df}_${dt}${trendUsername ? "_" + trendUsername.trim() : ""}.xlsx`;
      document.body.appendChild(a);
      a.click();
      URL.revokeObjectURL(url);
      a.remove();
    } catch (e) {
      Swal.fire("Oops", e?.response?.data?.error || "Failed to export excel", "error");
    }
  };

  /* =========================
   * Effects
   * ========================= */
  useEffect(() => {
    fetchDailySummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  useEffect(() => {
    fetchTrend();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // initial load for users + reminder subs
  useEffect(() => {
    fetchUsers();
    fetchSubs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* =========================
   * Helpers / Derived
   * ========================= */
  const filteredDaily = useMemo(() => {
    let list = [...dailyRows];
    if (qUser) {
      const s = qUser.toLowerCase();
      list = list.filter((r) => r.username?.toLowerCase().includes(s));
    }
    if (filterOn) {
      list = list.filter((r) => {
        const okMins = maxMinutes === "" ? true : (r.total_minutes || 0) <= Number(maxMinutes || 0);
        const okTodo = maxTodos === "" ? true : (r.todos_count || 0) <= Number(maxTodos || 0);
        return okMins && okTodo;
      });
    }
    if (filterOn) {
      list.sort((a, b) => {
        const aKey = (a.total_minutes || 0) + (a.todos_count || 0) * 10;
        const bKey = (b.total_minutes || 0) + (b.todos_count || 0) * 10;
        return aKey - bKey;
      });
    } else {
      list.sort((a, b) => (b.total_minutes || 0) - (a.total_minutes || 0));
    }
    return list;
  }, [dailyRows, qUser, maxMinutes, maxTodos, filterOn]);

  const maxTotalToday = useMemo(
    () => Math.max(...filteredDaily.map((x) => x.total_minutes || 0), 0),
    [filteredDaily]
  );

  // ====== CHART: Daily Overall ======
  const dailyChartData = useMemo(() => {
    const labels = filteredDaily.map((r) => r.username);
    const totals = filteredDaily.map((r) => r.total_minutes || 0);
    const nets = filteredDaily.map((r) => r.net_minutes || 0);

    const primary = "rgba(13,110,253,0.7)";
    const green = "rgba(32,201,151,0.7)";
    return {
      labels,
      datasets: [
        { label: L.total, data: totals, backgroundColor: primary, borderColor: "rgba(13,110,253,1)", borderWidth: 1 },
        { label: L.net, data: nets, backgroundColor: green, borderColor: "rgba(32,201,151,1)", borderWidth: 1 },
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredDaily, lang]);

  const commonBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "top" },
      tooltip: { mode: "index", intersect: false },
    },
    scales: {
      x: { stacked: false, ticks: { autoSkip: true, maxRotation: 0, minRotation: 0 } },
      y: { beginAtZero: true, title: { display: true, text: L.total } },
    },
  };

  // ====== CHART: Trend ======
  const trendChartData = useMemo(() => {
    const labels = trendRows.map((r) => r.label);
    const totals = trendRows.map((r) => r.total_minutes || 0);
    const nets = trendRows.map((r) => r.net_minutes || 0);
    const purple = "rgba(111,66,193,0.7)";
    const cyan = "rgba(13,202,240,0.7)";
    return {
      labels,
      datasets: [
        { label: L.total, data: totals, backgroundColor: purple, borderColor: "rgba(111,66,193,1)", borderWidth: 1 },
        { label: L.net, data: nets, backgroundColor: cyan, borderColor: "rgba(13,202,240,1)", borderWidth: 1 },
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trendRows, lang]);

  /* =========================
   * UI
   * ========================= */
  return (
    <div className="container py-4" style={{ maxWidth: 1280 }}>
      {/* Header */}
      <header className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-3">
        <h4 className="m-0">{L.title}</h4>
        <div className="d-flex align-items-center gap-2">
          <label className="form-label m-0">{L.date}</label>
          <input
            type="date"
            className="form-control"
            style={{ width: 180 }}
            value={date}
            max={today()}
            onChange={(e) => setDate(e.target.value)}
          />
          <button className="btn btn-outline-secondary" onClick={fetchDailySummary} disabled={dailyLoading}>
            {L.refresh}
          </button>
          <div className="vr mx-2" />
          <label className="form-label m-0">{L.lang}</label>
          <button className="btn btn-outline-secondary" onClick={() => setLang((l) => (l === "th" ? "en" : "th"))}>
            {lang === "th" ? "TH" : "EN"}
          </button>
        </div>
      </header>

      {/* Section: Filters + Search */}
      <section className="mb-3">
        <div className="card">
          <div className="card-body d-flex flex-wrap gap-2 align-items-end">
            <div className="me-auto">
              <div className="form-label m-0">{L.filters}</div>
              <div className="d-flex gap-2">
                <div>
                  <label className="form-label">{L.maxMins}</label>
                  <input
                    type="number"
                    className="form-control"
                    placeholder="e.g. 120"
                    value={maxMinutes}
                    onChange={(e) => setMaxMinutes(e.target.value)}
                    min={0}
                    style={{ width: 140 }}
                  />
                </div>
                <div>
                  <label className="form-label">{L.maxTodos}</label>
                  <input
                    type="number"
                    className="form-control"
                    placeholder="e.g. 2"
                    value={maxTodos}
                    onChange={(e) => setMaxTodos(e.target.value)}
                    min={0}
                    style={{ width: 120 }}
                  />
                </div>
                <div className="form-check align-self-end mb-2">
                  <input
                    id="toggleFilter"
                    className="form-check-input"
                    type="checkbox"
                    checked={filterOn}
                    onChange={() => setFilterOn((v) => !v)}
                  />
                  <label className="form-check-label ms-1" htmlFor="toggleFilter">{L.apply}</label>
                </div>
                <button className="btn btn-outline-secondary align-self-end mb-2" onClick={() => { setMaxMinutes(""); setMaxTodos(""); setFilterOn(false); }}>
                  {L.clear}
                </button>
              </div>
            </div>

            <div>
              <label className="form-label">{L.searchUser}</label>
              <input
                className="form-control"
                style={{ width: 240 }}
                placeholder={L.searchUser}
                value={qUser}
                onChange={(e) => setQUser(e.target.value)}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section: KPI + Cards */}
      <section className="mb-4">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h6 className="m-0">{L.dailySummaryTitle}</h6>
          <div className="d-flex gap-2">
            <button className="btn btn-outline-secondary" onClick={fetchDailySummary} disabled={dailyLoading}>
              {L.refresh}
            </button>
          </div>
        </div>

        {dailyLoading ? (
          <div className="card"><div className="card-body text-center text-muted">{L.loading}</div></div>
        ) : filteredDaily.length === 0 ? (
          <div className="card"><div className="card-body text-center text-muted">{L.noData}</div></div>
        ) : (
          <>
            {/* KPI row */}
            <div className="row g-3 mb-2">
              <div className="col-12 col-sm-6 col-lg-3">
                <div className="card h-100">
                  <div className="card-body">
                    <div className="text-muted small">{L.today}</div>
                    <div className="fw-semibold mb-1">{dayjs(date).locale(lang).format("DD MMM YYYY")}</div>
                    <div className="text-muted small">Active users</div>
                    <div className="display-6">{overallDaily?.active_users ?? filteredDaily.length}</div>
                  </div>
                </div>
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <div className="card h-100">
                  <div className="card-body">
                    <div className="text-muted small">{L.total}</div>
                    <div className="display-6">
                      {overallDaily?.total_minutes_sum ?? filteredDaily.reduce((s, r) => s + (r.total_minutes || 0), 0)}
                    </div>
                    <div className="text-muted">{L.totalH}: {fmtH((overallDaily?.total_minutes_sum ?? 0), STR[lang].hrs)}</div>
                  </div>
                </div>
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <div className="card h-100">
                  <div className="card-body">
                    <div className="text-muted small">{L.todos}</div>
                    <div className="display-6">
                      {overallDaily?.todos_sum ?? filteredDaily.reduce((s, r) => s + (r.todos_count || 0), 0)}
                    </div>
                  </div>
                </div>
              </div>

              {/* กราฟ bar รวมวันนี้ */}
              <div className="col-12 col-lg-12">
                <div className="card h-100">
                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <div className="fw-semibold">{L.chart}: {L.today}</div>
                      <div className="text-muted small">{L.total} / {L.net}</div>
                    </div>
                    <div style={{ height: 320 }}>
                      <Bar ref={dailyChartRef} data={dailyChartData} options={commonBarOptions} />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Cards grid */}
            <div className="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-3">
              {filteredDaily.map((r) => (
                <UserCard
                  key={r.username}
                  lang={lang}
                  row={r}
                  maxTotal={maxTotalToday}
                  onOpenDetail={() => openUserDetail(lang, date, r.username)}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* Section: Trend (Weekly / Monthly) */}
      <section className="mb-4">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h6 className="m-0">{L.rangeSummaryTitle}</h6>
          <div className="d-flex flex-wrap gap-2 align-items-center">
            <label className="form-label m-0">{L.range}</label>
            <input type="date" className="form-control" style={{ width: 160 }} value={df} onChange={(e) => setDf(e.target.value)} />
            <span className="align-self-center">—</span>
            <input type="date" className="form-control" style={{ width: 160 }} value={dt} onChange={(e) => setDt(e.target.value)} />

            <label className="form-label m-0">{L.mode}</label>
            <select className="form-select" style={{ width: 160 }} value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="weekly">{L.weekly}</option>
              <option value="monthly">{L.monthly}</option>
            </select>

            <input
              className="form-control"
              style={{ width: 220 }}
              placeholder={L.pickUserOpt}
              value={trendUsername}
              onChange={(e) => setTrendUsername(e.target.value)}
            />

            <button className="btn btn-primary" onClick={fetchTrend} disabled={trendLoading}>{L.compute}</button>

            <div className="vr mx-2" />
            <div className="text-muted small me-1">{L.excelTitle}</div>
            <button className="btn btn-dark" onClick={exportExcel}>{L.exportExcel}</button>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            {trendLoading ? (
              <div className="text-center text-muted">{L.loading}</div>
            ) : trendRows.length === 0 ? (
              <div className="text-center text-muted">{L.noData}</div>
            ) : (
              <div style={{ height: 360 }}>
                <Bar ref={trendChartRef} data={trendChartData} options={commonBarOptions} />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section: Reminders 17:30 */}
      <section className="mb-5">
        <h6 className="mb-2">{L.reminders}</h6>

        <div className="card mb-3">
          <div className="card-body d-flex flex-wrap gap-2 align-items-end">
            <div className="me-auto">
              <label className="form-label">{L.searchUser}</label>
              <input
                className="form-control"
                style={{ width: 260 }}
                placeholder={L.searchUser}
                value={qUsers}
                onChange={(e) => setQUsers(e.target.value)}
              />
            </div>
            <button className="btn btn-outline-secondary" onClick={() => { fetchUsers(); fetchSubs(); }}>
              {L.refresh}
            </button>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            {usersLoading || subsLoading ? (
              <div className="text-center text-muted">{L.loading}</div>
            ) : usersWithReminder.length === 0 ? (
              <div className="text-center text-muted">{L.noData}</div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: 220 }}>{L.username}</th>
                      <th>Email (effective)</th>
                      <th style={{ width: 140 }}>{L.active}</th>
                      <th style={{ width: 260 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {usersWithReminder.map((u) => (
                      <tr key={u.username}>
                        <td>
                          <div className="fw-semibold">{u.username}</div>
                          <div className="text-muted small">{u.role}</div>
                        </td>
                        <td>
                          <div>{u.email_effective || <span className="text-muted">—</span>}</div>
                          {u.email_effective && u.email_effective !== u.email && (
                            <div className="text-muted small">
                              (override; default: {u.email || <span className="text-muted">—</span>})
                            </div>
                          )}
                          {!u.email_effective && u.email && (
                            <div className="text-muted small">(default: {u.email})</div>
                          )}
                        </td>
                        <td>
                          <div className="form-check form-switch">
                            <input
                              className="form-check-input"
                              type="checkbox"
                              checked={!!u.active}
                              onChange={() => toggleActive(u)}
                            />
                          </div>
                        </td>
                        <td className="text-end">
                          <div className="btn-group">
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => editOverrideEmail(u)}
                            >
                              แก้ไขอีเมล
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => resetEmailOverride(u)}
                              disabled={!u.active && !subsMap[u.username]}
                              title="ใช้ email จาก users (ลบ override)"
                            >
                              ใช้อีเมลจาก users
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => testSend(u.username)}
                              disabled={!u.active}
                            >
                              {L.testSend}
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => deleteSub(u.username)}
                              disabled={!subsMap[u.username]}
                            >
                              {L.delete}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* quick upsert form (optional) */}
        <div className="card mt-3">
          <form onSubmit={upsertSub}>
            <div className="card-body row g-3 align-items-end">
              <div className="col-12 col-sm-4">
                <label className="form-label">{L.username}</label>
                <input
                  className="form-control"
                  value={subForm.username}
                  onChange={(e) => setSubForm((s) => ({ ...s, username: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12 col-sm-5">
                <label className="form-label">{L.emailOverride}</label>
                <input
                  className="form-control"
                  type="email"
                  value={subForm.emailOverride}
                  onChange={(e) => setSubForm((s) => ({ ...s, emailOverride: e.target.value }))}
                  placeholder="user@example.com"
                />
              </div>
              <div className="col-12 col-sm-2">
                <div className="form-check mt-4">
                  <input
                    id="subActive"
                    className="form-check-input"
                    type="checkbox"
                    checked={subForm.active}
                    onChange={() => setSubForm((s) => ({ ...s, active: !s.active }))}
                  />
                  <label className="form-check-label" htmlFor="subActive">{L.active}</label>
                </div>
              </div>
              <div className="col-12 col-sm-1 text-end">
                <button className="btn btn-primary" type="submit">{L.addUpdate}</button>
              </div>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}

/* =========================
 * Sub components
 * ========================= */
function UserCard({ lang, row, maxTotal, onOpenDetail }) {
  const total = row.total_minutes || 0;
  const net = row.net_minutes || 0;
  const diff = Math.max(total - net, 0);

  const pNet = toPct(net, maxTotal);
  const pDiff = toPct(diff, maxTotal);

  return (
    <div className="col">
      <div className="card h-100">
        <div className="card-body d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start mb-2">
            <div>
              <div className="fw-semibold">{row.username}</div>
              <div className="text-muted small">
                {STR[lang].total}: {total} ({fmtH(total, STR[lang].hrs)})
              </div>
            </div>
            <span className="badge text-bg-dark">
              {STR[lang].todos}: {row.todos_count ?? 0}
            </span>
          </div>

          {/* stacked progress: net (primary) + remainder (secondary) */}
          <div className="mb-2">
            <div className="progress" style={{ height: 14 }}>
              <div className="progress-bar" style={{ width: `${pNet}%` }} title={`Net: ${net}m`} />
              {diff > 0 && (
                <div className="progress-bar bg-secondary" style={{ width: `${pDiff}%` }} title={`Other: ${diff}m`} />
              )}
            </div>
            <div className="d-flex justify-content-between mt-1 text-muted small">
              <span>{STR[lang].chart}</span>
              <span>
                Net: <strong>{net}</strong>m
              </span>
            </div>
          </div>

          <div className="mt-auto text-end">
            <button className="btn btn-sm btn-outline-primary" onClick={onOpenDetail}>
              {STR[lang].details}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================
 * Helpers
 * ========================= */
async function openUserDetail(lang, date, username) {
  try {
    const { data: entries } = await api.get("/ts/admin/entries", { params: { username, date, live: 1 } });
    const html = `
      <div style="text-align:left;">
        <div class="table-responsive" style="max-height:55vh; overflow:auto; border:1px solid #eee;">
          <table class="table table-sm align-middle">
            <thead class="table-light">
              <tr>
                <th style="width:100px;">${STR[lang].start}</th>
                <th style="width:100px;">${STR[lang].end}</th>
                <th style="width:110px;">${STR[lang].duration}</th>
                <th>${STR[lang].desc}</th>
              </tr>
            </thead>
            <tbody>
              ${
                entries.length === 0
                  ? `<tr><td colspan="4" class="text-muted">${STR[lang].noData}</td></tr>`
                  : entries.map((e) => {
                      const running = !e.end_time;
                      const endTxt = running
                        ? `<span class="badge bg-warning text-dark">${STR[lang].running}</span>`
                        : dayjs(e.end_time).format("HH:mm");
                      const minutes = running ? (e.live_minutes || 0) : (e.duration_minutes || 0);
                      return `
                        <tr>
                          <td>${dayjs(e.start_time).format("HH:mm")}</td>
                          <td>${endTxt}</td>
                          <td>${(minutes / 60).toFixed(2)} ${STR[lang].hrs}</td>
                          <td>${(e.description || "").replace(/</g, "&lt;")}</td>
                        </tr>
                      `;
                    }).join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
    await Swal.fire({
      width: 900,
      title: `${STR[lang].details}: ${username} — ${dayjs(date).locale(lang).format("DD MMM YYYY")}`,
      html,
      confirmButtonText: "OK",
    });
  } catch (e) {
    Swal.fire("Oops", e?.response?.data?.error || "Failed to fetch entries", "error");
  }
}
