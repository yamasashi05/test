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
import dayjs from "dayjs";
import { Dropdown } from "react-bootstrap";

function InvoicePage({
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

  // ---- i18n (Text ทั้งหมดอยู่ตรงนี้) ----
  const lang = (localStorage.getItem("language") || "th")
    .toLowerCase()
    .startsWith("en")
    ? "en"
    : "th";

  const T = {
    th: {
      // Common UI
      refresh: "🔄 รีเฟรช",
      create: "➕ สร้าง",
      exportSelected: "📤 ส่งออกที่เลือก",
      allStatus: "-- ทุกสถานะ --",
      searchCustomer: "ค้นหาลูกค้า",
      noDataInvoice: "ไม่พบข้อมูลใบแจ้งหนี้",
      rowsPerPageLabel: "แสดง",
      itemsLabel: "รายการ",

      // Status labels
      status_unpaid: "ค้างชำระ",
      status_paid: "ชำระแล้ว",
      status_cancelled: "ยกเลิก",
      status_draft: "ฉบับร่าง",
      status_unknown: "ไม่ทราบสถานะ",
      archived: "เก็บประวัติ",

      // Confirm dialog
      confirmChangeTitle: "ยืนยันการเปลี่ยนสถานะ?",
      confirmChangeBtn: "ใช่, เปลี่ยนสถานะ",
      cancelBtn: "ยกเลิก",

      // Auth/session
      sessionExpiredTitle: "หมดอายุ",
      sessionExpiredBody: "กรุณาเข้าสู่ระบบใหม่",

      // Alerts / messages
      notInTeam: "คุณยังไม่ได้สังกัดทีม กรุณาติดต่อผู้ดูแลระบบ",
      invoiceCancelled: "ยกเลิกใบแจ้งหนี้แล้ว",
      invoiceStatusUpdated: "อัปเดตสถานะใบแจ้งหนี้แล้ว",
      cannotRevertDraft: "ไม่สามารถเปลี่ยนใบแจ้งหนี้กลับเป็นฉบับร่างได้",
      archivedCannotModify: "ใบแจ้งหนี้ที่ถูกเก็บประวัติไม่สามารถแก้ไขได้",
      archivedCannotOpen: "ใบแจ้งหนี้ที่ถูกเก็บประวัติไม่สามารถเปิดได้",
      failedLoadInvoiceTitle: "เกิดข้อผิดพลาด",
      failedLoadInvoiceBody: "ไม่สามารถโหลดใบแจ้งหนี้ได้",
      failedOpenInvoice: "ไม่สามารถเปิดใบแจ้งหนี้ได้",
      failedOpenReceiptForm: "ไม่สามารถเปิดฟอร์มใบเสร็จได้",
      invoiceNotFound: "ไม่พบใบแจ้งหนี้ในรายการปัจจุบัน",
      invoiceSetUnpaid: "ตั้งสถานะใบแจ้งหนี้เป็นค้างชำระแล้ว",

      // Table headers
      th_updateStatus: "อัปเดตสถานะ",
      th_invoiceNo: "เลขที่ใบแจ้งหนี้",
      th_issueDate: "วันที่ออก",
      th_receiptRef: "ใบเสร็จอ้างอิง",
      th_customer: "ชื่อลูกค้า",
      th_subtotal: "ยอดรวม",
      th_total: "ยอดสุทธิ",

      // Summary
      totalDocs: "📄 ทั้งหมด",
      noInvoice: "ไม่มี Invoice",
      noReceipt: "ไม่มีใบเสร็จ",

      // Tabs
      tab_all: "ทั้งหมด",
      tab_draft: "รอตอบรับ",
      tab_expired: "พ้นกำหนด",
      tab_approved: "ยอมรับแล้ว",
      tab_cancelled: "ปฏิเสธแล้ว",

      // Misc
      expiredLabel: "หมดอายุ",
      none: "ไม่มี",
      doubleClickHint: "ดับเบิ้ลคลิกเพื่อดูรายละเอียด/แก้ไข",

      // Relations
      approvedAs: "อนุมัติเป็น",
      reissuedFrom: "ออกใหม่จาก",
    },
    en: {
      refresh: "🔄 Refresh",
      create: "➕ Create",
      exportSelected: "📤 Export selected",
      allStatus: "-- All statuses --",
      searchCustomer: "Search customer",
      noDataInvoice: "No invoices found",
      rowsPerPageLabel: "Show",
      itemsLabel: "items",

      status_unpaid: "Unpaid",
      status_paid: "Paid",
      status_cancelled: "Cancelled",
      status_draft: "Draft",
      status_unknown: "Unknown",
      archived: "Archived",

      confirmChangeTitle: "Confirm status change?",
      confirmChangeBtn: "Yes, change status",
      cancelBtn: "Cancel",

      sessionExpiredTitle: "Session expired",
      sessionExpiredBody: "Please login again",

      notInTeam: "You are not in a team. Please contact admin.",
      invoiceCancelled: "Invoice cancelled",
      invoiceStatusUpdated: "Invoice status updated",
      cannotRevertDraft: "Invoices cannot be reverted to Draft",
      archivedCannotModify: "Archived invoices cannot be modified",
      archivedCannotOpen: "Archived invoices cannot be opened",
      failedLoadInvoiceTitle: "Error",
      failedLoadInvoiceBody: "Unable to load invoice",
      failedOpenInvoice: "Failed to open invoice",
      failedOpenReceiptForm: "Failed to open receipt form",
      invoiceNotFound: "Invoice not found in current list",
      invoiceSetUnpaid: "Invoice set to Unpaid",

      th_updateStatus: "Update status",
      th_invoiceNo: "Invoice No.",
      th_issueDate: "Issue date",
      th_receiptRef: "Receipt refs",
      th_customer: "Customer",
      th_subtotal: "Subtotal",
      th_total: "Total",

      totalDocs: "📄 Total",
      noInvoice: "No Invoice",
      noReceipt: "No receipt",

      tab_all: "All",
      tab_draft: "Pending",
      tab_expired: "Expired",
      tab_approved: "Approved",
      tab_cancelled: "Rejected",

      expiredLabel: "Due",
      none: "None",
      doubleClickHint: "Double click to view/edit",

      approvedAs: "Approved as",
      reissuedFrom: "Reissued from",
    },
  };

  const t = T[lang];

  // ---- State ----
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
  const [selectedIds, setSelectedIds] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editData, setEditData] = useState(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [company, setCompany] = useState({});
  const [mode, setMode] = useState("iv-create");
  const [tabFilter, setTabFilter] = useState("all");
  const [reissueMap, setReissueMap] = useState({});
  const [quotationNoCount, setQuotationNoCount] = useState({
    with: 0,
    without: 0,
    invoiceWith: 0,
    invoiceWithout: 0,
    receiptWith: 0,
    receiptWithout: 0,
  });
  const [sortConfig, setSortConfig] = useState({ key: "id", direction: "asc" });

  const isCompanySelected = companyId && companyId !== "all";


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

  const getInvoiceStatus = (inv) => {
    const status = (inv.invoice_status || "").toLowerCase();
    if (status === "pending" || status === "draft") return status;
    if (status !== "cancelled" && (inv.receipt_refs || inv.receipt_ref)) {
      return "paid";
    }
    return status;
  };

  const statusLabel = (s) => {
    if (s === "issued" || s === "pending") return t.status_unpaid;
    if (s === "paid") return t.status_paid;
    if (s === "cancelled") return t.status_cancelled;
    if (s === "draft") return t.status_draft;
    return t.status_unknown;
  };

  const getQStatus = (inv) => (inv.quotation_status || inv.status || "").toLowerCase();

  const countDraft = quotations.filter((q) => getQStatus(q) === "draft").length;
  const countApproved = quotations.filter((q) => getInvoiceStatus(q) === "issued").length;
  const countCancelled = quotations.filter((q) => getInvoiceStatus(q) === "cancelled").length;
  const countExpired = quotations.filter(
    (q) =>
      q.due_date &&
      dayjs(q.due_date).isBefore(dayjs(), "day") &&
      getInvoiceStatus(q) !== "cancelled"
  ).length;

  // ---- Auth check ----
  useEffect(() => {
    if (!token) {
      Swal.fire(t.sessionExpiredTitle, t.sessionExpiredBody, "warning").then(() => {
        window.location.href = "/login";
      });
    }
  }, [token, t.sessionExpiredTitle, t.sessionExpiredBody]);

  // ---- Socket setup ----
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

  // ---- Fetch user + teams info ----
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ---- Fetch company info ----
  useEffect(() => {
    if (!companyId) return;
    axios
      .get(`${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => setCompany(res.data || {}))
      .catch(() => setCompany({}));
  }, [companyId, token]);

  const fetchQuotations = async () => {
    if (!teamId || !companyId) return;
    setLoading(true);

    const headers = { Authorization: `Bearer ${token}` };
    let allInvoices = [];

    try {
      if (companyId === "all") {
        const listRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company`, { headers });
        const companies = Array.isArray(listRes.data) ? listRes.data : [];

        const promises = companies.map(async (company) => {
          const params = { company_id: company.id, team_id: teamId, limit: 100 };

          const activeRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/invoices`, { params, headers });
          const activeRows = activeRes.data?.data || [];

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

  const openReceiptFormForInvoice = async (id) => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/invoices/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setEditData(res.data);
      setMode("re-create");
      setShowSidebar(true);
    } catch (err) {
      toast.error(t.failedOpenReceiptForm);
    }
  };

  const handleApproveInvoice = async (id, openReceipt = false) => {
    try {
      await axios.put(
        `${process.env.REACT_APP_API_URL}/api/invoices/${id}/status`,
        { status: "issued" },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(t.invoiceSetUnpaid);
      await fetchQuotations();
      if (openReceipt) await openReceiptFormForInvoice(id);
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || t.invoiceStatusUpdated;
      toast.error(msg);
    }
  };

  const openInvoiceByRef = async (ref) => {
    if (!ref) return;
    try {
      const match = quotations.find(
        (q) => (q.invoice_ref || "").toLowerCase() === String(ref).toLowerCase()
      );
      if (!match?.id) {
        toast.error(t.invoiceNotFound);
        return;
      }
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/invoices/${match.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setEditData(res.data);
      setMode("iv-edit");
      setShowSidebar(true);
    } catch (err) {
      toast.error(t.failedOpenInvoice);
    }
  };

  useEffect(() => {
    if (teamId && companyId) fetchQuotations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId, companyId]);

  useEffect(() => {
    let data = [...quotations];

    if (tabFilter === "draft") {
      data = data.filter((q) => getQStatus(q) === "draft");
    } else if (tabFilter === "expired") {
      data = data.filter(
        (q) =>
          q.due_date &&
          dayjs(q.due_date).isBefore(dayjs(), "day") &&
          getInvoiceStatus(q) !== "cancelled"
      );
    } else if (tabFilter === "approved") {
      data = data.filter((q) => getInvoiceStatus(q) === "issued");
    } else if (tabFilter === "cancelled") {
      data = data.filter((q) => getInvoiceStatus(q) === "cancelled");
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
      data = data.filter((q) => getInvoiceStatus(q) === statusFilter.toLowerCase());
    }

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

  const handleToggleStatus = async (id, targetStatus) => {
    const statusText =
      targetStatus === "approved"
        ? t.status_unpaid
        : targetStatus === "pending"
          ? t.status_unpaid
          : targetStatus === "paid"
            ? t.status_paid
            : targetStatus === "draft"
              ? t.status_draft
              : t.status_cancelled;

    const invoice = quotations.find((q) => String(q.id) === String(id));
    if (invoice?._archived) {
      toast.error(t.archivedCannotModify);
      return;
    }

    const result = await Swal.fire({
      title: t.confirmChangeTitle,
      text: `คุณต้องการเปลี่ยนสถานะเป็น "${statusText}" หรือไม่?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: t.confirmChangeBtn,
      cancelButtonText: t.cancelBtn,
    });

    if (!result.isConfirmed) return;

    try {
      if (targetStatus === "cancelled") {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/invoices/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        toast.success(t.invoiceCancelled);
      } else if (targetStatus === "approved") {
        await handleApproveInvoice(id, true);
        return;
      } else if (targetStatus === "pending" || targetStatus === "paid") {
        await axios.put(
          `${process.env.REACT_APP_API_URL}/api/invoices/${id}/status`,
          { status: targetStatus },
          { headers: { Authorization: `Bearer ${token}` } }
        );
        toast.success(t.invoiceStatusUpdated);
        if (targetStatus === "pending") {
          await openReceiptFormForInvoice(id);
        }
      } else if (targetStatus === "draft") {
        toast(t.cannotRevertDraft);
        return;
      }

      await fetchQuotations();
    } catch (err) {
      const msg = err?.response?.data?.error || err?.message || t.invoiceStatusUpdated;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teamId, companyId]);

  const pageCount = Math.ceil(filtered.length / rowsPerPage);
  const displayed = filtered.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const locale = lang === "en" ? "en-US" : "th-TH";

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

  const formatDateForMeta = (value) => {
    if (!value) return "-";
    const d = dayjs(value);
    return d.isValid() ? d.format("DD/MM/YYYY") : "-";
  };
  const dateRangeLabel =
    startDate || endDate
      ? `${formatDateForMeta(startDate)} - ${formatDateForMeta(endDate)}`
      : "-";

  return (
    <>
      {!hideNavbar && <NavbarWithSidebar />}
      <Container fluid className="mt-4">
        <Row className="mb-3">
          {!hideChart && <QuotationChart team_id={teamId} company_id={companyId} />}

          <Col>
            <Form.Group controlId="invFilterSearch">
              <Form.Label className="mb-1 small fw-semibold text-muted">
                ค้นหาลูกค้า
              </Form.Label>
              <Form.Control
                type="text"
                placeholder={t.searchCustomer}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Form.Group>
          </Col>

          <Col>
            <Form.Group controlId="invFilterStatus">
              <Form.Label className="mb-1 small fw-semibold text-muted">
                สถานะใบแจ้งหนี้
              </Form.Label>
              <Form.Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">{t.allStatus}</option>
                <option value="pending">{t.status_unpaid}</option>
                <option value="paid">{t.status_paid}</option>
                <option value="issued">{t.status_unpaid}</option>
                <option value="cancelled">{t.status_cancelled}</option>
              </Form.Select>
            </Form.Group>
          </Col>

          <Col>
            <Form.Group controlId="invFilterTeam">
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
                {user?.teams?.map((tt) => (
                  <option key={tt.team_id} value={tt.team_id}>
                    {tt.team_name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>
          </Col>

          <Col>
            <Form.Group controlId="invFilterStartDate">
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
            <Form.Group controlId="invFilterEndDate">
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
            <Button variant="secondary" onClick={fetchQuotations}>
              {t.refresh}
            </Button>

            <Button
              className="ms-2"
              variant="primary"
              onClick={() => {
                if (!isCompanySelected) {
                  Swal.fire({
                    icon: "warning",
                    title: lang === "en" ? "Please select a company" : "กรุณาเลือกบริษัท",
                    text:
                      lang === "en"
                        ? "You must select a company before creating an invoice."
                        : "คุณต้องเลือกบริษัทก่อนจึงจะสามารถสร้างใบแจ้งหนี้ได้",
                    confirmButtonText: lang === "en" ? "OK" : "ตกลง",
                  });
                  return;
                }

                setEditData(null);
                setMode("iv-create");
                setShowSidebar(true);
              }}
              disabled={!teamId}
            >
              {t.create}
            </Button>


            <Button variant="success" disabled={selectedIds.length === 0} onClick={() => setShowModal(true)}>
              {t.exportSelected}
            </Button>

            <ExportModal
              show={showModal}
              onClose={() => setShowModal(false)}
              quotationIds={selectedIds}
              isAllCompanies={companyId === "all"}
              reportMeta={{
                issuer: user?.username || user?.name || user?.email || "-",
                dateRange: dateRangeLabel,
              }}
              reportTitle="รายงานใบแจ้งหนี้"
              docType="invoice"
            />
          </Col>
        </Row>

        {!user?.teams?.length && (
          <Row>
            <Col>
              <div className="alert alert-warning">{t.notInTeam}</div>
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
                  background: tabFilter === "all" ? "var(--bs-primary)" : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("all")}
              >
                {t.tab_all}{" "}
                <span className="badge bg-light text-dark ms-1">{quotations.length}</span>
              </Button>

              <Button
                size="md"
                className="px-4 fw-bold"
                variant={tabFilter === "draft" ? "warning" : "outline-warning"}
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background: tabFilter === "draft" ? "var(--bs-warning)" : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("draft")}
              >
                {t.tab_draft}{" "}
                <span className="badge bg-light text-dark ms-1">{countDraft}</span>
              </Button>

              <Button
                size="md"
                className="px-4 fw-bold"
                variant={tabFilter === "expired" ? "danger" : "outline-danger"}
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background: tabFilter === "expired" ? "var(--bs-danger)" : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("expired")}
              >
                {t.tab_expired}{" "}
                <span className="badge bg-light text-dark ms-1">{countExpired}</span>
              </Button>

              <Button
                size="md"
                className="px-4 fw-bold"
                variant={tabFilter === "approved" ? "success" : "outline-success"}
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background: tabFilter === "approved" ? "var(--bs-success)" : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("approved")}
              >
                {t.tab_approved}{" "}
                <span className="badge bg-light text-dark ms-1">{countApproved}</span>
              </Button>

              <Button
                size="md"
                className="px-4 fw-bold"
                variant={tabFilter === "cancelled" ? "secondary" : "outline-secondary"}
                style={{
                  borderRadius: 20,
                  minWidth: 110,
                  transition: "0.2s",
                  background: tabFilter === "cancelled" ? "var(--bs-secondary)" : "var(--app-body-bg)",
                }}
                onClick={() => setTabFilter("cancelled")}
              >
                {t.tab_cancelled}{" "}
                <span className="badge bg-light text-dark ms-1">{countCancelled}</span>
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
                {t.totalDocs}: {quotations.length}
              </span>
              <span style={{ margin: "0 16px" }}>|</span>
              <span style={{ color: "#6c757d", fontWeight: "bold" }}>
                {t.noInvoice}: {quotationNoCount.invoiceWithout ?? 0}
              </span>
              <span style={{ margin: "0 16px" }}>|</span>
              <span style={{ color: "#6c757d", fontWeight: "bold" }}>
                {t.noReceipt}: {quotationNoCount.receiptWithout ?? 0}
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
            <thead>
              <tr className="align-middle text-center" style={{ fontSize: 16, fontWeight: 600 }}>
                <th>
                  <Form.Check
                    type="checkbox"
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? filtered.map((q) => q.id) : [])
                    }
                  />
                </th>
                <th style={{ width: 120 }}>{t.th_updateStatus}</th>
                <th onClick={() => handleSort("invoice_ref")} style={{ cursor: "pointer" }}>
                  {t.th_invoiceNo} {getSortIcon("invoice_ref")}
                </th>
                <th>{t.th_issueDate}</th>
                <th>{t.th_receiptRef}</th>
                <th>{t.th_customer}</th>
                <th onClick={() => handleSort("subtotal")} style={{ cursor: "pointer" }}>
                  {t.th_subtotal} {getSortIcon("subtotal")}
                </th>
                <th onClick={() => handleSort("total")} style={{ cursor: "pointer" }}>
                  {t.th_total} {getSortIcon("total")}
                </th>
              </tr>
            </thead>

            <tbody>
              {displayed.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center text-muted py-5" style={{ fontSize: 18 }}>
                    <i className="bi bi-clipboard-x" style={{ fontSize: 32, color: "#ced4da" }} /> <br />
                    {t.noDataInvoice}
                  </td>
                </tr>
              ) : (
                displayed.map((inv) => {
                  let trStyle = {};
                  let isExpired = false,
                    isNearlyExpired = false;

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
                          Swal.fire(
                            t.status_cancelled,
                            t.archivedCannotOpen,
                            "info"
                          );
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
                          Swal.fire(t.failedLoadInvoiceTitle, t.failedLoadInvoiceBody, "error");
                        }
                      }}
                      title={readOnly ? "" : t.doubleClickHint}
                    >
                      <td className="text-center">
                        <Form.Check
                          checked={selectedIds.includes(inv.id)}
                          onChange={(e) =>
                            setSelectedIds((prev) =>
                              e.target.checked ? [...prev, inv.id] : prev.filter((id) => id !== inv.id)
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
                              s === "paid" ? "primary" : s === "cancelled" ? "secondary" : "warning";

                            const label =
                              s === "paid"
                                ? `💰 ${t.status_paid}`
                                : s === "cancelled"
                                  ? `🚫 ${t.status_cancelled}`
                                  : `⏳ ${t.status_unpaid}`;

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
                                    <Dropdown.Item disabled>{t.archived}</Dropdown.Item>
                                  ) : (
                                    <>
                                      {/* ตั้งเป็นค้างชำระ */}
                                      {s !== "pending" && s !== "issued" && (
                                        <Dropdown.Item onClick={() => handleToggleStatus(inv.id, "pending")}>
                                          ⏳ {t.status_unpaid}
                                        </Dropdown.Item>
                                      )}

                                      {/* ตั้งเป็นชำระแล้ว */}
                                      {s !== "paid" && (
                                        <Dropdown.Item onClick={() => handleToggleStatus(inv.id, "paid")}>
                                          💰 {t.status_paid}
                                        </Dropdown.Item>
                                      )}

                                      <Dropdown.Divider />

                                      {/* ยกเลิก */}
                                      {s !== "cancelled" && (
                                        <Dropdown.Item
                                          className="text-danger"
                                          onClick={() => handleToggleStatus(inv.id, "cancelled")}
                                        >
                                          🚫 {t.status_cancelled}
                                        </Dropdown.Item>
                                      )}

                                      {/* (คง behavior เดิมของคุณไว้) */}
                                      {s === "cancelled" && (
                                        <Dropdown.Item
                                          className="text-success"
                                          onClick={() => handleToggleStatus(inv.id, "approved")}
                                        >
                                          ⏳ {t.status_unpaid}
                                        </Dropdown.Item>
                                      )}
                                    </>
                                  )}
                                </Dropdown.Menu>
                              </>
                            );
                          })()}
                        </Dropdown>
                      </td>

                      <td
                        className="text-primary text-decoration-underline"
                        style={{ cursor: "pointer" }}
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (readOnly) return;
                          if (inv._archived) {
                            toast.error(t.archivedCannotOpen);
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
                            Swal.fire(t.failedLoadInvoiceTitle, t.failedLoadInvoiceBody, "error");
                          }
                        }}
                      >
                        {inv.invoice_ref}

                        {getInvoiceStatus(inv) === "cancelled" &&
                          (inv.new_invoice_ref ||
                            inv.reissued_invoice_ref ||
                            reissueMap[inv.invoice_ref]) && (
                            <div
                              className="text-muted small text-decoration-underline"
                              style={{ cursor: "pointer" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                openInvoiceByRef(
                                  inv.new_invoice_ref ||
                                  inv.reissued_invoice_ref ||
                                  reissueMap[inv.invoice_ref]
                                );
                              }}
                            >
                              {t.approvedAs}:{" "}
                              <b>
                                {inv.new_invoice_ref ||
                                  inv.reissued_invoice_ref ||
                                  reissueMap[inv.invoice_ref]}
                              </b>
                            </div>
                          )}

                        {getInvoiceStatus(inv) === "issued" &&
                          (inv.prev_invoice_ref ||
                            inv.previous_invoice_ref ||
                            reissueMap[inv.invoice_ref]) && (
                            <div
                              className="text-muted small text-decoration-underline"
                              style={{ cursor: "pointer" }}
                              onClick={(e) => {
                                e.stopPropagation();
                                openInvoiceByRef(
                                  inv.prev_invoice_ref ||
                                  inv.previous_invoice_ref ||
                                  reissueMap[inv.invoice_ref]
                                );
                              }}
                            >
                              {t.reissuedFrom}:{" "}
                              <b>
                                {inv.prev_invoice_ref ||
                                  inv.previous_invoice_ref ||
                                  reissueMap[inv.invoice_ref]}
                              </b>
                            </div>
                          )}
                      </td>

                      <td className="text-center">
                        {inv.invoice_date
                          ? new Date(inv.invoice_date).toLocaleDateString(locale)
                          : "-"}

                        {inv.due_date && (
                          <div
                            style={{
                              fontSize: 12,
                              color: isExpired ? "#be0000" : isNearlyExpired ? "#c6a800" : "#999",
                            }}
                          >
                            {t.expiredLabel}: {dayjs(inv.due_date).format("DD/MM/YY")}
                          </div>
                        )}
                      </td>

                      <td className="text-center">
                        {inv.receipt_refs ? (
                          inv.receipt_refs.split(",").map((ref, idx) => (
                            <span
                              key={ref + idx}
                              className="badge bg-info text-dark me-1"
                              style={{ fontSize: 14, fontWeight: 500, letterSpacing: 1 }}
                            >
                              {ref.trim()}
                            </span>
                          ))
                        ) : (
                          <span className="text-secondary">
                            <i className="bi bi-clock"></i> {t.none}
                          </span>
                        )}
                      </td>

                      <td>{inv.customer_name}</td>

                      <td className="text-end">
                        {Number.parseFloat(inv.subtotal || 0).toLocaleString(locale)}
                      </td>
                      <td className="text-end">
                        {Number.parseFloat(inv.total || 0).toLocaleString(locale)}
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
              <span className="fw-semibold text-secondary">ยอดรวมทั้งหมด</span>
              <span className="fw-bold text-primary">{fmtMoney(sumDisplayed.subtotal, locale)}</span>
            </div>

            <div className="d-flex justify-content-between mb-2">
              <span className="fw-semibold text-secondary">ยอดสุทธิทั้งหมด</span>
              <span className="fw-bold text-success">{fmtMoney(sumDisplayed.total, locale)}</span>
            </div>

            <hr className="my-2" />
          </div>
        </div>

        <Row className="justify-content-center align-items-center mb-3 gap-2">
          <Col xs="auto" className="d-flex align-items-center gap-2">
            <span className="fw-bold text-secondary" style={{ fontSize: 15 }}>
              <i className="bi bi-list-ol me-1" /> {t.rowsPerPageLabel}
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
              ({filtered.length} {t.itemsLabel})
            </span>
          </Col>

          <Col xs="auto">
            <Pagination className="mb-0 justify-content-center" style={{ borderRadius: 20 }}>
              <Pagination.First disabled={currentPage === 1} onClick={() => setCurrentPage(1)} />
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
              <Pagination.Last disabled={currentPage === pageCount} onClick={() => setCurrentPage(pageCount)} />
            </Pagination>
          </Col>
        </Row>

        <motion.div initial={{ opacity: 0, x: 100 }} animate={{ opacity: 1, x: 0 }}>
          <QuotationSidebar
            show={showSidebar}
            onHide={() => {
              setShowSidebar(false);
              setEditData(null);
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
