// ✅ RecieptPage.js (Frontend React) with Optimistic Update for socket.io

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
import NavbarWithSidebar from "../../Sme/NavbarWithSidebar";
import QuotationChart from "./QuotationChart";
import ExportModal from "./ExportModal";
import socket from "../../socket";
import { motion } from "framer-motion";

function RecieptPage({ companyId: propCompanyId, hideNavbar, hideChart }) {
  const { companyId } = useParams();
  const token = localStorage.getItem("token");

  const [user, setUser] = useState(null);
  const [quotations, setQuotations] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;
  const [showSidebar, setShowSidebar] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editData, setEditData] = useState(null);
  const team_id = user?.team_id || "";
  const [mode, setMode] = useState("iv-create"); // 👈 สร้าง state สำหรับ mode
  const [company, setCompany] = useState({});

  // State สำหรับนับจำนวน quotation_no
  const [quotationNoCount, setQuotationNoCount] = useState({
    with: 0,
    without: 0,
  });
  useEffect(() => {
    if (!token) {
      Swal.fire("หมดอายุ", "กรุณาเข้าสู่ระบบใหม่", "warning").then(() => {
        window.location.href = "/login";
      });
    }
  }, []);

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

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
      } catch (err) {
        console.error(err);
      }
    };
    if (token) fetchUser();
  }, [token]);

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

  // Fetch quotations initially (no polling)
  useEffect(() => {
    if (user && companyId) {
      fetchQuotations();
    }
  }, [user, companyId]);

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
    if (statusFilter) data = data.filter((q) => (q.status || '').toLowerCase() === statusFilter.toLowerCase());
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

      // ✅ อัปเดตสถานะ + เลขใบแจ้งหนี้ใน frontend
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

  // useEffect(() => {
  //   socket.on('quotationStatusUpdated', ({ id, newStatus }) => {
  //     setQuotations((prev) =>
  //       prev.map((q) => (q.id === id ? { ...q, status: newStatus } : q))
  //     );
  //   });
  //   return () => socket.off('quotationStatusUpdated');
  // }, []);

  useEffect(() => {
    // On any relevant socket event, re-fetch quotations for real-time update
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
  }, [team_id, companyId]);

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
            <QuotationChart team_id={team_id} company_id={companyId} />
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
            <Button variant="secondary" onClick={() => fetchQuotations()}>
              🔄 Refresh
            </Button>
            <Button
              className="ms-2"
              variant="primary"
              onClick={() => {
                setEditData(null);
                setMode("iv-create"); // 👈 ต้องกำหนด mode
                setShowSidebar(true);
              }}
            >
              ➕ สร้าง
            </Button>

            <QuotationSidebar
              show={showSidebar}
              onHide={() => {
                setShowSidebar(false);
                setEditData(null);
                setMode("iv-create"); // 👈 reset เป็นโหมดสร้างเมื่อปิด
                fetchQuotations(); // อัพเดทข้อมูลทันทีหลังปิด sidebar
              }}
              mode={mode} // ✅ ใช้ mode ที่มาจาก state
              quotationData={editData || {}} // ✅ ป้องกัน null
              companyId={companyId}
              teamId={user?.team_id}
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
            />
          </Col>
        </Row>
        <Row className="mb-2">
          <Col>
            <div
              style={{
                background: "#f8f9fa",
                border: "1px solid #dee2e6",
                borderRadius: 8,
                padding: 12,
                display: "inline-block",
                fontSize: 18,
              }}
            >
              <span
                role="img"
                aria-label="total"
                style={{ color: "#0d6efd", fontWeight: "bold" }}
              >
                📄 ทั้งหมด:
              </span>{" "}
              <span style={{ color: "#0d6efd", fontWeight: "bold" }}>
                {quotations.length}
              </span>
              <span style={{ margin: "0 16px" }}>|</span>
              {/* <span
                role="img"
                aria-label="มี"
                style={{ color: "#198754", fontWeight: "bold" }}
              >
                ✔️ มีใบเสนอราคาแล้ว:
              </span>{" "}
              <span style={{ color: "#198754", fontWeight: "bold" }}>
                {quotationNoCount.with}
              </span> */}
              {/* <span style={{ margin: "0 16px" }}>|</span> */}
              {/* <span
                role="img"
                aria-label="ไม่มี"
                style={{ color: "#6c757d", fontWeight: "bold" }}
              >
                ยังไม่มีใบเสนอราคา:
              </span>{" "}
              <span style={{ color: "#dc3545", fontWeight: "bold" }}>
                {quotationNoCount.without}
              </span> */}
              {/* <span style={{ margin: "0 16px" }}>|</span>
              <span
                role="img"
                aria-label="invoice"
                style={{ color: "#0d6efd", fontWeight: "bold" }}
              >
                🧾 มีใบแจ้งหนี้:
              </span>{" "}
              <span style={{ color: "#0d6efd", fontWeight: "bold" }}>
                {quotationNoCount.invoiceWith ?? 0}
              </span> */}
              {/* <span style={{ margin: "0 16px" }}>|</span> */}
              <span
                role="img"
                aria-label="no-invoice"
                style={{ color: "#6c757d", fontWeight: "bold" }}
              >
                ไม่มีใบแจ้งหนี้:
              </span>{" "}
              <span style={{ color: "#dc3545", fontWeight: "bold" }}>
                {quotationNoCount.invoiceWithout ?? 0}
              </span>
              {/* <span style={{ margin: "0 16px" }}>|</span>
              <span
                role="img"
                aria-label="receipt"
                style={{ color: "#20c997", fontWeight: "bold" }}
              >
                📃 มีใบเสร็จ:
              </span>{" "}
              <span style={{ color: "#20c997", fontWeight: "bold" }}>
                {quotationNoCount.receiptWith ?? 0}
              </span> */}
              <span style={{ margin: "0 16px" }}>|</span>
              <span
                role="img"
                aria-label="no-receipt"
                style={{ color: "#6c757d", fontWeight: "bold" }}
              >
                ไม่มีใบเสร็จ:
              </span>{" "}
              <span style={{ color: "#dc3545", fontWeight: "bold" }}>
                {quotationNoCount.receiptWithout ?? 0}
              </span>
            </div>
          </Col>
        </Row>
        {loading ? (
          <Spinner animation="border" />
        ) : (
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
                <th>ใบเสร็จรับเงิน</th>
                <th>สถานะ</th>
                <th>วันที่</th>
                <th>ใบแจ้งหนี้</th>
                <th>ชื่อลูกค้า</th>
                <th>รายละเอียดการชำระเงิน</th>
                <th>สินค้า</th>
                <th>ยอดเงินรวม</th>
                <th>ยอดสุทธิ</th>
              </tr>
            </thead>
            <tbody>
              {displayed.map((q) => (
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
                    <Button
                      size="sm"
                      variant={q.status === "approved" ? "success" : "warning"}
                      onClick={() => handleToggleStatus(q.id, q.status)}
                    >
                      {q.status === "approved" ? "✅ Approved" : "↩ Draft"}
                    </Button>
                  </td>
                  <td>
                    {q.receipt_ref ? (
                      <span
                        style={{
                          color: "blue",
                          textDecoration: "underline",
                          cursor: "pointer",
                        }}
                        onClick={async () => {
                          try {
                            const res = await axios.get(
                              `${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`,
                              {
                                headers: { Authorization: `Bearer ${token}` },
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
                        {q.receipt_ref}
                      </span>
                    ) : (
                      <span className="text-secondary">
                        <i className="bi bi-clock"></i> ยังไม่มีใบเสร็จ
                      </span>
                    )}
                  </td>
                  <td>
                    <span
                      className={`badge bg-${
                        q.status === "approved" ? "success" : "secondary"
                      }`}
                    >
                      {q.status}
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
                  <td>{q.payment_method || "-"}</td>{" "}
                  {/* รายละเอียดการชำระเงิน */}
                  <td>{q.description}</td>
                  <td>{parseFloat(q.total || 0).toLocaleString()}</td>
                  <td>{parseFloat(q.subtotal || 0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        <Pagination>
          {Array.from({ length: pageCount }, (_, i) => (
            <Pagination.Item
              key={i + 1}
              active={i + 1 === currentPage}
              onClick={() => setCurrentPage(i + 1)}
            >
              {i + 1}
            </Pagination.Item>
          ))}
        </Pagination>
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
                fetchQuotations(); // อัพเดทข้อมูลทันทีหลังปิด sidebar
              }}
              mode={mode} // 👈 เพิ่มตรงนี้
              quotationData={editData || {}} // ✅ ป้องกัน null
              companyId={companyId}
              teamId={user?.team_id}
              company={company}
            />
          </motion.div>
        )}
      </Container>
    </>
  );
}

export default RecieptPage;
