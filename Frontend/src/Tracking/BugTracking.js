// BugTracking.jsx
import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import {
  Table,
  Form,
  Button,
  Spinner,
  Row,
  Col,
  Card,
  Modal,
  Image,
} from "react-bootstrap";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LabelList,
  Cell,
  LineChart,
  Legend,
  Line,
} from "recharts";
import { FaSearch } from "react-icons/fa";
import Swal from "sweetalert2";
import io from "socket.io-client";
import "./BugTracking.css";
import ZoomableImage from "../Components/ZoomableImage";
import CustomPagination from "../Components/CustomPagination";

export default function BugTracking() {
  const [bugs, setBugs] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    total_pages: 1,
  });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [chartData, setChartData] = useState([]);
  const [socket, setSocket] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalImages, setModalImages] = useState([]);
  const [selectedStatus, setSelectedStatus] = useState("open");
  const [workloadData, setWorkloadData] = useState([]);
  const [viewMode, setViewMode] = useState("all");
  const [filters, setFilters] = useState({
    q: "",
    status: "",
    priority: "",
    progress: "open",
    start: "",
    end: "",
  });
  const [previewImage, setPreviewImage] = useState(null);
  const [language, setLanguage] = useState(
    () => localStorage.getItem("language") || "th"
  );

  const token = localStorage.getItem("token");
  const decodeToken = (token) => {
    try {
      const base64Url = token.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      return JSON.parse(jsonPayload);
    } catch (e) {
      console.error("❌ Error decoding token:", e);
      return null;
    }
  };

  const getUserInfo = () => {
    const token = localStorage.getItem("token");
    const usernameLocal = localStorage.getItem("username");

    if (!token) {
      return { id: null, username: usernameLocal || "ไม่ทราบชื่อผู้ใช้" };
    }

    const decoded = decodeToken(token);
    return {
      id: decoded?.id || null,
      username: decoded?.username || usernameLocal || "ไม่ทราบชื่อผู้ใช้",
    };
  };

  useEffect(() => {
    const onLangEvt = (e) =>
      setLanguage(e.detail || localStorage.getItem("language") || "th");
    const onStorage = (e) => {
      if (e.key === "language") setLanguage(e.newValue || "th");
    };
    window.addEventListener("language-changed", onLangEvt);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangEvt);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const STR = useMemo(
    () => ({
      en: {
        bugSystem: "🐞 Bug Tracking System",
        search: "Search",
        keyword: "Keyword",
        status: "Status",
        progress: "Progress",
        all: "All",
        waiting: "Waiting",
        inProgress: "In Progress",
        done: "Completed",
        cancel: "Cancelled",
        id: "ID",
        bugStatusChart: "Bug Status Overview",
        images: "Images",
        noImages: "No images available",
        noData: "No bug data",
        myTask: "My Tasks",
        chartTitle: {
          dailyStatus: "Bugs by Status",
          dailyTrend: "Daily Open/Closed Bugs",
        },
        lineLabel: {
          open: "Newly Opened Bugs",
          closed: "Closed Bugs",
        },
        statusMap: {
          open: "Waiting",
          in_progress: "In Progress",
          done: "Completed",
          cancel: "Cancelled",
        },
        statusPriority: {
          normal: "normal",
          urgent: "urgent",
        },
        assignee: "Assignee",
        workLoad: "Work In Progress",
        reporter: "Reporter",
        acceptedBy: "Accepted by",
        completedBy: "Completed by",
        cancelledBy: "Cancelled by",
        createdDate: "Created Date",
        description: "description",
        actions: "Actions",
        accept: "Accept",
        complete: "Complete",
        reject: "Cancel",
        showAll: "Show All",
        startDate: "Start Date",
        endDate: "End Date",
        confirmAcceptTitle: "Confirm accepting this task?",
        confirmAcceptBtn: "Accept",
        confirmCancel: "Cancel",
        successAccept: "Accepted successfully",
        confirmCompleteTitle: "Confirm task completion?",
        successComplete: "Task completed successfully",
        confirmCancelTitle: "Confirm cancelling this task?",
        successCancel: "Task cancelled successfully",
        errorTitle: "Error occurred",
        errorLoadBugs: "Unable to load bug list",
        errorUpdate: "Unable to update status",
        noImagesSwal: "This bug has no attached images",
        place_service:
          "e.g. API request failed (GET /users returned 500 Error)",
        job_count: "Jobs",
        assignee: "Assignee",
        unit_job: "tasks",
        status_label: "Status",
        unit_bug: "issues",
        myReport: "MyReport",
        auto: "Auto",
        manual: "Manual",
        urgent: "Priority",
        urgency: "Priority",
        loading: "Loading...",
      },
      th: {
        bugSystem: "📋 ระบบติดตามบั๊ก",
        search: "ค้นหา",
        keyword: "คำค้นหา",
        status: "สถานะ",
        progress: "ความคืบหน้า",
        all: "ทั้งหมด",
        waiting: "รอรับงาน",
        inProgress: "กำลังทำ",
        done: "เสร็จสิ้น",
        cancel: "ยกเลิก",
        id: "รหัส",
        bugStatusChart: "สถานะของบั๊ก",
        images: "รูปภาพ",
        noImages: "ไม่มีรูปภาพ",
        noData: "ไม่มีข้อมูลบั๊ก",
        myTask: "งานของฉัน",
        chartTitle: {
          dailyStatus: "จำนวนบั๊กตามสถานะ",
          dailyTrend: "เปิด/ปิดบั๊กในแต่ละวัน",
        },
        lineLabel: {
          open: "บั๊กที่เปิดใหม่",
          closed: "บั๊กที่ปิดแล้ว",
        },
        statusMap: {
          open: "รอรับงาน",
          in_progress: "กำลังทำ",
          done: "เสร็จสิ้น",
          cancel: "ยกเลิก",
        },
        statusPriority: {
          normal: "ปกติ",
          urgent: "เร่งด่วน",
        },
        description: "รายละเอียด",
        workLoad: "งานที่กำลังดำเนินอยู่",
        acceptedBy: "รับงานโดย",
        completedBy: "เสร็จสิ้นโดย",
        cancelledBy: "ยกเลิกโดย",
        assignee: "ผู้รับมอบหมาย",
        reporter: "ผู้รายงาน",
        createdDate: "วันที่สร้าง",
        actions: "จัดการ",
        accept: "รับงาน",
        complete: "เสร็จสิ้น",
        reject: "ยกเลิก",
        showAll: "แสดงทั้งหมด",
        startDate: "เริ่มวันที่",
        endDate: "ถึงวันที่",
        confirmAcceptTitle: "ยืนยันรับงาน?",
        confirmAcceptBtn: "รับงาน",
        confirmCancel: "ยกเลิก",
        successAccept: "รับงานสำเร็จ",
        confirmCompleteTitle: "ยืนยันเสร็จสิ้นงาน?",
        successComplete: "งานเสร็จสิ้น",
        confirmCancelTitle: "ยืนยันการยกเลิกงาน?",
        successCancel: "ยกเลิกงานเรียบร้อย",
        errorTitle: "เกิดข้อผิดพลาด",
        errorLoadBugs: "ไม่สามารถโหลดรายการบั๊กได้",
        errorUpdate: "ไม่สามารถอัปเดตสถานะได้",
        noImagesSwal: "บั๊กนี้ไม่มีรูปแนบไว้",
        place_service:
          "เช่น สแกนภาพไม่ได้ ส่งข้อมูลไม่ได้ หรือ (GET /users 500 Error)",
        job_count: "จำนวนงาน",
        assignee: "ผู้รับงาน",
        unit_job: "งาน",
        status_label: "สถานะ",
        unit_bug: "รายการ",
        myReport: "บั๊กที่ฉันรายงาน",
        auto: "ระบบสร้างอัตโนมัติ",
        manual: "ผู้ใช้สร้างเอง",
        urgent: "ลำดับ",
        urgency: "ความสำคัญ",
        loading: "กำลังโหลด...",
      },
    }),
    []
  );

  // const fetchBugs = async (overrideParams = null) => {
  //   setLoading(true);
  //   try {
  //     const params = overrideParams
  //       ? { page, limit: 20, ...overrideParams }
  //       : {
  //           page,
  //           limit: 20,
  //           ...Object.fromEntries(
  //             Object.entries(filters).filter(([_, v]) => v !== "" && v !== null)
  //           ),
  //         };

  //     const res = await axios.get(
  //       `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
  //       {
  //         params,
  //         headers: { Authorization: `Bearer ${token}` },
  //       }
  //     );
  //     console.log(res.data.meta, "res");
  //     console.log("✅ Response:", res.data?.data);

  //     //  เซ็ตค่า bugs และจำนวนหน้าทั้งหมดจาก meta
  //     setBugs(Array.isArray(res.data?.data) ? res.data.data : []);
  //     setMeta(res.data.meta);
  //     setTotalPages(res.data?.meta?.total_pages || 1);

  //     await Promise.all([fetchBugSummary(), fetchWorkload()]);
  //   } catch (err) {
  //     console.error("❌ Error loading bugs:", err);
  //     Swal.fire({
  //       icon: "error",
  //       title: STR[language].errorTitle,
  //       text: STR[language].errorLoadBugs,
  //     });
  //   } finally {
  //     setLoading(false);
  //   }
  // };

  const fetchBugs = async (overrideParams = null) => {
    setLoading(true);
    try {
      // ✅ สร้าง params ให้รองรับทั้งการส่ง overrideParams และค่าจาก state
      const params = {
        page, // ใช้ page จาก state
        limit: 20,
        ...Object.fromEntries(
          Object.entries(filters).filter(([_, v]) => v !== "" && v !== null)
        ),
        ...(overrideParams || {}), // ถ้ามี overrideParams ก็ใส่เพิ่ม
      };

      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
        {
          params,
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      console.log("✅ meta:", res.data.meta);
      console.log("✅ data:", res.data.data);

      // ✅ ตั้งค่า bugs และข้อมูล meta
      setBugs(Array.isArray(res.data?.data) ? res.data.data : []);
      setMeta(res.data.meta);
      setTotalPages(res.data?.meta?.total_pages || 1);

      // ดึงข้อมูลสรุป
      await Promise.all([fetchBugSummary(), fetchWorkload()]);
    } catch (err) {
      console.error("❌ Error loading bugs:", err);
      Swal.fire({
        icon: "error",
        title: STR[language].errorTitle,
        text: STR[language].errorLoadBugs,
      });
    } finally {
      setLoading(false);
    }
  };

  // useEffect(() => {
  //   fetchBugs(meta.page);
  // }, []);

  const fetchMyTasks = async () => {
    const { id: userId } = getUserInfo();
    if (!userId) {
      Swal.fire("ไม่พบข้อมูลผู้ใช้", "กรุณาเข้าสู่ระบบใหม่อีกครั้ง", "error");
      return;
    }

    setLoading(true);
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
        {
          params: {
            progress: "in_progress",
            accept_id: userId,
          },
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setBugs(Array.isArray(res.data?.data) ? res.data.data : []);
      setSelectedStatus("in_progress");

      // โหลดกราฟใหม่ด้วย
      await Promise.all([fetchBugSummary(), fetchWorkload()]);
    } catch (err) {
      console.error("❌ Error loading my tasks:", err);
      Swal.fire("โหลดงานของฉันไม่สำเร็จ", "", "error");
    } finally {
      setLoading(false);
    }
  };

  // useEffect(() => {
  //   fetchBugs();
  // }, [filters, page]);

  const handlePageChange = (newPage) => {
  if (newPage >= 1 && newPage <= (meta.total_pages || 1)) {
    setPage(newPage);
  }
};

  const fetchMyReport = async () => {
    const { id: userId } = getUserInfo();
    if (!userId) {
      Swal.fire("ไม่พบข้อมูลผู้ใช้", "กรุณาเข้าสู่ระบบใหม่อีกครั้ง", "error");
      return;
    }

    setLoading(true);
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
        {
          params: {
            user_id: userId,
          },
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setBugs(Array.isArray(res.data?.data) ? res.data.data : []);

      await Promise.all([fetchBugSummary(), fetchWorkload()]);
    } catch (err) {
      console.error("❌ Error loading my tasks:", err);
      Swal.fire("โหลดงานของฉันไม่สำเร็จ", "", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkload = async () => {
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/workload`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setWorkloadData(res.data.data || []);
    } catch (err) {
      console.error("❌ Fetch workload failed:", err);
    }
  };

  const fetchBugSummary = async () => {
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/stats/summary`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const byProgress = res.data?.by_progress || {};

      const counts = {
        open: byProgress.open || 0,
        in_progress: byProgress.in_progress || 0,
        done: byProgress.done || 0,
        cancel: byProgress.cancel || 0,
      };

      setChartData([
        { name: STR[language].waiting, key: "open", value: counts.open },
        {
          name: STR[language].inProgress,
          key: "in_progress",
          value: counts.in_progress,
        },
        { name: STR[language].done, key: "done", value: counts.done },
        { name: STR[language].cancel, key: "cancel", value: counts.cancel },
      ]);
    } catch (err) {
      console.error("❌ Error summary:", err);
    }
  };

  const fetchImages = async (bugId) => {
    try {
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs/${bugId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      return res.data;
    } catch (err) {
      console.error(
        "❌ Error fetching images:",
        err.response?.data || err.message
      );
      return null;
    }
  };

  const handleShowImages = async (bugId) => {
    const data = await fetchImages(bugId);
    if (data && data.images && data.images.length > 0) {
      setModalImages(data.images);
      setShowModal(true);
    } else {
      Swal.fire({
        icon: "info",
        title: STR[language].noImages,
        text: STR[language].noImagesSwal,
        timer: 1500,
        showConfirmButton: false,
      });
    }
  };

  useEffect(() => {
  fetchBugs({ page });
}, [page]);

useEffect(() => {
  setPage(1); // รีเซ็ตไปหน้าแรกเมื่อ filter เปลี่ยน
  fetchBugs({ ...filters, page: 1 });
}, [filters]);

  // ------------ socket + initial load ------------
  useEffect(() => {
    fetchBugs({ progress: "open" });
    fetchBugSummary();
    fetchWorkload();
  }, [language]);

  useEffect(() => {
    const s = io(process.env.REACT_APP_API_URL, {
      auth: { token },
      transports: ["websocket"],
    });

    setSocket(s);

    s.on("connect", () => console.log("✅ Socket connected"));
    s.on("bugUpdated", () => {
      console.log("🔄 bugUpdated event received");
      fetchBugs({ progress: selectedStatus || "" });
      fetchBugSummary();
      fetchWorkload();
    });

    return () => s.disconnect();
  }, []);

  const handleAcceptBug = async (bugId) => {
    const { id: userId, username } = getUserInfo();

    const confirmed = await Swal.fire({
      title: STR[language].confirmAcceptTitle,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: STR[language].confirmAcceptBtn,
      cancelButtonText: STR[language].confirmCancel,
    });
    if (!confirmed.isConfirmed) return;

    const payload = {
      progress: "in_progress",
      accept_id: userId,
      accept_name: username,
      updated_by: userId,
      updated_by_name: username,
    };

    try {
      await axios.patch(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs/${bugId}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      Swal.fire({
        icon: "success",
        title: STR[language].successAccept,
        text: `${STR[language].acceptedBy} ${username}`,
        timer: 1400,
        showConfirmButton: false,
      });

      if (selectedStatus) fetchBugs({ progress: selectedStatus });
      else fetchBugs();
    } catch (err) {
      console.error("❌ [ACCEPT BUG] เกิดข้อผิดพลาด:", err);
      Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถอัปเดตสถานะได้", "error");
    }
  };

  const handleCompleteBug = async (bugId) => {
    const { id: userId, username } = getUserInfo();

    const confirmed = await Swal.fire({
      title: STR[language].confirmCompleteTitle,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: STR[language].complete,
      cancelButtonText: STR[language].confirmCancel,
    });
    if (!confirmed.isConfirmed) return;

    const payload = {
      progress: "done",
      accept_id: userId,
      accept_name: username,
      updated_by: userId,
      updated_by_name: username,
    };

    try {
      await axios.patch(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs/${bugId}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      Swal.fire({
        icon: "success",
        title: STR[language].successComplete,
        text: `${STR[language].completedBy} ${username}`,
        timer: 1400,
        showConfirmButton: false,
      });

      if (selectedStatus) fetchBugs({ progress: selectedStatus });
      else fetchBugs();
    } catch (err) {
      console.error("❌ [COMPLETE BUG] เกิดข้อผิดพลาด:", err);
      Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถเปลี่ยนสถานะได้", "error");
    }
  };

  const handleCancelBug = async (bugId) => {
    const { id: userId, username } = getUserInfo();
    const token = localStorage.getItem("token");

    const confirmed = await Swal.fire({
      title: STR[language].confirmCancelTitle,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: STR[language].confirmAcceptBtn,
      cancelButtonText: STR[language].confirmCancel,
    });
    if (!confirmed.isConfirmed) return;

    const now = new Date().toISOString().slice(0, 19).replace("T", " "); // เวลาปัจจุบัน
    const payload = {
      progress: "cancel",
      updated_by: userId,
      updated_by_name: username,
      closed_at: now,
    };

    try {
      await axios.delete(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs/${bugId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          data: payload,
        }
      );

      Swal.fire({
        icon: "warning",
        title: STR[language].successCancel,
        text: `${STR[language].cancelledBy} ${username}`,
        timer: 1400,
        showConfirmButton: false,
      });

      if (selectedStatus) fetchBugs({ progress: selectedStatus });
      else fetchBugs();
    } catch (err) {
      console.error("❌ [CANCEL BUG] เกิดข้อผิดพลาด:", err);
      Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถเปลี่ยนสถานะได้", "error");
    }
  };

  const COLORS = ["#2f2cff", "#faad14", "#52c41a", "#ff4d4f"];

  // เมื่อคลิกแท่งกราฟ ให้เรียก API เพื่อกรอง (backend) และเก็บ selectedStatus
  const handleChartClick = (statusKey) => {
    if (selectedStatus === statusKey) return;

    setSelectedStatus(statusKey);
    setFilters((prev) => ({ ...prev, progress: statusKey }));
    fetchBugs({ progress: statusKey });
  };

  const handleChartBackgroundClick = (e) => {
    if (!chartData.length) return;
    const chartRect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - chartRect.left;
    const barWidth = chartRect.width / chartData.length;
    const index = Math.floor(clickX / barWidth);
    const target = chartData[index];
    if (target) handleChartClick(target.key);
  };

  // สร้าง filtered list for display (we use server filtering but keep this as fallback)
  const displayedBugs = useMemo(() => {
    if (!Array.isArray(bugs)) return [];

    // 🔹 จัดเรียง: ให้ priority "urgent" มาก่อน
    const sortedBugs = [...bugs].sort((a, b) => {
      if (a.priority === "urgent" && b.priority !== "urgent") return -1;
      if (a.priority !== "urgent" && b.priority === "urgent") return 1;
      return 0; // ถ้า priority เท่ากันไม่เปลี่ยนลำดับ
    });

    const startIndex = (page - 1) * 20;
    const endIndex = startIndex + 20;
    return sortedBugs.slice(startIndex, endIndex);
  }, [bugs, page]);

  // ------------ UI render ------------
  return (
    <div className="container py-4">
      <h2 className="text-center mb-4">{STR[language].bugSystem}</h2>

      {/* search / filters */}
      <div className="d-flex justify-content-center">
        <Form
  className="mb-3 text-center"
  style={{ width: "100%", maxWidth: "1200px" }}
>
  <Row className="g-2 align-items-end justify-content-center">
    {/* 🔹 สถานะ */}
    <Col md={2}>
      <Form.Group>
        <Form.Label>{STR[language].status}</Form.Label>
        <Form.Select
          name="status"
          value={filters.status}
          onChange={(e) => {
            setFilters({ ...filters, status: e.target.value });
            setPage(1);
            
          }}
        >
          <option value="">{STR[language].all}</option>
          <option value="manual">Manual</option>
          <option value="auto">Auto</option>
        </Form.Select>
      </Form.Group>
    </Col>

    {/* 🔹 ความคืบหน้า */}
    <Col md={2}>
      <Form.Group>
        <Form.Label>{STR[language].progress}</Form.Label>
        <Form.Select
          name="progress"
          value={filters.progress}
          onChange={(e) => {
            setFilters({ ...filters, progress: e.target.value });
            setPage(1);
            
          }}
        >
          <option value="">{STR[language].all}</option>
          <option value="open">{STR[language].waiting}</option>
          <option value="in_progress">{STR[language].inProgress}</option>
          <option value="done">{STR[language].done}</option>
          <option value="cancel">{STR[language].cancel}</option>
        </Form.Select>
      </Form.Group>
    </Col>

    {/* 🔹 ความเร่งด่วน */}
    <Col md={2}>
      <Form.Group>
        <Form.Label>{STR[language].urgency}</Form.Label>
        <Form.Select
          name="priority"
          value={filters.priority}
          onChange={(e) => {
            setFilters({ ...filters, priority: e.target.value });
            setPage(1);
            
          }}
        >
          <option value="">{STR[language].all}</option>
          <option value="urgent">{STR[language].statusPriority.urgent}</option>
          <option value="normal">{STR[language].statusPriority.normal}</option>
        </Form.Select>
      </Form.Group>
    </Col>

   

    {/* 🔹 วันที่เริ่ม */}
    <Col md={2}>
      <Form.Group>
        <Form.Label>{STR[language].startDate}</Form.Label>
        <Form.Control
          type="date"
          name="start"
          value={filters.start}
          onChange={(e) => {
            setFilters({ ...filters, start: e.target.value });
            setPage(1);
          
          }}
        />
      </Form.Group>
    </Col>

    {/* 🔹 วันที่สิ้นสุด */}
    <Col md={2}>
      <Form.Group>
        <Form.Label>{STR[language].endDate}</Form.Label>
        <Form.Control
          type="date"
          name="end"
          value={filters.end}
          onChange={(e) => {
            setFilters({ ...filters, end: e.target.value });
            setPage(1);
           
          }}
        />
      </Form.Group>
    </Col>

    {/* 🔹 ค้นหาด้วยคำหลัก */}
    <Col md={9}>
      <Form.Group>
        <Form.Label>{STR[language].keyword}</Form.Label>
        <Form.Control
          name="q"
          value={filters.q}
          onChange={(e) => {
            setFilters({ ...filters, q: e.target.value });
            setPage(1);
            
          }}
          placeholder={STR[language].place_service}
        />
      </Form.Group>
    </Col>

    {/* 🔹 ปุ่มค้นหา manual */}
    <Col md={1}>
      <Button
        variant="primary"
        className="w-100"
        onClick={() => {
          setPage(1);
       
        }}
      >
        <FaSearch />
      </Button>
    </Col>
  </Row>
</Form>

      </div>

      {/* Chart + reset button */}
      <Row className="mb-3">
        <Col md={6}>
          <Card className="shadow-sm h-70">
            <Card.Body>
              <h5 className="text-center mb-3">
                📊 {STR[language].bugStatusChart}
              </h5>
              <div
                style={{ width: "100%", height: 350 }}
                onClick={handleChartBackgroundClick}
              >
                <ResponsiveContainer>
                  <BarChart
                    data={chartData}
                    margin={{ top: 20, right: 30, left: 0, bottom: 0 }}
                  >
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip
                      formatter={(value, name) => [
                        `${value} ${STR[language].unit_bug || "issues"}`,
                        STR[language].status_label || "Status",
                      ]}
                      labelFormatter={(label) =>
                        `${STR[language].status_label || "Status"}: ${label}`
                      }
                    />
                    <Bar dataKey="value" barSize={60}>
                      {chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={COLORS[index % COLORS.length]}
                          cursor="pointer"
                          onClick={() => handleChartClick(entry.key)}
                        />
                      ))}
                      <LabelList
                        dataKey="value"
                        position="insideTop"
                        formatter={(val) =>
                          `${val} ${STR[language].unit_bug || "issues"}`
                        }
                        style={{ fill: "#fff", fontWeight: "bold" }}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card.Body>
          </Card>
        </Col>
        <Col md={6}>
          <Card className="shadow-sm h-70">
            <Card.Body>
              <h5 className="text-center mb-3">👷 {STR[language].workLoad}</h5>
              <div style={{ width: "100%", height: 350 }}>
                <ResponsiveContainer>
                  <BarChart
                    data={workloadData}
                    margin={{ top: 20, right: 30, left: 0, bottom: 0 }}
                  >
                    <XAxis dataKey="accept_name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip
                      formatter={(value) => [
                        `${value} ${STR[language].unit_job}`,
                        STR[language].job_count,
                      ]}
                      labelFormatter={(label) =>
                        `${STR[language].assignee}: ${label}`
                      }
                    />
                    <Bar dataKey="in_progress_count" barSize={60}>
                      {Array.isArray(workloadData) &&
                        workloadData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill="#FFD700"
                            cursor="pointer"
                          />
                        ))}
                      <LabelList
                        dataKey="in_progress_count"
                        position="insideTop"
                        style={{ fill: "#000000ff", fontWeight: "bold" }}
                        formatter={(value) =>
                          `${value} ${STR[language].unit_job}`
                        }
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* table */}
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
        </div>
      ) : (
        <>
          <div className="d-flex gap-3">
            <Col md={2} className="mb-2">
              <Button
                variant="primary"
                className="w-100"
                onClick={() => {
                  setViewMode("mine");
                  fetchMyTasks();
                }}
              >
                {STR[language].myTask}
              </Button>
            </Col>

            <Col md={2} className="mb-2">
              <Button
                variant="info"
                className="w-100"
                onClick={() => {
                  setViewMode("mine");
                  fetchMyReport();
                }}
              >
                {STR[language].myReport}
              </Button>
            </Col>

            <Col md={2} className="mb-2">
              <Button
                variant="success"
                className="w-100"
                onClick={() => {
                  setFilters((prev) => ({ ...prev, status: "auto" }));
                }}
              >
                {STR[language].auto}
              </Button>
            </Col>
            <Col md={2} className="mb-2">
              <Button
                variant="warning"
                className="w-100"
                onClick={() => {
                  setFilters((prev) => ({ ...prev, status: "manual" }));
                }}
              >
                {STR[language].manual}
              </Button>
            </Col>
            <Col md={2} className="mb-2">
              <Button
                className="w-100"
                variant="secondary"
                onClick={() => {
                  setSelectedStatus(null);
                  setFilters((p) => ({
                    q: "",
                    status: "",
                    priority: "",
                    assignee: "",
                    progress: "",
                    start: "",
                    end: "",
                  }));
                  fetchBugs({ progress: "" });
                }}
              >
                {STR[language].showAll}
              </Button>
            </Col>
          </div>
          <div className="bug-table-wrapper">
            <table className="table table-striped table-bordered table-hover mb-0">
              <thead className="sticky-header">
                <tr>
                  <th>{STR[language].id}</th>
                  <th>{STR[language].description}</th>
                  <th>{STR[language].urgent}</th>
                  <th>{STR[language].assignee}</th>
                  <th>{STR[language].progress}</th>
                  <th>{STR[language].reporter}</th>
                  <th>{STR[language].images}</th>
                  <th>{STR[language].createdDate}</th>
                  <th>{STR[language].actions}</th>
                </tr>
              </thead>
              <tbody>
                {bugs.length > 0 ? (
                  [...bugs]
                    .sort((a, b) =>
                      a.priority === "urgent"
                        ? -1
                        : b.priority === "urgent"
                        ? 1
                        : 0
                    )
                    .map((bug, index) => (
                      <tr key={bug.id}>
                        <td>{(meta.page - 1) * meta.limit + index + 1}</td>

                        <td
                          style={{
                            maxWidth: 500,
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                          }}
                        >
                          {bug.description}
                        </td>

                        <td
                          style={{
                            color:
                              bug.priority === "urgent"
                                ? "red"
                                : bug.priority === "normal"
                                ? "black"
                                : "inherit",
                            fontWeight:
                              bug.priority === "urgent" ||
                              bug.priority === "normal"
                                ? "bold"
                                : "normal",
                          }}
                        >
                          {STR[language].statusPriority[bug.priority] ||
                            bug.priority}
                        </td>

                        <td>{bug.accept_name}</td>

                        <td
                          style={{
                            color:
                              bug.progress === "done"
                                ? "green"
                                : bug.progress === "cancel"
                                ? "red"
                                : bug.progress === "open"
                                ? "blue"
                                : bug.progress === "in_progress"
                                ? "orange"
                                : "inherit",
                            fontWeight:
                              bug.progress === "done" ||
                              bug.progress === "cancel" ||
                              bug.progress === "open" ||
                              bug.progress === "in_progress"
                                ? "bold"
                                : "normal",
                          }}
                        >
                          {STR[language].statusMap[bug.progress] ||
                            bug.progress}
                        </td>

                        <td>{bug.created_by_name || "-"}</td>

                        <td>
                          <Button
                            size="sm"
                            variant="outline-primary"
                            onClick={() => handleShowImages(bug.id)}
                          >
                            {bug.image_count || 0} {STR[language].images}
                          </Button>
                        </td>

                        <td>{new Date(bug.created_at).toLocaleString()}</td>

                        <td>
                          {/* ปุ่มรับงาน — เฉพาะงานที่ยัง open */}
                          {bug.progress === "open" && (
                            <Button
                              size="sm"
                              variant="outline-primary"
                              onClick={() => handleAcceptBug(bug.id)}
                            >
                              {STR[language].accept}
                            </Button>
                          )}

                          {/* ปุ่ม Complete / Cancel — เฉพาะคนที่เป็นผู้รับงาน */}
                          {bug.progress === "in_progress" &&
                            bug.accept_id === getUserInfo().id && (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline-success"
                                  className="me-2"
                                  onClick={() => handleCompleteBug(bug.id)}
                                >
                                  {STR[language].complete}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline-danger"
                                  onClick={() => handleCancelBug(bug.id)}
                                >
                                  {STR[language].reject}
                                </Button>
                              </>
                            )}
                        </td>
                      </tr>
                    ))
                ) : (
                  <tr>
                    <td colSpan="9" className="text-center text-muted py-3">
                      {STR[language].noData}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="d-flex justify-content-center gap-2 mt-3">
            {meta.total_pages > 1 && (
              <CustomPagination
                totalPages={totalPages}
                currentPage={page}
                onPageChange={handlePageChange}
              />
            )}
          </div>
        </>
      )}

      {/* Modal รูป */}
      <Modal
        show={showModal}
        onHide={() => setShowModal(false)}
        size="lg"
        centered
        backdrop={true}
      >
        <Modal.Header closeButton>
          <Modal.Title>{STR[language].images}</Modal.Title>
        </Modal.Header>
        <Modal.Body className="d-flex flex-wrap gap-3  justify-content-center">
          {modalImages.length > 0 ? (
            modalImages.map((img, index) => {
              const fullUrl = img.image_path.startsWith("http")
                ? img.image_path
                : `${process.env.REACT_APP_API_URL}${img.image_path}`;
              return (
                <Image
                  key={index}
                  src={fullUrl}
                  alt={img.original_name}
                  thumbnail
                  onClick={() => setPreviewImage(fullUrl)}
                  style={{
                    maxWidth: "200px",
                    maxHeight: "200px",
                    objectFit: "cover",
                    cursor: "zoom-in",
                    transition: "transform 0.2s",
                  }}
                  onMouseOver={(e) =>
                    (e.currentTarget.style.transform = "scale(1.05)")
                  }
                  onMouseOut={(e) =>
                    (e.currentTarget.style.transform = "scale(1)")
                  }
                />
              );
            })
          ) : (
            <p className="text-center w-100">{STR[language].noImages}</p>
          )}
        </Modal.Body>
      </Modal>

      <Modal
        show={!!previewImage}
        onHide={() => setPreviewImage(null)}
        size="xl"
        centered
        backdrop={true}
        contentClassName="bg-transparent border-0 shadow-none p-0"
        dialogClassName="m-0"
      >
        <div
          onClick={() => setPreviewImage(null)} // คลิกพื้นหลังปิด
          style={{
            minHeight: "100vh",
            background: "rgba(0, 0, 0, 0.9)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            margin: "0 auto",
            cursor: "zoom-out",
            overflow: "hidden",
            padding: "0",
          }}
        >
          <ZoomableImage src={previewImage} />
        </div>
      </Modal>
    </div>
  );
}
