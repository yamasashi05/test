// // ✅ QuotationPage.js (Team-Only Version, React 18+)

// import React, { useEffect, useState } from "react";
// import axios from "axios";
// import {
//   Table,
//   Container,
//   Row,
//   Col,
//   Form,
//   Button,
//   Pagination,
//   Spinner,
// } from "react-bootstrap";
// import Swal from "sweetalert2";
// import { useParams } from "react-router-dom";
// import toast from "react-hot-toast";
// import * as XLSX from "xlsx";
// import QuotationSidebar from "./QuotationSidebar";
// import NavbarWithSidebar from "./NavbarWithSidebar";
// import QuotationChart from "./QuotationChart";
// import ExportModal from "./ExportModal";
// import socket from "../socket";
// import { motion } from "framer-motion";
// import dayjs from "dayjs";
// import { Dropdown, ButtonGroup } from "react-bootstrap";

// function QuotationPage({ companyId: propCompanyId, hideNavbar, hideChart }) {
//   const params = useParams();
//   const companyId = propCompanyId || params.companyId;
//   const token = localStorage.getItem("token");

//   // State
//   const [user, setUser] = useState(null);
//   const [selectedTeamId, setSelectedTeamId] = useState(""); // ทีมที่เลือก
//   const [quotations, setQuotations] = useState([]);
//   const [filtered, setFiltered] = useState([]);
//   const [search, setSearch] = useState("");
//   const [statusFilter, setStatusFilter] = useState("");
//   const [startDate, setStartDate] = useState("");
//   const [endDate, setEndDate] = useState("");
//   const [loading, setLoading] = useState(true);
//   const [currentPage, setCurrentPage] = useState(1);
//   const [rowsPerPage, setRowsPerPage] = useState(10); // เดิม fix 10
//   const [showSidebar, setShowSidebar] = useState(false);
//   const [selectedIds, setSelectedIds] = useState([]);
//   const [showModal, setShowModal] = useState(false);
//   const [editData, setEditData] = useState(null);
//   const [sidebarMode, setSidebarMode] = useState('qt-create');
//   const [sidebarInitialReceiptRef, setSidebarInitialReceiptRef] = useState(null);
//   const [company, setCompany] = useState({});

//   const [tabFilter, setTabFilter] = useState("all");
//   const [quotationNoCount, setQuotationNoCount] = useState({
//     with: 0,
//     without: 0,
//     invoiceWith: 0,
//     invoiceWithout: 0,
//     receiptWith: 0,
//     receiptWithout: 0,
//   });
//   // ==== ด้านบนสุดฟังก์ชันใน component (ก่อน return) ====

//   // ฟังก์ชันนับจำนวนแต่ละสถานะ
//   const countDraft = quotations.filter(q => q.status === "draft").length;
//   const countApproved = quotations.filter(q => q.status === "approved").length;
//   const countCancelled = quotations.filter(q => q.status === "cancelled").length;

//   // พ้นกำหนด: ถ้า status เป็น draft และ expire_date < วันนี้
//   const today = new Date();
//   // ปรับ countExpired
//   const countExpired = quotations.filter(q =>
//     q.expire_date &&
//     dayjs(q.expire_date).isBefore(dayjs(), 'day') &&
//     ["approved", "cancelled"].indexOf((q.status || '').toLowerCase()) === -1
//   ).length;



//   // Auth check
//   useEffect(() => {
//     if (!token) {
//       Swal.fire("หมดอายุ", "กรุณาเข้าสู่ระบบใหม่", "warning").then(() => {
//         window.location.href = "/login";
//       });
//     }
//   }, [token]);

//   // Socket setup
//   useEffect(() => {
//     socket.on("connect", () => console.log("📡 Connected"));
//     socket.on("disconnect", () => console.log("⚠️ Disconnected"));
//     socket.io.on("reconnect", () => console.log("📡 Reconnected"));
//     return () => {
//       socket.off("connect");
//       socket.off("disconnect");
//       socket.io.off("reconnect");
//     };
//   }, []);

//   // Fetch user + teams info
//   useEffect(() => {
//     const fetchUser = async () => {
//       try {
//         const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
//           headers: { Authorization: `Bearer ${token}` },
//         });
//         setUser(res.data);

//         // default ให้เลือกทีมแรกถ้ามี
//         if (res.data?.teams?.length > 0) {
//           setSelectedTeamId(res.data.teams[0].team_id + "");
//         }
//       } catch (err) {
//         console.error(err);
//       }
//     };
//     if (token) fetchUser();
//   }, [token]);

//   // Fetch company info
//   useEffect(() => {
//     if (!companyId) return;
//     axios
//       .get(`${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}`, {
//         headers: { Authorization: `Bearer ${token}` },
//       })
//       .then((res) => setCompany(res.data || {}))
//       .catch(() => setCompany({}));
//   }, [companyId, token]);

//   // Fetch quotations (by selectedTeamId, companyId)
//   const fetchQuotations = async () => {
//     if (!selectedTeamId || !companyId) return;
//     setLoading(true);
//     try {
//       let params = { company_id: companyId, team_id: selectedTeamId, limit: 100 };
//       const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations`, {
//         params,
//         headers: { Authorization: `Bearer ${token}` },
//       });
//       let data = res.data?.data || [];
//       console.log(res.data)
//       // กรองข้อมูลซ้ำด้วย id (unique by id)
//       // Unique by id
//       const uniqueData = Object.values(
//         data.reduce((acc, cur) => {
//           acc[cur.id] = cur;
//           return acc;
//         }, {})
//       );
//       setQuotations(uniqueData);

//       // Stats
//       const withQuotationNo = uniqueData.filter((q) => q.quotation_no).length;
//       const withoutQuotationNo = uniqueData.filter((q) => !q.quotation_no).length;
//       const withInvoiceRef = uniqueData.filter((q) => q.invoice_ref).length;
//       const withoutInvoiceRef = uniqueData.filter((q) => !q.invoice_ref).length;
//       const withReceiptRef = uniqueData.filter((q) => q.receipt_ref).length;
//       const withoutReceiptRef = uniqueData.filter((q) => !q.receipt_ref).length;
//       setQuotationNoCount({
//         with: withQuotationNo,
//         without: withoutQuotationNo,
//         invoiceWith: withInvoiceRef,
//         invoiceWithout: withoutInvoiceRef,
//         receiptWith: withReceiptRef,
//         receiptWithout: withoutReceiptRef,
//       });

//     } catch (err) {
//       console.error(err);
//     } finally {
//       setLoading(false);
//     }
//   };

//   // refetch เมื่อเปลี่ยนทีม หรือบริษัท
//   useEffect(() => {
//     if (selectedTeamId && companyId) fetchQuotations();
//     // eslint-disable-next-line
//   }, [selectedTeamId, companyId]);

//   // Filter display
//   useEffect(() => {
//     let data = [...quotations];
//     if (search) {
//       const s = search.toLowerCase();
//       data = data.filter(
//         (q) =>
//           q.customer_name?.toLowerCase().includes(s) ||
//           q.quotation_no?.toLowerCase().includes(s) ||
//           q.invoice_ref?.toLowerCase().includes(s) ||
//           q.receipt_ref?.toLowerCase().includes(s)
//       );
//     }
//     if (statusFilter)
//       data = data.filter((q) => (q.status || '').toLowerCase() === statusFilter.toLowerCase());
//     if (startDate)
//       data = data.filter(
//         (q) => new Date(q.quotation_date) >= new Date(startDate)
//       );
//     if (endDate)
//       data = data.filter(
//         (q) => new Date(q.quotation_date) <= new Date(endDate)
//       );
//     setFiltered(data);
//     setCurrentPage(1);
//   }, [search, statusFilter, startDate, endDate, quotations]);

//   useEffect(() => {
//     let data = [...quotations];

//     if (tabFilter === "draft") {
//       data = data.filter(q => (q.status || '').toLowerCase() === "draft");
//     } else if (tabFilter === "expired") {
//       data = data.filter(
//         q =>
//           q.expire_date &&
//           dayjs(q.expire_date).isBefore(dayjs(), 'day') &&
//           ["approved", "cancelled"].indexOf((q.status || '').toLowerCase()) === -1
//       );
//     } else if (tabFilter === "approved") {
//       data = data.filter(q => (q.status || '').toLowerCase() === "approved");
//     } else if (tabFilter === "cancelled") {
//       data = data.filter(q => (q.status || '').toLowerCase() === "cancelled");
//     }
//     // **อย่าลืม combine กับ search, statusFilter, startDate, endDate เดิม
//     if (search) {
//       const s = search.toLowerCase();
//       data = data.filter(
//         (q) =>
//           q.customer_name?.toLowerCase().includes(s) ||
//           q.quotation_no?.toLowerCase().includes(s) ||
//           q.invoice_ref?.toLowerCase().includes(s) ||
//           q.receipt_ref?.toLowerCase().includes(s)
//       );
//     }
//     if (statusFilter) {
//       data = data.filter(
//         (q) => (q.status || '').toLowerCase() === statusFilter.toLowerCase()
//       );
//     }
//     if (startDate)
//       data = data.filter((q) => new Date(q.quotation_date) >= new Date(startDate));
//     if (endDate)
//       data = data.filter((q) => new Date(q.quotation_date) <= new Date(endDate));

//     setFiltered(data);
//     setCurrentPage(1);
//   }, [tabFilter, quotations, search, statusFilter, startDate, endDate]);

//   // Change status
//   const handleToggleStatus = async (id, targetStatus) => {
//     const statusText =
//       targetStatus === "approved"
//         ? "อนุมัติ (Approve)"
//         : targetStatus === "draft"
//           ? "กลับเป็นฉบับร่าง (Draft)"
//           : "ยกเลิก (Cancelled)";

//     const result = await Swal.fire({
//       title: "ยืนยันการเปลี่ยนสถานะ?",
//       text: `คุณต้องการเปลี่ยนสถานะเป็น "${statusText}" หรือไม่`,
//       icon: "question",
//       showCancelButton: true,
//       confirmButtonText: "ใช่, เปลี่ยนสถานะ",
//       cancelButtonText: "ยกเลิก",
//     });

//     if (!result.isConfirmed) return;

//     try {
//       const res = await axios.put(
//         `${process.env.REACT_APP_API_URL}/api/quotations/${id}/status`,
//         { status: targetStatus },
//         { headers: { Authorization: `Bearer ${token}` } }
//       );

//       const { invoice_ref } = res.data;

//       toast.success(`สถานะใบเสนอราคาถูกเปลี่ยนเป็น ${statusText}`);

//       setQuotations((prev) =>
//         prev.map((q) =>
//           q.id === id
//             ? {
//               ...q,
//               status: targetStatus,
//               invoice_ref: invoice_ref || q.invoice_ref,
//             }
//             : q
//         )
//       );

//       socket.emit("quotationStatusUpdated", { id, newStatus: targetStatus });
//     } catch (err) {
//       toast.error("อัปเดตสถานะล้มเหลว");
//     }
//   };

//   // socket.io update
//   useEffect(() => {
//     socket.on("quotationCreated", (data) => {
//       toast.success(`📄 เพิ่มใบเสนอราคาสำเร็จ: ${data.quotation_no}`);
//       setQuotations((prev) => {
//         if (prev.some((q) => q.id === data.id)) {
//           return prev.map((q) => (q.id === data.id ? data : q));
//         }
//         return [data, ...prev];
//       });
//     });

//     socket.on("quotationUpdated", ({ id, ...rest }) => {
//       toast(`✏️ แก้ไขใบเสนอราคาสำเร็จ (ID: ${id})`);
//       setQuotations((prev) =>
//         prev.map((q) => (q.id === id ? { ...q, ...rest } : q))
//       );
//     });

//     socket.on("quotationStatusUpdated", ({ id, newStatus, invoice_ref }) => {
//       setQuotations((prev) =>
//         prev.map((q) =>
//           q.id === id ? { ...q, status: newStatus, invoice_ref } : q
//         )
//       );
//     });

//     socket.on("quotationDeleted", ({ id }) => {
//       toast(`🗑️ ลบใบเสนอราคาสำเร็จ (ID: ${id})`);
//       setQuotations((prev) => prev.filter((q) => q.id !== id));
//     });

//     return () => {
//       socket.off("quotationStatusUpdated");
//       socket.off("quotationCreated");
//       socket.off("quotationUpdated");
//       socket.off("quotationDeleted");
//     };
//   }, [selectedTeamId, companyId]);

//   const pageCount = Math.ceil(filtered.length / rowsPerPage);
//   const displayed = filtered.slice(
//     (currentPage - 1) * rowsPerPage,
//     currentPage * rowsPerPage
//   );

//   return (
//     <>
//       {!hideNavbar && <NavbarWithSidebar />}
//       <Container fluid className="mt-4">
//         <Row className="mb-3">
//           {!hideChart && (
//             <QuotationChart team_id={selectedTeamId} company_id={companyId} />
//           )}
//           <Col>
//             <Form.Control
//               type="text"
//               placeholder="ค้นหาลูกค้า"
//               value={search}
//               onChange={(e) => setSearch(e.target.value)}
//             />
//           </Col>
//           <Col>
//             <Form.Select
//               value={statusFilter}
//               onChange={(e) => setStatusFilter(e.target.value)}
//             >
//               <option value="">-- ทุกสถานะ --</option>
//               <option value="draft">Draft</option>
//               <option value="sent">Sent</option>
//               <option value="approved">Approved</option>
//               <option value="cancelled">Cancelled</option>
//             </Form.Select>
//           </Col>
//           <Col>
//             <Form.Select
//               value={selectedTeamId}
//               onChange={e => {
//                 setSelectedTeamId(e.target.value);
//                 setCurrentPage(1);
//               }}
//               disabled={!user?.teams?.length}
//             >
//               {user?.teams?.map(t => (
//                 <option key={t.team_id} value={t.team_id}>{t.team_name}</option>
//               ))}
//             </Form.Select>
//           </Col>
//           <Col>
//             <Form.Control
//               type="date"
//               value={startDate}
//               onChange={(e) => setStartDate(e.target.value)}
//             />
//           </Col>
//           <Col>
//             <Form.Control
//               type="date"
//               value={endDate}
//               onChange={(e) => setEndDate(e.target.value)}
//             />
//           </Col>
//           <Col className="text-end">
//             <Button variant="secondary" onClick={fetchQuotations}>
//               🔄 Refresh
//             </Button>
//             <Button
//               className="ms-2"
//               variant="primary"
//               onClick={() => {
//                 setSidebarMode('qt-create');
//                 setEditData(null);
//                 setShowSidebar(true);
//               }}
//               disabled={!selectedTeamId}
//             >
//               ➕ สร้าง
//             </Button>
//             <Button
//               variant="success"
//               disabled={selectedIds.length === 0}
//               onClick={() => setShowModal(true)}
//             >
//               📤 Export ที่เลือก
//             </Button>
//             <ExportModal
//               show={showModal}
//               onClose={() => setShowModal(false)}
//               quotationIds={selectedIds}
//               reportTitle="รายงานใบเสร็จรับเงิน"
//             />
//           </Col>
//         </Row>
//         {!user?.teams?.length && (
//           <Row>
//             <Col>
//               <div className="alert alert-warning">
//                 คุณยังไม่ได้สังกัดทีม กรุณาติดต่อผู้ดูแลระบบ
//               </div>
//             </Col>
//           </Row>
//         )}
//         <Row className="mb-2">
//           <Col xs={12} className="d-flex flex-column align-items-center">
//             <div
//               className="d-flex flex-wrap justify-content-center gap-2 py-2 mb-3 shadow-sm rounded-pill"
//               style={{
//                 background: "#f6faff",
//                 borderRadius: 32,
//                 minWidth: 330,
//                 boxShadow: "0 2px 12px #d3e0f6",
//               }}
//             >
//               <Button
//                 size="md"
//                 className="px-4 fw-bold"
//                 variant={tabFilter === "all" ? "primary" : "outline-primary"}
//                 style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
//                 onClick={() => setTabFilter("all")}
//               >
//                 ทั้งหมด{" "}
//                 <span className="badge bg-light text-dark ms-1">{quotations.length}</span>
//               </Button>
//               <Button
//                 size="md"
//                 className="px-4 fw-bold"
//                 variant={tabFilter === "draft" ? "warning" : "outline-warning"}
//                 style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
//                 onClick={() => setTabFilter("draft")}
//               >
//                 รอตอบรับ{" "}
//                 <span className="badge bg-light text-dark ms-1">{countDraft}</span>
//               </Button>
//               <Button
//                 size="md"
//                 className="px-4 fw-bold"
//                 variant={tabFilter === "expired" ? "danger" : "outline-danger"}
//                 style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
//                 onClick={() => setTabFilter("expired")}
//               >
//                 พ้นกำหนด{" "}
//                 <span className="badge bg-light text-dark ms-1">{countExpired}</span>
//               </Button>
//               <Button
//                 size="md"
//                 className="px-4 fw-bold"
//                 variant={tabFilter === "approved" ? "success" : "outline-success"}
//                 style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
//                 onClick={() => setTabFilter("approved")}
//               >
//                 ยอมรับแล้ว{" "}
//                 <span className="badge bg-light text-dark ms-1">{countApproved}</span>
//               </Button>
//               <Button
//                 size="md"
//                 className="px-4 fw-bold"
//                 variant={tabFilter === "cancelled" ? "secondary" : "outline-secondary"}
//                 style={{ borderRadius: 20, minWidth: 110, transition: "0.2s" }}
//                 onClick={() => setTabFilter("cancelled")}
//               >
//                 ยกเลิกแล้ว{" "}
//                 <span className="badge bg-light text-dark ms-1">{countCancelled}</span>
//               </Button>
//             </div>
//             <div
//               className="text-center shadow-sm"
//               style={{
//                 background: "#fff",
//                 border: "1px solid #e4e9f2",
//                 borderRadius: 18,
//                 padding: "12px 32px",
//                 display: "inline-block",
//                 fontSize: 16,
//                 marginTop: 0,
//                 boxShadow: "0 2px 8px #f3f5fb",
//               }}
//             >
//               <span style={{ color: "#0d6efd", fontWeight: "bold" }}>
//                 📄 ทั้งหมด: {quotations.length}
//               </span>
//               <span style={{ margin: "0 16px" }}>|</span>
//               <span style={{ color: "#6c757d", fontWeight: "bold" }}>
//                 ไม่มี Invoice: {quotationNoCount.invoiceWithout ?? 0}
//               </span>
//               <span style={{ margin: "0 16px" }}>|</span>
//               <span style={{ color: "#6c757d", fontWeight: "bold" }}>
//                 ไม่มีใบเสร็จ: {quotationNoCount.receiptWithout ?? 0}
//               </span>
//             </div>
//           </Col>
//         </Row>



//         {loading ? (
//           <div className="text-center py-5">
//             <Spinner animation="border" variant="primary" />
//           </div>
//         ) : (
//           <Table
//             striped
//             bordered
//             hover
//             responsive
//             className="shadow-sm"
//             style={{ borderRadius: 16, overflow: "hidden", background: "#fcfcfd" }}
//           >
//             <thead style={{ background: "#e8f0fe" }}>
//               <tr className="align-middle text-center" style={{ fontSize: 16, fontWeight: 600 }}>
//                 <th style={{ width: 40 }}></th>
//                 <th style={{ width: 100 }}>อัปเดตสถานะ</th>
//                 <th>ใบเสร็จรับเงิน</th>
//                 <th>วันที่</th>
//                 <th>ชื่อลูกค้า</th>
                
//                 <th>ยอดเงินรวม</th>
//                 <th>ยอดสุทธิ</th>
//               </tr>
//             </thead>
//             <tbody>
//               {displayed.length === 0 ? (
//                 <tr>
//                   <td colSpan={10} className="text-center text-muted py-5" style={{ fontSize: 18 }}>
//                     <i className="bi bi-clipboard-x" style={{ fontSize: 32, color: "#ced4da" }} /> <br />
//                     ไม่พบข้อมูลใบเสนอราคา
//                   </td>
//                 </tr>
//               ) : (
//                 displayed.map((q) => {
//                   // === Highlight logic ===
//                   let trStyle = {};
//                   let isExpired = false, isNearlyExpired = false;

//                   // กำหนดวันหมดอายุ
//                   if (q.status === "draft" && q.expire_date) {
//                     const exp = dayjs(q.expire_date);
//                     const today = dayjs();
//                     if (exp.isBefore(today, "day")) {
//                       isExpired = true; // หมดอายุ
//                     } else if (exp.diff(today, "day") <= 3) {
//                       isNearlyExpired = true; // ใกล้หมดอายุ (<= 3 วัน)
//                     }
//                   }

//                   if (isExpired) {
//                     trStyle.background = "#ffeaea";      // แดงจาง
//                     trStyle.color = "#a20000";
//                     trStyle.fontWeight = 600;
//                   } else if (isNearlyExpired) {
//                     trStyle.background = "#fffbe6";      // เหลืองอ่อน
//                     trStyle.color = "#8a6400";
//                     trStyle.fontWeight = 600;
//                   }

//                   return (
//                     <tr
//                       key={q.id}
//                       style={trStyle}
//                       className="row-hover"
//             onDoubleClick={async () => {
//                         try {
//                           const res = await axios.get(
//                             `${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`,
//                             { headers: { Authorization: `Bearer ${token}` } }
//                           );
//               setEditData(res.data);
//               setSidebarMode('qt-edit');
//               setShowSidebar(true);
//                         } catch (err) {
//                           Swal.fire(
//                             "เกิดข้อผิดพลาด",
//                             "ไม่สามารถโหลดใบเสนอราคาได้",
//                             "error"
//                           );
//                         }
//                       }}
//                       title="ดับเบิ้ลคลิกเพื่อดูรายละเอียด/แก้ไข"
//                     >
//                       <td className="text-center">
//                         <Form.Check
//                           checked={selectedIds.includes(q.id)}
//                           onChange={(e) =>
//                             setSelectedIds((prev) =>
//                               e.target.checked
//                                 ? [...prev, q.id]
//                                 : prev.filter((id) => id !== q.id)
//                             )
//                           }
//                           aria-label="เลือก"
//                         />
//                       </td>
//                       <td className="text-center">
//                         <Dropdown as={ButtonGroup}>
//                           <Button
//                             size="sm"
//                             variant={
//                               q.status === "approved"
//                                 ? "success"
//                                 : q.status === "cancelled"
//                                   ? "secondary"
//                                   : "warning"
//                             }
//                             disabled
//                           >
//                             {q.status === "approved"
//                               ? "✅ Approved"
//                               : q.status === "cancelled"
//                                 ? "🚫 Cancelled"
//                                 : "↩ Draft"}
//                           </Button>
//                           <Dropdown.Toggle
//                             split
//                             variant={
//                               q.status === "approved"
//                                 ? "success"
//                                 : q.status === "cancelled"
//                                   ? "secondary"
//                                   : "warning"
//                             }
//                             id={`dropdown-split-${q.id}`}
//                             size="sm"
//                           />
//                           <Dropdown.Menu>
//                             {q.status !== "approved" && (
//                               <Dropdown.Item
//                                 onClick={e => {
//                                   e.stopPropagation();
//                                   handleToggleStatus(q.id, "approved");
//                                 }}
//                               >
//                                 ✅ เปลี่ยนเป็น Approved
//                               </Dropdown.Item>
//                             )}
//                             {q.status !== "draft" && (
//                               <Dropdown.Item
//                                 onClick={e => {
//                                   e.stopPropagation();
//                                   handleToggleStatus(q.id, "draft");
//                                 }}
//                               >
//                                 ↩ เปลี่ยนเป็น Draft
//                               </Dropdown.Item>
//                             )}
//                             {q.status !== "cancelled" && (
//                               <Dropdown.Item
//                                 onClick={e => {
//                                   e.stopPropagation();
//                                   handleToggleStatus(q.id, "cancelled");
//                                 }}
//                                 className="text-danger"
//                               >
//                                 🚫 เปลี่ยนเป็น Cancelled
//                               </Dropdown.Item>
//                             )}
//                           </Dropdown.Menu>
//                         </Dropdown>
//                       </td>

//                       <td className="text-primary text-decoration-underline text-center" style={{ cursor: "pointer" }}
//                         onClick={async (e) => {
//                           e.stopPropagation();
//                           try {
//                             const res = await axios.get(
//                               `${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`,
//                               { headers: { Authorization: `Bearer ${token}` } }
//                             );
//                             setEditData(res.data);
//                             // open sidebar directly on the Receipt -> edit tab
//                             setSidebarMode('re-edit');
//                             setSidebarInitialReceiptRef(q.receipt_ref || null);
//                             setShowSidebar(true);
//                           } catch (err) {
//                             Swal.fire(
//                               "เกิดข้อผิดพลาด",
//                               "ไม่สามารถโหลดใบเสนอราคาได้",
//                               "error"
//                             );
//                           }
//                         }}>
//                         {q.receipt_ref}
//                       </td>
//                       <td className="text-center">
//                         {new Date(q.quotation_date).toLocaleDateString("th-TH")}
//                         {q.expire_date &&
//                           <div style={{ fontSize: 12, color: isExpired ? "#be0000" : isNearlyExpired ? "#c6a800" : "#999" }}>
//                             หมดอายุ: {dayjs(q.expire_date).format('DD/MM/YY')}
//                           </div>
//                         }
//                       </td>
                      
//                       <td>{q.customer_name}</td>
                      
//                       <td className="text-end">{parseFloat(q.subtotal).toLocaleString()}</td>
//                       <td className="text-end">{parseFloat(q.total).toLocaleString()}</td>
//                     </tr>
//                   );
//                 })
//               )}
//             </tbody>
//           </Table>

//         )}
//         <Row className="justify-content-center align-items-center mb-3 gap-2">
//           <Col xs="auto" className="d-flex align-items-center gap-2">
//             <span className="fw-bold text-secondary" style={{ fontSize: 15 }}>
//               <i className="bi bi-list-ol me-1" /> แสดง
//             </span>
//             <Form.Select
//               value={rowsPerPage}
//               onChange={e => {
//                 setRowsPerPage(Number(e.target.value));
//                 setCurrentPage(1);
//               }}
//               style={{
//                 width: 105,
//                 borderRadius: 16,
//                 boxShadow: "0 1px 4px #e8f0ff",
//                 fontWeight: 500,
//                 fontSize: 15,
//                 paddingLeft: 16,
//                 paddingRight: 8,
//               }}
//               aria-label="Rows per page"
//               size="sm"
//               className="border-primary"
//             >
//               {[10, 20, 50, 100].map(n => (
//                 <option key={n} value={n}>
//                   {n} /หน้า
//                 </option>
//               ))}
//             </Form.Select>
//             <span className="text-muted ms-2" style={{ fontSize: 13 }}>
//               ({filtered.length} รายการ)
//             </span>
//           </Col>
//           <Col xs="auto">
//             <Pagination className="mb-0 justify-content-center" style={{ borderRadius: 20 }}>
//               <Pagination.First
//                 disabled={currentPage === 1}
//                 onClick={() => setCurrentPage(1)}
//               />
//               <Pagination.Prev
//                 disabled={currentPage === 1}
//                 onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
//               />
//               {Array.from({ length: pageCount }, (_, i) => (
//                 <Pagination.Item
//                   key={i + 1}
//                   active={i + 1 === currentPage}
//                   onClick={() => setCurrentPage(i + 1)}
//                   style={{
//                     borderRadius: "50%",
//                     minWidth: 34,
//                     textAlign: "center",
//                     margin: "0 2px",
//                     fontWeight: 600,
//                     background: i + 1 === currentPage ? "#4285f4" : undefined,
//                     color: i + 1 === currentPage ? "#fff" : undefined,
//                     boxShadow: i + 1 === currentPage ? "0 2px 8px #e3edff" : undefined,
//                   }}
//                 >
//                   {i + 1}
//                 </Pagination.Item>
//               ))}
//               <Pagination.Next
//                 disabled={currentPage === pageCount}
//                 onClick={() => setCurrentPage(Math.min(pageCount, currentPage + 1))}
//               />
//               <Pagination.Last
//                 disabled={currentPage === pageCount}
//                 onClick={() => setCurrentPage(pageCount)}
//               />
//             </Pagination>
//           </Col>
//         </Row>

//         <motion.div
//           initial={{ opacity: 0, x: 100 }}
//           animate={{ opacity: 1, x: 0 }}
//         >
//           <QuotationSidebar
//             show={showSidebar}
//             onHide={() => {
//               setShowSidebar(false);
//               setEditData(null);
//               setSidebarMode('qt-create');
//               fetchQuotations();
//             }}
//             mode={sidebarMode}
//             quotationData={editData}
//             initialReceiptRef={sidebarInitialReceiptRef}
//             companyId={companyId}
//             teamId={selectedTeamId}
//             company={company}
//           />
//         </motion.div>
//       </Container>
//     </>
//   );
// }

// export default QuotationPage;