// Components/DocumentsPanel.jsx
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";

const fmtMoney = (n) =>
  Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtInt = (n) => Number(n || 0).toLocaleString("th-TH");

// ช่วงเวลาแบบสำเร็จรูป -> คืนค่า {date_from, date_to}
function getPresetRange(preset, year) {
  const pad = (n) => String(n).padStart(2, "0");
  const y = Number(year) || new Date().getFullYear();
  const today = new Date();

  if (preset === "thisMonth") {
    const m = today.getMonth() + 1;
    const last = new Date(y, m, 0).getDate();
    return { date_from: `${y}-${pad(m)}-01`, date_to: `${y}-${pad(m)}-${pad(last)}` };
  }
  if (preset === "lastMonth") {
    const m = today.getMonth(); // 0..11 (เดือนที่แล้ว)
    const last = new Date(y, m, 0).getDate();
    const mm = m === 0 ? 12 : m;
    const yy = m === 0 ? y - 1 : y;
    return { date_from: `${yy}-${pad(mm)}-01`, date_to: `${yy}-${pad(mm)}-${pad(last)}` };
  }
  // default: ทั้งปี
  return { date_from: `${y}-01-01`, date_to: `${y}-12-31` };
}

export default function DocumentsPanel({
  companyId,
  teamId,
  year, // ปีที่เลือกจากกราฟ
}) {
  const token = localStorage.getItem("token");
  const authHeaders = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
  const base = `${process.env.REACT_APP_API_URL}/api/dashboardsme`;

  const [docType, setDocType] = useState("invoice"); // 'quotation' | 'invoice' | 'receipt'
  const [preset, setPreset] = useState("thisYear");   // thisYear | thisMonth | lastMonth
  const [loading, setLoading] = useState(true);

  // ตาราง + สรุป
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({}); // ใช้งานต่างกันตาม type
  // pagination สำหรับใบเสร็จ
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // เปลี่ยน docType ให้รีเซ็ตหน้าปัจจุบัน
  useEffect(() => { setPage(1); }, [docType, preset, year]);

  const filters = useMemo(() => {
    const common = { company_id: companyId, year };
    if (teamId) common.team_id = teamId;

    if (docType === "receipt") {
      const r = getPresetRange(preset, year);
      return { ...common, ...r };
    }
    return common;
  }, [companyId, teamId, year, docType, preset]);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      setLoading(true);
      try {
        if (docType === "quotation") {
          // ตาราง: รวม 2 กลุ่ม (ยังไม่ออกใบแจ้งหนี้ / ออกแล้ว)
          const [noInv, invoiced, qSum] = await Promise.all([
            axios.get(`${base}/quotations/no-invoice`, { params: filters, ...authHeaders }),
            axios.get(`${base}/quotations/invoiced`,   { params: filters, ...authHeaders }),
            axios.get(`${base}/quotations/summary`,    { params: filters, ...authHeaders }),
          ]);
          const rows = [
            ...(noInv.data || []).map(r => ({ ...r, _status: "ยังไม่ออกใบแจ้งหนี้" })),
            ...(invoiced.data || []).map(r => ({ ...r, _status: "ออกใบแจ้งหนี้แล้ว" })),
          ];
          if (!ignore) {
            setRows(rows);
            setSummary({
              count: Number(qSum.data?.count || 0),
              total_amount: Number(qSum.data?.total_amount || 0),
              noinvoice_count: (noInv.data || []).length,
              invoiced_count: (invoiced.data || []).length,
            });
          }
        } else if (docType === "invoice") {
          // ตาราง: รวม 3 กลุ่ม (จ่ายครบ/ยังไม่ครบ/เกินกำหนด)
          const [paid, unpaid, overdue, iSum] = await Promise.all([
            axios.get(`${base}/invoices/paid`,    { params: filters, ...authHeaders }),
            axios.get(`${base}/invoices/unpaid`,  { params: filters, ...authHeaders }),
            axios.get(`${base}/invoices/overdue`, { params: filters, ...authHeaders }),
            axios.get(`${base}/invoices/summary`, { params: filters, ...authHeaders }),
          ]);
          const rows = [
            ...(paid.data || []).map(r => ({ ...r, _status: "ชำระครบ" })),
            ...(unpaid.data || []).map(r => ({ ...r, _status: "ยังไม่ครบ" })),
            ...(overdue.data || []).map(r => ({ ...r, _status: "พ้นกำหนด" })),
          ];
          if (!ignore) {
            setRows(rows);
            setSummary({
              count: Number(iSum.data?.count || 0),
              total_amount: Number(iSum.data?.total_amount || 0),
              paid_count: (paid.data || []).length,
              unpaid_count: (unpaid.data || []).length,
              overdue_count: (overdue.data || []).length,
            });
          }
        } else {
          // receipt: ใช้ list + summary + pagination
          const params = {
            ...filters,
            page,
            page_size: pageSize,
            sort_by: "receipt_date",
            sort_dir: "DESC",
          };
          const [list, sum] = await Promise.all([
            axios.get(`${base}/receipts`,         { params, ...authHeaders }),
            axios.get(`${base}/receipts/summary`, { params: filters, ...authHeaders }),
          ]);
          if (!ignore) {
            setRows(list.data?.data || []);
            setSummary({
              count: Number(sum.data?.count || 0),
              total_amount: Number(sum.data?.total_amount || 0),
              total_rows: Number(list.data?.total || 0),
              page: Number(list.data?.page || 1),
              page_size: Number(list.data?.page_size || pageSize),
              sum_amount_page: Number(list.data?.sum_amount || 0),
            });
          }
        }
      } catch (e) {
        if (!ignore) {
          setRows([]);
          setSummary({});
        }
        console.error("[DocumentsPanel] load error:", e);
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    load();
    return () => { ignore = true; };
  }, [JSON.stringify(filters), docType, page]); // eslint-disable-line

  // ตารางสำหรับแต่ละ type
  const renderTable = () => {
    if (loading) return <div className="text-muted">กำลังโหลดข้อมูล…</div>;
    if (!rows.length) return <div className="text-muted">ไม่มีข้อมูล</div>;

    if (docType === "quotation") {
      return (
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr>
                <th>เลขที่ใบเสนอราคา</th>
                <th>วันที่</th>
                <th>ลูกค้า</th>
                <th className="text-end">ยอดรวม</th>
                <th>สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`q-${r.id}`}>
                  <td>{r.quotation_no}</td>
                  <td>{r.quotation_date || "-"}</td>
                  <td>{r.customer_name || "-"}</td>
                  <td className="text-end">{fmtMoney(r.total)}</td>
                  <td>{r._status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (docType === "invoice") {
      return (
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr>
                <th>เลขที่ใบแจ้งหนี้</th>
                <th>วันที่</th>
                <th>ลูกค้า</th>
                <th className="text-end">ยอดรวม</th>
                <th className="text-end">รับชำระแล้ว</th>
                <th className="text-end">ค้างชำระ</th>
                <th>สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const paid = Number(r.paid_amount || 0);
                const remain = Math.max(Number(r.total || 0) - paid, 0);
                return (
                  <tr key={`i-${r.id}`}>
                    <td>{r.invoice_ref || "-"}</td>
                    <td>{r.invoice_date || "-"}</td>
                    <td>{r.customer_name || "-"}</td>
                    <td className="text-end">{fmtMoney(r.total)}</td>
                    <td className="text-end">{fmtMoney(paid)}</td>
                    <td className="text-end">{fmtMoney(remain)}</td>
                    <td>{r._status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      );
    }

    // receipt
    return (
      <>
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr>
                <th>เลขที่ใบเสร็จ</th>
                <th>วันที่</th>
                <th>ลูกค้า</th>
                <th>ประเภท</th>
                <th>วิธีชำระ</th>
                <th className="text-end">ยอดรับ</th>
                <th>อ้างอิงใบแจ้งหนี้</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`r-${r.id}`}>
                  <td>{r.receipt_ref}</td>
                  <td>{r.receipt_date || "-"}</td>
                  <td>{r.customer_name || "-"}</td>
                  <td>{r.receipt_type || "RE"}</td>
                  <td>{r.payment_method || "-"}</td>
                  <td className="text-end">{fmtMoney(r.amount)}</td>
                  <td>{r.invoice_ref || r.invoice_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination เฉพาะใบเสร็จ */}
        <div className="d-flex justify-content-between align-items-center mt-2">
          <div className="small text-muted">
            รวมทั้งหน้า: {fmtMoney(summary.sum_amount_page || 0)} บาท • ทั้งหมด {fmtInt(summary.total_rows || 0)} รายการ
          </div>
          <div className="btn-group">
            <button
              className="btn btn-sm btn-outline-secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ◀ ก่อนหน้า
            </button>
            <button
              className="btn btn-sm btn-outline-secondary"
              disabled={(page * pageSize) >= (summary.total_rows || 0)}
              onClick={() => setPage((p) => p + 1)}
            >
              ถัดไป ▶
            </button>
          </div>
        </div>
      </>
    );
  };

  // header summary
  const renderSummary = () => {
    if (docType === "quotation") {
      return (
        <div className="mb-3">
          <div>ออกใบเสนอราคาปีนี้: <b>{fmtInt(summary.count || 0)}</b> รายการ • มูลค่ารวม <b>{fmtMoney(summary.total_amount || 0)} บาท</b></div>
          <div className="text-muted small">
            ยังไม่ออกใบแจ้งหนี้ {fmtInt(summary.noinvoice_count || 0)} • ออกแล้ว {fmtInt(summary.invoiced_count || 0)}
          </div>
        </div>
      );
    }
    if (docType === "invoice") {
      return (
        <div className="mb-3">
          <div>ออกใบแจ้งหนี้ปีนี้: <b>{fmtInt(summary.count || 0)}</b> รายการ • มูลค่ารวม <b>{fmtMoney(summary.total_amount || 0)} บาท</b></div>
          <div className="text-muted small">
            ชำระครบ {fmtInt(summary.paid_count || 0)} • ยังไม่ครบ {fmtInt(summary.unpaid_count || 0)} • พ้นกำหนด {fmtInt(summary.overdue_count || 0)}
          </div>
        </div>
      );
    }
    return (
      <div className="mb-3">
        <div>ใบเสร็จปีนี้: <b>{fmtInt(summary.count || 0)}</b> รายการ • มูลค่ารวม <b>{fmtMoney(summary.total_amount || 0)} บาท</b></div>
        <div className="text-muted small">ช่วงที่เลือกในตารางจะแสดงทีละ {pageSize} รายการ</div>
      </div>
    );
  };

  return (
    <div
      style={{
        flex: "0 0 520px",
        background: "#fff",
        borderRadius: 12,
        boxShadow: "0 2px 8px #eee",
        padding: 24,
      }}
    >
      <h2 style={{ color: "#3a3a3a", marginBottom: 16 }}>เอกสารที่ออก</h2>

      {/* ตัวเลือกประเภท + ช่วงเวลา */}
      <div className="d-flex gap-2 flex-wrap mb-3">
        <div className="btn-group" role="group" aria-label="doc type">
          <button className={`btn btn-sm ${docType==='quotation'?'btn-primary':'btn-outline-primary'}`} onClick={()=>setDocType('quotation')}>ใบเสนอราคา</button>
          <button className={`btn btn-sm ${docType==='invoice'  ?'btn-primary':'btn-outline-primary'}`} onClick={()=>setDocType('invoice')}>ใบแจ้งหนี้</button>
          <button className={`btn btn-sm ${docType==='receipt'  ?'btn-primary':'btn-outline-primary'}`} onClick={()=>setDocType('receipt')}>ใบเสร็จ</button>
        </div>

        <select
          className="form-select form-select-sm"
          style={{ width: 180 }}
          value={preset}
          onChange={(e)=>setPreset(e.target.value)}
          disabled={docType !== 'receipt'}
          title={docType !== 'receipt' ? 'ช่วงเวลามีผลกับใบเสร็จเท่านั้น' : ''}
        >
          <option value="thisMonth">เดือนนี้</option>
          <option value="lastMonth">เดือนที่แล้ว</option>
          <option value="thisYear">ปีนี้</option>
        </select>
      </div>

      {/* สรุป */}
      {renderSummary()}

      {/* ตาราง */}
      <div style={{ overflowY: "auto", maxHeight: 380 }}>
        {renderTable()}
      </div>
    </div>
  );
}
