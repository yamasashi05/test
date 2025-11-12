// BugTracking.jsx
import React, { useEffect, useState, useMemo } from "react";
import { flushSync } from "react-dom";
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
  ReferenceArea,
  Rectangle,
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
  const [selectedStatus, setSelectedStatus] = useState("");
  const [workloadData, setWorkloadData] = useState([]);
  const [activeSource, setActiveSource] = useState(null);
  const [activeBar, setActiveBar] = useState(null);
  const [hovered, setHovered] = React.useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedAssignee, setSelectedAssignee] = useState([]);
  const [filters, setFilters] = useState({
    q: "",
    status: "",
    priority: "",
    progress: "",
    accept_id: "",
    created_by: "",
    start: "",
    end: "",
  });
  const [previewImage, setPreviewImage] = useState(null);
  const [language, setLanguage] = useState(
    () => localStorage.getItem("language") || "th"
  );

  const darkenColor = (color, amount = 20) => {
    try {
      let usePound = false;
      if (color[0] === "#") {
        color = color.slice(1);
        usePound = true;
      }

      let num = parseInt(color, 16);
      let r = (num >> 16) - amount;
      let g = ((num >> 8) & 0x00ff) - amount;
      let b = (num & 0x0000ff) - amount;

      r = Math.max(r, 0);
      g = Math.max(g, 0);
      b = Math.max(b, 0);

      return (
        (usePound ? "#" : "") +
        ((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")
      );
    } catch {
      return color;
    }
  };

  const getDefaultFilters = () => ({
    q: "",
    status: "",
    priority: "",
    progress: "",
    accept_id: "",
    created_by: "",
    start: "",
    end: "",
  });

  const token = localStorage.getItem("token");

  const resetAllState = () => {
    setFilters(getDefaultFilters());
    setSelectedStatus("");
    setActiveSource("showAll");
    setPage(1);
    setReloadKey((k) => k + 1); // เผื่ออยากให้ re-fetch ใหม่หมด
  };

  const chartHeight = 300;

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

  const fetchBugs = async (overrideParams = null) => {
    setLoading(true);
    try {
      const params = {
        page,
        sort: "showall",
        limit: 15,
        ...Object.fromEntries(
          Object.entries(filters).filter(([_, v]) => v !== "" && v !== null)
        ),
        ...(overrideParams || {}),
      };

      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
        {
          params,
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      console.log("params", params);
      // console.log(res.data.data, "fetch Bugs");
      // console.log(res.data.meta, "fetch PAges");

      setBugs(Array.isArray(res.data?.data) ? res.data.data : []);
      setMeta(res.data.meta || {});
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

  const fetchMyTasks = () => {
    const { id: userId } = getUserInfo();
    if (!userId) {
      Swal.fire("ไม่พบข้อมูลผู้ใช้", "กรุณาเข้าสู่ระบบใหม่อีกครั้ง", "error");
      return;
    }

    setActiveSource("myTask");
    setSelectedStatus("in_progress");
    setPage(1);

    setFilters({
      ...getDefaultFilters(),
      progress: "in_progress",
      accept_id: userId,
    });
  };

  const fetchMyReport = () => {
    const { id: userId } = getUserInfo();
    if (!userId) {
      Swal.fire("ไม่พบข้อมูลผู้ใช้", "กรุณาเข้าสู่ระบบใหม่อีกครั้ง", "error");
      return;
    }

    setActiveSource("myReport");
    setSelectedStatus("in_progress");
    setPage(1);

    setFilters({
      ...getDefaultFilters(),
      created_by: userId,
      progress: "in_progress",
    });
  };

  const handleChartClick = (statusKey) => {
    if (
      !["showAll", "auto", "manual", "myTask", "myReport"].includes(
        activeSource
      )
    ) {
      setActiveSource(`chart:${statusKey}`);
    }
    setSelectedStatus(statusKey);
    setActiveBar(statusKey);
    setPage(1);

    setFilters((prev) => ({
      ...prev,
      progress: statusKey,
    }));
  };

  const handleChartBackgroundClick = (e) => {
    if (!chartData.length) return;
    const chartRect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - chartRect.left;
    const barWidth = chartRect.width / chartData.length;
    const index = Math.floor(clickX / barWidth);
    const target = chartData[index];

    if (target) {
      handleChartClick(target.key);
    } else {
      // ✅ ถ้าไม่ได้คลิกโดนแท่งกราฟ — รีเซ็ต progress ออก
      setFilters((prev) => ({
        ...prev,
        progress: "",
      }));
      setSelectedStatus(null);
      setActiveSource(null);
    }
  };

  const handleBarClick = async (data) => {
    try {
      const token = localStorage.getItem("token");

      // 🧹 เคลียร์ filter ทั้งหมดก่อน
      setFilters({
        q: "",
        status: "",
        priority: "",
        progress: "in_progress",
        accept_id: data.accept_id, // ✅ กรองตามผู้รับผิดชอบ
        created_by: "",
        start: "",
        end: "",
      });

      // ✅ ดึงข้อมูลใหม่
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
        {
          params: {
            page,
            scope: "all",
            accept_id: data.accept_id,
            progress: "in_progress",
          },
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setBugs(res.data.data, "handleBar");
      setSelectedAssignee(data.accept_name);
    } catch (err) {
      console.error("❌ Error fetching filtered bugs:", err);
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
    fetchBugs({ ...filters, page });
  }, [page]);

  useEffect(() => {
    setPage(1); // รีเซ็ตไปหน้าแรกเมื่อ filter เปลี่ยน
    fetchBugs({ ...filters, page: 1 });
  }, [filters]);

  // ------------ socket + initial load ------------
  useEffect(() => {
    resetAllState();
    fetchBugs({ progress: "" });
    fetchBugSummary();
    fetchWorkload();
  }, [language]);

  useEffect(() => {
    if (!selectedStatus) return;
    fetchBugs({
      ...filters,
      progress: selectedStatus,
      page,
    });
  }, [selectedStatus, reloadKey, page, filters]);

  useEffect(() => {
    const s = io(process.env.REACT_APP_API_URL, {
      auth: { token },
      transports: ["websocket"],
    });

    setSocket(s);

    s.on("connect", () => console.log("✅ Socket connected"));
    s.on("bugUpdated", () => {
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

  const COLORS = ["#2196f3", "#ffb300", "#4caf50", "#f44336"];

  const handlePageChange = (newPage) => {
    setPage(newPage); // ✅ แค่ set ค่า page เฉย ๆ
  };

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
                  <option value="in_progress">
                    {STR[language].inProgress}
                  </option>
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
                  <option value="urgent">
                    {STR[language].statusPriority.urgent}
                  </option>
                  <option value="normal">
                    {STR[language].statusPriority.normal}
                  </option>
                </Form.Select>
              </Form.Group>
            </Col>

            {/* <Col md={2}>
              <Form.Group>
                <Form.Label>{STR[language].assignee}</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="พิมพ์ชื่อผู้รับผิดชอบ"
                  value={filters.accept_name || ""}
                  onChange={(e) => {
                    setFilters({ ...filters, accept_name: e.target.value });
                    setPage(1);
                  }}
                />
              </Form.Group>
            </Col> */}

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
                <ResponsiveContainer width="100%" height={chartHeight}>
                  <BarChart
                    data={chartData}
                    margin={{ top: 20, right: 30, left: 0, bottom: 0 }}
                  >
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip
                      formatter={(value) => [
                        `${value} ${STR[language].unit_bug || "issues"}`,
                        STR[language].status_label || "Status",
                      ]}
                      labelFormatter={(label) =>
                        `${STR[language].status_label || "Status"}: ${label}`
                      }
                    />

                    <Bar
                      dataKey="value"
                      barSize={60}
                      shape={(props) => {
                        const { x, y, width, height, payload, index } = props;
                        const isActive = activeBar === payload.key;
                        const baseColor = COLORS[index % COLORS.length];
                        const activeColor = darkenColor(baseColor, 20); // ✅ ฟังก์ชันทำให้สีเข้มขึ้น

                        return (
                          <>
                            {/* ✅ พื้นหลังเมื่อ active */}
                            {isActive && (
                              <rect
                                x={x - 15}
                                y={y - 25}
                                width={width + 30}
                                height={height + 35}
                                rx={14}
                                ry={14}
                                fill={baseColor}
                                opacity={0.25}
                                style={{
                                  filter:
                                    "drop-shadow(0 0 6px rgba(0,0,0,0.15))",
                                  transition: "all 0.25s ease-in-out",
                                }}
                              />
                            )}

                            {/* ✅ ตัว bar จริง */}
                            <Rectangle
                              {...props}
                              fill={isActive ? activeColor : baseColor}
                              cursor="pointer"
                              onClick={() => handleChartClick(payload.key)}
                              radius={[10, 10, 0, 0]}
                              style={{
                                transition: "all 0.2s ease-in-out",
                              }}
                            />
                          </>
                        );
                      }}
                    >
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
                    <Bar
                      dataKey="in_progress_count"
                      onClick={(data) => handleBarClick(data)}
                      barSize={60}
                    >
                      {workloadData.map((entry, index) => (
                        <Cell
                          key={index}
                          fill={
                            selectedAssignee === entry.accept_name
                              ? "#FFA500"
                              : "#FFD700"
                          }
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
                variant={
                  activeSource === "myTask" ? "primary" : "outline-primary"
                } // ✅ active = สีเข้ม, ไม่ active = ขอบ
                className="w-100"
                onClick={() => {
                  fetchMyTasks();
                  setPage(1);
                  setActiveSource("myTask"); // ✅ ตั้ง active
                }}
              >
                {STR[language].myTask}
              </Button>
            </Col>

            <Col md={2} className="mb-2">
              <Button
                variant={activeSource === "myReport" ? "info" : "outline-info"} // ✅ สีต่างกันตาม state
                className="w-100"
                onClick={() => {
                  fetchMyReport();
                  setPage(1);
                  setActiveSource("myReport"); // ✅ ตั้ง active
                }}
              >
                {STR[language].myReport}
              </Button>
            </Col>

            <Col md={2} className="mb-2">
              <Button
                variant={
                  activeSource === "auto" ? "success" : "outline-success"
                }
                className="w-100"
                onClick={() => {
                  setActiveSource("auto");
                  setFilters({
                    ...getDefaultFilters(),
                    status: "auto",
                  });
                  setPage(1);
                }}
              >
                {STR[language].auto}
              </Button>
            </Col>

            <Col md={2} className="mb-2">
              <Button
                variant={
                  activeSource === "manual" ? "warning" : "outline-warning"
                }
                className="w-100"
                onClick={() => {
                  setActiveSource("manual");
                  setFilters({
                    ...getDefaultFilters(),
                    status: "manual",
                  });
                  setPage(1);
                }}
              >
                {STR[language].manual}
              </Button>
            </Col>

            <Col md={2} className="mb-2">
              <Button
                className="w-100"
                variant={
                  activeSource === "showAll" ? "secondary" : "outline-secondary"
                }
                onClick={() => {
                  setActiveSource("showAll");
                  setSelectedStatus(null);
                  const defaultFilter = getDefaultFilters();
                  setFilters(defaultFilter);
                  fetchBugs(defaultFilter);
                  setPage(1);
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
                {bugs && bugs.length > 0 ? (
                  [...bugs]
                    .sort((a, b) => {
                      const getOrder = (bug) => {
                        const { priority, progress } = bug;

                        if (priority === "urgent" && progress === "open")
                          return 1;
                        if (progress === "open") return 2;
                        if (priority === "urgent" && progress === "in_progress")
                          return 3;
                        if (progress === "in_progress") return 4;
                        if (priority === "urgent" && progress === "done")
                          return 5;
                        if (priority === "urgent" && progress === "cancel")
                          return 6;
                        if (progress === "done") return 7;
                        if (progress === "cancel") return 8;

                        return 99; // อื่น ๆ ไปท้ายสุด
                      };

                      const orderA = getOrder(a);
                      const orderB = getOrder(b);

                      // ถ้าลำดับเท่ากัน เรียงวันที่ใหม่สุดก่อน
                      if (orderA === orderB) {
                        return new Date(b.created_at) - new Date(a.created_at);
                      }

                      return orderA - orderB;
                    })
                    .map((bug, index) => (
                      <tr key={bug.id}>
                        <td>
                          {((meta?.page || 1) - 1) * (meta?.limit || 10) +
                            index +
                            1}
                        </td>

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
