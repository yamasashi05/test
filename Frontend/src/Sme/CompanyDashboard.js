// src/Sme/CompanyDashboard.js

import React, { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import axios from "axios";
import Swal from "sweetalert2";
import io from "socket.io-client";
import { Container, Row, Col, Card, Spinner } from "react-bootstrap";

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

function TabNavigation() {
  const { companyId } = useParams();

  const [activeTab, setActiveTab] = useState("quotation");
  const [loading, setLoading] = useState(true);

  // (ถ้ามีระบบ user/team จริง ให้เซ็ตจาก context/auth)
  const [user] = useState(null);

  const token = localStorage.getItem("token");
  const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {};

  const reportsBase = `${process.env.REACT_APP_API_URL}/api/dashboardsme`;
  const thisYear = new Date().getFullYear();

  // ปีที่เลือกบนหน้าจอ (ใช้กับกราฟและ API)
  const [selectedYear, setSelectedYear] = useState(thisYear);
  // เดือนที่เลือกสำหรับฟิลเตอร์การ์ด (0 = ทั้งปี, 1..12 = เดือน)
  const [selectedMonth, setSelectedMonth] = useState(0);

  // สถานะโหลดส่วน dashboard
  const [loadingDashboard, setLoadingDashboard] = useState(true);

  // ใบเสร็จรายเดือน (สำหรับกราฟ)
  const [receiptsMonthly, setReceiptsMonthly] = useState([]);

  // Summary บริษัท
  const [summary, setSummary] = useState({
    sales_today: 0,
    sales_month: 0,
    sales_year: 0,
    net_income: 0,
    total_expense: 0,
    company_name: "",
  });

  // KPI รวม
  const [kpis, setKpis] = useState({
    quotations_count: 0,
    quotations_total: 0,
    invoices_count: 0,
    invoices_total: 0,
    receipts_count: 0,
    receipts_total: 0,
  });

  // เก็บ "รายการดิบ" ของ subset ที่ต้องใช้คำนวน
  const [qNoInvArr, setQNoInvArr] = useState([]); // ใบเสนอราคา: รอลูกค้าตอบรับ  (ควรมี quotation_date)
  const [qInvArr, setQInvArr] = useState([]); // ใบเสนอราคา: ลูกค้ายอมรับแล้ว (มีใบแจ้งหนี้, มี invoice_date)
  const [qExpiredArr, setQExpiredArr] = useState([]); // ใบเสนอราคา: พ้นกำหนด (มี quotation_date / expire_date)
  const [iPaidArr, setIPaidArr] = useState([]); // ใบแจ้งหนี้: รับชำระครบ   (มี invoice_date)
  const [iUnpaidArr, setIUnpaidArr] = useState([]); // ใบแจ้งหนี้: ยังไม่ครบ     (มี invoice_date)
  const [iOverdueArr, setIOverdueArr] = useState([]); // ใบแจ้งหนี้: พ้นกำหนดและยังไม่ครบ (มี invoice_date/due_date)

  // รายเดือน (สำหรับกราฟ – ใบเสนอราคา/ใบแจ้งหนี้)
  const [monthly, setMonthly] = useState([]);

  // Top สำหรับกราฟวงกลม
  const [tops, setTops] = useState({ products: [], customers: [], revenue: [] });

  // ------- utils -------
  const fmtMoney = (n) =>
    Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInt = (n) => Number(n || 0).toLocaleString("th-TH");
  const thMonth = (m) => TH_MONTHS[m] || m;

  const monthlyChartData = useMemo(
    () =>
      monthly.map((m) => ({
        month: thMonth(m.month),
        quotations_total: Number(m.quotations_total || 0),
        invoices_total: Number(m.invoices_total || 0),
        quotations_count: Number(m.quotations_count || 0),
        invoices_count: Number(m.invoices_count || 0),
      })),
    [monthly]
  );

  // ====== การ์ดแบบเลือกประเภทเอกสาร ======
  const [docCategory, setDocCategory] = useState("quotation"); // 'quotation' | 'invoice' | 'receipt' | 'creditnote'

  // helper รวมเงิน
  const sumBy = (rows, key) => rows.reduce((s, r) => s + Number(r?.[key] || 0), 0);
  // helper ยอดคงค้างของใบแจ้งหนี้
  const sumOutstanding = (rows) =>
    rows.reduce((s, r) => s + Math.max(0, Number(r.total || 0) - Number(r.paid_amount || 0)), 0);

  // === ฟังก์ชันช่วยฟิลเตอร์ตามเดือน (ถ้าข้อมูลไม่มีวันที่ จะปล่อยผ่าน) ===
  const getMonthFromDate = (v) => {
    if (!v) return null;
    if (v instanceof Date) return v.getMonth() + 1;
    const m = String(v).match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (!m) return null;
    const mm = Number(m[2]);
    return Number.isFinite(mm) ? mm : null;
  };

  const filterByMonth = (rows, dateKey) => {
    if (!selectedMonth) return rows; // 0 = ทั้งปี
    return rows.filter((r) => {
      const m = getMonthFromDate(r?.[dateKey]);
      // ถ้าไม่มีฟิลด์วันที่ ให้นับรวมไว้ก่อน เพื่อไม่ให้ตกหล่น
      if (m == null) return true;
      return m === selectedMonth;
    });
  };

  // === สร้างชุดข้อมูลที่ฟิลเตอร์ตามเดือนแล้ว ===
  const qNoInvM = useMemo(() => filterByMonth(qNoInvArr, "quotation_date"), [qNoInvArr, selectedMonth]);
  const qInvM = useMemo(() => filterByMonth(qInvArr, "invoice_date"), [qInvArr, selectedMonth]);
  const qExpiredM = useMemo(() => filterByMonth(qExpiredArr, "quotation_date"), [qExpiredArr, selectedMonth]);
  const iPaidM = useMemo(() => filterByMonth(iPaidArr, "invoice_date"), [iPaidArr, selectedMonth]);
  const iUnpaidM = useMemo(() => filterByMonth(iUnpaidArr, "invoice_date"), [iUnpaidArr, selectedMonth]);
  const iOverdueM = useMemo(() => filterByMonth(iOverdueArr, "invoice_date"), [iOverdueArr, selectedMonth]);

  const monthRow = useMemo(() => {
    if (!selectedMonth) return null; // ทั้งปี
    return (monthly || []).find(m => Number(m.month) === Number(selectedMonth)) || null;
  }, [monthly, selectedMonth]);

  const receiptMonthRow = useMemo(() => {
    if (!selectedMonth) return null; // ทั้งปี
    return (receiptsMonthly || []).find(r => Number(r.month) === Number(selectedMonth)) || null;
  }, [receiptsMonthly, selectedMonth]);

  const kpiForPanel = useMemo(() => ({
    quotations_total: selectedMonth ? Number(monthRow?.quotations_total || 0) : kpis.quotations_total,
    quotations_count: selectedMonth ? Number(monthRow?.quotations_count || 0) : kpis.quotations_count,
    invoices_total: selectedMonth ? Number(monthRow?.invoices_total || 0) : kpis.invoices_total,
    invoices_count: selectedMonth ? Number(monthRow?.invoices_count || 0) : kpis.invoices_count,
    receipts_total: selectedMonth ? Number(receiptMonthRow?.receipts_total || 0) : kpis.receipts_total,
    receipts_count: selectedMonth ? Number(receiptMonthRow?.receipts_count || 0) : kpis.receipts_count,
  }), [selectedMonth, monthRow, receiptMonthRow, kpis]);


  // === รายการ “บาท/รายการ” หลังฟิลเตอร์เดือนแล้ว ===
  const panelItems = useMemo(() => {
    if (docCategory === "quotation") {
      return [
        { key: "q_all", label: "ใบเสนอราคาที่ออก", amount: kpiForPanel.quotations_total, count: kpiForPanel.quotations_count, total: kpiForPanel.quotations_count },
        { key: "q_wait", label: "รอลูกค้าตอบรับ", amount: sumBy(qNoInvM, "total"), count: qNoInvM.length, total: kpiForPanel.quotations_count },
        { key: "q_accepted", label: "ลูกค้ายอมรับแล้ว", amount: sumBy(qInvM, "total"), count: qInvM.length, total: kpiForPanel.quotations_count },
        { key: "q_done", label: "ออกเอกสารต่อครบแล้ว", amount: sumBy(iPaidM, "total"), count: iPaidM.length, total: kpiForPanel.quotations_count },
        { key: "q_expired", label: "พ้นกำหนด", amount: sumBy(qExpiredM, "total"), count: qExpiredM.length, total: kpiForPanel.quotations_count },
      ];
    }
    if (docCategory === "invoice") {
      return [
        { key: "i_all", label: "ใบแจ้งหนี้ที่ออก", amount: kpiForPanel.invoices_total, count: kpiForPanel.invoices_count, total: kpiForPanel.invoices_count },
        { key: "i_paid", label: "ใบแจ้งหนี้ที่รับชำระแล้ว", amount: sumBy(iPaidM, "total"), count: iPaidM.length, total: kpiForPanel.invoices_count },
        { key: "i_wait", label: "ใบแจ้งหนี้ที่รอรับชำระ", amount: sumOutstanding(iUnpaidM), count: iUnpaidM.length, total: kpiForPanel.invoices_count },
        { key: "i_overdue", label: "ใบแจ้งหนี้ที่พ้นกำหนดชำระ", amount: sumOutstanding(iOverdueM), count: iOverdueM.length, total: kpiForPanel.invoices_count },
      ];
    }
    if (docCategory === "receipt") {
        const noReceiptList = iUnpaidM.filter((r) => Number(r.paid_amount || 0) === 0);
        return [
            { key: "r_no_receipt", label: "ใบแจ้งหนี้ที่ยังไม่ออกใบเสร็จ", amount: sumBy(noReceiptList, "total"), count: noReceiptList.length },
            { key: "r_all", label: "ใบเสร็จที่ออก", amount: kpiForPanel.receipts_total, count: kpiForPanel.receipts_count },
        ];
    }
    if (docCategory === "creditnote") {
        return [
            { key: "cn_all", label: "ใบลดหนี้ทั้งหมด", amount: 0, count: 0 }, // Placeholder
        ];
    }
    return [];
  }, [docCategory, kpis, qNoInvM, qInvM, qExpiredM, iPaidM, iUnpaidM, iOverdueM]);

  // -------- โหลดข้อมูล summary เดิมของบริษัท --------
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

  // -------- โหลด KPI + รายเดือน + ตัวนับ + Tops (ตามปีที่เลือก) --------
  const fetchDashboardData = async (yearArg = selectedYear) => {
    setLoadingDashboard(true);
    try {
      const params = { year: yearArg, company_id: companyId };
      if (user?.team_id) params.team_id = user.team_id;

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

      setKpis({
        quotations_count: qSum.data?.count || 0,
        quotations_total: qSum.data?.total_amount || 0,
        invoices_count: iSum.data?.count || 0,
        invoices_total: iSum.data?.total_amount || 0,
        receipts_count: rSum.data?.count || 0,
        receipts_total: rSum.data?.total_amount || 0,
      });

      setMonthly(monthlySum.data || []);
      setReceiptsMonthly(rMonthly.data || []);

      // เก็บชุดย่อยไว้ใช้คำนวน “บาท/รายการ”
      setQNoInvArr(qNoInv.data || []);
      setQInvArr(qInv.data || []);
      setQExpiredArr(qExpired.data || []);
      setIUnpaidArr(iUnpaid.data || []);
      setIPaidArr(iPaid.data || []);
      setIOverdueArr(iOverdue.data || []);

      setTops({
        products: pTop.data || [],
        customers: cTop.data || [],
        revenue: rTop.data || [],
      });
    } catch (e) {
      console.error("fetchDashboardData error:", e);
      setReceiptsMonthly([]);
    } finally {
      setLoadingDashboard(false);
    }
  };

  useEffect(() => {
    const loadAll = async () => {
      await fetchCompanyBox();
      await fetchDashboardData(selectedYear);
    };
    loadAll();

    socket.on("companyDataUpdated", (data) => {
      if (data.company_id === Number(companyId)) {
        fetchCompanyBox();
        fetchDashboardData(selectedYear);
      }
    });
    return () => socket.off("companyDataUpdated");
  }, [companyId, user?.team_id]);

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
    switch (activeTab) {
      case "quotation":
        return <QuotationPage companyId={companyId} hideNavbar hideChart />;
      case "delivery":
        return <InvoicePage companyId={companyId} hideNavbar hideChart />;
      case "receipt":
        return <ReceiptPage companyId={companyId} hideNavbar hideChart />;
      case "creditnote":
        return <CreditNotePage companyId={companyId} hideNavbar hideChart />;
      case "customer":
        return <CustomersPage companyId={companyId} hideNavbar hideChart />;
      default:
        return null;
    }
  };

  return (
    <Container fluid className="py-5" style={{ maxWidth: "98vw", width: "100%" }}>
      <h1 className="text-center mb-4 mt-2">
        🏢 {summary.company_name || "ไม่พบชื่อบริษัท"}
      </h1>
      <NavbarWithSidebar />

      {/* Tabs */}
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

      {/* Tab content */}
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

      {/* Dashboard section */}
      <div style={{ padding: "32px", background: "#f5f6fa", minHeight: "100vh", }}>
        <div style={{ display: "flex", gap: 32, alignItems: "flex-start", marginTop: 100 }}>
          {/* กราฟรายเดือน + ตัวเลือกปี (force remount ด้วย key เพื่อ sync ปีจากการ์ด) */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <Graph
              key={selectedYear}
              data={monthlyChartData}
              receiptsData={receiptsMonthly}
              loading={loadingDashboard}
              initialYear={selectedYear}
              onFiltersChange={({ year }) => {
                setSelectedYear(year);
                setSelectedMonth(0); // เปลี่ยนปีแล้วรีเซ็ตเดือนเป็นทั้งปี
                fetchDashboardData(year);
              }}
            />
          </div>

          {/* การ์ดแบบเลือกประเภทเอกสาร + ปี + เดือน */}
          <div
            style={{
              
              background: "#fff",
              borderRadius: 12,
              boxShadow: "0 2px 8px #eee",
              padding: 24,
              
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, gap: 8, flexWrap: "wrap", }}>
              <h2 style={{ color: "#3a3a3a", margin: 0 }}>เอกสารที่ออก</h2>

              <div style={{ display: "flex", gap: 8, }}>
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: "1px solid #d1d5db",
                    fontSize: 14,
                    background: "#fff",
                    
                  }}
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
                    fetchDashboardData(y);
                  }}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: "1px solid #d1d5db",
                    fontSize: 14,
                    background: "#fff",
                    
                  }}
                  title="ปี"
                >
                  {/* สามารถเปลี่ยนเป็นลิสต์เฉพาะปีที่ระบบมีข้อมูลก็ได้ */}
                  {[thisYear, thisYear - 1, thisYear - 2].map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>

                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 8,
                    border: "1px solid #d1d5db",
                    fontSize: 14,
                    background: "#fff",
                    
                  }}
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
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: 16,
                        color: "#222",
                      }}
                    >
                      <span>{item.label}</span>
                      <span style={{ fontWeight: 600, fontSize: 18 }}>
                        {fmtMoney(item.amount)}{" "}
                        <span style={{ fontSize: 14, color: "#888" }}>บาท</span>
                      </span>
                    </div>
                    <div
                      style={{
                        height: 6,
                        background: "#e5e7eb",
                        borderRadius: 3,
                        margin: "8px 0",
                        position: "relative",
                        overflow: "hidden",
                      }}
                    >
                      {/* Progress bar: green width by % of all items in panel */}
                      {totalCount > 0 && (
                        <div
                          style={{
                            position: "absolute",
                            left: 0,
                            top: 0,
                            height: "100%",
                            width: `${Math.min(100, Math.round((item.count / totalCount) * 100))}%`,
                            background: "linear-gradient(90deg, #4ade80 60%, #22c55e 100%)",
                            borderRadius: 3,
                            transition: "width 0.3s",
                          }}
                        />
                      )}
                    </div>
                    <div style={{ color: "#888", fontSize: 15 }}>
                      {fmtInt(item.count)} รายการ
                    </div>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>

        {/* กราฟวงกลม 3 ใบ */}
        <div>
          <h2 style={{ color: "#3a3a3a", marginBottom: 8, marginTop: 50 }}>
            กราฟแสดงข้อมูล
          </h2>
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

        <div>
          <DebtorsTracked companyId={companyId} teamId={user?.team_id} year={selectedYear} />
        </div>
      </div>
    </Container>
  );
}

export default TabNavigation;