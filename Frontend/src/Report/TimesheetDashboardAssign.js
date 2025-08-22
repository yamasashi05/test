// src/pages/TimesheetDashboardAssign.jsx
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    Legend,
    ResponsiveContainer,
    LineChart,
    Line,
    CartesianGrid,
} from "recharts";
import "./TimesheetDashboardAssign.css"; // ⬅️ สไตล์หลักของหน้านี้ (อยู่ด้านล่าง)

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:3000";

// default api (ถ้า parent ไม่ส่ง api ที่มี interceptors มาให้)
const defaultApi = axios.create({
    baseURL: `${API_BASE}/api`,
    withCredentials: true,
});
defaultApi.interceptors.request.use((cfg) => {
    const t = localStorage.getItem("token");
    if (t) cfg.headers.Authorization = `Bearer ${t}`;
    return cfg;
});

export default function TimesheetDashboardAssign({ api: injectedApi }) {
    const api = injectedApi || defaultApi;

    const [dateFrom, setDateFrom] = useState(defaultMonthRange().from);
    const [dateTo, setDateTo] = useState(defaultMonthRange().to);
    const [granularity, setGranularity] = useState("month"); // day|week|month
    const [loading, setLoading] = useState(false);
    const [err, setErr] = useState("");
    const [data, setData] = useState(null);

    const fetchData = async () => {
        try {
            setLoading(true);
            setErr("");

            const df = normalizeDateISO(dateFrom);
            const dt = normalizeDateISO(dateTo);

            const res = await api.get("/assign/dashboard/summary", {
                params: { date_from: df, date_to: dt, granularity },
            });

            // กันกรณี API ตอบ HTML
            if (typeof res.data === "string" && res.data.trim().startsWith("<!DOCTYPE")) {
                throw new Error("Non-JSON response from server (HTML returned). Check API route/proxy.");
            }

            setData(res.data);
        } catch (e) {
            console.error(e);
            setErr(e?.message || "Failed to load");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dateFrom, dateTo, granularity]);

    // ====== Derived ======
    const totalHours = useMemo(() => secondsToHours(data?.totals?.total_seconds || 0), [data]);
    const status = data?.status || { done_count: 0, not_done_count: 0, in_progress_count: 0, total: 0 };
    const categories = data?.categories || [];

    const percentDone = pct(status.done_count, status.total);
    const percentInProg = pct(status.in_progress_count, status.total);

    const sumSeconds = categories.reduce((s, c) => s + (c.total_seconds || 0), 0);
    const categoriesWithShare = categories.map((c) => ({
        ...c,
        share_percent: pct(c.total_seconds, sumSeconds),
    }));

    const barData = categories.map((c) => ({
        name: c.category_name || `#${c.category_id}`,
        Done: c.done_tasks || 0,
        InProgress: c.in_progress_tasks || 0,
    }));

    const topDepartments = [...categories]
        .map((c) => ({
            ...c,
            completion: pct(c.done_tasks, c.total_tasks),
            hours: secondsToHours(c.total_seconds || 0),
        }))
        .sort((a, b) => {
            if (b.completion !== a.completion) return b.completion - a.completion;
            return (b.total_seconds || 0) - (a.total_seconds || 0);
        })
        .slice(0, 5);

    const ts = data?.timeseries || { granularity, points: [] };
    const tsChartData =
        ts.points?.map((p) => ({
            bucket: p.bucket,
            hours: secondsToHours(p.seconds || 0),
            DoneTasks: p.done_tasks || 0,
        })) || [];

    // ====== Quick helpers ======
    const setThisMonth = () => {
        const r = defaultMonthRange();
        setDateFrom(r.from);
        setDateTo(r.to);
    };
    const setThisWeek = () => {
        const d = new Date();
        const day = d.getDay(); // 0..6
        const diffToMon = (day + 6) % 7; // จันทร์เป็นวันแรก
        const monday = new Date(d); monday.setDate(d.getDate() - diffToMon);
        const sunday = new Date(monday); sunday.setDate(monday.getDate() + 6);
        setDateFrom(toYMD(monday));
        setDateTo(toYMD(sunday));
    };
    const setToday = () => {
        const t = toYMD(new Date());
        setDateFrom(t);
        setDateTo(t);
    };
    const totalSeconds = data?.totals?.total_seconds || 0;

    return (
        <section className="tda">
            {/* Header */}
            <div className="tda-header card border-0 shadow-sm overflow-hidden">
                <div className="card-body p-3 p-lg-4">
                    <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
                        <div>
                            <div className="d-flex align-items-center gap-2 mb-1">
                                <span className="tda-dot" />
                                <h5 className="mb-0 fw-semibold">Assignments — Analytics</h5>
                            </div>
                            <div className="text-muted small">
                                แสดงสรุปการทำงานจาก <strong>{dateFrom}</strong> ถึง <strong>{dateTo}</strong>
                            </div>
                        </div>

                        {/* Controls */}
                        <div className="tda-controls">
                            <div className="row g-2 align-items-end">
                                <div className="col-auto">
                                    <label className="form-label small mb-1 text-muted">From</label>
                                    <input
                                        type="date"
                                        className="form-control form-control-sm"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                    />
                                </div>
                                <div className="col-auto">
                                    <label className="form-label small mb-1 text-muted">To</label>
                                    <input
                                        type="date"
                                        className="form-control form-control-sm"
                                        value={dateTo}
                                        onChange={(e) => setDateTo(e.target.value)}
                                    />
                                </div>
                                <div className="col-auto">
                                    <label className="form-label small mb-1 text-muted d-block">Granularity</label>
                                    <div className="btn-group btn-group-sm" role="group" aria-label="Granularity">
                                        {["day", "week", "month"].map((g) => (
                                            <React.Fragment key={g}>
                                                <input
                                                    type="radio"
                                                    className="btn-check"
                                                    name="granularity"
                                                    id={`g-${g}`}
                                                    checked={granularity === g}
                                                    onChange={() => setGranularity(g)}
                                                />
                                                <label className={`btn btn-outline-primary`} htmlFor={`g-${g}`}>
                                                    {g}
                                                </label>
                                            </React.Fragment>
                                        ))}
                                    </div>
                                </div>
                                <div className="col-auto">
                                    <button className="btn btn-dark btn-sm" onClick={fetchData}>
                                        ↻ Refresh
                                    </button>
                                </div>
                            </div>

                            {/* Quick presets */}
                            <div className="mt-2 d-flex flex-wrap gap-1">
                                <span className="text-muted small me-1">Presets:</span>
                                <button className="btn btn-outline-secondary btn-xs tda-chip" onClick={setToday}>วันนี้</button>
                                <button className="btn btn-outline-secondary btn-xs tda-chip" onClick={setThisWeek}>สัปดาห์นี้</button>
                                <button className="btn btn-outline-secondary btn-xs tda-chip" onClick={setThisMonth}>เดือนนี้</button>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="tda-header-accent" />
            </div>

            {/* Alerts */}
            {err && (
                <div className="alert alert-danger d-flex align-items-center mt-3" role="alert">
                    <i className="bi bi-exclamation-triangle me-2" />
                    <div>{err}</div>
                </div>
            )}

            {/* Loading Skeleton */}
            {loading && (
                <div className="row g-3 mt-1">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <div className="col-12 col-md-6 col-xl-4" key={i}>
                            <div className="card border-0 shadow-sm">
                                <div className="card-body">
                                    <div className="skeleton h-20 w-60 mb-2" />
                                    <div className="skeleton h-12 w-30 mb-3" />
                                    <div className="skeleton h-8 w-100 rounded-pill" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Content */}
            {!loading && data && (
                <>
                    <div className="row g-3 mt-2">
                        {/* Card 1 */}
                        <div className="col-12 col-md-6 col-xl-4">
                            <Card
                                title="Total Hours (final_time_seconds)"
                                subtitle="Sum of final_time_seconds across assignments in range"
                                badge={`${percentDone.toFixed(1)}% Done`}
                            >
                                <div className="display-6 fw-semibold">
                                    {fmtHours(totalHours)} h{" "}
                                    <span className="text-muted" style={{ fontSize: 16 }}>
                                        ({secondsToHM(totalSeconds)})  {/* เช่น 4 ชม. 46 นาที */}
                                    </span>
                                </div>                <Progress value={clamp(percentDone)} srLabel={`Completed ${percentDone.toFixed(1)} percent`} />
                            </Card>
                        </div>

                        {/* Card 2 */}
                        <div className="col-12 col-md-6 col-xl-4">
                            <Card title="Status — Done vs Not Done">
                                <KPIs
                                    items={[
                                        { label: "Done", value: status.done_count },
                                        { label: "Not Done", value: status.not_done_count },
                                        { label: "Total", value: status.total },
                                    ]}
                                />
                                <div className="mt-2">
                                    <Progress value={clamp(percentDone)} label={`${percentDone.toFixed(1)}% Completed`} />
                                </div>
                            </Card>
                        </div>

                        {/* Card 3 */}
                        <div className="col-12 col-md-6 col-xl-4">
                            <Card title="Status — In Progress vs Others">
                                <KPIs
                                    items={[
                                        { label: "In Progress", value: status.in_progress_count },
                                        { label: "Other", value: status.total - status.in_progress_count },
                                    ]}
                                />
                                <div className="mt-2">
                                    <Progress value={clamp(percentInProg)} label={`${percentInProg.toFixed(1)}% In Progress`} />
                                </div>
                            </Card>
                        </div>

                        {/* Card 4 */}
                        <div className="col-12 col-md-6 col-xl-4">
                            <Card title="Hours by Category (final_time_seconds)">
                                <div className="tda-scroll-area pe-1">
                                    <ul className="list-unstyled mb-0">
                                        {categoriesWithShare.slice(0, 8).map((c) => (
                                            <li key={c.category_id} className="py-2 d-flex justify-content-between align-items-start">
                                                <div className="pe-2">
                                                    <div className="fw-semibold small text-truncate">
                                                        {c.category_name || `Category #${c.category_id ?? "(null)"}`}
                                                    </div>
                                                    <div className="text-muted xxs">
                                                        Tasks: {c.total_tasks} • Done: {c.done_tasks} • InProg: {c.in_progress_tasks}
                                                    </div>
                                                </div>
                                                <div className="text-end">
                                                    <div className="small fw-semibold tda-number">{fmtHours(secondsToHours(c.total_seconds))} h</div>
                                                    <span className="badge rounded-pill bg-light text-dark">{c.share_percent.toFixed(1)}%</span>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </Card>
                        </div>

                        {/* Card 5 */}
                        <div className="col-12 col-md-6 col-xl-4">
                            <Card title="Category Share (≈ 100%)">
                                <div className="tda-scroll-area pe-1">
                                    {categoriesWithShare.map((c) => (
                                        <div key={c.category_id} className="mb-2">
                                            <div className="d-flex justify-content-between small">
                                                <span className="text-truncate pe-2">
                                                    {c.category_name || `Category #${c.category_id ?? "(null)"}`}
                                                </span>
                                                <span className="text-muted tda-number">{c.share_percent.toFixed(1)}%</span>
                                            </div>
                                            <Progress value={clamp(c.share_percent)} />
                                        </div>
                                    ))}
                                </div>
                            </Card>
                        </div>

                        {/* Card 6 */}
                        <div className="col-12 col-md-6 col-xl-4">
                            <Card title="Tasks by Category — Completion %">
                                <div className="tda-scroll-area pe-1">
                                    {categories.map((c) => {
                                        const completion = pct(c.done_tasks, c.total_tasks);
                                        return (
                                            <div key={c.category_id} className="mb-2">
                                                <div className="d-flex justify-content-between small">
                                                    <span className="text-truncate pe-2">
                                                        {c.category_name || `Category #${c.category_id ?? "(null)"}`}
                                                    </span>
                                                    <span className="text-muted tda-number">
                                                        {c.done_tasks}/{c.total_tasks} ({completion.toFixed(1)}%)
                                                    </span>
                                                </div>
                                                <Progress value={clamp(completion)} />
                                            </div>
                                        );
                                    })}
                                </div>
                            </Card>
                        </div>

                        {/* Card 7: Chart stacked bar (ชมพูอ่อน vs ฟ้าอ่อน) */}
                        <div className="col-12 col-xl-8">
                            <Card title="Done vs In Progress by Category" bodyClass="p-0">
                                <div style={{ height: 340 }} className="p-3 pt-2">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={barData} layout="vertical" margin={{ left: 12, right: 12, top: 8, bottom: 8 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="var(--tda-grid)" />
                                            <XAxis type="number" allowDecimals={false} />
                                            <YAxis type="category" dataKey="name" width={160} />
                                            <Tooltip
                                                contentStyle={{
                                                    borderRadius: 12,
                                                    border: "1px solid var(--tda-border)",
                                                    background: "var(--tda-card)",
                                                }}
                                            />
                                            <Legend />
                                            <Bar name="Done (ชมพูอ่อน)" dataKey="Done" stackId="a" fill="var(--tda-done)" />
                                            <Bar name="In Progress (ฟ้าอ่อน)" dataKey="InProgress" stackId="a" fill="var(--tda-inprog)" />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </Card>
                        </div>

                        {/* Card 8 */}
                        <div className="col-12 col-xl-4">
                            <Card title="Top Performing Departments (by % completion)">
                                <ol className="mb-0 ps-3">
                                    {topDepartments.map((c, i) => (
                                        <li key={i} className="mb-1 small">
                                            <span className="fw-semibold">
                                                {c.category_name || `Category #${c.category_id ?? "(null)"}`}
                                            </span>{" "}
                                            <span className="text-muted">
                                                — {c.done_tasks}/{c.total_tasks} ({pct(c.done_tasks, c.total_tasks).toFixed(1)}%) ·{" "}
                                                <span className="tda-number">{fmtHours(c.hours)} h</span>
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            </Card>
                        </div>
                    </div>

                    {/* Timeseries */}
                    <Card
                        className="mt-3"
                        title={`Timeseries (${ts.granularity || granularity}) — Hours (final_time_seconds)`}
                        bodyClass="p-0"
                    >
                        <div style={{ height: 340 }} className="p-3 pt-2">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={tsChartData} margin={{ left: 12, right: 12, top: 8, bottom: 8 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="var(--tda-grid)" />
                                    <XAxis dataKey="bucket" />
                                    <YAxis />
                                    <Tooltip
                                        contentStyle={{
                                            borderRadius: 12,
                                            border: "1px solid var(--tda-border)",
                                            background: "var(--tda-card)",
                                        }}
                                    />
                                    <Legend />
                                    <Line name="Hours" dataKey="hours" dot={false} stroke="var(--tda-accent)" strokeWidth={2.5} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </Card>
                </>
            )}
        </section>
    );
}
// ===== Helpers (เพิ่ม) =====
function hoursToHM(hours, { withSeconds = false, pad = true } = {}) {
    const totalSec = Math.round(Number(hours || 0) * 3600);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const MM = pad ? String(m).padStart(2, "0") : m;
    if (withSeconds) {
        const SS = pad ? String(s).padStart(2, "0") : s;
        return `${h}:${MM}:${SS} h`;
    }
    return `${h}:${MM} h`;                // เช่น 4:46 h
}

function secondsToHM(seconds, { withText = true } = {}) {
    const totalSec = Math.round(Number(seconds || 0));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (withText) return `${h} ชม. ${m} นาที${s ? ` ${s} วิ` : ""}`;
    return `${h}:${String(m).padStart(2, "0")} h`;
}

/* ================= UI Helpers ================= */
function Card({ title, subtitle, badge, children, className = "", bodyClass = "" }) {
    return (
        <div className={`card border-0 shadow-sm tda-card ${className}`}>
            {(title || badge) && (
                <div className="card-header bg-white border-0 d-flex justify-content-between align-items-start">
                    <div>
                        <h6 className="mb-0 fw-semibold">{title}</h6>
                        {subtitle && <div className="text-muted xxs mt-1">{subtitle}</div>}
                    </div>
                    {badge && <span className="badge bg-primary-subtle text-primary fw-semibold">{badge}</span>}
                </div>
            )}
            <div className={`card-body ${bodyClass}`}>{children}</div>
        </div>
    );
}

function Progress({ value, label, srLabel }) {
    const v = clamp(value);
    return (
        <div>
            <div
                className="progress tda-progress"
                role="progressbar"
                aria-label={srLabel || label || "progress"}
                aria-valuenow={v}
                aria-valuemin="0"
                aria-valuemax="100"
            >
                <div className="progress-bar" style={{ width: `${v}%` }} />
            </div>
            {label && <div className="text-muted xxs mt-1">{label}</div>}
        </div>
    );
}

function KPIs({ items }) {
    return (
        <div className="row g-2 mt-1">
            {items.map((it, idx) => (
                <div key={idx} className="col-4">
                    <div className="tda-kpi border rounded-3 p-2 text-center">
                        <div className="text-uppercase text-muted xxs">{it.label}</div>
                        <div className="fs-4 fw-bold tda-number">{fmtNumber(it.value)}</div>
                    </div>
                </div>
            ))}
        </div>
    );
}

/* ================= Utils ================= */
function defaultMonthRange() {
    const d = new Date();
    const y = d.getFullYear();
    const m = d.getMonth();
    const first = new Date(y, m, 1);
    const last = new Date(y, m + 1, 0);
    return { from: toYMD(first), to: toYMD(last) };
}
function toYMD(dt) {
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}
function secondsToHours(s) {
    return Number(s || 0) / 3600;
}
function normalizeDateISO(s) {
    if (!s) return s;
    const str = String(s);
    if (str.includes("-")) {
        const parts = str.split("-");
        if (parts.length === 3) {
            const [y, m, d] = parts;
            if (y && m && d && y.length === 4) {
                return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            }
        }
    }
    if (str.includes("/")) {
        const parts = str.split("/");
        if (parts.length === 3) {
            const [dd, mm, yyyy] = parts;
            if (yyyy && mm && dd) {
                return `${String(yyyy).padStart(4, "0")}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
            }
        }
    }
    return str;
}
function fmtHours(h) {
    return (Math.round(h * 100) / 100).toLocaleString();
}
function fmtNumber(n) {
    return Number(n || 0).toLocaleString();
}
function pct(a, b) {
    const x = Number(a || 0);
    const y = Number(b || 0);
    if (!y) return 0;
    return (x * 100) / y;
}
function clamp(n) {
    const x = Number(n || 0);
    if (x < 0) return 0;
    if (x > 100) return 100;
    return x;
}
