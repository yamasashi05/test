// PChart.js
import React, { useMemo } from "react";
import PropTypes from "prop-types";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

/**
 * Helper: map + sort desc + limit + aggregate "อื่น ๆ"
 * - รองรับ nameResolver (ฟังก์ชัน), nameKeys (array), หรือ nameKey (string เดิม)
 */
function toPieData(
  rows,
  {
    nameResolver,
    nameKeys,
    nameKey,
    valueKeyPrimary,
    valueKeyFallback,
    limit = 5,
    otherLabel = "อื่น ๆ",
  }
) {
  if (!Array.isArray(rows)) return [];

  // backward compat: ถ้าส่ง nameKey เดี่ยวมา ให้แปลงเป็น nameKeys
  const keys = Array.isArray(nameKeys)
    ? nameKeys
    : (nameKey ? [nameKey] : []);

  const mapped = rows
    .map((r) => {
      // หา name ตามลำดับความสำคัญ
      let name = "ไม่ระบุ";
      if (typeof nameResolver === "function") {
        name = nameResolver(r) || "ไม่ระบุ";
      } else if (keys.length) {
        for (const k of keys) {
          const v = r?.[k];
          if (v != null && String(v).trim() !== "") {
            name = String(v);
            break;
          }
        }
      } else {
        // ไม่มีชื่อ key ระบุมาเลย ลองเดาทั่วไปที่สุด
        const maybe =
          r?.description ??
          r?.name ??
          r?.title ??
          r?.product_code ??
          r?.customer_name;
        if (maybe != null && String(maybe).trim() !== "") {
          name = String(maybe);
        }
      }

      const rawVal = r?.[valueKeyPrimary] ?? r?.[valueKeyFallback] ?? 0;
      const value = Number(rawVal);
      return { name, value: Number.isFinite(value) ? value : 0 };
    })
    .filter((d) => Number.isFinite(d.value) && d.value > 0);

  if (!mapped.length) return [];

  // sort desc
  const sorted = mapped.sort((a, b) => b.value - a.value);

  if (sorted.length <= limit) return sorted;

  // top (limit-1) + "อื่น ๆ"
  const head = sorted.slice(0, Math.max(1, limit - 1));
  const tailSum = sorted
    .slice(Math.max(1, limit - 1))
    .reduce((s, d) => s + d.value, 0);

  return [...head, { name: otherLabel, value: tailSum }];
}

const fmtMoney = (n) =>
  Number(n || 0).toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const fmtInt = (n) => Number(n || 0).toLocaleString("th-TH");

/**
 * PChart
 * - รวม "อื่น ๆ" อัตโนมัติ
 * - แสดง %
 * - รองรับ loading
 * - รองรับ drill-down ผ่าน onSliceClick(type, item)
 */
function PChart({
  topProducts = [],      // [{ product_code, description, total_qty?, total_revenue? }]
  topCustomers = [],     // [{ customer_name, total_amount }]
  topRevenue = [],       // [{ product_code, description, total_revenue }]
  limit = 5,
  loading = false,
  onSliceClick,          // function(type, {name, value, percent})
  cardWidth = 500,
}) {
  // สี (ยาวขึ้น และมีสีเทาไว้สำหรับ "อื่น ๆ")
  const pieColors1 = ["#3dd9e3", "#59e1e8", "#7fe9ee", "#aaf2fa", "#bdf7fa", "#d2fbfd", "#e6feff", "#bdbdbd"];
  const pieColors2 = ["#3d5be3", "#5a71ea", "#7b8af0", "#9aa2f5", "#b8bbfa", "#d4d6fd", "#e9ebff", "#bdbdbd"];
  const pieColors3 = ["#fcff46", "#f5fc98", "#efffc2", "#f9ffd8", "#fbffe8", "#fdfff3", "#fefff9", "#bdbdbd"];

  // products: ใช้เงินถ้ามี total_revenue อย่างน้อย 1
  const productsIsMoney = useMemo(
    () => Array.isArray(topProducts) && topProducts.some((p) => p?.total_revenue != null),
    [topProducts]
  );

  // map → pie data (รวม "อื่น ๆ")
  const pieDataProducts = useMemo(
    () =>
      toPieData(topProducts, {
        // ใช้ description ก่อน ถ้าไม่มีค่อย fallback เป็น product_code
        nameKeys: ["description", "product_code"],
        valueKeyPrimary: productsIsMoney ? "total_revenue" : "total_qty",
        valueKeyFallback: productsIsMoney ? "total_revenue" : "total_qty",
        limit,
      }),
    [topProducts, productsIsMoney, limit]
  );

  const pieDataCustomers = useMemo(
    () =>
      toPieData(topCustomers, {
        nameKeys: ["customer_name"],
        valueKeyPrimary: "total_amount",
        valueKeyFallback: "total_amount",
        limit,
      }),
    [topCustomers, limit]
  );

  const pieDataRevenue = useMemo(
    () =>
      toPieData(topRevenue, {
        nameKeys: ["description", "product_code"],
        valueKeyPrimary: "total_revenue",
        valueKeyFallback: "total_revenue",
        limit,
      }),
    [topRevenue, limit]
  );

  // ----- reusable card -----
  const Card = ({ type, title, data, colors, totalLabel = "ยอดรวม", isMoney = true }) => {
    const total = useMemo(
      () => data.reduce((s, d) => s + (Number.isFinite(d.value) ? d.value : 0), 0),
      [data]
    );

    // enrich with percent for list & clicks
    const withPct = useMemo(
      () =>
        data.map((d) => ({
          ...d,
          percent: total > 0 ? (d.value / total) * 100 : 0,
        })),
      [data, total]
    );

    if (loading) {
      return (
        <div
          style={{
            width: cardWidth,
            background: "#fff",
            borderRadius: 12,
            boxShadow: "0 2px 8px #eee",
            padding: 24,
          }}
        >
          <div
            style={{
              height: 200,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#888",
            }}
          >
            กำลังโหลดข้อมูล…
          </div>
        </div>
      );
    }

    return (
      <div
        style={{
          width: cardWidth,
          background: "#fff",
          borderRadius: 12,
          boxShadow: "0 2px 8px #eee",
          padding: 24,
        }}
        aria-label={title}
      >
        <div style={{ display: "flex", alignItems: "center", marginBottom: 16 }}>
          <h2 style={{ color: "#3a3a3a", margin: 0, fontSize: 20, fontWeight: 600 }}>{title}</h2>
        </div>

        <div style={{ display: "flex", gap: 16 }}>
          <div style={{ width: 200, height: 200, position: "relative", marginRight: 24, marginTop: 30 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={100}
                  paddingAngle={2}
                  label={false}
                  onClick={(_, idx) => {
                    if (!onSliceClick) return;
                    const row = data[idx];
                    if (!row) return;
                    const percent = total ? (row.value / total) * 100 : 0;
                    onSliceClick(type, { name: row.name, value: row.value, percent });
                  }}
                >
                  {data.map((entry, idx) => (
                    <Cell key={`${title}-cell-${idx}`} fill={colors[idx % colors.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val) =>
                    isMoney
                      ? `${Number(val).toLocaleString("th-TH", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })} บาท`
                      : `${Number(val).toLocaleString("th-TH")}`
                  }
                  labelFormatter={(label) => label}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Summary */}
          <div style={{ flex: 1, textAlign: "right", marginTop: -45 }}>
            <div>
              <span
                style={{
                  color: "#222",
                  fontWeight: 300,
                  textAlign: "right",
                  fontSize: 24,
                }}
              >
                {totalLabel}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
              <span
                style={{
                  fontWeight: 600,
                  color: "#222",
                  textAlign: "right",
                  marginBottom: 24,
                  fontSize: 24,
                  marginTop: 6,
                }}
                title={isMoney ? `${fmtMoney(total)} บาท` : fmtInt(total)}
              >
                {isMoney ? fmtMoney(total) : fmtInt(total)}{" "}
                <span style={{ fontSize: 18, color: "#888" }}>{isMoney ? "บาท" : ""}</span>
              </span>
            </div>

            {/* Empty state */}
            {withPct.length === 0 && (
              <div style={{ color: "#888", fontSize: 14 }}>ไม่มีข้อมูล</div>
            )}

            {/* Item list */}
            {withPct.map((row, idx) => (
              <div key={`${title}-row-${idx}`} style={{ marginBottom: 8 }}>
                <div title={row.name}>
                  <span
                    style={{
                      color: "#222",
                      fontWeight: 300,
                      textAlign: "right",
                      fontSize: 14,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      display: "inline-block",
                      maxWidth: 280,
                    }}
                  >
                    {row.name}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    marginBottom: 2,
                    justifyContent: "flex-end",
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 6,
                      background: colors[idx % colors.length],
                      display: "inline-block",
                      marginRight: 0,
                    }}
                  />
                  <span
                    style={{ fontWeight: 500, color: "#222", textAlign: "right" }}
                    title={`${row.percent.toFixed(1)}%`}
                  >
                    {isMoney ? fmtMoney(row.value) : fmtInt(row.value)}{" "}
                    <span style={{ fontSize: 13, color: "#888" }}>
                      {isMoney ? "บาท" : ""}
                    </span>{" "}
                    <span style={{ fontSize: 13, color: "#666" }}>
                      ({row.percent.toFixed(1)}%)
                    </span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div style={{ padding: 32, background: "#f5f6fa" }}>
        <div style={{ display: "flex", gap: 24, justifyContent: "center", flexWrap: "wrap" }}>
          {["ขายอะไรดีที่สุด", "ขายใครได้มากที่สุด", "รายได้อะไรมากที่สุด"].map((t) => (
            <div
              key={t}
              style={{
                width: cardWidth,
                background: "#fff",
                borderRadius: 12,
                boxShadow: "0 2px 8px #eee",
                padding: 24,
                height: 280,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#888",
              }}
            >
              กำลังโหลด {t}…
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "32px", background: "#f5f6fa", minHeight: "10vh" }}>
      <div
        style={{
          display: "flex",
          gap: 75,
          justifyContent: "center",
          marginTop: 32,
          flexWrap: "wrap",
        }}
      >
        <Card
          title="ขายอะไรดีที่สุด"
          type="products"
          data={pieDataProducts}
          colors={pieColors1}
          totalLabel="ยอดรวม"
          isMoney={productsIsMoney}
        />
        <Card
          title="ขายใครได้มากที่สุด"
          type="customers"
          data={pieDataCustomers}
          colors={pieColors2}
          totalLabel="ยอดรวม"
          isMoney
        />
        <Card
          title="รายได้อะไรมากที่สุด"
          type="revenue"
          data={pieDataRevenue}
          colors={pieColors3}
          totalLabel="ยอดรวม"
          isMoney
        />
      </div>
    </div>
  );
}

PChart.propTypes = {
  topProducts: PropTypes.array,
  topCustomers: PropTypes.array,
  topRevenue: PropTypes.array,
  limit: PropTypes.number,
  loading: PropTypes.bool,
  onSliceClick: PropTypes.func,
  cardWidth: PropTypes.number,
};

export default React.memo(PChart);
