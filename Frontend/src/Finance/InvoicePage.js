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

function InvoicePage({ companyId: propCompanyId, hideNavbar, hideChart, teamId, onTeamChange, readOnly }) {
  const params = useParams();
  const companyId = propCompanyId || params.companyId;
  const token = localStorage.getItem("token");

  // State
  const [user, setUser] = useState(null);
  const [quotations, setQuotations] = useState([]);
  // Note: we also merge archived (cancelled) invoices for display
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
  const [sidebarMode, setSidebarMode] = useState('iv-create');
  const [company, setCompany] = useState({});
  const [mode, setMode] = useState("iv-create"); // Correctly manage mode state
  const [tabFilter, setTabFilter] = useState("all");
  // Local linkage map to show re-issue relations even if backend doesn't persist them
  const [reissueMap, setReissueMap] = useState({}); // { oldRef: newRef, newRef: oldRef }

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
      if (key === "invoice_ref") {
        const aRef = (a.invoice_ref || "").toString().toLowerCase();
        const bRef = (b.invoice_ref || "").toString().toLowerCase();
        return direction === "asc" ? aRef.localeCompare(bRef) : bRef.localeCompare(aRef);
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

  const getInvoiceStatus = (inv) => (inv.invoice_status || '').toLowerCase();
  const getQStatus = (inv) => (inv.quotation_status || inv.status || '').toLowerCase();
  const countDraft = quotations.filter(q => getQStatus(q) === 'draft').length;
  const countApproved = quotations.filter(q => getInvoiceStatus(q) === 'issued').length;
  const countCancelled = quotations.filter(q => getInvoiceStatus(q) === 'cancelled').length;
  const countExpired = quotations.filter(q =>
    q.due_date &&
    dayjs(q.due_date).isBefore(dayjs(), 'day') &&
    getInvoiceStatus(q) !== 'cancelled'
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

  // Fetch quotations (by teamId, companyId)
  const fetchQuotations = async () => {
    if (!teamId || !companyId) return;
    setLoading(true);

    const headers = { Authorization: `Bearer ${token}` };
    let allInvoices = [];

    try {
      if (companyId === "all") {
        // 🔹 ดึงรายการบริษัททั้งหมด
        const listRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company`, { headers });
        const companies = Array.isArray(listRes.data) ? listRes.data : [];

        // ดึงทุกบริษัทพร้อมกัน
        const promises = companies.map(async (company) => {
          const params = { company_id: company.id, team_id: teamId, limit: 100 };

          // Active invoices
          const activeRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/invoices`, { params, headers });
          const activeRows = activeRes.data?.data || [];

          // Cancelled invoices
          let archivedData = [];
          try {
            const cancelledRes = await axios.get(
              `${process.env.REACT_APP_API_URL}/api/cancelled-documents/invoices`,
              { params, headers }
            );
            archivedData = (cancelledRes.data?.data || []).map((row) => ({
              ...row,
              id: `arch-${row.id}`,
              quotation_no: row.quotation_no || row.ref || null,
              quotation_status: row.quotation_status || "cancelled",
              invoice_status: row.invoice_status || "cancelled",
              _archived: true,
              orig_invoice_id: row.orig_invoice_id,
            }));
          } catch (err) {
            console.warn("Failed to fetch cancelled invoices", err);
          }

          const archivedOrigIds = new Set(
            archivedData
              .map((row) => row.orig_invoice_id)
              .filter((id) => id != null)
              .map((id) => String(id))
          );

          const activeWithoutDuplicates = activeRows.filter((row) => {
            const currentStatus = (row.invoice_status || row.status || "").toLowerCase();
            if (currentStatus !== "cancelled") return true;
            return !archivedOrigIds.has(String(row.id));
          });

          return [...activeWithoutDuplicates, ...archivedData];
        });

        const results = await Promise.all(promises);
        allInvoices = results.flat();
      } else {
        // Company เดียว
        const params = { company_id: companyId, team_id: teamId, limit: 100 };

        const activeRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/invoices`, { params, headers });
        const activeRows = activeRes.data?.data || [];

        let archivedData = [];
        try {
          const cancelledRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/cancelled-documents/invoices`, {
            params,
            headers,
          });
          archivedData = (cancelledRes.data?.data || []).map((row) => ({
            ...row,
            id: `arch-${row.id}`,
            quotation_no: row.quotation_no || row.ref || null,
            quotation_status: row.quotation_status || "cancelled",
            invoice_status: row.invoice_status || "cancelled",
            _archived: true,
            orig_invoice_id: row.orig_invoice_id,
          }));
        } catch (err) {
          console.warn("Failed to fetch cancelled invoices", err);
        }

        const archivedOrigIds = new Set(
          archivedData.map((row) => row.orig_invoice_id).filter((id) => id != null).map((id) => String(id))
        );
        const activeWithoutDuplicates = activeRows.filter((row) => {
          const currentStatus = (row.invoice_status || row.status || "").toLowerCase();
          if (currentStatus !== "cancelled") return true;
          return !archivedOrigIds.has(String(row.id));
        });

        allInvoices = [...activeWithoutDuplicates, ...archivedData];
      }

      setQuotations(applySort([...allInvoices], sortConfig.key, sortConfig.direction));

      // นับ stat เหมือนเดิม
      const withQuotationNo = allInvoices.filter((q) => q.quotation_no).length;
      const withoutQuotationNo = allInvoices.filter((q) => !q.quotation_no).length;
      const withInvoiceRef = allInvoices.filter((q) => q.invoice_ref).length;
      const withoutInvoiceRef = allInvoices.filter((q) => !q.invoice_ref).length;
      const withReceiptRef = allInvoices.filter((q) => q.receipt_ref).length;
      const withoutReceiptRef = allInvoices.filter((q) => !q.receipt_ref).length;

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

  const handleApproveInvoice = async (id) => {
    try {
      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/invoices/${id}/status`,
        { status: 'issued' },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Invoice status set to Approved');
      await fetchQuotations();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || 'Failed to change invoice status';
      toast.error(msg);
    }
  };
  const openInvoiceByRef = async (ref) => {
    if (!ref) return;
    try {
      const match = quotations.find(
        (q) => (q.invoice_ref || '').toLowerCase() === String(ref).toLowerCase()
      );
      if (!match?.id) {
        toast.error('Invoice not found in current list');
        return;
      }
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/invoices/${match.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setEditData(res.data);
      setMode('iv-edit');
      setShowSidebar(true);
    } catch (err) {
      toast.error('Failed to open invoice');
    }
  };

  useEffect(() => {
    if (teamId && companyId) fetchQuotations();
  }, [teamId, companyId]);

  // Filter display
  useEffect(() => {
    let data = [...quotations];
    if (tabFilter === "draft") {
      data = data.filter(q => getQStatus(q) === "draft");
    } else if (tabFilter === "expired") {
      data = data.filter(
        q =>
          q.due_date &&
          dayjs(q.due_date).isBefore(dayjs(), 'day') &&
          getInvoiceStatus(q) !== 'cancelled'
      );
    } else if (tabFilter === "approved") {
      data = data.filter(q => getInvoiceStatus(q) === 'issued');
    } else if (tabFilter === "cancelled") {
      data = data.filter(q => getInvoiceStatus(q) === 'cancelled');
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
    if (statusFilter)
      data = data.filter((q) => getInvoiceStatus(q) === statusFilter.toLowerCase());
    if (startDate)
      data = data.filter(
        (q) => new Date(q.invoice_date || q.quotation_date) >= new Date(startDate)
      );
    if (endDate)
      data = data.filter(
        (q) => new Date(q.invoice_date || q.quotation_date) <= new Date(endDate)
      );
    setFiltered(data);
    setCurrentPage(1);
  }, [search, statusFilter, startDate, endDate, quotations, tabFilter]);

  const handleToggleStatus = async (id, targetStatus) => {
    const statusText =
      targetStatus === "approved" ? "อนุมัติ (Approve)" :
        targetStatus === "pending" ? "รอรับชำระ (Pending)" :
          targetStatus === "paid" ? "ชำระแล้ว (Paid)" :
            targetStatus === "draft" ? "กลับเป็นฉบับร่าง (Draft)" :
              "ยกเลิก (Cancelled)";

    const invoice = quotations.find((q) => String(q.id) === String(id));
    if (invoice?._archived) {
      toast.error("Archived invoices cannot be modified");
      return;
    }

    const result = await Swal.fire({
      title: "ยืนยันการเปลี่ยนสถานะ?",
      text: `คุณต้องการเปลี่ยนสถานะเป็น "${statusText}" หรือไม่?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ใช่, เปลี่ยนสถานะ",
      cancelButtonText: "ยกเลิก",
    });

    if (!result.isConfirmed) return;

    try {
      if (targetStatus === "cancelled") {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/invoices/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success("Invoice cancelled");
      } else if (targetStatus === "approved") {
        await handleApproveInvoice(id);
        return;
      } else if (targetStatus === "pending" || targetStatus === "paid") {
        await axios.put(
          `${process.env.REACT_APP_API_URL}/api/invoices/${id}/status`,
          { status: targetStatus },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success(`Invoice status set to ${targetStatus}`);
      } else if (targetStatus === "draft") {
        toast("Invoices cannot be reverted to Draft");
        return;
      }

      await fetchQuotations();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || "Failed to update status";
      toast.error(msg);
    }
  };

  useEffect(() => {
    const refresh = () => fetchQuotations();
    socket.on("invoiceCreated", refresh);
    socket.on("quotationUpdated", refresh);
    socket.on("quotationStatusUpdated", refresh);
    socket.on("quotationDeleted", refresh);
    socket.on("invoiceStatusUpdated", refresh);
    return () => {
      socket.off("invoiceCreated", refresh);
      socket.off("quotationUpdated", refresh);
      socket.off("quotationStatusUpdated", refresh);
      socket.off("quotationDeleted", refresh);
      socket.off("invoiceStatusUpdated", refresh);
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
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
              <option value="issued">Approved</option>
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
              {user?.teams?.map(t => (
                <option key={t.team_id} value={t.team_id}>{t.team_name}</option>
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
                onClick={() => {
                  setEditData(null);
                  setMode("iv-create");
                  setShowSidebar(true);
                }}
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
              reportTitle="รายงานใบแจ้งหนี้"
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
            <thead >
              <tr className="align-middle text-center" style={{ fontSize: 16, fontWeight: 600 }}>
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
                <th style={{ width: 120 }}>อัปเดตสถานะ</th>
                <th onClick={() => handleSort("invoice_ref")} style={{ cursor: "pointer" }}>
                  เลขที่ใบแจ้งหนี้ {getSortIcon("invoice_ref")}
                </th>
                <th>วันที่ออก</th>
                <th>ใบเสร็จอ้างอิง</th>
                <th>ชื่อลูกค้า</th>
                <th onClick={() => handleSort("subtotal")} style={{ cursor: "pointer" }}>
                  ยอดรวม {getSortIcon("subtotal")}
                </th>
                <th onClick={() => handleSort("total")} style={{ cursor: "pointer" }}>
                  ยอดสุทธิ {getSortIcon("total")}
                </th>
              </tr>
            </thead>

            <tbody>
              {displayed.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-muted py-5" style={{ fontSize: 18 }}>
                    <i className="bi bi-clipboard-x" style={{ fontSize: 32, color: "#ced4da" }} /> <br />
                    ไม่พบข้อมูลใบแจ้งหนี้
                  </td>
                </tr>
              ) : (
                displayed.map((inv) => {
                  let trStyle = {};
                  let isExpired = false, isNearlyExpired = false;

                  if (inv.due_date) {
                    const exp = dayjs(inv.due_date);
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
                      key={inv.id}
                      style={trStyle}
                      className="row-hover"
                      onDoubleClick={async () => {
                        if (readOnly) return;
                        if (inv._archived) {
                          Swal.fire("ใบแจ้งหนี้ยกเลิกแล้ว", "รายการนี้ถูกยกเลิกและเก็บในประวัติ ไม่สามารถเปิดแก้ไขได้", "info");
                          return;
                        }
                        try {
                          const res = await axios.get(
                            `${process.env.REACT_APP_API_URL}/api/invoices/${inv.id}`,
                            { headers: { Authorization: `Bearer ${token}` } }
                          );
                          setEditData(res.data);
                          setMode("iv-edit");
                          setShowSidebar(true);
                        } catch (err) {
                          Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถโหลดใบแจ้งหนี้ได้", "error");
                        }
                      }}
                      title={
                        readOnly ? "" : "ดับเบิ้ลคลิกเพื่อดูรายละเอียด/แก้ไข"
                      }
                    >
                      <td className="text-center">
                        <Form.Check
                          checked={selectedIds.includes(inv.id)}

                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked
                                ? [...prev, inv.id]
                                : prev.filter((id) => id !== inv.id)
                            )
                          }
                          aria-label="เลือก"
                        />
                      </td>
                      <td className="text-center">
                        <Dropdown>
                          {(() => {
                            const s = getInvoiceStatus(inv);

                            const variant =
                              s === "issued" ? "success" :
                                s === "paid" ? "primary" :
                                  s === "pending" ? "warning" :
                                    s === "cancelled" ? "secondary" :
                                      "warning";

                            const label =
                              s === "issued" ? "✅ Approved" :
                                s === "paid" ? "💰 Paid" :
                                  s === "pending" ? "⏳ Pending" :
                                    s === "cancelled" ? "🚫 Cancelled" :
                                      "⚠️ Unknown";

                            return (
                              <>
                                <Dropdown.Toggle
                                  size="sm"
                                  variant={variant}
                                  disabled={readOnly || inv._archived}
                                  id={`dropdown-${inv.id}`}
                                >
                                  {label}
                                </Dropdown.Toggle>

                                <Dropdown.Menu>
                                  {inv._archived ? (
                                    <Dropdown.Item disabled>Archived</Dropdown.Item>
                                  ) : (
                                    <>
                                      {/* ตั้งเป็น Pending */}
                                      {s !== "pending" && (
                                        <Dropdown.Item onClick={() => handleToggleStatus(inv.id, "pending")}>
                                          ⏳ Pending
                                        </Dropdown.Item>
                                      )}

                                      {/* ตั้งเป็น Paid */}
                                      {s !== "paid" && (
                                        <Dropdown.Item onClick={() => handleToggleStatus(inv.id, "paid")}>
                                          💰 Paid
                                        </Dropdown.Item>
                                      )}

                                      <Dropdown.Divider />

                                      {/* ยกเลิก */}
                                      {s !== "cancelled" && (
                                        <Dropdown.Item
                                          className="text-danger"
                                          onClick={() => handleToggleStatus(inv.id, "cancelled")}
                                        >
                                          🚫 ยกเลิกใบแจ้งหนี้
                                        </Dropdown.Item>
                                      )}

                                      {/* ให้กด Approved ได้เฉพาะตอน cancelled (คง behavior เดิมของคุณ) */}
                                      {s === "cancelled" && (
                                        <Dropdown.Item
                                          className="text-success"
                                          onClick={() => handleToggleStatus(inv.id, "approved")}
                                        >
                                          ✅ Approved
                                        </Dropdown.Item>
                                      )}
                                    </>
                                  )}
                                </Dropdown.Menu>
                              </>
                            );
                          })()}
                          <Dropdown.Toggle
                            size="sm"

                            variant={
                              getInvoiceStatus(inv) === 'issued'
                                ? 'success'
                                : getInvoiceStatus(inv) === 'cancelled'
                                  ? 'secondary'
                                  : 'warning'
                            }
                            disabled={readOnly || inv._archived}
                            id={`dropdown-${inv.id}`}
                          >
                            {getInvoiceStatus(inv) === 'cancelled' ? '🚫 Cancelled' : '✅ Approved'}
                          </Dropdown.Toggle>

                          <Dropdown.Menu>
                            {inv._archived ? (
                              <Dropdown.Item disabled>Archived</Dropdown.Item>
                            ) : (
                              <>
                                {getInvoiceStatus(inv) !== 'cancelled' && (
                                  <Dropdown.Item
                                    className="text-danger"
                                    onClick={() => handleToggleStatus(inv.id, 'cancelled')}
                                  >
                                    🚫 ยกเลิกใบแจ้งหนี้
                                  </Dropdown.Item>
                                )}
                                {getInvoiceStatus(inv) === 'cancelled' && (
                                  <Dropdown.Item
                                    className="text-success"
                                    onClick={() => handleToggleStatus(inv.id, 'approved')}
                                  >
                                    ✅ Approved
                                  </Dropdown.Item>
                                )}
                              </>
                            )}
                          </Dropdown.Menu>
                        </Dropdown>

                      </td>
                      <td className="text-primary text-decoration-underline" style={{ cursor: "pointer" }}
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (readOnly) return;
                          if (inv._archived) {
                            toast.error('Archived invoices cannot be opened');
                            return;
                          }
                          try {
                            const res = await axios.get(
                              `${process.env.REACT_APP_API_URL}/api/invoices/${inv.id}`,
                              { headers: { Authorization: `Bearer ${token}` } }
                            );
                            setEditData(res.data);
                            setMode("iv-edit");
                            setShowSidebar(true);
                          } catch (err) {
                            Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถโหลดใบแจ้งหนี้ได้", "error");
                          }
                        }}>
                        {inv.invoice_ref}
                        {getInvoiceStatus(inv) === 'cancelled' && ((inv.new_invoice_ref || inv.reissued_invoice_ref || reissueMap[inv.invoice_ref])) && (
                          <div
                            className="text-muted small text-decoration-underline"
                            style={{ cursor: 'pointer' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              openInvoiceByRef(inv.new_invoice_ref || inv.reissued_invoice_ref || reissueMap[inv.invoice_ref]);
                            }}
                          >
                            Approved as: <b>{inv.new_invoice_ref || inv.reissued_invoice_ref || reissueMap[inv.invoice_ref]}</b>
                          </div>
                        )}
                        {getInvoiceStatus(inv) === 'issued' && ((inv.prev_invoice_ref || inv.previous_invoice_ref || reissueMap[inv.invoice_ref])) && (
                          <div
                            className="text-muted small text-decoration-underline"
                            style={{ cursor: 'pointer' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              openInvoiceByRef(inv.prev_invoice_ref || inv.previous_invoice_ref || reissueMap[inv.invoice_ref]);
                            }}
                          >
                            Reissued from: <b>{inv.prev_invoice_ref || inv.previous_invoice_ref || reissueMap[inv.invoice_ref]}</b>
                          </div>
                        )}
                      </td>
                      <td className="text-center">
                        {inv.invoice_date
                          ? new Date(inv.invoice_date).toLocaleDateString("th-TH")
                          : "-"}
                        {inv.due_date &&
                          <div style={{ fontSize: 12, color: isExpired ? "#be0000" : isNearlyExpired ? "#c6a800" : "#999" }}>
                            หมดอายุ: {dayjs(inv.due_date).format('DD/MM/YY')}
                          </div>
                        }
                      </td>
                      <td className="text-center">
                        {inv.receipt_refs
                          ? inv.receipt_refs.split(',').map((ref, idx) =>
                            <span
                              key={ref + idx}
                              className="badge bg-info text-dark me-1"
                              style={{ fontSize: 14, fontWeight: 500, letterSpacing: 1 }}
                            >
                              {ref.trim()}
                            </span>
                          )
                          : (
                            <span className="text-secondary">
                              <i className="bi bi-clock"></i> ไม่มี
                            </span>
                          )
                        }
                      </td>

                      <td>{inv.customer_name}</td>

                      <td className="text-end">{parseFloat(inv.subtotal).toLocaleString()}</td>
                      <td className="text-end">{parseFloat(inv.total).toLocaleString()}</td>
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
              onChange={e => {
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
              {[10, 20, 50, 100].map(n => (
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
            <Pagination className="mb-0 justify-content-center" style={{ borderRadius: 20 }}>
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
                    boxShadow: i + 1 === currentPage ? "0 2px 8px #e3edff" : undefined,
                  }}
                >
                  {i + 1}
                </Pagination.Item>
              ))}
              <Pagination.Next
                disabled={currentPage === pageCount}
                onClick={() => setCurrentPage(Math.min(pageCount, currentPage + 1))}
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
              setSidebarMode('iv-create');
              fetchQuotations();
            }}
            mode={mode}
            quotationData={editData}
            companyId={companyId}
            teamId={teamId}
            company={company}
          />
        </motion.div>
      </Container>
    </>
  );
}

export default InvoicePage;
