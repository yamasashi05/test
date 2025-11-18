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
  PieChart,
  Pie,
} from "recharts";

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
  const [myTeams, setMyTeams] = useState([]);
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
        bugSystem: "Bug Tracking System",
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
        myTask: "Assigned By Me",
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
          "unable to scan images, unable to send data, or (GET /users 500 Error).",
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
        statusFilter: "Quick Status Filter",
        statusFilterMap: {
          all: "All Tasks",
          waiting: "Waiting",
          in_progress: "In Progress",
          done: "Completed",
          cancel: "Cancelled",
        },
        clear: "Clear",
         titleinfo: "No Results Found",
          textinfo: "We couldn’t find any data that matches your search criteria.",
        loading: "Loading...",
      },
      th: {
        bugSystem: "ระบบติดตามบั๊ก",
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
        statusFilter: "ตัวกรองสถานะด่วน",
        statusFilterMap: {
          all: "ทั้งหมด",
          waiting: "รอดำเนินการ",
          in_progress: "กำลังดำเนินการ",
          done: "เสร็จสิ้น",
          cancel: "ยกเลิก",
        },
        clear: "รีเซ็ต",
          titleinfo: "ไม่พบข้อมูล",
          textinfo: "ไม่มีข้อมูลที่ตรงกับเงื่อนไขที่เลือก",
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
      // console.log("params", params);
      // console.log(res.data.data, "fetch Bugs");
      // console.log(res.data.meta, "fetch PAges");

      setBugs(Array.isArray(res.data?.data) ? res.data.data : []);
      setMeta(res.data.meta || {});
      setTotalPages(res.data?.meta?.total_pages || 1);

      if (res.data?.data.length === 0) {
        Swal.fire({
          icon: "info",
          title: STR[language].titleinfo,
          text: STR[language].textinfo,
          confirmButtonText: "ตกลง",
        });
      }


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

  const fetchMyTeams = async () => {
    const res = await axios.get(
      `${process.env.REACT_APP_API_URL}/api/teams/my`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    // console.log("My Teams:", res.data);
    return res.data; 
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
    fetchMyTeams().then(setMyTeams);
  }, []);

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

    // s.on("connect", () => console.log("✅ Socket connected"));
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
      <div className="d-flex justify-content-center my-4">
        <Card
          className="p-4 shadow-sm border-0"
          style={{ width: "100%", maxWidth: "1200px", borderRadius: "16px" }}
        >
          <Form>
            <Row className="g-3 align-items-end top-container">
              {/* 🔹 Status */}
              <Col md={2}>
                <Form.Group>
                  <Form.Label className="fw-semibold">
                    {STR[language].status}
                  </Form.Label>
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

              {/* 🔹 Progress */}
              <Col md={2}>
                <Form.Group>
                  <Form.Label className="fw-semibold">
                    {STR[language].progress}
                  </Form.Label>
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

              {/* 🔹 Priority */}
              <Col md={2}>
                <Form.Group>
                  <Form.Label className="fw-semibold">
                    {STR[language].urgency}
                  </Form.Label>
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

              {/* 🔹 Start Date */}
              <Col md={2}>
                <Form.Group>
                  <Form.Label className="fw-semibold">
                    {STR[language].startDate}
                  </Form.Label>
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

              {/* 🔹 End Date */}
              <Col md={2}>
                <Form.Group>
                  <Form.Label className="fw-semibold">
                    {STR[language].endDate}
                  </Form.Label>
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
            </Row>

            {/* 🔹 Keyword + Buttons */}
            <Row className="g-3 align-items-center mt-2">
              {/* 🔹 Keyword */}
              <Col md={10}>
                <Form.Group>
                  <Form.Label className="fw-semibold">
                    {STR[language].keyword}
                  </Form.Label>
                  <Form.Control
                    type="text"
                    name="q"
                    value={filters.q}
                    onChange={(e) => {
                      setFilters({ ...filters, q: e.target.value });
                      setPage(1);
                    }}
                    placeholder="e.g. cannot scan receipt, cannot submit form, report shows wrong balance"
                  />
                </Form.Group>
              </Col>

              {/* 🔹 ปุ่มเคลียร์ทั้งหมด */}
              <Col md={2}>
                <Button
                  variant="outline-secondary"
                  className="w-100 button-center"
                  onClick={() => {
                    const defaults = getDefaultFilters();
                    setFilters(defaults);
                    setPage(1);
                  }}
                  title="Clear all filters"
                >
                 {STR[language].clear} 
                </Button>
              </Col>
            </Row>
          </Form>
        </Card>
      </div>
      {/* Chart + reset button */}
      <Row className="mb-3">
        {/* === Bug Status Overview === */}
        <Col md={6}>
          <Card className="shadow-sm h-100">
            <Card.Body>
              <h5 className="text-center mb-3">
                {STR[language].bugStatusChart}
              </h5>
              <ResponsiveContainer width="100%" height={350}>
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={120}
                    paddingAngle={4}
                    label={({ name, value }) => `${name} (${value})`}
                  >
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [
                      `${value} ${STR[language].unit_bug || "issues"}`,
                      name,
                    ]}
                  />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
              <p className="text-center mt-3 mb-0">
                Total Bugs:{" "}
                <strong>
                  {chartData.reduce((sum, item) => sum + item.value, 0)}
                </strong>
              </p>
            </Card.Body>
          </Card>
        </Col>

        {/* === Workload Management === */}
        <Col md={6}>
          <Card className="shadow-sm h-100">
            <Card.Body>
              <h5 className="text-center mb-3"> {STR[language].workLoad}</h5>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart
                  data={workloadData}
                  layout="vertical"
                  margin={{ top: 20, right: 30, left: 40, bottom: 0 }}
                >
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis dataKey="accept_name" type="category" width={80} />
                  <Tooltip
                    formatter={(value) => [
                      `${value} ${STR[language].unit_job}`,
                      STR[language].job_count,
                    ]}
                  />
                  <Bar dataKey="in_progress_count" barSize={40}>
                    {workloadData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          selectedAssignee === entry.accept_name
                            ? "#1E90FF"
                            : "#63B3ED"
                        }
                        cursor="pointer"
                        onClick={() => handleBarClick(entry)}
                      />
                    ))}
                    <LabelList
                      dataKey="in_progress_count"
                      position="insideRight"
                      style={{ fill: "#fff", fontWeight: "bold" }}
                      formatter={(val) => `${val}`}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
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
          <div className="tab-container">
            {/* กลุ่มหลัก */}
            <div className="tab-group-left ">
              <Col>
                <Button
                  className={`tab-button w-100 ${
                    activeSource === "myTask" ? "active" : ""
                  }`}
                  onClick={() => {
                    fetchMyTasks();
                    setPage(1);
                    setActiveSource("myTask");
                  }}
                >
                  {STR[language].myTask}
                </Button>
              </Col>

              <Col>
                <Button
                  className={`tab-button w-100 ${
                    activeSource === "myReport" ? "active" : ""
                  }`}
                  onClick={() => {
                    fetchMyReport();
                    setPage(1);
                    setActiveSource("myReport");
                  }}
                >
                  {STR[language].myReport}
                </Button>
              </Col>
            </div>

            {/* กลุ่มย่อย */}
            <div className="tab-group-right">
              <Col>
                <Button
                  className={`tap-sub-button w-100 ${
                    activeSource === "auto" ? "active" : ""
                  }`}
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

              <Col>
                <Button
                  className={`tap-sub-button w-100 ${
                    activeSource === "manual" ? "active" : ""
                  }`}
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

              <Col>
                <Button
                  className={`tap-sub-button w-100 ${
                    activeSource === "showAll" ? "active" : ""
                  }`}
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
          </div>

          <Row className="align-items-center mb-3">
            <Col md="auto">
              <h6 className="mb-0 fw-bold">{STR[language].statusFilter}</h6>
            </Col>
            <Col md={2}>
              <Form.Select
                value={filters.progress || "all"}
                onChange={(e) => {
                  const progress = e.target.value;
                  const updated = {
                    ...filters,
                    progress: progress === "all" ? null : progress,
                  };
                  setFilters(updated);
                  fetchBugs(updated);
                }}
              >
                <option value="all">{STR[language].statusFilterMap.all}</option>
                <option value="open">
                  {STR[language].statusFilterMap.waiting}
                </option>
                <option value="in_progress">
                  {STR[language].statusFilterMap.in_progress}
                </option>
                <option value="done">
                  {STR[language].statusFilterMap.done}
                </option>
                <option value="cancel">
                  {STR[language].statusFilterMap.cancel}
                </option>
              </Form.Select>
            </Col>
          </Row>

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
                          {/* ปุ่มรับงาน — เฉพาะงานที่ยัง open & team IT SUPPORT*/}
                          {bug.progress === "open" &&
                            myTeams.some(
                              (t) => t.team_name === "IT SUPPORT"
                            ) && (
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
