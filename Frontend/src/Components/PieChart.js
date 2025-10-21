// PChart.js
import React, { useMemo } from "react";
import PropTypes from "prop-types";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import "./PieChart.css";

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
        <div className="pchart-card pchart-card--loading" style={{ width: "100%", maxWidth: cardWidth }}>
          <div>กำลังโหลดข้อมูล…</div>
        </div>
      );
    }

    return (
      <div className="pchart-card" style={{ width: "100%", maxWidth: cardWidth }} aria-label={title}>
        <div className="pchart-card__header">
          <h3 className="pchart-card__title">{title}</h3>
          <span className="pchart-card__hint" title="ข้อมูลรวมตามช่วงเวลา">
            ?
          </span>
        </div>

        {showPeriodSelect && (
          <div className="pchart-card__filters">
            <select className="pchart-card__select" onChange={() => {}} value="เดือนนี้">
              <option>เดือนนี้</option>
              <option>เดือนที่แล้ว</option>
              <option>ปีนี้</option>
            </select>
          </div>
        )}

        <div className="pchart-card__content">
          <div className="pchart-card__chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={95}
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

          <div className="pchart-card__summary">
            <div className="pchart-card__total">
              <span className="pchart-card__total-label">{totalLabel}</span>
              <span className="pchart-card__total-value" title={isMoney ? `${fmtMoney(total)} บาท` : fmtInt(total)}>
                {isMoney ? fmtMoney(total) : fmtInt(total)}
                {" "}
                {isMoney && <span className="pchart-card__total-currency">บาท</span>}
              </span>
            </div>

            <div className="pchart-card__list">
              {withPct.length === 0 && <div className="pchart-card__empty">ไม่มีข้อมูล</div>}

              {withPct.map((row, idx) => (
                <div key={`${title}-row-${idx}`} className="pchart-card__list-item">
                  <div className="pchart-card__list-label" title={row.name}>
                    <span className="pchart-card__dot" style={{ background: colors[idx % colors.length] }} />
                    <span className="pchart-card__name">{row.name}</span>
                  </div>
                  <div className="pchart-card__list-value" title={`${row.percent.toFixed(1)}%`}>
                    {isMoney ? fmtMoney(row.value) : fmtInt(row.value)}
                    {isMoney && <span className="pchart-card__currency">บาท</span>}
                    <span className="pchart-card__percent">({row.percent.toFixed(1)}%)</span>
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
      <div className="pchart pchart--loading">
        {["ขายอะไรดีที่สุด", "ขายใครได้มากที่สุด", "รายได้อะไรมากที่สุด"].map((t) => (
          <div key={t} className="pchart-card pchart-card--loading" style={{ width: "100%", maxWidth: cardWidth }}>
            <div>กำลังโหลด {t}…</div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="pchart">
      <div className="pchart__row">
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
