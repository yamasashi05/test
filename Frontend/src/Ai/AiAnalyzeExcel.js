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


const fmtDate = (s) => {
  if (!s) return "–";
  try {
    const d = new Date(s);
    return d.toLocaleDateString("th-TH", { day: "2-digit", month: "short", year: "numeric" });
  } catch { return s; }
};

const decodeDisplayText = (value) => {
  if (value == null) return "";
  if (typeof value !== "string") return String(value);

  let current = value.trim();
  if (!current) return "";

  for (let i = 0; i < 4; i += 1) {
    const before = current;

    try {
      const parsed = JSON.parse(current);
      if (typeof parsed === "string") {
        current = parsed.trim();
        if (!current || current === before) break;
        continue;
      }
    } catch {
      // ignore invalid JSON strings and continue with manual unescaping
    }

    current = current
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, "\\")
      .replace(/\\n/g, " ")
      .replace(/\\t/g, " ")
      .trim();

    if (
      (current.startsWith('"') && current.endsWith('"')) ||
      (current.startsWith("'") && current.endsWith("'"))
    ) {
      current = current.slice(1, -1).trim();
    }

    if (current === before) break;
  }

  return current;
};

const API_ROOT = `${process.env.REACT_APP_API_URL || ""}/api`;

const buildApiUrl = (pathname = "") => {
  const normalized = String(pathname || "").trim();
  if (!normalized) return "";
  if (/^https?:\/\//i.test(normalized)) return normalized;
  if (normalized.startsWith("/api/")) {
    return `${process.env.REACT_APP_API_URL || ""}${normalized}`;
  }
  return `${API_ROOT}${normalized.startsWith("/") ? normalized : `/${normalized}`}`;
};

const extractFilenameFromDisposition = (value = "", fallback = "download.bin") => {
  const utf8Match = String(value || "").match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }

  const asciiMatch = String(value || "").match(/filename=\"?([^\"]+)\"?/i);
  if (asciiMatch?.[1]) return asciiMatch[1];
  return fallback;
};

async function downloadApiBinary(pathname, { method = "GET", body = null, fallbackName = "download.bin" } = {}) {
  const token = localStorage.getItem("token");
  const response = await fetch(buildApiUrl(pathname), {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let message = `Download failed (${response.status})`;
    try {
      const payload = await response.json();
      message = payload?.message || payload?.error || message;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const filename = extractFilenameFromDisposition(
    response.headers.get("content-disposition"),
    fallbackName
  );

  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(objectUrl);

  return filename;
}

async function resolveReportingWorkspaceForLegacyFile({ fileId, companyId, financialYear }) {
  try {
    const { data } = await API.get(`/reporting/legacy/current-excel/${fileId}`);
    return data;
  } catch (error) {
    if (error?.response?.status !== 404) throw error;
    const { data } = await API.post(`/reporting/bootstrap/current-excel/${fileId}`, {
      ...(companyId ? { company_id: Number(companyId) } : {}),
      ...(financialYear ? { financial_year: Number(financialYear) } : {}),
    });
    return data;
  }
}

async function prepareWorkspaceExportBundle({
  fileId,
  companyId,
  financialYear,
  includeNotes = true,
  saveNotes = true,
  replaceExisting = true,
  scope = "all",
} = {}) {
  const workspacePayload = await resolveReportingWorkspaceForLegacyFile({
    fileId,
    companyId,
    financialYear,
  });

  const workspaceId = Number(workspacePayload?.workspace?.id || 0) || null;
  if (!workspaceId) {
    throw new Error("Workspace not found for selected file");
  }

  const { data } = await API.post(`/reporting/workspaces/${workspaceId}/prepare-export`, {
    scope,
    current_status: "review_required",
    prior_status: "review_required",
    include_notes: includeNotes,
    save_notes: saveNotes,
    replace_existing: replaceExisting,
  });

  return {
    workspaceId,
    payload: data,
  };
}

function resolveLegacyFileContextSeed({
  summary = null,
  coverData = null,
  selectedFile = null,
  workspace = null,
  deriveYearFromFileName,
} = {}) {
  const workspaceRow = workspace || summary?.workspace || null;
  const companyId =
    workspaceRow?.company_id ||
    coverData?.resolved_company_id ||
    coverData?.company?.canonical_company_id ||
    summary?.company_id ||
    selectedFile?.customer_id ||
    undefined;

  const financialYear =
    workspaceRow?.financial_year ||
    summary?.financial_year ||
    coverData?.financial_year ||
    selectedFile?.financial_year ||
    deriveYearFromFileName?.(selectedFile?.original_name) ||
    undefined;

  return {
    workspaceId: workspaceRow?.id || null,
    companyId,
    financialYear,
  };
}

const STATUS_COLORS = {
  pending:  { bg: T.amberLight,  text: T.amber,  label: "รอตรวจ" },
  edited:   { bg: T.blueLight,   text: T.blue,   label: "แก้ไขแล้ว" },
  approved: { bg: T.greenLight,  text: T.green,  label: "อนุมัติ" },
  correct:  { bg: T.greenLight,  text: T.green,  label: "ถูกต้อง" },
  rejected: { bg: T.redLight,    text: T.red,    label: "ปฏิเสธ" },
};

const UI = {
  primary: "#1e40af",
  primaryDark: "#1d3ba1",
  primarySoft: "#dbeafe",
  primaryGlow: "rgba(30,64,175,0.22)",
  gray50: "#f8fafc",
  gray100: "#f3f4f6",
  gray200: "#e5e7eb",
  gray300: "#d1d5db",
  pageBg: "#f0f4f8",
  pagePadding: "20px",
  cardRadius: 10,
  cardShadow: "0 1px 4px rgba(15,23,42,0.08)",
};

const PAGE_SHELL_STYLE = {
  padding: UI.pagePadding,
  flex: 1,
  overflowY: "auto",
  background: UI.pageBg,
  width: "100%",
  maxWidth: 1240,
  margin: "0 auto",
  boxSizing: "border-box",
};

const FIELD_LABEL_STYLE = {
  display: "block",
  fontSize: 13,
  fontWeight: 500,
  color: "#374151",
  marginBottom: 5,
};

const controlStyle = ({ active = false, background } = {}) => ({
  width: "100%",
  border: `1.5px solid ${active ? UI.primary : UI.gray300}`,
  borderRadius: 7,
  padding: "8px 11px",
  fontSize: 13,
  fontFamily: T.font,
  outline: "none",
  boxSizing: "border-box",
  background: background || "#fff",
  transition: "all 0.15s ease",
});

// ─── Shared UI Components ──────────────────────────────────────
const Card = ({ children, style = {}, ...props }) => (
  <div
    {...props}
    style={{
      background: "#fff",
      borderRadius: UI.cardRadius,
      border: `1px solid ${UI.gray200}`,
      boxShadow: UI.cardShadow,
      ...style,
    }}
  >
    {children}
  </div>
);

const PageHeader = ({ title, subtitle, badge, actions }) => (
  <div
    style={{
      marginBottom: 16,
      padding: "22px 24px",
      background: "#fff",
      borderRadius: UI.cardRadius,
      border: `1px solid ${UI.gray200}`,
      boxShadow: UI.cardShadow,
    }}
  >
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <h1 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: "#374151" }}>{title}</h1>
          {badge && (
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                background: UI.primarySoft,
                color: UI.primary,
                padding: "3px 10px",
                borderRadius: 999,
              }}
            >
              {badge}
            </span>
          )}
        </div>
        {subtitle && <p style={{ margin: "8px 0 0", color: "#6b7280", fontSize: 13, lineHeight: 1.5 }}>{subtitle}</p>}
        <div style={{ width: "100%", maxWidth: 560, height: 2, borderRadius: 999, background: UI.primarySoft, marginTop: 12 }} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>{actions}</div>
    </div>
  </div>
);

const SectionCard = ({ icon, title, subtitle, actions, children, style = {} }) => (
  <Card style={{ padding: "22px 24px", ...style }}>
    {(title || actions) && (
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 14,
          marginBottom: children ? 16 : 0,
          flexWrap: "wrap",
          paddingBottom: 10,
          borderBottom: `2px solid ${UI.primarySoft}`,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {icon && (
              <span
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 999,
                  background: "transparent",
                  color: UI.primary,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 16,
                  flexShrink: 0,
                }}
              >
                {icon}
              </span>
            )}
            {title && <div style={{ fontWeight: 600, fontSize: 15, color: "#374151" }}>{title}</div>}
          </div>
          {subtitle && <div style={{ fontSize: 12, color: "#6b7280", marginTop: 6, lineHeight: 1.5 }}>{subtitle}</div>}
        </div>}
        {actions && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{actions}</div>}
      </div>
    )}
    {children}
  </Card>
);

const UploadZone = ({
  title,
  subtitle,
  hint,
  icon,
  filled = false,
  filledLabel = "",
  filledMeta = "",
  onClick,
  disabled = false,
}) => (
  <div
    onClick={disabled ? undefined : onClick}
    style={{
      border: `2px dashed ${filled ? "#22c55e" : UI.gray300}`,
      borderRadius: 10,
      padding: "28px 20px",
      textAlign: "center",
      cursor: disabled ? "not-allowed" : "pointer",
      transition: "all 0.15s ease",
      background: filled ? "#f0fdf4" : "#fff",
      opacity: disabled ? 0.7 : 1,
    }}
  >
    <div style={{ fontSize: 34, marginBottom: 8 }}>{icon}</div>
    <div style={{ fontSize: 14, fontWeight: 700, color: T.text, marginBottom: 4 }}>
      {filled ? filledLabel || title : title}
    </div>
    <div style={{ fontSize: 13, color: T.textSub, lineHeight: 1.6 }}>
      {filled ? filledMeta || "คลิกเพื่อเปลี่ยนไฟล์" : subtitle}
    </div>
    {hint && (
      <div
        style={{
          marginTop: 12,
          fontSize: 12,
          color: UI.primary,
          background: "#eff6ff",
          border: "1px solid #bfdbfe",
          borderRadius: 8,
          padding: "9px 12px",
        }}
      >
        {hint}
      </div>
    )}
  </div>
);

const Btn = ({ children, variant = "default", onClick, disabled, size, style: sx = {} }) => {
  const styles = {
    default: { bg: "#fff", color: T.text, border: `1px solid ${UI.gray300}`, shadow: "none" },
    primary: { bg: UI.primary, color: "#fff", border: "none", shadow: "none" },
    success: { bg: T.green, color: "#fff", border: "none", shadow: "none" },
    danger:  { bg: T.redLight, color: T.red, border: `1px solid #fca5a5`, shadow: "none" },
    ghost:   { bg: "transparent", color: UI.primary, border: `1px solid ${UI.primary}`, shadow: "none" },
  };
  const s = styles[variant] || styles.default;
  const pad = size === "sm" ? "5px 11px" : "9px 18px";
  const fs  = size === "sm" ? 12 : 13;
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: pad, borderRadius: 7, fontSize: fs, cursor: disabled ? "not-allowed" : "pointer",
      border: s.border, fontFamily: T.font, fontWeight: 500,
      display: "inline-flex", alignItems: "center", gap: 6,
      background: s.bg, color: s.color, opacity: disabled ? 0.6 : 1,
      boxShadow: s.shadow, transition: "all 0.15s", ...sx,
    }}
      onMouseEnter={(e) => { if (!disabled && variant === "primary") e.currentTarget.style.background = UI.primaryDark; }}
      onMouseLeave={(e) => { if (!disabled && variant === "primary") e.currentTarget.style.background = UI.primary; }}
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
  <th style={{ padding: "10px 14px", background: UI.gray100, color: T.textSub, fontWeight: 700, fontSize: 11, textAlign: right ? "right" : "left", borderBottom: `2px solid ${UI.gray300}`, whiteSpace: "nowrap" }}>{children}</th>
);

const Spinner = ({ size = 24 }) => (
  <div style={{
    width: size, height: size, border: `3px solid ${T.border}`, borderTopColor: T.blue,
    borderRadius: "50%", animation: "spin 0.8s linear infinite", flexShrink: 0,
  }} />
);

const Empty = ({ icon = "📋", title, desc }) => (
  <div style={{ textAlign: "center", padding: "56px 24px", color: T.textMuted }}>
    <div style={{ fontSize: 42, marginBottom: 14 }}>{icon}</div>
    <div style={{ fontSize: 15, fontWeight: 700, color: T.textSub, marginBottom: 6 }}>{title}</div>
    {desc && <div style={{ fontSize: 13 }}>{desc}</div>}
  </div>
);

const Alert = ({ type = "info", children }) => {
  const c = { info: { bg: T.blueLight, color: T.blue, border: "#bfdbfe" }, success: { bg: T.greenLight, color: T.green, border: "#6ee7b7" }, warning: { bg: T.amberLight, color: T.amber, border: "#fcd34d" }, error: { bg: T.redLight, color: T.red, border: "#fca5a5" } }[type];
  return (
    <div style={{ padding: "11px 14px", borderRadius: 8, background: c.bg, color: c.color, border: `1px solid ${c.border}`, fontSize: 13, fontWeight: 600, lineHeight: 1.5 }}>
      {children}
    </div>
  );
};

const WORKFLOW_STEPPER = [
  { key: "companies", label: "ข้อมูลกิจการ", pages: ["dashboard", "companies", "settings"] },
  { key: "files", label: "อัปโหลดข้อมูล", pages: ["files", "pipeline"] },
  { key: "queue", label: "AI วิเคราะห์", pages: ["queue"] },
  { key: "financial", label: "งบการเงิน", pages: ["financial", "notes"] },
];

const WORKFLOW_STEPPER_V2 = [
  { key: "companies", label: "อัปโหลดข้อมูล", pages: ["dashboard", "companies", "files", "settings", "pipeline"] },
  { key: "queue", label: "AI วิเคราะห์", pages: ["queue"] },
  { key: "financial", label: "ตรวจสอบบัญชี", pages: ["financial"] },
  { key: "notes", label: "งบการเงิน", pages: ["notes"] },
];

const WorkflowStepper = ({ page, setPage }) => {
  const activeIndex = Math.max(0, WORKFLOW_STEPPER_V2.findIndex((step) => step.pages.includes(page)));
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${WORKFLOW_STEPPER_V2.length}, minmax(0, 1fr))`,
        background: "#fff",
        borderRadius: 10,
        overflow: "hidden",
        boxShadow: UI.cardShadow,
        border: `1px solid ${UI.gray200}`,
        marginBottom: 16,
      }}
    >
      {WORKFLOW_STEPPER_V2.map((step, index) => {
        const active = index === activeIndex;
        const done = index < activeIndex;
        return (
          <button
            key={step.key}
            onClick={() => setPage(step.key)}
            style={{
              padding: "12px 8px",
              textAlign: "center",
              fontSize: 13,
              color: active ? "#fff" : done ? UI.primary : "#6b7280",
              background: active ? T.navy : done ? UI.primarySoft : "#fff",
              borderRight: index < WORKFLOW_STEPPER_V2.length - 1 ? `1px solid ${UI.gray200}` : "none",
              borderTop: "none",
              borderLeft: "none",
              borderBottom: "none",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              fontWeight: active ? 600 : 500,
              fontFamily: T.font,
            }}
          >
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: "50%",
                background: active ? "rgba(255,255,255,0.25)" : done ? UI.primary : "rgba(0,0,0,0.08)",
                color: active ? "#fff" : done ? "#fff" : "#6b7280",
                fontSize: 11,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              {index + 1}
            </span>
            <span>{step.label}</span>
          </button>
        );
      })}
    </div>
  );
};

const WorkflowHeaderBar = () => (
  <div
    style={{
      background: T.navy,
      color: "#fff",
      padding: "16px 24px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.16)",
    }}
  >
    <div
      style={{
        maxWidth: 1200,
        margin: "0 auto",
        display: "flex",
        alignItems: "center",
        gap: 12,
        justifyContent: "space-between",
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ fontSize: 28, lineHeight: 1 }}>📊</div>
        <div style={{ fontSize: 17, fontWeight: 700 }}>ระบบออกงบการเงินอัตโนมัติ</div>
      </div>
      <div
        style={{
          background: "rgba(255,255,255,0.14)",
          color: "#fff",
          padding: "4px 12px",
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        AI-Powered • TFRS for NPAEs
      </div>
    </div>
  </div>
);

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
  { key: "pipeline",    icon: "🧩", label: "Pipeline Import" },
  { key: "settings",    icon: "⚙",  label: "ตั้งค่า" },
];

const WORKSPACE_MENU = [
  { key: "companies", icon: "🏢", label: "ข้อมูลกิจการ" },
  { key: "files", icon: "📂", label: "อัปโหลดข้อมูล" },
  { key: "queue", icon: "🤖", label: "AI วิเคราะห์" },
  { key: "financial", icon: "📑", label: "งบการเงิน" },
  { key: "notes", icon: "📝", label: "หมายเหตุประกอบงบ" },
  { key: "pipeline", icon: "🧩", label: "นำเข้าปีก่อน" },
];

const UTILITY_MENU = [
  { key: "settings", icon: "⚙", label: "ตั้งค่า" },
];

const FLOW_STEPS = [
  { key: "companies", order: 1, label: "ข้อมูลกิจการ", pages: ["dashboard", "companies", "settings"] },
  { key: "files", order: 2, label: "อัปโหลดข้อมูล", pages: ["files", "pipeline"] },
  { key: "queue", order: 3, label: "AI วิเคราะห์", pages: ["queue"] },
  { key: "financial", order: 4, label: "งบการเงิน", pages: ["financial", "notes"] },
];

const resolveFlowStepKey = (page) =>
  FLOW_STEPS.find((step) => step.pages.includes(page))?.key || "companies";

const Sidebar = memo(({ page, setPage, collapsed, setCollapsed }) => (
  <div style={{
    width: collapsed ? 62 : 228, minWidth: collapsed ? 62 : 228,
    background: T.navy, display: "flex", flexDirection: "column",
    height: "100vh", position: "sticky", top: 0,
    transition: "width 0.25s ease, min-width 0.25s ease",
    overflow: "hidden", borderRight: `1px solid ${T.navyBorder}`,
  }}>
    {/* Logo */}
    <div style={{ padding: collapsed ? "18px 13px" : "18px 20px", borderBottom: `1px solid ${T.navyBorder}`, display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 40, height: 40, background: "linear-gradient(135deg, #ffcc68 0%, #f0a52b 100%)", borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#132033", fontSize: 16, flexShrink: 0 }}>OA</div>
      {!collapsed && (
        <div>
          <div style={{ color: "#fff", fontWeight: 800, fontSize: 13, whiteSpace: "nowrap" }}>Office Accounting</div>
          <div style={{ color: T.gold, fontSize: 9, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginTop: 1 }}>Financial Suite v2</div>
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
              background: active ? "rgba(255,255,255,0.10)" : "transparent",
              border: "none", borderLeft: active ? `3px solid ${T.gold}` : "3px solid transparent",
              color: active ? "#fff" : "#93a4ba",
              fontWeight: active ? 700 : 600, fontSize: 13, fontFamily: T.font,
              justifyContent: collapsed ? "center" : "flex-start",
              transition: "all 0.15s",
              boxShadow: "none",
              margin: collapsed ? "0 8px 8px" : "0 10px 8px",
              borderRadius: collapsed ? 14 : 16,
            }}
            onMouseEnter={(e) => {
              if (!active) {
                e.currentTarget.style.color = "#fff";
                e.currentTarget.style.background = "rgba(255,255,255,0.06)";
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                e.currentTarget.style.color = "#93a4ba";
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
      padding: "12px 20px", borderTop: `1px solid ${T.navyBorder}`, background: T.navy,
      border: "none", cursor: "pointer", color: "#93a4ba", fontSize: 12,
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
    <div style={PAGE_SHELL_STYLE}>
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
        ...PAGE_SHELL_STYLE,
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
    <div style={PAGE_SHELL_STYLE}>
      <PageHeader
        title="บริษัทลูกค้า"
        subtitle="จัดการข้อมูล customers สำหรับออกงบการเงิน"
        badge={`${companies.length} บริษัท`}
        actions={<Btn variant="primary" onClick={openAdd}>＋ เพิ่มบริษัท</Btn>}
      />

      <SectionCard
        icon="🔎"
        title="ค้นหาบริษัท"
        subtitle="ค้นหาจากชื่อบริษัท เลขนิติบุคคล ที่อยู่ ผู้ติดต่อ หรือประเภทธุรกิจ"
        style={{ marginBottom: 16 }}
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อบริษัท เลขนิติบุคคล ที่อยู่ หรือประเภทธุรกิจ..."
          style={{ ...controlStyle(), maxWidth: 650 }}
          onFocus={(e) => (e.target.style.border = `1.5px solid ${UI.primary}`)}
          onBlur={(e) => (e.target.style.border = `1.5px solid ${UI.gray300}`)}
        />
      </SectionCard>

      <SectionCard
        icon="🏢"
        title="รายการบริษัทลูกค้า"
        subtitle={filtered.length ? `พบ ${filtered.length} บริษัท` : "ยังไม่มีข้อมูลบริษัทที่ตรงกับคำค้น"}
        style={{ overflowX: "auto" }}
      >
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
      </SectionCard>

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
                  <label style={FIELD_LABEL_STYLE}>
                    {f.label}
                  </label>
                  <input
                    value={form[f.key] || ""}
                    onChange={(e) => setF(f.key, e.target.value)}
                    style={controlStyle()}
                    onFocus={(e) => (e.target.style.border = `1.5px solid ${UI.primary}`)}
                    onBlur={(e) => (e.target.style.border = `1.5px solid ${UI.gray300}`)}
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
    <div style={PAGE_SHELL_STYLE}>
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
        <SectionCard
          icon="📁"
          title="รายการไฟล์"
          subtitle={`${files.length} ไฟล์ในระบบ`}
          style={{ padding: 0, overflow: "hidden" }}
        >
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
        </SectionCard>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {selectedFileId ? (
            <>
              <SectionCard icon="🧾" title="Sheets ในไฟล์" subtitle="เลือกชีตเพื่อดูตัวอย่างข้อมูล" style={{ padding: "14px 18px" }}>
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
              </SectionCard>

              {viewSheet && (
                <SectionCard
                  icon="📊"
                  title={`Sheet: ${viewSheet.sheet_name}`}
                  subtitle={`แสดง ${sheetRows.length} แถวแรก`}
                  style={{ overflow: "hidden", padding: 0 }}
                >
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
                </SectionCard>
              )}
            </>
          ) : (
            <SectionCard icon="👈" title="เลือกไฟล์" subtitle="คลิกที่ชื่อไฟล์ทางซ้ายเพื่อดูชีตและข้อมูลตัวอย่าง">
              <Empty icon="👈" title="เลือกไฟล์เพื่อดูรายละเอียด" desc="คลิกที่ชื่อไฟล์ทางซ้ายเพื่อดู sheets" />
            </SectionCard>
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

const normalizeSubGroupText = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[()\-_/.,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const compactSubGroupText = (value) =>
  normalizeSubGroupText(value).replace(/\s+/g, "");

const inferSubGroupValue = (accountName, subGroups) => {
  if (!accountName || !Array.isArray(subGroups) || !subGroups.length) return "";

  const accountNorm = normalizeSubGroupText(accountName);
  const accountCompact = compactSubGroupText(accountName);
  if (!accountCompact) return "";

  let bestMatch = "";
  let bestScore = 0;

  for (const candidate of subGroups) {
    const subGroup = String(candidate || "").trim();
    if (!subGroup) continue;

    const subNorm = normalizeSubGroupText(subGroup);
    const subCompact = compactSubGroupText(subGroup);
    if (!subCompact) continue;

    let score = 0;

    if (accountCompact === subCompact) {
      score = 1000 + subCompact.length;
    } else {
      if (accountCompact.includes(subCompact)) {
        score = Math.max(score, 800 + subCompact.length);
      }

      if (subCompact.includes(accountCompact) && accountCompact.length >= 4) {
        score = Math.max(score, 600 + accountCompact.length);
      }

      const subWords = subNorm.split(" ").filter((word) => word.length >= 2);
      const matchedWords = subWords.filter((word) => accountNorm.includes(word)).length;
      if (matchedWords > 0) {
        score = Math.max(score, matchedWords * 100 + subCompact.length);
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = subGroup;
    }
  }

  return bestScore > 0 ? bestMatch : "";
};

function QueuePage() {
  const [files, setFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [groups, setGroups] = useState([]);
  const [displayMode, setDisplayMode] = useState("queue");

  // AI flow states
  const [aiPhase, setAiPhase] = useState("idle"); // idle | sending | processing | done | error
  const [aiLog, setAiLog] = useState([]);
  const [aiStats, setAiStats] = useState(null); // { total, autoApproved, needReview }

  // bulk / edit states
  const [selected, setSelected] = useState(new Set());
  const [editRow, setEditRow] = useState(null);
  const [editGroup, setEditGroup] = useState("");
  const [editSubGroup, setEditSubGroup] = useState("");
  const [saving, setSaving] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  const LIMIT = 25;

  const addLog = (msg, type = "info") =>
    setAiLog((l) => [...l, { msg, type, ts: new Date().toLocaleTimeString("th-TH") }]);

  const parseRowData = (raw) => {
    if (!raw) return {};
    if (typeof raw === "object") return raw;
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  };

  const editGroupMeta = useMemo(
    () => groups.find((x) => x.group_code === editGroup) || null,
    [groups, editGroup]
  );

  const editGroupSubGroups = useMemo(
    () => Array.isArray(editGroupMeta?.sub_groups) ? editGroupMeta.sub_groups : [],
    [editGroupMeta]
  );

  const groupsByCode = useMemo(
    () => new Map(groups.map((group) => [String(group.group_code || "").trim(), group])),
    [groups]
  );

  const selectedFile = useMemo(
    () => files.find((file) => String(file.id) === String(selectedFileId)) || null,
    [files, selectedFileId]
  );

  const inferSubGroupForRow = useCallback((row) => {
    const existingSubGroup = String(row?.suggested_sub_group || "").trim();
    if (existingSubGroup) {
      return { value: existingSubGroup, inferred: false };
    }

    const groupCode = String(row?.suggested_group_code || "").trim();
    const groupMeta = groupsByCode.get(groupCode);
    const subGroups = Array.isArray(groupMeta?.sub_groups) ? groupMeta.sub_groups : [];
    const inferredSubGroup = inferSubGroupValue(decodeDisplayText(row?.account_name), subGroups);

    return {
      value: inferredSubGroup,
      inferred: Boolean(inferredSubGroup),
    };
  }, [groupsByCode]);

  const enrichQueueRow = useCallback((row) => {
    const inferred = inferSubGroupForRow(row);
    return {
      ...row,
      suggested_sub_group: inferred.value,
      sub_group_inferred: inferred.inferred,
    };
  }, [inferSubGroupForRow]);

  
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

  useEffect(() => {
    if (!editGroupSubGroups.length) {
      if (editSubGroup) setEditSubGroup("");
      return;
    }
    if (!editSubGroup || !editGroupSubGroups.includes(editSubGroup)) {
      setEditSubGroup(editGroupSubGroups[0] || "");
    }
  }, [editGroupSubGroups, editSubGroup]);

  useEffect(() => {
    if (!groups.length) return;
    setRows((prev) => prev.map(enrichQueueRow));
  }, [groups, enrichQueueRow]);

  useEffect(() => {
    const savedFileId = localStorage.getItem("excel_selected_file_id");
    if (savedFileId) setSelectedFileId(savedFileId);
  }, []);

  useEffect(() => {
    if (selectedFileId) localStorage.setItem("excel_selected_file_id", String(selectedFileId));
  }, [selectedFileId]);

  const load = useCallback(async () => {
  if (!selectedFileId) {
    setRows([]);
    setTotal(0);
    setDisplayMode("queue");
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

    if ((normalized.total || 0) > 0 || normalized.rows.length > 0) {
      setDisplayMode("queue");
      setRows(normalized.rows.map(enrichQueueRow));
      setTotal(normalized.total);
      return;
    }
    setDisplayMode("queue");
    setRows([]);
    setTotal(0);
  } catch (err) {
    console.error("โหลด queue ไม่สำเร็จ:", err?.response?.data || err.message);
    setRows([]);
    setTotal(0);
    setDisplayMode("queue");
  }
  setLoading(false);
}, [page, filterStatus, selectedFileId, enrichQueueRow]);


  useEffect(() => { load(); }, [load]);

  // ── ส่ง AI วิเคราะห์ แล้ว Auto-approve ──────────────────────
  const runAIAutoGroup = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    setAiPhase("sending");
    setAiLog([]);
    setAiStats(null);
    setSelected(new Set());

    addLog("🚀 กำลังส่งไฟล์ไปยัง AI...", "info");

    try {
      // ส่งเข้า n8n ตรงเหมือน flow เดิม ให้ backend resolve sheet ที่เหมาะสมเอง
      await API.post("/n8n/process-sheet", {
        excel_file_id: selectedFileId,
      });
      addLog("✅ AI ประมวลผลสำเร็จ — กำลังดึงผลลัพธ์...", "success");
      setAiPhase("processing");

      const fetchQueueRowsForAi = async () => {
        const { data: queueData } = await API.get(
          `/lead-group-review-queue?excel_file_id=${selectedFileId}&limit=500`
        );
        const normalizedQueue = normalizeListPayload(queueData);
        return normalizedQueue.rows.map(enrichQueueRow);
      };

      const summarizeQueueRows = (queueRows) => {
        const highConfPending = queueRows.filter(
          (r) => Number(r.confidence || 0) >= AUTO_APPROVE_THRESHOLD && r.status === "pending"
        );
        const needReviewRows = queueRows.filter(
          (r) => Number(r.confidence || 0) < AUTO_APPROVE_THRESHOLD || r.status !== "pending"
        );
        return { highConfPending, needReviewRows };
      };

      const autoApproveRows = async (items) => {
        let approvedCount = 0;
        for (const r of items) {
          try {
            await API.put(`/lead-group-review-queue/${r.queue_id}/status`, {
              status: "approved",
              username: localStorage.getItem("username") || "system",
              suggested_sub_group: r.suggested_sub_group || null,
            });
            approvedCount++;
          } catch {
            // skip individual failures and continue
          }
        }
        return approvedCount;
      };

      let workingRows = await fetchQueueRowsForAi();
      let autoApproved = 0;

      let { highConfPending, needReviewRows } = summarizeQueueRows(workingRows);
      addLog(
        `🎯 Auto-approve รายการที่ confidence ≥ ${AUTO_APPROVE_THRESHOLD * 100}%: ${highConfPending.length} รายการ`,
        "info"
      );

      autoApproved += await autoApproveRows(highConfPending);
      addLog(`✅ Auto-approved ${autoApproved} รายการ`, "success");
      workingRows = await fetchQueueRowsForAi();
      ({ highConfPending, needReviewRows } = summarizeQueueRows(workingRows));

      addLog(
        `⚠ ต้องตรวจสอบเพิ่มเติม: ${needReviewRows.length} รายการ (confidence ต่ำ หรือ status อื่น)`,
        needReviewRows.length > 0 ? "warning" : "success"
      );

      setAiStats({
        total: workingRows.length,
        autoApproved,
        needReview: needReviewRows.length,
        highConfPct: workingRows.length ? Math.round((autoApproved / workingRows.length) * 100) : 0,
      });

      if (needReviewRows.length > 0) {
        setDisplayMode("queue");
        setRows(needReviewRows.slice(0, LIMIT));
        setTotal(needReviewRows.length);
      } else if (workingRows.length > 0) {
        setDisplayMode("queue");
        setRows([]);
        setTotal(0);
      }

      setAiPhase("done");
      // รีโหลดแสดงเฉพาะรายการที่ต้องตรวจ
      setFilterStatus("");
      setPage(1);
    } catch (e) {
      addLog("❌ เกิดข้อผิดพลาด: " + (e.response?.data?.error || e.message), "error");
      setAiPhase("error");
    }
  };

  // ── single row actions ─────────────────────────────────────
  const updateStatus = async (queueId, newStatus, groupCode, groupName, subGroup = "") => {
  setSaving(true);
  try {
    if (newStatus === "edited") {
      const g = groups.find((x) => x.group_code === groupCode);
      await API.put(`/lead-group-review-queue/${queueId}/edit`, {
        suggested_group_id: g?.id || null,
        suggested_group_code: groupCode || null,
        suggested_group_name: groupName || g?.group_name || null,
        suggested_sub_group: subGroup || null,
      });
    } else {
      await API.put(`/lead-group-review-queue/${queueId}/status`, {
        status: newStatus,
        username: localStorage.getItem("username") || "system",
        suggested_sub_group: subGroup || null,
      });
    }

    load();
  } catch (err) {
    alert("บันทึกไม่สำเร็จ: " + (err.response?.data?.error || err.message));
  }
  setSaving(false);
  setEditRow(null);
  setEditSubGroup("");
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
      const row = rows.find((item) => item.queue_id === qid);
      await API.put(`/lead-group-review-queue/${qid}/status`, {
        status: "approved",
        username: localStorage.getItem("username") || "system",
        suggested_sub_group: row?.suggested_sub_group || null,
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

const reviewSummary = useMemo(() => {
  if (!selectedFileId) {
    return {
      type: "info",
      text: `เลือกไฟล์งบทดลองแล้วกด "วิเคราะห์บัญชีใหม่" เพื่อให้ระบบสร้างรายการตรวจสอบ`,
    };
  }

  if (aiStats) {
    return {
      type: "success",
      text: `AI วิเคราะห์สำเร็จ — ${aiStats.total} รายการบัญชี จำแนกแล้ว ${Math.max(
        aiStats.total - aiStats.needReview,
        0
      )} รายการ`,
    };
  }

  if (total > 0) {
    return {
      type: "info",
      text: `พร้อมตรวจสอบผลการจำแนกบัญชี ${total} รายการ สำหรับไฟล์ ${selectedFile?.original_name || "-"}`,
    };
  }

  return {
    type: "warning",
    text: `ยังไม่มีรายการตรวจสอบสำหรับไฟล์ ${selectedFile?.original_name || "-"} ลองกด "วิเคราะห์บัญชีใหม่" อีกครั้ง`,
  };
}, [aiStats, selectedFile, selectedFileId, total]);

const toggleAll = () =>
  setSelected((s) =>
    s.size === safeRows.length
      ? new Set()
      : new Set(safeRows.filter((r) => r.source_type !== "lead").map((r) => r.queue_id))
  );

  const logColor = { info: T.blue, success: T.green, warning: T.amber, error: T.red };

  return (
    <div style={PAGE_SHELL_STYLE}>
      <PageHeader
        title="ตรวจสอบบัญชี"
        subtitle="ตรวจทานผลการจำแนกบัญชี ปรับกลุ่มที่ไม่ถูกต้อง และยืนยันก่อนจัดทำงบการเงิน"
        badge={selectedFileId ? `${total} รายการ` : ""}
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
                : "🤖 วิเคราะห์บัญชีใหม่"}
            </Btn>
          </div>
        }
      />

      {/* File selector */}
      <SectionCard
        icon="🤖"
        title="ไฟล์ที่กำลังตรวจสอบ"
        subtitle="เลือกไฟล์งบทดลองเพื่อให้ระบบวิเคราะห์และสร้างรายการตรวจสอบบัญชี"
        style={{ padding: "16px 20px", marginBottom: 20 }}
      >
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 260 }}>
            <label style={FIELD_LABEL_STYLE}>เลือกไฟล์งบทดลอง</label>
            <select
              value={selectedFileId}
              onChange={(e) => { setSelectedFileId(e.target.value); setPage(1); setSelected(new Set()); setAiPhase("idle"); setAiLog([]); setAiStats(null); }}
              style={controlStyle({ active: Boolean(selectedFileId) })}
            >
              <option value="">— เลือกไฟล์ที่ต้องการตรวจสอบ —</option>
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
      </SectionCard>

      <div style={{ marginBottom: 20 }}>
        <Alert type={reviewSummary.type}>{reviewSummary.text}</Alert>
      </div>

      {/* AI Stats summary card */}
      {aiStats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 20 }}>
          {[
            { label: "รายการทั้งหมด", val: aiStats.total, icon: "📋", color: T.blueLight, textColor: T.blue },
            { label: "Auto-approved แล้ว", val: `${aiStats.autoApproved} (${aiStats.highConfPct}%)`, icon: "✅", color: T.greenLight, textColor: T.green },
            { label: "ต้องตรวจสอบเพิ่มเติม", val: aiStats.needReview, icon: "⚠", color: T.amberLight, textColor: T.amber },
          ].map((s) => (
            <Card key={s.label} style={{ padding: "16px 20px", display: "flex", alignItems: "center", gap: 14, borderColor: "transparent", background: "#fff" }}>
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
        <SectionCard icon="🧠" title="บันทึกการวิเคราะห์" subtitle="สถานะล่าสุดของการประมวลผลและการอนุมัติอัตโนมัติ" style={{ marginBottom: 20, overflow: "hidden", padding: 0 }}>
          <div style={{ padding: "10px 16px", borderBottom: `1px solid ${T.border}`, fontWeight: 700, fontSize: 12, color: T.textSub, textTransform: "uppercase", letterSpacing: 0.5, display: "flex", justifyContent: "space-between" }}>
            <span>🤖 บันทึกการวิเคราะห์</span>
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
        </SectionCard>
      )}

      {/* Queue hint when no file */}
      {!selectedFileId ? (
        <SectionCard icon="✅" title="ยังไม่ได้เริ่มตรวจสอบบัญชี" subtitle={`กดปุ่ม "วิเคราะห์บัญชีใหม่" เพื่อให้ระบบสร้างรายการตรวจสอบและอนุมัติรายการที่ confidence ≥ ${AUTO_APPROVE_THRESHOLD * 100}%`}>
          <Empty icon="🤖" title="เลือกไฟล์เพื่อเริ่มต้น"
            desc={`กดปุ่ม "วิเคราะห์บัญชีใหม่" เพื่อให้ระบบสร้างรายการตรวจสอบและอนุมัติรายการที่ confidence ≥ ${AUTO_APPROVE_THRESHOLD * 100}% อัตโนมัติ`} />
        </SectionCard>
      ) : (
        <SectionCard icon="🔎" title="ตรวจสอบและแก้ไขการจำแนกบัญชี" subtitle="ยืนยันหรือปรับกลุ่มบัญชีก่อนส่งต่อไปยังงบการเงิน" style={{ padding: 0 }}>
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
                    { k: "pending", icon: "🟡", label: "รอตรวจ" },
                    { k: "approved", icon: "🟢", label: "อนุมัติแล้ว" },
                    { k: "rejected", icon: "🔴", label: "ปฏิเสธ" },
                    { k: "edited", icon: "🔵", label: "แก้ไขแล้ว" },
                  ].map(({ k, icon, label }) => statCounts[k] ? `${icon} ${label}: ${statCounts[k]}` : null).filter(Boolean).join("  ")}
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
                      <Th>จำแนกเป็น</Th>
                      <Th right>ความมั่นใจ</Th>
                      <Th>หมายเหตุระบบ</Th>
                      <Th>สถานะ</Th>
                      <Th>จัดการ</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {safeRows.map((r, i) => {
                      const conf = Number(r.confidence || 0);
                      const isHighConf = conf >= AUTO_APPROVE_THRESHOLD;
                      const isLeadFallback = r.source_type === "lead";
                      const isSelected = !isLeadFallback && selected.has(r.queue_id);
                      return (
                        <tr key={r.queue_id || i}
                          style={{
                            background: isSelected ? "#eff6ff" : i % 2 === 0 ? "#fff" : "#fafbfc",
                            borderLeft: isSelected ? `3px solid ${T.blue}` : "3px solid transparent",
                          }}>
                          {/* checkbox */}
                          <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}`, textAlign: "center" }}>
                            {isLeadFallback ? (
                              <span style={{ color: T.textMuted }}>—</span>
                            ) : (
                              <input type="checkbox" checked={isSelected} onChange={() => toggleSelect(r.queue_id)}
                                style={{ width: 14, height: 14, cursor: "pointer" }} />
                            )}
                          </td>
                          {/* account code */}
                          <td style={{ padding: "10px 14px", fontSize: 12, fontFamily: T.mono, color: T.blue, fontWeight: 700, borderBottom: `1px solid ${T.border}` }}>
                            {r.account_code}
                          </td>
                          {/* account name */}
                          <td style={{ padding: "10px 14px", fontSize: 13, color: T.text, borderBottom: `1px solid ${T.border}`, maxWidth: 200 }}>
                            {decodeDisplayText(r.account_name)}
                          </td>
                          {/* AI group suggestion */}
                          <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}`, minWidth: 200 }}>
                            {editRow === r.queue_id ? (
                              <div style={{ display: "grid", gap: 6 }}><select value={editGroup} onChange={(e) => setEditGroup(e.target.value)}
                                style={{ border: `1.5px solid ${T.blue}`, borderRadius: 8, padding: "5px 8px", fontSize: 12, fontFamily: T.font, outline: "none", width: "100%" }}>
                                <option value="">เลือกกลุ่ม</option>
                                {groups.map((g) => (
                                  <option key={g.group_code} value={g.group_code}>
                                    {g.group_code} — {g.group_name}
                                  </option>
                                ))}
                              </select>{editGroupSubGroups.length > 0 && (
                                <select
                                  value={editSubGroup}
                                  onChange={(e) => setEditSubGroup(e.target.value)}
                                  style={{ border: `1.5px solid ${T.border}`, borderRadius: 8, padding: "5px 8px", fontSize: 12, fontFamily: T.font, outline: "none", width: "100%" }}
                                >
                                  <option value="">Select Sub Group (optional)</option>
                                  {editGroupSubGroups.map((subGroup) => (
                                    <option key={subGroup} value={subGroup}>
                                      {subGroup}
                                    </option>
                                  ))}
                                </select>
                              )}</div>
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
                                  {r.suggested_sub_group && (
                                    <div style={{ fontSize: 10, color: T.textMuted }}>
                                      Sub Group{r.sub_group_inferred ? " (auto)" : ""}: {r.suggested_sub_group}
                                    </div>
                                  )}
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
                            {isLeadFallback ? (
                              <span style={{ fontSize: 11, color: T.textMuted }}>แสดงผลอย่างเดียว</span>
                            ) : editRow === r.queue_id ? (
                              <div style={{ display: "flex", gap: 6 }}>
                                <Btn size="sm" variant="success" disabled={saving || !editGroup}
                                  onClick={() => {
                                    const g = groups.find((x) => x.group_code === editGroup);
                                    updateStatus(r.queue_id, "edited", editGroup, g?.group_name, editSubGroup);
                                  }}>
                                  💾
                                </Btn>
                                <Btn size="sm" onClick={() => setEditRow(null)}>✕</Btn>
                              </div>
                            ) : (
                              <div style={{ display: "flex", gap: 5 }}>
                                {r.status !== "approved" && r.status !== "correct" && (
                                  <Btn size="sm" variant="success" disabled={saving}
                                    onClick={() => updateStatus(
                                      r.queue_id,
                                      "approved",
                                      r.suggested_group_code,
                                      r.suggested_group_name,
                                      r.suggested_sub_group
                                    )}
                                    style={{ padding: "4px 10px" }}>✓</Btn>
                                )}
                                {r.status !== "rejected" && (
                                  <Btn size="sm" variant="danger" disabled={saving}
                                    onClick={() => updateStatus(r.queue_id, "rejected")}
                                    style={{ padding: "4px 10px" }}>✗</Btn>
                                )}
                                <Btn size="sm" onClick={() => { setEditRow(r.queue_id); setEditGroup(r.suggested_group_code || ""); setEditSubGroup(r.suggested_sub_group || ""); }}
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
        </SectionCard>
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
  const [accountDetailModal, setAccountDetailModal] = useState(null);
  const [accountDetailLoading, setAccountDetailLoading] = useState(false);
  const [preparingExport, setPreparingExport] = useState(false);
  const [downloadingWord, setDownloadingWord] = useState(false);
  const [workspaceInfo, setWorkspaceInfo] = useState(null);
  const [exportContext, setExportContext] = useState(null);
  const [exportStatusText, setExportStatusText] = useState("");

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

  useEffect(() => {
    setWorkspaceInfo(null);
    setExportContext(null);
    setExportStatusText("");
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
      setWorkspaceInfo(summaryData?.workspace || null);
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
      const { companyId, financialYear } = resolveLegacyFileContextSeed({
        summary,
        coverData,
        selectedFile,
        workspace: workspaceInfo,
        deriveYearFromFileName,
      });
      const payload = {
        ...(companyId ? { company_id: companyId } : {}),
        ...(financialYear ? { financial_year: financialYear } : {}),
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
    }
    setSavingSnapshot(false);
  };

  const getWorkspaceSeed = useCallback(() => ({
    ...resolveLegacyFileContextSeed({
      summary,
      coverData,
      selectedFile,
      workspace: workspaceInfo,
      deriveYearFromFileName,
    }),
  }), [coverData, summary, selectedFile, workspaceInfo, deriveYearFromFileName]);

  const prepareExport = useCallback(async () => {
    if (!fileId) return;
    setPreparingExport(true);
    setExportStatusText("");
    try {
      const { companyId, financialYear } = getWorkspaceSeed();
      const { payload } = await prepareWorkspaceExportBundle({
        fileId,
        companyId,
        financialYear,
        includeNotes: true,
        saveNotes: true,
        replaceExisting: true,
        scope: "all",
      });

      setWorkspaceInfo(payload?.workspace || null);
      setExportContext(payload?.export_context || null);
      setExportStatusText("เตรียม export และซิงก์ร่างหมายเหตุเรียบร้อยแล้ว");
      await load(fileId);
    } catch (e) {
      const message = e?.response?.data?.message || e?.response?.data?.error || e.message;
      alert(`เตรียม export ไม่สำเร็จ: ${message}`);
    } finally {
      setPreparingExport(false);
    }
  }, [fileId, getWorkspaceSeed, load]);

  const openExportPath = useCallback((pathname) => {
    const nextUrl = buildApiUrl(pathname);
    if (!nextUrl) return;
    window.open(nextUrl, "_blank", "noopener,noreferrer");
  }, []);

  const downloadWordExport = useCallback(async () => {
    if (!exportContext?.word_url) return;
    setDownloadingWord(true);
    try {
      await downloadApiBinary(exportContext.word_url, {
        method: "POST",
        body: {},
        fallbackName: `${selectedFile?.original_name || "financial-statement"}.docx`,
      });
    } catch (e) {
      const message = e?.response?.data?.message || e?.response?.data?.error || e.message;
      alert(`ดาวน์โหลด Word ไม่สำเร็จ: ${message}`);
    } finally {
      setDownloadingWord(false);
    }
  }, [exportContext, selectedFile]);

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

  const openAccountDetail = useCallback(async (groupCode, groupLabel, sectionLabel) => {
    if (!fileId || !groupCode) return;
    setAccountDetailLoading(true);
    setAccountDetailModal({ groupCode, groupLabel, sectionLabel, detail: null });
    try {
      const { data } = await API.get(`/fin-notes/${fileId}/detail/${encodeURIComponent(groupCode)}`);
      setAccountDetailModal({ groupCode, groupLabel, sectionLabel, detail: data?.data || null });
    } catch (e) {
      setAccountDetailModal({
        groupCode,
        groupLabel,
        sectionLabel,
        detail: { error: e.response?.data?.error || e.message || "โหลดรายละเอียดไม่สำเร็จ" },
      });
    }
    setAccountDetailLoading(false);
  }, [fileId]);

  const closeAccountDetail = useCallback(() => {
    setAccountDetailModal(null);
    setAccountDetailLoading(false);
  }, []);

  const currentYearLabel = deriveYearFromFileName(selectedFile?.original_name) || summary?.financial_year || selectedFile?.financial_year || "ปีปัจจุบัน";
  const previousYearLabel = prevSummary?.financial_year || (Number(currentYearLabel) ? Number(currentYearLabel) - 1 : "ปีก่อน");
  const reportDateLabel = useMemo(() => {
    const rawDate = coverData?.period_end_date || coverData?.period_end || coverData?.period_end_text || coverData?.date;
    if (rawDate) {
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) {
        return `ณ วันที่ ${parsed.toLocaleDateString("th-TH", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}`;
      }
      return String(rawDate);
    }
    return `ณ วันที่ 31 ธันวาคม ${currentYearLabel}`;
  }, [coverData, currentYearLabel]);
  const profitLossDateLabel = useMemo(() => {
    return `สำหรับปีสิ้นสุดวันที่ 31 ธันวาคม ${currentYearLabel}`;
  }, [currentYearLabel]);
  const companyDisplayName =
    coverData?.company?.name ||
    summary?.company_name ||
    selectedFile?.company_name ||
    selectedFile?.customer_name ||
    "บริษัท";
  const totalExpensesCurr =
    Number(profitLossSections.cogs.total?.curr || 0) +
    Number(profitLossSections.operatingExpenses.total?.curr || 0);
  const totalExpensesPrev =
    Number(comparedData.cogsTotal.prev || 0) +
    Number(comparedData.operatingExpenseTotal.prev || 0);
  const liabilitiesAndEquityPrev =
    Number(comparedData.liabilitiesCurrentTotal.prev || 0) +
    Number(comparedData.liabilitiesNonCurrentTotal.prev || 0) +
    Number(comparedData.equityTotal.prev || 0);

  const accountDetailRows = useMemo(() => {
    const accounts = accountDetailModal?.detail?.accounts || [];
    return accounts.map((item) => {
      const currentAmount = Number(item?.current_amount || 0);
      const previousAmount = Number(item?.previous_amount || 0);
      return {
        ...item,
        account_name: decodeDisplayText(item?.account_name),
        currentDebit: currentAmount >= 0 ? currentAmount : 0,
        currentCredit: currentAmount < 0 ? Math.abs(currentAmount) : 0,
        previousDebit: previousAmount >= 0 ? previousAmount : 0,
        previousCredit: previousAmount < 0 ? Math.abs(previousAmount) : 0,
      };
    });
  }, [accountDetailModal]);

  const docStyles = {
    outer: {
      background: "#edf2f7",
      border: `1px solid ${T.border}`,
      borderRadius: 24,
      padding: 18,
    },
    paper: {
      maxWidth: 980,
      margin: "0 auto",
      background: "#fff",
      borderRadius: 22,
      boxShadow: "0 14px 34px rgba(15,23,42,0.08)",
      border: "1px solid #e5e7eb",
      padding: "42px 56px 48px",
    },
    titleWrap: {
      textAlign: "center",
      marginBottom: 24,
      color: "#0f172a",
    },
    company: {
      fontSize: 18,
      fontWeight: 800,
      marginBottom: 4,
    },
    statement: {
      fontSize: 15,
      fontWeight: 800,
      marginBottom: 4,
    },
    period: {
      fontSize: 13,
      color: "#475569",
    },
    unit: {
      textAlign: "right",
      fontSize: 12,
      color: "#64748b",
      marginBottom: 8,
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: 14,
      color: "#0f172a",
    },
    headerCell: {
      padding: "8px 8px 10px",
      fontWeight: 700,
      color: "#334155",
      borderBottom: "1.5px solid #0f172a",
      textAlign: "right",
      whiteSpace: "nowrap",
    },
    rowLabel: {
      padding: "6px 8px",
      verticalAlign: "top",
    },
    rowLabelIndented: {
      padding: "6px 8px 6px 22px",
      verticalAlign: "top",
    },
    rowLabelIndentedDeep: {
      padding: "6px 8px 6px 38px",
      verticalAlign: "top",
    },
    amount: {
      padding: "6px 8px",
      textAlign: "right",
      fontFamily: T.mono,
      whiteSpace: "nowrap",
      verticalAlign: "top",
    },
    sectionHeading: {
      fontWeight: 800,
      fontSize: 16,
      padding: "18px 8px 8px",
    },
    subHeading: {
      fontWeight: 700,
      padding: "8px 8px 4px",
    },
    totalLabel: {
      padding: "7px 8px",
      fontWeight: 700,
      borderTop: "1px solid #cbd5e1",
    },
    totalAmount: {
      padding: "7px 8px",
      textAlign: "right",
      fontFamily: T.mono,
      whiteSpace: "nowrap",
      fontWeight: 700,
      borderTop: "1px solid #cbd5e1",
    },
    grandLabel: {
      padding: "9px 8px",
      fontWeight: 800,
      borderTop: "3px solid #0f172a",
      borderBottom: "3px double #0f172a",
    },
    grandAmount: {
      padding: "9px 8px",
      textAlign: "right",
      fontFamily: T.mono,
      whiteSpace: "nowrap",
      fontWeight: 800,
      borderTop: "3px solid #0f172a",
      borderBottom: "3px double #0f172a",
    },
    spacer: {
      height: 10,
    },
  };

  const renderDocHeaderRow = () => (
    <tr>
      <td style={{ width: "58%" }} />
      <td style={docStyles.headerCell}>{currentYearLabel}</td>
      {showPrev && <td style={docStyles.headerCell}>{previousYearLabel}</td>}
    </tr>
  );

  const renderDocItemRow = (item, { deep = false } = {}) => (
    <tr key={`${item.code || item.label}-${deep ? "deep" : "base"}`}>
      <td style={deep ? docStyles.rowLabelIndentedDeep : docStyles.rowLabelIndented}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span>{item.label || item.code}</span>
          {item.code && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                openAccountDetail(item.code, item.label || item.code, item.sectionLabel || "");
              }}
              style={{
                border: "1px solid #c7d2fe",
                background: "#eef2ff",
                color: T.blue,
                fontSize: 11,
                fontWeight: 700,
                borderRadius: 999,
                padding: "3px 10px",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              ดูรายละเอียด
            </button>
          )}
        </div>
      </td>
      <td style={docStyles.amount}>{fmt(item.curr)}</td>
      {showPrev && <td style={docStyles.amount}>{fmt(item.prev)}</td>}
    </tr>
  );

  const renderDocSection = (title, items, total, { top = false } = {}) => (
    <>
      <tr>
        <td colSpan={showPrev ? 3 : 2} style={{ ...docStyles.subHeading, paddingTop: top ? 6 : 16 }}>
          {title}
        </td>
      </tr>
      {(items || []).map((item) => renderDocItemRow({ ...item, sectionLabel: title }))}
      {total && (
        <tr>
          <td style={docStyles.totalLabel}>รวม{title}</td>
          <td style={docStyles.totalAmount}>{fmt(total.curr)}</td>
          {showPrev && <td style={docStyles.totalAmount}>{fmt(total.prev)}</td>}
        </tr>
      )}
    </>
  );

  return (
    <div style={PAGE_SHELL_STYLE}>
      <PageHeader
        title="งบการเงิน"
        subtitle="แสดงงบฐานะการเงิน งบกำไรขาดทุน และงบเปลี่ยนแปลงส่วนของผู้ถือหุ้น จาก Sum Lead"
        actions={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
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

          <div style={{ display: "flex", gap: 4, borderBottom: `1px solid ${T.border}`, marginBottom: 18 }}>
            {[["bs", "งบฐานะการเงิน"], ["pl", "งบกำไรขาดทุน"], ["equity", "งบแสดงการเปลี่ยนแปลงส่วนของผู้ถือหุ้น"]].map(([k, label]) => (
              <button key={k} onClick={() => setTab(k)} style={{
                padding: "11px 20px", fontSize: 13, fontWeight: tab === k ? 800 : 600, cursor: "pointer",
                background: tab === k ? "#fff" : "transparent",
                border: "none",
                borderBottom: tab === k ? "2px solid #0f172a" : "2px solid transparent",
                color: tab === k ? "#0f172a" : T.textSub,
                fontFamily: T.font,
                transition: "all 0.15s",
              }}>{label}</button>
            ))}
          </div>

          <div style={docStyles.outer}>
            <div style={docStyles.paper}>
              <div style={docStyles.titleWrap}>
                <div style={docStyles.company}>{companyDisplayName}</div>
                <div style={docStyles.statement}>
                  {tab === "bs"
                    ? "งบฐานะการเงิน"
                    : tab === "pl"
                      ? "งบกำไรขาดทุน"
                      : "งบแสดงการเปลี่ยนแปลงส่วนของผู้ถือหุ้น"}
                </div>
                <div style={docStyles.period}>
                  {tab === "pl" ? profitLossDateLabel : reportDateLabel}
                </div>
              </div>

              <div style={docStyles.unit}>หน่วย: บาท</div>

              {tab === "bs" && summary.assets && (
                <div style={{ overflowX: "auto" }}>
                  <table style={docStyles.table}>
                    <thead>{renderDocHeaderRow()}</thead>
                    <tbody>
                      <tr>
                        <td colSpan={showPrev ? 3 : 2} style={docStyles.sectionHeading}>สินทรัพย์</td>
                      </tr>
                      {renderDocSection("สินทรัพย์หมุนเวียน", comparedData.assetsCurrentItems, comparedData.assetsCurrentTotal, { top: true })}
                      {renderDocSection("สินทรัพย์ไม่หมุนเวียน", comparedData.assetsNonCurrentItems, comparedData.assetsNonCurrentTotal)}
                      <tr>
                        <td style={docStyles.grandLabel}>รวมสินทรัพย์</td>
                        <td style={docStyles.grandAmount}>{fmt(summary.assets.total?.curr)}</td>
                        {showPrev && (
                          <td style={docStyles.grandAmount}>
                            {fmt((comparedData.assetsCurrentTotal.prev || 0) + (comparedData.assetsNonCurrentTotal.prev || 0))}
                          </td>
                        )}
                      </tr>
                      <tr><td colSpan={showPrev ? 3 : 2} style={docStyles.spacer} /></tr>
                      <tr>
                        <td colSpan={showPrev ? 3 : 2} style={docStyles.sectionHeading}>หนี้สินและส่วนของผู้ถือหุ้น</td>
                      </tr>
                      {renderDocSection("หนี้สินหมุนเวียน", comparedData.liabilitiesCurrentItems, comparedData.liabilitiesCurrentTotal, { top: true })}
                      {renderDocSection("หนี้สินไม่หมุนเวียน", comparedData.liabilitiesNonCurrentItems, comparedData.liabilitiesNonCurrentTotal)}
                      <tr>
                        <td style={docStyles.totalLabel}>รวมหนี้สิน</td>
                        <td style={docStyles.totalAmount}>{fmt(summary.liabilities?.total?.curr)}</td>
                        {showPrev && (
                          <td style={docStyles.totalAmount}>
                            {fmt((comparedData.liabilitiesCurrentTotal.prev || 0) + (comparedData.liabilitiesNonCurrentTotal.prev || 0))}
                          </td>
                        )}
                      </tr>
                      <tr><td colSpan={showPrev ? 3 : 2} style={docStyles.spacer} /></tr>
                      {renderDocSection("ส่วนของผู้ถือหุ้น", comparedData.equityItems, null, { top: true })}
                      <tr>
                        <td style={docStyles.totalLabel}>รวมส่วนของผู้ถือหุ้น</td>
                        <td style={docStyles.totalAmount}>{fmt(summary.equity?.total?.curr)}</td>
                        {showPrev && <td style={docStyles.totalAmount}>{fmt(comparedData.equityTotal.prev)}</td>}
                      </tr>
                      <tr>
                        <td style={docStyles.grandLabel}>รวมหนี้สินและส่วนของผู้ถือหุ้น</td>
                        <td style={docStyles.grandAmount}>
                          {fmt((summary.liabilities?.total?.curr || 0) + (summary.equity?.total?.curr || 0))}
                        </td>
                        {showPrev && <td style={docStyles.grandAmount}>{fmt(liabilitiesAndEquityPrev)}</td>}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {tab === "pl" && (
                <div style={{ overflowX: "auto" }}>
                  <table style={docStyles.table}>
                    <thead>{renderDocHeaderRow()}</thead>
                    <tbody>
                      <tr>
                        <td colSpan={showPrev ? 3 : 2} style={docStyles.sectionHeading}>รายได้</td>
                      </tr>
                      {(comparedData.incomeItems || []).map((item) => renderDocItemRow({ ...item, sectionLabel: "รายได้" }))}
                      <tr>
                        <td style={docStyles.totalLabel}>รวมรายได้</td>
                        <td style={docStyles.totalAmount}>{fmt(comparedData.incomeTotal.curr)}</td>
                        {showPrev && <td style={docStyles.totalAmount}>{fmt(comparedData.incomeTotal.prev)}</td>}
                      </tr>
                      <tr><td colSpan={showPrev ? 3 : 2} style={docStyles.spacer} /></tr>
                      <tr>
                        <td colSpan={showPrev ? 3 : 2} style={docStyles.sectionHeading}>ค่าใช้จ่าย</td>
                      </tr>
                      {renderDocSection("ต้นทุนขาย", comparedData.cogsItems, comparedData.cogsTotal, { top: true })}
                      {renderDocSection("ค่าใช้จ่ายในการดำเนินงาน", comparedData.operatingExpenseItems, comparedData.operatingExpenseTotal)}
                      <tr>
                        <td style={docStyles.totalLabel}>รวมค่าใช้จ่าย</td>
                        <td style={docStyles.totalAmount}>{fmt(totalExpensesCurr)}</td>
                        {showPrev && <td style={docStyles.totalAmount}>{fmt(totalExpensesPrev)}</td>}
                      </tr>
                      <tr>
                        <td style={docStyles.grandLabel}>กำไร (ขาดทุน) สุทธิ</td>
                        <td style={docStyles.grandAmount}>{fmt(summary.profit_loss?.net_profit_loss?.curr)}</td>
                        {showPrev && (
                          <td style={docStyles.grandAmount}>
                            {fmt((comparedData.incomeTotal.prev || 0) - totalExpensesPrev)}
                          </td>
                        )}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {tab === "equity" && (
                <div style={{ overflowX: "auto" }}>
                  <table style={docStyles.table}>
                    <thead>{renderDocHeaderRow()}</thead>
                    <tbody>
                      <tr>
                        <td colSpan={showPrev ? 3 : 2} style={docStyles.sectionHeading}>ส่วนของผู้ถือหุ้น</td>
                      </tr>
                      {(comparedData.equityItems || []).map((item) => (
                        <tr key={item.code || item.label}>
                          <td style={docStyles.rowLabelIndented}>{item.label || item.code}</td>
                          <td style={docStyles.amount}>{fmt(item.curr)}</td>
                          {showPrev && <td style={docStyles.amount}>{fmt(item.prev)}</td>}
                        </tr>
                      ))}
                      <tr>
                        <td style={docStyles.grandLabel}>รวมส่วนของผู้ถือหุ้น</td>
                        <td style={docStyles.grandAmount}>{fmt(summary.equity?.total?.curr)}</td>
                        {showPrev && <td style={docStyles.grandAmount}>{fmt(comparedData.equityTotal.prev)}</td>}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {accountDetailModal && (
            <div
              onClick={closeAccountDetail}
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(15,23,42,0.42)",
                backdropFilter: "blur(8px)",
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
                  width: "100%",
                  maxWidth: 980,
                  maxHeight: "88vh",
                  overflow: "hidden",
                  borderRadius: 28,
                  background: "#fff",
                  boxShadow: "0 30px 90px rgba(15,23,42,0.28)",
                }}
              >
                <div
                  style={{
                    padding: "28px 30px 24px",
                    background: "linear-gradient(135deg,#312e81 0%, #4338ca 55%, #4f46e5 100%)",
                    color: "#fff",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 700, opacity: 0.82 }}>รายละเอียดบัญชี</div>
                      <div style={{ marginTop: 8, fontSize: 18, opacity: 0.88 }}>{accountDetailModal.sectionLabel || "หมวดบัญชี"}</div>
                      <div style={{ marginTop: 2, fontSize: 42, fontWeight: 900, lineHeight: 1.05 }}>{accountDetailModal.groupLabel || accountDetailModal.groupCode}</div>
                      <div style={{ marginTop: 8, fontSize: 14, opacity: 0.78 }}>{accountDetailModal.groupCode}</div>
                    </div>
                    <button
                      onClick={closeAccountDetail}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: "50%",
                        border: "1px solid rgba(255,255,255,0.25)",
                        background: "rgba(255,255,255,0.08)",
                        color: "#fff",
                        cursor: "pointer",
                        fontSize: 28,
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginTop: 22 }}>
                    <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 18, padding: "16px 18px" }}>
                      <div style={{ fontSize: 12, opacity: 0.8, fontWeight: 700 }}>ยอดปีปัจจุบัน</div>
                      <div style={{ marginTop: 6, fontFamily: T.mono, fontSize: 18, fontWeight: 900 }}>{fmt(accountDetailModal.detail?.current_total)}</div>
                    </div>
                    <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 18, padding: "16px 18px" }}>
                      <div style={{ fontSize: 12, opacity: 0.8, fontWeight: 700 }}>ยอดปีก่อน</div>
                      <div style={{ marginTop: 6, fontFamily: T.mono, fontSize: 18, fontWeight: 900 }}>{fmt(accountDetailModal.detail?.previous_total)}</div>
                    </div>
                    <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: 18, padding: "16px 18px" }}>
                      <div style={{ fontSize: 12, opacity: 0.8, fontWeight: 700 }}>จำนวนบัญชีย่อย</div>
                      <div style={{ marginTop: 6, fontSize: 18, fontWeight: 900, color: "#86efac" }}>{accountDetailModal.detail?.account_count || 0} รหัส</div>
                    </div>
                  </div>
                </div>

                <div style={{ padding: 0, maxHeight: "calc(88vh - 245px)", overflow: "auto" }}>
                  {accountDetailLoading ? (
                    <div style={{ display: "flex", justifyContent: "center", padding: 50 }}><Spinner size={28} /></div>
                  ) : accountDetailModal.detail?.error ? (
                    <div style={{ padding: 24 }}><Alert type="error">{accountDetailModal.detail.error}</Alert></div>
                  ) : (
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead>
                        <tr style={{ background: "#f8fafc" }}>
                          <Th>รหัสบัญชี</Th>
                          <Th>ชื่อบัญชี</Th>
                          <Th right>{currentYearLabel} เดบิต</Th>
                          <Th right>{currentYearLabel} เครดิต</Th>
                          <Th right>{previousYearLabel} เดบิต</Th>
                          <Th right>{previousYearLabel} เครดิต</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {accountDetailRows.map((row, i) => (
                          <tr key={`${row.account_code || row.account_name}-${i}`} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}>
                            <td style={{ padding: "11px 14px", borderBottom: `1px solid ${T.border}`, fontFamily: T.mono, color: T.blue, fontWeight: 700 }}>{row.account_code || "—"}</td>
                            <td style={{ padding: "11px 14px", borderBottom: `1px solid ${T.border}`, color: T.text }}>{decodeDisplayText(row.account_name) || "—"}</td>
                            <td style={{ padding: "11px 14px", borderBottom: `1px solid ${T.border}`, textAlign: "right", fontFamily: T.mono }}>{row.currentDebit ? fmt(row.currentDebit) : "–"}</td>
                            <td style={{ padding: "11px 14px", borderBottom: `1px solid ${T.border}`, textAlign: "right", fontFamily: T.mono }}>{row.currentCredit ? fmt(row.currentCredit) : "–"}</td>
                            <td style={{ padding: "11px 14px", borderBottom: `1px solid ${T.border}`, textAlign: "right", fontFamily: T.mono, color: T.textSub }}>{row.previousDebit ? fmt(row.previousDebit) : "–"}</td>
                            <td style={{ padding: "11px 14px", borderBottom: `1px solid ${T.border}`, textAlign: "right", fontFamily: T.mono, color: T.textSub }}>{row.previousCredit ? fmt(row.previousCredit) : "–"}</td>
                          </tr>
                        ))}
                        <tr style={{ background: "#eef2ff" }}>
                          <td colSpan={2} style={{ padding: "12px 14px", fontWeight: 900, color: T.blue }}>รวม</td>
                          <td style={{ padding: "12px 14px", textAlign: "right", fontWeight: 900, color: T.blue, fontFamily: T.mono }}>
                            {fmt(accountDetailRows.reduce((sum, row) => sum + Number(row.currentDebit || 0), 0))}
                          </td>
                          <td style={{ padding: "12px 14px", textAlign: "right", fontWeight: 900, color: T.blue, fontFamily: T.mono }}>
                            {fmt(accountDetailRows.reduce((sum, row) => sum + Number(row.currentCredit || 0), 0))}
                          </td>
                          <td style={{ padding: "12px 14px", textAlign: "right", fontWeight: 900, color: T.blue, fontFamily: T.mono }}>
                            {fmt(accountDetailRows.reduce((sum, row) => sum + Number(row.previousDebit || 0), 0))}
                          </td>
                          <td style={{ padding: "12px 14px", textAlign: "right", fontWeight: 900, color: T.blue, fontFamily: T.mono }}>
                            {fmt(accountDetailRows.reduce((sum, row) => sum + Number(row.previousCredit || 0), 0))}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  )}
                </div>

                <div style={{ padding: "16px 24px", display: "flex", justifyContent: "flex-end", borderTop: `1px solid ${T.border}` }}>
                  <Btn onClick={closeAccountDetail} style={{ minWidth: 88, background: "linear-gradient(135deg,#4f46e5,#4338ca)", border: "none", color: "#fff" }}>
                    ปิด
                  </Btn>
                </div>
              </div>
            </div>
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
    <div style={PAGE_SHELL_STYLE}>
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
  const [noteContext, setNoteContext] = useState(null);
  const [compareNoteContext, setCompareNoteContext] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ mapped_group_code: "", note_title: "", note_type: "STANDARD_TABLE", description_top: "", description_bottom: "" });
  const [saving, setSaving] = useState(false);
  const [syncingWorkspaceNotes, setSyncingWorkspaceNotes] = useState(false);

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

  const loadNoteContext = useCallback(async (id, setter) => {
    if (!id) return setter(null);
    const { data } = await API.get(`/fin-notes/${id}/context`);
    setter(data?.data || data || null);
  }, []);

  useEffect(() => {
    if (!fileId) {
      setSummaryRows([]);
      setNoteContext(null);
      return;
    }
    setLoading(true);
    Promise.allSettled([
      loadSummary(fileId, setSummaryRows),
      loadNoteContext(fileId, setNoteContext),
    ]).finally(() => setLoading(false));
  }, [fileId, loadSummary, loadNoteContext]);

  useEffect(() => {
    if (!compareFileId) {
      setCompareSummaryRows([]);
      setCompareNoteContext(null);
      return;
    }
    Promise.allSettled([
      loadSummary(compareFileId, setCompareSummaryRows),
      loadNoteContext(compareFileId, setCompareNoteContext),
    ]);
  }, [compareFileId, loadSummary, loadNoteContext]);

  useEffect(() => {
    if (!fileId || !files.length || compareFileId) return;
    const suggestedCompareFileId = String(noteContext?.suggested_compare_file?.id || "");
    if (suggestedCompareFileId && String(suggestedCompareFileId) !== String(fileId)) {
      const existsInFileList = files.some((f) => String(f.id) === suggestedCompareFileId);
      if (existsInFileList) {
        setCompareFileId(suggestedCompareFileId);
        return;
      }
    }
    const currentYear = Number(noteContext?.financial_year || selectedFile?.financial_year || deriveYearFromFileName(selectedFile?.original_name) || 0);
    if (!currentYear) return;
    const currentCustomerId = Number(noteContext?.legacy_customer_id || selectedFile?.customer_id || 0) || null;
    const fallback = files.find((f) => {
      if (String(f.id) === String(fileId)) return false;
      const year = Number(f.financial_year || deriveYearFromFileName(f.original_name) || 0);
      if (year !== currentYear - 1) return false;
      if (!currentCustomerId) return true;
      return Number(f.customer_id || 0) === currentCustomerId;
    });
    if (fallback) {
      setCompareFileId(String(fallback.id));
      return;
    }
    const yearOnlyFallback = files.find((f) => {
      if (String(f.id) === String(fileId)) return false;
      const year = Number(f.financial_year || deriveYearFromFileName(f.original_name) || 0);
      return year === currentYear - 1;
    });
    if (yearOnlyFallback) setCompareFileId(String(yearOnlyFallback.id));
  }, [fileId, files, compareFileId, deriveYearFromFileName, selectedFile, noteContext]);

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
      const key = item.account_code || decodeDisplayText(item.account_name);
      map.set(key, {
        account_code: item.account_code,
        account_name: decodeDisplayText(item.account_name),
        current_amount: Number(item.current_amount || 0),
        compare_amount: Number(item.previous_amount || 0),
      });
    });
    (compareDetail?.accounts || []).forEach((item) => {
      const key = item.account_code || decodeDisplayText(item.account_name);
      const next = map.get(key) || { account_code: item.account_code, account_name: decodeDisplayText(item.account_name), current_amount: 0, compare_amount: 0 };
      next.compare_amount = Number(item.current_amount || item.previous_amount || 0);
      map.set(key, next);
    });
    return Array.from(map.values());
  }, [detail, compareDetail]);

  const getWorkspaceSeed = useCallback(() => ({
    ...resolveLegacyFileContextSeed({
      summary: noteContext
        ? {
            company_id: noteContext.company_id,
            financial_year: noteContext.financial_year,
            workspace: noteContext.workspace,
          }
        : null,
      selectedFile,
      deriveYearFromFileName,
    }),
  }), [selectedFile, deriveYearFromFileName, noteContext]);

  const currentFinancialYearLabel = noteContext?.financial_year || getWorkspaceSeed().financialYear || "-";
  const compareFinancialYearLabel =
    compareNoteContext?.financial_year ||
    noteContext?.suggested_compare_file?.financial_year ||
    selectedCompareFile?.financial_year ||
    deriveYearFromFileName(selectedCompareFile?.original_name) ||
    (Number(currentFinancialYearLabel) ? Number(currentFinancialYearLabel) - 1 : "ปีเปรียบเทียบ");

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

  const syncWorkspaceNotes = async () => {
    if (!fileId) return alert("กรุณาเลือกไฟล์");
    setSyncingWorkspaceNotes(true);
    setAiResult("");
    try {
      const { companyId, financialYear } = getWorkspaceSeed();
      const { payload } = await prepareWorkspaceExportBundle({
        fileId,
        companyId,
        financialYear,
        includeNotes: true,
        saveNotes: true,
        replaceExisting: true,
        scope: "all",
      });

      await loadSummary(fileId, setSummaryRows);
      const noteCount = payload?.notes_save?.result?.note_count || payload?.notes_save?.note_count || 0;
      setAiResult(`✅ ซิงก์ร่างหมายเหตุจาก workspace สำเร็จ ${noteCount} รายการ`);
    } catch (e) {
      const message = e?.response?.data?.message || e?.response?.data?.error || e.message;
      setAiResult(`❌ ซิงก์ร่างหมายเหตุจาก workspace ไม่สำเร็จ: ${message}`);
    } finally {
      setSyncingWorkspaceNotes(false);
    }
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
    <div style={PAGE_SHELL_STYLE}>
      <PageHeader
        title="หมายเหตุประกอบงบการเงิน"
        subtitle={`Notes to Financial Statements${selectedFile ? ` — ปีบัญชี ${currentFinancialYearLabel}` : ""}`}
        actions={<div style={{ display: "flex", gap: 8 }}>{fileId && <Btn onClick={openAdd}>＋ เพิ่มหมายเหตุ</Btn>}<Btn variant="primary" onClick={generateAI} disabled={generating || !fileId} style={{ background: `linear-gradient(135deg,${T.blue},${T.purple})`, border: "none" }}>{generating ? <><Spinner size={14} /> กำลังสร้าง...</> : "✨ สร้างด้วย AI"}</Btn></div>}
      />

      <SectionCard
        icon="📝"
        title="เลือกไฟล์งบและปีเปรียบเทียบ"
        subtitle="ระบบจะใช้ไฟล์ปัจจุบันและไฟล์ปีก่อนเพื่อสร้างและซิงก์ร่างหมายเหตุ"
        style={{ padding: "16px 20px", marginBottom: 20 }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <div>
            <label style={FIELD_LABEL_STYLE}>ปัจจุบัน</label>
            <select value={fileId} onChange={(e) => setFileId(e.target.value)} style={controlStyle({ active: Boolean(fileId) })}>
              <option value="">— เลือกไฟล์ —</option>
              {files.map((f) => {
                const optionYear = f.financial_year || deriveYearFromFileName(f.original_name) || "";
                return <option key={f.id} value={f.id}>{f.original_name}{optionYear ? ` (${optionYear})` : ""}</option>;
              })}
            </select>
          </div>
          <div>
            <label style={FIELD_LABEL_STYLE}>ปีเปรียบเทียบ</label>
            <select value={compareFileId} onChange={(e) => setCompareFileId(e.target.value)} style={controlStyle({ active: Boolean(compareFileId), background: compareFileId ? "#fff7ed" : "#fff" })}>
              <option value="">— ไม่บังคับ —</option>
              {files.filter((f) => String(f.id) !== String(fileId)).map((f) => {
                const optionYear = f.financial_year || deriveYearFromFileName(f.original_name) || "";
                return <option key={f.id} value={f.id}>{f.original_name}{optionYear ? ` (${optionYear})` : ""}</option>;
              })}
            </select>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 14, paddingTop: 14, borderTop: `1px solid ${T.border}` }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: T.text }}>ซิงก์หมายเหตุจาก Workspace</div>
            <div style={{ fontSize: 11, color: T.textMuted, marginTop: 4 }}>
              ใช้ current/prior snapshots และ template ในระบบใหม่เพื่ออัปเดตร่างหมายเหตุ
            </div>
          </div>
          <Btn onClick={syncWorkspaceNotes} disabled={!fileId || syncingWorkspaceNotes}>
            {syncingWorkspaceNotes ? <><Spinner size={14} /> กำลังซิงก์...</> : "ซิงก์หมายเหตุ"}
          </Btn>
        </div>
      </SectionCard>

      {aiResult && (
        <div style={{ marginBottom: 16 }}>
          <Alert type={aiResult.startsWith("❌") ? "error" : "success"}>{aiResult}</Alert>
        </div>
      )}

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
                          <Th right>{currentFinancialYearLabel || "ปีปัจจุบัน"} (บาท)</Th>
                          <Th right>{compareFinancialYearLabel || "ปีเปรียบเทียบ"} (บาท)</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {mergedAccounts.map((row, i) => (
                          <tr key={`${row.account_code}-${i}`} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}>
                            <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}` }}><div style={{ fontWeight: 700 }}>{decodeDisplayText(row.account_name)}</div>{row.account_code && <div style={{ fontFamily: T.mono, fontSize: 11, color: T.textSub }}>{row.account_code}</div>}</td>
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

function PipelinePage() {
  const [companies, setCompanies] = useState([]);
  const [customerCompanies, setCustomerCompanies] = useState([]);
  const [sourceFiles, setSourceFiles] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [reviewItems, setReviewItems] = useState([]);
  const [snapshots, setSnapshots] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [selectedJobTimeline, setSelectedJobTimeline] = useState(null);
  const [selectedSourceId, setSelectedSourceId] = useState(null);
  const [selectedSourceDetail, setSelectedSourceDetail] = useState(null);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState(null);
  const [selectedSnapshotDetail, setSelectedSnapshotDetail] = useState(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [selectedTemplateDetail, setSelectedTemplateDetail] = useState(null);
  const [renderPayloadPreview, setRenderPayloadPreview] = useState(null);
  const [selectedReviewId, setSelectedReviewId] = useState(null);
  const [selectedReviewIds, setSelectedReviewIds] = useState([]);
  const [selectedSnapshotIds, setSelectedSnapshotIds] = useState([]);
  const [selectedFileIds, setSelectedFileIds] = useState([]);
  const [companyId, setCompanyId] = useState("");
  const [financialYear, setFinancialYear] = useState("2567");
  const [fileRole, setFileRole] = useState("prev_fs_pdf");
  const [uploadFile, setUploadFile] = useState(null);
  const [legacyExcelFiles, setLegacyExcelFiles] = useState([]);
  const [quickCurrentFileId, setQuickCurrentFileId] = useState(() => localStorage.getItem("excel_selected_file_id") || "");
  const [quickPriorFile, setQuickPriorFile] = useState(null);
  const [quickImporting, setQuickImporting] = useState(false);
  const [quickWorkspaceContext, setQuickWorkspaceContext] = useState(null);
  const [templateCompanyId, setTemplateCompanyId] = useState("");
  const [templateRole, setTemplateRole] = useState("cover");
  const [templateName, setTemplateName] = useState("");
  const [templateFile, setTemplateFile] = useState(null);
  const [jobType, setJobType] = useState("backfill_prev_fs");
  const [filterCustomerId, setFilterCustomerId] = useState(() => localStorage.getItem("fs_pipeline_filter_customer_id") || "");
  const [filterCompanyId, setFilterCompanyId] = useState(() => localStorage.getItem("fs_pipeline_filter_company_id") || "");
  const [filterYear, setFilterYear] = useState(() => localStorage.getItem("fs_pipeline_filter_year") || "");
  const [filterReviewStatus, setFilterReviewStatus] = useState(() => localStorage.getItem("fs_pipeline_filter_review_status") || "open");
  const [filterSnapshotType, setFilterSnapshotType] = useState(() => localStorage.getItem("fs_pipeline_filter_snapshot_type") || "");
  const [autoRefresh, setAutoRefresh] = useState(() => localStorage.getItem("fs_pipeline_auto_refresh") === "1");
  const [savedViews, setSavedViews] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("fs_pipeline_saved_views") || "[]");
    } catch {
      return [];
    }
  });
  const [viewName, setViewName] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [creatingJob, setCreatingJob] = useState(false);
  const [workerRunning, setWorkerRunning] = useState(false);
  const [jobDetailLoading, setJobDetailLoading] = useState(false);
  const [jobTimelineLoading, setJobTimelineLoading] = useState(false);
  const [sourceDetailLoading, setSourceDetailLoading] = useState(false);
  const [snapshotDetailLoading, setSnapshotDetailLoading] = useState(false);
  const [templateDetailLoading, setTemplateDetailLoading] = useState(false);
  const [renderPayloadLoading, setRenderPayloadLoading] = useState(false);
  const [healthSummary, setHealthSummary] = useState({ totals: null, by_role: [] });
  const [users, setUsers] = useState([]);
  const [reviewAssignedTo, setReviewAssignedTo] = useState("");
  const [reviewStatusDraft, setReviewStatusDraft] = useState("in_review");
  const [reviewNoteDraft, setReviewNoteDraft] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [banner, setBanner] = useState(null);
  const bannerTimerRef = useRef(null);
  const autoRefreshTimerRef = useRef(null);

  const unwrapRows = useCallback((payload) => (Array.isArray(payload) ? payload : payload?.data || []), []);

  const showBanner = useCallback((type, text) => {
    setBanner({ type, text });
    window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => setBanner(null), 3000);
  }, []);

  useEffect(() => () => window.clearTimeout(bannerTimerRef.current), []);
  useEffect(() => () => window.clearInterval(autoRefreshTimerRef.current), []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const sourceQuery = new URLSearchParams({ limit: "100" });
      if (filterCompanyId) sourceQuery.set("company_id", filterCompanyId);
      if (filterYear) sourceQuery.set("financial_year", filterYear);

      const reviewQuery = new URLSearchParams({ limit: "50" });
      if (filterCompanyId) reviewQuery.set("company_id", filterCompanyId);
      if (filterYear) reviewQuery.set("financial_year", filterYear);
      if (filterReviewStatus) reviewQuery.set("review_status", filterReviewStatus);

      const snapshotQuery = new URLSearchParams({ limit: "50" });
      if (filterCompanyId) snapshotQuery.set("company_id", filterCompanyId);
      if (filterYear) snapshotQuery.set("financial_year", filterYear);
      if (filterSnapshotType) snapshotQuery.set("snapshot_type", filterSnapshotType);

      const [customerCompaniesRes, companiesRes, filesRes, jobsRes, reviewRes, snapshotsRes, healthRes, templatesRes] = await Promise.allSettled([
        API.get("/companies"),
        API.get("/fs-pipeline/company-options?limit=500"),
        API.get(`/fs-pipeline/source-files?${sourceQuery.toString()}`),
        API.get("/fs-pipeline/import-jobs?limit=20"),
        API.get(`/fs-pipeline/review-queue?${reviewQuery.toString()}`),
        API.get(`/fs-pipeline/snapshots?${snapshotQuery.toString()}`),
        API.get(`/fs-pipeline/health?${snapshotQuery.toString()}`),
        API.get(`/fs-pipeline/templates?limit=100${filterCompanyId ? `&company_id=${filterCompanyId}` : ""}`),
      ]);

      setCustomerCompanies(unwrapRows(customerCompaniesRes.value?.data));
      setCompanies(unwrapRows(companiesRes.value?.data).filter((row) => row?.is_mapped));
      setSourceFiles(unwrapRows(filesRes.value?.data));
      setJobs(unwrapRows(jobsRes.value?.data));
      setReviewItems(unwrapRows(reviewRes.value?.data));
      setSnapshots(unwrapRows(snapshotsRes.value?.data));
      setHealthSummary(healthRes.value?.data?.data || { totals: null, by_role: [] });
      setTemplates(unwrapRows(templatesRes.value?.data));
    } catch {
    } finally {
      setLoading(false);
    }
  }, [unwrapRows, filterCompanyId, filterYear, filterReviewStatus, filterSnapshotType]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    API.get("/files")
      .then(({ data }) => setLegacyExcelFiles(unwrapRows(data)))
      .catch(() => setLegacyExcelFiles([]));
  }, [unwrapRows]);

  useEffect(() => {
    localStorage.setItem("fs_pipeline_filter_customer_id", filterCustomerId);
    localStorage.setItem("fs_pipeline_filter_company_id", filterCompanyId);
    localStorage.setItem("fs_pipeline_filter_year", filterYear);
    localStorage.setItem("fs_pipeline_filter_review_status", filterReviewStatus);
    localStorage.setItem("fs_pipeline_filter_snapshot_type", filterSnapshotType);
  }, [filterCustomerId, filterCompanyId, filterYear, filterReviewStatus, filterSnapshotType]);

  useEffect(() => {
    if (!filterCustomerId && filterCompanyId) {
      setFilterCompanyId("");
    }
  }, [filterCustomerId, filterCompanyId]);

  useEffect(() => {
    localStorage.setItem("fs_pipeline_auto_refresh", autoRefresh ? "1" : "0");
    window.clearInterval(autoRefreshTimerRef.current);
    if (!autoRefresh) return;
    autoRefreshTimerRef.current = window.setInterval(() => {
      loadAll();
    }, 15000);
  }, [autoRefresh, loadAll]);

  useEffect(() => {
    API.get("/users")
      .then(({ data }) => setUsers(unwrapRows(data)))
      .catch(() => setUsers([]));
  }, [unwrapRows]);

  useEffect(() => {
    if (!quickCurrentFileId) {
      setQuickWorkspaceContext(null);
      return;
    }

    let cancelled = false;
    resolveReportingWorkspaceForLegacyFile({ fileId: quickCurrentFileId })
      .then((data) => {
        if (!cancelled) {
          setQuickWorkspaceContext(data?.data || data || null);
        }
      })
      .catch(() => {
        if (!cancelled) setQuickWorkspaceContext(null);
      });

    return () => {
      cancelled = true;
    };
  }, [quickCurrentFileId]);

  useEffect(() => {
    if (!selectedJobId) {
      setSelectedJob(null);
      setSelectedJobTimeline(null);
      return;
    }
    setJobDetailLoading(true);
    API.get(`/fs-pipeline/import-jobs/${selectedJobId}`)
      .then(({ data }) => setSelectedJob(data?.data || data || null))
      .catch(() => setSelectedJob(null))
      .finally(() => setJobDetailLoading(false));
  }, [selectedJobId]);

  useEffect(() => {
    if (!selectedJobId) {
      setSelectedJobTimeline(null);
      return;
    }
    setJobTimelineLoading(true);
    API.get(`/fs-pipeline/import-jobs/${selectedJobId}/timeline`)
      .then(({ data }) => setSelectedJobTimeline(data?.data || data || null))
      .catch(() => setSelectedJobTimeline(null))
      .finally(() => setJobTimelineLoading(false));
  }, [selectedJobId]);

  useEffect(() => {
    if (!selectedSourceId) {
      setSelectedSourceDetail(null);
      return;
    }
    setSourceDetailLoading(true);
    API.get(`/fs-pipeline/source-files/${selectedSourceId}`)
      .then(({ data }) => setSelectedSourceDetail(data?.data || data || null))
      .catch(() => setSelectedSourceDetail(null))
      .finally(() => setSourceDetailLoading(false));
  }, [selectedSourceId]);

  useEffect(() => {
    if (!selectedSnapshotId) {
      setSelectedSnapshotDetail(null);
      setRenderPayloadPreview(null);
      return;
    }
    setSnapshotDetailLoading(true);
    API.get(`/fs-pipeline/snapshots/${selectedSnapshotId}`)
      .then(({ data }) => setSelectedSnapshotDetail(data?.data || data || null))
      .catch(() => setSelectedSnapshotDetail(null))
      .finally(() => setSnapshotDetailLoading(false));
  }, [selectedSnapshotId]);

  useEffect(() => {
    if (!selectedSnapshotId) {
      setRenderPayloadPreview(null);
      return;
    }
    setRenderPayloadLoading(true);
    API.get(`/fs-pipeline/render-payload?snapshot_id=${selectedSnapshotId}`)
      .then(({ data }) => setRenderPayloadPreview(data?.data || data || null))
      .catch(() => setRenderPayloadPreview(null))
      .finally(() => setRenderPayloadLoading(false));
  }, [selectedSnapshotId]);

  useEffect(() => {
    if (!selectedTemplateId) {
      setSelectedTemplateDetail(null);
      return;
    }
    setTemplateDetailLoading(true);
    API.get(`/fs-pipeline/templates/${selectedTemplateId}`)
      .then(({ data }) => setSelectedTemplateDetail(data?.data || data || null))
      .catch(() => setSelectedTemplateDetail(null))
      .finally(() => setTemplateDetailLoading(false));
  }, [selectedTemplateId]);

  const selectedCompany = useMemo(
    () => customerCompanies.find((c) => String(c.id) === String(companyId)) || null,
    [customerCompanies, companyId]
  );
  const filterCompanyOptions = useMemo(
    () =>
      customerCompanies.map((customer) => {
        const mapped = companies.find((row) => String(row.customer_id) === String(customer.id));
        return {
          customer_id: customer.id,
          company_name: customer.company_name,
          sme_company_id: mapped?.sme_company_id || "",
        };
      }),
    [customerCompanies, companies]
  );
  const jobTypeOptions = useMemo(() => ([
    { value: "backfill_prev_fs", label: "นำเข้างบการเงินปีก่อน" },
    { value: "import_prev_tb", label: "นำเข้างบทดลองปีก่อน" },
    { value: "rebuild_snapshot", label: "สร้างข้อมูลใหม่จากไฟล์เดิม" },
  ]), []);
  const fileRoleLabelMap = useMemo(() => ({
    prev_fs_pdf: "งบการเงินปีก่อน PDF",
    prev_fs_xlsx: "งบการเงินปีก่อน Excel",
    prev_tb_xlsx: "งบทดลองปีก่อน Excel",
    curr_fs_xlsx: "งบการเงินปีปัจจุบัน Excel",
    curr_tb_xlsx: "งบทดลองปีปัจจุบัน Excel",
  }), []);
  const snapshotTypeLabelMap = useMemo(() => ({
    prev_year_fs: "ข้อมูลงบปีก่อน",
    current_year_fs: "ข้อมูลงบปีปัจจุบัน",
  }), []);
  const jobTypeLabel = useCallback((value) => {
    const found = jobTypeOptions.find((item) => item.value === value);
    return found?.label || value;
  }, [jobTypeOptions]);
  const fileRoleLabel = useCallback((value) => fileRoleLabelMap[value] || value, [fileRoleLabelMap]);
  const snapshotTypeLabel = useCallback((value) => snapshotTypeLabelMap[value] || value, [snapshotTypeLabelMap]);
  const selectedReview = useMemo(
    () => reviewItems.find((item) => item.id === selectedReviewId) || null,
    [reviewItems, selectedReviewId]
  );
  const selectedReviewSnapshot = useMemo(
    () => snapshots.find((row) => row.id === selectedReview?.snapshot_id) || null,
    [snapshots, selectedReview]
  );
  const allVisibleSourceIds = useMemo(() => sourceFiles.map((row) => row.id), [sourceFiles]);
  const allVisibleReviewIds = useMemo(() => reviewItems.map((row) => row.id), [reviewItems]);
  const allVisibleSnapshotIds = useMemo(() => snapshots.map((row) => row.id), [snapshots]);
  const summaryCards = useMemo(() => {
    const runningJobs = jobs.filter((job) => job.status === "running").length;
    const queuedJobs = jobs.filter((job) => job.status === "queued").length;
    const openReviews = reviewItems.filter((item) => item.review_status === "open" || item.review_status === "in_review").length;
    const approvedSnapshots = snapshots.filter((item) => item.statement_set_status === "approved").length;
    const reviewSnapshots = snapshots.filter((item) => item.statement_set_status === "review_required" || item.statement_set_status === "draft").length;
    return [
      { label: "งานรอประมวลผล", value: queuedJobs, color: T.amber, bg: T.amberLight },
      { label: "งานที่กำลังทำ", value: runningJobs, color: T.blue, bg: T.blueLight },
      { label: "รายการที่ต้องตรวจ", value: openReviews, color: T.red, bg: T.redLight },
      { label: "ข้อมูลงบที่อนุมัติแล้ว", value: approvedSnapshots, color: T.green, bg: T.greenLight },
      { label: "ข้อมูลงบฉบับร่าง", value: reviewSnapshots, color: T.purple, bg: T.purpleLight },
    ];
  }, [jobs, reviewItems, snapshots]);

  useEffect(() => {
    setReviewAssignedTo(selectedReview?.assigned_to ? String(selectedReview.assigned_to) : "");
    setReviewStatusDraft(selectedReview?.review_status || "in_review");
    setReviewNoteDraft(selectedReview?.resolution_note || "");
  }, [selectedReview]);

  const toggleFileSelection = (id) => {
    setSelectedFileIds((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );
  };

  const toggleReviewSelection = (id) => {
    setSelectedReviewIds((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );
  };

  const toggleSnapshotSelection = (id) => {
    setSelectedSnapshotIds((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );
  };

  const handleFilterCustomerChange = (nextCustomerId) => {
    setFilterCustomerId(nextCustomerId);
    if (!nextCustomerId) {
      setFilterCompanyId("");
      return;
    }
    const mapped = filterCompanyOptions.find((row) => String(row.customer_id) === String(nextCustomerId));
    setFilterCompanyId(mapped?.sme_company_id ? String(mapped.sme_company_id) : "");
  };

  const uploadSourceFile = async () => {
    if (!uploadFile || !companyId || !financialYear || !fileRole) {
      showBanner("warning", "กรุณาเลือกบริษัท ปี และไฟล์ให้ครบ");
      return;
    }
    const formData = new FormData();
    formData.append("file", uploadFile);
    formData.append("customer_id", companyId);
    formData.append("financial_year", financialYear);
    formData.append("file_role", fileRole);

    setUploading(true);
    try {
      const response = await API.post("/fs-pipeline/source-files", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const saved = response?.data?.data || response?.data || {};
      setUploadFile(null);
      const fileInput = document.getElementById("pipeline-upload-input");
      if (fileInput) fileInput.value = "";
      setSelectedSourceId(saved?.id || null);
      setFilterCustomerId(String(companyId));
      setFilterCompanyId(saved?.company_id ? String(saved.company_id) : "");
      setFilterYear(String(financialYear));
      showBanner("success", "ลงทะเบียน source file สำเร็จ");
      if (
        String(filterCustomerId || "") === String(companyId) &&
        String(filterCompanyId || "") === String(saved?.company_id || "") &&
        String(filterYear || "") === String(financialYear)
      ) {
        await loadAll();
      }
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
    setUploading(false);
  };

  const quickImportPriorFile = async () => {
    if (!quickCurrentFileId || !quickPriorFile) {
      showBanner("warning", "กรุณาเลือกไฟล์งานปัจจุบันและไฟล์ปีก่อนให้ครบ");
      return;
    }

    const formData = new FormData();
    formData.append("file", quickPriorFile);
    formData.append("legacy_excel_file_id", quickCurrentFileId);

    setQuickImporting(true);
    try {
      const response = await API.post("/fs-pipeline/source-files", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const saved = response?.data?.data || response?.data || {};
      setQuickPriorFile(null);
      const fileInput = document.getElementById("pipeline-quick-upload-input");
      if (fileInput) fileInput.value = "";
      setSelectedSourceId(saved?.id || null);
      if (saved?.workspace?.company_id) setFilterCompanyId(String(saved.workspace.company_id));
      if (saved?.financial_year) setFilterYear(String(saved.financial_year));
      showBanner(
        "success",
        `นำเข้าไฟล์ปีก่อนสำเร็จ (${fileRoleLabel(saved?.file_role || saved?.classification?.compatibility_source_role || "auto")})`
      );
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.message || e.response?.data?.error || e.message);
    }
    setQuickImporting(false);
  };

  const createJob = async () => {
    if (!selectedFileIds.length) {
      showBanner("warning", "เลือก source file อย่างน้อย 1 รายการ");
      return;
    }
    setCreatingJob(true);
    try {
      await API.post("/fs-pipeline/import-jobs", {
        job_type: jobType,
        source_file_ids: selectedFileIds,
      });
      showBanner("success", "สร้าง import job แล้ว");
      setSelectedFileIds([]);
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
    setCreatingJob(false);
  };

  const runWorkerOnce = async () => {
    setWorkerRunning(true);
    try {
      const { data } = await API.post("/fs-pipeline/workers/run-once");
      showBanner("success", data?.message || (data?.data?.processed ? "worker ประมวลผล 1 รายการแล้ว" : "ไม่มี queued items"));
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
    setWorkerRunning(false);
  };

  const actOnSnapshot = async (snapshotId, action) => {
    try {
      if (action === "reject") {
        const note = window.prompt("เหตุผลที่ reject", "") || "";
        await API.post(`/fs-pipeline/snapshots/${snapshotId}/reject`, { resolution_note: note });
      } else {
        await API.post(`/fs-pipeline/snapshots/${snapshotId}/${action}`);
      }
      showBanner("success", `snapshot ${action} สำเร็จ`);
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
  };

  const saveReviewResolution = async () => {
    if (!selectedReview) return;
    setSavingReview(true);
    try {
      await API.post(`/fs-pipeline/review-queue/${selectedReview.id}/resolve`, {
        assigned_to: reviewAssignedTo || null,
        review_status: reviewStatusDraft || null,
        resolution_note: reviewNoteDraft,
      });
      showBanner("success", "อัปเดต review item แล้ว");
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
    setSavingReview(false);
  };

  const approveSelectedReview = async () => {
    if (!selectedReview) return;
    setSavingReview(true);
    try {
      await API.post(`/fs-pipeline/review-queue/${selectedReview.id}/resolve`, {
        assigned_to: reviewAssignedTo || null,
        review_status: "approved",
        resolution_note: reviewNoteDraft,
      });
      setReviewStatusDraft("approved");
      showBanner("success", "อนุมัติ review item แล้ว");
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
    setSavingReview(false);
  };

  const bulkResolveReviews = async () => {
    if (!selectedReviewIds.length) {
      showBanner("warning", "เลือก review items ก่อน");
      return;
    }
    setSavingReview(true);
    try {
      await API.post("/fs-pipeline/review-queue/bulk-resolve", {
        review_queue_ids: selectedReviewIds,
        assigned_to: reviewAssignedTo || null,
        review_status: reviewStatusDraft || null,
        resolution_note: reviewNoteDraft,
      });
      showBanner("success", `อัปเดต review ${selectedReviewIds.length} รายการแล้ว`);
      setSelectedReviewIds([]);
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
    setSavingReview(false);
  };

  const bulkActOnSnapshots = async (action) => {
    if (!selectedSnapshotIds.length) {
      showBanner("warning", "เลือก snapshots ก่อน");
      return;
    }
    try {
      if (action === "reject") {
        const note = window.prompt("เหตุผลที่ reject snapshots", "") || "";
        await API.post("/fs-pipeline/snapshots/bulk-reject", {
          snapshot_ids: selectedSnapshotIds,
          resolution_note: note,
        });
      } else if (action === "approve") {
        await API.post("/fs-pipeline/snapshots/bulk-approve", { snapshot_ids: selectedSnapshotIds });
      } else if (action === "rebuild") {
        await API.post("/fs-pipeline/snapshots/bulk-rebuild", { snapshot_ids: selectedSnapshotIds });
      }
      showBanner("success", `ดำเนินการ ${action} กับ ${selectedSnapshotIds.length} snapshots แล้ว`);
      if (action !== "rebuild") setSelectedSnapshotIds([]);
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
  };

  const saveCurrentView = () => {
    const name = viewName.trim();
    if (!name) {
      showBanner("warning", "ตั้งชื่อ view ก่อน");
      return;
    }
    const next = [
      ...savedViews.filter((view) => view.name !== name),
      {
        name,
        filterCompanyId,
        filterYear,
        filterReviewStatus,
        filterSnapshotType,
        autoRefresh,
      },
    ];
    setSavedViews(next);
    localStorage.setItem("fs_pipeline_saved_views", JSON.stringify(next));
    setViewName("");
    showBanner("success", "บันทึก saved view แล้ว");
  };

  const applySavedView = (view) => {
    setFilterCompanyId(view.filterCompanyId || "");
    setFilterYear(view.filterYear || "");
    setFilterReviewStatus(view.filterReviewStatus || "open");
    setFilterSnapshotType(view.filterSnapshotType || "");
    setAutoRefresh(Boolean(view.autoRefresh));
  };

  const deleteSavedView = (name) => {
    const next = savedViews.filter((view) => view.name !== name);
    setSavedViews(next);
    localStorage.setItem("fs_pipeline_saved_views", JSON.stringify(next));
    showBanner("success", "ลบ saved view แล้ว");
  };

  const sourceRoleOptions = [
    { value: "prev_fs_pdf", label: "งบปีก่อน PDF" },
    { value: "prev_fs_xlsx", label: "งบปีก่อน Excel" },
    { value: "prev_tb_xlsx", label: "TB ปีก่อน Excel" },
    { value: "curr_fs_xlsx", label: "งบปีปัจจุบัน Excel" },
    { value: "curr_tb_xlsx", label: "TB ปีปัจจุบัน Excel" },
  ];
  const reviewStatusOptions = [
    { value: "", label: "ทุกสถานะ review" },
    { value: "open", label: "open" },
    { value: "in_review", label: "in_review" },
    { value: "approved", label: "approved" },
    { value: "rejected", label: "rejected" },
    { value: "fixed", label: "fixed" },
  ];
  const templateRoleOptions = [
    { value: "cover", label: "ปกงบการเงิน" },
    { value: "auditor_report", label: "รายงานผู้สอบ" },
    { value: "financial_statement", label: "งบการเงิน" },
    { value: "notes", label: "หมายเหตุประกอบงบ" },
  ];
  const parserHealthCards = [
    { label: "Total Files", value: healthSummary?.totals?.total_files || 0, color: T.blue, bg: T.blueLight },
    { label: "Parsed", value: healthSummary?.totals?.parsed || 0, color: T.green, bg: T.greenLight },
    { label: "Failed", value: healthSummary?.totals?.failed || 0, color: T.red, bg: T.redLight },
    { label: "Review Items", value: healthSummary?.totals?.review_items || 0, color: T.amber, bg: T.amberLight },
  ];

  const exportReviewQueueCsv = async () => {
    try {
      const params = new URLSearchParams();
      if (filterCompanyId) params.set("company_id", filterCompanyId);
      if (filterYear) params.set("financial_year", filterYear);
      if (filterReviewStatus) params.set("review_status", filterReviewStatus);
      const response = await API.get(`/fs-pipeline/review-queue/export.csv?${params.toString()}`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `review-queue-${filterYear || "all"}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showBanner("success", "export review queue CSV สำเร็จ");
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
  };

  const uploadTemplateFile = async () => {
    if (!templateFile || !templateRole || !templateName.trim()) {
      showBanner("warning", "กรุณาเลือกไฟล์ template และตั้งชื่อ template");
      return;
    }
    const formData = new FormData();
    formData.append("file", templateFile);
    formData.append("template_role", templateRole);
    formData.append("template_name", templateName.trim());
    if (templateCompanyId) formData.append("company_id", templateCompanyId);

    setUploading(true);
    try {
      await API.post("/fs-pipeline/templates", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setTemplateFile(null);
      setTemplateName("");
      const input = document.getElementById("pipeline-template-upload-input");
      if (input) input.value = "";
      showBanner("success", "อัปโหลด template สำเร็จ");
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
    setUploading(false);
  };

  const activateTemplate = async (templateId) => {
    try {
      await API.post(`/fs-pipeline/templates/${templateId}/activate`);
      showBanner("success", "เปิดใช้งาน template แล้ว");
      await loadAll();
    } catch (e) {
      showBanner("error", e.response?.data?.error || e.message);
    }
  };

  return (
    <div style={PAGE_SHELL_STYLE}>
      <PageHeader
        title="นำเข้างบปีก่อน"
        subtitle="อัปโหลดไฟล์งบปีก่อน ให้ระบบอ่านไฟล์ สร้างข้อมูลงบ และส่งรายการที่ต้องตรวจให้ทีมงาน"
        badge="v1"
        actions={(
          <div style={{ display: "flex", gap: 8 }}>
            <Btn onClick={() => setAutoRefresh((v) => !v)}>{autoRefresh ? "Auto Refresh: On" : "Auto Refresh: Off"}</Btn>
            <Btn onClick={loadAll}>รีเฟรช</Btn>
            <Btn variant="primary" onClick={runWorkerOnce} disabled={workerRunning}>
              {workerRunning ? "กำลังรัน..." : "รัน Worker 1 ครั้ง"}
            </Btn>
          </div>
        )}
      />

      {banner && (
        <div style={{ marginBottom: 16 }}>
          <Alert type={banner.type}>{banner.text}</Alert>
        </div>
      )}

      <SectionCard
        icon="🧩"
        title="นำเข้าแบบง่าย"
        subtitle="เลือกไฟล์งานปัจจุบัน แล้วอัปโหลดไฟล์ปีก่อน ระบบจะพยายามหา workspace ปี และประเภทไฟล์ให้อัตโนมัติ"
        actions={<div style={{ fontSize: 12, color: T.textSub }}>เหมาะกับ PDF งบปีก่อน, Excel งบปีก่อน และ TB ปีก่อน</div>}
        style={{ marginBottom: 18, border: `1.5px solid ${T.blue}`, background: T.blueLight }}
      >

        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr auto", gap: 10, alignItems: "center" }}>
          <select
            value={quickCurrentFileId}
            onChange={(e) => setQuickCurrentFileId(e.target.value)}
            style={controlStyle()}
          >
            <option value="">เลือกไฟล์งานปัจจุบันในระบบ</option>
            {legacyExcelFiles.map((file) => (
              <option key={file.id} value={file.id}>
                {file.original_name}
              </option>
            ))}
          </select>

          <input
            id="pipeline-quick-upload-input"
            type="file"
            onChange={(e) => setQuickPriorFile(e.target.files?.[0] || null)}
            style={{ width: "100%" }}
          />

          <Btn variant="primary" onClick={quickImportPriorFile} disabled={quickImporting || !quickCurrentFileId || !quickPriorFile}>
            {quickImporting ? "กำลังนำเข้า..." : "นำเข้าปีก่อน 1 ไฟล์"}
          </Btn>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10, marginTop: 14 }}>
          <div style={{ padding: "10px 12px", background: "#fff", borderRadius: T.r, border: `1px solid ${T.border}` }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>Workspace</div>
            <div style={{ marginTop: 4, fontWeight: 700, color: T.text }}>
              {quickWorkspaceContext?.workspace?.workspace_code || quickWorkspaceContext?.workspace?.workspace_name || "ยังไม่พบ"}
            </div>
          </div>
          <div style={{ padding: "10px 12px", background: "#fff", borderRadius: T.r, border: `1px solid ${T.border}` }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>ปีงานปัจจุบัน</div>
            <div style={{ marginTop: 4, fontWeight: 700, color: T.text }}>
              {quickWorkspaceContext?.workspace?.financial_year || quickWorkspaceContext?.context?.financial_year || "-"}
            </div>
          </div>
          <div style={{ padding: "10px 12px", background: "#fff", borderRadius: T.r, border: `1px solid ${T.border}` }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>ระบบจะผูกเป็นปี</div>
            <div style={{ marginTop: 4, fontWeight: 700, color: T.text }}>
              {quickWorkspaceContext?.workspace?.financial_year ? Number(quickWorkspaceContext.workspace.financial_year) - 1 : "-"}
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard icon="ℹ️" title="วิธีใช้หน้านี้" subtitle="ลำดับการทำงานสำหรับนำเข้าข้อมูลงบปีก่อน" style={{ marginBottom: 18, background: "#f8fbff" }}>
        <div style={{ fontSize: 13, color: T.text, lineHeight: 1.8 }}>1. อัปโหลดไฟล์งบปีก่อนของบริษัทลูกค้าเข้าไปก่อน</div>
        <div style={{ fontSize: 13, color: T.text, lineHeight: 1.8 }}>2. ติ๊กเลือกไฟล์ในตาราง แล้วกดสร้างงานนำเข้า</div>
        <div style={{ fontSize: 13, color: T.text, lineHeight: 1.8 }}>3. กดปุ่มประมวลผล 1 งาน เพื่อให้ระบบอ่านไฟล์และสร้างข้อมูลงบ</div>
        <div style={{ fontSize: 13, color: T.text, lineHeight: 1.8 }}>4. ถ้าระบบไม่มั่นใจ จะไปอยู่ในรายการที่ต้องตรวจ ถ้าถูกต้องแล้วค่อยอนุมัติ snapshot</div>
      </SectionCard>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 12, marginBottom: 18 }}>
        {summaryCards.map((card) => (
          <Card key={card.label} style={{ padding: "14px 16px", background: card.bg, borderColor: "transparent" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: T.textSub, textTransform: "uppercase" }}>{card.label}</div>
            <div style={{ marginTop: 6, fontSize: 24, fontWeight: 900, color: card.color }}>{card.value}</div>
          </Card>
        ))}
      </div>

      <Card style={{ padding: 18, marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontWeight: 800, marginBottom: 4 }}>ชุดตัวกรองที่บันทึกไว้</div>
            <div style={{ fontSize: 12, color: T.textSub }}>บันทึกชุด filter ที่ใช้บ่อยสำหรับทีมงาน</div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <input value={viewName} onChange={(e) => setViewName(e.target.value)} placeholder="ชื่อ view เช่น ปี 2567 / ทีม backfill" style={{ minWidth: 260, border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }} />
            <Btn onClick={saveCurrentView}>บันทึก View</Btn>
          </div>
        </div>
        {savedViews.length > 0 && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
            {savedViews.map((view) => (
              <div key={view.name} style={{ display: "flex", alignItems: "center", gap: 6, padding: "8px 10px", border: `1px solid ${T.border}`, borderRadius: 999, background: "#fff" }}>
                <button onClick={() => applySavedView(view)} style={{ background: "transparent", border: "none", cursor: "pointer", fontFamily: T.font, fontSize: 12, fontWeight: 700, color: T.blue }}>{view.name}</button>
                <button onClick={() => deleteSavedView(view.name)} style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: 12, color: T.red }}>ลบ</button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card style={{ padding: 18, marginBottom: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 14 }}>
          <div>
            <div style={{ fontWeight: 800, marginBottom: 4 }}>สรุปผลการอ่านไฟล์</div>
            <div style={{ fontSize: 12, color: T.textSub }}>ดู fail rate และสถานะแยกตามบทบาทไฟล์เพื่อไล่ปัญหา parser เป็นชุด</div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 12, marginBottom: 14 }}>
          {parserHealthCards.map((card) => (
            <div key={card.label} style={{ padding: "14px 16px", borderRadius: T.r, background: card.bg }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.textSub, textTransform: "uppercase" }}>{card.label}</div>
              <div style={{ marginTop: 6, fontSize: 24, fontWeight: 900, color: card.color }}>{card.value}</div>
            </div>
          ))}
        </div>
        {(healthSummary?.by_role || []).length === 0 ? (
          <Empty icon="📈" title="ยังไม่มีสรุปผลการอ่านไฟล์" desc="เมื่อเริ่มอัปไฟล์และสร้างงาน ระบบจะสรุปผลการอ่านไฟล์ให้ตรงนี้" />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead>
                <tr>
                  <Th>file role</Th>
                  <Th right>total</Th>
                  <Th right>parsed</Th>
                  <Th right>failed</Th>
                  <Th right>review</Th>
                  <Th right>fail rate</Th>
                  <Th right>success rate</Th>
                </tr>
              </thead>
              <tbody>
                {(healthSummary.by_role || []).map((row) => (
                  <tr key={row.file_role}>
                    <td style={{ padding: "9px 12px", borderBottom: `1px solid ${T.border}` }}>{fileRoleLabel(row.file_role)}</td>
                    <td style={{ padding: "9px 12px", borderBottom: `1px solid ${T.border}`, textAlign: "right" }}>{row.total_files}</td>
                    <td style={{ padding: "9px 12px", borderBottom: `1px solid ${T.border}`, textAlign: "right" }}>{row.parsed}</td>
                    <td style={{ padding: "9px 12px", borderBottom: `1px solid ${T.border}`, textAlign: "right", color: T.red, fontWeight: 700 }}>{row.failed}</td>
                    <td style={{ padding: "9px 12px", borderBottom: `1px solid ${T.border}`, textAlign: "right" }}>{row.review_items}</td>
                    <td style={{ padding: "9px 12px", borderBottom: `1px solid ${T.border}`, textAlign: "right" }}>{row.fail_rate}%</td>
                    <td style={{ padding: "9px 12px", borderBottom: `1px solid ${T.border}`, textAlign: "right" }}>{row.success_rate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card style={{ padding: 18, marginBottom: 18 }}>
        <div style={{ fontWeight: 800, marginBottom: 12 }}>ตัวกรอง Pipeline</div>
        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 140px 180px 180px auto", gap: 10, alignItems: "center" }}>
          <select value={filterCustomerId} onChange={(e) => handleFilterCustomerChange(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
            <option value="">ทุกบริษัท</option>
            {filterCompanyOptions.map((c, index) => <option key={`filter-${c.customer_id}-${index}`} value={c.customer_id}>{c.company_name}</option>)}
          </select>
          <input value={filterYear} onChange={(e) => setFilterYear(e.target.value)} placeholder="ทุกปี" style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font, boxSizing: "border-box" }} />
          <select value={filterReviewStatus} onChange={(e) => setFilterReviewStatus(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
            {reviewStatusOptions.map((o) => <option key={o.value || "all"} value={o.value}>{o.label}</option>)}
          </select>
          <select value={filterSnapshotType} onChange={(e) => setFilterSnapshotType(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
            <option value="">ทุก snapshot type</option>
            <option value="prev_year_fs">prev_year_fs</option>
            <option value="current_year_fs">current_year_fs</option>
          </select>
          <Btn onClick={() => { setFilterCompanyId(""); setFilterYear(""); setFilterReviewStatus("open"); setFilterSnapshotType(""); }}>ล้าง filter</Btn>
        </div>
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 0.9fr", gap: 18, marginBottom: 18 }}>
        <Card style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, marginBottom: 14 }}>ลงทะเบียน Source File</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 140px 190px", gap: 10, marginBottom: 10 }}>
            <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
              <option value="">เลือกบริษัท</option>
              {customerCompanies.map((c, index) => <option key={`upload-${c.id}-${index}`} value={c.id}>{c.company_name}</option>)}
            </select>
            <input value={financialYear} onChange={(e) => setFinancialYear(e.target.value)} placeholder="ปีบัญชี" style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font, boxSizing: "border-box" }} />
            <select value={fileRole} onChange={(e) => setFileRole(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
              {sourceRoleOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <input id="pipeline-upload-input" type="file" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
            <Btn variant="primary" onClick={uploadSourceFile} disabled={uploading || !uploadFile}>
              {uploading ? "กำลังอัปโหลด..." : "อัปโหลดและลงทะเบียน"}
            </Btn>
            {selectedCompany && (
              <span style={{ fontSize: 12, color: T.textSub }}>
                บริษัท: <strong style={{ color: T.text }}>{selectedCompany.company_name}</strong>
              </span>
            )}
          </div>
        </Card>

        <Card style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, marginBottom: 14 }}>สร้าง Batch Import Job</div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12 }}>
            <select value={jobType} onChange={(e) => setJobType(e.target.value)} style={{ flex: 1, border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
              {jobTypeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <Btn variant="primary" onClick={createJob} disabled={creatingJob || !selectedFileIds.length}>
              {creatingJob ? "กำลังสร้าง..." : `สร้าง Job (${selectedFileIds.length})`}
            </Btn>
          </div>
          <div style={{ fontSize: 12, color: T.textSub, lineHeight: 1.7 }}>
            เลือกไฟล์จากตารางด้านล่าง แล้วสร้างงานให้ระบบประมวลผลทีละชุด
          </div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 18 }}>
        <Card style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, marginBottom: 14 }}>จัดการไฟล์เทมเพลตเอกสาร</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 180px 200px", gap: 10, marginBottom: 10 }}>
            <select value={templateCompanyId} onChange={(e) => setTemplateCompanyId(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
              <option value="">Template กลางทุกบริษัท</option>
              {companies.map((c, index) => <option key={`template-${c.id}-${index}`} value={c.id}>{c.company_name}</option>)}
            </select>
            <select value={templateRole} onChange={(e) => setTemplateRole(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
              {templateRoleOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <input value={templateName} onChange={(e) => setTemplateName(e.target.value)} placeholder="ชื่อ template" style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font, boxSizing: "border-box" }} />
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <input id="pipeline-template-upload-input" type="file" accept=".docx" onChange={(e) => setTemplateFile(e.target.files?.[0] || null)} />
            <Btn variant="primary" onClick={uploadTemplateFile} disabled={uploading || !templateFile}>
              {uploading ? "กำลังอัปโหลด..." : "อัปโหลด Template"}
            </Btn>
            <span style={{ fontSize: 12, color: T.textSub }}>
              ใช้สำหรับ `cover / auditor report / notes / financial statement` หลัง snapshot ผ่าน approve แล้ว
            </span>
          </div>
        </Card>

        <Card style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, marginBottom: 12 }}>ดูข้อมูลที่จะส่งเข้าเทมเพลต</div>
          {!selectedSnapshotId ? (
            <Empty icon="🧬" title="เลือก snapshot ก่อน" desc="เมื่อเลือก snapshot ระบบจะแสดง payload กลางที่ใช้แทนข้อมูลใน Word template" />
          ) : renderPayloadLoading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner size={24} /></div>
          ) : !renderPayloadPreview ? (
            <Alert type="error">โหลด render payload ไม่สำเร็จ</Alert>
          ) : (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, marginBottom: 12 }}>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>บริษัท</div><div style={{ marginTop: 4, fontWeight: 800 }}>{renderPayloadPreview.meta?.company_name}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>ปี</div><div style={{ marginTop: 4 }}>{renderPayloadPreview.meta?.financial_year}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>snapshot</div><div style={{ marginTop: 4, fontFamily: T.mono }}>{renderPayloadPreview.meta?.snapshot_type}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>templates active</div><div style={{ marginTop: 4 }}>{Object.keys(renderPayloadPreview.templates || {}).length}</div></div>
              </div>
              <div style={{ border: `1px solid ${T.border}`, borderRadius: T.r, padding: 12, background: T.bgSoft }}>
                <pre style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: 12, lineHeight: 1.6, maxHeight: 280, overflowY: "auto", fontFamily: T.mono }}>
                  {JSON.stringify(renderPayloadPreview, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 18 }}>
        <Card style={{ overflow: "hidden" }}>
          <div style={{ padding: "16px 18px", borderBottom: `1px solid ${T.border}`, fontWeight: 800 }}>เทมเพลตที่ลงทะเบียนไว้</div>
          {templates.length === 0 ? (
            <Empty icon="📄" title="ยังไม่มี document templates" desc="อัปโหลดไฟล์ Word template เพื่อใช้กับการ render เอกสารชุดงบ" />
          ) : (
            <div style={{ maxHeight: 320, overflowY: "auto" }}>
              {templates.map((row) => (
                <div key={row.id} onClick={() => setSelectedTemplateId(row.id)} style={{ padding: "14px 18px", borderBottom: `1px solid ${T.border}`, cursor: "pointer", background: selectedTemplateId === row.id ? T.blueLight : "#fff" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 6 }}>
                    <div style={{ fontWeight: 800 }}>{row.template_name}</div>
                    {row.is_active ? <StatusBadge status="approved" /> : <StatusBadge status="pending" />}
                  </div>
                  <div style={{ fontSize: 12, color: T.textSub, marginBottom: 4 }}>{row.company_name || "GLOBAL"} • {row.template_role}</div>
                  <div style={{ fontSize: 12, color: T.text }}>{row.original_name}</div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, marginBottom: 12 }}>รายละเอียดเทมเพลต</div>
          {!selectedTemplateId ? (
            <Empty icon="📝" title="เลือก template ด้านซ้าย" desc="คลิก template เพื่อดูบทบาทไฟล์และ text excerpt จาก DOCX" />
          ) : templateDetailLoading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner size={24} /></div>
          ) : !selectedTemplateDetail ? (
            <Alert type="error">โหลด template detail ไม่สำเร็จ</Alert>
          ) : (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, marginBottom: 12 }}>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>role</div><div style={{ marginTop: 4, fontFamily: T.mono }}>{selectedTemplateDetail.template_role}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>scope</div><div style={{ marginTop: 4 }}>{selectedTemplateDetail.company_name || "GLOBAL"}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>active</div><div style={{ marginTop: 4 }}>{selectedTemplateDetail.is_active ? "yes" : "no"}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Btn size="sm" variant="primary" onClick={() => activateTemplate(selectedTemplateDetail.id)}>Set Active</Btn>
                </div>
              </div>
              <div style={{ fontSize: 12, color: T.textSub, marginBottom: 8 }}>{selectedTemplateDetail.original_name}</div>
              {selectedTemplateDetail.preview_type === "docx" ? (
                <div style={{ border: `1px solid ${T.border}`, borderRadius: T.r, padding: 12, whiteSpace: "pre-wrap", fontSize: 12, lineHeight: 1.7, maxHeight: 260, overflowY: "auto" }}>
                  {selectedTemplateDetail.preview?.text_excerpt || "ไม่มี text excerpt"}
                </div>
              ) : selectedTemplateDetail.preview_type === "error" ? (
                <Alert type="warning">{selectedTemplateDetail.preview?.message || "preview ล้มเหลว"}</Alert>
              ) : (
                <Alert type="info">template preview รองรับ DOCX เป็นหลักใน v1</Alert>
              )}
            </div>
          )}
        </Card>
      </div>

      <Card style={{ marginBottom: 18, overflow: "hidden" }}>
        <div style={{ padding: "16px 18px", borderBottom: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontWeight: 800 }}>ไฟล์ที่อัปโหลดแล้ว</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <Btn size="sm" onClick={() => setSelectedFileIds(allVisibleSourceIds)} disabled={!allVisibleSourceIds.length}>เลือกทั้งหมด</Btn>
            <Btn size="sm" onClick={() => setSelectedFileIds([])} disabled={!selectedFileIds.length}>ล้าง</Btn>
            <div style={{ fontSize: 12, color: T.textSub }}>{sourceFiles.length} รายการ</div>
          </div>
        </div>
        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 48 }}><Spinner size={28} /></div>
        ) : sourceFiles.length === 0 ? (
          <Empty icon="🗂" title="ยังไม่มีไฟล์" desc="เริ่มจากอัปโหลดไฟล์งบปีก่อนของบริษัทลูกค้าก่อน" />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr>
                  <Th></Th>
                  <Th>บริษัท</Th>
                  <Th>ปี</Th>
                  <Th>บทบาทไฟล์</Th>
                  <Th>ชื่อไฟล์</Th>
                  <Th>สถานะ parser</Th>
                </tr>
              </thead>
              <tbody>
                {sourceFiles.map((row) => (
                  <tr key={row.id} onClick={() => setSelectedSourceId(row.id)} style={{ background: selectedSourceId === row.id ? T.blueLight : "#fff", cursor: "pointer" }}>
                    <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}` }}>
                      <input type="checkbox" checked={selectedFileIds.includes(row.id)} onChange={(e) => { e.stopPropagation(); toggleFileSelection(row.id); }} />
                    </td>
                    <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}`, fontWeight: 700 }}>{row.company_name}</td>
                    <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}` }}>{row.financial_year}</td>
                    <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}` }}>{fileRoleLabel(row.file_role)}</td>
                    <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}` }}>{row.original_name}</td>
                    <td style={{ padding: "9px 14px", borderBottom: `1px solid ${T.border}` }}><StatusBadge status={row.parser_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card style={{ padding: 18, marginBottom: 18 }}>
        <div style={{ fontWeight: 800, marginBottom: 12 }}>Source File Detail / Preview</div>
        {!selectedSourceId ? (
          <Empty icon="🗂" title="เลือก source file จากตารางด้านบน" desc="คลิกแถวไฟล์เพื่อดู metadata และ preview เบื้องต้น" />
        ) : sourceDetailLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner size={24} /></div>
        ) : !selectedSourceDetail ? (
          <Alert type="error">โหลด source file detail ไม่สำเร็จ</Alert>
        ) : (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 14 }}>
              <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>บริษัท</div><div style={{ marginTop: 4, fontWeight: 700 }}>{selectedSourceDetail.company_name}</div></div>
              <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>ปี</div><div style={{ marginTop: 4 }}>{selectedSourceDetail.financial_year}</div></div>
              <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>file role</div><div style={{ marginTop: 4, fontFamily: T.mono }}>{selectedSourceDetail.file_role}</div></div>
              <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>parser status</div><div style={{ marginTop: 4 }}><StatusBadge status={selectedSourceDetail.parser_status} /></div></div>
            </div>
            <div style={{ marginBottom: 12, fontSize: 13, color: T.text }}><strong>ไฟล์:</strong> {selectedSourceDetail.original_name}</div>

            {selectedSourceDetail.preview_type === "xlsx" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                {(selectedSourceDetail.preview?.worksheets || []).slice(0, 4).map((sheet) => (
                  <div key={sheet.name} style={{ border: `1px solid ${T.border}`, borderRadius: T.r, padding: 12 }}>
                    <div style={{ fontWeight: 800, marginBottom: 6 }}>{sheet.name}</div>
                    <div style={{ fontSize: 11, color: T.textSub, marginBottom: 8 }}>rows {sheet.row_count} • cols {sheet.column_count}</div>
                    <div style={{ maxHeight: 180, overflowY: "auto", fontSize: 12 }}>
                      {(sheet.sample_rows || []).map((row) => (
                        <div key={row.row_number} style={{ padding: "6px 0", borderBottom: `1px solid ${T.border}` }}>
                          <span style={{ color: T.textSub, fontFamily: T.mono }}>#{row.row_number}</span> {row.values?.join(" | ") || "-"}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {selectedSourceDetail.preview_type === "pdf" && (
              <div style={{ border: `1px solid ${T.border}`, borderRadius: T.r, padding: 12 }}>
                <div style={{ fontSize: 12, color: T.textSub, marginBottom: 8 }}>
                  pages {selectedSourceDetail.preview?.numpages || 0} • text parsed {selectedSourceDetail.preview?.has_text ? "yes" : "no"}
                </div>
                <div style={{ whiteSpace: "pre-wrap", fontSize: 12, lineHeight: 1.7, maxHeight: 260, overflowY: "auto" }}>
                  {selectedSourceDetail.preview?.text_excerpt || "PDF นี้ยังไม่มี text extract ใน v1 หรือเป็น scanned PDF"}
                </div>
              </div>
            )}

            {selectedSourceDetail.preview_type === "error" && (
              <Alert type="warning">{selectedSourceDetail.preview?.message || "preview ล้มเหลว"}</Alert>
            )}
          </div>
        )}
      </Card>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 18 }}>
        <Card style={{ overflow: "hidden" }}>
          <div style={{ padding: "16px 18px", borderBottom: `1px solid ${T.border}`, fontWeight: 800 }}>งานนำเข้า</div>
          {jobs.length === 0 ? <Empty icon="⚙" title="ยังไม่มีงานนำเข้า" /> : (
            <div style={{ maxHeight: 360, overflowY: "auto" }}>
              {jobs.map((job) => (
                <div key={job.id} onClick={() => setSelectedJobId(job.id)} style={{ padding: "14px 18px", borderBottom: `1px solid ${T.border}`, cursor: "pointer", background: selectedJobId === job.id ? T.blueLight : "#fff" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 6 }}>
                    <div style={{ fontWeight: 800 }}>{jobTypeLabel(job.job_type)}</div>
                    <StatusBadge status={job.status} />
                  </div>
                  <div style={{ fontSize: 12, color: T.textSub }}>Job #{job.id} • total {job.total_items} • success {job.success_items} • failed/review {job.failed_items}</div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card style={{ overflow: "hidden" }}>
          <div style={{ padding: "16px 18px", borderBottom: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div style={{ fontWeight: 800 }}>รายการที่ต้องตรวจ</div>
            <div style={{ display: "flex", gap: 8 }}>
              <Btn size="sm" onClick={exportReviewQueueCsv}>Export CSV</Btn>
              <Btn size="sm" onClick={() => setSelectedReviewIds(allVisibleReviewIds)} disabled={!allVisibleReviewIds.length}>เลือกทั้งหมด</Btn>
              <Btn size="sm" onClick={() => setSelectedReviewIds([])} disabled={!selectedReviewIds.length}>ล้าง</Btn>
              <Btn size="sm" onClick={bulkResolveReviews} disabled={savingReview || !selectedReviewIds.length}>Bulk Resolve ({selectedReviewIds.length})</Btn>
            </div>
          </div>
          {reviewItems.length === 0 ? <Empty icon="✅" title="ไม่มี review ค้าง" /> : (
            <div style={{ maxHeight: 360, overflowY: "auto" }}>
              {reviewItems.map((item) => (
                <div key={item.id} onClick={() => setSelectedReviewId(item.id)} style={{ padding: "14px 18px", borderBottom: `1px solid ${T.border}`, cursor: "pointer", background: selectedReviewId === item.id ? T.amberLight : "#fff" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 6 }}>
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      <input type="checkbox" checked={selectedReviewIds.includes(item.id)} onChange={(e) => { e.stopPropagation(); toggleReviewSelection(item.id); }} />
                      <div style={{ fontWeight: 800 }}>{item.company_name} / {item.financial_year}</div>
                    </div>
                    <StatusBadge status={item.review_status} />
                  </div>
                  <div style={{ fontSize: 12, color: T.textSub, marginBottom: 4 }}>{item.issue_code} • severity {item.severity}</div>
                  <div style={{ fontSize: 12, color: T.text }}>{item.issue_detail || item.original_name || "-"}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18, marginBottom: 18 }}>
        <Card style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, marginBottom: 12 }}>รายละเอียด Job</div>
          {!selectedJobId ? (
            <Empty icon="📦" title="เลือก import job ด้านบน" desc="คลิก job เพื่อดูรายการไฟล์และ stage ที่รันอยู่" />
          ) : jobDetailLoading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner size={24} /></div>
          ) : !selectedJob ? (
            <Alert type="error">โหลด job detail ไม่สำเร็จ</Alert>
          ) : (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
                <div style={{ fontWeight: 800 }}>{jobTypeLabel(selectedJob.job_type)} #{selectedJob.id}</div>
                <StatusBadge status={selectedJob.status} />
              </div>
              <div style={{ fontSize: 12, color: T.textSub, marginBottom: 12 }}>
                total {selectedJob.total_items} • success {selectedJob.success_items} • failed/review {selectedJob.failed_items}
              </div>
              <div style={{ maxHeight: 280, overflowY: "auto", border: `1px solid ${T.border}`, borderRadius: T.r }}>
                {(selectedJob.items || []).map((item) => (
                  <div key={item.id} style={{ padding: "10px 12px", borderBottom: `1px solid ${T.border}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                      <div style={{ fontWeight: 700 }}>{item.company_name}</div>
                      <StatusBadge status={item.status} />
                    </div>
                    <div style={{ fontSize: 12, color: T.textSub, marginTop: 4 }}>{item.original_name}</div>
                    <div style={{ fontSize: 12, color: T.textSub }}>stage: {item.stage}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, marginBottom: 12 }}>Job Timeline / Activity Log</div>
          {!selectedJobId ? (
            <Empty icon="🕒" title="เลือก import job ด้านซ้ายก่อน" desc="ระบบจะแสดงเหตุการณ์สำคัญของ job และแต่ละไฟล์ที่อยู่ใน batch นี้" />
          ) : jobTimelineLoading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner size={24} /></div>
          ) : !selectedJobTimeline ? (
            <Alert type="error">โหลด job timeline ไม่สำเร็จ</Alert>
          ) : (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10, marginBottom: 12 }}>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, color: T.textSub, fontWeight: 700 }}>Queued</div><div style={{ marginTop: 4, fontWeight: 800 }}>{selectedJobTimeline.item_stats?.queued_items || 0}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, color: T.textSub, fontWeight: 700 }}>Running</div><div style={{ marginTop: 4, fontWeight: 800 }}>{selectedJobTimeline.item_stats?.running_items || 0}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, color: T.textSub, fontWeight: 700 }}>Success</div><div style={{ marginTop: 4, fontWeight: 800, color: T.green }}>{selectedJobTimeline.item_stats?.success_items || 0}</div></div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, color: T.textSub, fontWeight: 700 }}>Failed/Review</div><div style={{ marginTop: 4, fontWeight: 800, color: T.red }}>{(selectedJobTimeline.item_stats?.failed_items || 0) + (selectedJobTimeline.item_stats?.review_items || 0)}</div></div>
              </div>
              <div style={{ maxHeight: 300, overflowY: "auto", border: `1px solid ${T.border}`, borderRadius: T.r }}>
                {(selectedJobTimeline.events || []).length === 0 ? (
                  <Empty icon="🧾" title="ยังไม่มี timeline events" />
                ) : (
                  (selectedJobTimeline.events || []).map((event, index) => (
                    <div key={`${event.type}_${event.at}_${index}`} style={{ padding: "10px 12px", borderBottom: `1px solid ${T.border}` }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 4 }}>
                        <div style={{ fontWeight: 700 }}>{event.label || event.type}</div>
                        <div style={{ fontSize: 11, color: T.textSub }}>{fmtDate(event.at)} {String(event.at || "").slice(11, 19)}</div>
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 12, color: T.textSub }}>
                        <span>type: <strong style={{ color: T.text, fontFamily: T.mono }}>{event.type}</strong></span>
                        {event.status && <span>status: <strong style={{ color: T.text }}>{event.status}</strong></span>}
                        {event.stage && <span>stage: <strong style={{ color: T.text }}>{event.stage}</strong></span>}
                        {event.file_role && <span>role: <strong style={{ color: T.text, fontFamily: T.mono }}>{event.file_role}</strong></span>}
                      </div>
                      {event.error_message && (
                        <div style={{ marginTop: 6 }}><Alert type="warning">{event.error_code ? `${event.error_code}: ` : ""}{event.error_message}</Alert></div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 18, marginBottom: 18 }}>
        <Card style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, marginBottom: 12 }}>Review Panel</div>
          {!selectedReview ? (
            <Empty icon="🔎" title="เลือก review item ด้านบน" desc="คลิก issue เพื่อดูรายละเอียดและจัดการ snapshot ที่เกี่ยวข้อง" />
          ) : (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
                <div style={{ fontWeight: 800 }}>{selectedReview.company_name} / {selectedReview.financial_year}</div>
                <StatusBadge status={selectedReview.review_status} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}>
                  <div style={{ fontSize: 11, color: T.textSub, fontWeight: 700 }}>ISSUE CODE</div>
                  <div style={{ fontFamily: T.mono, marginTop: 4 }}>{selectedReview.issue_code}</div>
                </div>
                <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}>
                  <div style={{ fontSize: 11, color: T.textSub, fontWeight: 700 }}>SEVERITY</div>
                  <div style={{ marginTop: 4 }}>{selectedReview.severity}</div>
                </div>
              </div>
              <Alert type="warning">{selectedReview.issue_detail || selectedReview.original_name || "-"}</Alert>
              <div style={{ marginTop: 12, fontSize: 12, color: T.textSub }}>
                source file: {selectedReview.original_name || "-"}
              </div>
              <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "180px 180px 1fr auto", gap: 10, alignItems: "start" }}>
                <select value={reviewAssignedTo} onChange={(e) => setReviewAssignedTo(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
                  <option value="">ยังไม่ assign</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.username || u.name || `user ${u.id}`}</option>)}
                </select>
                <select value={reviewStatusDraft} onChange={(e) => setReviewStatusDraft(e.target.value)} style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font }}>
                  <option value="open">open</option>
                  <option value="in_review">in_review</option>
                  <option value="fixed">fixed</option>
                  <option value="approved">approved</option>
                  <option value="rejected">rejected</option>
                </select>
                <textarea value={reviewNoteDraft} onChange={(e) => setReviewNoteDraft(e.target.value)} rows={3} placeholder="บันทึกการตรวจ / resolution note" style={{ width: "100%", border: `1px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontFamily: T.font, boxSizing: "border-box", resize: "vertical" }} />
                <Btn variant="primary" onClick={saveReviewResolution} disabled={savingReview}>{savingReview ? "กำลังบันทึก..." : "บันทึก Review"}</Btn>
              </div>
              <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Btn variant="success" onClick={approveSelectedReview} disabled={savingReview}>{savingReview ? "กำลังอนุมัติ..." : "Approve Review"}</Btn>
              </div>
              {selectedReviewIds.length > 1 && (
                <div style={{ marginTop: 10 }}>
                  <Alert type="info">มี review ที่เลือกหลายรายการอยู่ {selectedReviewIds.length} รายการ สามารถใช้ปุ่ม Bulk Resolve ด้านบนได้</Alert>
                </div>
              )}
              {selectedReviewSnapshot ? (
                <div style={{ marginTop: 14, padding: 12, border: `1px solid ${T.border}`, borderRadius: T.r, background: "#fff" }}>
                  <div style={{ fontWeight: 800, marginBottom: 6 }}>Snapshot ที่เกี่ยวข้อง</div>
                  <div style={{ fontSize: 12, color: T.textSub, marginBottom: 10 }}>
                    {selectedReviewSnapshot.snapshot_type} • v{selectedReviewSnapshot.version_no} • {selectedReviewSnapshot.original_name}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Btn size="sm" variant="success" onClick={() => actOnSnapshot(selectedReviewSnapshot.id, "approve")}>Approve Snapshot</Btn>
                    <Btn size="sm" variant="danger" onClick={() => actOnSnapshot(selectedReviewSnapshot.id, "reject")}>Reject Snapshot</Btn>
                    <Btn size="sm" onClick={() => actOnSnapshot(selectedReviewSnapshot.id, "rebuild")}>Rebuild Snapshot</Btn>
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 14 }}><Alert type="info">review item นี้ยังไม่ผูกกับ snapshot หรือ snapshot ไม่อยู่ในชุด filter ปัจจุบัน</Alert></div>
              )}
            </div>
          )}
        </Card>
      </div>

      <Card style={{ overflow: "hidden" }}>
        <div style={{ padding: "16px 18px", borderBottom: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ fontWeight: 800 }}>ข้อมูลงบที่ระบบสร้างแล้ว</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Btn size="sm" onClick={() => setSelectedSnapshotIds(allVisibleSnapshotIds)} disabled={!allVisibleSnapshotIds.length}>เลือกทั้งหมด</Btn>
            <Btn size="sm" onClick={() => setSelectedSnapshotIds([])} disabled={!selectedSnapshotIds.length}>ล้าง</Btn>
            <Btn size="sm" variant="success" onClick={() => bulkActOnSnapshots("approve")} disabled={!selectedSnapshotIds.length}>Bulk Approve ({selectedSnapshotIds.length})</Btn>
            <Btn size="sm" variant="danger" onClick={() => bulkActOnSnapshots("reject")} disabled={!selectedSnapshotIds.length}>Bulk Reject</Btn>
            <Btn size="sm" onClick={() => bulkActOnSnapshots("rebuild")} disabled={!selectedSnapshotIds.length}>Bulk Rebuild</Btn>
          </div>
        </div>
        {snapshots.length === 0 ? (
          <Empty icon="🧠" title="ยังไม่มี snapshots" desc="เมื่อ parser ผ่านหรือเข้า review แล้ว ระบบจะสร้าง snapshot draft ที่นี่" />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr>
                  <Th></Th>
                  <Th>บริษัท</Th>
                  <Th>ปี</Th>
                  <Th>ประเภท</Th>
                  <Th>เวอร์ชัน</Th>
                  <Th>สถานะ</Th>
                  <Th>ไฟล์ต้นทาง</Th>
                  <Th>จัดการ</Th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((row) => (
                  <tr key={row.id} onClick={() => setSelectedSnapshotId(row.id)} style={{ background: selectedSnapshotId === row.id ? T.blueLight : "#fff", cursor: "pointer" }}>
                    <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}>
                      <input type="checkbox" checked={selectedSnapshotIds.includes(row.id)} onChange={(e) => { e.stopPropagation(); toggleSnapshotSelection(row.id); }} />
                    </td>
                    <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}`, fontWeight: 700 }}>{row.company_name}</td>
                    <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}>{row.financial_year}</td>
                    <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}`, fontFamily: T.mono }}>{row.snapshot_type}</td>
                    <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}>v{row.version_no}</td>
                    <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}><StatusBadge status={row.statement_set_status} /></td>
                    <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}>{row.original_name}</td>
                    <td style={{ padding: "10px 14px", borderBottom: `1px solid ${T.border}` }}>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <Btn size="sm" variant="success" onClick={() => actOnSnapshot(row.id, "approve")}>Approve</Btn>
                        <Btn size="sm" variant="danger" onClick={() => actOnSnapshot(row.id, "reject")}>Reject</Btn>
                        <Btn size="sm" onClick={() => actOnSnapshot(row.id, "rebuild")}>Rebuild</Btn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card style={{ padding: 18, marginTop: 18 }}>
        <div style={{ fontWeight: 800, marginBottom: 12 }}>Snapshot Line Preview</div>
        {!selectedSnapshotId ? (
          <Empty icon="📑" title="เลือก snapshot จากตารางด้านบน" desc="คลิกแถว snapshot เพื่อดูบรรทัดงบและ notes ที่ parse ได้" />
        ) : snapshotDetailLoading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 32 }}><Spinner size={24} /></div>
        ) : !selectedSnapshotDetail ? (
          <Alert type="error">โหลด snapshot detail ไม่สำเร็จ</Alert>
        ) : (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, marginBottom: 14 }}>
              <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>บริษัท</div><div style={{ marginTop: 4, fontWeight: 700 }}>{selectedSnapshotDetail.company_name}</div></div>
              <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>ปี</div><div style={{ marginTop: 4 }}>{selectedSnapshotDetail.financial_year}</div></div>
              <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>snapshot type</div><div style={{ marginTop: 4, fontFamily: T.mono }}>{selectedSnapshotDetail.snapshot_type}</div></div>
              <div style={{ padding: "10px 12px", background: T.bg, borderRadius: T.r }}><div style={{ fontSize: 11, fontWeight: 700, color: T.textSub }}>สถานะ</div><div style={{ marginTop: 4 }}><StatusBadge status={selectedSnapshotDetail.statement_set_status} /></div></div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 0.8fr", gap: 14 }}>
              <div style={{ border: `1px solid ${T.border}`, borderRadius: T.r, overflow: "hidden" }}>
                <div style={{ padding: "12px 14px", borderBottom: `1px solid ${T.border}`, fontWeight: 800 }}>
                  Snapshot Lines ({selectedSnapshotDetail.lines?.length || 0})
                </div>
                <div style={{ maxHeight: 360, overflowY: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                    <thead>
                      <tr>
                        <Th>statement</Th>
                        <Th>line</Th>
                        <Th>ชื่อรายการ</Th>
                        <Th right>amount</Th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedSnapshotDetail.lines || []).map((line) => (
                        <tr key={line.id}>
                          <td style={{ padding: "8px 10px", borderBottom: `1px solid ${T.border}`, fontFamily: T.mono }}>{line.statement_type}</td>
                          <td style={{ padding: "8px 10px", borderBottom: `1px solid ${T.border}`, fontFamily: T.mono }}>{line.line_code}</td>
                          <td style={{ padding: "8px 10px", borderBottom: `1px solid ${T.border}` }}>{line.line_name_th}</td>
                          <td style={{ padding: "8px 10px", borderBottom: `1px solid ${T.border}`, textAlign: "right", fontFamily: T.mono }}>{fmt(line.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div style={{ border: `1px solid ${T.border}`, borderRadius: T.r, overflow: "hidden" }}>
                <div style={{ padding: "12px 14px", borderBottom: `1px solid ${T.border}`, fontWeight: 800 }}>
                  Snapshot Notes ({selectedSnapshotDetail.notes?.length || 0})
                </div>
                <div style={{ maxHeight: 360, overflowY: "auto" }}>
                  {(selectedSnapshotDetail.notes || []).length === 0 ? (
                    <Empty icon="📝" title="ไม่มี notes ใน snapshot นี้" />
                  ) : (
                    (selectedSnapshotDetail.notes || []).map((note) => (
                      <div key={note.id} style={{ padding: "10px 12px", borderBottom: `1px solid ${T.border}` }}>
                        <div style={{ fontWeight: 700 }}>{note.note_no || "-"} {note.note_title || ""}</div>
                        <div style={{ fontSize: 11, color: T.textSub, marginTop: 4 }}>{note.note_type}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Card>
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
      <label style={FIELD_LABEL_STYLE}>{label}</label>
      {options ? (
        <select value={cover[k] || ""} onChange={(e) => setC(k, e.target.value)} disabled={readOnly}
          style={controlStyle()}>
          <option value="">— เลือก —</option>
          {options.map((o) => <option key={o.value || o} value={o.value || o}>{o.label || o}</option>)}
        </select>
      ) : (
        <input value={cover[k] || ""} onChange={(e) => setC(k, e.target.value)} type={type} readOnly={readOnly}
          style={controlStyle({ background: readOnly ? T.bg : "#fff" })}
          onFocus={(e) => { if (!readOnly) e.target.style.border = `1.5px solid ${UI.primary}`; }}
          onBlur={(e) => e.target.style.border = `1.5px solid ${UI.gray300}`}
        />
      )}
    </div>
  );

  return (
    <div style={PAGE_SHELL_STYLE}>
      <PageHeader title="ตั้งค่าหน้าปก" subtitle="Document Cover — ข้อมูลบริษัทและผู้สอบบัญชีสำหรับออกงบ" />

      <div style={{ marginBottom: 20 }}>
        <label style={FIELD_LABEL_STYLE}>เลือกไฟล์</label>
        <select value={fileId} onChange={(e) => setFileId(e.target.value)}
          style={{ ...controlStyle({ active: Boolean(fileId) }), maxWidth: 400 }}>
          <option value="">— เลือกไฟล์ —</option>
          {files.map((f) => <option key={f.id} value={f.id}>{f.original_name}</option>)}
        </select>
      </div>

      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 48 }}><Spinner size={32} /></div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <SectionCard icon="🏢" title="ข้อมูลบริษัทลูกค้า" style={{ padding: "22px 26px" }}>
            <FieldRow label="บริษัทลูกค้า" k="sme_company_id" options={companies.map((c) => ({ value: c.id, label: `${c.company_name || "-"}${c.tax_id ? ` — ${c.tax_id}` : ""}`, }))}/>
            <FieldRow label="ปีบัญชี (เช่น 2567)" k="financial_year" />
            <FieldRow label="วันที่รับรองงบ" k="report_date" type="date" />
          </SectionCard>

          <SectionCard icon="🔍" title="ข้อมูลผู้สอบบัญชี" style={{ padding: "22px 26px" }}>
            <FieldRow label="ชื่อผู้สอบบัญชีรับอนุญาต" k="auditor_name" />
            <FieldRow label="เลขทะเบียน CPA" k="auditor_license" />
            <FieldRow label="สำนักงานสอบบัญชี" k="auditor_company_name" />
            <FieldRow label="ที่อยู่สำนักงาน" k="auditor_address" />
          </SectionCard>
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
const WORKFLOW_COVER_DRAFT_KEY = "workflow_cover_draft";
const WORKFLOW_EMPTY_COVER = {
  sme_company_id: "",
  financial_year: "",
  auditor_name: "",
  auditor_license: "",
  auditor_company_name: "",
  auditor_address: "",
  report_date: "",
};

function WorkflowCompanyStepPage({ embedded = false, externalFileId = "", onFileChange } = {}) {
  const [files, setFiles] = useState([]);
  const [fileId, setFileId] = useState(() => externalFileId || localStorage.getItem("excel_selected_file_id") || "");
  const [companies, setCompanies] = useState([]);
  const [cover, setCover] = useState(() => {
    try {
      return {
        ...WORKFLOW_EMPTY_COVER,
        ...JSON.parse(localStorage.getItem(WORKFLOW_COVER_DRAFT_KEY) || "{}"),
      };
    } catch {
      return WORKFLOW_EMPTY_COVER;
    }
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      const [filesRes, companiesRes] = await Promise.allSettled([
        API.get("/files"),
        API.get("/document-cover/1/company-list"),
      ]);

      const fileRows = Array.isArray(filesRes.value?.data)
        ? filesRes.value?.data
        : filesRes.value?.data?.data || [];
      setFiles(fileRows);

      const companyRows = Array.isArray(companiesRes.value?.data)
        ? companiesRes.value?.data
        : companiesRes.value?.data?.data || [];
      setCompanies(companyRows);

      if (!fileId) {
        const savedFileId = localStorage.getItem("excel_selected_file_id") || "";
        if (savedFileId && fileRows.some((row) => String(row.id) === String(savedFileId))) {
          setFileId(savedFileId);
        }
      }
    } catch {
      setFiles([]);
      setCompanies([]);
    }
  }, [fileId]);

  const loadCover = useCallback(async (id) => {
    if (!id) return;
    setLoading(true);
    try {
      const { data } = await API.get(`/document-cover/${id}`);
      const payload = data?.data || {};
      const nextCover = {
        ...WORKFLOW_EMPTY_COVER,
        sme_company_id: payload?.sme_company_id || "",
        financial_year: payload?.financial_year || "",
        auditor_name: payload?.auditor_name || "",
        auditor_license: payload?.auditor_license || "",
        auditor_company_name: payload?.auditor_company_name || "",
        auditor_address: payload?.auditor_address || "",
        report_date: payload?.report_date ? String(payload.report_date).split("T")[0] : "",
      };

      if (Object.values(nextCover).some(Boolean)) setCover(nextCover);
    } catch {
      // keep draft when no cover exists yet
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (fileId) {
      localStorage.setItem("excel_selected_file_id", String(fileId));
      loadCover(fileId);
    }
  }, [fileId, loadCover]);

  useEffect(() => {
    if (externalFileId !== undefined && String(externalFileId || "") !== String(fileId || "")) {
      setFileId(externalFileId || "");
    }
  }, [externalFileId, fileId]);

  useEffect(() => {
    localStorage.setItem(WORKFLOW_COVER_DRAFT_KEY, JSON.stringify(cover));
  }, [cover]);

  const selectedFile = useMemo(
    () => files.find((f) => String(f.id) === String(fileId)) || null,
    [files, fileId]
  );
  const selectedCompany = useMemo(
    () => companies.find((c) => String(c.id) === String(cover.sme_company_id)) || null,
    [companies, cover.sme_company_id]
  );

  const setC = (k, v) => setCover((prev) => ({ ...prev, [k]: v }));

  const saveCover = async () => {
    if (!fileId) return alert("กรุณาเลือกไฟล์งบทดลองก่อนบันทึกข้อมูลกิจการ");
    setSaving(true);
    try {
      await API.post(`/document-cover/${fileId}`, cover);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      alert("บันทึกไม่สำเร็จ: " + (e.response?.data?.error || e.message));
    } finally {
      setSaving(false);
    }
  };

  const WorkflowField = ({ label, children }) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={{ fontSize: 13, fontWeight: 600, color: T.text }}>{label}</label>
      {children}
    </div>
  );

  return (
    <div style={embedded ? { display: "grid", gap: 18 } : PAGE_SHELL_STYLE}>
      <Card style={{ padding: "24px 28px" }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
          <span>🏢</span>
          <span>ข้อมูลกิจการ</span>
        </div>

        {!embedded && !selectedFile && (
          <Alert type="warning">
            ยังไม่ได้เลือกไฟล์งบทดลองหลักใน workflow คุณกรอกข้อมูลไว้ก่อนได้ และบันทึกหลังจากอัปโหลดไฟล์ในขั้นถัดไป
          </Alert>
        )}

        {!embedded && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 18 }}>
          <WorkflowField label="ไฟล์ที่ใช้งานใน workflow">
            <select value={fileId} onChange={(e) => setFileId(e.target.value)} style={controlStyle({ active: Boolean(fileId) })}>
              <option value="">เลือกไฟล์งบทดลอง</option>
              {files.map((f) => (
                <option key={f.id} value={f.id}>{f.original_name}</option>
              ))}
            </select>
          </WorkflowField>
          <WorkflowField label="สถานะไฟล์ที่เลือก">
            <input readOnly value={selectedFile?.original_name || "ยังไม่ได้เลือกไฟล์"} style={controlStyle({ background: "#f8fafc" })} />
          </WorkflowField>
        </div>}

        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
            <Spinner size={28} />
          </div>
        ) : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <WorkflowField label="ชื่อบริษัท">
                <select value={cover.sme_company_id || ""} onChange={(e) => setC("sme_company_id", e.target.value)} style={controlStyle({ active: Boolean(cover.sme_company_id) })}>
                  <option value="">เลือกบริษัท</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>{company.company_name || "-"}</option>
                  ))}
                </select>
              </WorkflowField>
              <WorkflowField label="เลขทะเบียนนิติบุคคล">
                <input readOnly value={selectedCompany?.tax_id || ""} style={controlStyle({ background: "#f8fafc" })} />
              </WorkflowField>
              <WorkflowField label="ปีบัญชี (พ.ศ.)">
                <input value={cover.financial_year || ""} onChange={(e) => setC("financial_year", e.target.value)} style={controlStyle({ active: Boolean(cover.financial_year) })} />
              </WorkflowField>
              <WorkflowField label="วันที่สิ้นสุดรอบบัญชี">
                <input type="date" value={cover.report_date || ""} onChange={(e) => setC("report_date", e.target.value)} style={controlStyle({ active: Boolean(cover.report_date) })} />
              </WorkflowField>
              <WorkflowField label="ชื่อผู้ติดต่อ">
                <input readOnly value={selectedCompany?.contact_name || ""} style={controlStyle({ background: "#f8fafc" })} />
              </WorkflowField>
              <WorkflowField label="ประเภทธุรกิจ">
                <input readOnly value={selectedCompany?.business_type || ""} style={controlStyle({ background: "#f8fafc" })} />
              </WorkflowField>
            </div>

            <div style={{ marginTop: 16, paddingTop: 16, borderTop: `1px solid ${UI.gray200}` }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: T.text, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <span>📁</span>
                <span>ข้อมูลผู้สอบบัญชี</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <WorkflowField label="ชื่อผู้สอบบัญชี">
                  <input value={cover.auditor_name || ""} onChange={(e) => setC("auditor_name", e.target.value)} style={controlStyle({ active: Boolean(cover.auditor_name) })} />
                </WorkflowField>
                <WorkflowField label="เลขทะเบียน">
                  <input value={cover.auditor_license || ""} onChange={(e) => setC("auditor_license", e.target.value)} style={controlStyle({ active: Boolean(cover.auditor_license) })} />
                </WorkflowField>
                <WorkflowField label="ชื่อสำนักงานสอบบัญชี">
                  <input value={cover.auditor_company_name || ""} onChange={(e) => setC("auditor_company_name", e.target.value)} style={controlStyle({ active: Boolean(cover.auditor_company_name) })} />
                </WorkflowField>
                <WorkflowField label="ที่อยู่สำนักงานสอบบัญชี">
                  <input value={cover.auditor_address || ""} onChange={(e) => setC("auditor_address", e.target.value)} style={controlStyle({ active: Boolean(cover.auditor_address) })} />
                </WorkflowField>
              </div>
            </div>
          </>
        )}

        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
          {saved && <span style={{ fontSize: 12, color: T.green, fontWeight: 700 }}>บันทึกข้อมูลกิจการแล้ว</span>}
          <Btn variant="primary" onClick={saveCover} disabled={saving || !fileId}>
            {saving ? "กำลังบันทึก..." : "บันทึกข้อมูลกิจการ"}
          </Btn>
        </div>
      </Card>
    </div>
  );
}

function WorkflowUploadStepPage({ onSelectFile, onNext, embedded = false, selectedFileId: externalSelectedFileId = "", onCurrentFileChange } = {}) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadingKind, setUploadingKind] = useState("");
  const [selectedFileId, setSelectedFileId] = useState(() => externalSelectedFileId || localStorage.getItem("excel_selected_file_id") || "");
  const [priorFileId, setPriorFileId] = useState(() => localStorage.getItem("excel_compare_file_id") || "");
  const currentFileRef = useRef(null);
  const priorFileRef = useRef(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await API.get("/files");
      const rows = Array.isArray(data) ? data : data.data || data.files || [];
      setFiles(rows);
      return rows;
    } catch {
      setFiles([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  useEffect(() => {
    if (selectedFileId) {
      localStorage.setItem("excel_selected_file_id", String(selectedFileId));
      onSelectFile && onSelectFile(selectedFileId);
      onCurrentFileChange && onCurrentFileChange(selectedFileId);
    }
  }, [selectedFileId, onSelectFile, onCurrentFileChange]);

  useEffect(() => {
    if (externalSelectedFileId !== undefined && String(externalSelectedFileId || "") !== String(selectedFileId || "")) {
      setSelectedFileId(externalSelectedFileId || "");
    }
  }, [externalSelectedFileId, selectedFileId]);

  useEffect(() => {
    if (priorFileId) localStorage.setItem("excel_compare_file_id", String(priorFileId));
    else localStorage.removeItem("excel_compare_file_id");
  }, [priorFileId]);

  const currentFile = useMemo(
    () => files.find((f) => String(f.id) === String(selectedFileId)) || null,
    [files, selectedFileId]
  );
  const priorFile = useMemo(
    () => files.find((f) => String(f.id) === String(priorFileId)) || null,
    [files, priorFileId]
  );

  const uploadFor = useCallback(async (kind, rawFile) => {
    if (!rawFile) return;
    setUploadingKind(kind);
    const formData = new FormData();
    formData.append("file", rawFile);

    try {
      const { data } = await API.post("/files", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const uploaded = data?.data || data || {};
      const refreshed = await loadFiles();
      const matched =
        refreshed.find((row) => String(row.id) === String(uploaded.id))
        || refreshed.find((row) => row.original_name === rawFile.name)
        || null;

      if (kind === "current") setSelectedFileId(String(matched?.id || uploaded.id || ""));
      else setPriorFileId(String(matched?.id || uploaded.id || ""));
    } catch (err) {
      alert("อัปโหลดไม่สำเร็จ: " + (err.response?.data?.error || err.message));
    } finally {
      setUploadingKind("");
    }
  }, [loadFiles]);

  const currentPick = (e) => {
    uploadFor("current", e.target.files?.[0]);
    e.target.value = "";
  };

  const priorPick = (e) => {
    uploadFor("prior", e.target.files?.[0]);
    e.target.value = "";
  };

  return (
    <div style={embedded ? { display: "grid", gap: 18 } : PAGE_SHELL_STYLE}>
      <Card style={{ padding: "24px 28px" }}>
        <div style={{ display: "grid", gap: 20 }}>
          <Card style={{ padding: "22px 24px", boxShadow: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: T.text }}>งบทดลองปีปัจจุบัน</div>
              <span style={{ fontSize: 12, fontWeight: 700, color: T.red }}>* จำเป็น</span>
            </div>
            <Alert type="info">รองรับไฟล์ Excel (.xlsx, .xls, .xlsm) สำหรับงบทดลองปีปัจจุบัน</Alert>
            <input ref={currentFileRef} type="file" accept=".xlsx,.xls,.xlsm" onChange={currentPick} style={{ display: "none" }} />
            <UploadZone
              icon={currentFile ? "✅" : "📊"}
              title="คลิกหรือเลือกไฟล์มาวางที่นี่"
              subtitle="งบทดลองปีปัจจุบันของกิจการ"
              filled={Boolean(currentFile)}
              filledLabel={currentFile?.original_name}
              filledMeta={currentFile ? "อัปโหลดแล้ว • ใช้เป็นไฟล์หลักของ workflow" : ""}
              disabled={uploadingKind === "prior"}
              onClick={() => currentFileRef.current?.click()}
            />
          </Card>

          <Card style={{ padding: "22px 24px", boxShadow: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: T.text }}>งบทดลองปีก่อน</div>
              <span style={{ fontSize: 12, color: T.textMuted }}>(ไม่บังคับ)</span>
            </div>
            <input ref={priorFileRef} type="file" accept=".xlsx,.xls,.xlsm" onChange={priorPick} style={{ display: "none" }} />
            <UploadZone
              icon={priorFile ? "✅" : "🗂️"}
              title="คลิกหรือเลือกไฟล์มาวางที่นี่"
              subtitle="ใช้สำหรับเปรียบเทียบตัวเลขและช่วย AI วิเคราะห์บัญชี"
              filled={Boolean(priorFile)}
              filledLabel={priorFile?.original_name}
              filledMeta={priorFile ? "อัปโหลดแล้ว • พร้อมใช้เป็นข้อมูลเปรียบเทียบ" : ""}
              disabled={uploadingKind === "current"}
              onClick={() => priorFileRef.current?.click()}
            />
          </Card>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginTop: 18, flexWrap: "wrap" }}>
          <div style={{ fontSize: 12, color: T.textMuted }}>
            {loading
              ? "กำลังโหลดรายการไฟล์..."
              : `${files.length} ไฟล์ในระบบ • ${currentFile ? "มีไฟล์ปัจจุบันพร้อมใช้งาน" : "ยังไม่ได้เลือกไฟล์ปัจจุบัน"}`}
          </div>
          <Btn
            variant="primary"
            disabled={!selectedFileId || Boolean(uploadingKind)}
            onClick={() => onNext && onNext()}
            style={{ background: T.navy, minWidth: 240, justifyContent: "center" }}
          >
            ถัดไป: ให้ AI วิเคราะห์บัญชี →
          </Btn>
        </div>
      </Card>
    </div>
  );
}

function WorkflowIntakePage({ onSelectFile, onNext }) {
  const [workflowFileId, setWorkflowFileId] = useState(() => localStorage.getItem("excel_selected_file_id") || "");

  return (
    <div style={PAGE_SHELL_STYLE}>
      <div style={{ display: "grid", gap: 18 }}>
        <WorkflowCompanyStepPage embedded externalFileId={workflowFileId} onFileChange={setWorkflowFileId} />
        <WorkflowUploadStepPage
          embedded
          selectedFileId={workflowFileId}
          onCurrentFileChange={setWorkflowFileId}
          onSelectFile={onSelectFile}
          onNext={onNext}
        />
      </div>
    </div>
  );
}

const AI_CHAT_WELCOME_MESSAGE =
  "สวัสดีครับ! ผมคือ OA Assistant พร้อมช่วยวิเคราะห์งบการเงิน ตอบคำถาม TFRS/GAAP และให้คำแนะนำด้านบัญชีไทยครับ 😊";

function normalizeAssistantErrorMessage(message) {
  const raw = String(message || "").trim();
  const lowered = raw.toLowerCase();

  if (!raw) {
    return "เกิดข้อผิดพลาด กรุณาลองใหม่";
  }

  if (
    lowered.includes("api key was reported as leaked") ||
    lowered.includes("gemini_api_key_blocked") ||
    lowered.includes("generativelanguage.googleapis.com")
  ) {
    return "OA Assistant ใช้งานไม่ได้ชั่วคราว เพราะ Gemini API key ที่ backend ถูกระงับ";
  }

  if (lowered.includes("failed to fetch")) {
    return "ไม่สามารถเชื่อมต่อบริการผู้ช่วยได้ในขณะนี้";
  }

  return raw;
}

function AIChatPanel({ open, setOpen }) {
  const [msgs, setMsgs] = useState([{ from: "bot", text: AI_CHAT_WELCOME_MESSAGE }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [conversationId, setConversationId] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  const send = useCallback(async (presetMessage = "") => {
    const msg = String(presetMessage || input).trim();
    if (!msg || loading) return;

    setInput("");
    setMsgs((m) => [...m, { from: "user", text: msg }]);
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${process.env.REACT_APP_API_URL || ""}/api/assistant/query`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          question: msg,
          conversationId,
          scopes: {
            includeSiteMap: false,
            includeDatabase: false,
            includeDocs: false,
            includeProcessGuide: false,
          },
        }),
      });

      if (!res.ok) {
        let errorMessage = "ขออภัย ไม่สามารถตอบได้";
        try {
          const errorData = await res.json();
          errorMessage = errorData?.error || errorData?.message || errorMessage;
        } catch (_error) {
          // ignore JSON parse failure for non-JSON error bodies
        }
        throw new Error(errorMessage);
      }

      const data = await res.json();
      const botText = data?.data?.answer || "ขออภัย ไม่สามารถตอบได้";
      const nextConversationId = data?.data?.conversation?.id || null;

      setMsgs((m) => [...m, { from: "bot", text: botText }]);
      setHistory((h) => [...h, { question: msg, answer: botText, timestamp: new Date().toISOString() }]);
      if (nextConversationId) {
        setConversationId(nextConversationId);
      }
    } catch (error) {
      const errorText = normalizeAssistantErrorMessage(error?.message || "เกิดข้อผิดพลาด กรุณาลองใหม่");
      setMsgs((m) => [...m, { from: "bot", text: `❌ ${errorText}` }]);
    } finally {
      setLoading(false);
    }
  }, [conversationId, input, loading]);

  const quickQ = ["วิเคราะห์สภาพคล่อง", "Current Ratio คืออะไร", "อัตรากำไรขั้นต้น", "TFRS NPAEs", "วิเคราะห์กระแสเงินสด", "วิธีบัญชีหุ้นลงทุน"];

  const toggleHistory = () => setShowHistory((prev) => !prev);

  const getSummary = () => {
    if (!history.length) return "ไม่มีประวัติการสนทนา";

    const recent = history.slice(-5);
    return recent
      .map((h, i) => `${i + 1}. ${h.question}\n  ตอบ: ${h.answer.substring(0, 30)}...`)
      .join("\n\n");
  };

  const resetChat = () => {
    setMsgs([{ from: "bot", text: AI_CHAT_WELCOME_MESSAGE }]);
    setInput("");
    setHistory([]);
    setShowHistory(false);
    setConversationId(null);
  };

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
        <div style={{ position: "fixed", bottom: 28, right: 28, width: 400, height: 600, background: T.surface, borderRadius: T.rXl, boxShadow: T.shadowLg, display: "flex", flexDirection: "column", zIndex: 1000, overflow: "hidden", border: `1px solid ${T.border}` }}>
          <div style={{ background: `linear-gradient(135deg,${T.navy},${T.navyLight})`, padding: "13px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 32, height: 32, background: T.goldLight, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🤖</div>
              <div>
                <div style={{ color: "#fff", fontWeight: 700, fontSize: 13 }}>OA Assistant</div>
                <div style={{ color: T.gold, fontSize: 10, fontWeight: 600 }}>AI Financial Expert</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={toggleHistory} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", width: 30, height: 30, borderRadius: "50%", cursor: "pointer", fontSize: 14 }} title="ประวัติ">
                {showHistory ? "🗂️" : "📋"}
              </button>
              <button onClick={resetChat} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", width: 30, height: 30, borderRadius: "50%", cursor: "pointer", fontSize: 14 }} title="เริ่มใหม่">🔄</button>
              <button onClick={() => setOpen(false)} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", width: 30, height: 30, borderRadius: "50%", cursor: "pointer" }}>✕</button>
            </div>
          </div>

          {!showHistory ? (
            <>
              <div style={{ padding: "8px 12px", background: T.bg, display: "flex", gap: 6, flexWrap: "wrap", borderBottom: `1px solid ${T.border}` }}>
                {quickQ.map((q) => (
                  <button key={q} onClick={() => send(q)}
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
                <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                  placeholder="พิมพ์คำถาม..." style={{ flex: 1, border: `1.5px solid ${T.border}`, borderRadius: 8, padding: "8px 12px", fontSize: 13, fontFamily: T.font, outline: "none" }}
                  onFocus={(e) => e.target.style.border = `1.5px solid ${T.blue}`}
                  onBlur={(e) => e.target.style.border = `1.5px solid ${T.border}`}
                />
                <button onClick={() => send()} disabled={loading} style={{ width: 36, height: 36, background: T.blue, border: "none", borderRadius: 8, cursor: "pointer", color: "#fff", fontSize: 16 }}>➤</button>
              </div>
            </>
          ) : (
            <div style={{ flex: 1, padding: "12px", overflowY: "auto", fontFamily: T.font }}>
              <div style={{ marginBottom: 12, padding: 12, background: T.bg, borderRadius: T.rMd, border: `1px solid ${T.border}` }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: T.text, marginBottom: 6 }}>สรุปการสนทนาล่าสุด</div>
                <div style={{ fontSize: 12, color: T.textMuted, whiteSpace: "pre-wrap" }}>{getSummary()}</div>
              </div>

              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: T.text, marginBottom: 8 }}>ประวัติการสนทนาทั้งหมด ({history.length} รายการ)</div>
                {history.length === 0 ? (
                  <div style={{ color: T.textMuted, textAlign: "center", paddingTop: 40 }}>ไม่มีประวัติการสนทนา</div>
                ) : (
                  history.slice().reverse().map((h, i) => (
                    <div key={i} style={{ marginBottom: 12, padding: 12, background: T.bg, borderRadius: T.rMd, border: `1px solid ${T.border}` }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <span style={{ fontSize: 11, color: T.textMuted }}>{new Date(h.timestamp).toLocaleString("th-TH", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                        <button onClick={() => setHistory((prev) => prev.filter((_, idx) => idx !== prev.length - 1 - i))} style={{ background: "none", border: "none", color: T.red, fontSize: 10, cursor: "pointer" }}>ลบ</button>
                      </div>
                      <div style={{ fontSize: 12, color: T.text, marginBottom: 4 }}><strong>คำถาม:</strong> {h.question}</div>
                      <div style={{ fontSize: 11, color: T.textMuted, whiteSpace: "pre-wrap" }}><strong>ตอบ:</strong> {h.answer.substring(0, 50)}...</div>
                    </div>
                  ))
                )}
              </div> 
            </div>
          )}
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
const SidebarButton = ({ item, active, onClick }) => (
  <button
    onClick={onClick}
    title={item.label}
    style={{
      width: "100%",
      padding: "11px 14px",
      display: "flex",
      alignItems: "center",
      gap: 12,
      cursor: "pointer",
      background: active ? "rgba(255,255,255,0.11)" : "transparent",
      border: "none",
      color: active ? "#fff" : "#9fb0c5",
      fontWeight: active ? 700 : 600,
      fontSize: 13,
      fontFamily: T.font,
      justifyContent: "flex-start",
      transition: "all 0.15s",
      boxShadow: "none",
      margin: "0 10px 8px",
      borderRadius: 14,
    }}
    onMouseEnter={(e) => {
      if (!active) {
        e.currentTarget.style.color = "#fff";
        e.currentTarget.style.background = "rgba(255,255,255,0.06)";
      }
    }}
    onMouseLeave={(e) => {
      if (!active) {
        e.currentTarget.style.color = "#9fb0c5";
        e.currentTarget.style.background = "transparent";
      }
    }}
  >
    <span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>
    <span style={{ whiteSpace: "nowrap" }}>{item.label}</span>
  </button>
);

const SidebarV2 = memo(({ page, setPage, collapsed, setCollapsed }) => (
  <div
    style={{
      width: 196,
      minWidth: 196,
      background: T.navy,
      display: "flex",
      flexDirection: "column",
      height: "100vh",
      position: "sticky",
      top: 0,
      overflow: "hidden",
      borderRight: `1px solid ${T.navyBorder}`,
    }}
  >
    <div
      style={{
        padding: "18px 14px 14px",
        borderBottom: `1px solid ${T.navyBorder}`,
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
        <div
          style={{
            width: 38,
            height: 38,
            background: "linear-gradient(135deg, #ffcc68 0%, #f0a52b 100%)",
            borderRadius: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 900,
            color: "#132033",
            fontSize: 16,
            flexShrink: 0,
          }}
        >
          OA
        </div>
        {!collapsed && (
          <div style={{ minWidth: 0 }}>
            <div style={{ color: "#fff", fontWeight: 800, fontSize: 14, whiteSpace: "nowrap" }}>ระบบงบการเงิน</div>
          </div>
        )}
      </div>
      <button
        onClick={() => setCollapsed(!collapsed)}
        style={{
          display: "none",
          width: 30,
          height: 30,
          borderRadius: 10,
          border: "none",
          background: "rgba(255,255,255,0.08)",
          color: "#cbd5e1",
          cursor: "pointer",
          flexShrink: 0,
        }}
      >
        {collapsed ? "›" : "‹"}
      </button>
    </div>

    <nav style={{ flex: 1, paddingTop: 14, paddingBottom: 10 }}>
      {WORKSPACE_MENU.map((item) => (
        <SidebarButton
          key={item.key}
          item={item}
          active={page === item.key}
          collapsed={collapsed}
          onClick={() => setPage(item.key)}
        />
      ))}
    </nav>

    <div style={{ padding: collapsed ? "0 10px 14px" : "0 12px 14px", borderTop: `1px solid ${T.navyBorder}` }}>
      {UTILITY_MENU.map((item) => (
        <SidebarButton
          key={item.key}
          item={item}
          active={page === item.key}
          collapsed={collapsed}
          onClick={() => setPage(item.key)}
        />
      ))}
    </div>
  </div>
));

const SidebarMinimal = memo(({ page, setPage }) => (
  <div
    style={{
      width: 196,
      minWidth: 196,
      background: T.navy,
      display: "flex",
      flexDirection: "column",
      height: "100vh",
      position: "sticky",
      top: 0,
      overflow: "hidden",
      borderRight: `1px solid ${T.navyBorder}`,
    }}
  >
    <div
      style={{
        padding: "18px 14px 14px",
        borderBottom: `1px solid ${T.navyBorder}`,
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          background: "linear-gradient(135deg, #ffcc68 0%, #f0a52b 100%)",
          borderRadius: 12,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontWeight: 900,
          color: "#132033",
          fontSize: 16,
          flexShrink: 0,
        }}
      >
        OA
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ color: "#fff", fontWeight: 800, fontSize: 14, whiteSpace: "nowrap" }}>ระบบงบการเงิน</div>
      </div>
    </div>

    <nav style={{ flex: 1, paddingTop: 14, paddingBottom: 10 }}>
      {WORKSPACE_MENU.map((item) => (
        <SidebarButton key={item.key} item={item} active={page === item.key} onClick={() => setPage(item.key)} />
      ))}
    </nav>

    <div style={{ padding: "0 12px 14px", borderTop: `1px solid ${T.navyBorder}` }}>
      {UTILITY_MENU.map((item) => (
        <SidebarButton key={item.key} item={item} active={page === item.key} onClick={() => setPage(item.key)} />
      ))}
    </div>
  </div>
));

const SystemTopShell = ({ page, setPage }) => {
  const activeStepKey = resolveFlowStepKey(page);

  return (
    <div
      style={{
        padding: "18px 24px 0",
        background: "linear-gradient(180deg, rgba(241,245,249,0.92) 0%, rgba(248,250,252,0.45) 100%)",
        borderBottom: `1px solid ${UI.gray200}`,
      }}
    >
      <div style={{ maxWidth: 1240, margin: "0 auto", display: "flex", flexDirection: "column", gap: 16 }}>
        <div
          style={{
            background: "linear-gradient(135deg, #2945b6 0%, #2858d6 55%, #3871eb 100%)",
            borderRadius: 20,
            boxShadow: "0 18px 40px rgba(37,78,198,0.16)",
            color: "#fff",
            padding: "16px 20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: "linear-gradient(135deg, rgba(255,255,255,0.98) 0%, rgba(226,232,240,0.96) 100%)",
                color: "#2847b8",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                flexShrink: 0,
              }}
            >
              📊
            </div>
            <div>
              <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.4 }}>
                ระบบออกงบการเงินอัตโนมัติ
              </div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.82)", marginTop: 4 }}>
                กรอกข้อมูลกิจการ อัปโหลด วิเคราะห์ และออกงบใน flow เดียว
              </div>
            </div>
          </div>
          <div
            style={{
              background: "rgba(255,255,255,0.16)",
              border: "1px solid rgba(255,255,255,0.14)",
              borderRadius: 999,
              padding: "8px 14px",
              fontSize: 13,
              fontWeight: 700,
              whiteSpace: "nowrap",
            }}
          >
            AI-Powered • TFRS for NPAEs
          </div>
        </div>

        <div
          style={{
            background: "#fff",
            border: `1px solid ${UI.gray200}`,
            borderRadius: 18,
            boxShadow: UI.cardShadow,
            display: "grid",
            gridTemplateColumns: `repeat(${FLOW_STEPS.length}, minmax(0, 1fr))`,
            overflow: "hidden",
          }}
        >
          {FLOW_STEPS.map((step, index) => {
            const active = step.key === activeStepKey;
            return (
              <button
                key={step.key}
                onClick={() => setPage(step.key)}
                style={{
                  border: "none",
                  borderRight: index < FLOW_STEPS.length - 1 ? `1px solid ${UI.gray200}` : "none",
                  background: active ? "linear-gradient(135deg, #2f49b6 0%, #2d57d9 100%)" : "#fff",
                  color: active ? "#fff" : T.textSub,
                  padding: "18px 20px",
                  textAlign: "left",
                  cursor: "pointer",
                  transition: "all 0.18s ease",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 999,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 13,
                      fontWeight: 800,
                      background: active ? "rgba(255,255,255,0.2)" : "#e2e8f0",
                      color: active ? "#fff" : T.textSub,
                      flexShrink: 0,
                    }}
                  >
                    {step.order}
                  </span>
                  <div style={{ fontSize: 14, fontWeight: active ? 800 : 700 }}>{step.label}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [page, setPage] = useState("companies");
  const [chatOpen, setChatOpen] = useState(false);
  const [, setSelectedFileId] = useState(null);

  return (
    <div style={{ height: "100vh", fontFamily: T.font, background: UI.pageBg, overflow: "hidden" }}>
      <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet" />
      <div style={{ height: "100%", overflowY: "auto", background: UI.pageBg }}>
        <WorkflowHeaderBar />
        <div style={{ maxWidth: 1240, margin: "0 auto", padding: "18px 20px 0", boxSizing: "border-box" }}>
          <WorkflowStepper page={page} setPage={setPage} />
        </div>
        {page === "dashboard"  && <DashboardPastel setPage={setPage} />}
        {page === "companies"  && <WorkflowIntakePage onSelectFile={setSelectedFileId} onNext={() => setPage("queue")} />}
        {page === "files"      && <WorkflowIntakePage onSelectFile={setSelectedFileId} onNext={() => setPage("queue")} />}
        {page === "queue"      && <QueuePage />}
        {page === "financial"  && <FinancialPage />}
        {page === "notes"      && <NotesPage />}
        {page === "pipeline"   && <PipelinePage />}
        {page === "settings"   && <SettingsPage />}
      </div>
      <AIChatPanel open={chatOpen} setOpen={setChatOpen} />
    </div>
  );
}
