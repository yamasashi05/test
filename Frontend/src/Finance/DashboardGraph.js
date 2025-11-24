import React, { useMemo, useState } from "react";
import PropTypes from "prop-types";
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

const TH_MONTHS = ["", "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const EN_MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const toBaht = (num, lang = "th") =>
  Number(num || 0).toLocaleString(
    lang === "en" ? "en-US" : "th-TH",
    { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  );


/**
 * Props:
 *  - data: Array<{ month: string|number, quotations_total?, invoices_total?, quotations_count?, invoices_count? }>
 *  - receiptsData?: Array<{ month: string|number, receipts_total?: number, receipts_count?: number }>
 *  - initialYear?: number
 *  - availableYears?: number[]
 *  - onFiltersChange?: ({ year }) => void
 *  - loading?: boolean
 */
function DashboardGraph({
  data = [],
  receiptsData = [],
  initialYear,
  availableYears,
  onFiltersChange,
  loading = false,
  lang = "th",
  t = (k) => k,
}) {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(initialYear ?? currentYear);

  // map เดือน -> label ไทย
  const toLabel = (m) => {
    const idx = Number(m);
    if (Number.isFinite(idx) && idx >= 1 && idx <= 12) {
      return (lang === "en" ? EN_MONTHS[idx] : TH_MONTHS[idx]);
    }
    return String(m ?? "");
  };


  // เตรียมข้อมูลหลัก
  const normalizedBase = useMemo(() => {
    const rows = (Array.isArray(data) ? data : []).map((d) => ({
      month: toLabel(d.month),
      quotations_total: Number(d.quotations_total || 0),
      invoices_total: Number(d.invoices_total || 0),
      quotations_count: Number(d.quotations_count || 0),
      invoices_count: Number(d.invoices_count || 0),
    }));

    // ถ้าไม่มีข้อมูลเลย ให้โชว์ 12 เดือนเป็นศูนย์ (ตามภาษา)
    if (!rows.length) {
      return Array.from({ length: 12 }, (_, i) => ({
        month: lang === "en" ? EN_MONTHS[i + 1] : TH_MONTHS[i + 1],
        quotations_total: 0,
        invoices_total: 0,
        quotations_count: 0,
        invoices_count: 0,
      }));
    }
    return rows;
  }, [data, lang]);

  // ผสานยอดใบเสร็จ (ถ้ามี)
  const normalized = useMemo(() => {
    if (!Array.isArray(receiptsData) || receiptsData.length === 0) return normalizedBase;

    const receiptMap = new Map(
      receiptsData.map((r) => [toLabel(r.month), { total: Number(r.receipts_total || 0), count: Number(r.receipts_count || 0) }])
    );

    return normalizedBase.map((row) => {
      const hit = receiptMap.get(row.month);
      if (!hit) return row;
      return {
        ...row,
        receipts_total: hit.total,
        receipts_count: hit.count,
      };
    });
  }, [normalizedBase, receiptsData]);

  // รวมยอด
  const totals = useMemo(() => {
    const qt = normalized.reduce((s, r) => s + (r.quotations_total || 0), 0);
    const it = normalized.reduce((s, r) => s + (r.invoices_total || 0), 0);
    const rt = normalized.reduce((s, r) => s + (r.receipts_total || 0), 0);
    const qc = normalized.reduce((s, r) => s + (r.quotations_count || 0), 0);
    const ic = normalized.reduce((s, r) => s + (r.invoices_count || 0), 0);
    const rc = normalized.reduce((s, r) => s + (r.receipts_count || 0), 0);
    return { quotations_total: qt, invoices_total: it, receipts_total: rt, quotations_count: qc, invoices_count: ic, receipts_count: rc };
  }, [normalized]);

  // ไม่มีข้อมูล? (ทุกยอดเป็นศูนย์)
  const showNoData = useMemo(() => {
    const allZero =
      (totals.quotations_total || 0) === 0 &&
      (totals.invoices_total || 0) === 0 &&
      (totals.receipts_total || 0) === 0;
    const provided = Array.isArray(data) && data.length > 0;
    const providedR = Array.isArray(receiptsData) && receiptsData.length > 0;
    return (!provided && !providedR) || allZero;
  }, [data, receiptsData, totals]);

  const yearsForSelect = useMemo(() => {
    if (Array.isArray(availableYears) && availableYears.length) return availableYears;
    return [year];
  }, [availableYears, year]);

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
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <label style={{ fontSize: 14, color: "#6b7280" }}>
          {t("yearLabel")}
        </label>
        <select
          value={year}
          onChange={(e) => {
            const nextYear = Number(e.target.value);
            setYear(nextYear);
            onFiltersChange?.({ year: nextYear });
          }}
          style={{
            padding: "6px 12px",
            borderRadius: 6,
            border: "1px solid #d1d5db",
            fontSize: 14,
            background: "#fff",
          }}
        >
          {yearsForSelect.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <div style={{ width: "100%", height: 420 }}>
        {loading ? (
          <div style={{ height: 420, display: "flex", alignItems: "center", justifyContent: "center", color: "#6b7280" }}>
            กำลังโหลดกราฟ…
          </div>
        ) : (
          <ResponsiveContainer>
            <BarChart data={normalized} margin={{ top: 12, right: 24, left: 8, bottom: 48 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} />
              <YAxis
                tickFormatter={(v) =>
                  Number(v).toLocaleString(lang === "en" ? "en-US" : "th-TH")
                }
                width={90}
              />
              <Tooltip
                formatter={(value) => toBaht(value, lang)}
                labelFormatter={(label) =>
                  lang === "en"
                    ? `${label} ${year}`
                    : `เดือน ${label} ${year}`
                }
              />
              <Legend
                formatter={(value, entry) => {
                  const key = entry.dataKey;
                  if (key === "quotations_total") return t("kpiQuotation");
                  if (key === "invoices_total") return t("kpiInvoice");
                  if (key === "receipts_total") return t("kpiReceipt");
                  return value;
                }}
                verticalAlign="bottom"
                wrapperStyle={{ marginBottom: -20 }}
              />
              <Bar
                dataKey="quotations_total"
                name={t("kpiQuotation")}
                fill="#7be2ffa6"
              />
              <Bar
                dataKey="invoices_total"
                name={t("kpiInvoice")}
                fill="#3ddad7a6"
              />
              {totals.receipts_total > 0 && (
                <Bar
                  dataKey="receipts_total"
                  name={t("kpiReceipt")}
                  fill="#8fd17ea6"
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        )}

        {!loading && showNoData && (
          <div style={{ marginTop: 1, color: "#6b7280", fontSize: 14 }}>
            {t("noDataForPeriod")} {year}
          </div>
        )}
      </div>

      {/* Summary */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 16,
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div>{t("kpiQuotation")} {t("yearWord")} {year}</div>
          <div style={{ fontWeight: "bold", fontSize: 20 }}>
            {toBaht(totals.quotations_total, lang)} {t("baht")}
          </div>
          {totals.quotations_count > 0 && (
            <div style={{ color: "#6b7280", fontSize: 13 }}>
              {totals.quotations_count.toLocaleString(lang === "en" ? "en-US" : "th-TH")} {t("items")}
            </div>
          )}
        </div>
        <div>
          <div>{t("kpiInvoice")} {t("yearWord")} {year}</div>
          <div style={{ fontWeight: "bold", fontSize: 20 }}>
            {toBaht(totals.invoices_total, lang)} {t("baht")}
          </div>
          {totals.invoices_count > 0 && (
            <div style={{ color: "#6b7280", fontSize: 13 }}>
              {totals.invoices_count.toLocaleString(lang === "en" ? "en-US" : "th-TH")} {t("items")}
            </div>
          )}
        </div>
        {totals.receipts_total > 0 && (
          <div>
            <div>{t("kpiReceipt")} {t("yearWord")} {year}</div>
            <div style={{ fontWeight: "bold", fontSize: 20 }}>
              {toBaht(totals.receipts_total, lang)} {t("baht")}
            </div>
            {totals.receipts_count > 0 && (
              <div style={{ color: "#6b7280", fontSize: 13 }}>
                {totals.receipts_count.toLocaleString(lang === "en" ? "en-US" : "th-TH")} {t("items")}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

DashboardGraph.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.shape({
      month: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      quotations_total: PropTypes.number,
      invoices_total: PropTypes.number,
      quotations_count: PropTypes.number,
      invoices_count: PropTypes.number,
    })
  ),
  receiptsData: PropTypes.arrayOf(
    PropTypes.shape({
      month: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      receipts_total: PropTypes.number,
      receipts_count: PropTypes.number,
    })
  ),
  initialYear: PropTypes.number,
  availableYears: PropTypes.arrayOf(PropTypes.number),
  onFiltersChange: PropTypes.func,
  loading: PropTypes.bool,
  lang: PropTypes.string,
  t: PropTypes.func,
};

export default DashboardGraph;