import React, { useMemo, useState } from "react";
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

// Default mock data (monthly, Thai month label + 2-digit year)
const defaultData = [
  { month: "ม.ค. 25", paid: 524595, waiting: 0, due: 0 },
  { month: "ก.พ. 25", paid: 83200, waiting: 0, due: 0 },
  { month: "มี.ค. 25", paid: 0, waiting: 234165, due: 0 },
  { month: "เม.ย. 25", paid: 434165, waiting: 234165, due: 207230 },
  { month: "พ.ค. 25", paid: 234165, waiting: 0, due: 0 },
  { month: "มิ.ย. 25", paid: 234165, waiting: 0, due: 0 },
  { month: "ก.ค. 25", paid: 234165, waiting: 0, due: 0 },
  { month: "ส.ค. 25", paid: 234165, waiting: 0, due: 0 },
  { month: "ก.ย. 25", paid: 234165, waiting: 0, due: 0 },
  { month: "ต.ค. 25", paid: 234165, waiting: 0, due: 0 },
  { month: "พ.ย. 25", paid: 234165, waiting: 0, due: 0 },
  { month: "ธ.ค. 25", paid: 234165, waiting: 0, due: 0 },
];

// Helpers
const parseYearFromLabel = (label) => {
  // Expect last 2 digits represent year (e.g., "25" -> 2025)
  if (!label) return undefined;
  const match = String(label).match(/(\d{2})\s*$/);
  if (!match) return undefined;
  const twoDigits = parseInt(match[1], 10);
  return twoDigits >= 70 ? 1900 + twoDigits : 2000 + twoDigits; // support 1970-2069
};

const formatBaht = (num) => {
  if (num == null || isNaN(num)) return "-";
  return `${Number(num).toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} บาท`;
};

/**
 * DashboardGraph
 * Props (optional):
 * - data: Array<{ month: string, paid: number, waiting: number, due: number }>
 * - initialPeriod: 'monthly' | 'daily'
 * - initialYear: number
 * - onFiltersChange?: ({ period, year }) => void
 */
function DashboardGraph({
  data = defaultData,
  initialPeriod = "monthly",
  initialYear,
  onFiltersChange,
}) {
  // Derive years from labels
  const availableYears = useMemo(() => {
    const years = new Set();
    data.forEach((d) => {
      const y = parseYearFromLabel(d.month);
      if (y) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [data]);

  const currentYear = new Date().getFullYear();
  const [period, setPeriod] = useState(initialPeriod);
  const [year, setYear] = useState(
    initialYear ?? (availableYears.length ? availableYears[0] : currentYear)
  );

  // Filter data by year if possible
  const filteredData = useMemo(() => {
    const withYear = data.map((d) => ({ ...d, _year: parseYearFromLabel(d.month) }));
    const rows = withYear.filter((d) => !d._year || d._year === year);
    // If period === 'daily', this is a placeholder: use same rows.
    // Hook: replace with per-day data when available.
    return rows;
  }, [data, year]);

  // Totals
  const totals = useMemo(() => {
    const paid = filteredData.reduce((s, r) => s + (r.paid || 0), 0);
    const waiting = filteredData.reduce((s, r) => s + (r.waiting || 0), 0);
    const due = filteredData.reduce((s, r) => s + (r.due || 0), 0);
    const invoice = paid + waiting + due;
    return { paid, waiting, due, invoice };
  }, [filteredData]);

  const handleChange = (next) => {
    const nextState = { period, year, ...next };
    if (onFiltersChange) onFiltersChange(nextState);
  };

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
      <div style={{ width: "100%", height: 420 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 16,
            flexWrap: "wrap",
          }}
        >
          <label style={{ fontSize: 14, color: "#6b7280" }}>ช่วงเวลา</label>
          <select
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value);
              handleChange({ period: e.target.value });
            }}
            style={{
              padding: "6px 12px",
              borderRadius: 6,
              border: "1px solid #d1d5db",
              fontSize: 14,
              background: "#fff",
            }}
          >
            <option value="monthly">รายเดือน</option>
            <option value="daily">รายวัน</option>
          </select>

          <label style={{ fontSize: 14, color: "#6b7280", marginLeft: 8 }}>
            ปี
          </label>
          <select
            value={year}
            onChange={(e) => {
              const nextYear = Number(e.target.value);
              setYear(nextYear);
              handleChange({ year: nextYear });
            }}
            style={{
              padding: "6px 12px",
              borderRadius: 6,
              border: "1px solid #d1d5db",
              fontSize: 14,
              background: "#fff",
            }}
          >
            {(availableYears.length ? availableYears : [year]).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <ResponsiveContainer>
          <BarChart
            data={filteredData}
            margin={{ top: 12, right: 24, left: 8, bottom: 48 }}
          >
            <XAxis dataKey="month" tickLine={false} axisLine={false} />
            
            <Tooltip
              formatter={(value) =>
                Number(value).toLocaleString("th-TH", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })
              }
              labelFormatter={(label) => `เดือน ${label}`}
            />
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

        {filteredData.length === 0 && (
          <div style={{ marginTop: 12, color: "#6b7280", fontSize: 14 }}>
            ไม่มีข้อมูลสำหรับปี {year}
          </div>)
        }
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 2,
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div>ใบแจ้งหนี้รวมปี {year}</div>
          <div style={{ fontWeight: "bold", fontSize: 20 }}>{formatBaht(totals.invoice)}</div>
        </div>
        <div>
          <div>รับชำระแล้วปี {year}</div>
          <div style={{ color: "#2ecc40", fontWeight: "bold", fontSize: 20 }}>{formatBaht(totals.paid)}</div>
        </div>
        <div>
          <div>รอรับชำระ: 4 รายการ</div>
          <div style={{ color: "#0074d9", fontWeight: "bold", fontSize: 20 }}>{formatBaht(totals.waiting)}</div>
        </div>
        <div>
          <div>พ้นกำหนด 2 รายการ</div>
          <div style={{ color: "#ff4136", fontWeight: "bold", fontSize: 20 }}>{formatBaht(totals.due)}</div>
        </div>
      </div>
    </div>
  );
}

export default DashboardGraph;
