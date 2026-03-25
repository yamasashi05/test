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
  Dropdown,
} from "react-bootstrap";
import Swal from "sweetalert2";
import { useParams } from "react-router-dom";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";
import QuotationSidebar from "./QuotationSidebar";
import NavbarWithSidebar from "./NavbarWithSidebar";
import QuotationChart from "./QuotationChart";
import ExportModal from "./ExportModal";
import getSocket from "../socket";
import { motion } from "framer-motion";
import dayjs from "dayjs";

function ReceiptPage({
  companyId: propCompanyId,
  hideNavbar,
  hideChart,
  teamId,
  onTeamChange,
  readOnly,
}) {
  const { companyId } = useParams();
  const token = localStorage.getItem("token");
  const socket = getSocket();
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
  const [mode, setMode] = useState("iv-create");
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

  const fmtMoney = (n, locale = "th-TH") =>
    num(n).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const applySort = (data, key, direction) => {
    return data.sort((a, b) => {
      if (key === "receipt_ref") {
        const aRef = (a.receipt_refs || a.receipt_ref || "")
          .toString()
          .toLowerCase();
        const bRef = (b.receipt_refs || b.receipt_ref || "")
          .toString()
          .toLowerCase();
        return direction === "asc"
          ? aRef.localeCompare(bRef)
          : bRef.localeCompare(aRef);
      }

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

  const getQStatus = (q) =>
    (q.quotation_status || q.status || "").toLowerCase();
  const getInvoiceStatus = (q) => (q.invoice_status || "").toLowerCase();
  const countDraft = quotations.filter((q) => getQStatus(q) === "draft").length;
  const countApproved = quotations.filter(
    (q) => getQStatus(q) === "approved"
  ).length;
  const countCancelled = quotations.filter(
    (q) => getQStatus(q) === "cancelled" || getInvoiceStatus(q) === "cancelled"
  ).length;
  const countExpired = quotations.filter(
    (q) =>
      q.due_date &&
      dayjs(q.due_date).isBefore(dayjs(), "day") &&
      !["approved", "cancelled"].includes(getQStatus(q))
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
    socket.io?.on("reconnect", () => console.log("📡 Reconnected"));
    return () => {
      socket.off("connect");
      socket.off("disconnect");
      socket.io?.off("reconnect");
    };
  }, []);

  // Fetch company info
  useEffect(() => {
    if (!companyId) return;
    axios
      .get(`${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        console.log("Fetched company", res.data);
        setCompany(res.data || {});
      })
      .catch(() => setCompany({}));
  }, [companyId, token]);

  // Fetch user + teams info
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
        // default ให้เลือกทีมแรกถ้ามี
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

  // Fetch quotations
  const fetchQuotations = async () => {
    if (!teamId || !companyId) return;
    setLoading(true);

    try {
      let allData = [];

      if (companyId === "all") {
        // ดึง list ของทุกบริษัท
        const companiesRes = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const companies = companiesRes.data || [];

        // ดึงข้อมูลจากแต่ละบริษัทพร้อมกัน
        const promises = companies.map((comp) =>
          axios.get(`${process.env.REACT_APP_API_URL}/api/invoices`, {
            params: { company_id: comp.id, team_id: teamId, limit: 100 },
            headers: { Authorization: `Bearer ${token}` },
          })
        );

        const results = await Promise.all(promises);
        results.forEach((res) => {
          allData.push(...(res.data?.data || []));
        });
      } else {
        // ดึงเฉพาะบริษัทปกติ
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/invoices`,
          {
            params: { company_id: companyId, team_id: teamId, limit: 100 },
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        allData = res.data?.data || [];
      }

      // Unique by id
      const uniqueData = Object.values(
        allData.reduce((acc, cur) => {
          acc[cur.id] = cur;
          return acc;
        }, {})
      );

      setQuotations(
        applySort([...uniqueData], sortConfig.key, sortConfig.direction)
      );

      // Stats
      const withQuotationNo = uniqueData.filter((q) => q.quotation_no).length;
      const withoutQuotationNo = uniqueData.filter(
        (q) => !q.quotation_no
      ).length;
      const withInvoiceRef = uniqueData.filter((q) => q.invoice_ref).length;
      const withoutInvoiceRef = uniqueData.filter((q) => !q.invoice_ref).length;
      const withReceiptRef = uniqueData.filter(
        (q) =>
          (Array.isArray(q.receipt_refs) && q.receipt_refs.length > 0) ||
          (q.receipt_ref && q.receipt_ref.trim() !== "")
      ).length;
      const withoutReceiptRef = uniqueData.length - withReceiptRef;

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

  // Fetch quotations when team or company changes
  useEffect(() => {
    if (teamId && companyId) fetchQuotations();
  }, [teamId, companyId]);

  // Filter display
  useEffect(() => {
    let data = [...quotations];

    // Tab filter
    if (tabFilter === "draft") {
      data = data.filter((q) => getQStatus(q) === "draft");
    } else if (tabFilter === "expired") {
      data = data.filter(
        (q) =>
          q.due_date &&
          dayjs(q.due_date).isBefore(dayjs(), "day") &&
          !["approved", "cancelled"].includes(getQStatus(q))
      );
    } else if (tabFilter === "approved") {
      data = data.filter((q) => getQStatus(q) === "approved");
    } else if (tabFilter === "cancelled") {
      // Show cancelled quotations or cancelled invoices
      data = data.filter(
        (q) =>
          getQStatus(q) === "cancelled" || getInvoiceStatus(q) === "cancelled"
      );
    }

    // Search and other filters
    if (search) {
      const s = search.toLowerCase();
      data = data.filter(
        (q) =>
          q.customer_name?.toLowerCase().includes(s) ||
          q.quotation_no?.toLowerCase().includes(s) ||
          q.invoice_ref?.toLowerCase().includes(s) ||
          (q.receipt_refs
            ? q.receipt_refs.toLowerCase().includes(s)
            : q.receipt_ref?.toLowerCase().includes(s))
      );
    }
    if (statusFilter)
      data = data.filter((q) => getQStatus(q) === statusFilter.toLowerCase());
    if (startDate) {
      data = data.filter((q) => {
        if (!q.quotation_date) return false;
        const qDate = dayjs(q.quotation_date).format("YYYY-MM-DD");
        return qDate >= startDate; // เทียบเป็น string YYYY-MM-DD ตรงๆ
      });
    }

    if (endDate) {
      data = data.filter((q) => {
        if (!q.quotation_date) return false;
        const qDate = dayjs(q.quotation_date).format("YYYY-MM-DD");
        return qDate <= endDate;
      });
    }
    setFiltered(data);
    setCurrentPage(1);
  }, [search, statusFilter, startDate, endDate, quotations, tabFilter]);

  // Change status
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

      toast.success(`สถานะใบเสนอราคาถูกเปลี่ยนเป็น ${targetStatus}`);

      setQuotations((prev) =>
        applySort(
          prev.map((q) =>
            q.id === id
              ? {
                ...q,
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

  // Socket.io updates
  useEffect(() => {
    const refresh = () => fetchQuotations();
    socket.on("invoiceCreated", refresh);
    socket.on("quotationUpdated", refresh);
    socket.on("quotationStatusUpdated", refresh);
    socket.on("quotationDeleted", refresh);
    return () => {
      socket.off("invoiceCreated", refresh);
      socket.off("quotationUpdated", refresh);
      socket.off("quotationStatusUpdated", refresh);
      socket.off("quotationDeleted", refresh);
    };
  }, [teamId, companyId]);

  const pageCount = Math.ceil(filtered.length / rowsPerPage);
  const displayed = filtered.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  // locale สำหรับ format ตัวเลข
  const locale = (localStorage.getItem("language") || "th")
    .toLowerCase()
    .startsWith("en")
    ? "en-US"
    : "th-TH";

  // ✅ รวมยอดทั้งหมดที่ผ่าน filter (ทุกหน้า)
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

  // ✅ รวมเฉพาะหน้าที่กำลังแสดง (optional)
  const sumDisplayed = useMemo(() => {
    return displayed.reduce(
      (acc, inv) => {
        acc.subtotal += num(inv.subtotal);
        acc.total += num(inv.total);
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

            <Form.Group controlId="rcFilterSearch">
              <Form.Label className="mb-1 small fw-semibold text-muted">
                ค้นหาลูกค้า
              </Form.Label>
              <Form.Control
                type="text"
                placeholder="ค้นหาลูกค้า"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Form.Group>
          </Col>

          <Col>
            <Form.Group controlId="rcFilterStatus">
              <Form.Label className="mb-1 small fw-semibold text-muted">
                สถานะใบเสร็จ
              </Form.Label>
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
            </Form.Group>
          </Col>

          <Col>
            <Form.Group controlId="rcFilterTeam">
              <Form.Label className="mb-1 small fw-semibold text-muted">
                ทีม
              </Form.Label>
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
            </Form.Group>
          </Col>

          <Col>
            <Form.Group controlId="rcFilterStartDate">
              <Form.Label className="mb-1 small fw-semibold text-muted">
                วันที่เริ่ม
              </Form.Label>
              <Form.Control
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </Form.Group>
          </Col>

          <Col>
            <Form.Group controlId="rcFilterEndDate">
              <Form.Label className="mb-1 small fw-semibold text-muted">
                วันที่สิ้นสุด
              </Form.Label>
              <Form.Control
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </Form.Group>
          </Col>

          <Col className="text-end">
            <Button variant="secondary" onClick={() => fetchQuotations()}>
              🔄 Refresh
            </Button>
            {!readOnly && (
              <Button
                className="ms-2"
                variant="primary"
                onClick={() => {
                  setEditData(null);
                  setMode("iv-create");
                  setShowSidebar(true);
                }}
              >
                ➕ สร้าง
              </Button>
            )}
            <QuotationSidebar
              show={showSidebar}
              onHide={() => {
                setShowSidebar(false);
                setEditData(null);
                setMode("iv-create");
                fetchQuotations();
              }}
              mode={mode}
              quotationData={editData || {}}
              companyId={companyId}
              teamId={teamId}
              company={company}
            />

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
              reportTitle="รายงานใบเสร็จรับเงิน"
              docType="receipt"
            />
          </Col>
        </Row>
        <Row className="mb-2">
          <Col xs={12} className="d-flex flex-column align-items-center">
            <div
              className="d-flex flex-wrap justify-content-center gap-2 py-2 mb-3 shadow-sm rounded-pill"
              style={{
                background: "#f6faff",
                borderRadius: 32,
                minWidth: 330,
                boxShadow: "0 2px 12px #d3e0f6",
              }}
            >
              <Button
                size="md"
                className="px-4 fw-bold"
                variant={tabFilter === "all" ? "primary" : "outline-primary"}
                style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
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
                style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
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
                style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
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
                style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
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
                style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
                onClick={() => setTabFilter("cancelled")}
              >
                ปฏิเสธแล้ว{" "}
                <span className="badge bg-light text-dark ms-1">
                  {countCancelled}
                </span>
              </Button>
            </div>
            <div
              className="text-center shadow-sm"
              style={{
                background: "#fff",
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
          <Spinner animation="border" />
        ) : (
          <>
            <Table striped bordered hover>
              <thead>
                <tr>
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
                  <th>อัปเดตสถานะ</th>
                  <th
                    onClick={() => handleSort("receipt_ref")}
                    style={{ cursor: "pointer" }}
                  >
                    ใบเสร็จรับเงิน {getSortIcon("receipt_ref")}
                  </th>
                  <th>สถานะ</th>
                  <th>วันที่</th>
                  <th>ใบแจ้งหนี้</th>
                  <th>ชื่อลูกค้า</th>
                  <th>รายละเอียดการชำระเงิน</th>
                  <th>สินค้า</th>
                  <th
                    onClick={() => handleSort("subtotal")}
                    style={{ cursor: "pointer" }}
                  >
                    ยอดเงินรวม {getSortIcon("subtotal")}
                  </th>
                  <th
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
                    <td colSpan={11} className="text-center py-5">
                      <div
                        style={{
                          display: "inline-block",
                          textAlign: "center",
                          color: "#9aa3ad",
                        }}
                      >
                        <i
                          className="bi bi-clipboard-x"
                          style={{
                            fontSize: 32,
                            opacity: 0.22,
                            display: "block",
                            marginBottom: 12,
                          }}
                        />
                        <div style={{ fontSize: 18, fontWeight: 500 }}>
                          ไม่พบข้อมูลใบเสร็จรับเงิน
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  displayed.map((q) => (
                    <tr key={q.id}>
                      <td>
                        <Form.Check
                          checked={selectedIds.includes(q.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, q.id]
                                : prev.filter((id) => id !== q.id)
                            )
                          }
                        />
                      </td>
                      <td>
                        <Dropdown>
                          <Dropdown.Toggle
                            size="sm"
                            disabled={readOnly}
                            variant={
                              getQStatus(q) === "approved"
                                ? "success"
                                : getQStatus(q) === "cancelled" ||
                                  getInvoiceStatus(q) === "cancelled"
                                  ? "secondary"
                                  : "warning"
                            }
                            id={`dropdown-${q.id}`}
                          >
                            {getInvoiceStatus(q) === "cancelled"
                              ? "🚫 Cancelled (Invoice)"
                              : getQStatus(q) === "approved"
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
                            {getQStatus(q) !== "cancelled" &&
                              getInvoiceStatus(q) !== "cancelled" && (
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
                      <td>
                        {(q.receipt_refs && q.receipt_refs.length) ||
                          (q.receipt_ref && q.receipt_ref.length) ? (
                          <div className="row gap-1">
                            {/* prefer receipt_refs (comma-separated string from API), otherwise fallback to receipt_ref which may also contain commas */}
                            {(
                              (q.receipt_refs && q.receipt_refs.split(",")) ||
                              (q.receipt_ref && q.receipt_ref.split(","))
                            ).map((r, idx) => (
                              <span
                                key={`${q.id}-r-${idx}`}
                                style={{
                                  color: "blue",
                                  textDecoration: "underline",
                                  cursor: "pointer",
                                  fontSize: 16,
                                }}
                                onClick={async () => {
                                  if (readOnly) return;
                                  try {
                                    const res = await axios.get(
                                      `${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`,
                                      {
                                        headers: {
                                          Authorization: `Bearer ${token}`,
                                        },
                                      }
                                    );
                                    setEditData(res.data);
                                    setMode("re-edit");
                                    setShowSidebar(true);
                                  } catch (err) {
                                    console.error(err);
                                    Swal.fire(
                                      "เกิดข้อผิดพลาด",
                                      "ไม่สามารถโหลดข้อมูลใบเสร็จได้",
                                      "error"
                                    );
                                  }
                                }}
                              >
                                {r.trim()}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-secondary">
                            <i className="bi bi-clock"></i> ยังไม่มีใบเสร็จ
                          </span>
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge bg-${getInvoiceStatus(q) === "cancelled"
                            ? "secondary"
                            : getQStatus(q) === "approved"
                              ? "success"
                              : "secondary"
                            }`}
                        >
                          {getInvoiceStatus(q) === "cancelled"
                            ? "cancelled"
                            : getQStatus(q) || "-"}
                        </span>
                      </td>
                      <td>
                        {new Date(q.invoice_date).toLocaleDateString("th-TH")}
                      </td>
                      <td>
                        <span
                          style={{
                            color: "blue",
                            textDecoration: "underline",
                            cursor: "pointer",
                          }}
                          onClick={async () => {
                            if (readOnly) return;
                            try {
                              const res = await axios.get(
                                `${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`,
                                {
                                  headers: { Authorization: `Bearer ${token}` },
                                }
                              );
                              setEditData(res.data);
                              setMode("iv-edit");
                              setShowSidebar(true);
                            } catch (err) {
                              console.error(err);
                              Swal.fire(
                                "เกิดข้อผิดพลาด",
                                "ไม่สามารถโหลดข้อมูลใบแจ้งหนี้ได้",
                                "error"
                              );
                            }
                          }}
                        >
                          {q.invoice_ref}
                        </span>
                      </td>
                      <td>{q.customer_name}</td>
                      <td>{q.payment_method || "-"}</td>
                      <td>{q.description}</td>
                      <td>{parseFloat(q.total || 0).toLocaleString()}</td>
                      <td>{parseFloat(q.subtotal || 0).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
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
                <span
                  className="fw-bold text-secondary"
                  style={{ fontSize: 15 }}
                >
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
                        background:
                          i + 1 === currentPage ? "#4285f4" : undefined,
                        color: i + 1 === currentPage ? "#fff" : undefined,
                        boxShadow:
                          i + 1 === currentPage
                            ? "0 2px 8px #e3edff"
                            : undefined,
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
          </>
        )}

        {showSidebar && (
          <motion.div
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
          >
            <QuotationSidebar
              show={showSidebar}
              onHide={() => {
                setShowSidebar(false);
                setEditData(null);
                setMode("iv-create");
                fetchQuotations();
              }}
              mode={mode}
              quotationData={editData || {}}
              companyId={companyId}
              teamId={teamId}
              company={company}
            />
          </motion.div>
        )}
      </Container>
    </>
  );
}

export default ReceiptPage;
