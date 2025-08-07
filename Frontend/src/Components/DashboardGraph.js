import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

const data = [
  { month: "ม.ค. 25", paid: 524595, waiting: 0, due: 0 },
  { month: "ก.พ. 25", paid: 83200, waiting: 0, due: 0 },
  { month: "มี.ค. 25", paid: 0, waiting: 234165, due: 0 },
  { month: "เม.ย. 25", paid: 0, waiting: 0, due: 207230 },
  { month: "พ.ค. 25", paid: 0, waiting: 0, due: 0 },
  { month: "มิ.ย. 25", paid: 0, waiting: 0, due: 0 },
  { month: "ก.ค. 25", paid: 0, waiting: 0, due: 0 },
  { month: "ส.ค. 25", paid: 0, waiting: 0, due: 0 },
  { month: "ก.ย. 25", paid: 0, waiting: 0, due: 0 },
  { month: "ต.ค. 25", paid: 0, waiting: 0, due: 0 },
  { month: "พ.ย. 25", paid: 0, waiting: 0, due: 0 },
  { month: "ธ.ค. 25", paid: 0, waiting: 0, due: 0 },
];

function DashboardGraph() {
  return (
    <div
      style={{
        width: "100%",
        background: "#fff",
        borderRadius: 16,
        boxShadow: "0 2px 8px #eee",
        padding: 32,
        minWidth: 0,
      }}
    >
      <div style={{ width: "100%", height: 400 }}>
        <select
                style={{
                  flex: 1,
                  padding: "0px 12px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  fontSize: 16,
                }}
              >
                <option>รายเดือน</option>
                <option>รายวัน</option>
              </select>
              
              <select
                style={{
                  marginLeft: 16,
                  flex: 1,
                  padding: "0px 12px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  fontSize: 16,
                }}
              >
                <option>2025</option>
                <option>2024</option>
                <option>2023</option>
              </select>
        <ResponsiveContainer>
          <BarChart
            data={data}
            margin={{ top: 20, right: 30, left: 0, bottom: 50 }}
          >
            <XAxis dataKey="month" />
            <Tooltip formatter={(value) => value.toLocaleString()} />
            <Legend
              formatter={(value) => {
                if (value === "paid") return "รับชำระแล้ว";
                if (value === "waiting") return "รอรับชำระ";
                if (value === "due") return "พ้นกำหนดชำระ";
                return value;
              }}
            />
            <Bar dataKey="paid" fill="#3ddad7a6" name="รับชำระแล้ว" />
            <Bar dataKey="waiting" fill="#7be2ffa6" name="รอรับชำระ" />
            <Bar dataKey="due" fill="#bfc2d9" name="พ้นกำหนดชำระ" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 2,
        }}
      >
        <div>
          <div>ใบแจ้งหนี้รวมปี 2025</div>
          <div style={{ fontWeight: "bold", fontSize: 20 }}>524,595.00 บาท</div>
        </div>
        <div>
          <div>รับชำระแล้วปี 2025</div>
          <div style={{ color: "#2ecc40", fontWeight: "bold", fontSize: 20 }}>
            83,200.00 บาท
          </div>
        </div>
        <div>
          <div>รอรับชำระ: 4 รายการ</div>
          <div style={{ color: "#0074d9", fontWeight: "bold", fontSize: 20 }}>
            234,165.00 บาท
          </div>
        </div>
        <div>
          <div>พ้นกำหนด 2 รายการ</div>
          <div style={{ color: "#ff4136", fontWeight: "bold", fontSize: 20 }}>
            207,230.00 บาท
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardGraph;
