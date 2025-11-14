import { useState, useMemo, useEffect } from "react";
import axios from "axios";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, ResponsiveContainer,
} from "recharts";
import "bootstrap/dist/css/bootstrap.min.css";
import "./InternDashboard.css";


const API_URL = process.env.REACT_APP_API_URL;


const getAuthHeader = () => {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

function InternDashboard() {

  const [interns, setInterns] = useState([]);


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
            status: i.status || "รอดำเนินการ"
          }))
        );

      
      } catch (err) {
        console.error("Error loading interns:", err);
      }
    };
    fetchInterns();
  }, []);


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


  const [search, setSearch] = useState("");
  const [filterPosition, setFilterPosition] = useState("ทั้งหมด");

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

  // ค่าต่าง ๆ บน Dashboard
  const total = filteredInterns.length;
  const accepted = filteredInterns.filter(i => i.status === "ตอบรับ").length;
  const rejected = filteredInterns.filter(i => i.status === "ไม่ตอบรับ").length;
  const pending = filteredInterns.filter(i => i.status === "รอดำเนินการ").length;

  const positionData = [
    { name: "IT Support", value: filteredInterns.filter(i => i.position === "IT Support").length },
    { name: "Software Developer", value: filteredInterns.filter(i => i.position === "Software Developer").length },
    { name: "Data Engineering", value: filteredInterns.filter(i => i.position === "Data Engineering").length },
    { name: "Accountant", value: filteredInterns.filter(i => i.position === "Accountant").length },
  ];

  const statusData = [
    { name: "ตอบรับ", value: accepted, color: "#00C49F" },
    { name: "ไม่ตอบรับ", value: rejected, color: "#FF4D4D" },
    { name: "รอดำเนินการ", value: pending, color: "#FFBB28" },
  ];

  return (
    <div className="container-fluid py-4 dashboard-container">
      <h1 className="dashboard-title mb-4">🎓 แดชบอร์ดนักศึกษาฝึกงาน</h1>

      {/* การ์ดสรุป */}
      <div className="row g-3 mb-4">
        <div className="col-md-3 col-sm-6">
          <div className="card shadow-sm text-center p-3">
            <h6 className="text-muted">จำนวนผู้สมัครทั้งหมด</h6>
            <h3 className="text-primary fw-bold">{total}</h3>
          </div>
        </div>
        <div className="col-md-3 col-sm-6">
          <div className="card shadow-sm text-center p-3">
            <h6 className="text-muted">ตอบรับแล้ว</h6>
            <h3 className="text-success fw-bold">{accepted}</h3>
          </div>
        </div>
        <div className="col-md-3 col-sm-6">
          <div className="card shadow-sm text-center p-3">
            <h6 className="text-muted">ไม่ตอบรับ</h6>
            <h3 className="text-danger fw-bold">{rejected}</h3>
          </div>
        </div>
        <div className="col-md-3 col-sm-6">
          <div className="card shadow-sm text-center p-3">
            <h6 className="text-muted">รอดำเนินการ</h6>
            <h3 className="text-warning fw-bold">{pending}</h3>
          </div>
        </div>
      </div>

      {/* กราฟ */}
      <div className="row g-4 mb-4 align-items-stretch">
        <div className="col-lg-6 col-md-12">
          <div className="card shadow-sm p-3 h-100">
            <h5 className="text-center mb-3">จำนวนผู้สมัครแต่ละตำแหน่ง</h5>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={positionData} barCategoryGap="40%">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name"
                  tick={{ fontSize: 12 }}
                  interval={0}
                  height={60} />
                <YAxis allowDecimals={false} interval={0} tickCount={6} />
                <Tooltip />
                <Bar dataKey="value" fill="#4285F4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-lg-6 col-md-12">
          <div className="card shadow-sm p-3 h-100">
            <h5 className="text-center mb-3">สถานะการสมัคร</h5>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={statusData} dataKey="value" cx="50%" cy="50%" outerRadius={70} label>
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="card p-3 shadow-sm mb-4">
        <h5 className="mb-3">🔍 ค้นหาข้อมูลนักศึกษาฝึกงาน</h5>
        <div className="row g-3 align-items-center">
          <div className="col-md-6">
            <input
              type="text"
              className="form-control"
              style={{
                margin: "auto 0",
                padding: "5.5px"
              }}
              placeholder="พิมพ์ชื่อหรืออีเมลเพื่อค้นหา..."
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
              <option>ทั้งหมด</option>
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
              รีเซ็ต
            </button>
          </div>
        </div>
      </div>

      {/* ตารางข้อมูล */}
      <div className="card shadow-sm p-3">
        <h5 className="mb-3">รายชื่อผู้สมัคร ({filteredInterns.length})</h5>
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead className="table-light">
              <tr>
                <th>ชื่อ</th>
                <th>อีเมล</th>
                <th>ตำแหน่ง</th>
                <th>สถานะ</th>
                <th>จัดการ</th>
              </tr>
            </thead>

            <tbody>
              {filteredInterns.length ? (
                filteredInterns.map((i) => (
                  <tr key={i.id}>
                    <td>{i.name} {i.surname}</td>
                    <td>{i.email}</td>
                    <td>{i.position}</td>
                    <td>
                      <span
                        style={{
                          fontWeight: 600,
                          color:
                            i.status === "ตอบรับ"
                              ? "green"
                              : i.status === "ไม่ตอบรับ"
                                ? "red"
                                : "#b1912c"
                        }}
                      >
                        {i.status}
                      </span>
                    </td>
                    <td>
                      <div className="status-buttons">

                        <button
                          className="status-btn accept"
                          onClick={() => updateStatus(i.id, "ตอบรับ")}
                          disabled={i.status === "ตอบรับ"}   // กดไม่ได้ถ้าตอบรับแล้ว
                        >
                          ✔ ตอบรับ
                        </button>

                        <button
                          className="status-btn reject"
                          onClick={() => updateStatus(i.id, "ไม่ตอบรับ")}
                          disabled={i.status === "ไม่ตอบรับ"} // กดไม่ได้ถ้าปฏิเสธแล้ว
                        >
                          ✘ ไม่ตอบรับ
                        </button>

                      </div>
                    </td>

                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="text-center text-muted">
                    ไม่พบข้อมูลที่ตรงกับเงื่อนไข 🔍
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}

export default InternDashboard;
