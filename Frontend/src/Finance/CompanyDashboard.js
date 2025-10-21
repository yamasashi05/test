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
import Graph from "../Components/DashboardGraph";
import PChart from "../Components/PieChart";
import DebtorsTracked from "../Components/DebtorsTracked";
import "./CompanyDashboard.css";

const socket = io(process.env.REACT_APP_API_URL);

const TH_MONTHS = ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

function CompanyDashboard() {
  const { companyId } = useParams();

  const [activeTab, setActiveTab] = useState("quotation");
  const [loading, setLoading] = useState(true);

  // Team states
  const [user, setUser] = useState(null);
  const [selectedTeamId, setSelectedTeamId] = useState("");

  const token = localStorage.getItem("token");
  const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

  const reportsBase = `${process.env.REACT_APP_API_URL}/api/dashboardsme`;
  const thisYear = new Date().getFullYear();

  

  // Shared states for both dashboards
  const [selectedYear, setSelectedYear] = useState(thisYear);
  const [selectedMonth, setSelectedMonth] = useState(0);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [receiptsMonthly, setReceiptsMonthly] = useState([]);
  const [summary, setSummary] = useState({
    sales_today: 0,
    sales_month: 0,
    sales_year: 0,
    net_income: 0,
    total_expense: 0,
    company_name: "",
  });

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

  // Utils
  const fmtMoney = (n) =>
    Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInt = (n) => Number(n || 0).toLocaleString("th-TH");
  const thMonth = (m) => TH_MONTHS[m] || m;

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
        month: thMonth(m.month),
        quotations_total: Number(m.quotations_total || 0),
        invoices_total: Number(m.invoices_total || 0),
        quotations_count: Number(m.quotations_count || 0),
        invoices_count: Number(m.invoices_count || 0),
      })),
    [teamMonthly]
  );

  const teamQNoInvM = useMemo(() => filterByMonth(teamQNoInvArr, "quotation_date"), [teamQNoInvArr, selectedMonth]);
  const teamQInvM = useMemo(() => filterByMonth(teamQInvArr, "invoice_date"), [teamQInvArr, selectedMonth]);
  const teamQExpiredM = useMemo(() => filterByMonth(teamQExpiredArr, "quotation_date"), [teamQExpiredArr, selectedMonth]);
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
      return [
        { key: "q_all", label: "ใบเสนอราคาที่ออก", amount: teamKpiForPanel.quotations_total, count: teamKpiForPanel.quotations_count, total: teamKpiForPanel.quotations_count },
        { key: "q_wait", label: "รอลูกค้าตอบรับ", amount: sumBy(teamQNoInvM, "total"), count: teamQNoInvM.length, total: teamKpiForPanel.quotations_count },
        { key: "q_accepted", label: "ลูกค้ายอมรับแล้ว", amount: sumBy(teamQInvM, "total"), count: teamQInvM.length, total: teamKpiForPanel.quotations_count },
        { key: "q_done", label: "ออกเอกสารต่อครบแล้ว", amount: sumBy(teamIPaidM, "total"), count: teamIPaidM.length, total: teamKpiForPanel.quotations_count },
        { key: "q_expired", label: "พ้นกำหนด", amount: sumBy(teamQExpiredM, "total"), count: teamQExpiredM.length, total: teamKpiForPanel.quotations_count },
      ];
    }
    if (teamDocCategory === "invoice") {
      return [
        { key: "i_all", label: "ใบแจ้งหนี้ที่ออก", amount: teamKpiForPanel.invoices_total, count: teamKpiForPanel.invoices_count, total: teamKpiForPanel.invoices_count },
        { key: "i_paid", label: "ใบแจ้งหนี้ที่รับชำระแล้ว", amount: sumBy(teamIPaidM, "total"), count: teamIPaidM.length, total: teamKpiForPanel.invoices_count },
        { key: "i_wait", label: "ใบแจ้งหนี้ที่รอรับชำระ", amount: sumOutstanding(teamIUnpaidM), count: teamIUnpaidM.length, total: teamKpiForPanel.invoices_count },
        { key: "i_overdue", label: "ใบแจ้งหนี้ที่พ้นกำหนดชำระ", amount: sumOutstanding(teamIOverdueM), count: teamIOverdueM.length, total: teamKpiForPanel.invoices_count },
      ];
    }
    if (teamDocCategory === "receipt") {
        const noReceiptList = teamIUnpaidM.filter((r) => Number(r.paid_amount || 0) === 0);
        return [
            { key: "r_no_receipt", label: "ใบแจ้งหนี้ที่ยังไม่ออกใบเสร็จ", amount: sumBy(noReceiptList, "total"), count: noReceiptList.length },
            { key: "r_all", label: "ใบเสร็จที่ออก", amount: teamKpiForPanel.receipts_total, count: teamKpiForPanel.receipts_count },
        ];
    }
    if (teamDocCategory === "creditnote") {
        return [
            { key: "cn_all", label: "ใบลดหนี้ทั้งหมด", amount: 0, count: 0 },
        ];
    }
    return [];
  }, [teamDocCategory, teamKpis, teamQNoInvM, teamQInvM, teamQExpiredM, teamIPaidM, teamIUnpaidM, teamIOverdueM, teamKpiForPanel]);

  // All memos (similar to team)
  const allMonthlyChartData = useMemo(
    () =>
      allMonthly.map((m) => ({
        month: thMonth(m.month),
        quotations_total: Number(m.quotations_total || 0),
        invoices_total: Number(m.invoices_total || 0),
        quotations_count: Number(m.quotations_count || 0),
        invoices_count: Number(m.invoices_count || 0),
      })),
    [allMonthly]
  );

  const allQNoInvM = useMemo(() => filterByMonth(allQNoInvArr, "quotation_date"), [allQNoInvArr, selectedMonth]);
  const allQInvM = useMemo(() => filterByMonth(allQInvArr, "invoice_date"), [allQInvArr, selectedMonth]);
  const allQExpiredM = useMemo(() => filterByMonth(allQExpiredArr, "quotation_date"), [allQExpiredArr, selectedMonth]);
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
      return [
        { key: "q_all", label: "ใบเสนอราคาที่ออก", amount: allKpiForPanel.quotations_total, count: allKpiForPanel.quotations_count, total: allKpiForPanel.quotations_count },
        { key: "q_wait", label: "รอลูกค้าตอบรับ", amount: sumBy(allQNoInvM, "total"), count: allQNoInvM.length, total: allKpiForPanel.quotations_count },
        { key: "q_accepted", label: "ลูกค้ายอมรับแล้ว", amount: sumBy(allQInvM, "total"), count: allQInvM.length, total: allKpiForPanel.quotations_count },
        { key: "q_done", label: "ออกเอกสารต่อครบแล้ว", amount: sumBy(allIPaidM, "total"), count: allIPaidM.length, total: allKpiForPanel.quotations_count },
        { key: "q_expired", label: "พ้นกำหนด", amount: sumBy(allQExpiredM, "total"), count: allQExpiredM.length, total: allKpiForPanel.quotations_count },
      ];
    }
    if (allDocCategory === "invoice") {
      return [
        { key: "i_all", label: "ใบแจ้งหนี้ที่ออก", amount: allKpiForPanel.invoices_total, count: allKpiForPanel.invoices_count, total: allKpiForPanel.invoices_count },
        { key: "i_paid", label: "ใบแจ้งหนี้ที่รับชำระแล้ว", amount: sumBy(allIPaidM, "total"), count: allIPaidM.length, total: allKpiForPanel.invoices_count },
        { key: "i_wait", label: "ใบแจ้งหนี้ที่รอรับชำระ", amount: sumOutstanding(allIUnpaidM), count: teamIUnpaidM.length, total: allKpiForPanel.invoices_count },
        { key: "i_overdue", label: "ใบแจ้งหนี้ที่พ้นกำหนดชำระ", amount: sumOutstanding(allIOverdueM), count: allIOverdueM.length, total: allKpiForPanel.invoices_count },
      ];
    }
    if (allDocCategory === "receipt") {
        const noReceiptList = allIUnpaidM.filter((r) => Number(r.paid_amount || 0) === 0);
        return [
            { key: "r_no_receipt", label: "ใบแจ้งหนี้ที่ยังไม่ออกใบเสร็จ", amount: sumBy(noReceiptList, "total"), count: noReceiptList.length },
            { key: "r_all", label: "ใบเสร็จที่ออก", amount: allKpiForPanel.receipts_total, count: allKpiForPanel.receipts_count },
        ];
    }
    if (allDocCategory === "creditnote") {
        return [
            { key: "cn_all", label: "ใบลดหนี้ทั้งหมด", amount: 0, count: 0 },
        ];
    }
    return [];
  }, [allDocCategory, allKpis, allQNoInvM, allQInvM, allQExpiredM, allIPaidM, allIUnpaidM, allIOverdueM, allKpiForPanel]);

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
      Swal.fire("ผิดพลาด", "โหลดข้อมูลบริษัทไม่สำเร็จ", "error");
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
    return <Spinner animation="border" className="mt-4 mx-auto d-block" />;
  }

  const tabs = [
    { key: "quotation", label: "📄 ใบเสนอราคา" },
    { key: "delivery", label: "📦 ใบส่งของ/แจ้งหนี้" },
    { key: "receipt", label: "🧾 ใบเสร็จรับเงิน" },
    { key: "creditnote", label: "🔁 ใบลดหนี้" },
    { key: "customer", label: "👥 ลูกค้า" },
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
        case "delivery":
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

  const renderDashboardSection = (
    isTeam,
    monthlyChartData,
    receiptsMonthlyData,
    tops,
    docCategory,
    setDocCategory,
    qNoInvM,
    qInvM,
    qExpiredM,
    iPaidM,
    iUnpaidM,
    iOverdueM,
    kpiForPanel,
    panelItems
  ) => {
    const highlightMetrics = [
      {
        key: "quotation",
        label: "มูลค่าใบเสนอราคา",
        amount: fmtMoney(kpiForPanel.quotations_total),
        count: fmtInt(kpiForPanel.quotations_count),
        accent: "blue",
      },
      {
        key: "invoice",
        label: "มูลค่าใบแจ้งหนี้",
        amount: fmtMoney(kpiForPanel.invoices_total),
        count: fmtInt(kpiForPanel.invoices_count),
        accent: "purple",
      },
      {
        key: "receipt",
        label: "มูลค่าใบเสร็จ",
        amount: fmtMoney(kpiForPanel.receipts_total),
        count: fmtInt(kpiForPanel.receipts_count),
        accent: "green",
      },
    ];

    return (
      <section
        className={`dashboard-section ${isTeam ? "dashboard-section--team" : "dashboard-section--all"}`}
      >
        <div className="dashboard-section__heading">
          <div>
            <p className="dashboard-section__eyebrow">{isTeam ? "ทีม" : "ภาพรวมบริษัท"}</p>
            <h2 className="dashboard-section__title">{isTeam ? "สรุปผลการทำงานของทีม" : "ผลประกอบการทั้งหมด"}</h2>
          </div>
          <div className="dashboard-section__highlights">
            {highlightMetrics.map((metric) => (
              <div key={metric.key} className={`dashboard-highlight dashboard-highlight--${metric.accent}`}>
                <span className="dashboard-highlight__label">{metric.label}</span>
                <span className="dashboard-highlight__value">{metric.amount}</span>
                <span className="dashboard-highlight__meta">{metric.count} รายการ</span>
              </div>
            ))}
          </div>
        </div>

        {loadingDashboard || (isTeam && !selectedTeamId) ? (
          <div className="dashboard-section__loading">
            <Spinner animation="border" />
            <p className="mt-2">{isTeam && !selectedTeamId ? "กรุณาเลือกทีม" : "กำลังโหลดข้อมูล..."}</p>
          </div>
        ) : (
          <>
            <div className="dashboard-section__insights">
              <div className="dashboard-section__chart">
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
              <div className="dashboard-panel">
                <div className="dashboard-panel__header">
                  <div>
                    <h3 className="dashboard-panel__title">เอกสารที่ออก</h3>
                    <p className="dashboard-panel__subtitle">สำรวจสถานะเอกสารและมูลค่ารวมในช่วงเวลาที่เลือก</p>
                  </div>
                  <div className="dashboard-panel__controls">
                    <select
                      value={docCategory}
                      onChange={(e) => setDocCategory(e.target.value)}
                      className="dashboard-panel__control"
                    >
                      <option value="quotation">ใบเสนอราคา</option>
                      <option value="invoice">ใบแจ้งหนี้</option>
                      <option value="receipt">ใบเสร็จ</option>
                      <option value="creditnote">ใบลดหนี้</option>
                    </select>
                    <select
                      value={selectedYear}
                      onChange={(e) => {
                        const y = Number(e.target.value);
                        setSelectedYear(y);
                        setSelectedMonth(0);
                      }}
                      className="dashboard-panel__control"
                      title="ปี"
                    >
                      {[thisYear, thisYear - 1, thisYear - 2].map((y) => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(Number(e.target.value))}
                      className="dashboard-panel__control"
                      title="เดือน"
                    >
                      <option value={0}>ทั้งปี</option>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                        <option key={m} value={m}>{TH_MONTHS[m]}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="dashboard-panel__list">
                  {(() => {
                    const totalCount = panelItems.reduce((sum, item) => sum + item.count, 0);
                    return panelItems.map((item) => (
                      <div key={item.key} className="dashboard-panel__item">
                        <div className="dashboard-panel__item-title">
                          <span>{item.label}</span>
                          <span className="dashboard-panel__item-amount">
                            {fmtMoney(item.amount)} <span className="dashboard-panel__item-currency">บาท</span>
                          </span>
                        </div>
                        <div className="dashboard-panel__item-progress">
                          {totalCount > 0 && (
                            <div
                              className="dashboard-panel__item-bar"
                              style={{ width: `${Math.min(100, Math.round((item.count / totalCount) * 100))}%` }}
                            />
                          )}
                        </div>
                        <div className="dashboard-panel__item-count">{fmtInt(item.count)} รายการ</div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>

            <div className="dashboard-section__split">
              <div className="dashboard-section__card">
                <h3 className="dashboard-section__card-title">สินค้ายอดนิยม</h3>
                <PChart
                  topProducts={tops.products}
                  topCustomers={tops.customers}
                  topRevenue={tops.revenue}
                  limit={5}
                  loading={loadingDashboard}
                  onSliceClick={(type, item) => {
                    console.log("slice clicked:", type, item);
                  }}
                />
              </div>
              <div className="dashboard-section__card">
                <h3 className="dashboard-section__card-title">ลูกหนี้ที่ต้องติดตาม</h3>
                <DebtorsTracked companyId={companyId} teamId={isTeam ? selectedTeamId : null} year={selectedYear} />
              </div>
            </div>
          </>
        )}
      </section>
    );
  };

  const summaryCards = [
    { key: "sales_today", label: "ยอดขายวันนี้", value: fmtMoney(summary.sales_today) },
    { key: "sales_month", label: "ยอดขายเดือนนี้", value: fmtMoney(summary.sales_month) },
    { key: "sales_year", label: "ยอดขายปีนี้", value: fmtMoney(summary.sales_year) },
    { key: "net_income", label: "กำไรสุทธิ", value: fmtMoney(summary.net_income) },
  ];

  return (
    <div className="company-dashboard">
      <NavbarWithSidebar />
      <Container fluid className="dashboard-container">
        <section className="dashboard-hero">
          <div className="dashboard-hero__background" />
          <div className="dashboard-hero__content">
            <div>
              <p className="dashboard-hero__eyebrow">ศูนย์ควบคุมธุรกิจ</p>
              <h1 className="dashboard-hero__title">
                🏢 {summary.company_name || "กรุณาเลือกบริษัท"}
              </h1>
              <p className="dashboard-hero__subtitle">
                ติดตามยอดขายและสถานะเอกสารทั้งหมดในที่เดียว พร้อมข้อมูลเชิงลึกเพื่อการตัดสินใจที่แม่นยำ
              </p>
            </div>
            <div className="dashboard-summary">
              {summaryCards.map((card) => (
                <div key={card.key} className="dashboard-summary__card">
                  <span className="dashboard-summary__label">{card.label}</span>
                  <span className="dashboard-summary__value">{card.value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {summary.company_name && (
          <div className="dashboard-body">
            <div className="dashboard-sections-grid">
              {renderDashboardSection(
                true,
                teamMonthlyChartData,
                teamReceiptsMonthly,
                teamTops,
                teamDocCategory,
                setTeamDocCategory,
                teamQNoInvM,
                teamQInvM,
                teamQExpiredM,
                teamIPaidM,
                teamIUnpaidM,
                teamIOverdueM,
                teamKpiForPanel,
                teamPanelItems
              )}

              {renderDashboardSection(
                false,
                allMonthlyChartData,
                allReceiptsMonthly,
                allTops,
                allDocCategory,
                setAllDocCategory,
                allQNoInvM,
                allQInvM,
                allQExpiredM,
                allIPaidM,
                allIUnpaidM,
                allIOverdueM,
                allKpiForPanel,
                allPanelItems
              )}
            </div>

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

            <section className="dashboard-card">
              <div className="dashboard-card__body">
                {renderTabContent()}
              </div>
            </section>

          </div>
        )}
      </Container>
    </div>
  );
}

export default CompanyDashboard;
