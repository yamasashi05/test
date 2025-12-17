// src/Sme/DebtorsReportPage.js
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Spinner } from "react-bootstrap";
import "./DebtorReportPage.css";

const thisYear = new Date().getFullYear();

// ✅ เลือกโหมดได้ตรงนี้
// true  = ใช้ mock ตลอด (ไม่ยิง backend)
// false = ลองยิง backend ก่อน ถ้า error/404 จะ fallback เป็น mock
const USE_MOCK = false;

const langG = {
    th: {
        debtorReportTitle: "รายงานลูกหนี้",
        debtorReportSubtitle: "สรุปยอดค้างชำระ แยกช่วงอายุหนี้ และรายละเอียดลูกหนี้",
        readOnly: "อ่านอย่างเดียว",

        filterYear: "ปี",
        filterMonth: "เดือน",
        filterStatus: "สถานะ",
        filterSearch: "ค้นหา",
        allYear: "ทั้งปี",

        statusAll: "ทั้งหมด",
        statusCurrent: "ยังไม่ครบกำหนด",
        statusOverdue: "เกินกำหนด",
        statusPartial: "ชำระบางส่วน",
        statusPaid: "ชำระแล้ว",

        searchPlaceholder: "ชื่อลูกค้า / เลขที่ใบแจ้งหนี้",
        refresh: "รีเฟรช",
        exportCsv: "ส่งออก CSV",

        kpiOutstanding: "ยอดคงค้าง",
        kpiOverdue: "ยอดเกินกำหนด",
        kpiOutstandingInvoices: "จำนวนใบค้างชำระ",
        kpiDebtors: "จำนวนลูกหนี้",
        baht: "บาท",

        agingTitle: "อายุหนี้ (วันเกินกำหนด)",

        tableNo: "#",
        tableCustomer: "ลูกค้า",
        tableInvoice: "ใบแจ้งหนี้",
        tableInvoiceDate: "วันที่ออกใบแจ้งหนี้",
        tableDueDate: "วันครบกำหนด",
        tableDPD: "เกินกำหนด (วัน)",
        tableTotal: "ยอดรวม",
        tablePaid: "ชำระแล้ว",
        tableOutstanding: "คงค้าง",
        tableStatus: "สถานะ",

        noDataFound: "ไม่พบข้อมูล",
        loading: "กำลังโหลด...",

        paginationPrev: "ก่อนหน้า",
        paginationNext: "ถัดไป",
        pageLabel: "หน้า",

        hintMock: "(Mock mode)",
        hintFallback: "(Auto fallback to mock if API missing)",
    },
    en: {
        debtorReportTitle: "Debtor Report",
        debtorReportSubtitle: "Outstanding, aging buckets, and debtor details",
        readOnly: "Read-only",

        filterYear: "Year",
        filterMonth: "Month",
        filterStatus: "Status",
        filterSearch: "Search",
        allYear: "All year",

        statusAll: "All",
        statusCurrent: "Current",
        statusOverdue: "Overdue",
        statusPartial: "Partial",
        statusPaid: "Paid",

        searchPlaceholder: "Customer / Invoice no.",
        refresh: "Refresh",
        exportCsv: "Export CSV",

        kpiOutstanding: "Outstanding",
        kpiOverdue: "Overdue",
        kpiOutstandingInvoices: "Outstanding invoices",
        kpiDebtors: "Debtors",
        baht: "Baht",

        agingTitle: "Aging (days past due)",

        tableNo: "#",
        tableCustomer: "Customer",
        tableInvoice: "Invoice",
        tableInvoiceDate: "Invoice date",
        tableDueDate: "Due date",
        tableDPD: "DPD",
        tableTotal: "Total",
        tablePaid: "Paid",
        tableOutstanding: "Outstanding",
        tableStatus: "Status",

        noDataFound: "No data found",
        loading: "Loading...",

        paginationPrev: "Prev",
        paginationNext: "Next",
        pageLabel: "Page",

        hintMock: "(Mock mode)",
        hintFallback: "(Auto fallback to mock if API missing)",
    },
};

const MOCK_DEBTORS = [
    {
        id: 1,
        customer_name: "บริษัท เอ บิสซิเนส จำกัด",
        invoice_ref: "INV-2025-0001",
        invoice_date: `${thisYear}-01-10`,
        due_date: `${thisYear}-01-25`,
        total: 25000,
        paid_amount: 0,
    },
    {
        id: 2,
        customer_name: "หจก. บี เทรดดิ้ง",
        invoice_ref: "INV-2025-0002",
        invoice_date: `${thisYear}-02-02`,
        due_date: `${thisYear}-02-20`,
        total: 18000,
        paid_amount: 5000,
    },
    {
        id: 3,
        customer_name: "บริษัท ซี ซัพพลาย จำกัด",
        invoice_ref: "INV-2025-0003",
        invoice_date: `${thisYear}-03-15`,
        due_date: `${thisYear}-04-15`,
        total: 52000,
        paid_amount: 52000,
    },
    {
        id: 4,
        customer_name: "ร้าน ดี มาร์ท",
        invoice_ref: "INV-2025-0004",
        invoice_date: `${thisYear}-05-01`,
        due_date: `${thisYear}-05-10`,
        total: 9900,
        paid_amount: 0,
    },
];

const getMonthFromDate = (v) => {
    if (!v) return null;
    const m = String(v).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (!m) return null;
    const mm = Number(m[2]);
    return Number.isFinite(mm) ? mm : null;
};

const daysDiff = (a, b) => {
    const A = a ? new Date(a) : null;
    const B = b ? new Date(b) : null;
    if (!A || !B || isNaN(A) || isNaN(B)) return null;
    const ms = A.getTime() - B.getTime();
    return Math.floor(ms / (1000 * 60 * 60 * 24));
};

const fmtMoney = (n, locale = "th-TH") =>
    Number(n || 0).toLocaleString(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const fmtInt = (n, locale = "th-TH") => Number(n || 0).toLocaleString(locale);

const toCsv = (rows) => {
    const headers = [
        "customer_name",
        "invoice_ref",
        "invoice_date",
        "due_date",
        "days_past_due",
        "invoice_total",
        "paid_amount",
        "outstanding_amount",
        "status",
    ];
    const escape = (v) => {
        const s = String(v ?? "");
        if (s.includes('"') || s.includes(",") || s.includes("\n"))
            return `"${s.replace(/"/g, '""')}"`;
        return s;
    };
    const lines = [
        headers.join(","),
        ...rows.map((r) => headers.map((h) => escape(r[h])).join(",")),
    ];
    return lines.join("\n");
};

export default function DebtorsReportPage({
    companyId,
    teamId,
    hideNavbar = true,
    readOnly = true,
}) {
    // ✅ language + t() เหมือน Intern style
    const [language, setLanguage] = useState(
        (localStorage.getItem("language") || "th").toLowerCase().startsWith("en")
            ? "en"
            : "th"
    );

    useEffect(() => {
        const onLangEvt = (e) => {
            const next = (e.detail || localStorage.getItem("language") || "th")
                .toLowerCase()
                .startsWith("en")
                ? "en"
                : "th";
            setLanguage(next);
        };
        const onStorage = (e) => {
            if (e.key === "language") {
                const next = (e.newValue || "th").toLowerCase().startsWith("en")
                    ? "en"
                    : "th";
                setLanguage(next);
            }
        };
        window.addEventListener("language-changed", onLangEvt);
        window.addEventListener("storage", onStorage);
        return () => {
            window.removeEventListener("language-changed", onLangEvt);
            window.removeEventListener("storage", onStorage);
        };
    }, []);

    const t = (k) => langG[language]?.[k] ?? k;

    const token = localStorage.getItem("token");
    const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

    const locale = language === "en" ? "en-US" : "th-TH";
    const reportsBase = `${process.env.REACT_APP_API_URL}/api/dashboardsme`;

    // filters
    const [year, setYear] = useState(thisYear);
    const [month, setMonth] = useState(0);
    const [status, setStatus] = useState("all");
    const [q, setQ] = useState("");

    // paging
    const [page, setPage] = useState(1);
    const pageSize = 25;

    // data
    const [loading, setLoading] = useState(true);
    const [rows, setRows] = useState([]);

    const computeSummaryFromRows = (rs) => {
        const outstanding_total = rs.reduce((s, r) => s + Number(r.outstanding_amount || 0), 0);

        const overdue_total = rs.reduce((s, r) => {
            const dpd = Number(r.days_past_due || 0);
            return s + (dpd > 0 ? Number(r.outstanding_amount || 0) : 0);
        }, 0);

        const invoices_count = rs.filter((r) => Number(r.outstanding_amount || 0) > 0).length;

        const custSet = new Set(
            rs
                .filter((r) => Number(r.outstanding_amount || 0) > 0)
                .map((r) => String(r.customer_name || ""))
        );

        const aging = { d0_30: 0, d31_60: 0, d61_90: 0, d90p: 0 };
        rs.forEach((r) => {
            const amt = Number(r.outstanding_amount || 0);
            if (amt <= 0) return;
            const dpd = Number(r.days_past_due || 0);
            if (dpd <= 30) aging.d0_30 += amt;
            else if (dpd <= 60) aging.d31_60 += amt;
            else if (dpd <= 90) aging.d61_90 += amt;
            else aging.d90p += amt;
        });

        return {
            outstanding_total,
            overdue_total,
            invoices_count,
            customers_count: custSet.size,
            aging,
        };
    };

    const computedRows = useMemo(() => {
        const now = new Date();

        const normalized = (rows || []).map((r) => {
            const invoiceTotal = Number(r.total ?? r.invoice_total ?? r.total_amount ?? 0);
            const paid = Number(r.paid_amount ?? 0);
            const outstanding = Math.max(0, invoiceTotal - paid);

            const due = r.due_date || r.invoice_due_date;
            const invDate = r.invoice_date || r.date;

            const dpd = due ? daysDiff(now, due) : null;

            const statusAuto =
                outstanding <= 0 ? "paid" : paid > 0 ? "partial" : dpd != null && dpd > 0 ? "overdue" : "current";

            return {
                customer_name: r.customer_name || r.customer || "-",
                invoice_ref: r.invoice_ref || r.invoice_no || r.invoice_id || `#${r.id ?? ""}`,
                invoice_date: invDate || "",
                due_date: due || "",
                days_past_due: dpd == null ? "" : dpd,
                invoice_total: invoiceTotal,
                paid_amount: paid,
                outstanding_amount: outstanding,
                status: r.status || statusAuto,
            };
        });

        const monthFiltered = month
            ? normalized.filter((r) => {
                const m = getMonthFromDate(r.invoice_date);
                return m == null ? true : Number(m) === Number(month);
            })
            : normalized;

        const statusFiltered = status === "all" ? monthFiltered : monthFiltered.filter((r) => r.status === status);

        const qq = q.trim().toLowerCase();
        const queryFiltered = !qq
            ? statusFiltered
            : statusFiltered.filter((r) => {
                return (
                    String(r.customer_name || "").toLowerCase().includes(qq) ||
                    String(r.invoice_ref || "").toLowerCase().includes(qq)
                );
            });

        return queryFiltered;
    }, [rows, month, status, q]);

    const pagedRows = useMemo(() => {
        const start = (page - 1) * pageSize;
        return computedRows.slice(start, start + pageSize);
    }, [computedRows, page]);

    const totalPages = Math.max(1, Math.ceil((computedRows.length || 0) / pageSize));
    const kpi = useMemo(() => computeSummaryFromRows(computedRows), [computedRows]);

    const fetchData = async () => {
        setLoading(true);
        try {
            if (USE_MOCK) {
                setRows(MOCK_DEBTORS);
                setPage(1);
                return;
            }

            if (!token) {
                setRows(MOCK_DEBTORS);
                setPage(1);
                return;
            }

            const params = { year };
            if (companyId) params.company_id = companyId;
            if (teamId) params.team_id = teamId;

            const listRes = await axios.get(`${reportsBase}/debtors`, {
                params,
                ...authHeaders,
            });

            setRows(Array.isArray(listRes.data) ? listRes.data : []);
            setPage(1);
        } catch (err) {
            console.warn("DebtorsReportPage: API not available, using MOCK data.", err);
            setRows(MOCK_DEBTORS);
            setPage(1);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [companyId, teamId, year]);

    useEffect(() => setPage(1), [month, status, q]);

    const onExportCsv = () => {
        const csv = toCsv(
            computedRows.map((r) => ({
                customer_name: r.customer_name,
                invoice_ref: r.invoice_ref,
                invoice_date: r.invoice_date,
                due_date: r.due_date,
                days_past_due: r.days_past_due,
                invoice_total: r.invoice_total,
                paid_amount: r.paid_amount,
                outstanding_amount: r.outstanding_amount,
                status: r.status,
            }))
        );

        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `debtors_${year}${month ? `_${month}` : ""}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    if (loading) {
        return (
            <div className="debtor-report debtor-report--loading">
                <Spinner animation="border" />
                <p className="debtor-report__loading-text">{t("loading")}</p>
            </div>
        );
    }

    return (
        <div className="debtor-report">
            <div className="debtor-report__header">
                <div>
                    <h2 className="debtor-report__title">{t("debtorReportTitle")}</h2>
                    <p className="debtor-report__subtitle">
                        {t("debtorReportSubtitle")}{" "}
                        <span className="debtor-report__hint">{USE_MOCK ? t("hintMock") : t("hintFallback")}</span>
                    </p>
                </div>
                {readOnly && <span className="debtor-report__badge">{t("readOnly")}</span>}
            </div>

            {/* Filters */}
            <section className="dashboard-card debtor-report__card">
                <div className="debtor-report__filters">
                    <label className="debtor-report__field">
                        <span className="debtor-report__label">{t("filterYear")}</span>
                        <select className="debtor-report__control" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                            {[thisYear, thisYear - 1, thisYear - 2].map((y) => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="debtor-report__field">
                        <span className="debtor-report__label">{t("filterMonth")}</span>
                        <select className="debtor-report__control" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
                            <option value={0}>{t("allYear")}</option>
                            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                                <option key={m} value={m}>
                                    {m}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="debtor-report__field">
                        <span className="debtor-report__label">{t("filterStatus")}</span>
                        <select className="debtor-report__control" value={status} onChange={(e) => setStatus(e.target.value)}>
                            <option value="all">{t("statusAll")}</option>
                            <option value="current">{t("statusCurrent")}</option>
                            <option value="overdue">{t("statusOverdue")}</option>
                            <option value="partial">{t("statusPartial")}</option>
                            <option value="paid">{t("statusPaid")}</option>
                        </select>
                    </label>

                    <label className="debtor-report__field debtor-report__field--grow">
                        <span className="debtor-report__label">{t("filterSearch")}</span>
                        <input
                            className="debtor-report__control"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder={t("searchPlaceholder")}
                        />
                    </label>

                    <div className="debtor-report__actions">
                        <button type="button" className="debtor-report__btn debtor-report__btn--ghost" onClick={fetchData}>
                            {t("refresh")}
                        </button>
                        <button type="button" className="debtor-report__btn debtor-report__btn--primary" onClick={onExportCsv}>
                            {t("exportCsv")}
                        </button>
                    </div>
                </div>
            </section>

            {/* KPI */}
            <section className="dashboard-card debtor-report__card">
                <div className="debtor-report__kpis">
                    <div className="debtor-report__kpi">
                        <div className="debtor-report__kpi-label">{t("kpiOutstanding")}</div>
                        <div className="debtor-report__kpi-value">
                            {fmtMoney(kpi.outstanding_total, locale)} <span>{t("baht")}</span>
                        </div>
                    </div>

                    <div className="debtor-report__kpi debtor-report__kpi--danger">
                        <div className="debtor-report__kpi-label">{t("kpiOverdue")}</div>
                        <div className="debtor-report__kpi-value">
                            {fmtMoney(kpi.overdue_total, locale)} <span>{t("baht")}</span>
                        </div>
                    </div>

                    <div className="debtor-report__kpi">
                        <div className="debtor-report__kpi-label">{t("kpiOutstandingInvoices")}</div>
                        <div className="debtor-report__kpi-value">{fmtInt(kpi.invoices_count, locale)}</div>
                    </div>

                    <div className="debtor-report__kpi">
                        <div className="debtor-report__kpi-label">{t("kpiDebtors")}</div>
                        <div className="debtor-report__kpi-value">{fmtInt(kpi.customers_count, locale)}</div>
                    </div>
                </div>

                <div className="debtor-report__aging">
                    <div className="debtor-report__aging-title">{t("agingTitle")}</div>
                    <div className="debtor-report__aging-grid">
                        <div className="debtor-report__aging-item">
                            <span>0–30</span>
                            <strong>{fmtMoney(kpi.aging.d0_30, locale)}</strong>
                        </div>
                        <div className="debtor-report__aging-item">
                            <span>31–60</span>
                            <strong>{fmtMoney(kpi.aging.d31_60, locale)}</strong>
                        </div>
                        <div className="debtor-report__aging-item">
                            <span>61–90</span>
                            <strong>{fmtMoney(kpi.aging.d61_90, locale)}</strong>
                        </div>
                        <div className="debtor-report__aging-item debtor-report__aging-item--danger">
                            <span>90+</span>
                            <strong>{fmtMoney(kpi.aging.d90p, locale)}</strong>
                        </div>
                    </div>
                </div>
            </section>

            {/* Table */}
            <section className="dashboard-card debtor-report__card">
                <div className="debtor-report__table-wrap">
                    <table className="debtor-report__table">
                        <thead>
                            <tr>
                                <th className="debtor-report__col--no">{t("tableNo")}</th>
                                <th>{t("tableCustomer")}</th>
                                <th>{t("tableInvoice")}</th>
                                <th>{t("tableInvoiceDate")}</th>
                                <th>{t("tableDueDate")}</th>
                                <th className="debtor-report__col--num">{t("tableDPD")}</th>
                                <th className="debtor-report__col--num">{t("tableTotal")}</th>
                                <th className="debtor-report__col--num">{t("tablePaid")}</th>
                                <th className="debtor-report__col--num">{t("tableOutstanding")}</th>
                                <th>{t("tableStatus")}</th>
                            </tr>
                        </thead>

                        <tbody>
                            {pagedRows.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="debtor-report__empty">
                                        {t("noDataFound")}
                                    </td>
                                </tr>
                            ) : (
                                pagedRows.map((r, idx) => (
                                    <tr key={`${r.invoice_ref}-${idx}`} className="debtor-report__row">
                                        <td className="debtor-report__col--no">{(page - 1) * pageSize + idx + 1}</td>
                                        <td className="debtor-report__customer">{r.customer_name}</td>
                                        <td className="debtor-report__invoice">{r.invoice_ref}</td>
                                        <td>{r.invoice_date || "-"}</td>
                                        <td>{r.due_date || "-"}</td>
                                        <td className="debtor-report__col--num">{r.days_past_due === "" ? "-" : r.days_past_due}</td>
                                        <td className="debtor-report__col--num">{fmtMoney(r.invoice_total, locale)}</td>
                                        <td className="debtor-report__col--num">{fmtMoney(r.paid_amount, locale)}</td>
                                        <td className="debtor-report__col--num debtor-report__outstanding">
                                            {fmtMoney(r.outstanding_amount, locale)}
                                        </td>
                                        <td>
                                            <span className={`debtor-report__status debtor-report__status--${r.status}`}>{r.status}</span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="debtor-report__pagination">
                    <button
                        type="button"
                        className="debtor-report__btn debtor-report__btn--ghost"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                        {t("paginationPrev")}
                    </button>

                    <span className="debtor-report__pageinfo">
                        {t("pageLabel")} {page} / {totalPages}
                    </span>

                    <button
                        type="button"
                        className="debtor-report__btn debtor-report__btn--ghost"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                        {t("paginationNext")}
                    </button>
                </div>
            </section>
        </div>
    );
}
