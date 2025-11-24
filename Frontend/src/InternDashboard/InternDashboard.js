import { useState, useMemo, useEffect, useRef } from "react";
import axios from "axios";
import Swal from "sweetalert2";
import React, { } from "react";



import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer, Legend
} from "recharts";

import "bootstrap/dist/css/bootstrap.min.css";
import "./InternDashboard.css";

function displayStatus(status, language, STR) {
  return STR[language].statusMap[status] || status;
}


function InternDashboard() {

  const [interns, setInterns] = useState([]);
  const detailRef = useRef(null);

  const [selectedToDelete, setSelectedToDelete] = useState([]);
  const [imagePreview, setImagePreview] = useState(null);
  const [expandedRow, setExpandedRow] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [filterPosition, setFilterPosition] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;


  const getAuthHeader = () => {
    const token = localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const API_URL = process.env.REACT_APP_INTERNS_API_URL || "http://192.168.0.135:4000";



  const STR = useMemo(() => ({
    en: {
      title: "Internship Dashboard",
      search: "Search",
      all: "All",
      status: "Status",
      actions: "Actions",
      pending: "Pending",
      accepted: "Accept",
      rejected: "Reject",
      accept: "Accept",
      reject: "Reject",
      detail: "Details",
      startDate: "Start Date",
      endDate: "End Date",
      education: "Education",
      phone: "Phone",
      email: "Email",
      name: "Name",
      position: "Position",
      description: "Description",
      noData: "No Data",
      ApplicationStatus: "Application Status",
      applicantsList: "Applicants List",
      totalapplicants: "Total Applicants",
      applicantsPosition: "Applicants by Position",
      searchintern: "Search Internship Data",
      placeholderfind: "Type a name or email to search...",
      clearfilters: "Clear Filters",
      deleteselect: "Delete Selected",
      resetAll: "Reset All",
      applicantsDetail: "Applicants Detail",
      openFile: "Open File",
      closes: "Close",
      sendmail: "Send Email",
      resumelabee: "Resume",
      transcriptlabel: "Transcript",
      texthandreject: "Do you want to send a rejection email to",
      titlehandreject: "Are you sure?",
      confirmRejected: "Yes",
      cancelRejected: "Cancel",
      sendViaGmail: "Send via Gmail (manual typing)",
      titlchoose: "Want to send a response email?",
      Answered: "Accepted",
      FormalInterview: "Formal Interview Scheduled",
      InterviewDate: "Interview Date (Optional)",
      InterviewTime: "Interview Time (Optional)",
      IncludeLine: "Include LINE link for contact",
      OpenLine: "Open to attach the LINE contact link with the confirmation email",
      Linkline: "LINE Link",

      statusMap: {
        accepted: "Accept",
        rejected: "Reject",
        pending: "Pending"
      }

    },

    th: {
      title: "แดชบอร์ดนักศึกษาฝึกงาน",
      search: "ค้นหา",
      all: "ทั้งหมด",
      status: "สถานะ",
      actions: "จัดการ",
      pending: "รอดำเนินการ",
      accepted: "ตอบรับ",
      rejected: "ไม่ตอบรับ",
      accept: "ตอบรับ",
      reject: "ไม่ตอบรับ",
      detail: "ดูรายละเอียด",
      startDate: "วันที่เริ่มฝึกงาน",
      endDate: "วันสิ้นสุดฝึกงาน",
      education: "ระดับการศึกษา",
      phone: "เบอร์โทร",
      email: "อีเมล",
      name: "ชื่อ",
      position: "ตำแหน่ง",
      description: "รายละเอียดเพิ่มเติม",
      noData: "ไม่มีข้อมูล",
      ApplicationStatus: "สถานะการสมัคร",
      applicantsList: "รายชื่อผู้สมัคร",
      totalapplicants: "จำนวนผู้สมัครทั้งหมด",
      applicantsPosition: "จำนวนผู้สมัครแต่ละตำแหน่ง",
      searchintern: "ค้นหาข้อมูลนักศึกษาฝึกงาน",
      placeholderfind: "พิมพ์ชื่อหรืออีเมลเพื่อค้นหา...",
      clearfilters: "ล้างตัวกรอง",
      deleteselect: "ลบที่เลือก",
      resetAll: "คืนค่าทั้งหมด",
      applicantsDetail: "รายละเอียดผู้สมัคร",
      openFile: "เปิดไฟล์",
      closes: "ปิด",
      sendmail: "ส่งอีเมล",
      resumelabee: "เรซูเม่",
      transcriptlabel: "ทรานสคริปต์",
      texthandreject: "คุณต้องการส่งอีเมลปฏิเสธไปให้",
      titlehandreject: "คุณแน่ใจไหม",
      confirmRejected: "ยืนยัน",
      cancelRejected: "ยกเลิก",
      sendViaGmail: "ส่งอีเมลตอบรับ",
      titlchoose: "คุณต้องการส่งอีเมลตอบรับใช่ไหม",
      Answered: "ตอบรับ",
      FormalInterview: "กำหนดวันเเละเวลาสัมภาษณ์",
      InterviewDate: "วันสัมภาษณ์ (ไม่บังคับ)",
      InterviewTime: "เวลา (ไม่บังคับ)",
      IncludeLine: "แนบลิงก์ไลน์สำหรับติดต่อ",
      OpenLine: "เปิดเพื่อแนบลิงก์ไลน์ไปกับอีเมลตอบรับ",
      Linkline: "ลิงก์ไลน์",

      statusMap: {
        accepted: "ตอบรับ",
        rejected: "ไม่ตอบรับ",
        pending: "รอดำเนินการ"
      }

    },
  }), []);

  const [language, setLanguage] = useState(
    localStorage.getItem("language") || "th"
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, filterPosition, statusFilter]);

  useEffect(() => {
    if (detailRef.current) {
      detailRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      detailRef.current.focus();
    }
  }, [expandedRow]);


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


  useEffect(() => {
    const fetchInterns = async () => {
      try {

        const res = await axios.get(
          `${API_URL}/api/internship-applicants`,
          {
            headers: getAuthHeader(),
          }
        );

        setInterns(
          res.data.map(i => ({
            ...i,
            status: (() => {
              if (!i.status) return "pending";
              if (i.status === "ตอบรับ" || i.status === "accepted") return "accepted";
              if (i.status === "ไม่ตอบรับ" || i.status === "rejected") return "rejected";
              return "pending";
            })()
          }))
        );



      } catch (err) {
        console.error("Error loading interns:", err);
      }
    };
    fetchInterns();
  }, [API_URL]);

  const updateStatus = async (id, newStatus) => {
    try {
      await axios.put(
        `${API_URL}/api/internship-applicants/${id}`,
        { status: newStatus },
        {
          headers: getAuthHeader(),
        }
      );

      setInterns(prev =>
        prev.map(i =>
          i.id === id ? { ...i, status: newStatus } : i
        )
      );

    } catch (err) {
      console.error("Update error:", err);
    }
  };

  const toggleSelect = (id) => {
    setSelectedToDelete(prev =>
      prev.includes(id)
        ? prev.filter(x => x !== id)
        : [...prev, id]
    );
  };

  const deleteSelected = async () => {
    if (selectedToDelete.length === 0) {
      return;
    }

    const confirmResult = await Swal.fire({
      title: language === "th" ? "ยืนยันการลบ" : "Confirm delete",
      text:
        language === "th"
          ? "คุณต้องการซ่อนผู้สมัครที่เลือกใช่ไหม (ข้อมูลยังอยู่ในฐานข้อมูล)"
          : "Do you want to hide selected applicants? (Data will remain in the database)",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: language === "th" ? "ใช่, ซ่อนเลย" : "Yes, hide",
      cancelButtonText: language === "th" ? "ยกเลิก" : "Cancel",
    });

    if (!confirmResult.isConfirmed) return;

    try {
      await Promise.all(
        selectedToDelete.map((id) =>
          axios.put(
            `${API_URL}/api/internship-applicants/${id}/soft-delete`,
            {},
            { headers: getAuthHeader() }
          )
        )
      );

      setInterns((prev) => prev.filter((i) => !selectedToDelete.includes(i.id)));
      setSelectedToDelete([]);

      Swal.fire({
        icon: "success",
        title: language === "th" ? "ซ่อนสำเร็จ" : "Hidden",
        text:
          language === "th"
            ? "ผู้สมัครที่เลือกถูกซ่อนแล้ว (ข้อมูลยังอยู่ในฐานข้อมูล)"
            : "Selected applicants have been hidden.",
      });
    } catch (err) {
      console.error("Soft delete failed:", err);
      Swal.fire({
        icon: "error",
        title: language === "th" ? "ผิดพลาด" : "Error",
        text:
          language === "th"
            ? "ไม่สามารถซ่อนผู้สมัครได้"
            : "Unable to hide applicants.",
      });
    }
  };


  const restoreAll = async () => {
    try {
      const confirmResult = await Swal.fire({
        title: language === "th" ? "คืนค่าทั้งหมด?" : "Restore all?",
        text:
          language === "th"
            ? "คุณต้องการคืนค่าผู้สมัครที่เคยถูกซ่อนทั้งหมดใช่ไหม"
            : "Do you want to restore all hidden applicants?",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: language === "th" ? "ใช่, คืนค่า" : "Yes, restore",
        cancelButtonText: language === "th" ? "ยกเลิก" : "Cancel",
      });

      if (!confirmResult.isConfirmed) return;

      await axios.post(
        `${API_URL}/api/internship-applicants/restore-all`,
        {},
        { headers: getAuthHeader() }
      );

      window.location.reload();
    } catch (err) {
      console.error("Restore all failed:", err);
      Swal.fire({
        icon: "error",
        title: language === "th" ? "ผิดพลาด" : "Error",
        text:
          language === "th"
            ? "ไม่สามารถคืนค่าผู้สมัครได้"
            : "Unable to restore applicants.",
      });
    }
  };


  const handleAccept = (intern) => {
    Swal.fire({
      title: STR[language].titlchoose,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: `📤 ${STR[language].Answered}`,
      cancelButtonText: STR[language].cancelRejected,
    }).then((result) => {
      if (result.isConfirmed) {

        sendAutoAccept(intern);
      }
    });
  };

  const FIXED_LINE_LINK = "https://line.me/ti/p/0s_FNA8x-7";
  const sendAutoAccept = async (intern) => {
    const { value: formValues } = await Swal.fire({
      title: STR[language].FormalInterview,
      html: `
      <div style="display:flex;flex-direction:column;gap:10px;text-align:left">

        <label for="swal-interview-date">📅 ${STR[language].InterviewDate}</label>
        <input id="swal-interview-date" type="date" class="swal2-input" />

        <label for="swal-interview-time">⏰ ${STR[language].InterviewTime}</label>
        <input id="swal-interview-time" type="time" class="swal2-input" />

        <div class="intern-line-toggle-row">
          <div class="intern-line-toggle-text">
            <div class="intern-line-toggle-title">
              💬 ${STR[language].IncludeLine}
            </div>
            <div class="intern-line-toggle-subtitle">
              ${STR[language].OpenLine}
            </div>
          </div>

          <label class="intern-line-toggle">
            <input type="checkbox" id="swal-line-toggle" checked />
            <span class="intern-line-toggle-slider"></span>
          </label>
        </div>

        <label for="swal-line-link" class="intern-line-link-label">${STR[language].Linkline}</label>
        <input
          id="swal-line-link"
          class="swal2-input intern-line-link-input"
          value="${FIXED_LINE_LINK}"
          readonly
        />
      </div>
    `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: `📤${STR[language].Answered}`,
      cancelButtonText: `📤${STR[language].cancelRejected}`,

      didOpen: () => {
        const toggle = document.getElementById("swal-line-toggle");
        const linkInput = document.getElementById("swal-line-link");

        if (toggle && linkInput) {
          const syncState = () => {
            // ถ้าไม่ส่งลิงก์ → ทำให้ช่องจางลงหน่อย
            linkInput.style.opacity = toggle.checked ? "1" : "0.45";
          };
          syncState();
          toggle.addEventListener("change", syncState);
        }
      },

      preConfirm: () => {
        const dateInput = document.getElementById("swal-interview-date");
        const timeInput = document.getElementById("swal-interview-time");
        const toggle = document.getElementById("swal-line-toggle");

        const interviewDate = dateInput?.value || "";
        const interviewTime = timeInput?.value || "";
        const includeLine = toggle?.checked ?? false;

        // ❗ ไม่บังคับกรอกวัน/เวลา — เก็บได้แม้จะว่าง
        return {
          interviewDate,
          interviewTime,
          includeLine,
        };
      },
    });

    if (!formValues) return; // กดยกเลิก

    try {
      Swal.fire({
        title: "กำลังส่งอีเมล...",
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });

      await axios.post(
        `${API_URL}/api/internship-applicants/${intern.id}/send-accept-email`,
        {
          interviewDate: formValues.interviewDate,
          interviewTime: formValues.interviewTime,
          // ✅ ถ้า toggle เปิด → ส่งลิงก์, ถ้าปิด → ส่งค่าว่าง
          lineLink: formValues.includeLine ? FIXED_LINE_LINK : "",
        },
        { headers: getAuthHeader() }
      );

      await updateStatus(intern.id, "accepted");

      Swal.fire("ส่งสำเร็จ", "ส่งอีเมลตอบรับเรียบร้อยแล้ว", "success");
    } catch (err) {
      console.error(err);
      Swal.fire("ผิดพลาด", "ส่งอีเมลไม่สำเร็จ", "error");
    }
  };




  const handleReject = async (intern) => {
    Swal.fire({
      title: STR[language].titlehandreject,
      text: `${STR[language].texthandreject} ${intern.name} ${intern.surname}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: STR[language].confirmRejected,
      cancelButtonText: STR[language].cancelRejected,
      confirmButtonColor: "#d33",
    }).then(async (result) => {

      if (result.isConfirmed) {
        try {
          await axios.post(
            `${API_URL}/api/internship-applicants/${intern.id}/send-reject-email`,
            {},
            { headers: getAuthHeader() }
          );

          await updateStatus(intern.id, "rejected");

          Swal.fire(
            "Sent!",
            "Rejection email has been sent successfully.",
            "success"
          );
        } catch (err) {
          console.error("Reject email failed:", err);
          Swal.fire("Error", "Failed to send rejection email.", "error");
        }
      }
    });
  };


  const isImage = (filename) => {
    return /\.(jpg|jpeg|png|gif)$/i.test(filename);
  };


  const openSecureFile = async (fileUrl, mimeType, isImageFile = false) => {
    try {
      const fileName = fileUrl.split("/").pop();

      const res = await axios.get(
        `${API_URL}/secure-file/${fileName}`,
        {
          responseType: "blob",
          headers: getAuthHeader(),
        }
      );

      const blob = new Blob(
        [res.data],
        { type: mimeType || res.headers["content-type"] || "application/octet-stream" }
      );

      const url = URL.createObjectURL(blob);

      if (isImageFile) {
        setImagePreview(url);
      } else {
        window.open(url, "_blank");
      }
    } catch (err) {
      console.error("Open secure file failed:", err);
    }
  };

  


  const formatDateThai = (dateString) => {
    const months = [
      "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน",
      "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม",
      "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
    ];

    const date = new Date(dateString);
    const d = date.getDate();
    const m = date.getMonth();
    const y = date.getFullYear();

    return `${d} ${months[m]} ${y}`;
  };

  const filteredInterns = useMemo(() => {
    const result = interns.filter((i) => {
      const matchSearch =
        i.name.toLowerCase().includes(search.toLowerCase()) ||
        i.email.toLowerCase().includes(search.toLowerCase());

      const matchPos =
        filterPosition === "all" || i.position === filterPosition;

      const matchStatus =
        statusFilter === "all" || i.status === statusFilter;

      return matchSearch && matchPos && matchStatus;
    });

    const statusOrder = { pending: 1, accepted: 2, rejected: 3 };

    return result.sort((a, b) => {
      return statusOrder[a.status] - statusOrder[b.status];
    });

  }, [interns, search, filterPosition, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredInterns.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const pagedInterns = filteredInterns.slice(startIndex, startIndex + itemsPerPage);

  const total = filteredInterns.length;
  const acceptedCount = filteredInterns.filter(i => i.status === "accepted").length;
  const rejectedCount = filteredInterns.filter(i => i.status === "rejected").length;
  const pendingCount = filteredInterns.filter(i => i.status === "pending").length;


  const positionData = [
    { name: "IT Support", value: filteredInterns.filter(i => i.position === "IT Support").length },
    { name: "Software Developer", value: filteredInterns.filter(i => i.position === "Software Developer").length },
    { name: "Data Engineering", value: filteredInterns.filter(i => i.position === "Data Engineering").length },
    { name: "Accountant", value: filteredInterns.filter(i => i.position === "Accountant").length },
  ];

  const statusData = [
    { name: STR[language].accepted, value: acceptedCount, color: "#00C49F" },
    { name: STR[language].rejected, value: rejectedCount, color: "#FF4D4D" },
    { name: STR[language].pending, value: pendingCount, color: "#FFBB28" },
  ];


  return (
    <div className="container-fluid py-4 dashboard-container intern-dashboard">
      <h1 className="dashboard-title mb-4">🎓 {STR[language].title}</h1>

      {/* การ์ดสรุป */}
      <div className="row g-3 mb-4">
        <div className="col-md-3 col-sm-6">
          <div className="card shadow-sm text-center p-3">
            <h6 className="text-muted">{STR[language].totalapplicants}</h6>
            <h3 className="text-primary fw-bold">{total}</h3>
          </div>
        </div>
        <div className="col-md-3 col-sm-6">
          <div className="card shadow-sm text-center p-3">
            <h6 className="text-muted">{STR[language].accepted}</h6>
            <h3 className="text-success fw-bold">{acceptedCount}</h3>
          </div>
        </div>
        <div className="col-md-3 col-sm-6">
          <div className="card shadow-sm text-center p-3">
            <h6 className="text-muted">{STR[language].rejected}</h6>
            <h3 className="text-danger fw-bold">{rejectedCount}</h3>
          </div>
        </div>
        <div className="col-md-3 col-sm-6">
          <div className="card shadow-sm text-center p-3">
            <h6 className="text-muted">{STR[language].pending}</h6>
            <h3 className="text-warning fw-bold">{pendingCount}</h3>
          </div>
        </div>
      </div>

      {/* กราฟ */}
      <div className="row g-4 mb-4 align-items-stretch">
        <div className="col-lg-6 col-md-12">
          <div className="card shadow-sm p-3 h-100">
            <h5 className="text-center mb-3">{STR[language].applicantsPosition}</h5>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={positionData} barCategoryGap="40%">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12 }}
                  interval={0}
                  height={60}
                />
                <YAxis allowDecimals={false} interval={0} tickCount={6} />
                <Tooltip />
                <Bar dataKey="value" fill="#4285F4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-lg-6 col-md-12">
          <div className="card shadow-sm p-3 h-100">
            <h5 className="text-center mb-3">{STR[language].ApplicationStatus}</h5>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={statusData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={35}
                  outerRadius={70}
                  paddingAngle={2}
                  labelLine={{
                    stroke: "var(--text-color)",
                    strokeWidth: 1.5,
                  }}
                  label={({ name, value, percent }) => {
                    if (value === 0) return null;
                    return `${name} - ${(percent * 100).toFixed(1)}%`;
                  }}

                >
                  {statusData.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>

                <Tooltip
                  contentStyle={{
                    background: "var(--card-bg)",
                    color: "var(--text-color)",
                    borderRadius: "7px",
                  }}
                  itemStyle={{ color: "var(--text-color)" }}
                />

                <Legend
                  iconType="circle"
                  verticalAlign="bottom"
                  height={36}
                  wrapperStyle={{
                    color: "var(--text-color)",
                    fontSize: "14px"
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="card p-3 shadow-sm mb-4">
        <h5 className="mb-3">🔍 {STR[language].searchintern}</h5>
        <div className="row g-3 align-items-center">
          <div className="col-md-5">
            <input
              type="text"
              className="form-control"
              style={{ margin: "auto 0", padding: "4px" }}
              placeholder={STR[language].placeholderfind}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="col-md-3">
            <select
              className="form-select"
              value={filterPosition}
              onChange={(e) => setFilterPosition(e.target.value)}
            >
              <option value="all">{STR[language].all}</option>
              <option value="IT Support">IT Support</option>
              <option value="Software Developer">Software Developer</option>
              <option value="Data Engineering">Data Engineering</option>
              <option value="Accountant">Accountant</option>
            </select>
          </div>
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ width: "180px" }}
          >
            <option value="all">{STR[language].all}</option>
            <option value="accepted">{STR[language].accepted}</option>
            <option value="rejected">{STR[language].rejected}</option>
            <option value="pending">{STR[language].pending}</option>
          </select>

          <div className="col-md-2">
            <button
              className="btn btn-secondary w-100"
              onClick={() => {
                setSearch("");

                setFilterPosition("all");
                setStatusFilter("all");
                setCurrentPage(1);
              }}
            >
              {STR[language].clearfilters}
            </button>
          </div>
        </div>
      </div>


      {/* ตารางข้อมูล */}
      <div className="card shadow-sm p-3">
        <h5 className="mb-3">
          {STR[language].applicantsList} ({filteredInterns.length})
        </h5>
        <div className="d-flex gap-2 mb-3">

          <button
            className="btn btn-danger"
            onClick={deleteSelected}
            disabled={selectedToDelete.length === 0}
          >
            🗑️ {STR[language].deleteselect} ({selectedToDelete.length})
          </button>

          <button
            className="btn btn-secondary"
            onClick={restoreAll}

          >
            ♻️ {STR[language].resetAll}
          </button>


        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle intern-table">
            <thead>
              <tr>
                <th className="intern-select-col"></th>
                <th>{STR[language].name}</th>
                <th>{STR[language].email}</th>
                <th>{STR[language].position}</th>
                <th>{STR[language].status}</th>
                <th>{STR[language].actions}</th>
              </tr>
            </thead>

            <tbody>
              {filteredInterns.length ? (
                pagedInterns.map((i) => (
                  <React.Fragment key={i.id}>
                    <tr
                      key={i.id}
                      className={selectedToDelete.includes(i.id) ? "intern-select-row-active" : ""}
                    >
                      <td className="intern-select-col">
                        <button
                          type="button"
                          className={
                            "intern-select-dot" +
                            (selectedToDelete.includes(i.id) ? " intern-select-dot--active" : "")
                          }
                          onClick={() => toggleSelect(i.id)}
                          aria-pressed={selectedToDelete.includes(i.id)}
                        />
                      </td>

                      <td className="name-col">{i.name} {i.surname}</td>
                      <td className="email-col">
                        <a
                          className="intern-email-link"
                          href={`https://mail.google.com/mail/u/0/#search/${encodeURIComponent(i.email)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span className="intern-email-icon">✉</span>
                          <span className="intern-email-text">{i.email}</span>
                        </a>
                      </td>
                      <td className="position-col">{i.position}</td>
                      <td>
                        <span
                          style={{
                            fontWeight: 500,
                            color:
                              i.status === "accepted"
                                ? "green"
                                : i.status === "rejected"
                                  ? "red"
                                  : "#b1912c"
                          }}
                        >
                          {displayStatus(i.status, language, STR)}
                        </span>
                      </td>

                      <td>
                        <div className="status-buttons">
                          {/* ปุ่มตอบรับ */}
                          <button
                            className={
                              "status-btn accept" +
                              (i.status === "accepted" ? " status-selected-accept" : "")
                            }
                            onClick={() => handleAccept(i)}
                            disabled={i.status !== "pending"}  // ✅ ถ้าไม่ใช่ pending ให้กดไม่ได้
                          >
                            ✔ {STR[language].accepted}
                          </button>

                          {/* ปุ่มไม่ตอบรับ */}
                          <button
                            className={
                              "status-btn reject" +
                              (i.status === "rejected" ? " status-selected-reject" : "")
                            }
                            onClick={() => handleReject(i)}
                            disabled={i.status !== "pending"}  // ✅ กดได้เฉพาะตอน pending
                          >
                            ✘ {STR[language].rejected}
                          </button>

                          {/* ปุ่มรายละเอียด – ใช้ได้ตลอด */}
                          <button
                            className="status-btn detail"
                            onClick={() =>
                              setExpandedRow(expandedRow === i.id ? null : i.id)
                            }

                          >

                            🔍 {STR[language].detail}
                          </button>


                        </div>
                      </td>


                    </tr>
                    {expandedRow === i.id && (
                      <tr className="expanded-row">
                        <td colSpan="6">
                          <div
                            className="inline-card-container clean"
                            ref={detailRef}
                            tabIndex={-1}
                          >
                            {/* 2 COLUMN LAYOUT */}
                            <div className="two-col-layout">
                              {/* LEFT SIDE */}
                              <div className="left-col">
                                <div className="item-block">
                                  <label>{STR[language].name}</label>
                                  <p className="name-value">
                                    {i.name} {i.surname}
                                  </p>
                                </div>

                                <div className="item-block">
                                  <label>{STR[language].email}</label>
                                  <p>{i.email}</p>
                                </div>

                                <div className="item-block">
                                  <label>{STR[language].phone}</label>
                                  <p>{i.phone}</p>
                                </div>

                                <div className="item-block">
                                  <label>{STR[language].position}</label>
                                  <p>{i.position}</p>
                                </div>
                              </div>

                              {/* RIGHT SIDE */}
                              <div className="right-col">
                                <div className="item-block">
                                  <label>{STR[language].startDate}</label>
                                  <p>{formatDateThai(i.start_date)}</p>
                                </div>

                                <div className="item-block">
                                  <label>{STR[language].endDate}</label>
                                  <p>{formatDateThai(i.finish_date)}</p>
                                </div>

                                <div className="item-block">
                                  <label>{STR[language].education}</label>
                                  <p>{i.education}</p>
                                </div>

                                <div className="item-block">
                                  <label>{STR[language].description}</label>
                                  <p>{i.description || "-"}</p>
                                </div>
                              </div>
                            </div>

                            {/* FILES SECTION (FULL WIDTH) */}
                            {i.extraFiles?.length > 0 && (
                              <div className="item-block full">
                                <label>{STR[language].description}</label>
                                {i.extraFiles.map((f, idx) => (
                                  <div key={idx} className="file-preview-box clean">
                                    <div className="file-info">
                                      <span>📄</span>
                                      <span>{f.originalName}</span>
                                    </div>
                                    <button
                                      className="file-open-btn"
                                      onClick={() =>
                                        openSecureFile(
                                          f.url,
                                          f.mimeType,
                                          f.mimeType.startsWith("image/")
                                        )
                                      }
                                    >
                                      🔍 {STR[language].openFile}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* RESUME */}
                            <div className="item-block full">
                              <label>{STR[language].resumelabee}</label>
                              <div className="file-preview-box clean">
                                <div className="file-info">
                                  <span>📄</span>
                                  <span>{i.resume_file}</span>
                                </div>
                                <button
                                  className="file-open-btn"
                                  onClick={() =>
                                    openSecureFile(`${API_URL}/secure-file/${i.resume_file}`, null, isImage(i.resume_file))
                                  }
                                >
                                  🔍 {STR[language].openFile}
                                </button>
                              </div>
                            </div>

                            {/* TRANSCRIPT */}
                            <div className="item-block full">
                              <label>{STR[language].transcriptlabel}</label>
                              <div className="file-preview-box clean">
                                <div className="file-info">
                                  <span>📄</span>
                                  <span>{i.transcript_file}</span>
                                </div>
                                <button
                                  className="file-open-btn"
                                  onClick={() =>
                                    openSecureFile(`${API_URL}/secure-file/${i.transcript_file}`, null, false)
                                  }
                                >
                                  🔍 {STR[language].openFile}
                                </button>
                              </div>
                            </div>

                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>))
              ) : (
                <tr>
                  <td colSpan="6" className="text-center text-muted">
                    {STR[language].noData} 🔍
                  </td>
                </tr>

              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && (
          <div className="d-flex justify-content-end mt-3">
            <nav>
              <ul className="pagination pagination-sm mb-0">
                {/* ปุ่มก่อนหน้า */}
                <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
                  <button
                    className="page-link"
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(prev - 1, 1))
                    }
                  >
                    ◀
                  </button>
                </li>

                {/* เลขหน้า */}
                {Array.from({ length: totalPages }, (_, idx) => (
                  <li
                    key={idx}
                    className={`page-item ${currentPage === idx + 1 ? "active" : ""}`}
                  >
                    <button
                      className="page-link"
                      onClick={() => setCurrentPage(idx + 1)}
                    >
                      {idx + 1}
                    </button>
                  </li>
                ))}

                {/* ปุ่มถัดไป */}
                <li
                  className={`page-item ${currentPage === totalPages ? "disabled" : ""
                    }`}
                >
                  <button
                    className="page-link"
                    onClick={() =>
                      setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                    }
                  >
                    ▶
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        )}
      </div>


      {/* IMAGE PREVIEW MODAL (อันเดียวพอ ไม่ซ้ำ) */}
      {imagePreview && (
        <div className="modal-overlay" onClick={() => setImagePreview(null)}>
          <div
            className="image-preview-box"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={imagePreview} alt="preview" className="preview-image" />

          </div>
        </div>
      )}

    </div>
  );
}

export default InternDashboard;
