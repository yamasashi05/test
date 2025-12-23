import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import {
  Table,
  Container,
  Row,
  Col,
  Form,
  Button,
  Pagination,
  Spinner,
} from "react-bootstrap";
import Swal from "sweetalert2";
import { useParams } from "react-router-dom";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";
import QuotationSidebar from "./QuotationSidebar";
import NavbarWithSidebar from "./NavbarWithSidebar";
import QuotationChart from "./QuotationChart";
import ExportModal from "./ExportModal";
import socket from "../socket";
import { motion } from "framer-motion";
import dayjs from "dayjs";
import { Dropdown, ButtonGroup } from "react-bootstrap";
import { useLocation } from "react-router-dom";

function QuotationPage({
  companyId: propCompanyId,
  hideNavbar,
  hideChart,
  teamId,
  onTeamChange,
  readOnly,
}) {
  const params = useParams();
  const companyId = propCompanyId || params.companyId;
  const token = localStorage.getItem("token");

  // State
  const [user, setUser] = useState(null);

  const [quotations, setQuotations] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [showSidebar, setShowSidebar] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editData, setEditData] = useState(null);
  const [company, setCompany] = useState({});
  const [tabFilter, setTabFilter] = useState("all");
  const [quotationNoCount, setQuotationNoCount] = useState({
    with: 0,
    without: 0,
    invoiceWith: 0,
    invoiceWithout: 0,
    receiptWith: 0,
    receiptWithout: 0,
  });
  const [sortConfig, setSortConfig] = useState({ key: "id", direction: "asc" });

  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const locale = (localStorage.getItem("language") || "th")
    .toLowerCase()
    .startsWith("en")
    ? "en-US"
    : "th-TH";

  // ✅ ฟอร์แมตเงินให้มีทศนิยม 2 ตำแหน่ง
  const fmtMoney = (n) =>
    num(n).toLocaleString(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  // ฟังก์ชันนับจำนวนแต่ละสถานะ
  const getQStatus = (q) =>
    (q.quotation_status || q.status || "").toLowerCase();
  // Invoice status helper (use only invoice status, not quotation status)
  const getInvoiceStatus = (q) => (q.invoice_status || "").toLowerCase();
  const countDraft = quotations.filter(
    (q) => q.quotation_status === "draft"
  ).length;
  const countApproved = quotations.filter(
    (q) => q.quotation_status === "approved"
  ).length;
  const countCancelled = quotations.filter(
    (q) => q.quotation_status === "cancelled"
  ).length;

  const applySort = (data, key, direction) => {
    return data.sort((a, b) => {
      let aVal = 0;
      let bVal = 0;

      if (key === "subtotal") {
        aVal = parseFloat(a.subtotal) || 0;
        bVal = parseFloat(b.subtotal) || 0;
      } else if (key === "total") {
        aVal = parseFloat(a.total) || 0;
        bVal = parseFloat(b.total) || 0;
      } else {
        aVal = Number(a.id) || 0;
        bVal = Number(b.id) || 0;
      }

      return direction === "asc" ? aVal - bVal : bVal - aVal;
    });
  };

  const handleSort = (key) => {
    const direction =
      sortConfig.key === key && sortConfig.direction === "asc" ? "desc" : "asc";
    setSortConfig({ key, direction });
    setQuotations((prev) => applySort([...prev], key, direction));
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return "↕️";
    return sortConfig.direction === "asc" ? "⬇️" : "⬆️";
  };

  // พ้นกำหนด: ถ้า expire_date < วันนี้ และสถานะไม่ใช่ cancelled
  const countExpired = quotations.filter(
    (q) =>
      q.expire_date &&
      dayjs(q.expire_date).isBefore(dayjs(), "day") &&
      getQStatus(q) !== "cancelled"
  ).length;

  // Auth check
  useEffect(() => {
    if (!token) {
      Swal.fire("หมดอายุ", "กรุณาเข้าสู่ระบบใหม่", "warning").then(() => {
        window.location.href = "/login";
      });
    }
  }, [token]);

  // Socket setup
  useEffect(() => {
    socket.on("connect", () => console.log("📡 Connected"));
    socket.on("disconnect", () => console.log("⚠️ Disconnected"));
    socket.io.on("reconnect", () => console.log("📡 Reconnected"));
    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.io.off("reconnect");
    };
  }, []);

  // Fetch user + teams info
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
        if (res.data?.teams?.length > 0 && !teamId) {
          const firstTeam = res.data.teams[0];
          if (onTeamChange) onTeamChange(firstTeam.team_id);
        }
      } catch (err) {
        console.error(err);
      }
    };
    if (token) fetchUser();
  }, [token]);

  // Fetch company info
  useEffect(() => {
    if (!companyId) return;
    axios
      .get(`${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => setCompany(res.data || {}))
      .catch(() => setCompany({}));
  }, [companyId, token]);

  // Fetch quotations (by selectedTeamId, companyId)
  const fetchQuotations = async () => {
    if (!teamId) return;
    setLoading(true);

    try {
      const headers = { Authorization: `Bearer ${token}` };
      let allData = [];

      if (companyId === "all") {
        // 🔹 ดึงรายการบริษัททั้งหมด
        const listRes = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company`,
          { headers }
        );
        const companies = Array.isArray(listRes.data) ? listRes.data : [];

        for (const company of companies) {
          const params = {
            company_id: company.id,
            team_id: teamId,
            limit: 100,
          };
          const res = await axios.get(
            `${process.env.REACT_APP_API_URL}/api/quotations`,
            { params, headers }
          );
          console.log(res)
          const data = res.data?.data || [];
          allData.push(...data);
        }

      } else {
        const params = { company_id: companyId, team_id: teamId, limit: 100 };
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/quotations`,
          { params, headers }
        );
        allData = res.data?.data || [];
      }

      // ❌ ลบ duplicate
      const uniqueData = Object.values(
        allData.reduce((acc, cur) => {
          acc[cur.id] = cur;
          return acc;
        }, {})
      );

      // อัปเดต state
      setQuotations(
        applySort([...uniqueData], sortConfig.key, sortConfig.direction)
      );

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


    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (teamId && companyId) fetchQuotations();
  }, [teamId, companyId]);

  // Filter display
  useEffect(() => {
    let data = [...quotations];
    if (search) {
      const s = search.toLowerCase();
      data = data.filter(
        (q) =>
          q.customer_name?.toLowerCase().includes(s) ||
          q.quotation_no?.toLowerCase().includes(s) ||
          q.invoice_ref?.toLowerCase().includes(s) ||
          q.receipt_ref?.toLowerCase().includes(s)
      );
    }
    if (statusFilter) {
      data = data.filter((q) => getQStatus(q) === statusFilter.toLowerCase());
    }
    if (startDate) {
      data = data.filter(
        (q) => new Date(q.quotation_date) >= new Date(startDate)
      );
    }
    if (endDate) {
      data = data.filter(
        (q) => new Date(q.quotation_date) <= new Date(endDate)
      );
    }
    setFiltered(data);
    setCurrentPage(1);
  }, [search, statusFilter, startDate, endDate, quotations]);

  useEffect(() => {
    let data = [...quotations];

    if (tabFilter === "draft") {
      data = data.filter((q) => getQStatus(q) === "draft");
    } else if (tabFilter === "expired") {
      data = data.filter(
        (q) =>
          q.expire_date &&
          dayjs(q.expire_date).isBefore(dayjs(), "day") &&
          getQStatus(q) !== "cancelled"
      );
    } else if (tabFilter === "approved") {
      data = data.filter((q) => getQStatus(q) === "approved");
    } else if (tabFilter === "cancelled") {
      data = data.filter((q) => getQStatus(q) === "cancelled");
    }

    if (search) {
      const s = search.toLowerCase();
      data = data.filter(
        (q) =>
          q.customer_name?.toLowerCase().includes(s) ||
          q.quotation_no?.toLowerCase().includes(s) ||
          q.invoice_ref?.toLowerCase().includes(s) ||
          q.receipt_ref?.toLowerCase().includes(s)
      );
    }
    if (statusFilter) {
      data = data.filter((q) => getQStatus(q) === statusFilter.toLowerCase());
    }
    if (startDate) {
      data = data.filter(
        (q) => new Date(q.quotation_date) >= new Date(startDate)
      );
    }
    if (endDate) {
      data = data.filter(
        (q) => new Date(q.quotation_date) <= new Date(endDate)
      );
    }

    setFiltered(data);
    setCurrentPage(1);
  }, [tabFilter, quotations, search, statusFilter, startDate, endDate]);

  const handleToggleStatus = async (id, targetStatus) => {
    const statusText =
      targetStatus === "approved"
        ? "อนุมัติ (Approve)"
        : targetStatus === "draft"
          ? "กลับเป็นฉบับร่าง (Draft)"
          : "ยกเลิก (Cancelled)";

    const result = await Swal.fire({
      title: "ยืนยันการเปลี่ยนสถานะ?",
      text: `คุณต้องการเปลี่ยนสถานะเป็น "${statusText}" หรือไม่`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ใช่, เปลี่ยนสถานะ",
      cancelButtonText: "ยกเลิก",
    });

    if (!result.isConfirmed) return;

    try {
      const res = await axios.put(
        `${process.env.REACT_APP_API_URL}/api/quotations/${id}/status`,
        { status: targetStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const { invoice_ref } = res.data;
      toast.success(`สถานะใบเสนอราคาถูกเปลี่ยนเป็น ${statusText}`);
      setQuotations((prev) =>
        applySort(
          prev.map((q) =>
            q.id === id
              ? {
                ...q,
                status: targetStatus,
                quotation_status: targetStatus,
                invoice_ref: invoice_ref || q.invoice_ref,
              }
              : q
          ),
          sortConfig.key,
          sortConfig.direction
        )
      );
      socket.emit("quotationStatusUpdated", { id, newStatus: targetStatus });
    } catch (err) {
      toast.error("อัปเดตสถานะล้มเหลว");
    }
  };

  useEffect(() => {
    socket.on("quotationCreated", (data) => {
      toast.success(`📄 เพิ่มใบเสนอราคาสำเร็จ: ${data.quotation_no}`);
      setQuotations((prev) => {
        if (prev.some((q) => q.id === data.id)) {
          return applySort(
            prev.map((q) => (q.id === data.id ? data : q)),
            sortConfig.key,
            sortConfig.direction
          );
        }
        return applySort([data, ...prev], sortConfig.key, sortConfig.direction);
      });
    });
    socket.on("quotationUpdated", ({ id, ...rest }) => {
      toast(`✏️ แก้ไขใบเสนอราคาสำเร็จ (ID: ${id})`);
      setQuotations((prev) =>
        applySort(
          prev.map((q) => (q.id === id ? { ...q, ...rest } : q)),
          sortConfig.key,
          sortConfig.direction
        )
      );
    });
    socket.on("quotationStatusUpdated", ({ id, newStatus, invoice_ref }) => {
      setQuotations((prev) =>
        applySort(
          prev.map((q) =>
            q.id === id
              ? {
                ...q,
                status: newStatus,
                quotation_status: newStatus,
                invoice_ref,
              }
              : q
          ),
          sortConfig.key,
          sortConfig.direction
        )
      );
    });
    socket.on("quotationDeleted", ({ id }) => {
      toast(`🗑️ ลบใบเสนอราคาสำเร็จ (ID: ${id})`);
      setQuotations((prev) =>
        applySort(
          prev.filter((q) => q.id !== id),
          sortConfig.key,
          sortConfig.direction
        )
      );
    });
    return () => {
      socket.off("quotationStatusUpdated");
      socket.off("quotationCreated");
      socket.off("quotationUpdated");
      socket.off("quotationDeleted");
    };
  }, [teamId, companyId, sortConfig]);

  const pageCount = Math.ceil(filtered.length / rowsPerPage);
  const displayed = filtered.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );
  const sumFiltered = useMemo(() => {
    return filtered.reduce(
      (acc, inv) => {
        acc.subtotal += num(inv.subtotal);
        acc.total += num(inv.total);
        return acc;
      },
      { subtotal: 0, total: 0 }
    );
  }, [filtered]);
  // ✅ รวมยอดเฉพาะ "หน้าที่กำลังแสดง" (displayed)
  const sumDisplayed = useMemo(() => {
    return displayed.reduce(
      (acc, q) => {
        acc.subtotal += num(q.subtotal);
        acc.total += num(q.total);
        return acc;
      },
      { subtotal: 0, total: 0 }
    );
  }, [displayed]);


  return (
    <>
      {!hideNavbar && <NavbarWithSidebar />}
      <Container fluid className="mt-4">
        <Row className="mb-3">
          {!hideChart && (
            <QuotationChart team_id={teamId} company_id={companyId} />
          )}
          <Col>
            <Form.Control
              type="text"
              placeholder="ค้นหาลูกค้า"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col>
            <Form.Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">-- ทุกสถานะ --</option>
              <option value="draft">Draft</option>
              <option value="sent">Sent</option>
              <option value="approved">Approved</option>
              <option value="cancelled">Cancelled</option>
            </Form.Select>
          </Col>
          <Col>
            <Form.Select
              value={teamId || ""}
              onChange={(e) => {
                if (onTeamChange) onTeamChange(e.target.value);
                setCurrentPage(1);
              }}
              disabled={!user?.teams?.length}
            >
              {user?.teams?.map((t) => (
                <option key={t.team_id} value={t.team_id}>
                  {t.team_name}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col>
            <Form.Control
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </Col>
          <Col>
            <Form.Control
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </Col>
          <Col className="text-end">
            <Button variant="secondary" onClick={fetchQuotations}>
              🔄 Refresh
            </Button>
            {!readOnly && (
              <Button
                className="ms-2"
                variant="primary"
                onClick={() => setShowSidebar(true)}
                disabled={!teamId}
              >
                ➕ สร้าง
              </Button>
            )}
            <Button
              variant="success"
              disabled={selectedIds.length === 0}
              onClick={() => setShowModal(true)}
            >
              📤 Export ที่เลือก
            </Button>
            <ExportModal
              show={showModal}
              onClose={() => setShowModal(false)}
              quotationIds={selectedIds}
              isAllCompanies={companyId === "all"}
              reportTitle="รายงานใบเสนอราคา"
            />
          </Col>
        </Row>
        {!user?.teams?.length && (
          <Row>
            <Col>
              <div className="alert alert-warning">
                คุณยังไม่ได้สังกัดทีม กรุณาติดต่อผู้ดูแลระบบ
              </div>
            </Col>
          </Row>
        )}
        <Row className="mb-2">
          <Col xs={12} className="d-flex flex-column align-items-center">
            <div
              className="d-flex flex-wrap justify-content-center gap-2 py-2 mb-3 shadow-sm rounded-pill"
              style={{
                borderRadius: 32,
                minWidth: 330,
                boxShadow: "0 2px 12px #d3e0f6",
              }}
            >
              <Button
                size="md"
                className="px-4 fw-bold"
                variant={tabFilter === "all" ? "primary" : "outline-primary"}
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background:
                    tabFilter === "all"
                      ? "var(--bs-primary)"
                      : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("all")}
              >
                ทั้งหมด{" "}
                <span className="badge bg-light text-dark ms-1">
                  {quotations.length}
                </span>
              </Button>
              <Button
                size="md"
                className="px-4 fw-bold"
                variant={tabFilter === "draft" ? "warning" : "outline-warning"}
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background:
                    tabFilter === "draft"
                      ? "var(--bs-warning)"
                      : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("draft")}
              >
                รอตอบรับ{" "}
                <span className="badge bg-light text-dark ms-1">
                  {countDraft}
                </span>
              </Button>
              <Button
                size="md"
                className="px-4 fw-bold"
                variant={tabFilter === "expired" ? "danger" : "outline-danger"}
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background:
                    tabFilter === "expired"
                      ? "var(--bs-danger)"
                      : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("expired")}
              >
                พ้นกำหนด{" "}
                <span className="badge bg-light text-dark ms-1">
                  {countExpired}
                </span>
              </Button>
              <Button
                size="md"
                className="px-4 fw-bold"
                variant={
                  tabFilter === "approved" ? "success" : "outline-success"
                }
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background:
                    tabFilter === "approved"
                      ? "var(--bs-success)"
                      : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("approved")}
              >
                ยอมรับแล้ว{" "}
                <span className="badge bg-light text-dark ms-1">
                  {countApproved}
                </span>
              </Button>
              <Button
                size="md"
                className="px-4 fw-bold"
                variant={
                  tabFilter === "cancelled" ? "secondary" : "outline-secondary"
                }
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background:
                    tabFilter === "cancelled"
                      ? "var(--bs-secondary)"
                      : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("cancelled")}
              >
                ปฎิเสธแล้ว{" "}
                <span className="badge bg-light text-dark ms-1">
                  {countCancelled}
                </span>
              </Button>
            </div>
            <div
              className="text-center shadow-sm"
              style={{
                background: "var(--app-body-bg)",
                border: "1px solid #012974ff",
                borderRadius: 18,
                padding: "12px 32px",
                display: "inline-block",
                fontSize: 16,
                marginTop: 0,
                boxShadow: "0 2px 8px #f3f5fb",
              }}
            >
              <span style={{ color: "#0d6efd", fontWeight: "bold" }}>
                📄 ทั้งหมด: {quotations.length}
              </span>
              <span style={{ margin: "0 16px" }}>|</span>
              <span style={{ color: "#6c757d", fontWeight: "bold" }}>
                ไม่มี Invoice: {quotationNoCount.invoiceWithout ?? 0}
              </span>
              <span style={{ margin: "0 16px" }}>|</span>
              <span style={{ color: "#6c757d", fontWeight: "bold" }}>
                ไม่มีใบเสร็จ: {quotationNoCount.receiptWithout ?? 0}
              </span>
            </div>
          </Col>
        </Row>

        {loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" variant="primary" />
          </div>
        ) : (
          <Table striped bordered hover>
            <thead style={{ background: "#e8f0fe" }}>
              <tr
                className="align-middle text-center"
                style={{ fontSize: 16, fontWeight: 600 }}
              >
                <th>
                  <Form.Check
                    type="checkbox"
                    onChange={(e) =>
                      setSelectedIds(
                        e.target.checked ? filtered.map((q) => q.id) : []
                      )
                    }
                  />
                </th>

                <th style={{ width: 100 }}>อัปเดตสถานะ</th>

                <th
                  onClick={() => handleSort("id")}
                  style={{ cursor: "pointer" }}
                >
                  ใบเสนอราคา {getSortIcon("id")}
                </th>
                <th>วันที่</th>
                <th>เลขที่ใบแจ้งหนี้</th>
                <th>ชื่อลูกค้า</th>
                <th>รายละเอียด</th>
                <th>รหัสสินค้า</th>
                <th
                  className="text-center"
                  onClick={() => handleSort("subtotal")}
                  style={{ cursor: "pointer" }}
                >
                  ยอดรวม {getSortIcon("subtotal")}
                </th>
                <th
                  className="text-center"
                  onClick={() => handleSort("total")}
                  style={{ cursor: "pointer" }}
                >
                  ยอดสุทธิ {getSortIcon("total")}
                </th>
              </tr>
            </thead>
            <tbody>
              {displayed.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    className="text-center text-muted py-5"
                    style={{ fontSize: 18 }}
                  >
                    <i
                      className="bi bi-clipboard-x"
                      style={{ fontSize: 32, color: "#ced4da" }}
                    />{" "}
                    <br />
                    ไม่พบข้อมูลใบเสนอราคา
                  </td>
                </tr>
              ) : (
                displayed.map((q) => {
                  let trStyle = {};
                  let isExpired = false,
                    isNearlyExpired = false;

                  if (getQStatus(q) !== "cancelled" && q.expire_date) {
                    const exp = dayjs(q.expire_date);
                    const today = dayjs();
                    if (exp.isBefore(today, "day")) {
                      isExpired = true;
                    } else if (exp.diff(today, "day") <= 3) {
                      isNearlyExpired = true;
                    }
                  }

                  if (isExpired) {
                    trStyle.background = "#ffeaea";
                    trStyle.color = "#a20000";
                    trStyle.fontWeight = 600;
                  } else if (isNearlyExpired) {
                    trStyle.background = "#fffbe6";
                    trStyle.color = "#8a6400";
                    trStyle.fontWeight = 600;
                  }

                  return (
                    <tr
                      key={q.id}
                      style={trStyle}
                      // 1. เอา class row-hover ออกถ้าเป็น readOnly (เพื่อไม่ให้เมาส์เปลี่ยนสี)
                      className={readOnly ? "" : "row-hover"}
                      // 2. แก้ไข onDoubleClick
                      onDoubleClick={async () => {
                        // ✅ เพิ่มบรรทัดนี้: ถ้าเป็น readOnly ให้จบฟังก์ชันทันที ไม่ทำต่อ
                        if (readOnly) return;

                        try {
                          const res = await axios.get(
                            `${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`,
                            { headers: { Authorization: `Bearer ${token}` } }
                          );
                          setEditData(res.data);
                          setShowSidebar(true);
                        } catch (err) {
                          Swal.fire(
                            "เกิดข้อผิดพลาด",
                            "ไม่สามารถโหลดใบเสนอราคาได้",
                            "error"
                          );
                        }
                      }}
                      // 3. ซ่อน Title ถ้ากดไม่ได้
                      title={
                        readOnly ? "" : "ดับเบิ้ลคลิกเพื่อดูรายละเอียด/แก้ไข"
                      }
                    >
                      <td className="text-center">
                        <Form.Check
                          checked={selectedIds.includes(q.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, q.id]
                                : prev.filter((id) => id !== q.id)
                            )
                          }
                          aria-label="เลือก"
                        />
                      </td>
                      <td className="text-center">
                        <Dropdown>
                          {/* [6] Disable dropdown toggle if readOnly */}
                          <Dropdown.Toggle
                            size="sm"
                            disabled={readOnly} // <--- This prevents opening the dropdown
                            variant={
                              getQStatus(q) === "approved"
                                ? "success"
                                : getQStatus(q) === "cancelled"
                                  ? "secondary"
                                  : "warning"
                            }
                            id={`dropdown-${q.id}`}
                            style={
                              readOnly
                                ? { cursor: "not-allowed", opacity: 0.65 }
                                : {}
                            }
                          >
                            {getQStatus(q) === "approved"
                              ? "✅ Approved"
                              : getQStatus(q) === "cancelled"
                                ? "🚫 Cancelled"
                                : "↩ Draft"}
                          </Dropdown.Toggle>

                          <Dropdown.Menu>
                            {getQStatus(q) !== "approved" && (
                              <Dropdown.Item
                                onClick={() =>
                                  handleToggleStatus(q.id, "approved")
                                }
                              >
                                ✅ เปลี่ยนเป็น Approved
                              </Dropdown.Item>
                            )}
                            {getQStatus(q) !== "draft" && (
                              <Dropdown.Item
                                onClick={() =>
                                  handleToggleStatus(q.id, "draft")
                                }
                              >
                                ↩ เปลี่ยนเป็น Draft
                              </Dropdown.Item>
                            )}
                            {getQStatus(q) !== "cancelled" && (
                              <Dropdown.Item
                                className="text-danger"
                                onClick={() =>
                                  handleToggleStatus(q.id, "cancelled")
                                }
                              >
                                🚫 เปลี่ยนเป็น Cancelled
                              </Dropdown.Item>
                            )}
                          </Dropdown.Menu>
                        </Dropdown>
                      </td>
                      <td
                        className={
                          readOnly
                            ? ""
                            : "text-primary text-decoration-underline"
                        } // Remove styling if readOnly
                        style={{ cursor: readOnly ? "default" : "pointer" }} // Change cursor
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (readOnly) return; // [7] Stop click handler if readOnly

                          try {
                            const res = await axios.get(
                              `${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`,
                              { headers: { Authorization: `Bearer ${token}` } }
                            );
                            setEditData(res.data);
                            setShowSidebar(true);
                          } catch (err) {
                            Swal.fire(
                              "เกิดข้อผิดพลาด",
                              "ไม่สามารถโหลดใบเสนอราคาได้",
                              "error"
                            );
                          }
                        }}
                      >
                        {q.quotation_no}
                      </td>
                      <td className="text-center">
                        {new Date(q.quotation_date).toLocaleDateString("th-TH")}
                        {q.expire_date && (
                          <div
                            style={{
                              fontSize: 12,
                              color: isExpired
                                ? "#be0000"
                                : isNearlyExpired
                                  ? "#c6a800"
                                  : "#999",
                            }}
                          >
                            หมดอายุ: {dayjs(q.expire_date).format("DD/MM/YY")}
                          </div>
                        )}
                      </td>
                      <td className="text-center">
                        {q.invoice_ref ? (
                          <span
                            className={`badge bg-${getInvoiceStatus(q) === "cancelled"
                              ? "secondary"
                              : "success"
                              }`}
                            title="เชื่อมกับ Invoice แล้ว"
                          >
                            {q.invoice_ref}
                          </span>
                        ) : (
                          <span
                            className="badge bg-secondary"
                            title="ยังไม่มี Invoice"
                          >
                            —
                          </span>
                        )}
                      </td>

                      <td>{q.customer_name}</td>
                      <td>{q.description}</td>
                      <td>{q.product_code}</td>
                      <td className="text-end">
                        {parseFloat(q.subtotal).toLocaleString()}
                      </td>
                      <td className="text-end">
                        {parseFloat(q.total).toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>
        )}
        <div className="d-flex justify-content-end mt-3">
          <div
            style={{
              minWidth: 340,
              background: "#ffffff",
              borderRadius: 16,
              padding: "16px 20px",
              border: "1px solid #dee2e6",
              boxShadow: "0 8px 20px rgba(0,0,0,0.06)",
            }}
          >
            <div className="d-flex justify-content-between mb-2">
              <span className="fw-semibold text-secondary">
                ยอดรวมทั้งหมด
              </span>
              <span className="fw-bold text-primary">
                {fmtMoney(sumDisplayed.subtotal, locale)}
              </span>
            </div>

            <div className="d-flex justify-content-between mb-2">
              <span className="fw-semibold text-secondary">
                ยอดสุทธิทั้งหมด
              </span>
              <span className="fw-bold text-success">
                {fmtMoney(sumDisplayed.total, locale)}
              </span>
            </div>

            <hr className="my-2" />

            {/* <div className="d-flex justify-content-between" style={{ fontSize: 13 }}>
              <span className="text-muted">รวมเฉพาะหน้านี้</span>
              <span className="fw-semibold">
                {fmtMoney(sumDisplayed.total, locale)}
              </span>
            </div> */}
          </div>
        </div>
        <Row className="justify-content-center align-items-center mb-3 gap-2">
          <Col xs="auto" className="d-flex align-items-center gap-2">
            <span className="fw-bold text-secondary" style={{ fontSize: 15 }}>
              <i className="bi bi-list-ol me-1" /> แสดง
            </span>
            <Form.Select
              value={rowsPerPage}
              onChange={(e) => {
                setRowsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              style={{
                width: 105,
                borderRadius: 16,
                boxShadow: "0 1px 4px #e8f0ff",
                fontWeight: 500,
                fontSize: 15,
                paddingLeft: 16,
                paddingRight: 8,
              }}
              aria-label="Rows per page"
              size="sm"
              className="border-primary"
            >
              {[10, 20, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} /หน้า
                </option>
              ))}
            </Form.Select>
            <span className="text-muted ms-2" style={{ fontSize: 13 }}>
              ({filtered.length} รายการ)
            </span>
          </Col>
          <Col xs="auto">
            <Pagination
              className="mb-0 justify-content-center"
              style={{ borderRadius: 20 }}
            >
              <Pagination.First
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(1)}
              />
              <Pagination.Prev
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              />
              {Array.from({ length: pageCount }, (_, i) => (
                <Pagination.Item
                  key={i + 1}
                  active={i + 1 === currentPage}
                  onClick={() => setCurrentPage(i + 1)}
                  style={{
                    borderRadius: "50%",
                    minWidth: 34,
                    textAlign: "center",
                    margin: "0 2px",
                    fontWeight: 600,
                    background: i + 1 === currentPage ? "#4285f4" : undefined,
                    color: i + 1 === currentPage ? "#fff" : undefined,
                    boxShadow:
                      i + 1 === currentPage ? "0 2px 8px #e3edff" : undefined,
                  }}
                >
                  {i + 1}
                </Pagination.Item>
              ))}
              <Pagination.Next
                disabled={currentPage === pageCount}
                onClick={() =>
                  setCurrentPage(Math.min(pageCount, currentPage + 1))
                }
              />
              <Pagination.Last
                disabled={currentPage === pageCount}
                onClick={() => setCurrentPage(pageCount)}
              />
            </Pagination>
          </Col>
        </Row>

        <motion.div
          initial={{ opacity: 0, x: 100 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <QuotationSidebar
            show={showSidebar}
            onHide={() => {
              setShowSidebar(false);
              setEditData(null);
              fetchQuotations();
            }}
            mode={editData ? "qt-edit" : "qt-create"}
            quotationData={editData}
            companyId={companyId}
            teamId={teamId}
            company={company}
            readOnly={readOnly} // [8] Pass readOnly to Sidebar if needed inside
          />
        </motion.div>
      </Container>
    </>
  );
}

export default QuotationPage;
