import { useState, useMemo, useEffect, useRef } from "react";
import axios from "axios";
import Swal from "sweetalert2";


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
  
  const [deletedIds, setDeletedIds] = useState([]);
  const [selectedToDelete, setSelectedToDelete] = useState([]);
  const [imagePreview, setImagePreview] = useState(null);
  const [expandedRow, setExpandedRow] = useState(null);


  const getAuthHeader = () => {
    const token = localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const API_URL = process.env.REACT_APP_INTERNS_API_URL || "http://192.168.0.135:4000";
  console.log("API_URL:", API_URL);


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

        console.log("Interns loaded:", res.data);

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

  const deleteSelected = () => {

    const updated = [...deletedIds, ...selectedToDelete];


    localStorage.setItem("deletedInterns", JSON.stringify(updated));


    setDeletedIds(updated);


    setInterns(prev => prev.filter(i => !selectedToDelete.includes(i.id)));


    setSelectedToDelete([]);
  };

  const restoreAll = () => {
    localStorage.removeItem("deletedInterns");
    setDeletedIds([]);

    window.location.reload();
  };
  const handleAccept = (intern) => {
    Swal.fire({
      title: "เลือกวิธีส่งอีเมลตอบรับ",
      icon: "question",
      showCancelButton: true,
      showDenyButton: true,
      confirmButtonText: "📧 ส่งผ่าน Gmail (พิมพ์เอง)",
      denyButtonText: "🤖 ส่งโดยระบบอัตโนมัติ",
      cancelButtonText: "ยกเลิก"
    }).then((result) => {
      if (result.isConfirmed) {
        sendViaGmail(intern);
      } else if (result.isDenied) {
        sendAutoAccept(intern);
      }
    });
  };

  // ส่งอีเมลผ่าน Gmail โดยเปิดหน้าต่างร่างอีเมล
  // ส่งอีเมลผ่าน Gmail โดยเปิดหน้าต่างร่างอีเมล
  const sendViaGmail = async (intern) => {
    const subject = "Internship Acceptance Confirmation";

    const interviewDate = formatDateThai(intern.interview_date);
    const interviewTime = intern.interview_time || "10:00 AM";

    const body = `
=======================================
🎓 INTERNSHIP ACCEPTANCE CONFIRMATION
=======================================

Dear ${intern.name} ${intern.surname},

We are pleased to inform you that you have been **accepted** for the internship position:

**Position:** ${intern.position}  
**Start Date:** ${formatDateThai(intern.start_date)}

Please review the details below.

---------------------------------------
📞 INTERVIEW APPOINTMENT
---------------------------------------
You are invited to attend an interview as part of the onboarding process.

• **Interview Date:** ${interviewDate}  
• **Interview Time:** ${interviewTime}  
• **Location:** Ladprao 48, Bangkok  
• **Contact Person:** Noppamas (HR)

Please arrive 10–15 minutes before the scheduled time.

---------------------------------------
📌 INTERNSHIP DETAILS
---------------------------------------
• **Location:** Ladprao 48, Bangkok  
• **Internship Period:** January – December 2025  
• **Working Hours:** 08:30 AM – 05:30 PM  

🗓️ **Work Schedule**  
• January – May → Monday to Saturday  
• June – December →  
   • Week 1–2: Monday to Saturday  
   • Week 3–4: Monday to Friday  

---------------------------------------
💰 COMPENSATION
---------------------------------------
• **Daily Allowance:** 250 THB  
  (includes performance bonus, subject to conditions)

*Bonus is granted only when there is no absence, lateness, or leave during the month.*

---------------------------------------
👕 DRESS CODE
---------------------------------------
• Collared shirts and formal pants/skirts  
• No jeans, no open-toe sandals  
• Bring indoor slippers  
• Bring a reusable insulated water bottle  

---------------------------------------
📚 PRE-INTERNSHIP PREPARATION
---------------------------------------
Please study the following topics before starting:

1. Backend fundamentals  
2. API usage (ESP OCR service)  
3. Database design  
4. Middleware, authentication, validation  

---------------------------------------
📄 ADDITIONAL NOTE
---------------------------------------
The official company certification letter was sent via the automatic email.  
If you need the file again, please contact HR.

Let us know if you have any questions.

Best regards,  
**Noppamas**

`;

    window.open(
      `https://mail.google.com/mail/?view=cm&fs=1&to=${intern.email}` +
      `&su=${encodeURIComponent(subject)}` +
      `&body=${encodeURIComponent(body)}`,
      "_blank"
    );

    await updateStatus(intern.id, "accepted");

    Swal.fire("Success", "Status updated to accepted", "success");
  };

  const sendAutoAccept = async (intern) => {
    try {
      await axios.post(
        `${API_URL}/api/internship-applicants/${intern.id}/send-accept-email`,
        {},
        { headers: getAuthHeader() }
      );

      await updateStatus(intern.id, "accepted");

      Swal.fire("ส่งสำเร็จ", "ส่งอีเมลตอบรับจากระบบแล้ว", "success");
    } catch (err) {
      console.error(err);
      Swal.fire("ผิดพลาด", "ส่งอีเมลไม่สำเร็จ", "error");
    }
  };

  const handleReject = async (intern) => {
    Swal.fire({
      title: "Are you sure?",
      text: `Do you want to send a rejection email to ${intern.name} ${intern.surname}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, send rejection",
      cancelButtonText: "Cancel",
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


  const [search, setSearch] = useState("");
  const [filterPosition, setFilterPosition] = useState("ทั้งหมด");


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
    return interns.filter((i) => {
      const matchSearch =
        i.name.toLowerCase().includes(search.toLowerCase()) ||
        i.email.toLowerCase().includes(search.toLowerCase());
      const matchPos =
        filterPosition === "ทั้งหมด" || i.position === filterPosition;
      return matchSearch && matchPos;
    });
  }, [interns, search, filterPosition]);

  // summary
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
          <div className="col-md-6">
            <input
              type="text"
              className="form-control"
              style={{ margin: "auto 0", padding: "5.5px" }}
              placeholder={STR[language].placeholderfind}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="col-md-4">
            <select
              className="form-select"
              value={filterPosition}
              onChange={(e) => setFilterPosition(e.target.value)}
            >
              <option>{STR[language].all}</option>
              <option>IT Support</option>
              <option>Software Developer</option>
              <option>Data Engineering</option>
              <option>Accountant</option>

            </select>
          </div>

          <div className="col-md-2">
            <button
              className="btn btn-secondary w-100"
              onClick={() => {
                setSearch("");
                setFilterPosition("ทั้งหมด");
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
            disabled={deletedIds.length === 0}
          >
            ♻️ {STR[language].resetAll}
          </button>

        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead>
              <tr>
                <th></th>
                <th>{STR[language].name}</th>
                <th>{STR[language].email}</th>
                <th>{STR[language].position}</th>
                <th>{STR[language].status}</th>
                <th>{STR[language].actions}</th>
              </tr>
            </thead>

            <tbody>
              {filteredInterns.length ? (
                filteredInterns.map((i) => (<>
                  <tr key={i.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedToDelete.includes(i.id)}
                        onChange={() => toggleSelect(i.id)}
                      />
                    </td>
                    <td>{i.name} {i.surname}</td>
                    <td>{i.email}</td>
                    <td>{i.position}</td>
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

                        <button
                          className="status-btn accept"
                          onClick={() => handleAccept(i)}
                        >
                          ✔ {STR[language].accepted}
                        </button>

                        <button
                          className="status-btn reject"
                          onClick={() => handleReject(i)}
                        >
                          ✘ {STR[language].rejected}
                        </button>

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
                        <div className="inline-card-container clean">

                          {/* 2 COLUMN LAYOUT */}
                          <div className="two-col-layout">

                            {/* LEFT SIDE */}
                            <div className="left-col">
                              <div className="item-block">
                                <label>{STR[language].name}</label>
                                <p className="name-value">{i.name} {i.surname}</p>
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
                            <label>Resume</label>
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
                            <label>Transcript</label>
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



                </>
                ))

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
