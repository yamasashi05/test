import React, { useEffect, useState, useMemo } from "react";
import axios from "axios";
import { Table, Form, Button, Spinner, Row, Col, Card } from "react-bootstrap";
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
  CartesianGrid,
  Legend,
  Line,
} from "recharts";
import { FaSearch } from "react-icons/fa";
import Swal from "sweetalert2";
import io from "socket.io-client";
import "./BugTracking.css"

export default function BugTracking() {
  const [bugs, setBugs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [socket, setSocket] = useState(null);
  const [bugReportData, setBugReportData] = useState([]);
  // 🔹 state สำหรับ filter
  const [filters, setFilters] = useState({
    q: "",
    status: "",
    progress: "",
    start: "",
    end: "",
  });

  const fetchBugReportDate = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/bugtracking/bugreportdate`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setBugReportData(res.data || []);
    } catch (err) {
      console.error("Error fetching bug report date:", err);
    }
  };

  const fetchBugs = async () => {
  setLoading(true);
  try {
    const params = { limit: 50 }; // ✅ เพิ่ม limit เริ่มต้นไว้เลย

    // ✅ เพิ่ม filter ที่มีค่าเข้าไปด้วย
    Object.entries(filters).forEach(([key, val]) => {
      if (val) params[key] = val;
    });

    const token = localStorage.getItem("token");
    const res = await axios.get(
      `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs`,
      {
        params, //  ส่ง params ทั้งหมด
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );
    console.log(res)
    setBugs(res.data);
  } catch (err) {
    console.error("Error loading bugs:", err);
  } finally {
    setLoading(false);
  }
};

  // เริ่มเชื่อมต่อ socket เมื่อหน้าโหลด
  useEffect(() => {
    const token = localStorage.getItem("token");

    const s = io(process.env.REACT_APP_API_URL, {
      auth: { token }, //  ส่ง JWT ให้ backend ตรวจสอบ
      transports: ["websocket"], // ลด delay
    });

    setSocket(s);

    s.on("connect", () => {
      console.log("✅ Socket connected:");
    });

    // ฟัง event จาก backend เมื่อมีบั๊กใหม่หรืออัปเดต
    s.on("bugUpdated", () => {
      console.log("🔁 Bugs updated!");
      fetchBugs(); // โหลดข้อมูลใหม่อัตโนมัติ
    });

    return () => {
      s.disconnect();
    };
  }, []);

  useEffect(() => {
    fetchBugReportDate();
    fetchBugs();
  }, []);

  //  handle เปลี่ยนค่าฟิลเตอร์
  const handleChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  };

  //  ค้นหาเมื่อกดปุ่ม
  const handleSearch = () => {
    fetchBugs();
  };

  const handleCancelBug = async (bugId) => {
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user"));
  const userId = user?.id;
  const username = user?.username || "ไม่ทราบชื่อผู้ใช้";

  // ยืนยันก่อนยกเลิก
  Swal.fire({
    title: "ยืนยันการยกเลิกงาน?",
    text: "คุณแน่ใจหรือไม่ว่าต้องการยกเลิกงานนี้",
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#3085d6",
    cancelButtonColor: "#d33",
    confirmButtonText: "ยืนยัน",
    cancelButtonText: "ยกเลิก",
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        const res = await axios.patch(
          `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs/${bugId}`,
          {
            progress: "cancel",
            updated_by_name: username, // ส่งชื่อคนยกเลิกไป backend
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        // ✅ แจ้งเตือนหลังอัปเดตสำเร็จ
        Swal.fire({
          icon: "warning",
          title: "🚫 ยกเลิกงานสำเร็จ",
          text: `งานถูกยกเลิกโดย ${username}`,
          timer: 1800,
          showConfirmButton: false,
        });

        //  โหลดข้อมูลใหม่หลังยกเลิก
        fetchBugs();
      } catch (err) {
        console.error("Error canceling bug:", err);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด!",
          text: "ไม่สามารถเปลี่ยนสถานะได้",
          confirmButtonColor: "#3085d6",
          confirmButtonText: "ตกลง",
        });
      }
    }
  });
};



  const handleAcceptBug = async (bugId) => {
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user"));
  const userId = user?.id;
  const username = user?.username || "ไม่ทราบชื่อผู้ใช้";

  Swal.fire({
    title: "ยืนยันรับงาน?",
    text: "คุณแน่ใจหรือไม่ว่าต้องการรับงานนี้",
    icon: "question",
    showCancelButton: true,
    confirmButtonColor: "#3085d6",
    cancelButtonColor: "#d33",
    confirmButtonText: "รับงาน",
    cancelButtonText: "ยกเลิก",
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        await axios.patch(
          `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs/${bugId}`,
          {
            progress: "in_progress",
            user_id: userId,
            updated_by_name: username,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        Swal.fire({
          icon: "success",
          title: "🎯 รับงานสำเร็จ!",
          text: `คุณ (${username}) รับงานนี้แล้ว`,
          timer: 1800,
          showConfirmButton: false,
        });

        fetchBugs();
      } catch (err) {
        console.error("Error updating bug:", err);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด!",
          text: "ไม่สามารถอัปเดตสถานะได้",
        });
      }
    }
  });
};

// ✅ เสร็จสิ้นงาน
const handleCompleteBug = async (bugId) => {
  const token = localStorage.getItem("token");
  const user = JSON.parse(localStorage.getItem("user"));
  const userId = user?.id;
  const username = user?.username || "ไม่ทราบชื่อผู้ใช้";

  Swal.fire({
    title: "ยืนยันเสร็จสิ้นงาน?",
    text: "คุณต้องการเปลี่ยนสถานะเป็นเสร็จสิ้นหรือไม่",
    icon: "question",
    showCancelButton: true,
    confirmButtonColor: "#28a745",
    cancelButtonColor: "#d33",
    confirmButtonText: "เสร็จสิ้น",
    cancelButtonText: "ยกเลิก",
  }).then(async (result) => {
    if (result.isConfirmed) {
      try {
        await axios.patch(
          `${process.env.REACT_APP_API_URL}/api/bug-tracking/bugs/${bugId}`,
          {
            progress: "done",
            user_id: userId,
            updated_by_name: username,
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        Swal.fire({
          icon: "success",
          title: "✅ งานเสร็จสิ้น!",
          text: `ดำเนินการโดย ${username}`,
          timer: 1800,
          showConfirmButton: false,
        });

        fetchBugs();
      } catch (err) {
        console.error("Error marking bug done:", err);
        Swal.fire({
          icon: "error",
          title: "เกิดข้อผิดพลาด!",
          text: "ไม่สามารถเปลี่ยนสถานะได้",
        });
      }
    }
  });
};

  //  เตรียมข้อมูลสำหรับกราฟ
  const chartData = useMemo(() => {
    const counts = {
      open: 0,
      in_progress: 0,
      done: 0,
      cancel: 0,
    };
    bugs.forEach((b) => {
      if (counts[b.progress] !== undefined) {
        counts[b.progress]++;
      }
    });
    return [
      { name: "รอรับงาน", value: counts.open },
      { name: "กำลังทำ", value: counts.in_progress },
      { name: "เสร็จสิ้น", value: counts.done },
      { name: "ยกเลิก", value: counts.cancel },
    ];
  }, [bugs]);

  const COLORS = ["#2f2cffff", "#faad14", "#52c41a", "#ff4d4f"];

  return (
    <div className="container py-4">
      <h2 className="text-center mb-4">📋 ระบบติดตามบั๊ก</h2>

      {/* 🔹 ฟอร์มค้นหา */}
      <Form className="mb-3">
        <Row className="g-2 align-items-end">
          <Col md={3}>
            <Form.Group>
              <Form.Label>คำค้นหา</Form.Label>
              <Form.Control
                name="q"
                value={filters.q}
                onChange={handleChange}
                placeholder="เช่น API ล่ม, error 500"
              />
            </Form.Group>
          </Col>
          <Col md={2}>
            <Form.Group>
              <Form.Label>สถานะ</Form.Label>
              <Form.Select
                name="status"
                value={filters.status}
                onChange={handleChange}
              >
                <option value="">ทั้งหมด</option>
                <option value="manual">Manual</option>
                <option value="auto">Auto</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={2}>
            <Form.Group>
              <Form.Label>Progress</Form.Label>
              <Form.Select
                name="progress"
                value={filters.progress}
                onChange={handleChange}
              >
                <option value="">ทั้งหมด</option>
                <option value="open">รอรับงาน</option>
                <option value="in_progress">กำลังดำเนินการ</option>
                <option value="done">เสร็จสิ้น</option>
                <option value="cancel">ยกเลิก</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={2}>
            <Form.Group>
              <Form.Label>เริ่มวันที่</Form.Label>
              <Form.Control
                type="date"
                name="start"
                value={filters.start}
                onChange={handleChange}
              />
            </Form.Group>
          </Col>
          <Col md={2}>
            <Form.Group>
              <Form.Label>ถึงวันที่</Form.Label>
              <Form.Control
                type="date"
                name="end"
                value={filters.end}
                onChange={handleChange}
              />
            </Form.Group>
          </Col>
          <Col md={1}>
            <Button variant="primary" className="w-100" onClick={handleSearch}>
              <FaSearch />
            </Button>
          </Col>
        </Row>
      </Form>

      {/* 🔹 กราฟสถานะบั๊ก */}
      <Row className="mb-4">
  <Col md={6}>
    <Card className="shadow-sm h-100">
      <Card.Body>
        <h5 className="text-center mb-3">📊 สถานะของบั๊ก</h5>
        <div style={{ width: "100%", height: 300 }}>
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
              <XAxis dataKey="name" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="value" barSize={60}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
                <LabelList dataKey="value" position="top" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card.Body>
    </Card>
  </Col>

  <Col md={6}>
    <Card className="shadow-sm h-100">
      <Card.Body>
        <h5 className="text-center mb-3">📈 แนวโน้มบั๊กเปิด/ปิดรายวัน</h5>
        <div style={{ width: "100%", height: 300 }}>
          <ResponsiveContainer>
            <LineChart data={bugReportData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="opened" stroke="#ff7300" name="เปิดบั๊กใหม่" strokeWidth={2} dot />
              <Line type="monotone" dataKey="closed" stroke="#387908" name="ปิดบั๊กแล้ว" strokeWidth={2} dot />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card.Body>
    </Card>
  </Col>
</Row>

      {/* 🔹 ตารางแสดงผล */}
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" />
        </div>
      ) : (
        <div className="bug-table-wrapper">
  <table className="table table-striped table-bordered table-hover mb-0">
    <thead className="sticky-header">
      <tr>
        <th>ID</th>
        <th>รายละเอียด</th>
        <th>สถานะ</th>
        <th>Progress</th>
        <th>ผู้รายงาน</th>
        <th>รูป</th>
        <th>วันที่สร้าง</th>
        <th>จัดการ</th>
      </tr>
    </thead>
    <tbody>
      {bugs.map((bug, index) => (
        <tr key={bug.id}>
          <td>{index + 1}</td>
          <td>{bug.description}</td>
          <td>{bug.status}</td>
          <td>{bug.progress}</td>
          <td>{bug.created_by_name || "-"}</td>
          <td>{bug.image_count || 0}</td>
          <td>{new Date(bug.created_at).toLocaleString()}</td>
          <td>
            {bug.progress === "open" && (
                <Button
                  size="sm"
                  variant="outline-primary"
                  onClick={() => handleAcceptBug(bug.id)}
                >
                  รับงาน
                </Button>
              )}
              {bug.progress === "in_progress" && (
                <>
                  <Button
                    size="sm"
                    variant="outline-success"
                    className="me-2"
                    onClick={() => handleCompleteBug(bug.id)}
                  >
                    เสร็จสิ้น
                  </Button>
                  <Button
                    size="sm"
                    variant="outline-danger"
                    onClick={() => handleCancelBug(bug.id)}
                  >
                    ยกเลิก
                  </Button>
                </>
              )}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
</div>

      )}
    </div>
  );
}
