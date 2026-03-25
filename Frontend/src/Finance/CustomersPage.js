// ✅ QuotationPage.js (Team-Only Version, React 18+)

import React, { useEffect, useState } from "react";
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
import { Dropdown, ButtonGroup } from "react-bootstrap";

function CustomersPage({ companyId: propCompanyId, hideNavbar, hideChart , readOnly}) {
  const params = useParams();
  const companyId = propCompanyId || params.companyId;
  const token = localStorage.getItem("token");
  const socket = getSocket();

  // State
  const [user, setUser] = useState(null);
  const [selectedTeamId, setSelectedTeamId] = useState(""); // ทีมที่เลือก
  const [quotations, setQuotations] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10); // เดิม fix 10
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
  // ==== ด้านบนสุดฟังก์ชันใน component (ก่อน return) ====

  // ฟังก์ชันนับจำนวนแต่ละสถานะ
  const countDraft = quotations.filter(q => q.status === "draft").length;
  const countApproved = quotations.filter(q => q.status === "approved").length;
  const countCancelled = quotations.filter(q => q.status === "cancelled").length;

  // พ้นกำหนด: ถ้า status เป็น draft และ expire_date < วันนี้
  const today = new Date();
  // ปรับ countExpired
  const countExpired = quotations.filter(q =>
    q.expire_date &&
    dayjs(q.expire_date).isBefore(dayjs(), 'day') &&
    ["approved", "cancelled"].indexOf((q.status || '').toLowerCase()) === -1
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

  // Fetch user + teams info
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);

        // default ให้เลือกทีมแรกถ้ามี
        if (res.data?.teams?.length > 0) {
          setSelectedTeamId(res.data.teams[0].team_id + "");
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
  if (!selectedTeamId || !companyId) return;
  setLoading(true);

  try {
    const headers = { Authorization: `Bearer ${token}` };

    // ================================
    // ⚡ MODE: ALL COMPANIES
    // ================================
    if (companyId === "all") {
      console.log("📌 Fetching ALL companies quotations...");

      // โหลดรายชื่อบริษัททั้งหมดที่ user มีสิทธิ์
      const listRes = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/sme_company`,
        { headers }
      );

      const companies = Array.isArray(listRes.data) ? listRes.data : [];

      // ยิง API ของทุกบริษัทพร้อมกัน
      const results = await Promise.all(
        companies.map(async (c) => {
          try {
            const res = await axios.get(
              `${process.env.REACT_APP_API_URL}/api/quotations`,
              {
                params: {
                  company_id: c.id,
                  team_id: selectedTeamId,
                  limit: 300, // โหลดมากขึ้นหน่อย
                },
                headers,
              }
            );
            return res.data?.data || [];
          } catch (err) {
            console.warn("⚠ Error fetching company:", c.id, err);
            return [];
          }
        })
      );

      // รวม quotations ทั้งหมด
      const merged = results.flat();

      // Unique by ID
      const uniqueData = Object.values(
        merged.reduce((acc, cur) => {
          acc[cur.id] = cur;
          return acc;
        }, {})
      );

      setQuotations(uniqueData);

      // Update Counter
      setQuotationNoCount({
        with: uniqueData.filter(q => q.quotation_no).length,
        without: uniqueData.filter(q => !q.quotation_no).length,
        invoiceWith: uniqueData.filter(q => q.invoice_ref).length,
        invoiceWithout: uniqueData.filter(q => !q.invoice_ref).length,
        receiptWith: uniqueData.filter(q => q.receipt_ref).length,
        receiptWithout: uniqueData.filter(q => !q.receipt_ref).length,
      });

      setLoading(false);
      return;
    }

    // ================================
    // 🟩 MODE: SINGLE COMPANY
    // ================================
    console.log("📌 Fetching quotations for company:", companyId);

    const res = await axios.get(
      `${process.env.REACT_APP_API_URL}/api/quotations`,
      {
        params: {
          company_id: companyId,
          team_id: selectedTeamId,
          limit: 200,
        },
        headers,
      }
    );

    let data = res.data?.data || [];

    // Unique by ID
    const uniqueData = Object.values(
      data.reduce((acc, cur) => {
        acc[cur.id] = cur;
        return acc;
      }, {})
    );

    setQuotations(uniqueData);

    // Counter
    setQuotationNoCount({
      with: uniqueData.filter(q => q.quotation_no).length,
      without: uniqueData.filter(q => !q.quotation_no).length,
      invoiceWith: uniqueData.filter(q => q.invoice_ref).length,
      invoiceWithout: uniqueData.filter(q => !q.invoice_ref).length,
      receiptWith: uniqueData.filter(q => q.receipt_ref).length,
      receiptWithout: uniqueData.filter(q => !q.receipt_ref).length,
    });

  } catch (err) {
    console.error("[ERROR] fetchQuotations:", err);
  } finally {
    setLoading(false);
  }
};
  // refetch เมื่อเปลี่ยนทีม หรือบริษัท
  useEffect(() => {
    if (selectedTeamId && companyId) fetchQuotations();
    // eslint-disable-next-line
  }, [selectedTeamId, companyId]);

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
    if (statusFilter)
      data = data.filter((q) => (q.status || '').toLowerCase() === statusFilter.toLowerCase());
    if (startDate)
      data = data.filter(
        (q) => new Date(q.quotation_date) >= new Date(startDate)
      );
    if (endDate)
      data = data.filter(
        (q) => new Date(q.quotation_date) <= new Date(endDate)
      );
    setFiltered(data);
    setCurrentPage(1);
  }, [search, statusFilter, startDate, endDate, quotations]);

  useEffect(() => {
    let data = [...quotations];

    if (tabFilter === "draft") {
      data = data.filter(q => (q.status || '').toLowerCase() === "draft");
    } else if (tabFilter === "expired") {
      data = data.filter(
        q =>
          q.expire_date &&
          dayjs(q.expire_date).isBefore(dayjs(), 'day') &&
          ["approved", "cancelled"].indexOf((q.status || '').toLowerCase()) === -1
      );
    } else if (tabFilter === "approved") {
      data = data.filter(q => (q.status || '').toLowerCase() === "approved");
    } else if (tabFilter === "cancelled") {
      data = data.filter(q => (q.status || '').toLowerCase() === "cancelled");
    }
    // **อย่าลืม combine กับ search, statusFilter, startDate, endDate เดิม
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
      data = data.filter(
        (q) => (q.status || '').toLowerCase() === statusFilter.toLowerCase()
      );
    }
    if (startDate)
      data = data.filter((q) => new Date(q.quotation_date) >= new Date(startDate));
    if (endDate)
      data = data.filter((q) => new Date(q.quotation_date) <= new Date(endDate));

    setFiltered(data);
    setCurrentPage(1);
  }, [tabFilter, quotations, search, statusFilter, startDate, endDate]);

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

      toast.success(`สถานะใบเสนอราคาถูกเปลี่ยนเป็น ${statusText}`);

      setQuotations((prev) =>
        prev.map((q) =>
          q.id === id
            ? {
              ...q,
              status: targetStatus,
              invoice_ref: invoice_ref || q.invoice_ref,
            }
            : q
        )
      );

      socket.emit("quotationStatusUpdated", { id, newStatus: targetStatus });
    } catch (err) {
      toast.error("อัปเดตสถานะล้มเหลว");
    }
  };

  // socket.io update
  useEffect(() => {
    socket.on("quotationCreated", (data) => {
      toast.success(`📄 เพิ่มใบเสนอราคาสำเร็จ: ${data.quotation_no}`);
      setQuotations((prev) => {
        if (prev.some((q) => q.id === data.id)) {
          return prev.map((q) => (q.id === data.id ? data : q));
        }
        return [data, ...prev];
      });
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
  }, [selectedTeamId, companyId]);

  const pageCount = Math.ceil(filtered.length / rowsPerPage);
  const displayed = filtered.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  return (
    <>
      {!hideNavbar && <NavbarWithSidebar />}
      <Container fluid className="mt-4">
        <Row className="mb-3">
          {!hideChart && (
            <QuotationChart team_id={selectedTeamId} company_id={companyId} />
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
              value={selectedTeamId}
              onChange={e => {
                setSelectedTeamId(e.target.value);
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
            {(!readOnly) && (
            <Button
              className="ms-2"
              variant="primary"
              onClick={() => setShowSidebar(true)}
              disabled={!selectedTeamId}
            >
              ➕ สร้าง
            </Button>
            )}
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
        
        {loading ? (
          <div className="text-center py-5">
            <Spinner animation="border" variant="primary" />
          </div>
        ) : (
          <Table
            striped
            bordered
            hover
            responsive
            className="shadow-sm"
            style={{ borderRadius: 16, overflow: "hidden", background: "#fcfcfd" }}
          >
            <thead style={{ background: "#e8f0fe" }}>
              <tr className="align-middle text-center" style={{ fontSize: 16, fontWeight: 600 }}>
                <th>หมายเลขลูกค้า</th>
                <th>สถานะ</th>
                <th>เลขประจำตัวผู้เสียภาษี</th>
                <th>ชื่อลูกค้า</th>
                <th >เครดิต</th>
                <th>วันที่รับวางบิล</th>
                <th>วันที่รับเงิน</th>
              </tr>
            </thead>
            <tbody>
              {displayed.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted py-5" style={{ fontSize: 18 }}>
                    <i className="bi bi-clipboard-x" style={{ fontSize: 32, color: "#ced4da" }} /> <br />
                    ไม่พบข้อมูล
                  </td>
                </tr>
              ) : (
                displayed.map((q) => {
                  // === Highlight logic ===
                  let trStyle = {};
                  let isExpired = false, isNearlyExpired = false;

                  // กำหนดวันหมดอายุ
                  if (q.status === "draft" && q.expire_date) {
                    const exp = dayjs(q.expire_date);
                    const today = dayjs();
                    if (exp.isBefore(today, "day")) {
                      isExpired = true; // หมดอายุ
                    } else if (exp.diff(today, "day") <= 3) {
                      isNearlyExpired = true; // ใกล้หมดอายุ (<= 3 วัน)
                    }
                  }

                  if (isExpired) {
                    trStyle.background = "#ffeaea";      // แดงจาง
                    trStyle.color = "#a20000";
                    trStyle.fontWeight = 600;
                  } else if (isNearlyExpired) {
                    trStyle.background = "#fffbe6";      // เหลืองอ่อน
                    trStyle.color = "#8a6400";
                    trStyle.fontWeight = 600;
                  }

                  return (
                    <tr
                      key={q.id}
                      style={trStyle}
                      className="row-hover"
                      onDoubleClick={async () => {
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
                      title="ดับเบิ้ลคลิกเพื่อดูรายละเอียด/แก้ไข"
                    >
                      {/* หมายเลขลูกค้า */}
                      <td className="text-center">{q.customer_no || q.customer_id || q.customer_number || "-"}</td>
                      {/* สถานะ */}
                      <td className="text-center">{q.status || "-"}</td>
                      {/* เลขประจำตัวผู้เสียภาษี */}
                      <td className="text-center">{q.tax_id || q.tin || q.tax_number || "-"}</td>
                      {/* ชื่อลูกค้า */}
                      <td>{q.customer_name || "-"}</td>
                      {/* เครดิต */}
                      <td className="text-end">
                        {q.credit != null
                          ? parseFloat(q.credit).toLocaleString()
                          : q.credit_amount != null
                            ? parseFloat(q.credit_amount).toLocaleString()
                            : "-"}
                      </td>
                      {/* วันที่รับวางบิล */}
                      <td className="text-center">
                        {q.bill_received_date
                          ? new Date(q.bill_received_date).toLocaleDateString("th-TH")
                          : q.billing_date
                            ? new Date(q.billing_date).toLocaleDateString("th-TH")
                            : "-"}
                      </td>
                      {/* วันที่รับเงิน */}
                      <td className="text-center">
                        {q.payment_received_date
                          ? new Date(q.payment_received_date).toLocaleDateString("th-TH")
                          : q.paid_date
                            ? new Date(q.paid_date).toLocaleDateString("th-TH")
                            : q.payment_date
                              ? new Date(q.payment_date).toLocaleDateString("th-TH")
                              : "-"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </Table>

        )}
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
              fetchQuotations();
            }}
            mode={editData ? "edit" : "create"}
            quotationData={editData}
            companyId={companyId}
            teamId={selectedTeamId}
            company={company}
          />
        </motion.div>
      </Container>
    </>
  );
}

export default CustomersPage;
