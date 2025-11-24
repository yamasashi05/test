import React, { useEffect, useState, useMemo } from "react";
import { Row, Col, Card, Spinner } from "react-bootstrap";
import {
  PieChart,
  Pie,
  Cell,
  Legend,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import axios from "axios";
import "bootstrap-icons/font/bootstrap-icons.css";
import socket from "../socket"; // ✅ นำเข้า socket.io client

const COLORS = ["#ffc107", "#28a745", "#dc3545", "#17a2b8"];

function QuotationChart({ team_id, company_id }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem("token");

  const fetchSummary = async () => {
    if (!team_id || !company_id) return;
    setLoading(true);

    const headers = { Authorization: `Bearer ${token}` };

    try {
      // ================================
      // 🔵 MODE: ALL companies
      // ================================
      if (company_id === "all") {
        console.log("📌 Fetching ALL companies summary...");

        // โหลดรายชื่อบริษัททั้งหมด
        const listRes = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company`,
          { headers }
        );

        const companies = Array.isArray(listRes.data) ? listRes.data : [];
        if (!companies.length) {
          setSummary(null);
          setLoading(false);
          return;
        }

        // ยิงขอสรุปจากทุกบริษัท
        const allSummaries = await Promise.all(
          companies.map(async (c) => {
            try {
              const res = await axios.get(
                `${process.env.REACT_APP_API_URL}/api/quotations/summary`,
                {
                  params: {
                    team_id,
                    company_id: c.id,
                  },
                  headers,
                }
              );
              return res.data;
            } catch (err) {
              console.warn("⚠ Error summary for company:", c.id, err);
              return null;
            }
          })
        );

        // รวมเฉพาะบริษัทที่สำเร็จ
        const valid = allSummaries.filter((s) => s && typeof s === "object");

        // สรุปรายการรวม
        const merged = {
          total_quotations: valid.reduce(
            (a, b) => a + Number(b.total_quotations || 0),
            0
          ),
          total_amount: valid.reduce(
            (a, b) => a + Number(b.total_amount || 0),
            0
          ),
          this_month_total: valid.reduce(
            (a, b) => a + Number(b.this_month_total || 0),
            0
          ),
          total_wht: valid.reduce((a, b) => a + Number(b.total_wht || 0), 0),

          status_counts: {
            draft: valid.reduce(
              (a, b) => a + Number(b.status_counts?.draft || 0),
              0
            ),
            approved: valid.reduce(
              (a, b) => a + Number(b.status_counts?.approved || 0),
              0
            ),
            cancelled: valid.reduce(
              (a, b) => a + Number(b.status_counts?.cancelled || 0),
              0
            ),
            sent: valid.reduce(
              (a, b) => a + Number(b.status_counts?.sent || 0),
              0
            ),
          },
        };

        setSummary(merged);
        return;
      }

      // ================================
      // 🟩 MODE: SINGLE COMPANY
      // ================================
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/quotations/summary`,
        {
          params: { team_id, company_id },
          headers,
        }
      );

      setSummary(res.data);
    } catch (err) {
      console.error("❌ Error fetching summary:", err);
      setSummary(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (team_id && company_id) fetchSummary();
  }, [team_id, company_id]);

  // ✅ เพิ่ม listener สำหรับ socket
  useEffect(() => {
    console.log("📊 summary updated:", summary);
  }, [summary]);

  useEffect(() => {
    if (!team_id || !company_id) return;

    const handle = (msg) => {
      console.log("📡 socket event รับ:", msg);
      fetchSummary();
    };

    socket.on("quotationCreated", handle);
    socket.on("quotationUpdated", handle);
    socket.on("quotationDeleted", handle);
    socket.on("quotationStatusUpdated", handle);

    return () => {
      socket.off("quotationCreated", handle);
      socket.off("quotationUpdated", handle);
      socket.off("quotationDeleted", handle);
      socket.off("quotationStatusUpdated", handle);
    };
  }, [team_id, company_id]); // ✅ รอ team_id/company_id พร้อมก่อนค่อย bind socket

  const statusData = useMemo(() => {
    const counts = summary?.status_counts || {};
    return [
      { name: "Draft", value: parseFloat(counts.draft || 0) },
      { name: "Approved", value: parseFloat(counts.approved || 0) },
      { name: "Cancelled", value: parseFloat(counts.cancelled || 0) },
      { name: "Sent", value: parseFloat(counts.sent || 0) },
    ];
  }, [summary]);

  if (loading)
    return (
      <div className="text-center my-4">
        <Spinner animation="border" variant="primary" />
      </div>
    );

  if (!summary)
    return (
      <div className="text-danger text-center my-4">
        ❌ ไม่สามารถโหลดข้อมูลสรุปใบเสนอราคาได้
      </div>
    );

  return (
    <>
      {/* <pre>{JSON.stringify(statusData, null, 2)}</pre> */}

      <h5 className="mb-3">📊 ภาพรวมใบเสนอราคาของทีม</h5>
      <Row className="mb-4 g-3">
        <Col md={3} sm={6}>
          <Card className="shadow-sm text-center border-success">
            <Card.Body>
              <i className="bi bi-file-earmark-text fs-2 text-success mb-2" />
              <h6 className="text-muted">จำนวนใบเสนอราคา</h6>
              <h4>{summary.total_quotations}</h4>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} sm={6}>
          <Card className="shadow-sm text-center border-primary">
            <Card.Body>
              <i className="bi bi-currency-dollar fs-2 text-primary mb-2" />
              <h6 className="text-muted">ยอดรวมทั้งหมด</h6>
              <h4>{(summary.total_amount || 0).toLocaleString()} ฿</h4>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} sm={6}>
          <Card className="shadow-sm text-center border-warning">
            <Card.Body>
              <i className="bi bi-calendar-event fs-2 text-warning mb-2" />
              <h6 className="text-muted">ยอดเดือนนี้</h6>
              <h4>{(summary.this_month_total || 0).toLocaleString()} ฿</h4>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3} sm={6}>
          <Card className="shadow-sm text-center border-danger">
            <Card.Body>
              <i className="bi bi-receipt fs-2 text-danger mb-2" />
              <h6 className="text-muted">ยอดหัก ณ ที่จ่าย</h6>
              <h4>{(summary.total_wht || 0).toLocaleString()} ฿</h4>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row className="my-3">
        <Col md={6} lg={4}>
          <Card className="shadow-sm border-0">
            <Card.Body>
              <Card.Title className="fw-bold text-center">
                📊 สถานะใบเสนอราคา
              </Card.Title>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {statusData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </Card.Body>
            <p></p>
            <Card.Footer className="text-end text-muted small">
              ยอดรวม: ฿{parseFloat(summary?.total_amount || 0).toLocaleString()}
            </Card.Footer>
          </Card>
        </Col>
      </Row>

      <p></p>
    </>
  );
}

export default QuotationChart;
