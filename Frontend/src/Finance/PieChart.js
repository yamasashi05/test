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
  const keys = Array.isArray(nameKeys) ? nameKeys : nameKey ? [nameKey] : [];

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
  lang = "th",
  t = (k) => k,
  limit = 5,
  loading = false,
  onSliceClick,
  cardWidth = 500,
  wrapCharts = true,
  variant = "standalone",
  showPeriodSelect = true,
}) {
  const isDashboard = variant === "dashboard";

  const pieColors1 = ["#3dd9e3", "#aaf2fa", "#bdf7fa", "#bdbdbd"];
  const pieColors2 = ["#3d5be3", "#8f91ff", "#bdc1fa", "#bdbdbd"];
  const pieColors3 = ["#fcff46", "#f5fc98", "#efffc2", "#bdbdbd"];

  const productsIsMoney = useMemo(
    () => Array.isArray(topProducts) && topProducts.some((p) => p?.total_revenue != null),
    [topProducts]
  );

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

  const buildCardSurfaceStyle = () => ({
    width: isDashboard ? "100%" : cardWidth,
    maxWidth: isDashboard ? undefined : undefined,
    background: isDashboard ? "var(--app-surface-bg)" : "#fff",
    borderRadius: isDashboard ? 16 : 12,
    boxShadow: isDashboard ? "0 18px 34px rgba(15, 23, 42, 0.08)" : "0 2px 8px #eee",
    padding: isDashboard ? 20 : 24,
    display: "flex",
    flexDirection: "column",
    gap: 16,
    minHeight: isDashboard ? 340 : 360,
    flex: wrapCharts ? (isDashboard ? "1 1 480px" : "0 1 auto") : 1,
    minWidth: wrapCharts && isDashboard ? 460 : undefined,
  });

  const outerWrapperStyle = isDashboard
    ? { width: "100%", display: "flex", flexDirection: "column", gap: 20 }
    : { padding: 24, background: "#f5f6fa", minHeight: "10vh" };

  const innerWrapperStyle = isDashboard
    ? {
      display: "flex",
      gap: 20,
      justifyContent: "flex-start",
      flexWrap: wrapCharts ? "wrap" : "nowrap",
      alignItems: "stretch",
      overflowX: wrapCharts ? "visible" : "auto",
      paddingBottom: wrapCharts ? 0 : 16,
    }
    : {
      display: "flex",
      gap: 32,
      justifyContent: wrapCharts ? "center" : "space-between",
      marginTop: 32,
      flexWrap: wrapCharts ? "wrap" : "nowrap",
      overflowX: wrapCharts ? "visible" : "auto",
      paddingBottom: wrapCharts ? 0 : 16,
    };

  const Card = ({
    type,
    title,
    data,
    colors,
    totalLabel = "ยอดรวม",
    isMoney = true,
    showPeriod = showPeriodSelect,
  }) => {
    const currencyLabel = t ? t("baht") : (lang === "en" ? "Baht" : "บาท");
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

    const cardSurfaceStyle = buildCardSurfaceStyle();
    const titleStyle = {
      color: isDashboard ? "#1e293b" : "#3a3a3a",
      margin: 0,
      fontSize: isDashboard ? 18 : 20,
      fontWeight: 600,
    };

    const helperIconStyle = {
      color: isDashboard ? "#cbd5f5" : "#bdbdbd",
      marginLeft: 8,
      cursor: isDashboard ? "default" : "pointer",
      fontSize: 18,
    };

    const selectWrapperStyle = {
      display: "flex",
      gap: 12,
      minHeight: isDashboard ? 36 : 44,
      width: isDashboard ? "auto" : 180,
    };

    const selectStyle = {
      flex: 1,
      padding: "8px 12px",
      borderRadius: 6,
      border: "1px solid #d1d5db",
      fontSize: isDashboard ? 14 : 16,
      appearance: "auto",
    };

    const shouldWrapContent = !isDashboard && wrapCharts;

    const contentWrapperStyle = isDashboard
      ? {
        display: "flex",
        flexWrap: "nowrap",
        gap: 20,
        alignItems: "center",
        justifyContent: "space-between",
      }
      : {
        display: "flex",
        flexWrap: shouldWrapContent ? "wrap" : "nowrap",
        gap: 24,
        alignItems: "center",
        justifyContent: shouldWrapContent ? "space-between" : "flex-start",
      };

    const pieWrapperStyle = isDashboard
      ? {
        flex: "0 0 180px",
        width: 180,
        height: 180,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }
      : {
        flex: "0 0 200px",
        width: 200,
        height: 200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      };

    const summaryWrapperStyle = isDashboard
      ? {
        flex: "1 1 0%",
        minWidth: 240,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
        gap: 16,
      }
      : {
        flex: 1,
        minWidth: 220,
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        justifyContent: "center",
        gap: 16,
      };

    const totalBlockStyle = {
      display: "flex",
      flexDirection: "column",
      alignItems: isDashboard ? "flex-start" : "flex-end",
      gap: 4,
    };

    const totalLabelStyle = {
      color: "#6b7280",
      fontWeight: 400,
      fontSize: isDashboard ? 14 : 16,
    };

    const totalValueStyle = {
      fontWeight: 600,
      color: "var(--app-input-text)",
      textAlign: isDashboard ? "left" : "right",
      fontSize: isDashboard ? 24 : 26,
      lineHeight: 1.2,
    };

    const listWrapperStyle = {
      display: "flex",
      flexDirection: "column",
      gap: 12,
      width: "100%",
    };

    const listRowStyle = {
      display: "grid",
      gridTemplateColumns: "auto 1fr",
      gap: 12,
      alignItems: "center",
    };

    const rowDetailStyle = {
      display: "flex",
      flexDirection: "column",
      alignItems: isDashboard ? "flex-start" : "flex-end",
      gap: 4,
      width: "100%",
    };

    const adjustFontSize = (text = "", { base, medium, small, mediumAt, smallAt }) => {
      const len = String(text ?? "").length;
      if (len > smallAt) return small;
      if (len > mediumAt) return medium;
      return base;
    };

    const rowNameBaseStyle = {
      color: "var(--app-input-text)",
      fontWeight: 500,
      whiteSpace: "normal",
      overflow: "hidden",
      textOverflow: "ellipsis",
      maxWidth: "100%",
      transition: "font-size 0.2s ease",
      wordBreak: "break-word",
    };

    const rowValueBaseStyle = {
      fontWeight: 500,
      color: "var(--app-input-text)",
      textAlign: isDashboard ? "left" : "right",
      whiteSpace: "normal",
      overflow: "hidden",
      textOverflow: "ellipsis",
      maxWidth: "100%",
      display: "flex",
      flexWrap: "wrap",
      alignItems: "baseline",
      columnGap: 4,
      rowGap: 2,
      transition: "font-size 0.2s ease",
      wordBreak: "break-word",
    };

    const getRowNameStyle = (name) => ({
      ...rowNameBaseStyle,
      fontSize: adjustFontSize(name, {
        base: isDashboard ? 14 : 16,
        medium: isDashboard ? 13 : 15,
        small: isDashboard ? 12 : 14,
        mediumAt: 24,
        smallAt: 36,
      }),
    });

    const getRowValueStyle = (valueText) => ({
      ...rowValueBaseStyle,
      fontSize: adjustFontSize(valueText, {
        base: 14,
        medium: 13,
        small: 12,
        mediumAt: 18,
        smallAt: 26,
      }),
    });

    const percentStyle = {
      fontSize: 12,
      color: "#14b8a6",
      marginLeft: 0,
    };

    return (
      <div style={cardSurfaceStyle} aria-label={title}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 32 }}>
          <h2 style={titleStyle}>{title}</h2>
          <span style={helperIconStyle} title="ข้อมูลรวมตามช่วงเวลา">
            ?
          </span>
        </div>

        {showPeriod && (
          <div style={selectWrapperStyle}>
            <select style={selectStyle} onChange={() => { }} value="เดือนนี้">
              <option>เดือนนี้</option>
              <option>เดือนที่แล้ว</option>
              <option>ปีนี้</option>
            </select>
          </div>
        )}

        <div style={contentWrapperStyle}>
          <div style={pieWrapperStyle}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart margin={{ top: 4, bottom: 4 }}>
                <Pie
                  data={withPct}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={isDashboard ? 50 : 55}
                  outerRadius={isDashboard ? 80 : 90}
                  paddingAngle={2}
                  label={false}
                  onClick={(_, idx) => {
                    if (!onSliceClick) return;
                    const row = withPct[idx];
                    if (!row) return;
                    const percent = total ? (row.value / total) * 100 : 0;
                    onSliceClick(type, { name: row.name, value: row.value, percent });
                  }}
                >
                  {withPct.map((entry, idx) => (
                    <Cell key={`${title}-cell-${idx}`} fill={colors[idx % colors.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val) =>
                    isMoney
                      ? `${Number(val).toLocaleString("th-TH", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })} ${currencyLabel}`
                      : `${Number(val).toLocaleString("th-TH")}`
                  }

                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div style={summaryWrapperStyle}>
            <div style={totalBlockStyle}>
              <span style={totalLabelStyle}>{totalLabel}</span>
              <span
                style={totalValueStyle}
                title={isMoney ? `${fmtMoney(total)} ${currencyLabel}` : fmtInt(total)}
              >
                {isMoney ? fmtMoney(total) : fmtInt(total)}{" "}
                <span style={{ fontSize: 12, color: "#9ca3af" }}>
                  {isMoney ? currencyLabel : ""}
                </span>
              </span>

            </div>

            {withPct.length === 0 ? (
              <div style={{ color: "#9ca3af", fontSize: 14 }}>
                {t ? t("noDataForPeriod") : (lang === "th" ? "ไม่มีข้อมูล" : "No data")}
              </div>
            ) : (
              <div style={listWrapperStyle}>
                {withPct.map((row, idx) => (
                  <div key={`${title}-row-${idx}`} style={listRowStyle}>
                    <span
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        background: colors[idx % colors.length],
                        display: "inline-block",
                      }}
                    />
                    <div style={rowDetailStyle}>
                      <span style={getRowNameStyle(row.name)} title={row.name}>
                        {row.name}
                      </span>
                      <span
                        style={getRowValueStyle(
                          `${isMoney ? fmtMoney(row.value) : fmtInt(row.value)}${isMoney ? ` ${currencyLabel}` : ""}`
                        )}

                      >
                        {isMoney ? fmtMoney(row.value) : fmtInt(row.value)}{" "}
                        <span style={{ fontSize: 12, color: "#9ca3af" }}>
                          {isMoney ? currencyLabel : ""}
                        </span>
                        <span style={percentStyle}>({row.percent.toFixed(1)}%)</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    const titles = lang === "th"
      ? ["ขายอะไรดีที่สุด", "ขายใครได้มากที่สุด", "รายได้อะไรมากที่สุด"]
      : ["Best selling products", "Top customers by sales", "Top revenue items"];

    const loadingText = lang === "th" ? "กำลังโหลด" : "Loading";

    return (
      <div style={outerWrapperStyle}>
        <div style={innerWrapperStyle}>
          {titles.map((title) => {
            const skeletonStyle = buildCardSurfaceStyle();
            return (
              <div
                key={title}
                style={{
                  ...skeletonStyle,
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#888",
                }}
              >
                {loadingText} {title}…
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={outerWrapperStyle}>
      <div style={innerWrapperStyle}>
        <Card
          title={lang === "th" ? "ขายอะไรดีที่สุด" : "Best selling products"}
          type="products"
          data={pieDataProducts}
          colors={pieColors1}
          totalLabel={lang === "th" ? "ยอดรวม" : "Total"}
          isMoney={productsIsMoney}
        />
        <Card
          title={lang === "th" ? "ขายใครได้มากที่สุด" : "Top customers by sales"}
          type="customers"
          data={pieDataCustomers}
          colors={pieColors2}
          totalLabel={lang === "th" ? "ยอดรวม" : "Total"}
          isMoney
        />
        <Card
          title={lang === "th" ? "รายได้อะไรมากที่สุด" : "Top revenue items"}
          type="revenue"
          data={pieDataRevenue}
          colors={pieColors3}
          totalLabel={lang === "th" ? "ยอดรวม" : "Total"}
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
  lang: PropTypes.string,
  t: PropTypes.func,
  limit: PropTypes.number,
  loading: PropTypes.bool,
  onSliceClick: PropTypes.func,
  cardWidth: PropTypes.number,
  wrapCharts: PropTypes.bool,
  variant: PropTypes.string,
  showPeriodSelect: PropTypes.bool,
};

export default React.memo(PChart);
