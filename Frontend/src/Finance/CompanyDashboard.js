// src/Sme/CompanyDashboard.js

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import io from "socket.io-client";
import { Container, Spinner } from "react-bootstrap";

import NavbarWithSidebar from "./NavbarWithSidebar";
import QuotationPage from "./QuotationPage";
import InvoicePage from "./InvoicePage";
import ReceiptPage from "./ReceiptPage";
import CreditNotePage from "./CreditNotePage";
import CustomersPage from "./CustomersPage";
import Graph from "./DashboardGraph";
import PChart from "./PieChart";
import DebtorsTracked from "./DebtorsTracked";
import "./CompanyDashboard.css";

const socket = io(process.env.REACT_APP_API_URL);

const createEmptySummary = () => ({
  sales_today: 0,
  sales_month: 0,
  sales_year: 0,
  net_income: 0,
  total_expense: 0,
  company_name: "",
});

// i18n (EN/TH) driven by Sidebar's language button via localStorage/events
const translations = {
  th: {
    months: ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."],
    baht: "บาท",
    items: "รายการ",
    noDataForPeriod: "ยังไม่มีข้อมูล",
    loadingCompany: "กำลังโหลดข้อมูลบริษัท...",
    error: "ผิดพลาด",
    companyLoadFailed: "โหลดข้อมูลบริษัทไม่สำเร็จ",
    teamOverview: "ภาพรวมทีม",
    teamOverviewSub: "เจาะลึกผลงานของทีมและลำดับงานที่ต้องติดตาม",
    allOverview: "ภาพรวมทั้งหมด",
    allOverviewSub: "ดูภาพรวมการขายทุกทีมพร้อมรายการยอดนิยม",
    viewDashboard: "แดชบอร์ด",
    viewTable: "ตาราง",
    yearLabel: "ปี",
    monthLabel: "เดือน",
    allYear: "ทั้งปี",
    pleaseSelectTeam: "กรุณาเลือกทีม",
    loading: "กำลังโหลดข้อมูล...",
    summaryTitle: "สรุปยอดรวม",
    graphTitle: "กราฟภาพรวมการขาย",
    documentsTitle: "เอกสารที่ออก",
    documentsSubtitle: "สถานะโดยละเอียดตามประเภทเอกสาร",
    type: "ประเภท",
    quotation: "ใบเสนอราคา",
    invoice: "ใบแจ้งหนี้",
    receipt: "ใบเสร็จ",
    creditnote: "ใบลดหนี้",
    companySelectPlaceholder: "กรุณาเลือกบริษัท",
    companySubtitle: "ภาพรวมการขายและเอกสารสำคัญของบริษัทในที่เดียว",
    noCompanies: "ไม่มีบริษัทให้แสดง",
    tabQuotation: "ใบเสนอราคา",
    tabInvoice: "แจ้งหนี้",
    tabReceipt: "ใบเสร็จรับเงิน",
    tabCreditNote: "ใบลดหนี้",
    tabCustomer: "ลูกค้า",
    kpiQuotation: "ใบเสนอราคา",
    kpiInvoice: "ใบแจ้งหนี้",
    kpiReceipt: "ใบเสร็จ",
    yearWord: "ปี",
    panel_quotation_all: "ใบเสนอราคาที่ออก",
    panel_quotation_wait: "รอลูกค้าตอบรับ",
    panel_quotation_accepted: "ลูกค้ายอมรับแล้ว",
    panel_quotation_done: "ออกเอกสารต่อครบแล้ว",
    panel_quotation_expired: "พ้นกำหนด",
    panel_invoice_all: "ใบแจ้งหนี้ที่ออก",
    panel_invoice_paid: "ใบแจ้งหนี้ที่รับชำระแล้ว",
    panel_invoice_wait: "ใบแจ้งหนี้ที่รอรับชำระ",
    panel_invoice_overdue: "ใบแจ้งหนี้ที่พ้นกำหนดชำระ",
    panel_receipt_no: "ใบแจ้งหนี้ที่ยังไม่ออกใบเสร็จ",
    panel_receipt_all: "ใบเสร็จที่ออก",
    panel_credit_all: "ใบลดหนี้ทั้งหมด",
  },
  en: {
    months: ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    baht: "Baht",
    items: "items",
    noDataForPeriod: "No data found",
    loadingCompany: "Loading company data...",
    error: "Error",
    companyLoadFailed: "Failed to load company data",
    teamOverview: "Team overview",
    teamOverviewSub: "Deep dive into team performance and follow-ups",
    viewDashboard: "Dashboard",
    viewTable: "Revenue",
    allOverview: "Overall overview",
    allOverviewSub: "See overall sales across teams with top lists",
    yearLabel: "Year",
    monthLabel: "Month",
    allYear: "All year",
    pleaseSelectTeam: "Please select a team",
    loading: "Loading...",
    summaryTitle: "Summary totals",
    graphTitle: "Sales overview graph",
    documentsTitle: "Issued documents",
    documentsSubtitle: "Detailed status by document type",
    type: "Type",
    quotation: "Quotation",
    invoice: "Invoice",
    receipt: "Receipt",
    creditnote: "Credit note",
    companySelectPlaceholder: "Please select a company",
    companySubtitle: "Sales overview and key documents in one place",
    noCompanies: "No companies to show",
    tabQuotation: "Quotation",
    tabInvoice: "Invoice",
    tabReceipt: "Receipt",
    tabCreditNote: "Credit note",
    tabCustomer: "Customers",
    kpiQuotation: "Quotations",
    kpiInvoice: "Invoices",
    kpiReceipt: "Receipts",
    yearWord: "Year",
    panel_quotation_all: "Quotations issued",
    panel_quotation_wait: "Waiting for customer acceptance",
    panel_quotation_accepted: "Accepted by customer",
    panel_quotation_done: "Follow-up documents completed",
    panel_quotation_expired: "Expired",
    panel_invoice_all: "Invoices issued",
    panel_invoice_paid: "Invoices paid",
    panel_invoice_wait: "Invoices awaiting payment",
    panel_invoice_overdue: "Overdue invoices",
    panel_receipt_no: "Invoices without receipt yet",
    panel_receipt_all: "Receipts issued",
    panel_credit_all: "All credit notes",
  },
};
const getInitialLang = () => {
  const raw =
    localStorage.getItem("language") ||
    localStorage.getItem("lang") ||
    localStorage.getItem("i18nextLng") ||
    "th";
  const v = String(raw).toLowerCase();
  if (v.startsWith("en")) return "en";
  if (v.startsWith("th")) return "th";
  return "th";
};

// Adjusted components to accept localized labels
const DashboardSummaryCard = ({ tone, icon, label, value, helper, currencyLabel }) => (
  <article className={`dashboard-summary__card dashboard-summary__card--${tone}`}>
    <div className="dashboard-summary__icon">
      <i className={`bi ${icon}`} />
    </div>
    <div className="dashboard-summary__content">
      <span className="dashboard-summary__label">{label}</span>
      <strong className="dashboard-summary__value">{value} {currencyLabel}</strong>
      <span className="dashboard-summary__helper">{helper}</span>
    </div>
  </article>
);

const DashboardSummary = ({ cards }) => (
  <section className="dashboard-summary">
    {cards.map((card) => (
      <DashboardSummaryCard key={card.key} {...card} />
    ))}
  </section>
);

const DashboardSelect = ({ label, value, onChange, children }) => (
  <label className="dashboard-select">
    <span>{label}</span>
    <select value={value} onChange={onChange}>{children}</select>
  </label>
);

const DashboardCard = ({ className = "", title, subtitle, actions, children }) => (
  <div className={`dashboard-card ${className}`.trim()}>
    {(title || subtitle || actions) && (
      <div
        className={`dashboard-card__header ${
          actions ? "dashboard-card__header--with-actions" : ""
        }`.trim()}
      >
        <div>
          {title && <h3 className="dashboard-card__title">{title}</h3>}
          {subtitle && <p className="dashboard-card__subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="dashboard-card__actions">{actions}</div>}
      </div>
    )}
    <div className="dashboard-card__body">{children}</div>
  </div>
);

// Add currency/item labels to KPI component
const DashboardKpis = ({ items, currencyLabel, itemCountLabel }) => (
  <div className="dashboard-kpis">
    {items.map((item) => (
      <div key={item.key} className="dashboard-kpis__item">
        <div className="dashboard-kpis__icon">
          <i className={item.icon} />
        </div>
        <div className="dashboard-kpis__meta">
          <span className="dashboard-kpis__label">{item.title}</span>
          <strong className="dashboard-kpis__value">{item.amount} {currencyLabel}</strong>
          <span className="dashboard-kpis__count">{item.count} {itemCountLabel}</span>
        </div>
      </div>
    ))}
  </div>
);

// Localize inner strings of the list
const DocumentPanelList = ({ items, totalCount, fmtMoney, fmtInt, emptyText, currencyLabel, itemsLabel }) => (
  <div className="document-panel__list">
    {items.length === 0 ? (
      <p className="document-panel__empty">{emptyText}</p>
    ) : (
      items.map((item) => {
        const progress = totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0;
        return (
          <div key={item.key} className="document-panel__item">
            <div className="document-panel__item-head">
              <span className="document-panel__item-label">{item.label}</span>
              <span className="document-panel__item-amount">{fmtMoney(item.amount)} {currencyLabel}</span>
            </div>
            <div className="document-panel__progress">
              <div
                className="document-panel__progress-bar"
                style={{ width: `${Math.min(progress, 100)}%` }}
              />
            </div>
            <div className="document-panel__item-foot">{fmtInt(item.count)} {itemsLabel}</div>
          </div>
        );
      })
    )}
  </div>
);

function CompanyDashboard() {
  const { companyId } = useParams();

  const [activeTab, setActiveTab] = useState("quotation");
  const [activeView, setActiveView] = useState("dashboard"); // toggles dashboard vs. table view
  const [loading, setLoading] = useState(true);

  // Team states
  const [user, setUser] = useState(null);
  const [selectedTeamId, setSelectedTeamId] = useState("");

  const token = localStorage.getItem("token");
  const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

  const reportsBase = `${process.env.REACT_APP_API_URL}/api/dashboardsme`;
  const thisYear = new Date().getFullYear();

  // Language state and helpers
  const [lang, setLang] = useState(getInitialLang());
  const t = (key) => (translations[lang] || translations.th)[key] ?? key;
  const tMonth = (m) => (translations[lang]?.months?.[m] || translations.th.months[m] || m);
  useEffect(() => {
    const onLanguageChange = () => setLang(getInitialLang());
    const onStorage = (e) => {
      if (e.key === "language" || e.key === "lang" || e.key === "i18nextLng") onLanguageChange();
    };
    window.addEventListener("languageChange", onLanguageChange);
    window.addEventListener("app:languageChange", onLanguageChange);
    window.addEventListener("languageChanged", onLanguageChange); // extra compatibility
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("languageChange", onLanguageChange);
      window.removeEventListener("app:languageChange", onLanguageChange);
      window.removeEventListener("languageChanged", onLanguageChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Shared states for both dashboards
  const [selectedYear, setSelectedYear] = useState(thisYear);
  const [selectedMonth, setSelectedMonth] = useState(0);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [receiptsMonthly, setReceiptsMonthly] = useState([]);
  const [summary, setSummary] = useState(createEmptySummary);

  // Team dashboard states
  const [teamKpis, setTeamKpis] = useState({
    quotations_count: 0,
    quotations_total: 0,
    invoices_count: 0,
    invoices_total: 0,
    receipts_count: 0,
    receipts_total: 0,
  });
  const [teamQNoInvArr, setTeamQNoInvArr] = useState([]);
  const [teamQInvArr, setTeamQInvArr] = useState([]);
  const [teamQExpiredArr, setTeamQExpiredArr] = useState([]);
  const [teamIPaidArr, setTeamIPaidArr] = useState([]);
  const [teamIUnpaidArr, setTeamIUnpaidArr] = useState([]);
  const [teamIOverdueArr, setTeamIOverdueArr] = useState([]);
  const [teamMonthly, setTeamMonthly] = useState([]);
  const [teamTops, setTeamTops] = useState({ products: [], customers: [], revenue: [] });
  const [teamReceiptsMonthly, setTeamReceiptsMonthly] = useState([]);

  // All dashboard states
  const [allKpis, setAllKpis] = useState({
    quotations_count: 0,
    quotations_total: 0,
    invoices_count: 0,
    invoices_total: 0,
    receipts_count: 0,
    receipts_total: 0,
  });
  const [allQNoInvArr, setAllQNoInvArr] = useState([]);
  const [allQInvArr, setAllQInvArr] = useState([]);
  const [allQExpiredArr, setAllQExpiredArr] = useState([]);
  const [allIPaidArr, setAllIPaidArr] = useState([]);
  const [allIUnpaidArr, setAllIUnpaidArr] = useState([]);
  const [allIOverdueArr, setAllIOverdueArr] = useState([]);
  const [allMonthly, setAllMonthly] = useState([]);
  const [allTops, setAllTops] = useState({ products: [], customers: [], revenue: [] });
  const [allReceiptsMonthly, setAllReceiptsMonthly] = useState([]);

  // Team doc category
  const [teamDocCategory, setTeamDocCategory] = useState("quotation");
  // All doc category
  const [allDocCategory, setAllDocCategory] = useState("quotation");

  // Detect when no real company is selected (e.g., path is '/:companyId/sme-dashboard')
  const invalidCompanyParam = !companyId || String(companyId).includes(":");

  // All-companies lightweight overview (hooks must be before any early returns)
  const [allOverviewLoading, setAllOverviewLoading] = useState(false);
  const [allOverview, setAllOverview] = useState({
    quotations: { count: 0, amount: 0 },
    invoices: { count: 0, amount: 0 },
    receipts: { count: 0, amount: 0 },
  });
  const [allCompaniesOverview, setAllCompaniesOverview] = useState([]); // per-company counts for no-selected view
  const [companyInvoiceSamples, setCompanyInvoiceSamples] = useState({});

  useEffect(() => {
    const run = async () => {
      if (!token) return;
      if (!invalidCompanyParam) return; // only when no company selected
      setAllOverviewLoading(true);
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const listRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company`, { headers });
        const companies = Array.isArray(listRes.data) ? listRes.data : [];
        let totalQCount = 0,
          totalQAmount = 0,
          totalICount = 0,
          totalIAmount = 0,
          totalRCount = 0,
          totalRAmount = 0;
        const perCompany = [];

        for (const company of companies) {
          const cid = company.id;
          try {
            const commonParams = { company_id: cid, limit: 500 };
            const [qNoInvRes, qInvRes, qExpiredRes, iSumRes, rSumRes] = await Promise.all([
              axios.get(`${reportsBase}/quotations/no-invoice`, { params: commonParams, headers }),
              axios.get(`${reportsBase}/quotations/invoiced`, { params: commonParams, headers }),
              axios.get(`${reportsBase}/quotations/expired`, { params: commonParams, headers }),
              axios.get(`${reportsBase}/invoices/summary`, { params: { company_id: cid }, headers }),
              axios.get(`${reportsBase}/receipts/summary`, { params: { company_id: cid }, headers }),
            ]);

            const qRows = [
              ...(Array.isArray(qNoInvRes.data) ? qNoInvRes.data : []),
              ...(Array.isArray(qInvRes.data) ? qInvRes.data : []),
              ...(Array.isArray(qExpiredRes.data) ? qExpiredRes.data : []),
            ];
            const validQRows = qRows.filter((row) => row?.quotation_no);
            const companyQCount = validQRows.length;
            const companyQAmount = validQRows.reduce(
              (sum, row) => sum + Number(row.total ?? row.total_amount ?? row.subtotal ?? 0),
              0
            );

            const companyICount = Number(iSumRes.data?.count || 0);
            const companyIAmount = Number(iSumRes.data?.total_amount || 0);
            const companyRCount = Number(rSumRes.data?.count || 0);
            const companyRAmount = Number(rSumRes.data?.total_amount || 0);

            totalQCount += companyQCount;
            totalQAmount += companyQAmount;
            totalICount += companyICount;
            totalIAmount += companyIAmount;
            totalRCount += companyRCount;
            totalRAmount += companyRAmount;

            perCompany.push({
              id: cid,
              name: company.company_name || `Company ${cid}`,
              quotations_count: companyQCount,
              quotations_total: companyQAmount,
              invoices_count: companyICount,
              invoices_total: companyIAmount,
              receipts_count: companyRCount,
              receipts_total: companyRAmount,
            });
          } catch (err) {
            console.warn('Failed to load overview for company', cid, err);
          }
        }

        setAllOverview({
          quotations: { count: totalQCount, amount: totalQAmount },
          invoices: { count: totalICount, amount: totalIAmount },
          receipts: { count: totalRCount, amount: totalRAmount },
        });
        setAllCompaniesOverview(perCompany);
      } finally {
        setAllOverviewLoading(false);
      }
    };
    run();
  }, [invalidCompanyParam, token]);

  useEffect(() => {
    if (!invalidCompanyParam) {
      setCompanyInvoiceSamples({});
      return;
    }
    if (!token) return;
    if (!allCompaniesOverview.length) return;
    setCompanyInvoiceSamples({});
    let active = true;

    const fetchSamples = async () => {
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const previewCompanies = allCompaniesOverview.slice(0, 6);
        const results = await Promise.all(
          previewCompanies.map(async (company) => {
            const params = { company_id: company.id, year: selectedYear };
            const [paidRes, unpaidRes] = await Promise.all([
              axios.get(`${reportsBase}/invoices/paid`, { params, headers }),
              axios.get(`${reportsBase}/invoices/unpaid`, { params, headers }),
            ]);
            return {
              id: company.id,
              paid: Array.isArray(paidRes.data) ? paidRes.data : [],
              unpaid: Array.isArray(unpaidRes.data) ? unpaidRes.data : [],
            };
          })
        );
        if (!active) return;
        const nextSamples = results.reduce((acc, item) => {
          acc[item.id] = { paid: item.paid, unpaid: item.unpaid };
          return acc;
        }, {});
        setCompanyInvoiceSamples(nextSamples);
      } catch (err) {
        console.error("Failed to load invoice samples for overview", err);
      }
    };

    fetchSamples();
    return () => {
      active = false;
    };
  }, [invalidCompanyParam, allCompaniesOverview, reportsBase, selectedYear, token]);

  // Removed per-company overview hooks to show only when no company selected

  useEffect(() => {
    const fetchUser = async () => {
      if (token) {
        try {
          const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, authHeaders);
          setUser(res.data);
          if (res.data?.teams?.length > 0 && !selectedTeamId) {
            setSelectedTeamId(res.data.teams[0].team_id);
          }
        } catch (error) {
          console.error("Failed to fetch user:", error);
        }
      }
    };
    fetchUser();
  }, [token]);

  // Utils (localized)
  const locale = lang === "en" ? "en-US" : "th-TH";
  const fmtMoney = (n) =>
    Number(n || 0).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInt = (n) => Number(n || 0).toLocaleString(locale);
  const formatInvoiceLabel = (invoice) =>
    invoice?.invoice_ref || invoice?.invoice_no || invoice?.invoice_id || `#${invoice?.id || ""}`;
  const renderInvoiceList = (items) => {
    if (!items || !items.length) {
      return <p className="company-overview__invoice-empty">{t("noDataForPeriod")}</p>;
    }
    return (
      <div className="company-overview__invoice-scroll">
        <div className="company-overview__invoice-pills">
          {items.map((item) => {
            const label = formatInvoiceLabel(item);
            return (
              <span
                key={`invoice-${item.id}-${item.invoice_ref || item.invoice_no || item.invoice_id || "un"}`}
                className="company-overview__invoice-pill"
                title={label}
              >
                {label}
              </span>
            );
          })}
        </div>
      </div>
    );
  };


  const getMonthFromDate = (v) => {
    if (!v) return null;
    if (v instanceof Date) return v.getMonth() + 1;
    const m = String(v).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (!m) return null;
    const mm = Number(m[2]);
    return Number.isFinite(mm) ? mm : null;
  };

  const filterByMonth = (rows, dateKey) => {
    if (!selectedMonth) return rows;
    return rows.filter((r) => {
      const m = getMonthFromDate(r?.[dateKey]);
      if (m == null) return true;
      return m === selectedMonth;
    });
  };

  // Team memos
  const teamMonthlyChartData = useMemo(
    () =>
      teamMonthly.map((m) => ({
        month: tMonth(m.month),
        quotations_total: Number(m.quotations_total || 0),
        invoices_total: Number(m.invoices_total || 0),
        quotations_count: Number(m.quotations_count || 0),
        invoices_count: Number(m.invoices_count || 0),
      })),
    [teamMonthly, lang]
  );

  const teamQNoInvM = useMemo(() => filterByMonth(teamQNoInvArr, "quotation_date"), [teamQNoInvArr, selectedMonth]);
  const teamQInvM = useMemo(() => filterByMonth(teamQInvArr, "invoice_date"), [teamQInvArr, selectedMonth]);
  const teamQExpiredM = useMemo(() => filterByMonth(teamQExpiredArr, "quotation_date"), [teamQExpiredArr, selectedMonth]);

  // Filter out items without quotation_no for accurate quotation summary
  const teamQuotesFiltered = useMemo(() => {
    const rows = [...(teamQNoInvM || []), ...(teamQInvM || []), ...(teamQExpiredM || [])].filter(
      (r) => r && r.quotation_no
    );
    const total = rows.reduce((s, r) => s + Number(r?.total || 0), 0);
    return { rows, total, count: rows.length };
  }, [teamQNoInvM, teamQInvM, teamQExpiredM]);

  // Use filtered quotation totals for KPI display
  const teamKpisDisplay = useMemo(() => ({
    ...teamKpis,
    quotations_total: teamQuotesFiltered.total,
    quotations_count: teamQuotesFiltered.count,
  }), [teamKpis, teamQuotesFiltered]);
  const teamIPaidM = useMemo(() => filterByMonth(teamIPaidArr, "invoice_date"), [teamIPaidArr, selectedMonth]);
  const teamIUnpaidM = useMemo(() => filterByMonth(teamIUnpaidArr, "invoice_date"), [teamIUnpaidArr, selectedMonth]);
  const teamIOverdueM = useMemo(() => filterByMonth(teamIOverdueArr, "invoice_date"), [teamIOverdueArr, selectedMonth]);

  const teamMonthRow = useMemo(() => {
    if (!selectedMonth) return null;
    return (teamMonthly || []).find(m => Number(m.month) === Number(selectedMonth)) || null;
  }, [teamMonthly, selectedMonth]);

  const teamReceiptMonthRow = useMemo(() => {
    if (!selectedMonth) return null;
    return (teamReceiptsMonthly || []).find(r => Number(r.month) === Number(selectedMonth)) || null;
  }, [teamReceiptsMonthly, selectedMonth]);

  const teamKpiForPanel = useMemo(() => ({
    quotations_total: selectedMonth ? Number(teamMonthRow?.quotations_total || 0) : teamKpis.quotations_total,
    quotations_count: selectedMonth ? Number(teamMonthRow?.quotations_count || 0) : teamKpis.quotations_count,
    invoices_total: selectedMonth ? Number(teamMonthRow?.invoices_total || 0) : teamKpis.invoices_total,
    invoices_count: selectedMonth ? Number(teamMonthRow?.invoices_count || 0) : teamKpis.invoices_count,
    receipts_total: selectedMonth ? Number(teamReceiptMonthRow?.receipts_total || 0) : teamKpis.receipts_total,
    receipts_count: selectedMonth ? Number(teamReceiptMonthRow?.receipts_count || 0) : teamKpis.receipts_count,
  }), [selectedMonth, teamMonthRow, teamReceiptMonthRow, teamKpis]);

  const teamPanelItems = useMemo(() => {
    const sumBy = (rows, key) => rows.reduce((s, r) => s + Number(r?.[key] || 0), 0);
    const sumOutstanding = (rows) =>
      rows.reduce((s, r) => s + Math.max(0, Number(r.total || 0) - Number(r.paid_amount || 0)), 0);

    if (teamDocCategory === "quotation") {
      const qNoInvFiltered = (teamQNoInvM || []).filter((r) => r && r.quotation_no);
      const qInvFiltered = (teamQInvM || []).filter((r) => r && r.quotation_no);
      const qExpiredFiltered = (teamQExpiredM || []).filter((r) => r && r.quotation_no);
      const totalFilteredCount = teamQuotesFiltered.count;
      const totalFilteredAmount = teamQuotesFiltered.total;
      return [
        { key: "q_all", label: t("panel_quotation_all"), amount: totalFilteredAmount, count: totalFilteredCount, total: totalFilteredCount },
        { key: "q_wait", label: t("panel_quotation_wait"), amount: sumBy(qNoInvFiltered, "total"), count: qNoInvFiltered.length, total: totalFilteredCount },
        { key: "q_accepted", label: t("panel_quotation_accepted"), amount: sumBy(qInvFiltered, "total"), count: qInvFiltered.length, total: totalFilteredCount },
        { key: "q_done", label: t("panel_quotation_done"), amount: sumBy(teamIPaidM, "total"), count: teamIPaidM.length, total: totalFilteredCount },
        { key: "q_expired", label: t("panel_quotation_expired"), amount: sumBy(qExpiredFiltered, "total"), count: qExpiredFiltered.length, total: totalFilteredCount },
      ];
    }
    if (teamDocCategory === "invoice") {
      return [
        { key: "i_all", label: t("panel_invoice_all"), amount: teamKpiForPanel.invoices_total, count: teamKpiForPanel.invoices_count, total: teamKpiForPanel.invoices_count },
        { key: "i_paid", label: t("panel_invoice_paid"), amount: sumBy(teamIPaidM, "total"), count: teamIPaidM.length, total: teamKpiForPanel.invoices_count },
        { key: "i_wait", label: t("panel_invoice_wait"), amount: sumOutstanding(teamIUnpaidM), count: teamIUnpaidM.length, total: teamKpiForPanel.invoices.count },
        { key: "i_overdue", label: t("panel_invoice_overdue"), amount: sumOutstanding(teamIOverdueM), count: teamIOverdueM.length, total: teamKpiForPanel.invoices_count },
      ];
    }
    if (teamDocCategory === "receipt") {
      const noReceiptList = teamIUnpaidM.filter((r) => Number(r.paid_amount || 0) === 0);
      return [
        { key: "r_no_receipt", label: t("panel_receipt_no"), amount: sumBy(noReceiptList, "total"), count: noReceiptList.length },
        { key: "r_all", label: t("panel_receipt_all"), amount: teamKpiForPanel.receipts_total, count: teamKpiForPanel.receipts_count },
      ];
    }
    if (teamDocCategory === "creditnote") {
      return [{ key: "cn_all", label: t("panel_credit_all"), amount: 0, count: 0 }];
    }
    return [];
  }, [teamDocCategory, teamKpis, teamQNoInvM, teamQInvM, teamQExpiredM, teamIPaidM, teamIUnpaidM, teamIOverdueM, teamKpiForPanel, teamQuotesFiltered, lang]);

  // All memos (similar to team)
  const allMonthlyChartData = useMemo(
    () =>
      allMonthly.map((m) => ({
        month: tMonth(m.month),
        quotations_total: Number(m.quotations_total || 0),
        invoices_total: Number(m.invoices_total || 0),
        quotations_count: Number(m.quotations_count || 0),
        invoices_count: Number(m.invoices_count || 0),
      })),
    [allMonthly, lang]
  );

  const allQNoInvM = useMemo(() => filterByMonth(allQNoInvArr, "quotation_date"), [allQNoInvArr, selectedMonth]);
  const allQInvM = useMemo(() => filterByMonth(allQInvArr, "invoice_date"), [allQInvArr, selectedMonth]);
  const allQExpiredM = useMemo(() => filterByMonth(allQExpiredArr, "quotation_date"), [allQExpiredArr, selectedMonth]);

  // All dashboard: filter out missing quotation_no
  const allQuotesFiltered = useMemo(() => {
    const rows = [...(allQNoInvM || []), ...(allQInvM || []), ...(allQExpiredM || [])].filter(
      (r) => r && r.quotation_no
    );
    const total = rows.reduce((s, r) => s + Number(r?.total || 0), 0);
    return { rows, total, count: rows.length };
  }, [allQNoInvM, allQInvM, allQExpiredM]);

  const allKpisDisplay = useMemo(() => ({
    ...allKpis,
    quotations_total: allQuotesFiltered.total,
    quotations_count: allQuotesFiltered.count,
  }), [allKpis, allQuotesFiltered]);
  const allIPaidM = useMemo(() => filterByMonth(allIPaidArr, "invoice_date"), [allIPaidArr, selectedMonth]);
  const allIUnpaidM = useMemo(() => filterByMonth(allIUnpaidArr, "invoice_date"), [allIUnpaidArr, selectedMonth]);
  const allIOverdueM = useMemo(() => filterByMonth(allIOverdueArr, "invoice_date"), [allIOverdueArr, selectedMonth]);

  const allMonthRow = useMemo(() => {
    if (!selectedMonth) return null;
    return (allMonthly || []).find(m => Number(m.month) === Number(selectedMonth)) || null;
  }, [allMonthly, selectedMonth]);

  const allReceiptMonthRow = useMemo(() => {
    if (!selectedMonth) return null;
    return (allReceiptsMonthly || []).find(r => Number(r.month) === Number(selectedMonth)) || null;
  }, [allReceiptsMonthly, selectedMonth]);

  const allKpiForPanel = useMemo(() => ({
    quotations_total: selectedMonth ? Number(allMonthRow?.quotations_total || 0) : allKpis.quotations_total,
    quotations_count: selectedMonth ? Number(allMonthRow?.quotations_count || 0) : allKpis.quotations_count,
    invoices_total: selectedMonth ? Number(allMonthRow?.invoices_total || 0) : allKpis.invoices_total,
    invoices_count: selectedMonth ? Number(allMonthRow?.invoices_count || 0) : allKpis.invoices_count,
    receipts_total: selectedMonth ? Number(allReceiptMonthRow?.receipts_total || 0) : allKpis.receipts_total,
    receipts_count: selectedMonth ? Number(allReceiptMonthRow?.receipts_count || 0) : allKpis.receipts_count,
  }), [selectedMonth, allMonthRow, allReceiptMonthRow, allKpis]);

  const allPanelItems = useMemo(() => {
    const sumBy = (rows, key) => rows.reduce((s, r) => s + Number(r?.[key] || 0), 0);
    const sumOutstanding = (rows) =>
      rows.reduce((s, r) => s + Math.max(0, Number(r.total || 0) - Number(r.paid_amount || 0)), 0);

    if (allDocCategory === "quotation") {
      const qNoInvFiltered = (allQNoInvM || []).filter((r) => r && r.quotation_no);
      const qInvFiltered = (allQInvM || []).filter((r) => r && r.quotation_no);
      const qExpiredFiltered = (allQExpiredM || []).filter((r) => r && r.quotation_no);
      const totalFilteredCount = allQuotesFiltered.count;
      const totalFilteredAmount = allQuotesFiltered.total;
      return [
        { key: "q_all", label: t("panel_quotation_all"), amount: totalFilteredAmount, count: totalFilteredCount, total: totalFilteredCount },
        { key: "q_wait", label: t("panel_quotation_wait"), amount: sumBy(qNoInvFiltered, "total"), count: qNoInvFiltered.length, total: totalFilteredCount },
        { key: "q_accepted", label: t("panel_quotation_accepted"), amount: sumBy(qInvFiltered, "total"), count: qInvFiltered.length, total: totalFilteredCount },
        { key: "q_done", label: t("panel_quotation_done"), amount: sumBy(allIPaidM, "total"), count: allIPaidM.length, total: totalFilteredCount },
        { key: "q_expired", label: t("panel_quotation_expired"), amount: sumBy(qExpiredFiltered, "total"), count: qExpiredFiltered.length, total: totalFilteredCount },
      ];
    }
    if (allDocCategory === "invoice") {
      return [
        { key: "i_all", label: t("panel_invoice_all"), amount: allKpiForPanel.invoices_total, count: allKpiForPanel.invoices_count, total: allKpiForPanel.invoices_count },
        { key: "i_paid", label: t("panel_invoice_paid"), amount: sumBy(allIPaidM, "total"), count: allIPaidM.length, total: allKpiForPanel.invoices_count },
        { key: "i_wait", label: t("panel_invoice_wait"), amount: sumOutstanding(allIUnpaidM), count: allIUnpaidM.length, total: allKpiForPanel.invoices_count },
        { key: "i_overdue", label: t("panel_invoice_overdue"), amount: sumOutstanding(allIOverdueM), count: allIOverdueM.length, total: allKpiForPanel.invoices_count },
      ];
    }
    if (allDocCategory === "receipt") {
      const noReceiptList = allIUnpaidM.filter((r) => Number(r.paid_amount || 0) === 0);
      return [
        { key: "r_no_receipt", label: t("panel_receipt_no"), amount: sumBy(noReceiptList, "total"), count: noReceiptList.length },
        { key: "r_all", label: t("panel_receipt_all"), amount: allKpiForPanel.receipts_total, count: allKpiForPanel.receipts_count },
      ];
    }
    if (allDocCategory === "creditnote") {
      return [{ key: "cn_all", label: t("panel_credit_all"), amount: 0, count: 0 }];
    }
    return [];
  }, [allDocCategory, allKpis, allQNoInvM, allQInvM, allQExpiredM, allIPaidM, allIUnpaidM, allIOverdueM, allKpiForPanel, allQuotesFiltered, lang]);

  const fetchCompanyBox = async () => {
    try {
      const [sumRes] = await Promise.all([
        axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}/summary`,
          authHeaders
        ),
      ]);
      setSummary(sumRes.data || {});
    } catch (e) {
      Swal.fire(t("error"), t("companyLoadFailed"), "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchDashboardData = async (yearArg = selectedYear, teamIdArg = null, isTeam = true) => {
    if (!companyId) return;
    setLoadingDashboard(true);
    try {
      const params = { year: yearArg, company_id: companyId };
      if (teamIdArg) params.team_id = teamIdArg;

      const [
        qSum, iSum, rSum, monthlySum,
        qNoInv, qInv, qExpired, iUnpaid, iPaid, iOverdue,
        pTop, cTop, rTop,
        rMonthly
      ] = await Promise.all([
        axios.get(`${reportsBase}/quotations/summary`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/invoices/summary`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/receipts/summary`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/monthly-summary`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/quotations/no-invoice`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/quotations/invoiced`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/quotations/expired`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/invoices/unpaid`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/invoices/paid`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/invoices/overdue`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/products/top`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/customers/top`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/products/highest-revenue`, { params, ...authHeaders }),
        axios.get(`${reportsBase}/receipts/monthly`, { params, ...authHeaders }),
      ]);

      const kpisData = {
        quotations_count: qSum.data?.count || 0,
        quotations_total: qSum.data?.total_amount || 0,
        invoices_count: iSum.data?.count || 0,
        invoices_total: iSum.data?.total_amount || 0,
        receipts_count: rSum.data?.count || 0,
        receipts_total: rSum.data?.total_amount || 0,
      };

      const monthlyData = monthlySum.data || [];
      const receiptsMonthlyData = rMonthly.data || [];
      const qNoInvData = qNoInv.data || [];
      const qInvData = qInv.data || [];
      const qExpiredData = qExpired.data || [];
      const iUnpaidData = iUnpaid.data || [];
      const iPaidData = iPaid.data || [];
      const iOverdueData = iOverdue.data || [];
      const topsData = {
        products: pTop.data || [],
        customers: cTop.data || [],
        revenue: rTop.data || [],
      };

      if (isTeam) {
        setTeamKpis(kpisData);
        setTeamMonthly(monthlyData);
        setTeamReceiptsMonthly(receiptsMonthlyData);
        setTeamQNoInvArr(qNoInvData);
        setTeamQInvArr(qInvData);
        setTeamQExpiredArr(qExpiredData);
        setTeamIUnpaidArr(iUnpaidData);
        setTeamIPaidArr(iPaidData);
        setTeamIOverdueArr(iOverdueData);
        setTeamTops(topsData);
      } else {
        setAllKpis(kpisData);
        setAllMonthly(monthlyData);
        setAllReceiptsMonthly(receiptsMonthlyData);
        setAllQNoInvArr(qNoInvData);
        setAllQInvArr(qInvData);
        setAllQExpiredArr(qExpiredData);
        setAllIUnpaidArr(iUnpaidData);
        setAllIPaidArr(iPaidData);
        setAllIOverdueArr(iOverdueData);
        setAllTops(topsData);
      }
    } catch (e) {
      console.error("fetchDashboardData error:", e);
    } finally {
      setLoadingDashboard(false);
    }
  };

  useEffect(() => {
    const loadAll = async () => {
      // If company param is invalid (placeholder or non-numeric), skip per-company fetches
      const invalidParam = !companyId || String(companyId).includes(":") || !/^\d+$/.test(String(companyId));
      if (invalidParam) {
        setSummary(createEmptySummary());
        setLoading(false);
        setLoadingDashboard(false);
        return;
      }
      await fetchCompanyBox();
      fetchDashboardData(selectedYear, null, false); // All first
      if (selectedTeamId) {
        fetchDashboardData(selectedYear, selectedTeamId, true); // Then team
      }
    };
    loadAll();

    socket.on("companyDataUpdated", (data) => {
      if (data.company_id === Number(companyId)) {
        fetchCompanyBox();
        fetchDashboardData(selectedYear, null, false);
        if (selectedTeamId) {
          fetchDashboardData(selectedYear, selectedTeamId, true);
        }
      }
    });
    return () => socket.off("companyDataUpdated");
  }, [companyId, selectedTeamId, selectedYear]);

  if (loading) {
    return (
      <div className="company-dashboard__loading">
        <Spinner animation="border" />
        <p>{t("loadingCompany")}</p>
      </div>
    );
  }

  const tabs = [
    { key: "quotation", label: `📄 ${t("tabQuotation")}` },
    { key: "Invoice", label: `📦 ${t("tabInvoice")}` },
    { key: "receipt", label: `🧾 ${t("tabReceipt")}` },
    { key: "creditnote", label: `🔁 ${t("tabCreditNote")}` },
    { key: "customer", label: `👥 ${t("tabCustomer")}` },
  ];

  const mainTabs = [
    { key: "table", label: t("viewTable") },
    { key: "dashboard", label: t("viewDashboard") },
    
  ];

  const renderTabContent = () => {
    const sharedProps = {
      companyId,
      hideNavbar: true,
      hideChart: true,
      teamId: selectedTeamId,
      onTeamChange: setSelectedTeamId,
    };

    switch (activeTab) {
      case "quotation":
        return <QuotationPage {...sharedProps} />;
      case "Invoice":
        return <InvoicePage {...sharedProps} />;
      case "receipt":
        return <ReceiptPage {...sharedProps} />;
      case "creditnote":
        return <CreditNotePage {...sharedProps} />;
      case "customer":
        return <CustomersPage companyId={companyId} hideNavbar />;
      default:
        return null;
    }
  };

  // moved earlier (above early return)

  const renderDashboardSection = (
    isTeam,
    kpis,
    monthlyChartData,
    receiptsMonthlyData,
    tops,
    docCategory,
    setDocCategory,
    panelItems
  ) => {
    const kpiSummary = [
      {
        key: "quotations",
        title: t("kpiQuotation"),
        count: fmtInt(kpis.quotations_count),
        amount: fmtMoney(kpis.quotations_total),
        icon: "bi bi-file-earmark-text",
      },
      {
        key: "invoices",
        title: t("kpiInvoice"),
        count: fmtInt(kpis.invoices_count),
        amount: fmtMoney(kpis.invoices_total),
        icon: "bi bi-receipt",
      },
      {
        key: "receipts",
        title: t("kpiReceipt"),
        count: fmtInt(kpis.receipts_count),
        amount: fmtMoney(kpis.receipts_total),
        icon: "bi bi-journal-check",
      },
    ];

    const totalCount = panelItems.reduce((sum, item) => sum + (item.count || 0), 0);
    const periodLabel = selectedMonth ? `${tMonth(selectedMonth)} ${selectedYear}` : `${t("yearWord")} ${selectedYear}`;

    return (
      <section className="dashboard-section">
        <div className="dashboard-section__header">
          <div>
            <h2 className="dashboard-section__title">{isTeam ? t("teamOverview") : t("allOverview")}</h2>
            <p className="dashboard-section__subtitle">
              {isTeam ? t("teamOverviewSub") : t("allOverviewSub")}
            </p>
          </div>
          <div className="dashboard-section__filters">
            <DashboardSelect
              label={t("yearLabel")}
              value={selectedYear}
              onChange={(e) => {
                const y = Number(e.target.value);
                setSelectedYear(y);
                setSelectedMonth(0);
              }}
            >
              {[thisYear, thisYear - 1, thisYear - 2].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </DashboardSelect>
            <DashboardSelect
              label={t("monthLabel")}
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
            >
              <option value={0}>{t("allYear")}</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>
                  {tMonth(m)}
                </option>
              ))}
            </DashboardSelect>
          </div>
        </div>

        {loadingDashboard || (isTeam && !selectedTeamId) ? (
          <div className="dashboard-section__loader">
            <Spinner animation="border" />
            <p>{isTeam && !selectedTeamId ? t("pleaseSelectTeam") : t("loading")}</p>
          </div>
        ) : (
          <>
            <div className="dashboard-section__grid dashboard-section__grid--analytics">
              <DashboardCard
                className="dashboard-card--kpis dashboard-card--compact"
                title={t("summaryTitle")}
                subtitle={periodLabel}
              >
                <DashboardKpis items={kpiSummary} currencyLabel={t("baht")} itemCountLabel={t("items")} />
                <PChart
                  topProducts={tops.products}
                  topCustomers={tops.customers}
                  topRevenue={tops.revenue}
                  limit={5}
                  loading={loadingDashboard}
                  onSliceClick={() => {}}
                  cardWidth={320}
                  wrapCharts
                  variant="dashboard"
                  showPeriodSelect={false}
                />
              </DashboardCard>
              <DashboardCard className="dashboard-card--debtors dashboard-card--compact">
                <DebtorsTracked
                  companyId={companyId}
                  teamId={isTeam ? selectedTeamId : null}
                  year={selectedYear}
                />
              </DashboardCard>

              <DashboardCard
                className="dashboard-card--graph dashboard-card--compact"
                title={t("graphTitle")}
                subtitle={periodLabel}
              >
                <div className="dashboard-graph">
                  <Graph
                    key={`${selectedYear}-${isTeam ? selectedTeamId : 'all'}`}
                    data={monthlyChartData}
                    receiptsData={receiptsMonthlyData}
                    loading={loadingDashboard}
                    initialYear={selectedYear}
                    onFiltersChange={({ year }) => {
                      setSelectedYear(year);
                      setSelectedMonth(0);
                    }}
                  />
                </div>
              </DashboardCard>
              <DashboardCard
                className="dashboard-card--panel dashboard-card--compact"
                title={t("documentsTitle")}
                subtitle={t("documentsSubtitle")}
                actions={
                  <DashboardSelect
                    label={t("type")}
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                  >
                    <option value="quotation">{t("quotation")}</option>
                    <option value="invoice">{t("invoice")}</option>
                    <option value="receipt">{t("receipt")}</option>
                    <option value="creditnote">{t("creditnote")}</option>
                  </DashboardSelect>
                }
              >
                <div className="document-panel">
                  <DocumentPanelList
                    items={panelItems}
                    totalCount={totalCount}
                    fmtMoney={fmtMoney}
                    fmtInt={fmtInt}
                    emptyText={t("noDataForPeriod")}
                    currencyLabel={t("baht")}
                    itemsLabel={t("items")}
                  />
                </div>
              </DashboardCard>
            </div>
          </>
        )}
      </section>
    );
  };

  return (
    <div className="company-dashboard">
      <Container fluid className="company-dashboard__container">
        <NavbarWithSidebar />

        {/* If no company selected, show an overall overview for all companies */}
        {/* All-companies overview cards (only when no company is selected) */}
        {!summary.company_name && (
          <section className="dashboard-section">
            <div className="dashboard-section__header">
              <div>
                <h2 className="dashboard-section__title">All Companies Overview</h2>

              </div>
            </div>

            {allOverviewLoading ? (
              <div className="dashboard-section__loader">
                <Spinner animation="border" />
                <p>{t('loading')}</p>
              </div>
            ) : (
              <>
                

                {/* Per-company mini dashboard (first 6 companies) */}
                {allCompaniesOverview.length > 0 ? (
                  <div className="dashboard-section__grid dashboard-section__grid--three">
                    {allCompaniesOverview.slice(0, 6).map((co) => {
                      const receiptsCount = Number(co.receipts_count || 0);
                      const invoicesCount = Number(co.invoices_count || 0);
                      const invoicesWithoutReceipt = Math.max(invoicesCount - receiptsCount, 0);
                      const invoiceSamples = companyInvoiceSamples[co.id] || {};
                      const receiptsWithInvoice = invoiceSamples.paid || [];
                      const receiptsWithoutInvoice = invoiceSamples.unpaid || [];

                      console.log('Company overview for', co.name, { receiptsWithInvoice, receiptsWithoutInvoice });
                      return (
                        <div key={co.id} className="dashboard-card company-overview__card">
                          <h3 className="dashboard-card__title" style={{ marginBottom: 6 }}>
                            {co.name}
                          </h3>
                          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                            <div style={{ minWidth: 120 }}>
                              <div style={{ color: '#64748b' }}>{t('kpiQuotation')}</div>
                              <div style={{ fontWeight: 700, color: 'var(--app-body-color)' }}>
                               
                                {fmtInt(co.quotations_count)} {t('items')}
                              </div>
                            </div>
                            <div style={{ minWidth: 120 }}>
                              <div style={{ color: '#64748b' }}>{t('kpiInvoice')}</div>
                              <div style={{ fontWeight: 700,
                                color: 'var(--app-body-color)'
                               }}>
                                {fmtInt(invoicesCount)} {t('items')}
                              </div>
                            </div>
                            <div style={{ minWidth: 120 }}>
                              <div style={{ color: '#64748b' }}>{t('kpiReceipt')}</div>
                              <div style={{ fontWeight: 700,
                                color: 'var(--app-body-color)' }}>
                                {fmtInt(receiptsCount)} {t('items')}
                              </div>
                            </div>
                          </div>
                          <div className="company-overview__status">
                            <div className="company-overview__status-item">
                              <span>Invoice with {t('panel_receipt_all')}</span>
                              <strong>{fmtInt(receiptsCount)}</strong>
                            </div>
                            <div className="company-overview__status-item">
                              <span>{t('panel_receipt_no')}</span>
                              <strong>{fmtInt(invoicesWithoutReceipt)}</strong>
                            </div>
                          </div>
                          <div className="company-overview__invoice-list">
                            <div className="company-overview__invoice-column">
                              <p className="company-overview__invoice-column__title">
                                <span>Invoice no.</span> {t('panel_receipt_all')}
                              </p>
                              {renderInvoiceList(receiptsWithInvoice)}
                            </div>
                            <div className="company-overview__invoice-column">
                              <p className="company-overview__invoice-column__title">
                                <span>Invoice no.</span> {t('panel_receipt_no')}
                              </p>
                              {renderInvoiceList(receiptsWithoutInvoice)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="dashboard-card dashboard-card--compact">
                    <p className="text-muted mb-0">{t('noCompanies')}</p>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {summary.company_name && (
          <header className="company-dashboard__header">
            <div>
              <h1 className="company-dashboard__title">🏢 {summary.company_name}</h1>
            </div>
          </header>
        )}

        {summary.company_name && (
          <>
            <section className="dashboard-card dashboard-tabs">
              <div className="dashboard-tabs__list">
                {mainTabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveView(tab.key)}
                    className={`dashboard-tabs__button ${activeView === tab.key ? "dashboard-tabs__button--active" : ""}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </section>

            {activeView === "dashboard" ? (
              <>
                {renderDashboardSection(
                  true,
                  teamKpisDisplay,
                  teamMonthlyChartData,
                  teamReceiptsMonthly,
                  teamTops,
                  teamDocCategory,
                  setTeamDocCategory,
                  teamPanelItems
                )}
                {renderDashboardSection(
                  false,
                  allKpisDisplay,
                  allMonthlyChartData,
                  allReceiptsMonthly,
                  allTops,
                  allDocCategory,
                  setAllDocCategory,
                  allPanelItems
                )}
              </>
            ) : (
              <>
                <section className="dashboard-card dashboard-tabs">
                  <div className="dashboard-tabs__list">
                    {tabs.map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setActiveTab(tab.key)}
                        className={`dashboard-tabs__button ${activeTab === tab.key ? "dashboard-tabs__button--active" : ""}`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="dashboard-card dashboard-card--full dashboard-tabs__content">
                  {renderTabContent()}
                </section>
              </>
            )}
          </>
        )}
      </Container>
    </div>
  );
}

export default CompanyDashboard;
