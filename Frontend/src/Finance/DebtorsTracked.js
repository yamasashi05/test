// แสดงการ์ด/ตาราง "ลูกหนี้ที่ติดตาม" จากข้อมูลจริงของ backend dashboardsme
import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

import './DebtorsTracked.css';



// ===== Utils =====
const fmtBaht = (n = 0, suffix = ' บาท', locale = 'th-TH') =>
  (Number(n) || 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + suffix;

const TH_MONTHS = ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const EN_MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Simple local i18n synced with Sidebar language button
const STR = {
  th: {
    title: 'ลูกหนี้ที่ติดตาม',
    modeSelected: 'เฉพาะที่ติดตาม',
    modeAll: 'ทั้งหมด',
    year: 'ปี',
    monthAll: 'ทั้งปี',
    searchPlaceholder: 'ค้นหาชื่อลูกค้า...',
    chooseDebtors: 'เลือกลูกหนี้',
    reset: 'เริ่มใหม่',
    exportExcel: 'Export Excel',
    loading: 'กำลังโหลดลูกหนี้…',
    noData: (y, mName) => `ไม่มีข้อมูลลูกหนี้สำหรับปี ${y}${mName ? ` เดือน ${mName}` : ''}`,
    summaryPending: 'รวมรอรับชำระ',
    summaryOverdue: 'รวมพ้นกำหนด',
    summaryTotal: 'รวมค้างทั้งหมด',
    pending: 'รอรับชำระ',
    pendingItems: 'รายการรอรับ',
    overdue: 'พ้นกำหนด',
    overdueItems: 'รายการพ้นกำหนด',
    total: 'รวมค้าง',
    customer: 'ลูกค้า',
    perPage: '/หน้า',
    perPageTitle: 'แสดงต่อหน้า',
    itemsWord: 'รายการ',
    totalItems: (n) => `รวม ${n.toLocaleString('th-TH')} รายการ`,
    prev: 'ก่อนหน้า',
    next: 'ถัดไป',
    pageXofY: (p, t) => `หน้า ${p}/${t}`,
    pickerTitle: (max) => `รายชื่อลูกหนี้ (เลือกได้สูงสุด ${max} ราย)`,
    pickerEmpty: 'ไม่มีรายชื่อลูกหนี้ให้เลือกในช่วงนี้',
    selectedXofY: (x, y) => `เลือกแล้ว ${x}/${y}`,
    clearSelection: 'ล้างการเลือก',
    cancel: 'ยกเลิก',
    confirm: 'ยืนยัน',
    sortBy: 'เรียงโดย',
    sortDirAsc: 'น้อย→มาก',
    sortDirDesc: 'มาก→น้อย',
    sortLabel: {
      overdueAmount: 'เรียง: พ้นกำหนด',
      pendingAmount: 'เรียง: รอรับชำระ',
      total: 'เรียง: รวมค้าง',
      pendingCount: 'เรียง: จำนวนรอรับ',
      overdueCount: 'เรียง: จำนวนพ้นกำหนด',
      name: 'เรียง: ชื่อลูกค้า',
    },
    months: TH_MONTHS,
    currencySuffix: ' บาท',
    locale: 'th-TH',
  },
  en: {
    title: 'Debtors Tracked',
    modeSelected: 'Selected',
    modeAll: 'All',
    year: 'Year',
    monthAll: 'All year',
    searchPlaceholder: 'Search customer…',
    chooseDebtors: 'Choose debtors',
    reset: 'Reset',
    exportExcel: 'Export Excel',
    loading: 'Loading debtors…',
    noData: (y, mName) => `No debtor data for ${y}${mName ? `, ${mName}` : ''}`,
    summaryPending: 'Pending total',
    summaryOverdue: 'Overdue total',
    summaryTotal: 'Total outstanding',
    pending: 'Pending',
    pendingItems: 'Pending items',
    overdue: 'Overdue',
    overdueItems: 'Overdue items',
    total: 'Total',
    customer: 'Customer',
    perPage: '/page',
    perPageTitle: 'Per page',
    itemsWord: 'items',
    totalItems: (n) => `Total ${n.toLocaleString('en-US')} items`,
    prev: 'Prev',
    next: 'Next',
    pageXofY: (p, t) => `Page ${p}/${t}`,
    pickerTitle: (max) => `Debtors (select up to ${max})`,
    pickerEmpty: 'No debtors available',
    selectedXofY: (x, y) => `Selected ${x}/${y}`,
    clearSelection: 'Clear',
    cancel: 'Cancel',
    confirm: 'Confirm',
    sortBy: 'Sort by',
    sortDirAsc: 'Asc',
    sortDirDesc: 'Desc',
    sortLabel: {
      overdueAmount: 'Sort: Overdue',
      pendingAmount: 'Sort: Pending',
      total: 'Sort: Total',
      pendingCount: 'Sort: Pending count',
      overdueCount: 'Sort: Overdue count',
      name: 'Sort: Customer name',
    },
    months: EN_MONTHS,
    currencySuffix: ' THB',
    locale: 'en-US',
  },
};

const getMonthFromDate = (v) => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.getMonth() + 1;
};

// แปลง unpaid/overdue (raw invoices) → แผนที่สรุปรายลูกค้า โดยฟิลเตอร์ตามเดือน (ถ้า month = 0 แปลว่า ทั้งปี)
function buildCustomerMap(unpaidRaw, overdueRaw, month = 0) {
  const map = new Map(); // key = customer_name

  const ensure = (nameRaw) => {
    const name = (nameRaw || '').trim() || 'ไม่ระบุ';
    if (!map.has(name)) {
      map.set(name, {
        id: name,           // ถ้ามี customer_id ให้เปลี่ยนเป็น id ปลอดภัยกว่านี้ได้
        name,
        pendingCount: 0,
        pendingAmount: 0,
        overdueCount: 0,
        overdueAmount: 0,
      });
    }
    return map.get(name);
  };

  // ทำ set id ของ overdue เพื่อกันซ้ำ (overdue เป็น subset ของ unpaid)
  const overdueIds = new Set(
    overdueRaw
      .filter((r) => (month ? getMonthFromDate(r.invoice_date) === month : true))
      .map((r) => r.id)
  );

  // 1) รวม overdue
  for (const r of overdueRaw) {
    if (month && getMonthFromDate(r.invoice_date) !== month) continue;
    const node = ensure(r.customer_name);
    const total = Number(r.total || 0);
    const paid = Number(r.paid_amount || 0);
    const remain = Math.max(total - paid, 0);
    node.overdueCount += 1;
    node.overdueAmount += remain;
  }

  // 2) รวม unpaid ที่ไม่ใช่ overdue → pending
  for (const r of unpaidRaw) {
    if (month && getMonthFromDate(r.invoice_date) !== month) continue;
    if (overdueIds.has(r.id)) continue; // กันซ้ำ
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
    <button
      type="button"
      className="debtors-card"
      onClick={() => onClick?.(item)}
    >
      <span className="debtors-card__name">{item.name}</span>
      <div className="debtors-card__metric">
        <span className="debtors-card__metric-label">{L?.pending || 'รอรับชำระ'}</span>
        <span className="debtors-card__metric-value">{fmtBaht(item.pendingAmount, L?.currencySuffix || ' บาท', L?.locale || 'th-TH')}</span>
        <span className="debtors-card__metric-count">
          {pendingCount.toLocaleString(L?.locale || 'th-TH')} {L?.itemsWord || 'รายการ'}
        </span>
      </div>
      <span className="debtors-card__divider" aria-hidden="true" />
      <div className="debtors-card__metric">
        <span className="debtors-card__metric-label debtors-card__metric-label--overdue">{L?.overdue || 'พ้นกำหนด'}</span>
        <span className="debtors-card__metric-value debtors-card__metric-value--overdue">
          {fmtBaht(item.overdueAmount, L?.currencySuffix || ' บาท', L?.locale || 'th-TH')}
        </span>
        <span className="debtors-card__metric-count">
          {overdueCount.toLocaleString(L?.locale || 'th-TH')} {L?.itemsWord || 'รายการ'}
        </span>
      </div>
    </button>
  );
}

function DebtorsPicker({
  show,
  options = [],
  maxSelect = 4,
  initialSelectedIds = [],
  onClose,
  onConfirm,
  L,
}) {
  const [selectedIds, setSelectedIds] = useState(initialSelectedIds);

  useEffect(() => {
    setSelectedIds(initialSelectedIds);
  }, [initialSelectedIds, show]);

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
    <div
      className="modal fade show"
      style={{ display: 'block', background: 'rgba(0,0,0,0.4)', position: 'fixed', inset: 0, zIndex: 1055 }}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div className="modal-dialog modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
        <div className="modal-content">
          <div className="modal-header">
            <h6 className="modal-title">{L?.pickerTitle ? L.pickerTitle(maxSelect) : `รายชื่อลูกหนี้ (เลือกได้สูงสุด ${maxSelect} ราย)`}</h6>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
          </div>
          <div className="modal-body">
            {options.length === 0 ? (
              <div className="text-muted small">{L?.pickerEmpty || 'ไม่มีรายชื่อลูกหนี้ให้เลือกในช่วงนี้'}</div>
            ) : (
              <div className="list-group">
                {options.map((op) => {
                  const checked = selectedIds.includes(op.id);
                  const disabled = !checked && !canAddMore;
                  return (
                    <label
                      key={op.id}
                      className={`list-group-item d-flex align-items-center gap-2 ${disabled ? 'opacity-50' : ''}`}
                      style={{ cursor: disabled ? 'not-allowed' : 'pointer' }}
                    >
                      <input
                        type="checkbox"
                        className="form-check-input m-0"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => toggle(op.id)}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <span className="flex-grow-1">{op.displayName || op.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          <div className="modal-footer d-flex justify-content-between">
            <div className="small text-muted">{L?.selectedXofY ? L.selectedXofY(selectedIds.length, maxSelect) : `เลือกแล้ว ${selectedIds.length}/${maxSelect}`}</div>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-light" onClick={() => setSelectedIds([])}>{L?.clearSelection || 'ล้างการเลือก'}</button>
              <button type="button" className="btn btn-secondary" onClick={onClose}>{L?.cancel || 'ยกเลิก'}</button>
              <button type="button" className="btn btn-primary" onClick={() => onConfirm?.(selectedIds)} disabled={options.length === 0}>
                {L?.confirm || 'ยืนยัน'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * DebtorsTracked (ครบเครื่อง)
 * Props:
 * - companyId (string|number) : ใช้กรอง API
 * - teamId? (string|number)   : ใช้กรอง API
 * - year? (number)            : ค่าเริ่มต้นเป็นปีปัจจุบัน
 * - title? (string)           : ชื่อหัวเรื่อง
 * - initialMode? ('selected'|'all') : โหมดเริ่มต้น (ค่า default 'selected')
 * - maxSelect? (number)       : จำนวนสูงสุดในโหมด selected (default 4)
 * - enableMonthFilter? (boolean) : แสดงตัวเลือกเดือน (default true)
 * - onOpenItem?(item)         : คลิกการ์ด (selected mode)
 * - onChange?(items[])        : เมื่อยืนยันตัวเลือกลูกหนี้
 */
export default function DebtorsTracked({
  companyId,
  teamId,
  year = new Date().getFullYear(),
  title,
  initialMode = 'selected',
  maxSelect = 4,
  enableMonthFilter = true,
  onChange,
  onOpenItem,
}) {
  const STORAGE_KEY = 'debtorsTracked.selected';
  const reportsBase = `${process.env.REACT_APP_API_URL}/api/dashboardsme`;

  // ====== Language (sync with Sidebar toggle) ======
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
  useEffect(() => {
    const onLangEvt = (e) => setLanguage(e?.detail || localStorage.getItem('language') || 'th');
    const onStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
    window.addEventListener('language-changed', onLangEvt);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('language-changed', onLangEvt);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const L = STR[language] || STR.th;

  // ---------- state ----------
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [mode, setMode] = useState(initialMode); // 'selected' | 'all'
  const [month, setMonth] = useState(0); // 0 = ทั้งปี, 1..12
  const [query, setQuery] = useState(''); // ค้นหาชื่อลูกค้า (all mode)

  // raw invoices
  const [unpaidRaw, setUnpaidRaw] = useState([]);
  const [overdueRaw, setOverdueRaw] = useState([]);

  // aggregated
  const dataMap = useMemo(() => buildCustomerMap(unpaidRaw, overdueRaw, month), [unpaidRaw, overdueRaw, month]);

  // options for picker
  const options = useMemo(
    () =>
      Array.from(dataMap.values())
        .map((c) => ({ id: c.id, name: c.name, displayName: c.name }))
        .sort((a, b) => a.name.localeCompare(b.name, 'th-TH')),
    [dataMap]
  );

  // ---------- load from API ----------
  useEffect(() => {
    let ignore = false;

    const load = async () => {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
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

        // ตั้งค่า default selection (ถ้ายังไม่เคยเลือก)
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (!raw && !ignore) {
            const top4 = Array.from(buildCustomerMap(
              Array.isArray(unpaidRes.data) ? unpaidRes.data : [],
              Array.isArray(overdueRes.data) ? overdueRes.data : [],
              0
            ).values())
              .sort((a, b) => b.overdueAmount - a.overdueAmount)
              .slice(0, maxSelect);
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: top4 }));
            setSelectionVersion((v) => v + 1);
          }
        } catch { }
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
    return () => { ignore = true; };
  }, [companyId, teamId, year, reportsBase, maxSelect]);

  // ---------- selection persistence ----------
  const chosen = useMemo(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.items)) return [];
      return parsed.items
        .map((it) => dataMap.get(it.id || it.name) || {
          id: it.id,
          name: it.name,
          pendingCount: Number(it.pendingCount) || 0,
          pendingAmount: Number(it.pendingAmount) || 0,
          overdueCount: Number(it.overdueCount) || 0,
          overdueAmount: Number(it.overdueAmount) || 0,
        })
        .slice(0, maxSelect);
    } catch {
      return [];
    }
  }, [dataMap, maxSelect, selectionVersion]);

  const persistSelection = (arr) => {
    try {
      const compact = (Array.isArray(arr) ? arr : [])
        .slice(0, maxSelect)
        .map((it) => ({
          id: it.id,
          name: it.name,
          pendingCount: Number(it.pendingCount) || 0,
          pendingAmount: Number(it.pendingAmount) || 0,
          overdueCount: Number(it.overdueCount) || 0,
          overdueAmount: Number(it.overdueAmount) || 0,
        }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: compact }));
    } catch { }
  };

  // ---------- derived lists ----------
  const allList = useMemo(() => {
    const rows = Array.from(dataMap.values());
    const q = (query || '').trim();
    return rows
      .filter((r) => !q || (r.name || '').toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => b.overdueAmount - a.overdueAmount);
  }, [dataMap, query]);

  const selectedList = useMemo(() => {
    if (chosen.length) return chosen.slice(0, maxSelect);
    // ไม่มี selection → โชว์ top ตาม overdueAmount
    return Array.from(dataMap.values())
      .sort((a, b) => b.overdueAmount - a.overdueAmount)
      .slice(0, maxSelect);
  }, [chosen, dataMap, maxSelect]);

  // สรุปรวมตามรายการที่กำลังแสดงผล
  const summary = useMemo(() => {
    const list = mode === 'all' ? allList : selectedList;
    let pendingAmount = 0, overdueAmount = 0, pendingCount = 0, overdueCount = 0;
    for (const r of list) {
      pendingAmount += Number(r.pendingAmount || 0);
      overdueAmount += Number(r.overdueAmount || 0);
      pendingCount += Number(r.pendingCount || 0);
      overdueCount += Number(r.overdueCount || 0);
    }
    return { pendingAmount, overdueAmount, pendingCount, overdueCount, total: pendingAmount + overdueAmount };
  }, [mode, allList, selectedList]);

  // ---------- table (all mode) pagination/sort ----------
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [sortKey, setSortKey] = useState('overdueAmount'); // name|pendingAmount|pendingCount|overdueAmount|overdueCount|total
  const [sortDir, setSortDir] = useState('desc'); // asc|desc

  useEffect(() => { setPage(1); }, [query, month, mode]); // reset page on filter changes

  const sortedAll = useMemo(() => {
    const arr = [...allList];
    const key = sortKey;
    const dir = sortDir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      if (key === 'name') return a.name.localeCompare(b.name, 'th-TH') * dir;
      const av =
        key === 'total' ? (a.pendingAmount + a.overdueAmount)
          : Number(a[key] || 0);
      const bv =
        key === 'total' ? (b.pendingAmount + b.overdueAmount)
          : Number(b[key] || 0);
      return (av === bv ? a.name.localeCompare(b.name, 'th-TH') : (av - bv)) * dir;
    });
    return arr;
  }, [allList, sortKey, sortDir]);

  const pagedAll = useMemo(() => {
    const start = (page - 1) * pageSize;
    return sortedAll.slice(start, start + pageSize);
  }, [sortedAll, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(sortedAll.length / pageSize));

  const changeSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
  };

  // ---------- export CSV ----------
  const exportCSV = async () => {
    try {
      // 1) เตรียมรายการ id (กรณีโหมด selected)
      const ids = (mode === 'all') ? [] : selectedList.map(r => r.id).filter(Boolean);

      // 2) เตรียมช่วงวันที่จาก year/month (ถ้า month=0 แปลว่าทั้งปี → ไม่ส่ง from/to)
      const pad2 = (n) => String(n).padStart(2, '0');
      const daysInMonth = (y, m) => new Date(y, m, 0).getDate();

      const hasMonth = !!month; // month: 1..12 หรือ 0
      const from = hasMonth ? `${year}-${pad2(month)}-01` : undefined;
      const to = hasMonth ? `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}` : undefined;

      // 3) ยิง API ดาวน์โหลด .xlsx
      const API_BASE = process.env.REACT_APP_API_URL || '';
      const token = localStorage.getItem('token');

      const params = new URLSearchParams();
      params.set('company_id', companyId);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (ids.length > 0) params.set('ids', JSON.stringify(ids)); // หรือ CSV ก็ได้ตามที่ BE รองรับ

      const url = `${API_BASE}/api/quotations/export-excel?${params.toString()}`;
      const res = await axios.get(url, {
        responseType: 'blob',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      // 4) สร้างไฟล์ดาวน์โหลด
      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const a = document.createElement('a');
      const href = URL.createObjectURL(blob);
      a.href = href;
      a.download = `quotations_${companyId}_${year}${hasMonth ? '_' + pad2(month) : ''}.xlsx`;
      a.click();
      URL.revokeObjectURL(href);
    } catch (err) {
      console.error('exportExcel error', err);
      // ถ้าต้องการ fallback เป็น CSV เดิม ให้ใส่โค้ดเดิมตรงนี้ได้
      alert(language === 'en' ? 'Download failed' : 'ดาวน์โหลดไฟล์ไม่สำเร็จ');
    }
  };

  return (
    <div className="debtors-tracked container-fluid p-0">
      {/* Header + controls */}
      <div className="debtors-tracked__header d-flex flex-wrap align-items-center gap-2">
        <h6 className="m-0 fw-bold shadow-sm" style={{ background: "var(--app-surface-subtle)", color: "var(--app-body-color)", border:"0.5px solid var( --app-border-color)"}}>{title || L.title}</h6>

        {/* โหมด */}
        <select
          className="form-select form-select-sm"
          style={{ width: 160 }}
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          title="โหมดแสดงผล"
        >
          <option value="selected">{L.modeSelected}</option>
          <option value="all">{L.modeAll}</option>
        </select>

        {/* ปี (read-only จาก props) */}
        <span className="badge text-bg-light">{L.year} {year}</span>

        {/* เดือน */}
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
              <option key={m} value={m}>{L.months[m]}</option>
            ))}
          </select>
        )}

        {/* ค้นหา (เฉพาะโหมดทั้งหมด) */}
        {mode === 'all' && (
          <input
            type="text"
            className="form-control form-control-sm"
            style={{ width: 220 }}
            placeholder={L.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}

        <div className="debtors-tracked__actions ms-auto d-flex gap-2">
          {/* เลือกลูกหนี้/เริ่มใหม่ (เฉพาะโหมด selected) */}
          {mode === 'selected' && (
            <>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowPicker(true)} disabled={loading}>
                {L.chooseDebtors}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={() => {
                  localStorage.removeItem(STORAGE_KEY);
                  setSelectionVersion((v) => v + 1);
                }}
              >
                {L.reset}
              </button>
            </>
          )}
          <button type="button" className="btn btn-sm btn-outline-success" onClick={exportCSV} disabled={loading}>
            {L.exportExcel}
          </button>

        </div>
      </div>

      {/* Summary */}
      <div className="debtors-tracked__summary alert alert-light d-flex flex-wrap gap-3 align-items-center">
        <div><strong>{L.summaryPending}:</strong> {fmtBaht(summary.pendingAmount, L.currencySuffix, L.locale)} <span className="text-muted">({summary.pendingCount} {L.itemsWord})</span></div>
        <div><strong>{L.summaryOverdue}:</strong> {fmtBaht(summary.overdueAmount, L.currencySuffix, L.locale)} <span className="text-muted">({summary.overdueCount} {L.itemsWord})</span></div>
        <div className="ms-auto"><strong>{L.summaryTotal}:</strong> {fmtBaht(summary.total, L.currencySuffix, L.locale)}</div>
      </div>

      {loading && <div className="text-muted">{L.loading}</div>}
      {!loading && dataMap.size === 0 && <div className="text-muted">{L.noData(year, month ? L.months[month] : '')}</div>}

      {/* Mode: selected (การ์ด) */}
      {mode === 'selected' && (
        <div className="debtors-tracked__cards">
          {selectedList.map((it) => (
            <DebtorCard key={it.id} item={it} onClick={onOpenItem} />
          ))}
        </div>
      )}

      {/* Mode: all (ตาราง + เพจ) */}
      {mode === 'all' && (
        <div className="card">
          <div className="d-flex align-items-center justify-content-end gap-2 p-2 border-bottom">
            <select
              className="form-select form-select-sm"
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value)}
              style={{ width: 180 }}
              title={L.sortBy}
            >
              <option value="overdueAmount">{L.sortLabel.overdueAmount}</option>
              <option value="pendingAmount">{L.sortLabel.pendingAmount}</option>
              <option value="total">{L.sortLabel.total}</option>
              <option value="pendingCount">{L.sortLabel.pendingCount}</option>
              <option value="overdueCount">{L.sortLabel.overdueCount}</option>
              <option value="name">{L.sortLabel.name}</option>
            </select>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
              title={L.sortBy}
            >
              {sortDir === 'asc' ? L.sortDirAsc : L.sortDirDesc}
            </button>
          </div>
          <div className="debtors-tracked__table-wrapper debtors-tracked__table-wrapper--stacked">
            <table className="table table-sm table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ cursor: 'pointer' }} onClick={() => changeSort('name')}>
                    {L.customer} {sortKey === 'name' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </th>
                  <th className="text-end" style={{ cursor: 'pointer' }} onClick={() => changeSort('pendingAmount')}>
                    {L.pending} {sortKey === 'pendingAmount' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </th>
                  <th className="text-end" style={{ cursor: 'pointer' }} onClick={() => changeSort('pendingCount')}>
                    {L.pendingItems} {sortKey === 'pendingCount' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </th>
                  <th className="text-end" style={{ cursor: 'pointer' }} onClick={() => changeSort('overdueAmount')}>
                    {L.overdue} {sortKey === 'overdueAmount' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </th>
                  <th className="text-end" style={{ cursor: 'pointer' }} onClick={() => changeSort('overdueCount')}>
                    {L.overdueItems} {sortKey === 'overdueCount' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </th>
                  <th className="text-end" style={{ cursor: 'pointer' }} onClick={() => changeSort('total')}>
                    {L.total} {sortKey === 'total' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pagedAll.map((r) => {
                  const total = Number(r.pendingAmount || 0) + Number(r.overdueAmount || 0);
                  return (
                    <tr key={r.id}>
                      <td className="dt-name">{r.name}</td>
                      <td className="text-end dt-pending-amount" data-label={L.pending}>{fmtBaht(r.pendingAmount, L.currencySuffix, L.locale)}</td>
                      <td className="text-end dt-pending-count" data-label={L.pendingItems}>{(Number(r.pendingCount) || 0).toLocaleString(L.locale)}</td>
                      <td className="text-end dt-overdue-amount" data-label={L.overdue}>{fmtBaht(r.overdueAmount, L.currencySuffix, L.locale)}</td>
                      <td className="text-end dt-overdue-count" data-label={L.overdueItems}>{(Number(r.overdueCount) || 0).toLocaleString(L.locale)}</td>
                      <td className="text-end dt-total" data-label={L.total}>{fmtBaht(total, L.currencySuffix, L.locale)}</td>
                    </tr>
                  );
                })}
                {pagedAll.length === 0 && (
                  <tr><td colSpan={6} className="text-center text-muted py-4">{language === 'en' ? 'No data' : 'ไม่พบข้อมูล'}</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="d-flex align-items-center justify-content-between p-2">
            <div className="small text-muted">{L.totalItems(sortedAll.length)}</div>
            <div className="d-flex align-items-center gap-2">
              <select
                className="form-select form-select-sm"
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                style={{ width: 80 }}
                title={L.perPageTitle}
              >
                {[10, 12, 20, 30, 50, 100].map((n) => <option key={n} value={n}>{n}{L.perPage}</option>)}
              </select>
              <div className="btn-group">
                <button className="btn btn-sm btn-outline-secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>{L.prev}</button>
                <span className="btn btn-sm btn-light disabled">{L.pageXofY(page, totalPages)}</span>
                <button className="btn btn-sm btn-outline-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>{L.next}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal เลือกลูกค้า */}
      <DebtorsPicker
        show={showPicker}
        options={options}
        maxSelect={maxSelect}
        initialSelectedIds={selectedList.map((x) => x.id)}
        L={L}
        onClose={() => setShowPicker(false)}
        onConfirm={(ids) => {
          const picked = ids.map((id) => dataMap.get(id)).filter(Boolean).slice(0, maxSelect);
          // persist และแจ้ง parent
          try {
            const compact = picked.map((it) => ({
              id: it.id,
              name: it.name,
              pendingCount: Number(it.pendingCount) || 0,
              pendingAmount: Number(it.pendingAmount) || 0,
              overdueCount: Number(it.overdueCount) || 0,
              overdueAmount: Number(it.overdueAmount) || 0,
            }));
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ items: compact }));
          } catch { }
          onChange?.(picked);
          setSelectionVersion((v) => v + 1);
          setShowPicker(false);
        }}
      />
    </div>
  );
}
