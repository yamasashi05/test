// src/Sme/DebtorsReportPage.js
import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { Spinner } from "react-bootstrap";
import * as XLSX from "xlsx";
import "./DebtorReportPage.css";

const thisYear = new Date().getFullYear();

// true  = ใช้ mock ตลอด
// false = ยิง backend ก่อน ถ้า error/404 จะ fallback mock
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
        exportCsv: "ส่งออก Excel",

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

        pageSizeLabel: "แสดงต่อหน้า",
        rowsUnit: "รายการ",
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
        exportCsv: "Export Excel",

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

        pageSizeLabel: "Rows per page",
        rowsUnit: "rows",
    },
};

const statusKeyMap = {
    current: "statusCurrent",
    overdue: "statusOverdue",
    partial: "statusPartial",
    paid: "statusPaid",
    all: "statusAll",
};

const statusLabel = (t, status) => t(statusKeyMap[status] || status);

const MOCK_DEBTORS = [
    {
        id: 1,
        customer_name: "บริษัท เอ บิสซิเนส จำกัด",
        invoice_ref: "INV-2025-0001",
        invoice_date: `${thisYear}-01-10`,
        due_date: `${thisYear}-01-25`,
        total: 25000,
        paid_amount: 0,
        invoice_status: "overdue",
    },
    {
        id: 2,
        customer_name: "หจก. บี เทรดดิ้ง",
        invoice_ref: "INV-2025-0002",
        invoice_date: `${thisYear}-02-02`,
        due_date: `${thisYear}-02-20`,
        total: 18000,
        paid_amount: 5000,
        invoice_status: "partial",
    },
    {
        id: 3,
        customer_name: "บริษัท ซี ซัพพลาย จำกัด",
        invoice_ref: "INV-2025-0003",
        invoice_date: `${thisYear}-03-15`,
        due_date: `${thisYear}-04-15`,
        total: 52000,
        paid_amount: 52000,
        invoice_status: "paid",
    },
    {
        id: 4,
        customer_name: "ร้าน ดี มาร์ท",
        invoice_ref: "INV-2025-0004",
        invoice_date: `${thisYear}-05-01`,
        due_date: `${thisYear}-05-10`,
        total: 9900,
        paid_amount: 0,
        invoice_status: "current",
    },
];

const months = [
    "ม.ค.",
    "ก.พ.",
    "มี.ค.",
    "เม.ย.",
    "พ.ค.",
    "มิ.ย.",
    "ก.ค.",
    "ส.ค.",
    "ก.ย.",
    "ต.ค.",
    "พ.ย.",
    "ธ.ค.",
];

const getMonthFromDate = (v) => {
    if (!v) return null;
    const d = new Date(v);
    if (!isNaN(d)) return d.getMonth() + 1;

    // fallback เผื่อบางเคสไม่ใช่ Date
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

const fmtInt = (n, locale = "th-TH") =>
    Number(n || 0).toLocaleString(locale);

// ใช้แสดงในตารางหน้าเว็บ
const fmtDate = (v, locale = "th-TH") => {
    if (!v) return "-";
    const d = new Date(v);
    if (isNaN(d)) return String(v);
    return d.toLocaleDateString(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    });
};

// ใช้สำหรับ export Excel: dd/MM/yyyy (ปี ค.ศ.)
const fmtDateCsv = (v) => {
    if (!v) return "";
    const d = new Date(v);
    if (isNaN(d)) return String(v);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
};

// กันหลายรูปแบบ response: res.data.data / res.data / []
const pickArray = (res) => {
    const a = res?.data?.data ?? res?.data ?? res;
    return Array.isArray(a) ? a : [];
};

/**
 * กรองไม่ให้เป็น Quotation / เอกสารอื่น
 */
const isInvoiceDoc = (row) => {
    const docType = String(row?.document_type || row?.type || "").toLowerCase();
    const invStatus = String(row?.invoice_status || row?.status || "").toLowerCase();
    const qStatus = String(row?.quotation_status || "").toLowerCase();

    const hasQuotationNo = Boolean(row?.quotation_no || row?.quotation_ref || row?.quotation_id);
    const hasInvoiceNo = Boolean(row?.invoice_ref || row?.invoice_no || row?.ref);

    if (docType) {
        if (docType === "quotation") return false;
        if (docType === "invoice") return true;
    }

    if (hasQuotationNo && !hasInvoiceNo) return false;
    if (qStatus && !invStatus) return false;
    if (invStatus === "quotation" || invStatus === "draft") return false;

    if (!hasInvoiceNo && !invStatus) return false;
    return true;
};

// normalize invoice_status เป็น paid/partial/current/overdue (fallback คำนวณได้)
const normalizeInvoiceStatus = (raw) => {
    const s = String(raw || "").trim().toLowerCase();
    if (!s) return "";

    if (s === "cancelled" || s === "canceled") return "cancelled";

    if (["paid", "settled", "completed", "done"].includes(s)) return "paid";
    if (["partial", "partially_paid", "partial_paid", "partialpaid"].includes(s))
        return "partial";

    if (["overdue", "late", "past_due", "pastdue"].includes(s)) return "overdue";
    if (["current"].includes(s)) return "current";

    if (["issued", "unpaid", "open", "active"].includes(s)) return ""; // fallback
    return "";
};

export default function DebtorsReportPage({
    companyId,
    teamId,
    hideNavbar = true,
    readOnly = true,
}) {
    // language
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
    const locale = language === "en" ? "en-US" : "th-TH";
    const apiBase = process.env.REACT_APP_API_URL;

    // resolve teamId สำหรับเคส /all/...
    const [resolvedTeamId, setResolvedTeamId] = useState(
        teamId || localStorage.getItem("team_id") || ""
    );

    useEffect(() => {
        if (teamId) setResolvedTeamId(teamId);
    }, [teamId]);

    useEffect(() => {
        const fetchMe = async () => {
            if (resolvedTeamId) return;
            if (!token || !apiBase) return;

            try {
                const res = await axios.get(`${apiBase}/api/me`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const tid = res.data?.team_id || res.data?.teamId;
                if (tid) {
                    setResolvedTeamId(String(tid));
                    localStorage.setItem("team_id", String(tid));
                }
            } catch (e) {
                console.warn(
                    "DebtorsReportPage: cannot resolve teamId from /api/me",
                    e
                );
            }
        };
        fetchMe();
    }, [token, apiBase, resolvedTeamId]);

    const resolvedCompanyId = companyId || "all";

    // filters
    const [year, setYear] = useState(thisYear);
    const [month, setMonth] = useState(0);
    const [status, setStatus] = useState("all");
    const [q, setQ] = useState("");

    // autocomplete
    const [isSuggestOpen, setIsSuggestOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const searchWrapRef = useRef(null);
    const searchInputRef = useRef(null);

    // paging
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    // data
    const [loading, setLoading] = useState(true);
    const [rows, setRows] = useState([]);

    // dropdown รายชื่อลูกค้า
    const customerSuggestions = useMemo(() => {
        const qq = q.trim().toLowerCase();
        const names = Array.from(
            new Set(
                (rows || [])
                    .map((r) => String(r.customer_name || "").trim())
                    .filter(Boolean)
            )
        );

        const isExactMatch = qq && names.some((n) => n.toLowerCase() === qq);
        const filtered =
            !qq || isExactMatch
                ? names
                : names.filter((n) => n.toLowerCase().includes(qq));

        return filtered.slice(0, 12);
    }, [rows, q]);

    const pickSuggestion = (name) => {
        setQ(name);
        setActiveIndex(-1);
        requestAnimationFrame(() => searchInputRef.current?.focus());
        setIsSuggestOpen(true);
    };

    const onSearchKeyDown = (e) => {
        if (!isSuggestOpen) return;

        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) =>
                Math.min(i + 1, customerSuggestions.length - 1)
            );
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === "Enter") {
            if (activeIndex >= 0 && customerSuggestions[activeIndex]) {
                e.preventDefault();
                pickSuggestion(customerSuggestions[activeIndex]);
            }
        } else if (e.key === "Escape") {
            setIsSuggestOpen(false);
            setActiveIndex(-1);
        }
    };

    // ปิด dropdown เมื่อคลิกนอก
    useEffect(() => {
        const onClickOutside = (e) => {
            if (!searchWrapRef.current) return;
            if (!searchWrapRef.current.contains(e.target)) {
                setIsSuggestOpen(false);
                setActiveIndex(-1);
            }
        };
        document.addEventListener("mousedown", onClickOutside);
        return () =>
            document.removeEventListener("mousedown", onClickOutside);
    }, []);

    // KPI summary
    const computeSummaryFromRows = (rs) => {
        const outstanding_total = rs.reduce(
            (s, r) => s + Number(r.outstanding_amount || 0),
            0
        );

        const overdue_total = rs.reduce((s, r) => {
            const dpd = Number(r.days_past_due || 0);
            return s + (dpd > 0 ? Number(r.outstanding_amount || 0) : 0);
        }, 0);

        const invoices_count = rs.filter(
            (r) => Number(r.outstanding_amount || 0) > 0
        ).length;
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

    // normalize rows
    const computedRows = useMemo(() => {
        const now = new Date();

        const normalized = (rows || []).map((r) => {
            const invoiceTotal = Number(
                r.total ?? r.invoice_total ?? r.total_amount ?? 0
            );
            const paid = Number(r.paid_amount ?? 0);
            const outstanding = Math.max(0, invoiceTotal - paid);

            const due = r.due_date || r.invoice_due_date;
            const invDate = r.invoice_date || r.date;

            const dpd = due ? daysDiff(now, due) : null;

            const statusAuto =
                outstanding <= 0
                    ? "paid"
                    : paid > 0
                        ? "partial"
                        : dpd != null && dpd > 0
                            ? "overdue"
                            : "current";

            const invStatusNorm = normalizeInvoiceStatus(r.invoice_status);
            const statusFinal =
                invStatusNorm && invStatusNorm !== "cancelled"
                    ? invStatusNorm
                    : statusAuto;

            return {
                customer_name: r.customer_name || r.customer || "-",
                invoice_ref:
                    r.invoice_ref || r.invoice_no || r.ref || `#${r.id ?? ""}`,
                invoice_date: invDate || "",
                due_date: due || "",
                days_past_due: dpd == null ? "" : dpd,
                invoice_total: invoiceTotal,
                paid_amount: paid,
                outstanding_amount: outstanding,
                status: statusFinal,
            };
        });

        const monthFiltered = month
            ? normalized.filter((r) => {
                const m = getMonthFromDate(r.invoice_date);
                return m == null ? true : Number(m) === Number(month);
            })
            : normalized;

        const statusFiltered =
            status === "all"
                ? monthFiltered
                : monthFiltered.filter((r) => r.status === status);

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
    }, [computedRows, page, pageSize]);

    const totalPages = Math.max(
        1,
        Math.ceil((computedRows.length || 0) / pageSize)
    );
    const kpi = useMemo(
        () => computeSummaryFromRows(computedRows),
        [computedRows]
    );

    // fetch invoices (เหมือน fetchQuotations)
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

            if (!apiBase) {
                console.warn("DebtorsReportPage: REACT_APP_API_URL is missing");
                setRows(MOCK_DEBTORS);
                setPage(1);
                return;
            }

            if (!resolvedTeamId || !resolvedCompanyId) {
                console.log("DebtorsReport missing ids:", {
                    resolvedCompanyId,
                    resolvedTeamId,
                });
                setRows([]);
                setPage(1);
                return;
            }

            const headers = { Authorization: `Bearer ${token}` };
            let allData = [];

            console.log("Debtors fetchData ids:", {
                resolvedCompanyId,
                resolvedTeamId,
                year,
            });

            if (resolvedCompanyId === "all") {
                const listRes = await axios.get(`${apiBase}/api/sme_company`, {
                    headers,
                });
                const companies = Array.isArray(listRes.data)
                    ? listRes.data
                    : [];

                for (const company of companies) {
                    const params = {
                        company_id: company.id,
                        team_id: resolvedTeamId,
                        limit: 500,
                    };
                    const res = await axios.get(`${apiBase}/api/invoices`, {
                        params,
                        headers,
                    });

                    const data = Array.isArray(res?.data?.data)
                        ? res.data.data
                        : Array.isArray(res?.data)
                            ? res.data
                            : [];

                    allData.push(...data);
                }
            } else {
                const params = {
                    company_id: resolvedCompanyId,
                    team_id: resolvedTeamId,
                    limit: 500,
                };
                const res = await axios.get(`${apiBase}/api/invoices`, {
                    params,
                    headers,
                });

                allData = Array.isArray(res?.data?.data)
                    ? res.data.data
                    : Array.isArray(res?.data)
                        ? res.data
                        : [];
            }

            // 1) invoice only
            let invoicesOnly = (allData || []).filter((row) =>
                isInvoiceDoc(row)
            );

            // 2) remove cancelled
            invoicesOnly = invoicesOnly.filter((row) => {
                const st = String(
                    row.invoice_status || row.status || ""
                ).toLowerCase();
                return st !== "cancelled" && st !== "canceled";
            });

            // 3) filter by year
            const yearFiltered = invoicesOnly.filter((inv) => {
                const d = inv.invoice_date || inv.date;
                if (!d) return true;
                const y = new Date(d).getFullYear();
                return Number.isFinite(y) ? y === Number(year) : true;
            });

            // 4) normalize
            const normalizedForDebtors = yearFiltered.map((inv) => ({
                id: inv.id,
                customer_name: inv.customer_name || inv.customer || "-",
                invoice_ref:
                    inv.invoice_ref ||
                    inv.invoice_no ||
                    inv.ref ||
                    `#${inv.id ?? ""}`,
                invoice_date: inv.invoice_date || inv.date || "",
                due_date: inv.due_date || inv.invoice_due_date || "",
                total: Number(
                    inv.total ?? inv.grand_total ?? inv.amount_total ?? 0
                ),
                paid_amount: Number(inv.paid_amount ?? inv.paid_total ?? 0),
                invoice_status: String(
                    inv.invoice_status || inv.status || ""
                ).toLowerCase(),
            }));

            console.log(
                "Debtors normalized:",
                normalizedForDebtors.length
            );

            setRows(normalizedForDebtors);
            setPage(1);
        } catch (err) {
            console.warn(
                "DebtorsReportPage: API not available, using MOCK data.",
                err
            );
            setRows(MOCK_DEBTORS);
            setPage(1);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resolvedCompanyId, resolvedTeamId, year]);

    useEffect(() => {
        setPage(1);
        if (!q.trim()) {
            setIsSuggestOpen(false);
            setActiveIndex(-1);
        }
    }, [month, status, q, pageSize]);

    // ✅ Export เป็นไฟล์ Excel (.xlsx) จากตารางหน้าปัจจุบัน
    const onExportCsv = () => {
        const data = pagedRows.map((r, idx) => ({
            ลำดับ: (page - 1) * pageSize + idx + 1,
            ลูกค้า: r.customer_name,
            ใบแจ้งหนี้: r.invoice_ref,
            "วันที่ออกใบแจ้งหนี้": fmtDateCsv(r.invoice_date),
            วันครบกำหนด: fmtDateCsv(r.due_date),
            "เกินกำหนด (วัน)": r.days_past_due === "" ? "" : r.days_past_due,
            ยอดรวม: r.invoice_total,
            ชำระแล้ว: r.paid_amount,
            คงค้าง: r.outstanding_amount,
            สถานะ: statusLabel(t, r.status),
        }));

        const ws = XLSX.utils.json_to_sheet(data, { origin: "A1" });

        // ตกแต่ง: กำหนดความกว้างคอลัมน์ให้โล่งอ่านง่าย
        ws["!cols"] = [
            { wch: 6 }, // ลำดับ
            { wch: 30 }, // ลูกค้า
            { wch: 18 }, // ใบแจ้งหนี้
            { wch: 20 }, // วันที่ออกใบแจ้งหนี้
            { wch: 20 }, // วันครบกำหนด
            { wch: 18 }, // เกินกำหนด (วัน)
            { wch: 18 }, // ยอดรวม
            { wch: 18 }, // ชำระแล้ว
            { wch: 18 }, // คงค้าง
            { wch: 16 }, // สถานะ
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Debtors");

        XLSX.writeFile(
            wb,
            `debtors_${year}${month ? `_${month}` : ""}_page_${page}.xlsx`
        );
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
                    </p>
                </div>
                {readOnly && (
                    <span className="debtor-report__badge">{t("readOnly")}</span>
                )}
            </div>

            {/* Filters */}
            <section className="dashboard-card debtor-report__card">
                <div className="debtor-report__filters">
                    <label className="debtor-report__field">
                        <span className="debtor-report__label">{t("filterYear")}</span>
                        <select
                            className="debtor-report__control"
                            value={year}
                            onChange={(e) => setYear(Number(e.target.value))}
                        >
                            {[thisYear, thisYear - 1, thisYear - 2].map((y) => (
                                <option key={y} value={y}>
                                    {y}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="debtor-report__field">
                        <span className="debtor-report__label">{t("filterMonth")}</span>
                        <select
                            className="debtor-report__control"
                            value={month}
                            onChange={(e) => setMonth(Number(e.target.value))}
                        >
                            <option value={0}>{t("allYear")}</option>
                            {months.map((label, index) => (
                                <option key={index + 1} value={index + 1}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="debtor-report__field">
                        <span className="debtor-report__label">{t("filterStatus")}</span>
                        <select
                            className="debtor-report__control"
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                        >
                            <option value="all">{t("statusAll")}</option>
                            <option value="current">{t("statusCurrent")}</option>
                            <option value="overdue">{t("statusOverdue")}</option>
                            <option value="partial">{t("statusPartial")}</option>
                            <option value="paid">{t("statusPaid")}</option>
                        </select>
                    </label>

                    <label
                        className="debtor-report__field debtor-report__field--grow"
                        ref={searchWrapRef}
                    >
                        <span className="debtor-report__label">{t("filterSearch")}</span>

                        <div className="debtor-report__autocomplete">
                            <input
                                ref={searchInputRef}
                                className="debtor-report__control debtor-report__autocomplete-input"
                                value={q}
                                onChange={(e) => {
                                    setQ(e.target.value);
                                    setIsSuggestOpen(true);
                                    setActiveIndex(-1);
                                }}
                                onFocus={() => {
                                    setIsSuggestOpen(true);
                                    setActiveIndex(-1);
                                }}
                                onKeyDown={onSearchKeyDown}
                                placeholder={t("searchPlaceholder")}
                                autoComplete="off"
                            />

                            {isSuggestOpen && customerSuggestions.length > 0 && (
                                <div className="debtor-report__autocomplete-menu">
                                    {customerSuggestions.map((name, idx) => (
                                        <button
                                            key={`${name}-${idx}`}
                                            type="button"
                                            className={`debtor-report__autocomplete-item ${idx === activeIndex ? "is-active" : ""
                                                }`}
                                            onMouseDown={(e) => e.preventDefault()}
                                            onMouseEnter={() => setActiveIndex(idx)}
                                            onClick={() => pickSuggestion(name)}
                                        >
                                            {name}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </label>

                    <div className="debtor-report__actions">
                        <button
                            type="button"
                            className="debtor-report__btn debtor-report__btn--ghost"
                            onClick={fetchData}
                        >
                            {t("refresh")}
                        </button>

                        <button
                            type="button"
                            className="debtor-report__btn debtor-report__btn--primary"
                            onClick={onExportCsv}
                        >
                            {t("exportCsv")}
                        </button>
                    </div>
                </div>
            </section>

            {/* KPI */}
            <section className="dashboard-card debtor-report__card">
                <div className="debtor-report__kpis">
                    <div className="debtor-report__kpi">
                        <div className="debtor-report__kpi-label">
                            {t("kpiOutstanding")}
                        </div>
                        <div className="debtor-report__kpi-value">
                            {fmtMoney(kpi.outstanding_total, locale)}{" "}
                            <span>{t("baht")}</span>
                        </div>
                    </div>

                    <div className="debtor-report__kpi debtor-report__kpi--danger">
                        <div className="debtor-report__kpi-label">
                            {t("kpiOverdue")}
                        </div>
                        <div className="debtor-report__kpi-value">
                            {fmtMoney(kpi.overdue_total, locale)}{" "}
                            <span>{t("baht")}</span>
                        </div>
                    </div>

                    <div className="debtor-report__kpi">
                        <div className="debtor-report__kpi-label">
                            {t("kpiOutstandingInvoices")}
                        </div>
                        <div className="debtor-report__kpi-value">
                            {fmtInt(kpi.invoices_count, locale)}
                        </div>
                    </div>

                    <div className="debtor-report__kpi">
                        <div className="debtor-report__kpi-label">
                            {t("kpiDebtors")}
                        </div>
                        <div className="debtor-report__kpi-value">
                            {fmtInt(kpi.customers_count, locale)}
                        </div>
                    </div>
                </div>

                <div className="debtor-report__aging">
                    <div className="debtor-report__aging-title">
                        {t("agingTitle")}
                    </div>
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
                                <th className="debtor-report__col--no">
                                    {t("tableNo")}
                                </th>
                                <th>{t("tableCustomer")}</th>
                                <th>{t("tableInvoice")}</th>
                                <th>{t("tableInvoiceDate")}</th>
                                <th>{t("tableDueDate")}</th>
                                <th className="debtor-report__col--num">
                                    {t("tableDPD")}
                                </th>
                                <th className="debtor-report__col--num">
                                    {t("tableTotal")}
                                </th>
                                <th className="debtor-report__col--num">
                                    {t("tablePaid")}
                                </th>
                                <th className="debtor-report__col--num">
                                    {t("tableOutstanding")}
                                </th>
                                <th>{t("tableStatus")}</th>
                            </tr>
                        </thead>

                        <tbody>
                            {pagedRows.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={10}
                                        className="debtor-report__empty"
                                    >
                                        {t("noDataFound")}
                                    </td>
                                </tr>
                            ) : (
                                pagedRows.map((r, idx) => (
                                    <tr
                                        key={`${r.invoice_ref}-${idx}`}
                                        className="debtor-report__row"
                                    >
                                        <td className="debtor-report__col--no">
                                            {(page - 1) * pageSize + idx + 1}
                                        </td>
                                        <td className="debtor-report__customer">
                                            {r.customer_name}
                                        </td>
                                        <td className="debtor-report__invoice">
                                            {r.invoice_ref}
                                        </td>
                                        <td>{fmtDate(r.invoice_date, locale)}</td>
                                        <td>{fmtDate(r.due_date, locale)}</td>
                                        <td className="debtor-report__col--num">
                                            {r.days_past_due === "" ? "-" : r.days_past_due}
                                        </td>
                                        <td className="debtor-report__col--num">
                                            {fmtMoney(r.invoice_total, locale)}
                                        </td>
                                        <td className="debtor-report__col--num">
                                            {fmtMoney(r.paid_amount, locale)}
                                        </td>
                                        <td className="debtor-report__col--num debtor-report__outstanding">
                                            {fmtMoney(
                                                r.outstanding_amount,
                                                locale
                                            )}
                                        </td>
                                        <td>
                                            <span
                                                className={`debtor-report__status debtor-report__status--${r.status}`}
                                            >
                                                {statusLabel(t, r.status)}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="debtor-report__pagination debtor-report__pagination--right">
                    <div className="debtor-report__pagination-right">
                        <label className="debtor-report__pagesize">
                            <span className="debtor-report__pagesize-label">
                                {t("pageSizeLabel")}
                            </span>
                            <select
                                className="debtor-report__control debtor-report__control--pagesize"
                                value={pageSize}
                                onChange={(e) =>
                                    setPageSize(Number(e.target.value))
                                }
                            >
                                {[10, 20, 30, 40, 50].map((n) => (
                                    <option key={n} value={n}>
                                        {n} {t("rowsUnit")}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <button
                            type="button"
                            className="debtor-report__btn debtor-report__btn--ghost"
                            disabled={page <= 1}
                            onClick={() =>
                                setPage((p) => Math.max(1, p - 1))
                            }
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
                            onClick={() =>
                                setPage((p) =>
                                    Math.min(totalPages, p + 1)
                                )
                            }
                        >
                            {t("paginationNext")}
                        </button>
                    </div>
                </div>
            </section>
        </div>
    );
}
