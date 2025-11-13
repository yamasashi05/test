import { useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, ResponsiveContainer,
} from "recharts";
import "bootstrap/dist/css/bootstrap.min.css";
import "./InternDashboard.css";

function InternDashboard() {
  const [interns, setInterns] = useState([
    { id: 1, name: "สมชาย ใจดี", email: "somchai@example.com", position: "IT Support", status: "รอดำเนินการ" },
    { id: 2, name: "สายฝน ฟ้าใหม่", email: "saifon@example.com", position: "Software Developer", status: "ตอบรับ" },
    { id: 3, name: "มณี มีใจ", email: "manee@example.com", position: "Data Engineering", status: "ไม่ตอบรับ" },
    { id: 4, name: "James Smith", email: "james@example.com", position: "IT Support", status: "รอดำเนินการ" },
  ]);

  // 🔹 สรุปผล
  const total = interns.length;
  const accepted = interns.filter(i => i.status === "ตอบรับ").length;
  const rejected = interns.filter(i => i.status === "ไม่ตอบรับ").length;
  const pending = interns.filter(i => i.status === "รอดำเนินการ").length;

  // 🔹 กราฟ
  const positionData = [
    { name: "IT Support", value: interns.filter(i => i.position === "IT Support").length },
    { name: "Software Developer", value: interns.filter(i => i.position === "Software Developer").length },
    { name: "Data Engineering", value: interns.filter(i => i.position === "Data Engineering").length },
  ];

  const statusData = [
    { name: "ตอบรับ", value: accepted, color: "#00C49F" },
    { name: "ไม่ตอบรับ", value: rejected, color: "#FF4D4D" },
    { name: "รอดำเนินการ", value: pending, color: "#FFBB28" },
  ];

  const handleStatusChange = (id, newStatus) => {
    setInterns(prev => prev.map(i => (i.id === id ? { ...i, status: newStatus } : i)));
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "ตอบรับ": return "#00C49F";
      case "ไม่ตอบรับ": return "#FF4D4D";
      case "รอดำเนินการ": return "#FFBB28";
      default: return "#999";
    }
  };

  return (
    <div className="container-fluid py-4 dashboard-container">
      <h1 className="dashboard-title mb-4">🎓 แดชบอร์ดนักศึกษาฝึกงาน</h1>

      {/* 🔹 การ์ดสรุป */}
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

      {/* 🔹 กราฟ */}
      <div className="row g-4 mb-4">
        <div className="col-lg-6 col-md-12">
          <div className="card shadow-sm p-3">
            <h5 className="text-center mb-3">จำนวนผู้สมัครแต่ละตำแหน่ง</h5>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={positionData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="value" fill="#4285F4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-lg-6 col-md-12">
          <div className="card shadow-sm p-3">
            <h5 className="text-center mb-3">สถานะการสมัคร</h5>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={statusData} dataKey="value" cx="50%" cy="50%" outerRadius={80} label>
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

      {/* 🔹 ตารางข้อมูล */}
      <div className="card shadow-sm p-3">
        <h5 className="mb-3">รายชื่อผู้สมัคร</h5>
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
              {interns.map((i) => (
                <tr key={i.id}>
                  <td>{i.name}</td>
                  <td>{i.email}</td>
                  <td>{i.position}</td>
                  <td>
                    <span
                      className="status-dot me-2"
                      style={{ backgroundColor: getStatusColor(i.status) }}
                    ></span>
                    {i.status}
                  </td>
                  <td>
                    <div className="d-flex gap-2 flex-wrap">
                      <button
                        className="btn btn-sm btn-outline-success"
                        onClick={() => handleStatusChange(i.id, "ตอบรับ")}
                      >
                        ตอบรับ
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => handleStatusChange(i.id, "ไม่ตอบรับ")}
                      >
                        ไม่ตอบรับ
                      </button>
                      <button
                        className="btn btn-sm btn-outline-warning text-dark"
                        onClick={() => handleStatusChange(i.id, "รอดำเนินการ")}
                      >
                        รอดำเนินการ
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default InternDashboard;
