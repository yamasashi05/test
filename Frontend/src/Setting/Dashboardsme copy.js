import NavbarWithSidebar from "../Finance/NavbarWithSidebar";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import PChart from "../Components/PieChart";
import Graph from "../Components/DashboardGraph";

function DashboardTeamManager() {
  const pieData1 = [
    { name: "PEAK Product AS-01", value: 252577.57 },
    { name: "PEAK Product AS-02", value: 116982.24 },
    { name: "Finspire GX-01", value: 32677.57 },
    { name: "อื่น ๆ", value: 32346.73 },
  ];
  const pieData2 = [
    { name: "ลูกค้าช่องทางออนไลน์ 1", value: 366228.97 },
    { name: "บริษัท สังคมสุขภาพ จำกัด", value: 39196.26 },
    { name: "บริษัท สรรพสินค้าเซ็นทรัล", value: 29158.88 },
  ];
  const pieData3 = [{ name: "PEAK Product AS-01", value: 434584.11 }];

  const pieColors1 = ["#3dd9e3", "#aaf2fa", "#bdf7fa", "#bdbdbd"];
  const pieColors2 = ["#3d5be3", "#8f91ffff", "#bdc1faff", "#bdbdbd"];
  const pieColors3 = ["#fcff46ff", "#f5fc98ff", "#efffc2ff", "#bdbdbd"];

  return (
    <>
      <NavbarWithSidebar />
      <div
        style={{ padding: "32px", background: "#f5f6fa", minHeight: "100vh" }}
      >
        <div
          style={{
            display: "flex",
            gap: 32,
            alignItems: "flex-start",
            marginTop: 100,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <Graph />
          </div>
          <div
            style={{
              flex: "0 0 420px",
              background: "#fff",
              borderRadius: 12,
              boxShadow: "0 2px 8px #eee",
              padding: 24,
            }}
          >
            <h2 style={{ color: "#3a3a3a", marginBottom: 24 }}>เอกสารที่ออก</h2>
            <div style={{ display: "flex", gap: 16, marginBottom: 24 }}>
              <select
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  fontSize: 16,
                }}
              >
                <option>ใบเสนอราคา</option>
                <option>ใบแจ้งหนี้</option>
                <option>ใบเสร็จรับเงิน</option>
                <option>ใบกำกับภาษี</option>
              </select>
              <select
                style={{
                  flex: 1,
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  fontSize: 16,
                }}
              >
                <option>เดือนนี้</option>
                <option>เดือนที่แล้ว</option>
                <option>ปีนี้</option>
              </select>
            </div>
            <div style={{ overflowY: "auto", maxHeight: 340 }}>
              {[
                { label: "ใบเสนอราคาที่ออก", help: true },
                { label: "รอลูกค้าตอบรับ", help: true },
                { label: "ลูกค้ายอมรับแล้ว", help: true },
                { label: "ออกเอกสารต่อบางส่วน", help: true },
                { label: "ออกเอกสารต่อครบแล้ว", help: true },
                { label: "พ้นกำหนด", help: true },
              ].map((item, idx) => (
                <div key={idx} style={{ marginBottom: 24, marginRight: 16 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: 16,
                      color: "#222",
                    }}
                  >
                    <span>
                      {item.label}{" "}
                      {item.help && (
                        <span
                          style={{
                            color: "#bdbdbd",
                            marginLeft: 4,
                            cursor: "pointer",
                          }}
                        >
                          ?
                        </span>
                      )}
                    </span>
                    <span style={{ fontWeight: 600, fontSize: 18 }}>
                      0.00{" "}
                      <span style={{ fontSize: 14, color: "#888" }}>บาท</span>
                    </span>
                  </div>
                  <div
                    style={{
                      height: 6,
                      background: "#e5e7eb",
                      borderRadius: 3,
                      margin: "8px 0",
                    }}
                  ></div>
                  <div style={{ color: "#888", fontSize: 15 }}>0 รายการ</div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div>
          <h2 style={{ color: "#3a3a3a", marginBottom: 8, marginTop: 50 }}>
            กราฟแสดงข้อมูล
          </h2>
          <PChart />
        </div>
      </div>
    </>
  );
}

export default DashboardTeamManager;