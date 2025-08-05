import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Container,
  Row,
  Col,
  Card,
  Spinner,
  Alert,
  Badge,
} from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";
import io from "socket.io-client";
import NavbarWithSidebar from "../Sme/NavbarWithSidebar";

import QuotationPage from "../pages/sales/QuotationPage";
import InvoicePage from "../pages/sales/InvoicePage";
import ReceiptPage from "../pages/sales/RecieptPage";
import CreditNotePage from "../pages/sales/CreditNotePage";

const socket = io(process.env.REACT_APP_API_URL);

function TabNavigation() {
  const { companyId } = useParams();
  const [quotations, setQuotations] = useState([]);
  const [activeTab, setActiveTab] = useState("quotation");
  const [user, setUser] = useState(null);
  const [summary, setSummary] = useState({
    sales_today: 0,
    sales_month: 0,
    sales_year: 0,
    net_income: 0,
    total_expense: 0,
    company_name: "",
  });
  // State สำหรับนับจำนวน quotation_no
    const [quotationNoCount, setQuotationNoCount] = useState({
      with: 0,
      without: 0,
    });

  const [quotes, setQuotes] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [charts, setCharts] = useState({ sales: [], expenses: [] });
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  const fetchData = async () => {
    try {
      const [sumRes, quoteRes, taskRes, chartRes] = await Promise.all([
        axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}/summary`,
          { headers }
        ),
        axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}/quotes`,
          { headers }
        ),
        axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}/tasks`,
          { headers }
        ),
        axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}/charts`,
          { headers }
        ),
      ]);
      console.log("Summary:", sumRes.data); // 👉 ดูว่ามี company_name หรือไม่

      setSummary(sumRes.data || {});
      setQuotes(quoteRes.data || []);
      setTasks(taskRes.data || []);
      setCharts({
        sales: chartRes.data.map((c) => ({
          date: `${c.month}/${c.year}`,
          amount: c.total_income || 0,
        })),
        expenses: chartRes.data.map((c) => ({
          date: `${c.month}/${c.year}`,
          amount: c.total_expense || 0,
        })),
      });
    } catch {
      Swal.fire("ผิดพลาด", "โหลดข้อมูลบริษัทไม่สำเร็จ", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const loadAll = async () => {
      await fetchData();
    };
    loadAll();

    socket.on("companyDataUpdated", (data) => {
      if (data.company_id === parseInt(companyId)) fetchData();
    });

    return () => socket.off("companyDataUpdated");
  }, [companyId]);

  if (loading)
    return <Spinner animation="border" className="mt-4 mx-auto d-block" />;

  const tabs = [
    { key: "quotation", label: "📄 ใบเสนอราคา" },
    { key: "delivery", label: "📦 ใบส่งของ/แจ้งหนี้" },
    { key: "receipt", label: "🧾 ใบเสร็จรับเงิน" },
    { key: "creditnote", label: "🔁 ใบลดหนี้" },
    { key: "customer", label: "👥 ลูกค้า" },
  ];

  // ✅ นับจำนวนใบเสนอราคาว่ามี quotation_no กี่อันและไม่มีกี่อัน
    const fetchQuotations = async () => {
      if (!user?.team_id || !companyId) return;
      setLoading(true);
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/quotations`,
          {
            params: { team_id: user.team_id, company_id: companyId, limit: 100 },
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        let data = res.data?.data || [];
        // กรองข้อมูลซ้ำด้วย id (unique by id)
        const uniqueData = Object.values(
          data.reduce((acc, cur) => {
            acc[cur.id] = cur;
            return acc;
          }, {})
        );
        setQuotations(uniqueData);
        // นับจำนวน quotation_no, invoice_ref, receipt_ref
        const withQuotationNo = uniqueData.filter((q) => q.quotation_no).length;
        const withoutQuotationNo = uniqueData.filter(
          (q) => !q.quotation_no
        ).length;
        const withInvoiceRef = uniqueData.filter((q) => q.invoice_ref).length;
        const withoutInvoiceRef = uniqueData.filter((q) => !q.invoice_ref).length;
        const withReceiptRef = uniqueData.filter((q) => q.receipt_ref).length;
        const withoutReceiptRef = uniqueData.filter((q) => !q.receipt_ref).length;
        setQuotationNoCount({
          with: withQuotationNo,
          without: withoutQuotationNo,
          invoiceWith: withInvoiceRef,
          invoiceWithout: withoutInvoiceRef,
          receiptWith: withReceiptRef,
          receiptWithout: withoutReceiptRef,
        });
        console.log(
          `มี quotation_no: ${withQuotationNo} ไม่มี quotation_no: ${withoutQuotationNo}`
        );
        console.log(
          `มี invoice_ref: ${withInvoiceRef} ไม่มี invoice_ref: ${withoutInvoiceRef}`
        );
        console.log(
          `มี receipt_ref: ${withReceiptRef} ไม่มี receipt_ref: ${withoutReceiptRef}`
        );
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
      
    };



  const renderTabContent = () => {
    switch (activeTab) {
      case "quotation":
        return (
          <QuotationPage
            companyId={companyId}
            hideNavbar={true}
            hideChart={true}
          />
        );
      case "delivery":
        return (
          <InvoicePage
            companyId={companyId}
            hideNavbar={true}
            hideChart={true}
          />
        );
      case "receipt":
        return (
          <ReceiptPage
            companyId={companyId}
            hideNavbar={true}
            hideChart={true}
          />
        );
      case "creditnote":
        return (
          <CreditNotePage
            companyId={companyId}
            hideNavbar={true}
            hideChart={true}
          />
        );
      case "customer":
        return <div>เนื้อหาลูกค้า</div>;
      default:
        return null;
    }
  };

  return (
    <Container
      fluid
      className="py-5"
      style={{ maxWidth: "98vw", width: "100%" }}
    >
      <h1 className="text-center mb-4 mt-2">
        🏢 Dashboard บริษัท {summary.company_name || "ไม่พบชื่อบริษัท"}
      </h1>
      <NavbarWithSidebar />
      <Row className="mb-3" style={{ justifyContent: "center" }}>
        <Col xs={15} style={{ maxWidth: "1400px" }}>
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

                    background:
                      activeTab === tab.key ? "#ff6b6b" : "transparent",
                    color: activeTab === tab.key ? "#fff" : "#000000c1",
                    fontSize: "1.1rem",
                    cursor: "pointer",
                    transition: "background 0.2s",
                    minWidth: "200px",
                  }}
                >
                  {tab.label }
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

      <Row>
        <Col md={6}>
          <Card>
            <Card.Header>📊 กราฟยอดขาย</Card.Header>
            <Card.Body>
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={charts?.sales || []}>
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="amount" fill="#28a745" />
                </BarChart>
              </ResponsiveContainer>
            </Card.Body>
          </Card>
        </Col>

        <Col md={6}>
          <Card>
            <Card.Header>📈 กราฟค่าใช้จ่าย</Card.Header>
            <Card.Body>
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={charts?.expenses || []}>
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="amount" stroke="#dc3545" />
                </LineChart>
              </ResponsiveContainer>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}

export default TabNavigation;
