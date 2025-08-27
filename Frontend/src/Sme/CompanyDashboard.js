// src/Sme/CompanyDashboard.js

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import io from "socket.io-client";
import { Container, Row, Col, Card, Spinner, Form } from "react-bootstrap";

import NavbarWithSidebar from "../Sme/NavbarWithSidebar";
import QuotationPage from "../pages/sales/QuotationPage";
import InvoicePage from "../pages/sales/InvoicePage";
import ReceiptPage from "../pages/sales/ReceiptPage";
import CreditNotePage from "../pages/sales/CreditNotePage";
import CustomersPage from "../pages/sales/CustomersPage";
import Graph from "../Components/DashboardGraph";
import PChart from "../Components/PieChart";
import DebtorsTracked from "../Components/DebtorsTracked";

const socket = io(process.env.REACT_APP_API_URL);

const TH_MONTHS = ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

function CompanyDashboard(initialTeamId) {
  const { companyId } = useParams();

  const [activeTab, setActiveTab] = useState("quotation");
  const [loading, setLoading] = useState(true);

  // Team states
  const [user, setUser] = useState(null);
  const [selectedTeamId, setSelectedTeamId] = useState(initialTeamId ||"");

  const token = localStorage.getItem("token");
  const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

  const reportsBase = `${process.env.REACT_APP_API_URL}/api/dashboardsme`;
  const thisYear = new Date().getFullYear();

   // Sync with initialTeamId
      useEffect(() => {
        if (initialTeamId && selectedTeamId !== initialTeamId) {
          setSelectedTeamId(initialTeamId);
        }
      }, [initialTeamId]);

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
        { key: "i_wait", label: "ใบแจ้งหนี้ที่รอรับชำระ", amount: sumOutstanding(allIUnpaidM), count: allIUnpaidM.length, total: allKpiForPanel.invoices_count },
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

  const renderDashboardSection = (isTeam, kpis, monthlyChartData, receiptsMonthlyData, tops, docCategory, setDocCategory, qNoInvM, qInvM, qExpiredM, iPaidM, iUnpaidM, iOverdueM, kpiForPanel, panelItems) => (
    <div style={{ padding: "32px", background: "#f5f6fa", minHeight: "100vh" }}>
      <h2 style={{ color: "#3a3a3a", marginBottom: 8 }}>{isTeam ? "กราฟทีม" : "กราฟทั้งหมด"}</h2>
      {isTeam && (
        <div style={{ maxWidth: '300px', marginBottom: '20px' }}>
          <Form.Select
            value={selectedTeamId}
            onChange={(e) => setSelectedTeamId(e.target.value)}
            disabled={!user?.teams?.length}
          >
            {user?.teams?.map((t) => (
              <option key={t.team_id} value={t.team_id}>
                {t.team_name}
              </option>
            ))}
          </Form.Select>
        </div>
      )}
      {loadingDashboard || (isTeam && !selectedTeamId) ? (
        <div className="text-center p-5">
          <Spinner animation="border" />
          <p className="mt-2">{isTeam && !selectedTeamId ? "กรุณาเลือกทีม" : "กำลังโหลดข้อมูล..."}</p>
        </div>
      ) : (
        <>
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
          <div style={{ display: "flex", alignItems: "flex-start", gap: 32, marginTop: -100, flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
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
            <div style={{
                flex: "0 0 420px",
                background: "#fff",
                borderRadius: 12,
                boxShadow: "0 2px 8px #eee",
                padding: 24,
              }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, gap: 8, flexWrap: "wrap" }}>
                <h2 style={{ color: "#3a3a3a", margin: 0 }}>เอกสารที่ออก</h2>
                <div style={{ display: "flex", gap: 8 }}>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                    style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #d1d5db", fontSize: 14, background: "#fff" }}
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
                    style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #d1d5db", fontSize: 14, background: "#fff" }}
                    title="ปี"
                  >
                    {[thisYear, thisYear - 1, thisYear - 2].map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(Number(e.target.value))}
                    style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #d1d5db", fontSize: 14, background: "#fff" }}
                    title="เดือน"
                  >
                    <option value={0}>ทั้งปี</option>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <option key={m} value={m}>{TH_MONTHS[m]}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div style={{ overflowY: "auto", maxHeight: 600 }}>
                {(() => {
                  const totalCount = panelItems.reduce((sum, item) => sum + item.count, 0);
                  return panelItems.map((item) => (
                    <div key={item.key} style={{ marginBottom: 24, marginRight: 16 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 16, color: "#222" }}>
                        <span>{item.label}</span>
                        <span style={{ fontWeight: 600, fontSize: 18 }}>
                          {fmtMoney(item.amount)} <span style={{ fontSize: 14, color: "#888" }}>บาท</span>
                        </span>
                      </div>
                      <div style={{ height: 6, background: "#e5e7eb", borderRadius: 3, margin: "8px 0", position: "relative", overflow: "hidden" }}>
                        {totalCount > 0 && (
                          <div style={{ position: "absolute", left: 0, top: 0, height: "100%", width: `${Math.min(100, Math.round((item.count / totalCount) * 100))}%`, background: "linear-gradient(90deg, #4ade80 60%, #22c55e 100%)", borderRadius: 3, transition: "width 0.3s" }}/>
                        )}
                      </div>
                      <div style={{ color: "#888", fontSize: 15 }}>{fmtInt(item.count)} รายการ</div>
                    </div>
                  ));
                })()}
              </div>
            </div>
          </div>
          <DebtorsTracked companyId={companyId} teamId={isTeam ? selectedTeamId : null} year={selectedYear} />
        </>
      )}
    </div>
  );

  return (
    <Container fluid className="py-5" style={{ maxWidth: "98vw", width: "100%" }}>
      <NavbarWithSidebar />
      <h1 className="text-center mb-4 mt-2">
        🏢 {summary.company_name || "ไม่พบชื่อบริษัท"}
      </h1>

      {/* Team Dashboard */}
      {renderDashboardSection(true, teamKpis, teamMonthlyChartData, teamReceiptsMonthly, teamTops, teamDocCategory, setTeamDocCategory, teamQNoInvM, teamQInvM, teamQExpiredM, teamIPaidM, teamIUnpaidM, teamIOverdueM, teamKpiForPanel, teamPanelItems)}

      {/* Tables */}
      <Row className="mb-3" style={{ justifyContent: "center" }}>
        <Col xs={12} style={{ maxWidth: "1400px" }}>
          <h4
            className="p-2"
            style={{
              background: "#ffffffff",
              border: "none",
              borderRadius: "1rem",
              boxShadow: "0 4px 16px 0 rgba(0,0,0,0.10)",
              width: "100%",
              margin: "0 auto",
              maxWidth: "1300px",
            }}
          >
            <div
              style={{
                display: "flex",
                gap: "3rem",
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  style={{
                    padding: "0.8rem 2rem",
                    border: "none",
                    borderRadius: "0.75rem",
                    background: activeTab === tab.key ? "#ff6b6b" : "transparent",
                    color: activeTab === tab.key ? "#fff" : "#000000c1",
                    fontSize: "1.1rem",
                    cursor: "pointer",
                    transition: "background 0.2s",
                    minWidth: "200px",
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </h4>
        </Col>
      </Row>
      <Row style={{ justifyContent: "center" }}>
        <Col xs={11} style={{ maxWidth: "2000px" }}>
          <div
            style={{
              borderRadius: "1rem",
              boxShadow: "0 2px 8px #eee",
              width: "100%",
              margin: "0 auto",
              maxWidth: "2000px",
            }}
          >
            <Card.Body style={{ minHeight: "300px" }}>
              {renderTabContent()}
            </Card.Body>
          </div>
        </Col>
      </Row>

      {/* Dashboard for all */}
      {renderDashboardSection(false, allKpis, allMonthlyChartData, allReceiptsMonthly, allTops, allDocCategory, setAllDocCategory, allQNoInvM, allQInvM, allQExpiredM, allIPaidM, allIUnpaidM, allIOverdueM, allKpiForPanel, allPanelItems)}
    </Container>
  );
}

export default CompanyDashboard;