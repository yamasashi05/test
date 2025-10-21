// PChart.js
import React, { useMemo } from "react";
import PropTypes from "prop-types";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";


/** ===== Helper เดิม: รวม "อื่น ๆ" + เลือกคีย์ชื่อ + ฯลฯ ===== */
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
  const keys = Array.isArray(nameKeys) ? nameKeys : (nameKey ? [nameKey] : []);

  const mapped = rows
    .map((r) => {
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
        const maybe =
          r?.description ?? r?.name ?? r?.title ?? r?.product_code ?? r?.customer_name;
        if (maybe != null && String(maybe).trim() !== "") name = String(maybe);
      }
      const rawVal = r?.[valueKeyPrimary] ?? r?.[valueKeyFallback] ?? 0;
      const value = Number(rawVal);
      return { name, value: Number.isFinite(value) ? value : 0 };
    })
    .filter((d) => Number.isFinite(d.value) && d.value > 0);

  if (!mapped.length) return [];
  const sorted = mapped.sort((a, b) => b.value - a.value);
  if (sorted.length <= limit) return sorted;

  const head = sorted.slice(0, Math.max(1, limit - 1));
  const tailSum = sorted.slice(Math.max(1, limit - 1)).reduce((s, d) => s + d.value, 0);
  return [...head, { name: otherLabel, value: tailSum }];
}

const fmtMoney = (n) =>
  Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtInt = (n) => Number(n || 0).toLocaleString("th-TH");

/** ===== PChart: ปรับ “หน้าตา” ให้เหมือน code2 แต่ logic/API เดิม ===== */
function PChart({
  topProducts = [],
  topCustomers = [],
  topRevenue = [],
  limit = 5,
  loading = false,
  onSliceClick,
  cardWidth = 500,
}) {
  // สี (คงโทนเดียวกับ code2)
  const pieColors1 = ["#3dd9e3", "#aaf2fa", "#bdf7fa", "#bdbdbd"];
  const pieColors2 = ["#3d5be3", "#8f91ff", "#bdc1fa", "#bdbdbd"];
  const pieColors3 = ["#fcff46", "#f5fc98", "#efffc2", "#bdbdbd"];

  // ถ้า products มี total_revenue อย่างน้อย 1 ให้ใช้เงินแทนจำนวน
  const productsIsMoney = useMemo(
    () => Array.isArray(topProducts) && topProducts.some((p) => p?.total_revenue != null),
    [topProducts]
  );

  // map → pie data (รวม "อื่น ๆ")
  const pieDataProducts = useMemo(
    () =>
      toPieData(topProducts, {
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

  /** ===== การ์ดหน้าตาแบบ code2 (dropdown + ? + พาย 200x200 + summary ขวา) ===== */
  const Card = ({
    type,
    title,
    data,
    colors,
    totalLabel = "ยอดรวม",
    isMoney = true,
    showPeriodSelect = true, // เผื่ออยากซ่อนในอนาคต
  }) => {
    const total = useMemo(
      () => data.reduce((s, d) => s + (Number.isFinite(d.value) ? d.value : 0), 0),
      [data]
    );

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
              height: 280,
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
          height: 450,
          width: 500,
        }}
        aria-label={title}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", marginBottom: 16, minHeight: 32 }}>
          <h2 style={{ color: "#3a3a3a", margin: 0, fontSize: 20, fontWeight: 600 }}>{title}</h2>
          <span
            style={{ color: "#bdbdbd", marginLeft: 8, cursor: "pointer", fontSize: 18 }}
            title="ข้อมูลรวมตามช่วงเวลา"
          >
            ?
          </span>
        </div>

        {/* Period select (dummy UI) */}
        {showPeriodSelect && (
          <div style={{ display: "flex", gap: 16, marginBottom: 16, minHeight: 44, width: 180 }}>
            <select
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: 6,
                border: "1px solid #d1d5db",
                fontSize: 16,
                appearance: "auto",
              }}
              onChange={() => {}}
              value="เดือนนี้"
            >
              <option>เดือนนี้</option>
              <option>เดือนที่แล้ว</option>
              <option>ปีนี้</option>
            </select>
          </div>
        )}

        <div style={{ display: "flex", gap: 0 }}>
          {/* Pie 200x200 ตาม code2 */}
          <div
            style={{
              width: 200,
              height: 200,
              
              marginLeft: -35,
              marginTop: 30,
            }}
          >
            <ResponsiveContainer width="135%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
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

          {/* Summary ขวา หน้าตา + ระยะห่างแบบ code2 */}
          <div style={{ flex: 1, textAlign: "right", marginTop: -75 }}>
            <div style={{ marginTop: 8, textAlign: "right", marginTop: -45 }}>
              {/* total */}
              <div>
                <span
                  style={{
                    flex: 1,
                    color: "#222",
                    fontWeight: 300,
                    textAlign: "right",
                    fontSize: 24,
                  }}
                >
                  {totalLabel}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-end",
                }}
              >
                <span
                  style={{
                    fontWeight: 500,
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

              {/* รายการ + จุดสี + มูลค่า + % */}
              {withPct.length === 0 && <div style={{ color: "#888", fontSize: 14 }}>ไม่มีข้อมูล</div>}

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
                        maxWidth: 250,
                      }}
                    >
                      {row.name}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: -5,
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
                        marginRight: 8,
                      }}
                    />
                    <span
                      style={{ fontWeight: 500, color: "#222", textAlign: "right" }}
                      title={`${row.percent.toFixed(1)}%`}
                    >
                      {isMoney ? fmtMoney(row.value) : fmtInt(row.value)}{" "}
                      <span style={{ fontSize: 13, color: "#888" }}>{isMoney ? "บาท" : ""}</span>{" "}
                        <span style={{ fontSize: 13, color: row.percent < 0 ? "#e53935" : "#43a047" }}>
                          ({row.percent.toFixed(1)}%)
                        </span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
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