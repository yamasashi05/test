// npmcd// src/pages/sales/CreditNotePage.js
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
import getSocket from "../socket";
import { motion } from "framer-motion";

function CreditNotePage({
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
  const socket = getSocket();
  const [creditNotes, setCreditNotes] = useState([]);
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
  const [mode, setMode] = useState("iv-create");
  const [creditNoteIdToEdit, setCreditNoteIdToEdit] = useState(null);
  const [tabFilter, setTabFilter] = useState("all");
  const [quotationNoCount, setQuotationNoCount] = useState({
    with: 0,
    without: 0,
    invoiceWith: 0,
    invoiceWithout: 0,
    receiptWith: 0,
    receiptWithout: 0,
  });

  const countDraft = creditNotes.filter((cn) => cn.status === "draft").length;
  const countApproved = creditNotes.filter(
    (cn) => cn.status === "approved"
  ).length;
  const countCancelled = creditNotes.filter(
    (cn) => cn.status === "cancelled"
  ).length;

  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  const fmtMoney = (n, locale = "th-TH") =>
    num(n).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

    const target = companyId === "all" ? "all" : companyId;

    axios
      .get(`${process.env.REACT_APP_API_URL}/api/sme_company/${target}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        console.log("Fetched company", res.data);
        setCompany(res.data);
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

  // Fetch credit notes
  // ... (code ส่วนบนเหมือนเดิม)

  // Fetch credit notes
  const fetchCreditNotes = async () => {
    if (!teamId || !companyId) return;
    setLoading(true);

    try {
      const headers = { Authorization: `Bearer ${token}` };
      let rawData = [];

      // 🟦 MODE: ALL COMPANIES
      if (companyId === "all") {
        console.log("📌 Fetch ALL companies credit-notes");

        // โหลดรายชื่อบริษัททั้งหมด
        const listRes = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company`,
          { headers }
        );
        const companies = Array.isArray(listRes.data) ? listRes.data : [];

        const results = await Promise.all(
          companies.map(async (c) => {
            try {
              const res = await axios.get(
                `${process.env.REACT_APP_API_URL}/api/credit-notes`,
                {
                  params: { company_id: c.id, team_id: teamId, limit: 200 },
                  headers,
                }
              );
              return res.data || [];
            } catch (err) {
              console.warn("⚠ Failed credit-note company:", c.id, err);
              return [];
            }
          })
        );

        // รวมทั้งหมดเป็นข้อมูลก้อนเดียว
        rawData = results.flat();
      }
      // 🟩 MODE: SINGLE COMPANY
      else {
        console.log("📌 Fetch credit-notes single company:", companyId);
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/credit-notes`,
          {
            params: { company_id: companyId, team_id: teamId, limit: 100 },
            headers,
          }
        );
        rawData = res.data || [];
      }

      // ============================================================
      // 🛠️ เพิ่ม Logic กรองข้อมูลซ้ำ (Remove Duplicates)
      // ============================================================
      const seen = new Set();
      const uniqueData = rawData.filter((item) => {
        // ถ้าไม่มีเลขที่ใบลดหนี้ (เช่น เป็น Draft ใหม่มากๆ) ให้เก็บไว้ก่อน
        if (!item.credit_note_no) return true;

        const duplicate = seen.has(item.credit_note_no);
        seen.add(item.credit_note_no);
        return !duplicate; // ถ้าซ้ำ (duplicate = true) จะคืนค่า false เพื่อตัดออก
      });

      console.log(
        `📌 Original: ${rawData.length}, Unique: ${uniqueData.length}`
      );

      setCreditNotes(uniqueData);

      // Summary logic ใช้ข้อมูลที่ Unique แล้ว
      const withoutInvoiceRef = uniqueData.filter(
        (cn) => !cn.invoice_ref
      ).length;
      const withoutReceiptRef = uniqueData.filter(
        (cn) => !cn.receipt_ref
      ).length;

      setQuotationNoCount((prev) => ({
        ...prev,
        invoiceWithout: withoutInvoiceRef,
        receiptWithout: withoutReceiptRef,
      }));
    } catch (err) {
      console.error("[ERROR] fetchCreditNotes:", err);
    } finally {
      setLoading(false);
    }
  };

  // ... (code ส่วนล่างเหมือนเดิม)

  // Fetch quotations
  const fetchQuotations = async () => {
    if (!teamId || !companyId) return;
    setLoading(true);
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/quotations`,
        {
          params: { company_id: companyId, team_id: teamId, limit: 100 },
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setQuotations(res.data?.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch credit notes when team or company changes
  useEffect(() => {
    // Clear previous data when filters change to prevent showing stale info
    setCreditNotes([]);
    setFiltered([]);

    if (teamId && companyId) {
      fetchCreditNotes();
    }
  }, [teamId, companyId]);

  // Filter display
  useEffect(() => {
    let data = [...creditNotes];

    // Tab filter
    if (tabFilter === "draft") {
      data = data.filter((cn) => (cn.status || "").toLowerCase() === "draft");
    } else if (tabFilter === "approved") {
      data = data.filter(
        (cn) => (cn.status || "").toLowerCase() === "approved"
      );
    } else if (tabFilter === "cancelled") {
      data = data.filter(
        (cn) => (cn.status || "").toLowerCase() === "cancelled"
      );
    }

    // Search and other filters
    if (search)
      data = data.filter((c) =>
        c.customer_name?.toLowerCase().includes(search.toLowerCase())
      );
    if (statusFilter) data = data.filter((c) => c.status === statusFilter);
    if (startDate)
      data = data.filter(
        (c) => new Date(c.credit_note_date) >= new Date(startDate)
      );
    if (endDate)
      data = data.filter(
        (c) => new Date(c.credit_note_date) <= new Date(endDate)
      );

    setFiltered(data);
    setCurrentPage(1);
  }, [search, statusFilter, startDate, endDate, creditNotes, tabFilter]);

  // Change status
  const handleToggleStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === "approved" ? "draft" : "approved";
    const statusText =
      newStatus === "approved"
        ? "อนุมัติ (Approve)"
        : "กลับเป็นฉบับร่าง (Draft)";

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
        { status: newStatus },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const { invoice_ref } = res.data;

      toast.success(`สถานะใบเสนอราคาถูกเปลี่ยนเป็น ${newStatus}`);

      setQuotations((prev) =>
        prev.map((q) =>
          q.id === id
            ? {
              ...q,
              status: newStatus,
              invoice_ref: invoice_ref || q.invoice_ref,
            }
            : q
        )
      );

      socket.emit("quotationStatusUpdated", { id, newStatus });
    } catch (err) {
      toast.error("อัปเดตสถานะล้มเหลว");
    }
  };

  // Socket.io updates
  useEffect(() => {
    socket.on("quotationCreated", (data) => {
      toast.success(`📄 เพิ่มใบเสนอราคาสำเร็จ: ${data.quotation_no}`);
      setQuotations((prev) => [data, ...prev]);
    });

    socket.on("quotationUpdated", ({ id, ...rest }) => {
      toast(`✏️ แก้ไขใบเสนอราคาสำเร็จ (ID: ${id})`);
      setQuotations((prev) =>
        prev.map((q) => (q.id === id ? { ...q, ...rest } : q))
      );
    });

    socket.on("quotationStatusUpdated", ({ id, newStatus, invoice_ref }) => {
      setQuotations((prev) =>
        prev.map((q) =>
          q.id === id ? { ...q, status: newStatus, invoice_ref } : q
        )
      );
    });

    socket.on("quotationDeleted", ({ id }) => {
      toast(`🗑️ ลบใบเสนอราคาสำเร็จ (ID: ${id})`);
      setQuotations((prev) => prev.filter((q) => q.id !== id));
    });

    return () => {
      socket.off("quotationStatusUpdated");
      socket.off("quotationCreated");
      socket.off("quotationUpdated");
      socket.off("quotationDeleted");
    };
  }, [teamId, companyId]);

  const pageCount = Math.ceil(filtered.length / rowsPerPage);
  const displayed = filtered.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const handleExport = () => {
    const worksheet = XLSX.utils.json_to_sheet(displayed);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Credit Notes");
    XLSX.writeFile(workbook, "credit_notes.xlsx");
  };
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
            <Form.Group controlId="cnFilterSearch">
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
            <Form.Group controlId="cnFilterStatus">
              <Form.Label className="mb-1 small fw-semibold text-muted">
                สถานะใบลดหนี้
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
            <Form.Group controlId="cnFilterTeam">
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
            <Form.Group controlId="cnFilterStartDate">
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
            <Form.Group controlId="cnFilterEndDate">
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
            <Button variant="secondary" onClick={() => fetchCreditNotes()}>
              🔄 Refresh
            </Button>
            {!readOnly && (
              <Button
                className="ms-2"
                variant="primary"
                onClick={() => {
                  setCreditNoteIdToEdit(null);
                  setMode("cn-create");
                  setShowSidebar(true);
                }}
              >
                ➕ สร้าง
              </Button>
            )}
            <Button
              variant="success"
              className="ms-2"
              onClick={() => setShowModal(true)}
              disabled={selectedIds.length === 0}
            >
              📤 Export ที่เลือก
            </Button>
            <ExportModal
              show={showModal}
              onClose={() => setShowModal(false)}
              quotationIds={selectedIds}
              isAllCompanies={companyId === "all"}
              reportTitle="รายงานใบลดหนี้"
            />
          </Col>
        </Row>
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
                  {creditNotes.length}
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
                ฉบับร่าง{" "}
                <span className="badge bg-light text-dark ms-1">
                  {countDraft}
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
                อนุมัติแล้ว{" "}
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
                ยกเลิกแล้ว{" "}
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
                📄 ทั้งหมด: {creditNotes.length}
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
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(filtered.map((q) => q.id));
                        } else {
                          setSelectedIds([]);
                        }
                      }}
                    />
                  </th>
                  <th>#</th>
                  <th>เลขที่ใบลดหนี้</th>
                  <th>เลขที่ใบแจ้งหนี้ (IV)</th>
                  <th>วันที่ใบลดหนี้</th>
                  <th>ลูกค้า</th>
                  <th>ยอดลดหนี้</th>
                  <th>เหตุผล</th>
                  <th>สถานะ</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((row, idx) => (
                  <tr key={row.id}>
                    <td>
                      <Form.Check
                        type="checkbox"
                        // ✅ 1. ปิดการเลือกถ้าเป็น readOnly
                        disabled={readOnly}
                        checked={selectedIds.includes(row.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds([...selectedIds, row.id]);
                          } else {
                            setSelectedIds(
                              selectedIds.filter((id) => id !== row.id)
                            );
                          }
                        }}
                      />
                    </td>
                    <td>{(currentPage - 1) * rowsPerPage + idx + 1}</td>
                    <td>
                      <span
                        style={{
                          // ✅ 2. ปรับสไตล์: ถ้า readOnly ให้เป็นสีดำธรรมดาและเมาส์ปกติ
                          color: readOnly ? "inherit" : "#0d6efd",
                          textDecoration: readOnly ? "none" : "underline",
                          cursor: readOnly ? "default" : "pointer",
                        }}
                        onClick={() => {
                          // ✅ 3. ป้องกันการกด: ถ้า readOnly ให้หยุดทำงาน
                          if (readOnly) return;

                          setCreditNoteIdToEdit(row.id);
                          setMode("cn-edit");
                          setShowSidebar(true);
                        }}
                      >
                        {row.credit_note_no}
                      </span>
                    </td>
                    <td>{row.invoice_ref || "-"}</td>
                    <td>{row.credit_note_date?.slice(0, 10)}</td>
                    <td>{row.customer_name || "-"}</td>
                    <td className="text-end">
                      {parseFloat(row.amount || 0).toLocaleString()}
                    </td>
                    <td>{row.reason}</td>
                    <td>{row.status || "-"}</td>
                    <td>
                      {/* ✅ 4. ซ่อนปุ่มแก้ไข: แสดงเฉพาะเมื่อ !readOnly */}
                      {!readOnly && (
                        <Button
                          size="sm"
                          variant="outline-secondary"
                          className="me-1"
                          onClick={() => {
                            setCreditNoteIdToEdit(row.id);
                            setMode("cn-edit");
                            setShowSidebar(true);
                          }}
                        >
                          <i className="bi bi-pencil"></i>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {displayed.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-center text-muted py-4">
                      ไม่พบข้อมูลใบลดหนี้
                    </td>
                  </tr>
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
        <motion.div
          initial={{ opacity: 0, x: 100 }}
          animate={{ opacity: 1, x: 0 }}
        >
          <QuotationSidebar
            show={showSidebar}
            onHide={() => {
              setShowSidebar(false);
              setCreditNoteIdToEdit(null);
              setEditData(null);
              setMode("iv-create");
            }}
            mode={mode}
            quotationData={editData}
            companyId={companyId}
            teamId={teamId}
            company={company}
            creditNoteIdToEdit={creditNoteIdToEdit}
          />
        </motion.div>
      </Container>
    </>
  );
}

export default CreditNotePage;
