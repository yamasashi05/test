/**
 * AiAnalyzeExcel.js
 * ───────────────────────────────────────────────────────────────
 * ระบบ Office Accounting v2 — ออกแบบใหม่ทั้งหมด
 * เชื่อมต่อ real backend API ทุก endpoint
 *
 * Routes ที่ใช้:
 *   GET/POST  /api/files, /api/files/:id, /api/files/:id/sheets
 *   GET/PUT   /api/lead-group-review-queue
 *   POST      /api/n8n/process-sheet, /api/n8n/note-balancesheet
 *   GET       /api/financial/summary/:fileId
 *   GET/POST  /api/notes/:fileId, /api/notes/:fileId/:noteId
 *   GET/POST  /api/document-cover/:fileId, /api/document-cover/:fileId/company-list
 *   GET       /api/adj/files/:fileId/recompute-lead
 * ───────────────────────────────────────────────────────────────
 */

import React, {
  useState, useEffect, useRef, useCallback, useMemo, memo,
} from "react";
import axios from "axios";

// ─── API ──────────────────────────────────────────────────────
const API = axios.create({
  baseURL: `${process.env.REACT_APP_API_URL || ""}/api`,
});

API.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("token");

  if (token) {
    cfg.headers["x-auth-token"] = token;
    cfg.headers["Authorization"] = `Bearer ${token}`;
  }

  return cfg;
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;

    if (status === 401 || status === 403) {
      console.error("Auth error:", error?.response?.data || error.message);

      localStorage.removeItem("token");
      localStorage.removeItem("username");

      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  }
);

// ─── Design Tokens (ซิงค์กับ office-accounting-v2) ────────────
const T = {
  navy: "#0d1b2a", navyLight: "#1a2d42",
  navyBorder: "rgba(255,255,255,0.07)",
  gold: "#e8a838", goldLight: "rgba(232,168,56,0.15)",
  blue: "#2563eb", blueLight: "#eff6ff", blueHover: "#1d4ed8",
  blueSoft: "#6e8fff", blueSoftLight: "#edf3ff", blueSoftBorder: "#d9e5ff",
  green: "#059669", greenLight: "#ecfdf5",
  mint: "#57b894", mintLight: "#e5f7ef",
  red: "#e11d48", redLight: "#fff1f2",
  rose: "#dd6b7f", roseLight: "#fde8ee",
  amber: "#d97706", amberLight: "#fffbeb",
  peachLight: "#fff1d8", cyanLight: "#e3f2ff",
  purple: "#7c3aed", purpleLight: "#f5f3ff",
  bg: "#f0f2f5", bgSoft: "#f7faff", surface: "#ffffff",
  border: "#e2e8f0",
  text: "#0f172a", textSub: "#64748b", textMuted: "#94a3b8",
  font: "'Sarabun','Prompt',sans-serif",
  mono: "'JetBrains Mono','Fira Code',monospace",
  shadow: "0 1px 3px rgba(0,0,0,0.07)",
  shadowMd: "0 4px 16px rgba(0,0,0,0.08)",
  shadowLg: "0 12px 40px rgba(0,0,0,0.12)",
  shadowSoft: "0 10px 30px rgba(94,129,255,0.12)",
  r: "10px", rLg: "14px", rXl: "20px",
};

// ─── Helpers ───────────────────────────────────────────────────
const fmt = (n) =>
  n == null || n === 0 ? "–"
  : Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const pctBadge = (cur, prev) => {
  if (!prev || prev === 0) return null;
  const v = ((cur - prev) / Math.abs(prev)) * 100;
  const up = v >= 0;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 2, fontSize: 11, fontWeight: 700,
      padding: "2px 7px", borderRadius: 20,
      color: up ? T.green : T.red,
      background: up ? T.greenLight : T.redLight,
    }}>
      {up ? "↑" : "↓"} {Math.abs(v).toFixed(1)}%
    </span>
  );
};

const fmtDate = (s) => {
  if (!s) return "–";
  try {
    const d = new Date(s);
    return d.toLocaleDateString("th-TH", { day: "2-digit", month: "short", year: "numeric" });
  } catch { return s; }
};

const STATUS_COLORS = {
  pending:  { bg: T.amberLight,  text: T.amber,  label: "รอตรวจ" },
  edited:   { bg: T.blueLight,   text: T.blue,   label: "แก้ไขแล้ว" },
  approved: { bg: T.greenLight,  text: T.green,  label: "อนุมัติ" },
  correct:  { bg: T.greenLight,  text: T.green,  label: "ถูกต้อง" },
  rejected: { bg: T.redLight,    text: T.red,    label: "ปฏิเสธ" },
};

// ─── Shared UI Components ──────────────────────────────────────
const Card = ({ children, style = {} }) => (
  <div style={{ background: T.surface, borderRadius: T.rLg, border: `1px solid ${T.border}`, boxShadow: T.shadow, ...style }}>
    {children}
  </div>
);

const PageHeader = ({ title, subtitle, badge, actions }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: T.text, letterSpacing: -0.5 }}>{title}</h1>
        {badge && <span style={{ fontSize: 11, fontWeight: 700, background: T.blueLight, color: T.blue, padding: "2px 10px", borderRadius: 20 }}>{badge}</span>}
      </div>
      <p style={{ margin: "3px 0 0", color: T.textSub, fontSize: 13 }}>{subtitle}</p>
    </div>
    <div style={{ display: "flex", gap: 8 }}>{actions}</div>
  </div>
);

const Btn = ({ children, variant = "default", onClick, disabled, size, style: sx = {} }) => {
  const styles = {
    default: { bg: T.surface, color: T.text, border: `1px solid ${T.border}`, shadow: "none" },
    primary: { bg: T.blue, color: "#fff", border: "none", shadow: "0 2px 8px rgba(37,99,235,0.3)" },
    success: { bg: T.green, color: "#fff", border: "none", shadow: "none" },
    danger:  { bg: T.redLight, color: T.red, border: `1px solid ${T.red}`, shadow: "none" },
    ghost:   { bg: "transparent", color: T.blue, border: `1px solid ${T.blue}`, shadow: "none" },
  };
  const s = styles[variant] || styles.default;
  const pad = size === "sm" ? "5px 12px" : "8px 18px";
  const fs  = size === "sm" ? 12 : 13;
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: pad, borderRadius: T.r, fontSize: fs, cursor: disabled ? "not-allowed" : "pointer",
      border: s.border, fontFamily: T.font, fontWeight: 600,
      display: "inline-flex", alignItems: "center", gap: 6,
      background: s.bg, color: s.color, opacity: disabled ? 0.6 : 1,
      boxShadow: s.shadow, transition: "all 0.15s", ...sx,
    }}
      onMouseEnter={(e) => { if (!disabled && variant === "primary") e.currentTarget.style.background = T.blueHover; }}
      onMouseLeave={(e) => { if (!disabled && variant === "primary") e.currentTarget.style.background = T.blue; }}
    >{children}</button>
  );
};

const StatusBadge = ({ status }) => {
  const c = STATUS_COLORS[status] || { bg: T.bg, text: T.textSub, label: status };
  return (
    <span style={{ background: c.bg, color: c.text, fontSize: 11, fontWeight: 700, padding: "2px 9px", borderRadius: 20 }}>
      {c.label}
    </span>
  );
};

const Th = ({ children, right }) => (
  <th style={{ padding: "9px 14px", background: T.bg, color: T.textSub, fontWeight: 700, fontSize: 11, textAlign: right ? "right" : "left", borderBottom: `1.5px solid ${T.border}`, whiteSpace: "nowrap" }}>{children}</th>
);

const Spinner = ({ size = 24 }) => (
  <div style={{
    width: size, height: size, border: `3px solid ${T.border}`, borderTopColor: T.blue,
    borderRadius: "50%", animation: "spin 0.8s linear infinite", flexShrink: 0,
  }} />
);

const Empty = ({ icon = "📋", title, desc }) => (
  <div style={{ textAlign: "center", padding: "60px 24px", color: T.textMuted }}>
    <div style={{ fontSize: 48, marginBottom: 12 }}>{icon}</div>
    <div style={{ fontSize: 15, fontWeight: 700, color: T.textSub, marginBottom: 6 }}>{title}</div>
    {desc && <div style={{ fontSize: 13 }}>{desc}</div>}
  </div>
);

const Alert = ({ type = "info", children }) => {
  const c = { info: { bg: T.blueLight, color: T.blue, border: "#bfdbfe" }, success: { bg: T.greenLight, color: T.green, border: "#6ee7b7" }, warning: { bg: T.amberLight, color: T.amber, border: "#fcd34d" }, error: { bg: T.redLight, color: T.red, border: "#fca5a5" } }[type];
  return (
    <div style={{ padding: "10px 14px", borderRadius: T.r, background: c.bg, color: c.color, border: `1px solid ${c.border}`, fontSize: 13, fontWeight: 600 }}>
      {children}
    </div>
  );
};

const ConfidenceDot = ({ val }) => {
  const v = Number(val || 0);
  const color = v >= 0.8 ? T.green : v >= 0.5 ? T.amber : T.red;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600, color }}>
      <span style={{ width: 8, height: 8, background: color, borderRadius: "50%", display: "inline-block" }} />
      {(v * 100).toFixed(0)}%
    </span>
  );
};

// ─── Sidebar ───────────────────────────────────────────────────
const MENU = [
  { key: "dashboard",   icon: "⊞",  label: "แดชบอร์ด" },
  { key: "companies",   icon: "🏢", label: "บริษัทลูกค้า" },
  { key: "files",       icon: "📋", label: "จัดการไฟล์ Excel" },
  { key: "queue",       icon: "🤖", label: "AI จัดกลุ่มบัญชี" },
  { key: "financial",   icon: "⚖",  label: "งบการเงิน" },
  { key: "notes",       icon: "📝", label: "หมายเหตุประกอบงบ" },
  { key: "settings",    icon: "⚙",  label: "ตั้งค่า" },
];

const Sidebar = memo(({ page, setPage, collapsed, setCollapsed }) => (
  <div style={{
    width: collapsed ? 62 : 228, minWidth: collapsed ? 62 : 228,
    background: "linear-gradient(180deg, #f8fbff 0%, #eef4ff 100%)", display: "flex", flexDirection: "column",
    height: "100vh", position: "sticky", top: 0,
    transition: "width 0.25s ease, min-width 0.25s ease",
    overflow: "hidden", borderRight: `1px solid ${T.blueSoftBorder}`,
    boxShadow: "inset -1px 0 0 rgba(110,143,255,0.06)",
  }}>
    {/* Logo */}
    <div style={{ padding: collapsed ? "18px 13px" : "18px 20px", borderBottom: `1px solid ${T.blueSoftBorder}`, display: "flex", alignItems: "center", gap: 12, background: "rgba(255,255,255,0.78)" }}>
      <div style={{ width: 40, height: 40, background: "linear-gradient(135deg, #ffcc68 0%, #f0a52b 100%)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#132033", fontSize: 16, flexShrink: 0, boxShadow: "0 8px 18px rgba(240,165,43,0.22)" }}>OA</div>
      {!collapsed && (
        <div>
          <div style={{ color: "#1e2c45", fontWeight: 800, fontSize: 13, whiteSpace: "nowrap" }}>Office Accounting</div>
          <div style={{ color: "#5b72d6", fontSize: 9, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginTop: 1 }}>Financial Suite v2</div>
        </div>
      )}
    </div>
    {/* Nav */}
    <nav style={{ flex: 1, paddingTop: 10, paddingBottom: 10 }}>
      {MENU.map((m) => {
        const active = page === m.key;
        return (
          <button key={m.key} onClick={() => setPage(m.key)} title={collapsed ? m.label : ""}
            style={{
              width: "100%", padding: collapsed ? "11px 0" : "10px 18px",
              display: "flex", alignItems: "center", gap: 12, cursor: "pointer",
              background: active ? "linear-gradient(90deg, #6d95ff 0%, #4f6df2 100%)" : "transparent",
              border: "none", borderLeft: active ? "3px solid #bfd0ff" : "3px solid transparent",
              color: active ? "#fff" : "#5f6f89",
              fontWeight: active ? 700 : 600, fontSize: 13, fontFamily: T.font,
              justifyContent: collapsed ? "center" : "flex-start",
              transition: "all 0.15s",
              boxShadow: active ? "0 10px 22px rgba(79,109,242,0.18)" : "none",
              margin: collapsed ? "0 8px 8px" : "0 10px 8px",
              borderRadius: collapsed ? 14 : 16,
            }}
            onMouseEnter={(e) => {
              if (!active) {
                e.currentTarget.style.color = "#2f4a80";
                e.currentTarget.style.background = "rgba(109,149,255,0.10)";
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                e.currentTarget.style.color = "#5f6f89";
                e.currentTarget.style.background = "transparent";
              }
            }}
          >
            <span style={{ fontSize: 17, flexShrink: 0 }}>{m.icon}</span>
            {!collapsed && <span style={{ whiteSpace: "nowrap" }}>{m.label}</span>}
          </button>
        );
      })}
    </nav>
    {/* Collapse toggle */}
    <button onClick={() => setCollapsed(!collapsed)} style={{
      padding: "12px 20px", borderTop: `1px solid ${T.blueSoftBorder}`, background: "rgba(255,255,255,0.78)",
      border: "none", cursor: "pointer", color: "#6f7f9d", fontSize: 12,
      display: "flex", alignItems: "center", gap: 8, fontFamily: T.font, width: "100%",
      justifyContent: collapsed ? "center" : "flex-start",
    }}>
      <span style={{ fontSize: 14 }}>{collapsed ? "▶" : "◀"}</span>
      {!collapsed && "ย่อเมนู"}
    </button>
  </div>
));

// ══════════════════════════════════════════════════════════════
// PAGE: Dashboard
// ══════════════════════════════════════════════════════════════
function Dashboard({ setPage }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      API.get("/files?limit=1"),
      API.get("/lead-group-review-queue?status=pending&limit=1"),
      API.get("/document-cover/1/company-list"),
    ]).then(([files, queue, companies]) => {
      setStats({
        files: files.value?.data?.total || files.value?.data?.data?.length || 0,
        pending: queue.value?.data?.total || 0,
        companies: companies.value?.data?.data?.length || companies.value?.data?.length || 0,
      });
    }).finally(() => setLoading(false));
  }, []);

  const cards = [
    { label: "ไฟล์งบทดลอง", value: stats?.files, icon: "📋", color: T.blue, bg: T.blueLight, link: "files" },
    { label: "บริษัทลูกค้า", value: stats?.companies, icon: "🏢", color: T.green, bg: T.greenLight, link: "companies" },
    { label: "รอ AI ตรวจสอบ", value: stats?.pending, icon: "⏳", color: T.amber, bg: T.amberLight, link: "queue" },
    { label: "ออกงบการเงิน", value: "→", icon: "⚖", color: T.purple, bg: T.purpleLight, link: "financial" },
  ];

  const steps = [
    { n: 1, title: "อัปโหลดไฟล์งบทดลอง (.xlsx)", desc: "ไปที่ 'จัดการไฟล์ Excel' แล้วอัปโหลดไฟล์ Input", icon: "📤" },
    { n: 2, title: "AI จัดกลุ่มบัญชีอัตโนมัติ", desc: "กดส่ง AI วิเคราะห์ชีท Lead → ระบบจัด group_code และ Approve อัตโนมัติ", icon: "🤖" },
    { n: 3, title: "ตรวจสอบรายการที่ AI ไม่แน่ใจ", desc: "ไปที่ 'AI จัดกลุ่มบัญชี' เพื่อ approve/reject เฉพาะรายการที่ confidence ต่ำ", icon: "✅" },
    { n: 4, title: "ดูงบการเงิน", desc: "ระบบ Sum Lead และสร้างงบฐานะการเงิน + งบกำไรขาดทุนอัตโนมัติ", icon: "📊" },
    { n: 5, title: "AI ออกหมายเหตุประกอบงบ", desc: "กดปุ่ม 'สร้างด้วย AI' ในหน้าหมายเหตุฯ เพื่อให้ AI เขียนหมายเหตุ", icon: "📝" },
  ];

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="แดชบอร์ด" subtitle="Office Accounting v2 — ระบบจัดทำงบการเงินอัจฉริยะ" />

      {/* Stat cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 28 }}>
        {cards.map((c) => (
          <Card key={c.label} style={{ padding: "20px 22px", cursor: "pointer", transition: "transform 0.15s, box-shadow 0.15s" }}
            onClick={() => c.link && setPage(c.link)}
            onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = T.shadowMd; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = T.shadow; }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <div style={{ width: 44, height: 44, background: c.bg, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>{c.icon}</div>
              <span style={{ fontSize: 10, color: c.color, background: c.bg, padding: "3px 8px", borderRadius: 20, fontWeight: 700 }}>ระบบ</span>
            </div>
            <div style={{ fontSize: 26, fontWeight: 900, color: T.text, lineHeight: 1, fontFamily: T.mono }}>
              {loading ? <Spinner size={20} /> : c.value ?? "–"}
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: T.text, marginTop: 2 }}>{c.label}</div>
          </Card>
        ))}
      </div>

      {/* Workflow steps */}
      <Card style={{ padding: "24px 28px" }}>
        <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 20, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ width: 28, height: 28, background: T.navy, color: T.gold, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>🗺</span>
          ขั้นตอนการใช้งาน
        </div>
        <div style={{ display: "flex", gap: 0 }}>
          {steps.map((s, i) => (
            <div key={s.n} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
              {i < steps.length - 1 && (
                <div style={{ position: "absolute", top: 22, left: "50%", width: "100%", height: 2, background: `linear-gradient(to right, ${T.navy}, ${T.border})`, zIndex: 0 }} />
              )}
              <div style={{ width: 44, height: 44, background: T.navy, color: T.gold, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, zIndex: 1, boxShadow: T.shadowMd, marginBottom: 12 }}>
                {s.icon}
              </div>
              <div style={{ textAlign: "center", padding: "0 8px" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: T.text, marginBottom: 4 }}>{s.title}</div>
                <div style={{ fontSize: 11, color: T.textSub, lineHeight: 1.4 }}>{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: บริษัทลูกค้า (sme_company)
// ══════════════════════════════════════════════════════════════
function DashboardPastel({ setPage }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      API.get("/files?limit=1"),
      API.get("/lead-group-review-queue?status=pending&limit=1"),
      API.get("/document-cover/1/company-list"),
    ]).then(([files, queue, companies]) => {
      setStats({
        files: files.value?.data?.total || files.value?.data?.data?.length || 0,
        pending: queue.value?.data?.total || 0,
        companies: companies.value?.data?.data?.length || companies.value?.data?.length || 0,
      });
    }).finally(() => setLoading(false));
  }, []);

  const cards = [
    { label: "ไฟล์งบทดลอง", value: stats?.files, icon: "📋", color: "#5b72d6", bg: "#e8efff", chipBg: "#f3f6ff", desc: "จัดการไฟล์และข้อมูลตั้งต้น", link: "files" },
    { label: "บริษัทลูกค้า", value: stats?.companies, icon: "🏢", color: "#5aa88a", bg: "#e8f8f1", chipBg: "#f2fcf7", desc: "ข้อมูลลูกค้าและปีงบ", link: "companies" },
    { label: "รอ AI ตรวจสอบ", value: stats?.pending, icon: "⏳", color: "#d59a2d", bg: "#fff4dd", chipBg: "#fff9ef", desc: "รายการที่ต้องอนุมัติหรือแก้ไข", link: "queue" },
    { label: "ออกงบการเงิน", value: "→", icon: "⚖", color: "#7a72e8", bg: "#efeaff", chipBg: "#f7f4ff", desc: "ไปยังหน้าสร้างงบการเงิน", link: "financial" },
  ];

  const steps = [
    { n: 1, title: "อัปโหลดไฟล์งบทดลอง (.xlsx)", desc: "ไปที่ 'จัดการไฟล์ Excel' แล้วอัปโหลดไฟล์ Input", icon: "📤" },
    { n: 2, title: "AI จัดกลุ่มบัญชีอัตโนมัติ", desc: "กดส่ง AI วิเคราะห์ชีท Lead เพื่อจัด group code และช่วยตรวจรายการ", icon: "🤖" },
    { n: 3, title: "ตรวจสอบรายการที่ AI ไม่มั่นใจ", desc: "เข้าไป approve หรือ reject เฉพาะรายการที่ confidence ต่ำ", icon: "✅" },
    { n: 4, title: "ดูงบการเงิน", desc: "ระบบสร้างงบฐานะการเงินและงบกำไรขาดทุนให้อัตโนมัติ", icon: "📊" },
    { n: 5, title: "สร้างหมายเหตุประกอบงบ", desc: "ใช้ AI ช่วยร่างหมายเหตุและปรับแก้ก่อนส่งออกเอกสาร", icon: "📝" },
  ];

  return (
    <div
      style={{
        padding: "32px 36px",
        flex: 1,
        overflowY: "auto",
        background: `linear-gradient(180deg, ${T.bgSoft} 0%, #f9fbff 38%, #f5f8ff 100%)`,
      }}
    >
      <PageHeader title="แดชบอร์ด" subtitle="Office Accounting v2 — ระบบจัดทำงบการเงินอัจฉริยะ" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 28 }}>
        {cards.map((c) => (
          <Card
            key={c.label}
            style={{
              padding: "18px 20px",
              cursor: "pointer",
              transition: "transform 0.15s, box-shadow 0.15s",
              border: `1px solid ${T.blueSoftBorder}`,
              boxShadow: T.shadowSoft,
              background: "rgba(255,255,255,0.95)",
            }}
            onClick={() => c.link && setPage(c.link)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "translateY(-2px)";
              e.currentTarget.style.boxShadow = T.shadowMd;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "";
              e.currentTarget.style.boxShadow = T.shadowSoft;
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <div
                style={{
                  width: 54,
                  height: 54,
                  background: c.bg,
                  borderRadius: 16,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 24,
                  flexShrink: 0,
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.65)",
                }}
              >
                {c.icon}
              </div>
              <span style={{ fontSize: 10, color: c.color, background: c.chipBg, padding: "5px 9px", borderRadius: 20, fontWeight: 700 }}>
                ระบบ
              </span>
            </div>
            <div style={{ fontSize: 34, fontWeight: 900, color: T.text, lineHeight: 1, fontFamily: T.mono, letterSpacing: -1 }}>
              {loading ? <Spinner size={20} /> : c.value ?? "–"}
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: T.text, marginTop: 6 }}>{c.label}</div>
            <div style={{ fontSize: 12, color: T.textSub, marginTop: 4 }}>{c.desc}</div>
          </Card>
        ))}
      </div>

      <Card
        style={{
          padding: "26px 28px 30px",
          border: `1px solid ${T.blueSoftBorder}`,
          boxShadow: T.shadowSoft,
          background: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(244,248,255,0.96) 100%)",
        }}
      >
        <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 22, display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 34,
              height: 34,
              background: "linear-gradient(135deg, #6d95ff 0%, #4f6df2 100%)",
              color: "#fff",
              borderRadius: "50%",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 15,
              boxShadow: "0 8px 18px rgba(79,109,242,0.26)",
            }}
          >
            🗂
          </span>
          ขั้นตอนการใช้งาน
        </div>
        <div style={{ display: "flex", gap: 0 }}>
          {steps.map((s, i) => (
            <div key={s.n} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
              {i < steps.length - 1 && (
                <div
                  style={{
                    position: "absolute",
                    top: 22,
                    left: "50%",
                    width: "100%",
                    height: 3,
                    background: "linear-gradient(to right, #8ba8ff, #dbe6ff)",
                    zIndex: 0,
                    borderRadius: 999,
                  }}
                />
              )}
              <div
                style={{
                  width: 52,
                  height: 52,
                  background: "linear-gradient(135deg, #6d95ff 0%, #4b6bff 100%)",
                  color: "#fff",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 20,
                  zIndex: 1,
                  boxShadow: "0 10px 22px rgba(91,114,214,0.28)",
                  marginBottom: 12,
                }}
              >
                {s.icon}
              </div>
              <div style={{ textAlign: "center", padding: "0 8px" }}>
                <div
                  style={{
                    width: 28,
                    height: 28,
                    margin: "0 auto 8px",
                    borderRadius: "50%",
                    background: T.blueSoftLight,
                    color: T.blue,
                    fontSize: 12,
                    fontWeight: 800,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {s.n}
                </div>
                <div style={{ fontSize: 12, fontWeight: 800, color: T.text, marginBottom: 4 }}>{s.title}</div>
                <div style={{ fontSize: 11, color: T.textSub, lineHeight: 1.5 }}>{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function CompaniesPage() {
  const emptyForm = {
    company_name: "",
    tax_id: "",
    business_type: "",
    contact_name: "",
    email: "",
    address: "",
    subdistrict: "",
    district: "",
    province: "",
    zipcode: "",
    prefix: "",
  };

  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/document-cover/1/company-list");
      const payload = data?.data ?? data;
      setCompanies(Array.isArray(payload) ? payload : []);
    } catch {
      setCompanies([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      if (!q) return true;
      return (
        (c.company_name || "").toLowerCase().includes(q) ||
        (c.tax_id || "").includes(q) ||
        (c.address || "").toLowerCase().includes(q) ||
        (c.business_type || "").toLowerCase().includes(q) ||
        (c.contact_name || "").toLowerCase().includes(q)
      );
    });
  }, [companies, search]);

  const openAdd = () => {
    setForm(emptyForm);
    setModal("add");
  };

  const openEdit = (c) => {
    setForm({
      company_name: c.company_name || "",
      tax_id: c.tax_id || "",
      business_type: c.business_type || "",
      contact_name: c.contact_name || "",
      email: c.email || "",
      address: c.address || "",
      subdistrict: c.subdistrict || "",
      district: c.district || "",
      province: c.province || "",
      zipcode: c.zipcode || "",
      prefix: c.prefix || "",
      id: c.id,
    });
    setModal(c);
  };

  const save = async () => {
    setSaving(true);
    try {
      if (modal === "add") {
        await API.post("/companies", form);
      } else {
        await API.put(`/companies/${modal.id}`, form);
      }
      setModal(null);
      load();
    } catch (e) {
      alert("บันทึกไม่สำเร็จ: " + (e.response?.data?.error || e.message));
    }
    setSaving(false);
  };

  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader
        title="บริษัทลูกค้า"
        subtitle="จัดการข้อมูล customers สำหรับออกงบการเงิน"
        badge={`${companies.length} บริษัท`}
        actions={<Btn variant="primary" onClick={openAdd}>＋ เพิ่มบริษัท</Btn>}
      />

      <div style={{ marginBottom: 16 }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 ค้นหาชื่อบริษัท เลขนิติบุคคล ที่อยู่ หรือประเภทธุรกิจ..."
          style={{
            width: "100%",
            maxWidth: 520,
            border: `1.5px solid ${T.border}`,
            borderRadius: T.r,
            padding: "9px 14px",
            fontSize: 13,
            fontFamily: T.font,
            outline: "none",
            boxSizing: "border-box",
          }}
          onFocus={(e) => (e.target.style.border = `1.5px solid ${T.blue}`)}
          onBlur={(e) => (e.target.style.border = `1.5px solid ${T.border}`)}
        />
      </div>

      <Card style={{ overflowX: "auto" }}>
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 48 }}>
            <Spinner size={32} />
          </div>
        ) : filtered.length === 0 ? (
          <Empty icon="🏢" title="ยังไม่มีบริษัทในระบบ" desc="กดปุ่ม 'เพิ่มบริษัท' เพื่อเริ่มต้น" />
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1200 }}>
            <thead>
              <tr>
                <Th>#</Th>
                <Th>ชื่อบริษัท</Th>
                <Th>เลขนิติบุคคล</Th>
                <Th>ประเภทธุรกิจ</Th>
                <Th>ที่อยู่</Th>
                <Th>ผู้ติดต่อ</Th>
                <Th>อีเมล</Th>
                <Th>จัดการ</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c, i) => (
                <tr
                  key={c.id}
                  style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = T.blueLight)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = i % 2 === 0 ? "#fff" : "#fafbfc")}
                >
                  <td style={{ padding: "10px 14px", fontSize: 13, color: T.textMuted, borderBottom: `1px solid ${T.border}` }}>
                    {i + 1}
                  </td>

                  <td style={{ padding: "10px 14px", fontSize: 13, fontWeight: 700, color: T.text, borderBottom: `1px solid ${T.border}` }}>
                    {c.prefix && (
                      <span
                        style={{
                          fontSize: 11,
                          background: T.goldLight,
                          color: T.amber,
                          padding: "1px 6px",
                          borderRadius: 8,
                          marginRight: 6,
                          fontWeight: 700,
                        }}
                      >
                        {c.prefix}
                      </span>
                    )}
                    {c.company_name || "–"}
                  </td>

                  <td style={{ padding: "10px 14px", fontSize: 12, fontFamily: T.mono, color: T.blue, borderBottom: `1px solid ${T.border}` }}>
                    {c.tax_id || "–"}
                  </td>

                  <td style={{ padding: "10px 14px", fontSize: 12, color: T.textSub, borderBottom: `1px solid ${T.border}` }}>
                    {c.business_type || "–"}
                  </td>

                  <td style={{ padding: "10px 14px", fontSize: 12, color: T.textSub, borderBottom: `1px solid ${T.border}`, maxWidth: 420, lineHeight: 1.45 }}>
                    {c.address || "–"}
                  </td>

                  <td style={{ padding: "10px 14px", fontSize: 12, color: T.textSub, borderBottom: `1px solid ${T.border}` }}>
                    {c.contact_name || "–"}
                  </td>

                  <td style={{ padding: "10px 14px", fontSize: 12, color: T.textSub, borderBottom: `1px solid ${T.border}` }}>
                    {c.email || "–"}
                  </td>

                  <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}>
                    <Btn size="sm" onClick={() => openEdit(c)}>✏ แก้ไข</Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {modal !== null && (
        <div
          onClick={() => setModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15,23,42,0.55)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: T.surface,
              borderRadius: T.rXl,
              width: "100%",
              maxWidth: 720,
              boxShadow: T.shadowLg,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                background: `linear-gradient(135deg,${T.navy},${T.navyLight})`,
                padding: "18px 24px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div style={{ color: "#fff", fontWeight: 800, fontSize: 16 }}>
                {modal === "add" ? "➕ เพิ่มบริษัทใหม่" : `✏ แก้ไข: ${modal.company_name}`}
              </div>
              <button
                onClick={() => setModal(null)}
                style={{
                  background: "rgba(255,255,255,0.1)",
                  border: "none",
                  color: "#fff",
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  cursor: "pointer",
                  fontSize: 16,
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ padding: "24px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              {[
                { label: "ชื่อบริษัท *", key: "company_name", full: true },
                { label: "Prefix (ชื่อย่อ)", key: "prefix" },
                { label: "เลขนิติบุคคล", key: "tax_id" },
                { label: "ประเภทธุรกิจ", key: "business_type" },
                { label: "ผู้ติดต่อ", key: "contact_name" },
                { label: "อีเมล", key: "email" },
                { label: "ที่อยู่", key: "address", full: true },
                { label: "แขวง/ตำบล", key: "subdistrict" },
                { label: "เขต/อำเภอ", key: "district" },
                { label: "จังหวัด", key: "province" },
                { label: "รหัสไปรษณีย์", key: "zipcode" },
              ].map((f) => (
                <div key={f.key} style={{ gridColumn: f.full ? "1 / -1" : "auto" }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: T.textSub,
                      marginBottom: 5,
                      textTransform: "uppercase",
                    }}
                  >
                    {f.label}
                  </label>
                  <input
                    value={form[f.key] || ""}
                    onChange={(e) => setF(f.key, e.target.value)}
                    style={{
                      width: "100%",
                      border: `1.5px solid ${T.border}`,
                      borderRadius: T.r,
                      padding: "8px 12px",
                      fontSize: 13,
                      fontFamily: T.font,
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                    onFocus={(e) => (e.target.style.border = `1.5px solid ${T.blue}`)}
                    onBlur={(e) => (e.target.style.border = `1.5px solid ${T.border}`)}
                  />
                </div>
              ))}
            </div>

            <div
              style={{
                padding: "14px 24px",
                borderTop: `1px solid ${T.border}`,
                display: "flex",
                gap: 10,
                justifyContent: "flex-end",
              }}
            >
              <Btn onClick={() => setModal(null)}>ยกเลิก</Btn>
              <Btn variant="primary" onClick={save} disabled={saving}>
                {saving ? "⏳ กำลังบันทึก..." : "💾 บันทึก"}
              </Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: จัดการไฟล์ Excel
// ══════════════════════════════════════════════════════════════
function FilesPage({ onSelectFile }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFileId, setSelectedFileId] = useState(null);
  const [sheets, setSheets] = useState([]);
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [viewSheet, setViewSheet] = useState(null);
  const [sheetRows, setSheetRows] = useState([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const fileRef = useRef();

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/files");
      setFiles(Array.isArray(data) ? data : data.data || data.files || []);
    } catch { setFiles([]); }
    setLoading(false);
  }, []);

  useEffect(() => { loadFiles(); }, [loadFiles]);

  const selectFile = useCallback(async (fileId) => {
    setSelectedFileId(fileId);
    setViewSheet(null);
    setSheetRows([]);
    if (!fileId) { setSheets([]); return; }
    setSheetsLoading(true);
    try {
      const { data } = await API.get(`/files/${fileId}/sheets`);
      setSheets(Array.isArray(data) ? data : data.data || data.sheets || []);
    } catch { setSheets([]); }
    setSheetsLoading(false);
    onSelectFile && onSelectFile(fileId);
  }, [onSelectFile]);

  const loadSheetRows = useCallback(async (sheetId) => {
    setRowsLoading(true);
    try {
      const { data } = await API.get(`/sheets/${sheetId}/rows?limit=50`);
      setSheetRows(Array.isArray(data) ? data : data.data || data.rows || []);
    } catch { setSheetRows([]); }
    setRowsLoading(false);
  }, []);

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      await API.post("/files", fd, {
  headers: { "Content-Type": "multipart/form-data" },
});
      loadFiles();
    } catch (err) {
      alert("อัปโหลดไม่สำเร็จ: " + (err.response?.data?.error || err.message));
    }
    setUploading(false);
    e.target.value = "";
  };

  const deleteFile = async (id, name) => {
    if (!window.confirm(`ลบไฟล์ "${name}" ใช่ไหม?`)) return;
    try {
      await API.delete(`/files/${id}`);
      if (selectedFileId === id) selectFile(null);
      loadFiles();
    } catch (e) { alert("ลบไม่สำเร็จ: " + e.message); }
  };

  const colsFromRows = useMemo(() => {
    if (!sheetRows.length) return [];
    const d = typeof sheetRows[0]?.row_data === "string"
      ? JSON.parse(sheetRows[0].row_data || "{}")
      : sheetRows[0]?.row_data || {};
    return Object.keys(d).slice(0, 12);
  }, [sheetRows]);

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader
        title="จัดการไฟล์ Excel"
        subtitle="อัปโหลดไฟล์งบทดลอง (Trial Balance / Lead)"
        badge={`${files.length} ไฟล์`}
        actions={
          <>
            <input ref={fileRef} type="file" accept=".xlsx,.xlsm,.xls" onChange={upload} style={{ display: "none" }} />
            <Btn variant="primary" onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? <><Spinner size={14} /> กำลังอัปโหลด...</> : "⬆ อัปโหลดไฟล์"}
            </Btn>
          </>
        }
      />

      <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: 20 }}>
        <Card>
          <div style={{ padding: "14px 18px", borderBottom: `1px solid ${T.border}`, fontWeight: 700, fontSize: 13, color: T.text }}>รายการไฟล์ ({files.length})</div>
          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner /></div>
          ) : files.length === 0 ? (
            <Empty icon="📁" title="ยังไม่มีไฟล์" desc="กดปุ่ม 'อัปโหลดไฟล์' เพื่อเริ่ม" />
          ) : (
            <div>
              {files.map((f) => {
                const active = selectedFileId === f.id;
                return (
                  <div key={f.id} onClick={() => selectFile(f.id)} style={{
                    padding: "12px 18px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer",
                    background: active ? T.blueLight : "transparent",
                    borderLeft: active ? `3px solid ${T.blue}` : "3px solid transparent",
                    borderBottom: `1px solid ${T.border}`, transition: "all 0.15s",
                  }}>
                    <span style={{ fontSize: 20, flexShrink: 0 }}>📗</span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: active ? T.blue : T.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.original_name}</div>
                      <div style={{ fontSize: 11, color: T.textMuted, marginTop: 2 }}>
                        {fmtDate(f.created_at)} ·&nbsp;
                        <span style={{ color: f.status === "parsed" ? T.green : T.amber, fontWeight: 600 }}>{f.status}</span>
                      </div>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); deleteFile(f.id, f.original_name); }}
                      style={{ background: "none", border: "none", cursor: "pointer", fontSize: 16, color: T.red, flexShrink: 0, padding: 4 }}>🗑</button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {selectedFileId ? (
            <>
              <Card style={{ padding: "14px 18px" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: T.textSub, marginBottom: 10, textTransform: "uppercase", letterSpacing: 0.5 }}>Sheets ในไฟล์</div>
                {sheetsLoading ? (
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}><Spinner size={16} /><span style={{ fontSize: 13, color: T.textSub }}>กำลังโหลด...</span></div>
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {sheets.map((s) => (
                      <button key={s.id} onClick={() => { setViewSheet(s); loadSheetRows(s.id); }}
                        style={{
                          padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: "pointer",
                          background: viewSheet?.id === s.id ? T.navy : T.bg,
                          color: viewSheet?.id === s.id ? T.gold : T.textSub,
                          border: `1.5px solid ${viewSheet?.id === s.id ? T.navy : T.border}`,
                          transition: "all 0.15s",
                        }}>
                        {s.sheet_name}
                        <span style={{ marginLeft: 6, fontSize: 10, opacity: 0.7 }}>({s.row_count} แถว)</span>
                      </button>
                    ))}
                  </div>
                )}
              </Card>

              {viewSheet && (
                <Card style={{ overflow: "hidden" }}>
                  <div style={{ padding: "12px 18px", borderBottom: `1px solid ${T.border}`, fontWeight: 700, fontSize: 13, color: T.text, display: "flex", justifyContent: "space-between" }}>
                    Sheet: {viewSheet.sheet_name}
                    <span style={{ fontSize: 11, color: T.textMuted, fontWeight: 400 }}>แสดง {sheetRows.length} แถวแรก</span>
                  </div>
                  {rowsLoading ? (
                    <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner /></div>
                  ) : sheetRows.length === 0 ? (
                    <Empty icon="📊" title="ไม่มีข้อมูลในชีทนี้" />
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: T.mono, fontSize: 12 }}>
                        <thead>
                          <tr>
                            <th style={{ padding: "8px 12px", background: T.navy, color: T.gold, fontWeight: 700, textAlign: "left", whiteSpace: "nowrap", position: "sticky", top: 0 }}>#</th>
                            {colsFromRows.map((col) => (
                              <th key={col} style={{ padding: "8px 12px", background: T.navy, color: T.gold, fontWeight: 700, textAlign: "left", whiteSpace: "nowrap", position: "sticky", top: 0 }}>{col}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {sheetRows.slice(0, 30).map((r, i) => {
                            const d = typeof r.row_data === "string" ? JSON.parse(r.row_data || "{}") : (r.row_data || {});
                            return (
                              <tr key={r.id || i} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}>
                                <td style={{ padding: "6px 12px", color: T.textMuted, borderBottom: `1px solid ${T.border}` }}>{r.row_index ?? i}</td>
                                {colsFromRows.map((col) => (
                                  <td key={col} style={{ padding: "6px 12px", color: T.text, borderBottom: `1px solid ${T.border}`, maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    {d[col] ?? ""}
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              )}
            </>
          ) : (
            <Card>
              <Empty icon="👈" title="เลือกไฟล์เพื่อดูรายละเอียด" desc="คลิกที่ชื่อไฟล์ทางซ้ายเพื่อดู sheets" />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: AI จัดกลุ่มบัญชี — AUTO MODE
// ══════════════════════════════════════════════════════════════
const AUTO_APPROVE_THRESHOLD = 0.85; // confidence ≥ 85% → auto-approve

const normalizeListPayload = (payload) => {
  const root = payload?.data ?? payload;

  if (Array.isArray(root)) {
    return { rows: root, total: root.length };
  }

  if (Array.isArray(root?.rows)) {
    return {
      rows: root.rows,
      total: Number(root.total ?? root.rows.length ?? 0),
    };
  }

  if (Array.isArray(payload?.rows)) {
    return {
      rows: payload.rows,
      total: Number(payload.total ?? payload.rows.length ?? 0),
    };
  }

  return { rows: [], total: 0 };
};

function QueuePage() {
  const [files, setFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState("");
  const [filterStatus, setFilterStatus] = useState("pending");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [groups, setGroups] = useState([]);

  // AI flow states
  const [aiPhase, setAiPhase] = useState("idle"); // idle | sending | processing | done | error
  const [aiLog, setAiLog] = useState([]);
  const [aiStats, setAiStats] = useState(null); // { total, autoApproved, needReview }

  // bulk / edit states
  const [selected, setSelected] = useState(new Set());
  const [editRow, setEditRow] = useState(null);
  const [editGroup, setEditGroup] = useState("");
  const [saving, setSaving] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  const LIMIT = 25;

  const addLog = (msg, type = "info") =>
    setAiLog((l) => [...l, { msg, type, ts: new Date().toLocaleTimeString("th-TH") }]);

  
    useEffect(() => {
  API.get("/files")
    .then(({ data }) => {
      const payload = data?.data ?? data;
      const rows = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.rows)
        ? payload.rows
        : [];
      setFiles(rows);
    })
    .catch((err) => {
      console.error("โหลดไฟล์ไม่สำเร็จ:", err?.response?.data || err.message);
      setFiles([]);
    });

  API.get("/lead-group-review-queue/groups")
    .then(({ data }) => {
      const payload = data?.data ?? data;
      const rows = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.rows)
        ? payload.rows
        : [];
      setGroups(rows);
    })
    .catch((err) => {
      console.error("โหลดกลุ่มบัญชีไม่สำเร็จ:", err?.response?.data || err.message);
      setGroups([]);
    });
}, []);

  const load = useCallback(async () => {
  if (!selectedFileId) {
    setRows([]);
    setTotal(0);
    return;
  }

  setLoading(true);
  try {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(LIMIT),
    });

    if (filterStatus) params.set("status", filterStatus);
    params.set("excel_file_id", selectedFileId);

    const { data } = await API.get(`/lead-group-review-queue?${params.toString()}`);
    const normalized = normalizeListPayload(data);

    setRows(normalized.rows);
    setTotal(normalized.total);
  } catch (err) {
    console.error("โหลด queue ไม่สำเร็จ:", err?.response?.data || err.message);
    setRows([]);
    setTotal(0);
  }
  setLoading(false);
}, [page, filterStatus, selectedFileId]);


  useEffect(() => { load(); }, [load]);

  // ── ส่ง AI วิเคราะห์ แล้ว Auto-approve ──────────────────────
  const runAIAutoGroup = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    setAiPhase("sending");
    setAiLog([]);
    setAiStats(null);
    setSelected(new Set());

    addLog("🚀 เริ่มส่งข้อมูล Lead sheet ไปยัง AI...", "info");

    try {
      // 1) ส่ง n8n process-sheet
      await API.post("/n8n/process-sheet", {
        excel_file_id: selectedFileId,
        sheet_name: "Input",
      });
      addLog("✅ AI ประมวลผลสำเร็จ — กำลังดึงผลลัพธ์...", "success");
      setAiPhase("processing");

      // 2) โหลด queue ทั้งหมด (ไม่ filter status เพื่อ count)
     const { data } = await API.get(
  `/lead-group-review-queue?excel_file_id=${selectedFileId}&limit=500`
);
const normalized = normalizeListPayload(data);
const allRows = normalized.rows;

      // 3) แยก high-confidence → auto-approve
      const highConf = allRows.filter(
        (r) => Number(r.confidence || 0) >= AUTO_APPROVE_THRESHOLD && r.status === "pending"
      );
      const needReview = allRows.filter(
        (r) => Number(r.confidence || 0) < AUTO_APPROVE_THRESHOLD || r.status !== "pending"
      );

      addLog(
        `🎯 Auto-approve รายการที่ confidence ≥ ${AUTO_APPROVE_THRESHOLD * 100}%: ${highConf.length} รายการ`,
        "info"
      );

      // 4) bulk approve high-confidence
      let autoApproved = 0;
      for (const r of highConf) {
        try {
          await API.put(`/lead-group-review-queue/${r.queue_id}/status`, {
  status: "approved",
  username: localStorage.getItem("username") || "system",
});          autoApproved++;
        } catch { /* ข้ามถ้าล้มเหลว */ }
      }

      addLog(`✅ Auto-approved ${autoApproved} รายการ`, "success");
      addLog(
        `⚠ ต้องตรวจสอบเพิ่มเติม: ${needReview.length} รายการ (confidence ต่ำ หรือ status อื่น)`,
        needReview.length > 0 ? "warning" : "success"
      );

      setAiStats({
        total: allRows.length,
        autoApproved,
        needReview: needReview.length,
        highConfPct: allRows.length ? Math.round((autoApproved / allRows.length) * 100) : 0,
      });

      setAiPhase("done");
      // รีโหลดแสดงเฉพาะรายการที่ต้องตรวจ
      setFilterStatus("pending");
      setPage(1);
      setTimeout(load, 300);
    } catch (e) {
      addLog("❌ เกิดข้อผิดพลาด: " + (e.response?.data?.error || e.message), "error");
      setAiPhase("error");
    }
  };

  // ── single row actions ─────────────────────────────────────
  const updateStatus = async (queueId, newStatus, groupCode, groupName) => {
  setSaving(true);
  try {
    if (newStatus === "edited") {
      const g = groups.find((x) => x.group_code === groupCode);
      await API.put(`/lead-group-review-queue/${queueId}/edit`, {
        suggested_group_id: g?.id || null,
        suggested_group_code: groupCode || null,
        suggested_group_name: groupName || g?.group_name || null,
      });
    } else {
      await API.put(`/lead-group-review-queue/${queueId}/status`, {
        status: newStatus,
        username: localStorage.getItem("username") || "system",
      });
    }

    load();
  } catch (err) {
    alert("บันทึกไม่สำเร็จ: " + (err.response?.data?.error || err.message));
  }
  setSaving(false);
  setEditRow(null);
};

  // ── bulk approve selected ──────────────────────────────────
 const bulkReject = async () => {
  if (!selected.size) return;

  setBulkSaving(true);
  let ok = 0;

  for (const qid of selected) {
    try {
      await API.put(`/lead-group-review-queue/${qid}/status`, {
        status: "rejected",
        username: localStorage.getItem("username") || "system",
      });
      ok++;
    } catch {
      // skip
    }
  }

  setBulkSaving(false);
  setSelected(new Set());
  load();
};
// ── bulk approve selected ──────────────────────────────────
const bulkApprove = async () => {
  if (!selected.size) return;

  setBulkSaving(true);
  let ok = 0;

  for (const qid of selected) {
    try {
      await API.put(`/lead-group-review-queue/${qid}/status`, {
        status: "approved",
        username: localStorage.getItem("username") || "system",
      });
      ok++;
    } catch {
      // skip
    }
  }

  setBulkSaving(false);
  setSelected(new Set());
  addLog(`✅ Bulk approve ${ok}/${selected.size} รายการสำเร็จ`, "success");
  load();
};


  // ── select helpers ─────────────────────────────────────────
  const toggleSelect = (qid) =>
    setSelected((s) => { const n = new Set(s); n.has(qid) ? n.delete(qid) : n.add(qid); return n; });
  

  const totalPages = Math.ceil(total / LIMIT);

  const safeRows = Array.isArray(rows) ? rows : [];

const statCounts = useMemo(() => {
  const c = { pending: 0, approved: 0, rejected: 0, edited: 0 };
  safeRows.forEach((r) => {
    if (c[r.status] !== undefined) c[r.status]++;
  });
  return c;
}, [safeRows]);

const toggleAll = () =>
  setSelected((s) =>
    s.size === safeRows.length
      ? new Set()
      : new Set(safeRows.map((r) => r.queue_id))
  );

  const logColor = { info: T.blue, success: T.green, warning: T.amber, error: T.red };

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader
        title="AI จัดกลุ่มบัญชี"
        subtitle="ระบบ AI จัดกลุ่มอัตโนมัติ — Auto-approve รายการที่ confidence สูง"
        badge={`${total} รายการ`}
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            {selected.size > 0 && (
              <>
                <Btn variant="success" onClick={bulkApprove} disabled={bulkSaving}>
                  {bulkSaving ? <Spinner size={14} /> : "✓"} Approve {selected.size} รายการ
                </Btn>
                <Btn variant="danger" onClick={bulkReject} disabled={bulkSaving}>
                  ✗ Reject {selected.size} รายการ
                </Btn>
              </>
            )}
            <Btn
              variant="primary"
              onClick={runAIAutoGroup}
              disabled={aiPhase === "sending" || aiPhase === "processing" || !selectedFileId}
              style={{ background: `linear-gradient(135deg,${T.blue},${T.purple})`, border: "none" }}
            >
              {(aiPhase === "sending" || aiPhase === "processing")
                ? <><Spinner size={14} /> AI กำลังทำงาน...</>
                : "🤖 AI จัดกลุ่มอัตโนมัติ"}
            </Btn>
          </div>
        }
      />

      {/* File selector */}
      <Card style={{ padding: "16px 20px", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase" }}>เลือกไฟล์ Excel</label>
            <select
              value={selectedFileId}
              onChange={(e) => { setSelectedFileId(e.target.value); setPage(1); setSelected(new Set()); setAiPhase("idle"); setAiLog([]); setAiStats(null); }}
              style={{ width: "100%", border: `1.5px solid ${selectedFileId ? T.blue : T.border}`, borderRadius: T.r, padding: "9px 12px", fontSize: 13, fontFamily: T.font, outline: "none", background: selectedFileId ? T.blueLight : "#fff" }}
            >
              <option value="">— เลือกไฟล์ที่ต้องการวิเคราะห์ —</option>
              {files.map((f) => <option key={f.id} value={f.id}>{f.original_name}</option>)}
            </select>
          </div>
          {selectedFileId && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignSelf: "flex-end" }}>
              {[
                { label: "รอตรวจ", val: "pending", color: T.amber },
                { label: "อนุมัติ", val: "approved", color: T.green },
                { label: "ปฏิเสธ", val: "rejected", color: T.red },
                { label: "แก้ไขแล้ว", val: "edited", color: T.blue },
                { label: "ทั้งหมด", val: "", color: T.textSub },
              ].map(({ label, val, color }) => (
                <button key={val} onClick={() => { setFilterStatus(val); setPage(1); setSelected(new Set()); }}
                  style={{
                    padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 700, cursor: "pointer",
                    background: filterStatus === val ? color : T.bg,
                    color: filterStatus === val ? "#fff" : T.textSub,
                    border: `1.5px solid ${filterStatus === val ? color : T.border}`,
                    transition: "all 0.15s",
                  }}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* AI Stats summary card */}
      {aiStats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 20 }}>
          {[
            { label: "รายการทั้งหมด", val: aiStats.total, icon: "📋", color: T.blueLight, textColor: T.blue },
            { label: "Auto-approved แล้ว", val: `${aiStats.autoApproved} (${aiStats.highConfPct}%)`, icon: "✅", color: T.greenLight, textColor: T.green },
            { label: "ต้องตรวจสอบเพิ่มเติม", val: aiStats.needReview, icon: "⚠", color: T.amberLight, textColor: T.amber },
          ].map((s) => (
            <Card key={s.label} style={{ padding: "16px 20px", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 42, height: 42, background: s.color, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>{s.icon}</div>
              <div>
                <div style={{ fontSize: 22, fontWeight: 900, color: s.textColor, lineHeight: 1 }}>{s.val}</div>
                <div style={{ fontSize: 12, color: T.textSub, marginTop: 3 }}>{s.label}</div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* AI Activity Log */}
      {aiLog.length > 0 && (
        <Card style={{ marginBottom: 20, overflow: "hidden" }}>
          <div style={{ padding: "10px 16px", borderBottom: `1px solid ${T.border}`, fontWeight: 700, fontSize: 12, color: T.textSub, textTransform: "uppercase", letterSpacing: 0.5, display: "flex", justifyContent: "space-between" }}>
            <span>🤖 AI Activity Log</span>
            {aiPhase === "done" && <span style={{ color: T.green, fontWeight: 700 }}>✅ เสร็จสิ้น</span>}
            {(aiPhase === "sending" || aiPhase === "processing") && <span style={{ color: T.blue, display: "flex", alignItems: "center", gap: 6 }}><Spinner size={12} /> กำลังทำงาน...</span>}
          </div>
          <div style={{ padding: "10px 16px", display: "flex", flexDirection: "column", gap: 4, maxHeight: 160, overflowY: "auto" }}>
            {aiLog.map((l, i) => (
              <div key={i} style={{ display: "flex", gap: 10, fontSize: 12, alignItems: "flex-start" }}>
                <span style={{ color: T.textMuted, fontFamily: T.mono, flexShrink: 0, paddingTop: 1 }}>{l.ts}</span>
                <span style={{ color: logColor[l.type] || T.text, fontWeight: l.type !== "info" ? 600 : 400 }}>{l.msg}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Queue hint when no file */}
      {!selectedFileId ? (
        <Card>
          <Empty icon="🤖" title="เลือกไฟล์เพื่อเริ่มต้น"
            desc={`กดปุ่ม "AI จัดกลุ่มอัตโนมัติ" เพื่อให้ AI วิเคราะห์และ Approve รายการที่ confidence ≥ ${AUTO_APPROVE_THRESHOLD * 100}% อัตโนมัติ`} />
        </Card>
      ) : (
        <Card>
          {/* Bulk action bar */}
          {safeRows.length > 0 && (
            <div style={{ padding: "10px 16px", borderBottom: `1px solid ${T.border}`, background: T.bg, display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13, fontWeight: 600, color: T.textSub }}>
                <input type="checkbox"
                 checked={selected.size === safeRows.length && safeRows.length > 0}
                  onChange={toggleAll}
                  style={{ width: 15, height: 15, cursor: "pointer" }}
                />
                เลือกทั้งหมด ({safeRows.length})
              </label>
              {selected.size > 0 && (
                <span style={{ fontSize: 12, color: T.blue, fontWeight: 700 }}>
                  เลือกแล้ว {selected.size} รายการ
                </span>
              )}
              <div style={{ marginLeft: "auto", display: "flex", gap: 8, alignItems: "center" }}>
                <Btn size="sm" onClick={load} disabled={loading}>{loading ? <Spinner size={12} /> : "🔄"} รีเฟรช</Btn>
                <span style={{ fontSize: 11, color: T.textMuted }}>
                  {[
                    { k: "pending", icon: "🟡" }, { k: "approved", icon: "🟢" },
                    { k: "rejected", icon: "🔴" }, { k: "edited", icon: "🔵" },
                  ].map(({ k, icon }) => statCounts[k] ? `${icon} ${k}: ${statCounts[k]}` : null).filter(Boolean).join("  ")}
                </span>
              </div>
            </div>
          )}

          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 48 }}><Spinner size={32} /></div>
         ) : safeRows.length === 0 ? (
            <Empty icon="✅" title="ไม่มีรายการที่ต้องตรวจสอบ"
              desc={filterStatus === "pending"
                ? "AI ได้ Approve ทุกรายการที่ confidence สูงแล้ว 🎉"
                : "ลองเปลี่ยน filter ด้านบน"} />
          ) : (
            <>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      <th style={{ padding: "9px 14px", background: T.bg, borderBottom: `1.5px solid ${T.border}`, width: 40 }}></th>
                      <Th>รหัสบัญชี</Th>
                      <Th>ชื่อบัญชี</Th>
                      <Th>AI แนะนำกลุ่ม</Th>
                      <Th right>Confidence</Th>
                      <Th>เหตุผล AI</Th>
                      <Th>สถานะ</Th>
                      <Th>จัดการ</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {safeRows.map((r, i) => {
                      const conf = Number(r.confidence || 0);
                      const isHighConf = conf >= AUTO_APPROVE_THRESHOLD;
                      const isSelected = selected.has(r.queue_id);
                      return (
                        <tr key={r.queue_id || i}
                          style={{
                            background: isSelected ? "#eff6ff" : i % 2 === 0 ? "#fff" : "#fafbfc",
                            borderLeft: isSelected ? `3px solid ${T.blue}` : "3px solid transparent",
                          }}>
                          {/* checkbox */}
                          <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}`, textAlign: "center" }}>
                            <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(r.queue_id)}
                              style={{ width: 14, height: 14, cursor: "pointer" }} />
                          </td>
                          {/* account code */}
                          <td style={{ padding: "10px 14px", fontSize: 12, fontFamily: T.mono, color: T.blue, fontWeight: 700, borderBottom: `1px solid ${T.border}` }}>
                            {r.account_code}
                          </td>
                          {/* account name */}
                          <td style={{ padding: "10px 14px", fontSize: 13, color: T.text, borderBottom: `1px solid ${T.border}`, maxWidth: 200 }}>
                            {r.account_name}
                          </td>
                          {/* AI group suggestion */}
                          <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}`, minWidth: 200 }}>
                            {editRow === r.queue_id ? (
                              <select value={editGroup} onChange={(e) => setEditGroup(e.target.value)}
                                style={{ border: `1.5px solid ${T.blue}`, borderRadius: 8, padding: "5px 8px", fontSize: 12, fontFamily: T.font, outline: "none", width: "100%" }}>
                                <option value="">เลือกกลุ่ม</option>
                                {groups.map((g) => (
                                  <option key={g.group_code} value={g.group_code}>
                                    {g.group_code} — {g.group_name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                {isHighConf && (
                                  <span title="Confidence สูง — AI มั่นใจ" style={{
                                    fontSize: 9, fontWeight: 700, background: T.greenLight, color: T.green,
                                    padding: "1px 5px", borderRadius: 6, whiteSpace: "nowrap"
                                  }}>AUTO ✓</span>
                                )}
                                <div>
                                  <span style={{ fontSize: 11, fontFamily: T.mono, color: T.purple, fontWeight: 700 }}>{r.suggested_group_code}</span>
                                  <div style={{ fontSize: 11, color: T.textSub }}>{r.suggested_group_name}</div>
                                </div>
                              </div>
                            )}
                          </td>
                          {/* confidence */}
                          <td style={{ padding: "10px 14px", textAlign: "right", borderBottom: `1px solid ${T.border}` }}>
                            <ConfidenceDot val={r.confidence} />
                          </td>
                          {/* reason */}
                          <td style={{ padding: "10px 14px", fontSize: 11, color: T.textSub, maxWidth: 180, borderBottom: `1px solid ${T.border}` }}>
                            <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={r.reason}>
                              {r.reason || "–"}
                            </div>
                          </td>
                          {/* status */}
                          <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}>
                            <StatusBadge status={r.status} />
                          </td>
                          {/* actions */}
                          <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}>
                            {editRow === r.queue_id ? (
                              <div style={{ display: "flex", gap: 6 }}>
                                <Btn size="sm" variant="success" disabled={saving || !editGroup}
                                  onClick={() => {
                                    const g = groups.find((x) => x.group_code === editGroup);
                                    updateStatus(r.queue_id, "edited", editGroup, g?.group_name);
                                  }}>
                                  💾
                                </Btn>
                                <Btn size="sm" onClick={() => setEditRow(null)}>✕</Btn>
                              </div>
                            ) : (
                              <div style={{ display: "flex", gap: 5 }}>
                                {r.status !== "approved" && r.status !== "correct" && (
                                  <Btn size="sm" variant="success" disabled={saving}
                                    onClick={() => updateStatus(r.queue_id, "approved")}
                                    style={{ padding: "4px 10px" }}>✓</Btn>
                                )}
                                {r.status !== "rejected" && (
                                  <Btn size="sm" variant="danger" disabled={saving}
                                    onClick={() => updateStatus(r.queue_id, "rejected")}
                                    style={{ padding: "4px 10px" }}>✗</Btn>
                                )}
                                <Btn size="sm" onClick={() => { setEditRow(r.queue_id); setEditGroup(r.suggested_group_code || ""); }}
                                  style={{ padding: "4px 10px" }}>✏</Btn>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div style={{ padding: "14px 18px", display: "flex", alignItems: "center", gap: 10, borderTop: `1px solid ${T.border}`, flexWrap: "wrap" }}>
                <Btn size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>◀ ก่อนหน้า</Btn>
                <span style={{ fontSize: 13, color: T.textSub }}>หน้า {page} / {totalPages || 1} (ทั้งหมด {total} รายการ)</span>
                <Btn size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>ถัดไป ▶</Btn>
                <span style={{ marginLeft: "auto", fontSize: 11, color: T.textMuted }}>
                  🎯 Auto-approve threshold: {AUTO_APPROVE_THRESHOLD * 100}%
                </span>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: งบการเงิน
// ══════════════════════════════════════════════════════════════
function FinancialPage() {
  const [files, setFiles] = useState([]);
  const [fileId, setFileId] = useState("");
  const [summary, setSummary] = useState(null);
  const [prevSummary, setPrevSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [recomputing, setRecomputing] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [coverData, setCoverData] = useState(null);
  const [tab, setTab] = useState("bs");

  useEffect(() => {
    API.get("/files").then(({ data }) => setFiles(Array.isArray(data) ? data : data.data || []));
  }, []);

  useEffect(() => {
    const savedFileId = localStorage.getItem("excel_selected_file_id");
    if (savedFileId) setFileId(savedFileId);
  }, []);

  useEffect(() => {
    if (fileId) localStorage.setItem("excel_selected_file_id", String(fileId));
  }, [fileId]);

  const selectedFile = useMemo(
    () => files.find((f) => String(f.id) === String(fileId)) || null,
    [files, fileId]
  );

  const deriveYearFromFileName = useCallback((name) => {
    const matches = String(name || "").match(/(?:^|[^0-9])(25\d{2}|20\d{2})(?=[^0-9]|$)/g);
    if (!matches?.length) return "";
    const yearMatch = matches[matches.length - 1].match(/(25\d{2}|20\d{2})/);
    return yearMatch?.[1] || "";
  }, []);

  const load = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    setSummary(null);
    setPrevSummary(null);
    try {
      const [sumRes, coverRes] = await Promise.allSettled([
        API.get(`/financial/summary/${id}`),
        API.get(`/document-cover/${id}`),
      ]);
      const summaryData = sumRes.value?.data?.data || sumRes.value?.data || null;
      setSummary(summaryData);
      setPrevSummary(summaryData?.previous_snapshot?.summary || null);
      setCoverData(coverRes.value?.data?.data || null);
    } catch (e) { console.error(e); }
    setLoading(false);
  }, []);

  useEffect(() => { if (fileId) load(fileId); }, [fileId, load]);

  const recompute = async () => {
    setRecomputing(true);
    try {
      await API.post(`/adj/files/${fileId}/recompute-lead`);
      load(fileId);
    } catch (e) { alert("Recompute ไม่สำเร็จ: " + e.message); }
    setRecomputing(false);
  };

  const saveSnapshot = async () => {
    if (!fileId) return;
    setSavingSnapshot(true);
    try {
      const selectedCompanyId = localStorage.getItem("excel_selected_company_id");
      const payload = {
        company_id:
          coverData?.sme_company_id ||
          coverData?.company?.id ||
          summary?.company_id ||
          selectedFile?.customer_id ||
          selectedCompanyId ||
          undefined,
        financial_year:
          coverData?.financial_year ||
          summary?.financial_year ||
          selectedFile?.financial_year ||
          deriveYearFromFileName(selectedFile?.original_name) ||
          undefined,
      };
      await API.post(`/financial/snapshot/${fileId}`, payload);
      await load(fileId);
    } catch (e) {
      const error = e.response?.data;
      const missingFields = error?.details?.missing_fields;
      const message = Array.isArray(missingFields) && missingFields.length
        ? `ขาดข้อมูล ${missingFields.join(", ")} ก่อนบันทึก snapshot`
        : (error?.error || e.message);
      alert(`บันทึกงบปีนี้ไม่สำเร็จ: ${message}`);
      setSavingSnapshot(false);
      return;
      alert("บันทึกงบปีนี้ไม่สำเร็จ: " + (e.response?.data?.error || e.message));
    }
    setSavingSnapshot(false);
  };

  const showPrev = !!prevSummary;

  const profitLossSections = useMemo(() => {
    const expenseItems = summary?.expenses?.items || [];
    const isCogsItem = (item) => {
      const text = `${item?.label || ""} ${item?.code || ""}`.toLowerCase();
      return text.includes("ต้นทุน") || text.includes("cost");
    };
    const sumTotals = (items) => ({
      curr: items.reduce((sum, item) => sum + Number(item?.curr || 0), 0),
      prev: items.reduce((sum, item) => sum + Number(item?.prev || 0), 0),
    });

    const cogsItems = expenseItems.filter(isCogsItem);
    const operatingExpenseItems = expenseItems.filter((item) => !isCogsItem(item));

    return {
      cogs: {
        items: cogsItems,
        total: sumTotals(cogsItems),
      },
      operatingExpenses: {
        items: operatingExpenseItems,
        total: sumTotals(operatingExpenseItems),
      },
    };
  }, [summary]);

  const normalizeCompareKey = useCallback(
    (item) => String(item?.code || item?.label || "")
      .trim()
      .toLowerCase(),
    []
  );

  const buildPrevItemMap = useCallback((items) => {
    const map = new Map();
    (items || []).forEach((item) => {
      map.set(normalizeCompareKey(item), item);
    });
    return map;
  }, [normalizeCompareKey]);

  const getComparedItems = useCallback((items, prevItems) => {
    const prevMap = buildPrevItemMap(prevItems);
    return (items || []).map((item) => {
      const prevItem = prevMap.get(normalizeCompareKey(item));
      return {
        ...item,
        prev: prevItem?.curr ?? 0,
      };
    });
  }, [buildPrevItemMap, normalizeCompareKey]);

  const getComparedTotal = useCallback((items, prevItems, fallbackTotal) => {
    const comparedItems = getComparedItems(items, prevItems);
    return {
      curr: fallbackTotal?.curr ?? comparedItems.reduce((sum, item) => sum + Number(item?.curr || 0), 0),
      prev: comparedItems.reduce((sum, item) => sum + Number(item?.prev || 0), 0),
    };
  }, [getComparedItems]);

  const comparedData = useMemo(() => ({
    assetsCurrentItems: getComparedItems(summary?.assets?.current?.items, prevSummary?.assets?.current?.items),
    assetsCurrentTotal: getComparedTotal(summary?.assets?.current?.items, prevSummary?.assets?.current?.items, summary?.assets?.current?.total),
    assetsNonCurrentItems: getComparedItems(summary?.assets?.non_current?.items, prevSummary?.assets?.non_current?.items),
    assetsNonCurrentTotal: getComparedTotal(summary?.assets?.non_current?.items, prevSummary?.assets?.non_current?.items, summary?.assets?.non_current?.total),
    liabilitiesCurrentItems: getComparedItems(summary?.liabilities?.current?.items, prevSummary?.liabilities?.current?.items),
    liabilitiesCurrentTotal: getComparedTotal(summary?.liabilities?.current?.items, prevSummary?.liabilities?.current?.items, summary?.liabilities?.current?.total),
    liabilitiesNonCurrentItems: getComparedItems(summary?.liabilities?.non_current?.items, prevSummary?.liabilities?.non_current?.items),
    liabilitiesNonCurrentTotal: getComparedTotal(summary?.liabilities?.non_current?.items, prevSummary?.liabilities?.non_current?.items, summary?.liabilities?.non_current?.total),
    equityItems: getComparedItems(summary?.equity?.items, prevSummary?.equity?.items),
    equityTotal: getComparedTotal(summary?.equity?.items, prevSummary?.equity?.items, summary?.equity?.total),
    incomeItems: getComparedItems(summary?.income?.items, prevSummary?.income?.items),
    incomeTotal: getComparedTotal(summary?.income?.items, prevSummary?.income?.items, summary?.income?.total),
    cogsItems: getComparedItems(profitLossSections.cogs.items, prevSummary?.expenses?.items),
    cogsTotal: getComparedTotal(profitLossSections.cogs.items, prevSummary?.expenses?.items, profitLossSections.cogs.total),
    operatingExpenseItems: getComparedItems(profitLossSections.operatingExpenses.items, prevSummary?.expenses?.items),
    operatingExpenseTotal: getComparedTotal(profitLossSections.operatingExpenses.items, prevSummary?.expenses?.items, profitLossSections.operatingExpenses.total),
  }), [getComparedItems, getComparedTotal, prevSummary, profitLossSections, summary]);

  // ── KPI Cards ──────────────────────────────────────────────
  const kpiCards = useMemo(() => {
    if (!summary) return [];
    const tA = summary.assets?.total?.curr || 0;
    const rev = summary.income?.total?.curr || 0;
    const gp = rev - (profitLossSections.cogs.total?.curr || 0);
    const net = summary.profit_loss?.net_profit_loss?.curr || 0;
    return [
      { label: "รายได้รวม", value: rev, icon: "💰", color: T.blue, bg: T.blueLight },
      { label: "กำไรขั้นต้น", value: gp, icon: "📈", color: T.green, bg: T.greenLight },
      { label: "กำไรสุทธิ", value: net, icon: "💎", color: net >= 0 ? T.green : T.red, bg: net >= 0 ? T.greenLight : T.redLight },
      { label: "สินทรัพย์รวม", value: tA, icon: "🏦", color: T.amber, bg: T.amberLight },
    ];
  }, [profitLossSections, summary]);

  // ── Section renderer ───────────────────────────────────────
  const renderSection = (title, color, items, total) => (
    <div style={{ marginBottom: 4 }}>
      {title && (
        <div style={{ padding: "8px 14px 6px", fontWeight: 800, color, fontSize: 12,
          background: color + "10", letterSpacing: 0.5, textTransform: "uppercase" }}>
          {title}
        </div>
      )}
      {(items || []).map((item, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "7px 14px 7px 28px",
          fontSize: 13, borderBottom: `1px solid ${T.border}`, background: i % 2 === 0 ? "#fff" : "#fafbfc",
          transition: "background 0.1s" }}
          onMouseEnter={e => e.currentTarget.style.background = T.blueLight}
          onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? "#fff" : "#fafbfc"}
        >
          <span style={{ color: T.text }}>{item.label || item.code}</span>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right", color: T.text, fontWeight: 600 }}>{fmt(item.curr)}</span>
            {showPrev && <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right", color: T.textSub }}>{fmt(item.prev)}</span>}
            {showPrev && <span style={{ minWidth: 70, textAlign: "right" }}>{pctBadge(item.curr, item.prev)}</span>}
          </div>
        </div>
      ))}
      {total && (
        <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 14px 9px 28px",
          background: color + "12", borderTop: `1.5px solid ${color}40` }}>
          <span style={{ fontWeight: 700, color, fontSize: 13 }}>รวม{title}</span>
          <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
            <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right", fontWeight: 800, color }}>{fmt(total.curr)}</span>
            {showPrev && <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right", fontWeight: 700, color: T.textSub }}>{fmt(total.prev)}</span>}
            {showPrev && <span style={{ minWidth: 70, textAlign: "right" }}>{pctBadge(total.curr, total.prev)}</span>}
          </div>
        </div>
      )}
    </div>
  );

  const GrandTotal = ({ label, curr, prev, color }) => (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 14px",
      background: color + "18", borderTop: `2px solid ${color}`, fontWeight: 900, fontSize: 14, color }}>
      <span>{label}</span>
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right" }}>{fmt(curr)}</span>
        {showPrev && <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right", color: T.textSub, fontWeight: 700, fontSize: 13 }}>{fmt(prev)}</span>}
        {showPrev && <span style={{ minWidth: 70, textAlign: "right" }}>{pctBadge(curr, prev)}</span>}
      </div>
    </div>
  );

  const colHeader = (
    <div style={{ display: "flex", justifyContent: "flex-end", padding: "10px 14px",
      borderBottom: `1.5px solid ${T.border}`, gap: 16 }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: T.textSub, minWidth: 120, textAlign: "right" }}>ปีปัจจุบัน (บาท)</span>
      {showPrev && <span style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, minWidth: 120, textAlign: "right" }}>ปีเปรียบเทียบ (บาท)</span>}
      {showPrev && <span style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, minWidth: 70, textAlign: "right" }}>เปลี่ยนแปลง</span>}
    </div>
  );

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader
        title="งบการเงิน"
        subtitle="แสดงงบฐานะการเงิน งบกำไรขาดทุน และงบเปลี่ยนแปลงส่วนของผู้ถือหุ้น จาก Sum Lead"
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            {fileId && (
              <Btn onClick={recompute} disabled={recomputing}>
                {recomputing ? <Spinner size={14} /> : "🔄"} คำนวณใหม่
              </Btn>
            )}
            {fileId && (
              <Btn onClick={saveSnapshot} disabled={savingSnapshot}>
                {savingSnapshot ? <Spinner size={14} /> : "💾"} บันทึกงบปีนี้
              </Btn>
            )}
            <Btn variant="default">📄 ส่งออก PDF</Btn>
          </div>
        }
      />

      {/* File selectors */}
      <Card style={{ padding: "16px 22px", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 16, alignItems: "flex-end", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.5 }}>
              ปีปัจจุบัน
            </label>
            <select value={fileId} onChange={(e) => setFileId(e.target.value)}
              style={{ width: "100%", border: `1.5px solid ${fileId ? T.blue : T.border}`, borderRadius: T.r,
                padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none",
                background: fileId ? T.blueLight : "#fff" }}>
              <option value="">— เลือกไฟล์งบทดลอง —</option>
              {files.map((f) => <option key={f.id} value={f.id}>{f.original_name}</option>)}
            </select>
          </div>
          {coverData && (
            <div style={{ fontSize: 13, color: T.textSub, paddingBottom: 2 }}>
              <strong style={{ color: T.text }}>{coverData.company?.name}</strong>
              {coverData.financial_year && (
                <span style={{ marginLeft: 6, background: T.goldLight, color: T.amber, padding: "2px 8px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>
                  ปี {coverData.financial_year}
                </span>
              )}
            </div>
          )}
        </div>
        <div style={{ marginTop: 10, fontSize: 12, color: T.textSub }}>
          {showPrev
            ? `ระบบดึงยอดเปรียบเทียบอัตโนมัติจาก snapshot งบปี ${prevSummary?.financial_year || "-"}`
            : "ยังไม่พบ snapshot งบปีก่อนของบริษัทนี้ ระบบจะแสดงเฉพาะปีปัจจุบันจนกว่าจะบันทึกงบของปีก่อน"}
        </div>
      </Card>

      {!fileId ? (
        <Card><Empty icon="⚖" title="เลือกไฟล์เพื่อดูงบการเงิน" desc="ต้องมีชีท 'Sum Lead' ในไฟล์" /></Card>
      ) : loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}><Spinner size={40} /></div>
      ) : !summary ? (
        <Alert type="warning">ไม่พบข้อมูล Sum Lead สำหรับไฟล์นี้ กรุณา 'คำนวณใหม่' หรือตรวจสอบชีทในไฟล์</Alert>
      ) : (
        <>
          {/* Balance check alert */}
          {summary.checks && (
            <div style={{ marginBottom: 20 }}>
              {summary.checks.balance_sheet_balanced
                ? <Alert type="success">✅ งบดุลสมดุล — สินทรัพย์ = หนี้สิน + ส่วนของผู้ถือหุ้น</Alert>
                : <Alert type="warning">⚠ {summary.checks.issues?.join(" | ")}</Alert>}
            </div>
          )}

          {/* KPI Cards */}
          {kpiCards.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 24 }}>
              {kpiCards.map((k) => (
                <Card key={k.label} style={{ padding: "18px 20px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{ width: 44, height: 44, background: k.bg, borderRadius: 12,
                      display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>
                      {k.icon}
                    </div>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 900, color: k.color, fontFamily: T.mono, lineHeight: 1 }}>
                        {k.value === 0 ? "–" : (Math.abs(k.value) >= 1e6
                          ? `${(k.value / 1e6).toFixed(1)} ล้าน`
                          : fmt(k.value))}
                      </div>
                      <div style={{ fontSize: 11, color: T.textSub, marginTop: 3, fontWeight: 600 }}>{k.label}</div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Tab bar */}
          <div style={{ display: "flex", gap: 4, borderBottom: `2px solid ${T.border}`, marginBottom: 16 }}>
            {[["bs", "⚖ งบฐานะการเงิน"], ["pl", "💲 งบกำไรขาดทุน"], ["equity", "◈ ส่วนของผู้ถือหุ้น"]].map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)} style={{
                padding: "9px 20px", fontSize: 13, fontWeight: tab === k ? 700 : 600, cursor: "pointer",
                background: "none", border: "none", borderBottom: tab === k ? `2px solid ${T.blue}` : "2px solid transparent",
                color: tab === k ? T.blue : T.textSub, fontFamily: T.font, marginBottom: -2, transition: "all 0.15s",
              }}>{label}</button>
            ))}
          </div>

          {/* Balance Sheet — 2-column layout */}
          {tab === "bs" && summary.assets && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
              {/* Assets */}
              <Card>
                <div style={{ padding: "13px 18px", borderBottom: `1px solid ${T.border}`,
                  display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 18 }}>🏦</span>
                  <span style={{ fontWeight: 800, fontSize: 14, color: T.text }}>สินทรัพย์</span>
                  <span style={{ marginLeft: "auto", fontFamily: T.mono, fontWeight: 800, fontSize: 14, color: T.blue }}>
                    {fmt(summary.assets.total?.curr)}
                  </span>
                </div>
                {colHeader}
                {renderSection("สินทรัพย์หมุนเวียน", T.blue, comparedData.assetsCurrentItems, comparedData.assetsCurrentTotal)}
                {renderSection("สินทรัพย์ไม่หมุนเวียน", "#0284c7", comparedData.assetsNonCurrentItems, comparedData.assetsNonCurrentTotal)}
                <GrandTotal label="รวมสินทรัพย์" curr={summary.assets.total?.curr} prev={(comparedData.assetsCurrentTotal.prev || 0) + (comparedData.assetsNonCurrentTotal.prev || 0)} color={T.blue} />
              </Card>

              {/* Liabilities + Equity */}
              <Card>
                <div style={{ padding: "13px 18px", borderBottom: `1px solid ${T.border}`,
                  display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 18 }}>⚖</span>
                  <span style={{ fontWeight: 800, fontSize: 14, color: T.text }}>หนี้สินและส่วนของผู้ถือหุ้น</span>
                  <span style={{ marginLeft: "auto", fontFamily: T.mono, fontWeight: 800, fontSize: 14, color: T.red }}>
                    {fmt((summary.liabilities?.total?.curr || 0) + (summary.equity?.total?.curr || 0))}
                  </span>
                </div>
                {colHeader}
                {renderSection("หนี้สินหมุนเวียน", T.red, comparedData.liabilitiesCurrentItems, comparedData.liabilitiesCurrentTotal)}
                {renderSection("หนี้สินไม่หมุนเวียน", "#be123c", comparedData.liabilitiesNonCurrentItems, comparedData.liabilitiesNonCurrentTotal)}
                <GrandTotal label="รวมหนี้สิน" curr={summary.liabilities?.total?.curr} prev={(comparedData.liabilitiesCurrentTotal.prev || 0) + (comparedData.liabilitiesNonCurrentTotal.prev || 0)} color={T.red} />
                <div style={{ height: 6 }} />
                {renderSection("ส่วนของผู้ถือหุ้น", T.green, comparedData.equityItems, null)}
                <GrandTotal label="รวมส่วนของผู้ถือหุ้น" curr={summary.equity?.total?.curr} prev={comparedData.equityTotal.prev} color={T.green} />
                <GrandTotal
                  label="รวมหนี้สินและส่วนของผู้ถือหุ้น"
                  curr={(summary.liabilities?.total?.curr || 0) + (summary.equity?.total?.curr || 0)}
                  prev={(comparedData.liabilitiesCurrentTotal.prev || 0) + (comparedData.liabilitiesNonCurrentTotal.prev || 0) + (comparedData.equityTotal.prev || 0)}
                  color={T.green}
                />
              </Card>
            </div>
          )}

          {/* Income Statement */}
          {tab === "pl" && (
            <Card>
              {colHeader}
              {renderSection("รายได้", T.green, comparedData.incomeItems, comparedData.incomeTotal)}
              {renderSection("ต้นทุนขาย", T.red, comparedData.cogsItems, comparedData.cogsTotal)}

              {/* Gross Profit row */}
              {summary.income?.total && (() => {
                const gp = (summary.income.total.curr || 0) - (profitLossSections.cogs.total?.curr || 0);
                const gpPrev = (comparedData.incomeTotal.prev || 0) - (comparedData.cogsTotal.prev || 0);
                return (
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px",
                    background: T.greenLight, borderTop: `1.5px solid ${T.green}`, borderBottom: `1px solid ${T.border}` }}>
                    <span style={{ fontWeight: 800, color: T.green, fontSize: 13 }}>กำไรขั้นต้น</span>
                    <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                      <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right", fontWeight: 800, color: T.green }}>{fmt(gp)}</span>
                      {showPrev && <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right", color: T.textSub, fontWeight: 700 }}>{fmt(gpPrev)}</span>}
                      {showPrev && <span style={{ minWidth: 70, textAlign: "right" }}>{pctBadge(gp, gpPrev)}</span>}
                    </div>
                  </div>
                );
              })()}

              {renderSection("ค่าใช้จ่ายในการดำเนินงาน", T.amber, comparedData.operatingExpenseItems, comparedData.operatingExpenseTotal)}

              <div style={{ display: "flex", justifyContent: "space-between", padding: "14px",
                background: "#dbeafe", borderTop: `2px solid ${T.blue}`, fontWeight: 900, fontSize: 14, color: T.blue }}>
                <span>กำไร(ขาดทุน)สุทธิ</span>
                <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                  <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right" }}>{fmt(summary.profit_loss?.net_profit_loss?.curr)}</span>
                  {showPrev && <span style={{ fontFamily: T.mono, minWidth: 120, textAlign: "right", color: T.textSub, fontSize: 13 }}>{fmt((comparedData.incomeTotal.prev || 0) - (comparedData.cogsTotal.prev || 0) - (comparedData.operatingExpenseTotal.prev || 0))}</span>}
                  {showPrev && <span style={{ minWidth: 70, textAlign: "right" }}>{pctBadge(summary.profit_loss?.net_profit_loss?.curr, (comparedData.incomeTotal.prev || 0) - (comparedData.cogsTotal.prev || 0) - (comparedData.operatingExpenseTotal.prev || 0))}</span>}
                </div>
              </div>
            </Card>
          )}

          {/* Equity Changes */}
          {tab === "equity" && (
            <Card>
              <div style={{ padding: "13px 18px", borderBottom: `1px solid ${T.border}` }}>
                <span style={{ fontWeight: 800, fontSize: 14, color: T.text }}>◈ งบแสดงการเปลี่ยนแปลงส่วนของผู้ถือหุ้น</span>
              </div>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr>
                      {["รายการ", "ทุนที่ออกและชำระแล้ว", "กำไร(ขาดทุน)สะสม", "รวมส่วนของผู้ถือหุ้น"].map((h) => (
                        <th key={h} style={{ padding: "9px 14px", background: T.bg, fontWeight: 700, color: T.textSub,
                          fontSize: 11, textAlign: h === "รายการ" ? "left" : "right",
                          borderBottom: `1.5px solid ${T.border}`, whiteSpace: "nowrap" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(summary.equity?.items || []).map((item, i) => {
                      const isClose = item.label?.includes("ปิด") || item.label?.includes("สิ้น");
                      const isOpen  = item.label?.includes("เปิด") || item.label?.includes("ต้น");
                      return (
                        <tr key={i} style={{ background: isClose ? T.navy : isOpen ? T.bg : "#fff" }}>
                          <td style={{ padding: "11px 14px", color: isClose ? "#fff" : T.text, fontWeight: isClose || isOpen ? 700 : 400, borderBottom: `1px solid ${isClose ? "rgba(255,255,255,0.1)" : T.border}`, borderTop: isClose ? `2px solid ${T.blue}` : "none" }}>{item.label}</td>
                          <td style={{ padding: "11px 14px", textAlign: "right", fontFamily: T.mono, color: isClose ? "#fff" : T.textSub, borderBottom: `1px solid ${isClose ? "rgba(255,255,255,0.1)" : T.border}`, borderTop: isClose ? `2px solid ${T.blue}` : "none" }}>–</td>
                          <td style={{ padding: "11px 14px", textAlign: "right", fontFamily: T.mono, color: isClose ? "#fff" : T.text, fontWeight: isClose || isOpen ? 700 : 400, borderBottom: `1px solid ${isClose ? "rgba(255,255,255,0.1)" : T.border}`, borderTop: isClose ? `2px solid ${T.blue}` : "none" }}>{fmt(item.curr)}</td>
                          <td style={{ padding: "11px 14px", textAlign: "right", fontFamily: T.mono, color: isClose ? "#fff" : T.text, fontWeight: 800, borderBottom: `1px solid ${isClose ? "rgba(255,255,255,0.1)" : T.border}`, borderTop: isClose ? `2px solid ${T.blue}` : "none" }}>{fmt(item.curr)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PAGE: หมายเหตุประกอบงบการเงิน
// ══════════════════════════════════════════════════════════════
function NotesPage() {
  return <NotesExplorerPage />;
/*
  const [files, setFiles] = useState([]);
  const [fileId, setFileId] = useState("");
  const [notes, setNotes] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ mapped_group_code: "", note_title: "", note_type: "STANDARD_TABLE", description_top: "", description_bottom: "", table_headers: [], table_rows: [] });
  const [saving, setSaving] = useState(false);
  const [expanded, setExpanded] = useState({});

  useEffect(() => {
  API.get("/files")
    .then(({ data }) => setFiles(Array.isArray(data) ? data : data.data || []))
    .catch(() => setFiles([]));

  API.get("/fin-notes/1/group-codes")
    .then(({ data }) => {
      const payload = data?.data ?? data;
      setGroups(Array.isArray(payload) ? payload : payload?.rows || []);
    })
    .catch(() => setGroups([]));
}, []);

const loadNotes = useCallback(async (id) => {
  if (!id) return;
  setLoading(true);
  try {
    const { data } = await API.get(`/fin-notes/${id}`);
    setNotes(Array.isArray(data) ? data : data.data || []);
  } catch {
    setNotes([]);
  }
  setLoading(false);
}, []);

  useEffect(() => { if (fileId) loadNotes(fileId); }, [fileId, loadNotes]);

  const generateAI = async () => {
    if (!fileId) return alert("กรุณาเลือกไฟล์");
    setGenerating(true);
    setAiResult("");
    try {
      const { data } = await API.post("/n8n/note-balancesheet", { excel_file_id: fileId });
      setAiResult(JSON.stringify(data, null, 2));
      loadNotes(fileId);
    } catch (e) {
      setAiResult("❌ เกิดข้อผิดพลาด: " + (e.response?.data?.error || e.message));
    }
    setGenerating(false);
  };

  const openAdd = () => {
    setForm({ mapped_group_code: "", note_title: "", note_type: "STANDARD_TABLE", description_top: "", description_bottom: "", table_headers: [], table_rows: [] });
    setModal("add");
  };

  const saveNote = async () => {
  if (!form.mapped_group_code || !form.note_title) {
    return alert("กรุณากรอกข้อมูลให้ครบ");
  }

  setSaving(true);
  try {
    if (modal === "add") {
      await API.post(`/fin-notes/${fileId}`, form);
    } else {
      await API.put(`/fin-notes/${fileId}/${modal.id}`, form);
    }
    setModal(null);
    loadNotes(fileId);
  } catch (e) {
    alert("บันทึกไม่สำเร็จ: " + (e.response?.data?.error || e.message));
  }
  setSaving(false);
};

  const deleteNote = async (noteId) => {
  if (!window.confirm("ลบหมายเหตุนี้ใช่ไหม?")) return;

  try {
    await API.delete(`/fin-notes/${fileId}/${noteId}`);
    loadNotes(fileId);
  } catch (e) {
    alert("ลบไม่สำเร็จ: " + (e.response?.data?.error || e.message));
  }
};
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleExpand = (id) => setExpanded((e) => ({ ...e, [id]: !e[id] }));

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader
        title="หมายเหตุประกอบงบการเงิน"
        subtitle="Notes to Financial Statements — สร้างด้วย AI หรือเพิ่มเอง"
        actions={
          <div style={{ display: "flex", gap: 8 }}>
            {fileId && <Btn onClick={openAdd}>＋ เพิ่มหมายเหตุ</Btn>}
            <Btn variant="primary" onClick={generateAI} disabled={generating || !fileId}
              style={{ background: `linear-gradient(135deg,${T.blue},${T.purple})`, border: "none" }}>
              {generating ? <><Spinner size={14} /> กำลังสร้าง...</> : "✨ สร้างด้วย AI"}
            </Btn>
          </div>
        }
      />

      <Card style={{ padding: "16px 20px", marginBottom: 20 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div style={{ flex: 1, maxWidth: 360 }}>
            <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase" }}>เลือกไฟล์</label>
            <select value={fileId} onChange={(e) => setFileId(e.target.value)}
              style={{ width: "100%", border: `1.5px solid ${fileId ? T.blue : T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none", background: fileId ? T.blueLight : "#fff" }}>
              <option value="">— เลือกไฟล์ —</option>
              {files.map((f) => <option key={f.id} value={f.id}>{f.original_name}</option>)}
            </select>
          </div>
          {notes.length > 0 && <span style={{ fontSize: 13, color: T.textSub }}>มี {notes.length} หมายเหตุ</span>}
        </div>
      </Card>

      {aiResult && (
        <div style={{ marginBottom: 16 }}>
          <Alert type={aiResult.startsWith("❌") ? "error" : "success"}>
            {aiResult.startsWith("❌") ? aiResult : "✅ AI สร้างหมายเหตุสำเร็จ! รีเฟรชรายการแล้ว"}
          </Alert>
        </div>
      )}

      {!fileId ? (
        <Card><Empty icon="📝" title="เลือกไฟล์เพื่อดูหมายเหตุ" /></Card>
      ) : loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}><Spinner size={32} /></div>
      ) : notes.length === 0 ? (
        <Card>
          <Empty icon="📄" title="ยังไม่มีหมายเหตุประกอบงบ"
            desc="กดปุ่ม 'สร้างด้วย AI' เพื่อให้ระบบสร้างอัตโนมัติ หรือกด 'เพิ่มหมายเหตุ' เพื่อเพิ่มเอง" />
        </Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {notes.map((note) => (
            <Card key={note.id} style={{ overflow: "hidden" }}>
              <div style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer", borderBottom: expanded[note.id] ? `1px solid ${T.border}` : "none" }}
                onClick={() => toggleExpand(note.id)}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div style={{ width: 32, height: 32, background: T.navy, color: T.gold, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 900 }}>
                    {note.note_number || "–"}
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: T.text }}>{note.note_title}</div>
                    <div style={{ fontSize: 11, color: T.textSub, marginTop: 2 }}>
                      <span style={{ background: T.purpleLight, color: T.purple, padding: "1px 7px", borderRadius: 8, fontWeight: 600, marginRight: 6 }}>{note.mapped_group_code}</span>
                      {note.group_name_from_master || note.mapped_group_code}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <Btn size="sm" onClick={(e) => { e.stopPropagation(); setForm({ ...note }); setModal(note); }}>✏</Btn>
                  <Btn size="sm" variant="danger" onClick={(e) => { e.stopPropagation(); deleteNote(note.id); }}>🗑</Btn>
                  <span style={{ color: T.textMuted, fontSize: 16 }}>{expanded[note.id] ? "▲" : "▼"}</span>
                </div>
              </div>

              {expanded[note.id] && (
                <div style={{ padding: "16px 18px" }}>
                  {note.description_top && <p style={{ fontSize: 13, color: T.text, marginBottom: 12 }}>{note.description_top}</p>}
                  {(note.table_rows || []).length > 0 && (
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead>
                        <tr>
                          {(note.table_headers || ["รายการ", "ปีปัจจุบัน", "ปีก่อน"]).map((h, i) => (
                            <Th key={i} right={i > 0}>{h}</Th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {note.table_rows.map((row, i) => (
                          <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}>
                            {(Array.isArray(row) ? row : Object.values(row)).map((cell, j) => (
                              <td key={j} style={{ padding: "7px 14px", borderBottom: `1px solid ${T.border}`, textAlign: j > 0 ? "right" : "left", fontFamily: j > 0 ? T.mono : T.font }}>
                                {typeof cell === "number" ? fmt(cell) : cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  {note.description_bottom && <p style={{ fontSize: 13, color: T.textSub, marginTop: 12 }}>{note.description_bottom}</p>}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {modal !== null && (
        <div onClick={() => setModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.55)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: T.surface, borderRadius: T.rXl, width: "100%", maxWidth: 600, maxHeight: "90vh", overflow: "auto", boxShadow: T.shadowLg }}>
            <div style={{ background: `linear-gradient(135deg,${T.navy},${T.navyLight})`, padding: "18px 24px", display: "flex", justifyContent: "space-between" }}>
              <div style={{ color: "#fff", fontWeight: 800, fontSize: 16 }}>{modal === "add" ? "➕ เพิ่มหมายเหตุ" : "✏ แก้ไขหมายเหตุ"}</div>
              <button onClick={() => setModal(null)} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", width: 32, height: 32, borderRadius: "50%", cursor: "pointer" }}>✕</button>
            </div>
            <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
              {[
                { label: "หมวดบัญชี (group_code) *", key: "mapped_group_code", type: "select" },
                { label: "ชื่อหมายเหตุ *", key: "note_title" },
                { label: "ประเภท", key: "note_type", type: "select2" },
                { label: "คำอธิบายบน", key: "description_top", multiline: true },
                { label: "คำอธิบายล่าง", key: "description_bottom", multiline: true },
              ].map((f) => (
                <div key={f.key}>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase" }}>{f.label}</label>
                  {f.type === "select" ? (
                    <select value={form[f.key] || ""} onChange={(e) => setF(f.key, e.target.value)}
                      style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none" }}>
                      <option value="">— เลือก —</option>
                      {groups.map((g) => <option key={g.group_code} value={g.group_code}>{g.group_code} — {g.group_name}</option>)}
                    </select>
                  ) : f.type === "select2" ? (
                    <select value={form[f.key] || "STANDARD_TABLE"} onChange={(e) => setF(f.key, e.target.value)}
                      style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none" }}>
                      <option value="TEXT_ONLY">TEXT_ONLY</option>
                      <option value="STANDARD_TABLE">STANDARD_TABLE</option>
                      <option value="COMPLEX_TABLE">COMPLEX_TABLE</option>
                    </select>
                  ) : f.multiline ? (
                    <textarea value={form[f.key] || ""} onChange={(e) => setF(f.key, e.target.value)} rows={3}
                      style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none", boxSizing: "border-box", resize: "vertical" }} />
                  ) : (
                    <input value={form[f.key] || ""} onChange={(e) => setF(f.key, e.target.value)}
                      style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none", boxSizing: "border-box" }} />
                  )}
                </div>
              ))}
            </div>
            <div style={{ padding: "14px 24px", borderTop: `1px solid ${T.border}`, display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn onClick={() => setModal(null)}>ยกเลิก</Btn>
              <Btn variant="primary" onClick={saveNote} disabled={saving}>{saving ? "⏳" : "💾"} บันทึก</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
*/
}

// ══════════════════════════════════════════════════════════════
// PAGE: ตั้งค่า (Document Cover + Company)
// ══════════════════════════════════════════════════════════════
function NotesExplorerPage() {
  const [files, setFiles] = useState([]);
  const [groups, setGroups] = useState([]);
  const [fileId, setFileId] = useState("");
  const [compareFileId, setCompareFileId] = useState("");
  const [summaryRows, setSummaryRows] = useState([]);
  const [compareSummaryRows, setCompareSummaryRows] = useState([]);
  const [selectedGroupCode, setSelectedGroupCode] = useState("");
  const [detail, setDetail] = useState(null);
  const [compareDetail, setCompareDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ mapped_group_code: "", note_title: "", note_type: "STANDARD_TABLE", description_top: "", description_bottom: "" });
  const [saving, setSaving] = useState(false);

  const deriveYearFromFileName = useCallback((name) => {
    const matches = String(name || "").match(/(?:^|[^0-9])(25\d{2}|20\d{2})(?=[^0-9]|$)/g);
    if (!matches?.length) return "";
    const yearMatch = matches[matches.length - 1].match(/(25\d{2}|20\d{2})/);
    return yearMatch?.[1] || "";
  }, []);

  useEffect(() => {
    API.get("/files").then(({ data }) => setFiles(Array.isArray(data) ? data : data.data || [])).catch(() => setFiles([]));
    API.get("/fin-notes/1/group-codes")
      .then(({ data }) => {
        const payload = data?.data ?? data;
        setGroups(Array.isArray(payload) ? payload : payload?.rows || []);
      })
      .catch(() => setGroups([]));
  }, []);

  const selectedFile = useMemo(() => files.find((f) => String(f.id) === String(fileId)) || null, [files, fileId]);
  const selectedCompareFile = useMemo(() => files.find((f) => String(f.id) === String(compareFileId)) || null, [files, compareFileId]);

  const loadSummary = useCallback(async (id, setter) => {
    if (!id) return setter([]);
    const { data } = await API.get(`/fin-notes/${id}/summary`);
    setter(Array.isArray(data) ? data : data.data || []);
  }, []);

  useEffect(() => {
    if (!fileId) return setSummaryRows([]);
    setLoading(true);
    loadSummary(fileId, setSummaryRows).catch(() => setSummaryRows([])).finally(() => setLoading(false));
  }, [fileId, loadSummary]);

  useEffect(() => {
    if (!compareFileId) return setCompareSummaryRows([]);
    loadSummary(compareFileId, setCompareSummaryRows).catch(() => setCompareSummaryRows([]));
  }, [compareFileId, loadSummary]);

  useEffect(() => {
    if (!fileId || !files.length || compareFileId) return;
    const currentYear = Number(deriveYearFromFileName(selectedFile?.original_name) || selectedFile?.financial_year || 0);
    if (!currentYear) return;
    const fallback = files.find((f) => {
      if (String(f.id) === String(fileId)) return false;
      const year = Number(deriveYearFromFileName(f.original_name) || f.financial_year || 0);
      return year === currentYear - 1;
    });
    if (fallback) setCompareFileId(String(fallback.id));
  }, [fileId, files, compareFileId, deriveYearFromFileName, selectedFile]);

  useEffect(() => {
    if (summaryRows.length && !summaryRows.find((row) => row.group_code === selectedGroupCode)) {
      setSelectedGroupCode(summaryRows[0].group_code);
    }
  }, [summaryRows, selectedGroupCode]);

  useEffect(() => {
    if (!fileId || !selectedGroupCode) {
      setDetail(null);
      setCompareDetail(null);
      return;
    }
    setDetailLoading(true);
    Promise.allSettled([
      API.get(`/fin-notes/${fileId}/detail/${encodeURIComponent(selectedGroupCode)}`),
      compareFileId ? API.get(`/fin-notes/${compareFileId}/detail/${encodeURIComponent(selectedGroupCode)}`) : Promise.resolve({ data: { data: null } }),
    ]).then(([currentRes, prevRes]) => {
      setDetail(currentRes.value?.data?.data || null);
      setCompareDetail(prevRes.value?.data?.data || null);
    }).finally(() => setDetailLoading(false));
  }, [fileId, compareFileId, selectedGroupCode]);

  const compareMap = useMemo(() => new Map(compareSummaryRows.map((row) => [row.group_code, row])), [compareSummaryRows]);
  const selectedSummary = useMemo(() => summaryRows.find((row) => row.group_code === selectedGroupCode) || null, [summaryRows, selectedGroupCode]);

  const mergedAccounts = useMemo(() => {
    const map = new Map();
    (detail?.accounts || []).forEach((item) => {
      const key = item.account_code || item.account_name;
      map.set(key, { account_code: item.account_code, account_name: item.account_name, current_amount: Number(item.current_amount || 0), compare_amount: 0 });
    });
    (compareDetail?.accounts || []).forEach((item) => {
      const key = item.account_code || item.account_name;
      const next = map.get(key) || { account_code: item.account_code, account_name: item.account_name, current_amount: 0, compare_amount: 0 };
      next.compare_amount = Number(item.current_amount || 0);
      map.set(key, next);
    });
    return Array.from(map.values());
  }, [detail, compareDetail]);

  const generateAI = async () => {
    if (!fileId) return alert("กรุณาเลือกไฟล์");
    setGenerating(true);
    setAiResult("");
    try {
      const { data } = await API.post("/n8n/note-balancesheet", { excel_file_id: fileId });
      setAiResult(JSON.stringify(data, null, 2));
      await loadSummary(fileId, setSummaryRows);
    } catch (e) {
      setAiResult("❌ เกิดข้อผิดพลาด: " + (e.response?.data?.error || e.message));
    }
    setGenerating(false);
  };

  const openAdd = () => {
    setForm({
      mapped_group_code: selectedGroupCode || "",
      note_title: selectedSummary?.note_title || selectedSummary?.group_name || "",
      note_type: "STANDARD_TABLE",
      description_top: selectedSummary?.description_top || "",
      description_bottom: selectedSummary?.description_bottom || "",
    });
    setModal(true);
  };

  const saveNote = async () => {
    if (!form.mapped_group_code || !form.note_title) return alert("กรุณากรอกข้อมูลให้ครบ");
    setSaving(true);
    try {
      await API.post(`/fin-notes/${fileId}`, form);
      setModal(false);
      await loadSummary(fileId, setSummaryRows);
    } catch (e) {
      alert("บันทึกไม่สำเร็จ: " + (e.response?.data?.error || e.message));
    }
    setSaving(false);
  };

  const setF = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader
        title="หมายเหตุประกอบงบการเงิน"
        subtitle={`Notes to Financial Statements${selectedFile ? ` — ปีบัญชี ${deriveYearFromFileName(selectedFile.original_name) || selectedFile.financial_year || "-"}` : ""}`}
        actions={<div style={{ display: "flex", gap: 8 }}>{fileId && <Btn onClick={openAdd}>＋ เพิ่มหมายเหตุ</Btn>}<Btn variant="primary" onClick={generateAI} disabled={generating || !fileId} style={{ background: `linear-gradient(135deg,${T.blue},${T.purple})`, border: "none" }}>{generating ? <><Spinner size={14} /> กำลังสร้าง...</> : "✨ สร้างด้วย AI"}</Btn></div>}
      />

      <Card style={{ padding: "16px 20px", marginBottom: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div>
            <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase" }}>ปัจจุบัน</label>
            <select value={fileId} onChange={(e) => setFileId(e.target.value)} style={{ width: "100%", border: `1.5px solid ${fileId ? T.blue : T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none", background: fileId ? T.blueLight : "#fff" }}>
              <option value="">— เลือกไฟล์ —</option>
              {files.map((f) => <option key={f.id} value={f.id}>{f.original_name}{deriveYearFromFileName(f.original_name) ? ` (${deriveYearFromFileName(f.original_name)})` : ""}</option>)}
            </select>
          </div>
          <div>
            <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase" }}>ปีเปรียบเทียบ</label>
            <select value={compareFileId} onChange={(e) => setCompareFileId(e.target.value)} style={{ width: "100%", border: `1.5px solid ${compareFileId ? T.amber : T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none", background: compareFileId ? "#fff7ed" : "#fff" }}>
              <option value="">— ไม่บังคับ —</option>
              {files.filter((f) => String(f.id) !== String(fileId)).map((f) => <option key={f.id} value={f.id}>{f.original_name}{deriveYearFromFileName(f.original_name) ? ` (${deriveYearFromFileName(f.original_name)})` : ""}</option>)}
            </select>
          </div>
        </div>
      </Card>

      {aiResult && <div style={{ marginBottom: 16 }}><Alert type={aiResult.startsWith("❌") ? "error" : "success"}>{aiResult.startsWith("❌") ? aiResult : "✅ AI สร้างหมายเหตุสำเร็จแล้ว"}</Alert></div>}

      {!fileId ? (
        <Card><Empty icon="📝" title="เลือกไฟล์เพื่อดูหมายเหตุ" /></Card>
      ) : loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}><Spinner size={32} /></div>
      ) : summaryRows.length === 0 ? (
        <Card><Empty icon="📄" title="ยังไม่มีรายละเอียดหมายเหตุ" desc="ไฟล์นี้ยังไม่มีข้อมูลหมวดบัญชีหรือยังไม่ได้จัดกลุ่มบัญชี" /></Card>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 18 }}>
          <Card style={{ padding: 12, alignSelf: "start", maxHeight: "calc(100vh - 240px)", overflowY: "auto" }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 12 }}>เลือกหมวดบัญชี</div>
            {summaryRows.map((row, idx) => {
              const compareRow = compareMap.get(row.group_code);
              const active = row.group_code === selectedGroupCode;
              return (
                <div key={row.group_code} onClick={() => setSelectedGroupCode(row.group_code)} style={{ border: `1.5px solid ${active ? T.blue : T.border}`, borderRadius: T.r, padding: "10px 12px", marginBottom: 8, cursor: "pointer", background: active ? T.blueLight : "#fff" }}>
                  <div style={{ display: "flex", gap: 10 }}>
                    <div style={{ width: 22, height: 22, borderRadius: 7, background: active ? T.blue : T.purple, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, flexShrink: 0 }}>{row.note_number || idx + 1}</div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontWeight: 800, fontSize: 13, color: T.text }}>{row.note_title || row.group_name}</div>
                      <div style={{ fontFamily: T.mono, color: T.textSub, fontSize: 11, marginTop: 3 }}>{fmt(row.current_total)} บาท</div>
                      {compareRow && <div style={{ fontFamily: T.mono, color: T.textMuted, fontSize: 11 }}>{fmt(compareRow.current_total)} บาท</div>}
                    </div>
                  </div>
                </div>
              );
            })}
          </Card>

          <Card style={{ padding: 18 }}>
            {selectedSummary && (
              <>
                <div style={{ fontWeight: 900, fontSize: 16, marginBottom: 14 }}>{selectedSummary.note_title || selectedSummary.group_name}</div>
                <Alert type="info" style={{ marginBottom: 16 }}>{selectedSummary.description_top || "คำอธิบายหมายเหตุยังไม่มี ระบบจะแสดงรายละเอียดจากบัญชีที่ถูกจัดกลุ่มแทน"}</Alert>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 16 }}>
                  {[{ label: "ยอดปีปัจจุบัน", value: detail?.current_total }, { label: "ยอดปีก่อน", value: compareDetail?.current_total ?? compareMap.get(selectedGroupCode)?.current_total ?? 0 }, { label: "จำนวนบัญชีย่อย", value: `${detail?.account_count || 0} รหัส` }].map((item) => (
                    <div key={item.label} style={{ padding: "12px 14px", borderRadius: T.r, background: T.blueLight, border: `1px solid ${T.border}` }}>
                      <div style={{ fontSize: 11, color: T.textSub, fontWeight: 700 }}>{item.label}</div>
                      <div style={{ marginTop: 4, fontWeight: 800, color: T.blue, fontFamily: T.mono }}>{typeof item.value === "number" ? fmt(item.value) : item.value}</div>
                    </div>
                  ))}
                </div>
                {detailLoading ? (
                  <div style={{ display: "flex", justifyContent: "center", padding: 50 }}><Spinner size={28} /></div>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead>
                        <tr>
                          <Th>รายการ</Th>
                          <Th right>{deriveYearFromFileName(selectedFile?.original_name) || selectedFile?.financial_year || "ปีปัจจุบัน"} (บาท)</Th>
                          <Th right>{deriveYearFromFileName(selectedCompareFile?.original_name) || selectedCompareFile?.financial_year || "ปีเปรียบเทียบ"} (บาท)</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {mergedAccounts.map((row, i) => (
                          <tr key={`${row.account_code}-${i}`} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}>
                            <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}` }}><div style={{ fontWeight: 700 }}>{row.account_name}</div>{row.account_code && <div style={{ fontFamily: T.mono, fontSize: 11, color: T.textSub }}>{row.account_code}</div>}</td>
                            <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}`, textAlign: "right", fontFamily: T.mono }}>{fmt(row.current_amount)}</td>
                            <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}`, textAlign: "right", fontFamily: T.mono, color: T.textSub }}>{fmt(row.compare_amount)}</td>
                          </tr>
                        ))}
                        <tr style={{ background: "#eef2ff" }}>
                          <td style={{ padding: "10px 14px", fontWeight: 900, color: T.blue }}>รวม</td>
                          <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 900, color: T.blue, fontFamily: T.mono }}>{fmt(detail?.current_total)}</td>
                          <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 900, color: T.blue, fontFamily: T.mono }}>{fmt(compareDetail?.current_total ?? compareMap.get(selectedGroupCode)?.current_total ?? 0)}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
                {selectedSummary.description_bottom && <p style={{ fontSize: 13, color: T.textSub, marginTop: 14 }}>{selectedSummary.description_bottom}</p>}
              </>
            )}
          </Card>
        </div>
      )}

      {modal && (
        <div onClick={() => setModal(false)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.55)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 20 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: T.surface, borderRadius: T.rXl, width: "100%", maxWidth: 600, maxHeight: "90vh", overflow: "auto", boxShadow: T.shadowLg }}>
            <div style={{ background: `linear-gradient(135deg,${T.navy},${T.navyLight})`, padding: "18px 24px", display: "flex", justifyContent: "space-between" }}>
              <div style={{ color: "#fff", fontWeight: 800, fontSize: 16 }}>เพิ่มหมายเหตุ</div>
              <button onClick={() => setModal(false)} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", width: 32, height: 32, borderRadius: "50%", cursor: "pointer" }}>×</button>
            </div>
            <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
              {[{ label: "หมวดบัญชี (group_code) *", key: "mapped_group_code", type: "select" }, { label: "ชื่อหมายเหตุ *", key: "note_title" }, { label: "ประเภท", key: "note_type", type: "select2" }, { label: "คำอธิบายบน", key: "description_top", multiline: true }, { label: "คำอธิบายล่าง", key: "description_bottom", multiline: true }].map((f) => (
                <div key={f.key}>
                  <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase" }}>{f.label}</label>
                  {f.type === "select" ? (
                    <select value={form[f.key] || ""} onChange={(e) => setF(f.key, e.target.value)} style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none" }}>
                      <option value="">— เลือก —</option>
                      {groups.map((g) => <option key={g.group_code} value={g.group_code}>{g.group_code} — {g.group_name}</option>)}
                    </select>
                  ) : f.type === "select2" ? (
                    <select value={form[f.key] || "STANDARD_TABLE"} onChange={(e) => setF(f.key, e.target.value)} style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none" }}>
                      <option value="TEXT_ONLY">TEXT_ONLY</option>
                      <option value="STANDARD_TABLE">STANDARD_TABLE</option>
                      <option value="COMPLEX_TABLE">COMPLEX_TABLE</option>
                    </select>
                  ) : f.multiline ? (
                    <textarea value={form[f.key] || ""} onChange={(e) => setF(f.key, e.target.value)} rows={3} style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none", boxSizing: "border-box", resize: "vertical" }} />
                  ) : (
                    <input value={form[f.key] || ""} onChange={(e) => setF(f.key, e.target.value)} style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none", boxSizing: "border-box" }} />
                  )}
                </div>
              ))}
            </div>
            <div style={{ padding: "14px 24px", borderTop: `1px solid ${T.border}`, display: "flex", gap: 10, justifyContent: "flex-end" }}>
              <Btn onClick={() => setModal(false)}>ยกเลิก</Btn>
              <Btn variant="primary" onClick={saveNote} disabled={saving}>{saving ? "..." : "บันทึก"}</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SettingsPage() {
  const [files, setFiles] = useState([]);
  const [fileId, setFileId] = useState("");
  const [companies, setCompanies] = useState([]);
  const [cover, setCover] = useState({ sme_company_id: "", financial_year: "", auditor_name: "", auditor_license: "", auditor_company_name: "", auditor_address: "", report_date: "" });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    API.get("/files").then(({ data }) => setFiles(Array.isArray(data) ? data : data.data || []));
  }, []);

  const loadCover = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    try {
      const [coverRes, compRes] = await Promise.allSettled([
        API.get(`/document-cover/${id}`),
        API.get(`/document-cover/${id}/company-list`),
      ]);
      const c = coverRes.value?.data?.data || {};
      setCover({
        sme_company_id: c.sme_company_id || "",
        financial_year: c.financial_year || "",
        auditor_name: c.auditor_name || "",
        auditor_license: c.auditor_license || "",
        auditor_company_name: c.auditor_company_name || "",
        auditor_address: c.auditor_address || "",
        report_date: c.report_date ? c.report_date.split("T")[0] : "",
      });
      const comp = compRes.value?.data;
      setCompanies(Array.isArray(comp) ? comp : comp?.data || []);
    } catch { }
    setLoading(false);
  }, []);

  useEffect(() => { if (fileId) loadCover(fileId); }, [fileId, loadCover]);

  const saveCover = async () => {
    if (!fileId) return alert("กรุณาเลือกไฟล์");
    setSaving(true);
    try {
      await API.post(`/document-cover/${fileId}`, cover);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) { alert("บันทึกไม่สำเร็จ: " + (e.response?.data?.error || e.message)); }
    setSaving(false);
  };

  const setC = (k, v) => setCover((c) => ({ ...c, [k]: v }));

  const FieldRow = ({ label, k, type = "text", options, readOnly }) => (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase" }}>{label}</label>
      {options ? (
        <select value={cover[k] || ""} onChange={(e) => setC(k, e.target.value)} disabled={readOnly}
          style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontSize: 13, fontFamily: T.font, outline: "none" }}>
          <option value="">— เลือก —</option>
          {options.map((o) => <option key={o.value || o} value={o.value || o}>{o.label || o}</option>)}
        </select>
      ) : (
        <input value={cover[k] || ""} onChange={(e) => setC(k, e.target.value)} type={type} readOnly={readOnly}
          style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontSize: 13, fontFamily: T.font, outline: "none", boxSizing: "border-box", background: readOnly ? T.bg : "#fff" }}
          onFocus={(e) => { if (!readOnly) e.target.style.border = `1.5px solid ${T.blue}`; }}
          onBlur={(e) => e.target.style.border = `1.5px solid ${T.border}`}
        />
      )}
    </div>
  );

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="ตั้งค่าหน้าปก" subtitle="Document Cover — ข้อมูลบริษัทและผู้สอบบัญชีสำหรับออกงบ" />

      <div style={{ marginBottom: 20 }}>
        <label style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase" }}>เลือกไฟล์</label>
        <select value={fileId} onChange={(e) => setFileId(e.target.value)}
          style={{ width: "100%", maxWidth: 400, border: `1.5px solid ${fileId ? T.blue : T.border}`, borderRadius: T.r, padding: "9px 12px", fontSize: 13, fontFamily: T.font, outline: "none", background: fileId ? T.blueLight : "#fff" }}>
          <option value="">— เลือกไฟล์ —</option>
          {files.map((f) => <option key={f.id} value={f.id}>{f.original_name}</option>)}
        </select>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}><Spinner size={32} /></div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <Card style={{ padding: "22px 26px" }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 18, display: "flex", alignItems: "center", gap: 8 }}>🏢 ข้อมูลบริษัทลูกค้า</div>
            <FieldRow label="บริษัทลูกค้า" k="sme_company_id" options={companies.map((c) => ({ value: c.id, label: `${c.company_name || "-"}${c.tax_id ? ` — ${c.tax_id}` : ""}`, }))}/>
            <FieldRow label="ปีบัญชี (เช่น 2567)" k="financial_year" />
            <FieldRow label="วันที่รับรองงบ" k="report_date" type="date" />
          </Card>

          <Card style={{ padding: "22px 26px" }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 18, display: "flex", alignItems: "center", gap: 8 }}>🔍 ข้อมูลผู้สอบบัญชี</div>
            <FieldRow label="ชื่อผู้สอบบัญชีรับอนุญาต" k="auditor_name" />
            <FieldRow label="เลขทะเบียน CPA" k="auditor_license" />
            <FieldRow label="สำนักงานสอบบัญชี" k="auditor_company_name" />
            <FieldRow label="ที่อยู่สำนักงาน" k="auditor_address" />
          </Card>
        </div>
      )}

      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 20 }}>
        <Btn variant="primary" onClick={saveCover} disabled={saving || !fileId}>
          {saving ? "⏳ กำลังบันทึก..." : "💾 บันทึกหน้าปก"}
        </Btn>
        {saved && (
          <span style={{ color: T.green, fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 20, height: 20, background: T.greenLight, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>✓</span>
            บันทึกสำเร็จ!
          </span>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// AI CHAT PANEL
// ══════════════════════════════════════════════════════════════
function AIChatPanel({ open, setOpen }) {
  const [msgs, setMsgs] = useState([
    { from: "bot", text: "สวัสดีครับ! ผมคือ OA Assistant พร้อมช่วยวิเคราะห์งบการเงิน ตอบคำถาม TFRS/GAAP และให้คำแนะนำด้านบัญชีไทยครับ 😊" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef();

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  const send = useCallback(async () => {
    if (!input.trim() || loading) return;
    const msg = input.trim();
    setInput("");
    setMsgs((m) => [...m, { from: "user", text: msg }]);
    setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: "คุณเป็นผู้ช่วย AI ชื่อ OA Assistant สำหรับระบบ Office Accounting ตอบภาษาไทย กระชับ ชัดเจน เชี่ยวชาญ TFRS NPAEs การบัญชีไทย งบการเงิน",
          messages: [{ role: "user", content: msg }],
        }),
      });
      const data = await res.json();
      setMsgs((m) => [...m, { from: "bot", text: data.content?.find((c) => c.type === "text")?.text || "ขออภัย ไม่สามารถตอบได้" }]);
    } catch {
      setMsgs((m) => [...m, { from: "bot", text: "❌ เกิดข้อผิดพลาด กรุณาลองใหม่" }]);
    }
    setLoading(false);
  }, [input, loading]);

  const quickQ = ["วิเคราะห์สภาพคล่อง", "Current Ratio คืออะไร", "อัตรากำไรขั้นต้น", "TFRS NPAEs"];

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} style={{
          position: "fixed", bottom: 28, right: 28, width: 54, height: 54,
          borderRadius: "50%", background: `linear-gradient(135deg,${T.blue},${T.purple})`,
          border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 22, boxShadow: "0 6px 24px rgba(37,99,235,0.4)", zIndex: 1000,
        }}>🤖</button>
      )}
      {open && (
        <div style={{ position: "fixed", bottom: 28, right: 28, width: 360, height: 530, background: T.surface, borderRadius: T.rXl, boxShadow: T.shadowLg, display: "flex", flexDirection: "column", zIndex: 1000, overflow: "hidden", border: `1px solid ${T.border}` }}>
          <div style={{ background: `linear-gradient(135deg,${T.navy},${T.navyLight})`, padding: "13px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 32, height: 32, background: T.goldLight, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🤖</div>
              <div>
                <div style={{ color: "#fff", fontWeight: 700, fontSize: 13 }}>OA Assistant</div>
                <div style={{ color: T.gold, fontSize: 10, fontWeight: 600 }}>AI Financial Expert</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", width: 30, height: 30, borderRadius: "50%", cursor: "pointer" }}>✕</button>
          </div>

          <div style={{ padding: "8px 12px", background: T.bg, display: "flex", gap: 6, flexWrap: "wrap", borderBottom: `1px solid ${T.border}` }}>
            {quickQ.map((q) => (
              <button key={q} onClick={() => { setInput(q); setTimeout(() => send(), 10); }}
                style={{ padding: "3px 10px", borderRadius: 20, border: `1px solid ${T.border}`, fontSize: 11, background: "#fff", cursor: "pointer", color: T.blue, fontFamily: T.font, fontWeight: 600 }}>{q}</button>
            ))}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "12px", display: "flex", flexDirection: "column", gap: 8 }}>
            {msgs.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.from === "user" ? "flex-end" : "flex-start" }}>
                <div style={{
                  maxWidth: "82%", padding: "9px 13px",
                  borderRadius: m.from === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                  background: m.from === "user" ? T.blue : T.bg,
                  color: m.from === "user" ? "#fff" : T.text, fontSize: 13, lineHeight: 1.5, whiteSpace: "pre-wrap",
                }}>{m.text}</div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex" }}>
                <div style={{ background: T.bg, borderRadius: "16px 16px 16px 4px", padding: "10px 16px", display: "flex", gap: 4 }}>
                  {[0, 1, 2].map((i) => <div key={i} style={{ width: 7, height: 7, background: T.textMuted, borderRadius: "50%", animation: `bounce 1.2s ${i * 0.2}s infinite` }} />)}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <div style={{ padding: "10px 12px", borderTop: `1px solid ${T.border}`, display: "flex", gap: 8 }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
              placeholder="พิมพ์คำถาม..." style={{ flex: 1, border: `1.5px solid ${T.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none" }}
              onFocus={(e) => e.target.style.border = `1.5px solid ${T.blue}`}
              onBlur={(e) => e.target.style.border = `1.5px solid ${T.border}`}
            />
            <button onClick={send} disabled={loading} style={{ width: 36, height: 36, background: T.blue, border: "none", borderRadius: 8, cursor: "pointer", color: "#fff", fontSize: 16 }}>➤</button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes bounce { 0%,100%{transform:translateY(0);opacity:0.5} 50%{transform:translateY(-5px);opacity:1} }
      `}</style>
    </>
  );
}

// ══════════════════════════════════════════════════════════════
// APP ROOT
// ══════════════════════════════════════════════════════════════
export default function App() {
  const [page, setPage] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [selectedFileId, setSelectedFileId] = useState(null);

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: T.font, background: T.bg, overflow: "hidden" }}>
      <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet" />
      <Sidebar page={page} setPage={setPage} collapsed={collapsed} setCollapsed={setCollapsed} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ flex: 1, overflowY: "auto" }}>
          {page === "dashboard"  && <DashboardPastel setPage={setPage} />}
          {page === "companies"  && <CompaniesPage />}
          {page === "files"      && <FilesPage onSelectFile={setSelectedFileId} />}
          {page === "queue"      && <QueuePage />}
          {page === "financial"  && <FinancialPage />}
          {page === "notes"      && <NotesPage />}
          {page === "settings"   && <SettingsPage />}
        </div>
      </div>
      <AIChatPanel open={chatOpen} setOpen={setChatOpen} />
    </div>
  );
}
