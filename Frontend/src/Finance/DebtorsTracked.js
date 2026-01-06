// DebtorsTracked.jsx
// ✅ แสดงเป็นการ์ด
// ✅ จำกัดแสดงทีละ 5 ใบ/หน้า + เปลี่ยนหน้าด้วยปุ่มเท่านั้น
// ✅ เพิ่มปุ่ม "เลือกลูกหนี้" + Modal เลือก checkbox + จำค่าใน localStorage

import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";

import "./DebtorsTracked.css";

// ===== Utils =====
const fmtBaht = (n = 0, suffix = " บาท", locale = "th-TH") =>
  (Number(n) || 0).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + suffix;

const TH_MONTHS = ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const EN_MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Simple local i18n synced with Sidebar language button
const STR = {
  th: {
    title: "ลูกหนี้ที่ติดตาม",
    year: "ปี",
    monthAll: "ทั้งปี",
    exportExcel: "Export Excel",
    loading: "กำลังโหลดลูกหนี้…",
    noData: (y, mName) => `ไม่มีข้อมูลลูกหนี้สำหรับปี ${y}${mName ? ` เดือน ${mName}` : ""}`,
    summaryPending: "รวมรอรับชำระ",
    summaryOverdue: "รวมพ้นกำหนด",
    summaryTotal: "รวมค้างทั้งหมด",
    pending: "รอรับชำระ",
    pendingItems: "รายการรอรับ",
    overdue: "พ้นกำหนด",
    overdueItems: "รายการพ้นกำหนด",
    total: "รวมค้าง",
    customer: "ลูกค้า",
    itemsWord: "รายการ",
    months: TH_MONTHS,
    currencySuffix: " บาท",
    locale: "th-TH",
    prev: "ก่อนหน้า",
    next: "ถัดไป",
    chooseDebtors: "เลือกลูกหนี้",
    reset: "เริ่มใหม่",
    pickerTitle: (max) => `รายชื่อลูกหนี้ (เลือกได้สูงสุด ${max} ราย)`,
    pickerEmpty: "ไม่มีรายชื่อลูกหนี้ให้เลือกในช่วงนี้",
    selectedXofY: (x, y) => `เลือกแล้ว ${x}/${y}`,
    clearSelection: "ล้างการเลือก",
    cancel: "ยกเลิก",
    confirm: "ยืนยัน",
    searchPlaceholder: "ค้นหาชื่อลูกค้า...",
    showingSelectedHint: "กำลังแสดง: เฉพาะลูกหนี้ที่เลือก",
    showingAllHint: "กำลังแสดง: ทั้งหมด",
  },
  en: {
    title: "Debtors Tracked",
    year: "Year",
    monthAll: "All year",
    exportExcel: "Export Excel",
    loading: "Loading debtors…",
    noData: (y, mName) => `No debtor data for ${y}${mName ? `, ${mName}` : ""}`,
    summaryPending: "Pending total",
    summaryOverdue: "Overdue total",
    summaryTotal: "Total outstanding",
    pending: "Pending",
    pendingItems: "Pending items",
    overdue: "Overdue",
    overdueItems: "Overdue items",
    total: "Total",
    customer: "Customer",
    itemsWord: "items",
    months: EN_MONTHS,
    currencySuffix: " THB",
    locale: "en-US",
    prev: "Prev",
    next: "Next",
    chooseDebtors: "Choose debtors",
    reset: "Reset",
    pickerTitle: (max) => `Debtors (select up to ${max})`,
    pickerEmpty: "No debtors available",
    selectedXofY: (x, y) => `Selected ${x}/${y}`,
    clearSelection: "Clear",
    cancel: "Cancel",
    confirm: "Confirm",
    searchPlaceholder: "Search customer…",
    showingSelectedHint: "Showing: selected only",
    showingAllHint: "Showing: all",
  },
};

const getMonthFromDate = (v) => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.getMonth() + 1;
};

// แปลง unpaid/overdue (raw invoices) → แผนที่สรุปรายลูกค้า โดยฟิลเตอร์ตามเดือน
function buildCustomerMap(unpaidRaw, overdueRaw, month = 0) {
  const map = new Map(); // key = customer_name

  const ensure = (nameRaw) => {
    const name = (nameRaw || "").trim() || "ไม่ระบุ";
    if (!map.has(name)) {
      map.set(name, {
        id: name, // ถ้ามี customer_id ให้ใช้แทนได้
        name,
        pendingCount: 0,
        pendingAmount: 0,
        overdueCount: 0,
        overdueAmount: 0,
      });
    }
    return map.get(name);
  };

  const overdueIds = new Set(
    overdueRaw
      .filter((r) => (month ? getMonthFromDate(r.invoice_date) === month : true))
      .map((r) => r.id)
  );

  // 1) overdue
  for (const r of overdueRaw) {
    if (month && getMonthFromDate(r.invoice_date) !== month) continue;
    const node = ensure(r.customer_name);
    const total = Number(r.total || 0);
    const paid = Number(r.paid_amount || 0);
    const remain = Math.max(total - paid, 0);
    node.overdueCount += 1;
    node.overdueAmount += remain;
  }

  // 2) unpaid that is not overdue => pending
  for (const r of unpaidRaw) {
    if (month && getMonthFromDate(r.invoice_date) !== month) continue;
    if (overdueIds.has(r.id)) continue;
    const node = ensure(r.customer_name);
    const total = Number(r.total || 0);
    const paid = Number(r.paid_amount || 0);
    const remain = Math.max(total - paid, 0);
    node.pendingCount += 1;
    node.pendingAmount += remain;
  }

  return map;
}

// ===== Presentation components =====
function DebtorCard({ item, onClick, L }) {
  const pendingCount = Number(item.pendingCount) || 0;
  const overdueCount = Number(item.overdueCount) || 0;

  return (
    <button type="button" className="debtors-card" onClick={() => onClick?.(item)}>
      <span className="debtors-card__name">{item.name}</span>

      <div className="debtors-card__metric">
        <span className="debtors-card__metric-label">{L?.pending || "รอรับชำระ"}</span>
        <span className="debtors-card__metric-value">
          {fmtBaht(item.pendingAmount, L?.currencySuffix || " บาท", L?.locale || "th-TH")}
        </span>
        <span className="debtors-card__metric-count">
          {pendingCount.toLocaleString(L?.locale || "th-TH")} {L?.itemsWord || "รายการ"}
        </span>
      </div>

      <span className="debtors-card__divider" aria-hidden="true" />

      <div className="debtors-card__metric">
        <span className="debtors-card__metric-label debtors-card__metric-label--overdue">
          {L?.overdue || "พ้นกำหนด"}
        </span>
        <span className="debtors-card__metric-value debtors-card__metric-value--overdue">
          {fmtBaht(item.overdueAmount, L?.currencySuffix || " บาท", L?.locale || "th-TH")}
        </span>
        <span className="debtors-card__metric-count">
          {overdueCount.toLocaleString(L?.locale || "th-TH")} {L?.itemsWord || "รายการ"}
        </span>
      </div>
    </button>
  );
}

function DebtorsPicker({
  show,
  options = [],
  maxSelect = 10,
  initialSelectedIds = [],
  onClose,
  onConfirm,
  L,
}) {
  const [selectedIds, setSelectedIds] = useState(initialSelectedIds);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (show) {
      setSelectedIds(initialSelectedIds);
      setQ("");
    }
  }, [initialSelectedIds, show]);

  const filtered = useMemo(() => {
    const query = (q || "").trim().toLowerCase();
    if (!query) return options;
    return options.filter((o) => (o.name || "").toLowerCase().includes(query));
  }, [options, q]);

  const toggle = (id) => {
    setSelectedIds((prev) => {
      const has = prev.includes(id);
      if (has) return prev.filter((x) => x !== id);
      if (prev.length >= maxSelect) return prev;
      return [...prev, id];
    });
  };

  const canAddMore = selectedIds.length < maxSelect;

  if (!show) return null;

  return (
    <div className="dt-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="dt-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dt-modal__header">
          <div className="dt-modal__title">{L?.pickerTitle ? L.pickerTitle(maxSelect) : `เลือกได้สูงสุด ${maxSelect}`}</div>
          <button type="button" className="dt-modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="dt-modal__body">
          <input
            className="dt-modal__search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={L?.searchPlaceholder || "Search..."}
          />

          {filtered.length === 0 ? (
            <div className="dt-modal__empty">{L?.pickerEmpty || "No debtors"}</div>
          ) : (
            <div className="dt-modal__list">
              {filtered.map((op) => {
                const checked = selectedIds.includes(op.id);
                const disabled = !checked && !canAddMore;
                return (
                  <label
                    key={op.id}
                    className={`dt-modal__item ${disabled ? "is-disabled" : ""}`}
                    title={disabled ? `Max ${maxSelect}` : ""}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggle(op.id)}
                    />
                    <span className="dt-modal__item-name">{op.name}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="dt-modal__footer">
          <div className="dt-modal__counter">
            {L?.selectedXofY ? L.selectedXofY(selectedIds.length, maxSelect) : `${selectedIds.length}/${maxSelect}`}
          </div>
          <div className="dt-modal__actions">
            <button type="button" className="btn btn-light btn-sm" onClick={() => setSelectedIds([])}>
              {L?.clearSelection || "Clear"}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              {L?.cancel || "Cancel"}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onConfirm?.(selectedIds)}
              disabled={options.length === 0}
            >
              {L?.confirm || "Confirm"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * DebtorsTracked
 * Props:
 * - companyId, teamId, year, title
 * - enableMonthFilter (default true)
 * - onOpenItem(item)
 * - maxSelect (default 10) : จำกัดจำนวนลูกหนี้ที่เลือกได้ในปุ่ม "เลือกลูกหนี้"
 */
export default function DebtorsTracked({
  companyId,
  teamId,
  year = new Date().getFullYear(),
  title,
  enableMonthFilter = true,
  onOpenItem,
  maxSelect = 10,
}) {
  const reportsBase = `${process.env.REACT_APP_API_URL}/api/dashboardsme`;
  const STORAGE_KEY = "debtorsTracked.selectedIds";

  // ====== Language (sync with Sidebar toggle) ======
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "th");
  useEffect(() => {
    const onLangEvt = (e) => setLanguage(e?.detail || localStorage.getItem("language") || "th");
    const onStorage = (e) => {
      if (e.key === "language") setLanguage(e.newValue || "th");
    };
    window.addEventListener("language-changed", onLangEvt);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangEvt);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  const L = STR[language] || STR.th;

  // ---------- state ----------
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(0);
  const [unpaidRaw, setUnpaidRaw] = useState([]);
  const [overdueRaw, setOverdueRaw] = useState([]);

  // picker states
  const [showPicker, setShowPicker] = useState(false);
  const [selectionVersion, setSelectionVersion] = useState(0); // force re-read storage

  // aggregated
  const dataMap = useMemo(() => buildCustomerMap(unpaidRaw, overdueRaw, month), [unpaidRaw, overdueRaw, month]);

  // all debtors sorted by overdue desc
  const allCards = useMemo(() => {
    return Array.from(dataMap.values()).sort(
      (a, b) => Number(b.overdueAmount || 0) - Number(a.overdueAmount || 0)
    );
  }, [dataMap]);

  // options for picker
  const options = useMemo(() => {
    return Array.from(dataMap.values())
      .map((c) => ({ id: c.id, name: c.name }))
      .sort((a, b) => a.name.localeCompare(b.name, "th-TH"));
  }, [dataMap]);

  // selected ids from storage
  const selectedIds = useMemo(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [selectionVersion]);

  // list to display = selected only if there is selection, else all
  const displayList = useMemo(() => {
    if (!selectedIds.length) return allCards;
    const map = new Map(allCards.map((x) => [x.id, x]));
    return selectedIds.map((id) => map.get(id)).filter(Boolean);
  }, [allCards, selectedIds]);

  const isShowingSelected = selectedIds.length > 0;

  // summary (รวมตามที่กำลังแสดง: selected หรือ all)
  const summary = useMemo(() => {
    let pendingAmount = 0,
      overdueAmount = 0,
      pendingCount = 0,
      overdueCount = 0;

    for (const r of displayList) {
      pendingAmount += Number(r.pendingAmount || 0);
      overdueAmount += Number(r.overdueAmount || 0);
      pendingCount += Number(r.pendingCount || 0);
      overdueCount += Number(r.overdueCount || 0);
    }

    return {
      pendingAmount,
      overdueAmount,
      pendingCount,
      overdueCount,
      total: pendingAmount + overdueAmount,
    };
  }, [displayList]);

  // ---------- load from API ----------
  useEffect(() => {
    let ignore = false;

    const load = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem("token");
        const headers = token ? { Authorization: `Bearer ${token}` } : {};
        const params = { year, company_id: companyId };
        if (teamId) params.team_id = teamId;

        const [unpaidRes, overdueRes] = await Promise.all([
          axios.get(`${reportsBase}/invoices/unpaid`, { params, headers }),
          axios.get(`${reportsBase}/invoices/overdue`, { params, headers }),
        ]);

        if (!ignore) {
          setUnpaidRaw(Array.isArray(unpaidRes.data) ? unpaidRes.data : []);
          setOverdueRaw(Array.isArray(overdueRes.data) ? overdueRes.data : []);
        }
      } catch {
        if (!ignore) {
          setUnpaidRaw([]);
          setOverdueRaw([]);
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    if (companyId) load();
    return () => {
      ignore = true;
    };
  }, [companyId, teamId, year, reportsBase]);

  // ---------- export Excel ----------
  const exportExcel = async () => {
    try {
      const pad2 = (n) => String(n).padStart(2, "0");
      const daysInMonth = (y, m) => new Date(y, m, 0).getDate();

      const hasMonth = !!month;
      const from = hasMonth ? `${year}-${pad2(month)}-01` : undefined;
      const to = hasMonth ? `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}` : undefined;

      const API_BASE = process.env.REACT_APP_API_URL || "";
      const token = localStorage.getItem("token");

      const params = new URLSearchParams();
      params.set("company_id", companyId);
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      const url = `${API_BASE}/api/quotations/export-excel?${params.toString()}`;
      const res = await axios.get(url, {
        responseType: "blob",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const a = document.createElement("a");
      const href = URL.createObjectURL(blob);
      a.href = href;
      a.download = `quotations_${companyId}_${year}${hasMonth ? "_" + pad2(month) : ""}.xlsx`;
      a.click();
      URL.revokeObjectURL(href);
    } catch (err) {
      console.error("exportExcel error", err);
      alert(language === "en" ? "Download failed" : "ดาวน์โหลดไฟล์ไม่สำเร็จ");
    }
  };

  // ===== Pagination: 5 cards per page (button only) =====
  const PAGE_SIZE = 5;
  const [pageIndex, setPageIndex] = useState(0);
  const totalPages = Math.max(1, Math.ceil(displayList.length / PAGE_SIZE));

  // reset page on filters/selection change
  useEffect(() => {
    setPageIndex(0);
  }, [month, companyId, teamId, year, selectionVersion]);

  useEffect(() => {
    setPageIndex((p) => Math.min(p, Math.max(0, totalPages - 1)));
  }, [totalPages]);

  const visibleCards = useMemo(() => {
    const start = pageIndex * PAGE_SIZE;
    return displayList.slice(start, start + PAGE_SIZE);
  }, [displayList, pageIndex]);

  const resetSelection = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {}
    setSelectionVersion((v) => v + 1);
  };

  const saveSelection = (ids) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.isArray(ids) ? ids.slice(0, maxSelect) : []));
    } catch {}
    setSelectionVersion((v) => v + 1);
  };

  return (
    <div className="debtors-tracked container-fluid p-0">
      {/* Header + controls */}
      <div className="debtors-tracked__header d-flex flex-wrap align-items-center gap-2">
        <h6
          className="m-0 fw-bold shadow-sm"
          style={{
            background: "var(--app-surface-subtle)",
            color: "var(--app-body-color)",
            border: "0.5px solid var( --app-border-color)",
          }}
        >
          {title || L.title}
        </h6>

        <span className="badge text-bg-light">
          {L.year} {year}
        </span>

        {enableMonthFilter && (
          <select
            className="form-select form-select-sm"
            style={{ width: 120 }}
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            title="เดือน"
          >
            <option value={0}>{L.monthAll}</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {L.months[m]}
              </option>
            ))}
          </select>
        )}

        <div className="debtors-tracked__actions ms-auto d-flex gap-2">
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => setShowPicker(true)}
            disabled={loading || options.length === 0}
            title={L.chooseDebtors}
          >
            {L.chooseDebtors}
          </button>

          <button
            type="button"
            className="btn btn-sm btn-outline-secondary"
            onClick={resetSelection}
            disabled={loading || !selectedIds.length}
            title={L.reset}
          >
            {L.reset}
          </button>

          <button
            type="button"
            className="btn btn-sm btn-outline-success"
            onClick={exportExcel}
            disabled={loading}
          >
            {L.exportExcel}
          </button>
        </div>
      </div>

      {/* Showing hint */}
      {!loading && dataMap.size > 0 && (
        <div className="dt-showing-hint">
          {isShowingSelected ? L.showingSelectedHint : L.showingAllHint}
        </div>
      )}

      {/* Summary (รวมตามที่กำลังแสดง: selected หรือ all) */}
      <div className="debtors-tracked__summary alert alert-light d-flex flex-wrap gap-3 align-items-center">
        <div>
          <strong>{L.summaryPending}:</strong>{" "}
          {fmtBaht(summary.pendingAmount, L.currencySuffix, L.locale)}{" "}
          <span className="text-muted">
            ({summary.pendingCount} {L.itemsWord})
          </span>
        </div>
        <div>
          <strong>{L.summaryOverdue}:</strong>{" "}
          {fmtBaht(summary.overdueAmount, L.currencySuffix, L.locale)}{" "}
          <span className="text-muted">
            ({summary.overdueCount} {L.itemsWord})
          </span>
        </div>
        <div className="ms-auto">
          <strong>{L.summaryTotal}:</strong>{" "}
          {fmtBaht(summary.total, L.currencySuffix, L.locale)}
        </div>
      </div>

      {loading && <div className="text-muted">{L.loading}</div>}
      {!loading && dataMap.size === 0 && (
        <div className="text-muted">{L.noData(year, month ? L.months[month] : "")}</div>
      )}

      {/* ✅ Cards (5 per page) + Prev/Next */}
      {!loading && dataMap.size > 0 && (
        <div className="debtors-carousel">
          <div className="debtors-carousel__controls">
            <button
              type="button"
              className="debtors-scroll-btn"
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              disabled={pageIndex <= 0}
              aria-label="Prev"
              title={L.prev}
            >
              ‹ {L.prev}
            </button>

            <div className="debtors-carousel__page">
              {pageIndex + 1}/{totalPages}
            </div>

            <button
              type="button"
              className="debtors-scroll-btn"
              onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
              disabled={pageIndex >= totalPages - 1}
              aria-label="Next"
              title={L.next}
            >
              {L.next} ›
            </button>
          </div>

          <div className="debtors-tracked__cards debtors-tracked__cards--fixed5">
            {visibleCards.map((it) => (
              <div className="debtors-card-slot" key={it.id}>
                <DebtorCard item={it} onClick={onOpenItem} L={L} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal เลือกลูกหนี้ */}
      <DebtorsPicker
        show={showPicker}
        options={options}
        maxSelect={maxSelect}
        initialSelectedIds={selectedIds.length ? selectedIds : []}
        L={L}
        onClose={() => setShowPicker(false)}
        onConfirm={(ids) => {
          saveSelection(ids);
          setShowPicker(false);
        }}
      />
    </div>
  );
}
