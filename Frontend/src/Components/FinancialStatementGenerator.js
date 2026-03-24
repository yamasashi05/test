import React, { useState, useEffect, useCallback } from "react";
import FinancialStatementPreview from "./FinancialStatementPreview";
import "./AiAnalyzyeExcel.css";

/* ─────────────────────────────────────────────
   Helpers
───────────────────────────────────────────── */
const API = (path) => `/api/financial${path}`;

const fmt = (n) =>
  n == null ? "" : Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2 });

function StatusBadge({ status }) {
  const map = {
    balanced: { cls: "fs-badge fs-badge--ok",   label: "งบสมดุล ✓" },
    warning:  { cls: "fs-badge fs-badge--warn",  label: "มีคำเตือน ⚠" },
    error:    { cls: "fs-badge fs-badge--error",  label: "ไม่สมดุล ✗" },
  };
  const { cls, label } = map[status] || map.warning;
  return <span className={cls}>{label}</span>;
}

/* ─────────────────────────────────────────────
   Sub-components
───────────────────────────────────────────── */

/** แถบตรวจสอบยอด */
function BalanceCheck({ checks }) {
  if (!checks) return null;
  const ok = checks.balance_sheet_balanced;
  return (
    <div className={`fs-check-box ${ok ? "fs-check-box--ok" : "fs-check-box--err"}`}>
      <div className="fs-check-box__title">
        {ok ? "✅ งบฐานะการเงินสมดุล" : "❌ งบฐานะการเงินไม่สมดุล"}
      </div>
      {checks.issues?.map((msg, i) => (
        <div key={i} className="fs-check-box__issue">⚠ {msg}</div>
      ))}
    </div>
  );
}

/** Settings Panel — กำหนดประเภทงบที่ต้องออก */
function SettingsPanel({ fileId, settings, onChange }) {
  const [saving, setSaving] = useState(false);
  const [local, setLocal]   = useState(settings || {});

  useEffect(() => { setLocal(settings || {}); }, [settings]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch(API(`/settings/${fileId}`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(local),
      });
      const json = await r.json();
      if (json.success) {
        onChange?.(local);
        alert("บันทึก settings สำเร็จ");
      } else {
        alert("เกิดข้อผิดพลาด: " + json.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const toggle = (k) => setLocal((p) => ({ ...p, [k]: p[k] ? 0 : 1 }));
  const sel    = (k, v) => setLocal((p) => ({ ...p, [k]: v }));

  return (
    <div className="fs-settings-panel">
      <div className="fs-settings-panel__title">⚙ ตั้งค่างบการเงินสำหรับบริษัทนี้</div>
      <div className="fs-settings-grid">
        {/* ประเภทงบ */}
        <div className="fs-settings-col">
          <div className="fs-settings-label">งบที่ต้องออก</div>
          {[
            ["include_balance_sheet",   "งบฐานะการเงิน"],
            ["include_profit_loss",     "งบกำไรขาดทุน"],
            ["include_equity_changes",  "งบการเปลี่ยนแปลงส่วนของผู้ถือหุ้น"],
            ["include_cash_flow",       "งบกระแสเงินสด"],
            ["include_notes",           "หมายเหตุประกอบงบ"],
          ].map(([k, label]) => (
            <label key={k} className="fs-check-label">
              <input
                type="checkbox"
                checked={!!local[k]}
                onChange={() => toggle(k)}
              />
              {label}
            </label>
          ))}
        </div>

        {/* รูปแบบ */}
        <div className="fs-settings-col">
          <div className="fs-settings-label">รูปแบบ P&L</div>
          <select
            className="fs-select"
            value={local.pl_format || "nature"}
            onChange={(e) => sel("pl_format", e.target.value)}
          >
            <option value="nature">ตามลักษณะ (Nature)</option>
            <option value="function">ตามหน้าที่ (Function)</option>
          </select>

          <div className="fs-settings-label" style={{ marginTop: 16 }}>วิธีงบกระแสเงินสด</div>
          <select
            className="fs-select"
            value={local.cash_flow_method || "indirect"}
            onChange={(e) => sel("cash_flow_method", e.target.value)}
          >
            <option value="indirect">Indirect Method</option>
            <option value="direct">Direct Method</option>
          </select>

          <div className="fs-settings-label" style={{ marginTop: 16 }}>นำหน้า-ต่อท้ายชื่อบริษัท</div>
          <div style={{ display: "flex", gap: 8 }}>
            <select
              className="fs-select"
              style={{ flex: 1 }}
              value={local.entity_prefix || "บริษัท"}
              onChange={(e) => sel("entity_prefix", e.target.value)}
            >
              {["บริษัท", "ห้างหุ้นส่วนจำกัด", "ห้างหุ้นส่วนสามัญนิติบุคคล"].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
            <select
              className="fs-select"
              style={{ flex: 1 }}
              value={local.entity_suffix || "จำกัด"}
              onChange={(e) => sel("entity_suffix", e.target.value)}
            >
              {["จำกัด", "จำกัด (มหาชน)", "(ไม่ใช้)"].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <button className="fs-btn fs-btn--primary" onClick={handleSave} disabled={saving}>
        {saving ? "กำลังบันทึก…" : "💾 บันทึก Settings"}
      </button>
    </div>
  );
}

/** Cash Flow Editor — สำหรับ indirect method */
function CashFlowEditor({ fileId, onSaved }) {
  const SECTIONS = [
    { key: "operating",  label: "กิจกรรมดำเนินงาน" },
    { key: "investing",  label: "กิจกรรมลงทุน" },
    { key: "financing",  label: "กิจกรรมจัดหาเงิน" },
  ];

  const [data,    setData]    = useState({ operating: [], investing: [], financing: [] });
  const [section, setSection] = useState("operating");
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);

  useEffect(() => {
    fetch(API(`/cash-flow/${fileId}`))
      .then((r) => r.json())
      .then((j) => { if (j.success) setData(j.data); })
      .finally(() => setLoading(false));
  }, [fileId]);

  const rows = data[section] || [];

  const updateRow = (i, field, val) =>
    setData((prev) => {
      const copy = [...(prev[section] || [])];
      copy[i] = { ...copy[i], [field]: val };
      return { ...prev, [section]: copy };
    });

  const addRow = () =>
    setData((prev) => ({
      ...prev,
      [section]: [
        ...(prev[section] || []),
        { label: "", amount_current: 0, amount_previous: 0 },
      ],
    }));

  const removeRow = (i) =>
    setData((prev) => {
      const copy = [...(prev[section] || [])];
      copy.splice(i, 1);
      return { ...prev, [section]: copy };
    });

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch(API(`/cash-flow/${fileId}`), {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ section, rows: data[section] }),
      });
      const json = await r.json();
      if (json.success) {
        onSaved?.();
        alert(`บันทึก ${section} สำเร็จ`);
      } else {
        alert("เกิดข้อผิดพลาด: " + json.message);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="fs-loading">กำลังโหลด…</div>;

  return (
    <div className="fs-cf-editor">
      <div className="fs-cf-editor__note">
        💡 แถวแรกของ <strong>กิจกรรมดำเนินงาน</strong> จะถูก auto-insert ด้วย "กำไรสุทธิ" อัตโนมัติ
      </div>

      <div className="fs-tab-bar">
        {SECTIONS.map((s) => (
          <button
            key={s.key}
            className={`fs-tab ${section === s.key ? "fs-tab--active" : ""}`}
            onClick={() => setSection(s.key)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <table className="fs-cf-table">
        <thead>
          <tr>
            <th>รายการ</th>
            <th>ปีปัจจุบัน (บาท)</th>
            <th>ปีก่อน (บาท)</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              <td>
                <input
                  className="fs-input"
                  value={row.label || ""}
                  onChange={(e) => updateRow(i, "label", e.target.value)}
                  placeholder="ชื่อรายการ"
                />
              </td>
              <td>
                <input
                  className="fs-input fs-input--num"
                  type="number"
                  value={row.amount_current ?? 0}
                  onChange={(e) => updateRow(i, "amount_current", Number(e.target.value))}
                />
              </td>
              <td>
                <input
                  className="fs-input fs-input--num"
                  type="number"
                  value={row.amount_previous ?? 0}
                  onChange={(e) => updateRow(i, "amount_previous", Number(e.target.value))}
                />
              </td>
              <td>
                <button className="fs-btn-icon fs-btn-icon--red" onClick={() => removeRow(i)}>✕</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="fs-cf-actions">
        <button className="fs-btn fs-btn--ghost" onClick={addRow}>+ เพิ่มรายการ</button>
        <button className="fs-btn fs-btn--primary" onClick={handleSave} disabled={saving}>
          {saving ? "กำลังบันทึก…" : "💾 บันทึก"}
        </button>
      </div>
    </div>
  );
}

/** Equity Changes Editor */
function EquityChangesEditor({ fileId, yearBE, onSaved }) {
  const [rows,   setRows]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);

  const prevYearBE = (yearBE || 2567) - 1;

  useEffect(() => {
    fetch(API(`/equity-changes/${fileId}`))
      .then((r) => r.json())
      .then((j) => {
        if (j.success && j.data?.length > 0) {
          setRows(j.data);
        } else {
          // Default template
          setRows([
            { label: `ยอดคงเหลือ ณ วันที่ 1 มกราคม ${prevYearBE}`, paid_up_current: 0, retained_current: 0, paid_up_previous: 0, retained_previous: 0, other_equity_current: 0, other_equity_previous: 0, is_bold: false, is_double_underline: false, row_type: "opening" },
            { label: "กำไร (ขาดทุน) สุทธิ", paid_up_current: 0, retained_current: 0, paid_up_previous: 0, retained_previous: 0, other_equity_current: 0, other_equity_previous: 0, is_bold: false, is_double_underline: false, row_type: "transaction" },
            { label: `ยอดคงเหลือ ณ วันที่ 31 ธันวาคม ${prevYearBE}`, paid_up_current: 0, retained_current: 0, paid_up_previous: 0, retained_previous: 0, other_equity_current: 0, other_equity_previous: 0, is_bold: true, is_double_underline: false, row_type: "closing" },
            { label: `ยอดคงเหลือ ณ วันที่ 1 มกราคม ${yearBE}`, paid_up_current: 0, retained_current: 0, paid_up_previous: 0, retained_previous: 0, other_equity_current: 0, other_equity_previous: 0, is_bold: true, is_double_underline: false, row_type: "opening" },
            { label: "กำไร (ขาดทุน) สุทธิ", paid_up_current: 0, retained_current: 0, paid_up_previous: 0, retained_previous: 0, other_equity_current: 0, other_equity_previous: 0, is_bold: false, is_double_underline: false, row_type: "transaction" },
            { label: `ยอดคงเหลือ ณ วันที่ 31 ธันวาคม ${yearBE}`, paid_up_current: 0, retained_current: 0, paid_up_previous: 0, retained_previous: 0, other_equity_current: 0, other_equity_previous: 0, is_bold: true, is_double_underline: true, row_type: "closing" },
          ]);
        }
      })
      .finally(() => setLoading(false));
  }, [fileId, yearBE, prevYearBE]);

  const update = (i, field, val) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [field]: val } : r)));

  const addRow = () =>
    setRows((prev) => [
      ...prev,
      { label: "", paid_up_current: 0, retained_current: 0, paid_up_previous: 0, retained_previous: 0, other_equity_current: 0, other_equity_previous: 0, is_bold: false, is_double_underline: false, row_type: "transaction" },
    ]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch(API(`/equity-changes/${fileId}`), {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ rows }),
      });
      const json = await r.json();
      if (json.success) { onSaved?.(); alert("บันทึกสำเร็จ"); }
      else alert("เกิดข้อผิดพลาด: " + json.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="fs-loading">กำลังโหลด…</div>;

  return (
    <div className="fs-eq-editor">
      <div className="fs-eq-editor__note">
        💡 กรอกยอดคงเหลือต้น-ปลายปีสำหรับงบการเปลี่ยนแปลงส่วนของผู้ถือหุ้น
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="fs-eq-table">
          <thead>
            <tr>
              <th>รายการ</th>
              <th>ทุนชำระ (ปีนี้)</th>
              <th>กำไรสะสม (ปีนี้)</th>
              <th>ส่วนอื่น (ปีนี้)</th>
              <th>Bold</th>
              <th>ขีดคู่</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} style={{ background: r.is_bold ? "#f0f7ff" : "white" }}>
                <td>
                  <input
                    className="fs-input"
                    value={r.label || ""}
                    onChange={(e) => update(i, "label", e.target.value)}
                  />
                </td>
                {["paid_up_current", "retained_current", "other_equity_current"].map((f) => (
                  <td key={f}>
                    <input
                      className="fs-input fs-input--num"
                      type="number"
                      value={r[f] ?? 0}
                      onChange={(e) => update(i, f, Number(e.target.value))}
                    />
                  </td>
                ))}
                <td style={{ textAlign: "center" }}>
                  <input type="checkbox" checked={!!r.is_bold} onChange={() => update(i, "is_bold", !r.is_bold)} />
                </td>
                <td style={{ textAlign: "center" }}>
                  <input type="checkbox" checked={!!r.is_double_underline} onChange={() => update(i, "is_double_underline", !r.is_double_underline)} />
                </td>
                <td>
                  <button className="fs-btn-icon fs-btn-icon--red" onClick={() => setRows((p) => p.filter((_, x) => x !== i))}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="fs-cf-actions">
        <button className="fs-btn fs-btn--ghost" onClick={addRow}>+ เพิ่มแถว</button>
        <button className="fs-btn fs-btn--primary" onClick={handleSave} disabled={saving}>
          {saving ? "กำลังบันทึก…" : "💾 บันทึก"}
        </button>
      </div>
    </div>
  );
}

/** Summary Panel — แสดงยอดรวมก่อน generate */
function SummaryPanel({ payload }) {
  if (!payload) return null;
  const { assets, liabilities, equity, income, expenses, profit_loss, checks } = payload;

  const rows = [
    ["รวมสินทรัพย์",       assets?.grand_total?.curr,          assets?.grand_total?.prev],
    ["รวมหนี้สิน",         liabilities?.grand_total?.curr,     liabilities?.grand_total?.prev],
    ["รวมส่วนผู้ถือหุ้น",  equity?.grand_total?.curr,          equity?.grand_total?.prev],
    ["รวมรายได้",          income?.total?.curr,                 income?.total?.prev],
    ["รวมค่าใช้จ่าย",      expenses?.total?.curr,              expenses?.total?.prev],
    ["กำไร(ขาดทุน)สุทธิ",  profit_loss?.net_profit_loss?.curr, profit_loss?.net_profit_loss?.prev],
  ];

  return (
    <div className="fs-summary-panel">
      <BalanceCheck checks={checks} />
      <table className="fs-summary-table">
        <thead>
          <tr>
            <th>รายการ</th>
            <th>ปีปัจจุบัน</th>
            <th>ปีก่อน</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, curr, prev]) => (
            <tr key={label}>
              <td>{label}</td>
              <td className="fs-amount">{fmt(curr)}</td>
              <td className="fs-amount">{fmt(prev)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Main Component
───────────────────────────────────────────── */
/**
 * FinancialStatementGenerator
 *
 * Props:
 *   fileId     {number}   — excel_files.id
 *   onClose    {function} — ปิด modal
 */
const FinancialStatementGenerator = ({ fileId, onClose }) => {
  const TABS = [
    { key: "summary",        label: "📊 สรุปยอด" },
    { key: "settings",       label: "⚙ Settings" },
    { key: "cash_flow",      label: "💧 งบกระแสเงินสด" },
    { key: "equity_changes", label: "📈 การเปลี่ยนแปลงทุน" },
    { key: "preview",        label: "📄 ดูตัวอย่างงบ" },
  ];

  const [tab,         setTab]         = useState("summary");
  const [loading,     setLoading]     = useState(true);
  const [generating,  setGenerating]  = useState(false);
  const [error,       setError]       = useState(null);
  const [summaryData, setSummaryData] = useState(null);
  const [payload,     setPayload]     = useState(null);
  const [settings,    setSettings]    = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  // โหลด summary เมื่อ mount
  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(API(`/summary/${fileId}`));
      const j = await r.json();
      if (j.success) {
        setSummaryData(j.data);
        setSettings(j.data.settings || {});
      } else {
        setError(j.message || "โหลดข้อมูลไม่สำเร็จ");
      }
    } catch (e) {
      setError("ไม่สามารถเชื่อมต่อ server ได้");
    } finally {
      setLoading(false);
    }
  }, [fileId]);

  useEffect(() => { loadSummary(); }, [loadSummary]);

  // Generate full payload (PDF)
  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const r = await fetch(API(`/pdf/${fileId}`), { method: "POST" });
      const j = await r.json();
      if (j.success) {
        setPayload(j.data);
        setShowPreview(true);
      } else {
        setError(j.message || "Generate ไม่สำเร็จ");
      }
    } catch (e) {
      setError("Generate ล้มเหลว: " + e.message);
    } finally {
      setGenerating(false);
    }
  };

  const yearBE = summaryData?.financial_year || new Date().getFullYear() + 543;
  const company = summaryData?.meta?.company || summaryData?.company || {};
  const isBalanced = summaryData?.checks?.balance_sheet_balanced;

  // ─── Preview overlay ──────────────────────────────────────
  if (showPreview && payload) {
    return (
      <FinancialStatementPreview
        data={payload}
        onClose={() => setShowPreview(false)}
      />
    );
  }

  return (
    <div className="fs-gen-overlay">
      <div className="fs-gen-window">
        {/* ── Header ──────────────────────────────────────── */}
        <div className="fs-gen-header">
          <div className="fs-gen-header__left">
            <div className="fs-gen-header__icon">📋</div>
            <div>
              <div className="fs-gen-header__title">ออกงบการเงิน</div>
              <div className="fs-gen-header__sub">
                {company.company_name || company.name || "บริษัท"} · ปี พ.ศ. {yearBE}
                {isBalanced != null && (
                  <StatusBadge status={isBalanced ? "balanced" : "error"} />
                )}
              </div>
            </div>
          </div>
          <button className="fs-gen-close" onClick={onClose}>✕</button>
        </div>

        {/* ── Tabs ─────────────────────────────────────────── */}
        <div className="fs-gen-tabs">
          {TABS.map((t) => {
            // ซ่อน tabs ที่ไม่ได้เปิดใน settings
            if (t.key === "cash_flow"      && !settings?.include_cash_flow)      return null;
            if (t.key === "equity_changes" && !settings?.include_equity_changes) return null;
            return (
              <button
                key={t.key}
                className={`fs-gen-tab ${tab === t.key ? "fs-gen-tab--active" : ""}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* ── Body ─────────────────────────────────────────── */}
        <div className="fs-gen-body">
          {loading ? (
            <div className="fs-loading">
              <div className="fs-spinner" />
              กำลังโหลดข้อมูล…
            </div>
          ) : error ? (
            <div className="fs-error-box">
              <div className="fs-error-box__icon">⚠</div>
              <div className="fs-error-box__msg">{error}</div>
              <button className="fs-btn fs-btn--ghost" onClick={loadSummary}>โหลดใหม่</button>
            </div>
          ) : (
            <>
              {tab === "summary" && (
                <div>
                  <SummaryPanel payload={summaryData} />

                  {/* ข้อมูลบริษัท */}
                  <div className="fs-company-card">
                    <div className="fs-company-card__title">🏢 ข้อมูลบริษัท</div>
                    <div className="fs-company-card__grid">
                      {[
                        ["ชื่อบริษัท",    company.company_name || company.name || "-"],
                        ["เลขที่ผู้เสียภาษี", company.tax_id || "-"],
                        ["กรรมการ 1",      summaryData?.meta?.director1_name || "-"],
                        ["กรรมการ 2",      summaryData?.meta?.director2_name || "-"],
                        ["ผู้สอบบัญชี",    summaryData?.meta?.auditor_name || "-"],
                        ["เลขที่ผู้สอบ",   summaryData?.meta?.auditor_license || "-"],
                      ].map(([k, v]) => (
                        <div key={k} className="fs-company-card__item">
                          <span className="fs-company-card__key">{k}</span>
                          <span className="fs-company-card__val">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Unknown groups warning */}
                  {summaryData?.unknown_groups?.length > 0 && (
                    <div className="fs-warn-box">
                      <strong>⚠ กลุ่มบัญชีที่ยังไม่ถูก classify:</strong>
                      <ul>
                        {summaryData.unknown_groups.map((g) => (
                          <li key={g.code}>{g.code} — {g.label} ({g.curr})</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {tab === "settings" && (
                <SettingsPanel
                  fileId={fileId}
                  settings={settings}
                  onChange={(s) => { setSettings(s); loadSummary(); }}
                />
              )}

              {tab === "cash_flow" && settings?.include_cash_flow ? (
                <CashFlowEditor fileId={fileId} onSaved={() => {}} />
              ) : null}

              {tab === "equity_changes" && settings?.include_equity_changes ? (
                <EquityChangesEditor fileId={fileId} yearBE={yearBE} onSaved={() => {}} />
              ) : null}

              {tab === "preview" && (
                <div className="fs-preview-tab">
                  <div className="fs-preview-tab__hint">
                    กด "สร้างและดูตัวอย่างงบ" เพื่อ generate งบการเงินฉบับสมบูรณ์
                    พร้อม export PDF
                  </div>
                  {summaryData?.checks?.issues?.length > 0 && (
                    <div className="fs-warn-box">
                      <strong>⚠ พบปัญหาก่อน generate:</strong>
                      <ul>
                        {summaryData.checks.issues.map((msg, i) => (
                          <li key={i}>{msg}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Footer ───────────────────────────────────────── */}
        <div className="fs-gen-footer">
          <button className="fs-btn fs-btn--ghost" onClick={onClose}>
            ยกเลิก
          </button>
          <button
            className="fs-btn fs-btn--primary"
            onClick={handleGenerate}
            disabled={generating || loading}
          >
            {generating ? (
              <><span className="fs-spinner fs-spinner--sm" /> กำลัง Generate…</>
            ) : (
              "📄 สร้างและดูตัวอย่างงบ"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FinancialStatementGenerator;
