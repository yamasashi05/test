import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

// Small helpers for formatting and styles
const formatBaht = (num) =>
  typeof num === "number"
    ? `${num.toLocaleString("th-TH", { maximumFractionDigits: 2 })} บาท`
    : "-";

const percentOf = (value, total) => (total > 0 ? (value / total) * 100 : 0);

const cardStyle = {
  background: "#fff",
  borderRadius: 12,
  boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
  padding: 24,
  width: "100%",
  maxWidth: 500,
  minWidth: 300,
};

const headerStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 16,
};

const swatch = (color) => ({
  width: 12,
  height: 12,
  borderRadius: 6,
  background: color,
  display: "inline-block",
  marginRight: 8,
});

function SummaryList({ data, colors }) {
  const total = data.reduce((sum, d) => sum + (d.value || 0), 0);
  return (
    <div style={{ flex: 1, textAlign: "right" }}>
      <div>
        <span style={{ color: "#222", fontWeight: 300, fontSize: 20 }}>ยอดรวม</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", marginBottom: 12 }}>
        <span style={{ fontWeight: 600, color: "#222", fontSize: 22 }}>{formatBaht(total)}</span>
      </div>
      {data.map((item, idx) => {
        const pct = percentOf(item.value, total);
        return (
          <div key={item.name} style={{ marginBottom: 8 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
              <span style={swatch(colors[idx % colors.length])} />
              <span style={{ fontWeight: 500, color: "#222" }}>
                {formatBaht(item.value)}
              </span>
            </div>
            <div style={{ color: "#666", fontSize: 12 }}>• {item.name} • {pct.toFixed(1)}%</div>
          </div>
        );
      })}
    </div>
  );
}

function DashboardCard({ title, data, colors }) {
  return (
    <div style={cardStyle}>
      <div style={headerStyle}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <h2 style={{ color: "#3a3a3a", margin: 0, fontSize: 18, fontWeight: 600 }}>{title}</h2>
          <span title="ข้อมูลเพิ่มเติม" style={{ color: "#bdbdbd", cursor: "help", fontSize: 18 }} aria-label="help">?</span>
        </div>
        <select aria-label="ช่วงเวลา" style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #d1d5db", fontSize: 14 }}>
          <option>เดือนนี้</option>
          <option>เดือนที่แล้ว</option>
          <option>ปีนี้</option>
        </select>
      </div>

      <div style={{ display: "flex", gap: 16 }}>
        <div style={{ width: 220, height: 220, position: "relative", marginRight: 8 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={100} paddingAngle={2}>
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value, _name, props) => {
                const total = data.reduce((s, d) => s + d.value, 0);
                const pct = percentOf(value, total);
                return [formatBaht(value), `${props.payload.name} • ${pct.toFixed(1)}%`];
              }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <SummaryList data={data} colors={colors} />
      </div>
    </div>
  );
}

function DashboardTeamManager() {
  // Static demo data (can be wired to API later)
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
  const pieData3 = [
    { name: "PEAK Product AS-01", value: 434584.11 },
  ];

  // Standardized, accessible color palettes
  const pieColors1 = ["#3DD9E3", "#AAF2FA", "#BDF7FA", "#BDBDBD"];
  const pieColors2 = ["#3D5BE3", "#8F91FF", "#BDC1FA", "#BDBDBD"];
  const pieColors3 = ["#FCFF46", "#F5FC98", "#EFFFC2", "#BDBDBD"];

  const cards = [
    { title: "ขายอะไรดีที่สุด", data: pieData1, colors: pieColors1 },
    { title: "ขายใครได้มากที่สุด", data: pieData2, colors: pieColors2 },
    { title: "รายได้อะไรมากที่สุด", data: pieData3, colors: pieColors3 },
  ];

  return (
    <div style={{ padding: 32, background: "#f5f6fa", minHeight: "10vh" }}>
      <div
        style={{
          display: "flex",
          gap: 24,
          justifyContent: "center",
          alignItems: "stretch",
          flexWrap: "wrap",
          marginTop: 16,
        }}
      >
        {cards.map((c) => (
          <DashboardCard key={c.title} title={c.title} data={c.data} colors={c.colors} />
        ))}
      </div>
    </div>
  );
}

export default DashboardTeamManager;
