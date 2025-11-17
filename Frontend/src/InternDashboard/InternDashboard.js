import { useState, useMemo, useEffect } from "react";
import axios from "axios";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer, Legend
} from "recharts";

import "bootstrap/dist/css/bootstrap.min.css";
import "./InternDashboard.css";

function displayStatus(status) {
  switch (status) {
    case "accepted": return "ตอบรับ";
    case "rejected": return "ไม่ตอบรับ";
    case "pending":
    default: return "รอดำเนินการ";
  }
}

function InternDashboard() {

  const [interns, setInterns] = useState([]);
  const [selectedIntern, setSelectedIntern] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [deletedIds, setDeletedIds] = useState([]);
  const [selectedToDelete, setSelectedToDelete] = useState([]);
  const [imagePreview, setImagePreview] = useState(null);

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
      accepted: "Accepted",
      rejected: "Rejected",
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

  const sendEmail = (intern) => {
    const email = intern.email;
    const subject = encodeURIComponent("แจ้งผลการสมัครฝึกงาน");
    const body = encodeURIComponent(
      `สวัสดีคุณ ${intern.name} ${intern.surname}

ขอบคุณที่สนใจสำหรับการสมัครฝึกงานกับบริษัทของเรา
ทางทีมงานได้รับใบสมัครของคุณเรียบร้อยแล้ว

เราจะติดต่อกลับโดยเร็วที่สุดครับ/ค่ะ

ขอแสดงความนับถือ
ฝ่ายบุคคล`
    );

    window.open(
      `https://mail.google.com/mail/?view=cm&fs=1&to=${email}&su=${subject}&body=${body}`,
      "_blank"
    );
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
                filteredInterns.map((i) => (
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
                        {displayStatus(i.status)}
                      </span>
                    </td>

                    <td>
                      <div className="status-buttons">

                        <button
                          className="status-btn accept"
                          onClick={() => updateStatus(i.id, "accepted")}
                          disabled={i.status === "accepted"}
                        >
                          ✔ {STR[language].accepted}
                        </button>

                        <button
                          className="status-btn reject"
                          onClick={() => updateStatus(i.id, "rejected")}
                          disabled={i.status === "rejected"}
                        >
                          ✘ {STR[language].rejected}
                        </button>

                        <button
                          className="status-btn detail"
                          onClick={() => {
                            setSelectedIntern(i);
                            setShowModal(true);
                          }}
                        >
                          🔍 {STR[language].detail}
                        </button>


                      </div>
                    </td>

                  </tr>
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

      {/* ========== MODAL : รายละเอียดผู้สมัคร ========== */}
      {showModal && selectedIntern && (
        <div className="preview-modal">
          <div className="preview-box">

            <h3>{STR[language].applicantsDetail}</h3>

            <p><b>{STR[language].name} :</b> {selectedIntern.name} {selectedIntern.surname}</p>
            <p><b>{STR[language].email} :</b> {selectedIntern.email}</p>
            <p><b>{STR[language].phone} :</b> {selectedIntern.phone}</p>
            <p><b>{STR[language].position} :</b> {selectedIntern.position}</p>
            <p><b>{STR[language].startDate} :</b> {formatDateThai(selectedIntern.start_date)}</p>
            <p><b>{STR[language].endDate} :</b> {formatDateThai(selectedIntern.finish_date)}</p>
            <p><b>{STR[language].education} :</b> {selectedIntern.education}</p>
            <p><b>{STR[language].description} :</b> {selectedIntern.description || "-"}</p>

            {selectedIntern.extraFiles && selectedIntern.extraFiles.length > 0 && (
              <>
                <h5 className="mt-3">ไฟล์ในรายละเอียดเพิ่มเติม:</h5>

                {selectedIntern.extraFiles.map((f, index) => (
                  <div key={index} className="file-preview-box">

                    <div className="file-info">
                      <span className="file-icon">📄</span>
                      <span className="file-name">{f.originalName}</span>
                    </div>

                    {f.mimeType.startsWith("image/") ? (
                      <button
                        className="file-open-btn"
                        onClick={() => openSecureFile(f.url, f.mimeType, true)}
                      >
                        🔍 เปิดรูป
                      </button>
                    ) : (
                      <button
                        className="file-open-btn"
                        onClick={() => openSecureFile(f.url, f.mimeType, false)}
                      >
                        🔍 เปิดไฟล์
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}

            <hr />

            {/* Resume */}
            <div className="file-preview-box">
              <div className="file-info">
                <span className="file-icon">📄</span>
                <span className="file-name">{selectedIntern.resume_file}</span>
              </div>

              {isImage(selectedIntern.resume_file || "") ? (
                // ถ้าเป็นรูป → โหลดด้วย axios + header แล้ว preview ใน modal
                <button
                  className="file-open-btn"
                  onClick={async () => {
                    try {
                      const res = await axios.get(
                        `${API_URL}/secure-file/${selectedIntern.resume_file}`,
                        {
                          responseType: "blob",
                          headers: getAuthHeader(), // << ส่ง token ใน header
                        }
                      );

                      const blob = new Blob(
                        [res.data],
                        { type: res.headers["content-type"] || "image/*" }
                      );
                      const url = URL.createObjectURL(blob);
                      setImagePreview(url);
                    } catch (err) {
                      console.error("Open resume image failed:", err);
                    }
                  }}
                >
                  🔍 {STR[language].openFile}
                </button>
              ) : (
                // ถ้าไม่ใช่รูป → โหลดด้วย axios + header แล้วเปิดหน้าใหม่
                <button
                  className="file-open-btn"
                  onClick={async () => {
                    try {
                      const res = await axios.get(
                        `${API_URL}/secure-file/${selectedIntern.resume_file}`,
                        {
                          responseType: "blob",
                          headers: getAuthHeader(),
                        }
                      );

                      const blob = new Blob(
                        [res.data],
                        { type: res.headers["content-type"] || "application/octet-stream" }
                      );
                      const url = URL.createObjectURL(blob);
                      window.open(url, "_blank");
                    } catch (err) {
                      console.error("Open resume file failed:", err);
                    }
                  }}
                >
                  🔍 {STR[language].openFile}
                </button>
              )}
            </div>


            {/* Transcript */}
            <div className="file-preview-box">
              <div className="file-info">
                <span className="file-icon">📄</span>
                <span className="file-name">{selectedIntern.transcript_file}</span>
              </div>

              <button
                className="file-open-btn"
                onClick={async () => {
                  try {
                    const res = await axios.get(
                      `${API_URL}/secure-file/${selectedIntern.transcript_file}`,
                      {
                        responseType: "blob",
                        headers: getAuthHeader(),
                      }
                    );

                    // เปิดไฟล์ในแท็บใหม่
                    const fileURL = URL.createObjectURL(res.data);
                    window.open(fileURL, "_blank");
                  } catch (err) {
                    console.error("Open transcript failed:", err);
                  }
                }}
              >
                🔍 {STR[language].openFile}
              </button>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: "20px",
              }}
            >
              <button
                className="status-btn reject"
                onClick={() => setShowModal(false)}
              >
                {STR[language].closes}
              </button>

              <button
                className="email-btn"
                onClick={() => sendEmail(selectedIntern)}
              >
                📧 {STR[language].sendmail}
              </button>

            </div>



          </div>
        </div>
      )}

      {/* IMAGE PREVIEW MODAL (อันเดียวพอ ไม่ซ้ำ) */}
      {imagePreview && (
        <div className="modal-overlay" onClick={() => setImagePreview(null)}>
          <div
            className="image-preview-box"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={imagePreview} alt="preview" className="preview-image" />
            <button
              className="modal-close"
              onClick={() => setImagePreview(null)}
            >
              {STR[language].closes}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

export default InternDashboard;
