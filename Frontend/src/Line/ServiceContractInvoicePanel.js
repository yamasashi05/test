import React, { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import api from "../api";
import "./ServiceContractInvoicePanel.css";

const MySwal = withReactContent(Swal);
const DEFAULT_TEMPLATE = "ใบแจ้งหนี้ {invoiceRef} สำหรับ {customerName} ยอดสุทธิ {amountTHB} กำหนดชำระ {dueDate}";

const todayStr = () => new Date().toISOString().slice(0, 10);
const defaultMonthBase = () => todayStr();
const defaultScheduleDate = () => todayStr();

const toCurrency = (amount) => {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return "฿0.00";
  return num.toLocaleString("th-TH", { style: "currency", currency: "THB", minimumFractionDigits: 2 });
};

const normalizeTargetsForPayload = (targets = []) =>
  targets
    .map((t) => {
      const rawId = t.customerId ?? t.customer_id ?? t.companyId ?? t.company_id;
      const customerId = Number(rawId);
      const peer = t.peerId ?? t.peer_id;
      return {
        customerId: Number.isFinite(customerId) ? customerId : rawId,
        peerId: peer != null ? String(peer) : "",
      };
    })
    .filter((t) => t.customerId != null && t.peerId);

const ensureHHmm = (time) => (/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(time || "")) ? time : "09:00");
const pad2 = (value) => String(value).padStart(2, "0");
const parseDateInput = (value) => {
  if (!value || typeof value !== "string") return null;
  const parts = value.split("-");
  if (parts.length !== 3) return null;
  const [yearStr, monthStr, dayStr] = parts;
  const year = Number(yearStr);
  const month = Number(monthStr) - 1;
  const day = Number(dayStr);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  return new Date(year, month, day);
};
const daysInMonth = (year, monthIndex) => new Date(year, monthIndex + 1, 0).getDate();
const formatDateTimeThai = (date) =>
  date
    ? new Intl.DateTimeFormat("th-TH", {
        dateStyle: "full",
        timeStyle: "short",
      }).format(date)
    : "";
const deriveYearMonth = (date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
const computeMonthlyTarget = (baseDate, offset = 0) => {
  if (!(baseDate instanceof Date) || Number.isNaN(baseDate.getTime())) return null;
  const adjusted = new Date(baseDate);
  adjusted.setHours(0, 0, 0, 0);
  adjusted.setDate(1);
  adjusted.setMonth(adjusted.getMonth() + offset);
  return deriveYearMonth(adjusted);
};
const computeTargetMonthFromString = (dateStr, offset = 0) => {
  const base = parseDateInput(dateStr);
  const offsetNum = Number(offset);
  if (!base || !Number.isFinite(offsetNum)) return null;
  return computeMonthlyTarget(base, offsetNum);
};
const computeNextMonthlyRun = (day, hhmm, reference = new Date()) => {
  const dayNum = Number(day);
  if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) return null;
  if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(hhmm || ""))) return null;
  const [hour, minute] = hhmm.split(":").map((part) => Number(part));
  const nextRun = new Date(reference);
  nextRun.setSeconds(0, 0);
  nextRun.setMinutes(minute);
  nextRun.setHours(hour);
  nextRun.setDate(1);
  const safeDayCurrent = Math.min(dayNum, daysInMonth(nextRun.getFullYear(), nextRun.getMonth()));
  nextRun.setDate(safeDayCurrent);
  if (nextRun <= reference) {
    nextRun.setMonth(nextRun.getMonth() + 1);
    const safeDayNext = Math.min(dayNum, daysInMonth(nextRun.getFullYear(), nextRun.getMonth()));
    nextRun.setDate(safeDayNext);
    nextRun.setHours(hour, minute, 0, 0);
  }
  return nextRun;
};
const fallbackScheduleDate = (day) => {
  const dayNum = Number(day);
  if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) return defaultScheduleDate();
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), 1);
  const safeDay = Math.min(dayNum, daysInMonth(base.getFullYear(), base.getMonth()));
  base.setDate(safeDay);
  return base.toISOString().slice(0, 10);
};

export default function ServiceContractInvoicePanel() {
  const [destinations, setDestinations] = useState([]);
  const [destLoading, setDestLoading] = useState(false);

  const [customers, setCustomers] = useState([]);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerLoading, setCustomerLoading] = useState(false);

  const [targets, setTargets] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedPeerId, setSelectedPeerId] = useState("");

  const [schedTime, setSchedTime] = useState("09:00");
  const [scheduleDate, setScheduleDate] = useState(defaultScheduleDate());
  const [invoiceStatus, setInvoiceStatus] = useState("issued");
  const [notificationDisabled, setNotificationDisabled] = useState(false);
  const [messageTemplate, setMessageTemplate] = useState(DEFAULT_TEMPLATE);
  const [periodLabel, setPeriodLabel] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [editingId, setEditingId] = useState(null);

  const [manualDate, setManualDate] = useState(defaultMonthBase());
  const [previewResult, setPreviewResult] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [runLoading, setRunLoading] = useState(false);

  const [schedules, setSchedules] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleSaving, setScheduleSaving] = useState(false);

  const loadDestinations = useCallback(async () => {
    setDestLoading(true);
    try {
      const { data } = await api.get("/linegroup/destinations");
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setDestinations(items);
    } catch (e) {
      console.error("Failed to load destinations", e);
      MySwal.fire("โหลดปลายทางไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setDestLoading(false);
    }
  }, []);

  const loadCustomers = useCallback(async (q = "") => {
    setCustomerLoading(true);
    try {
      const params = q ? { q } : {};
      const { data } = await api.get("/customers/search", { params });
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      const mapped = items.map((c) => ({
        id: c.id,
        name: c.name || "",
        taxId: c.tax_id || "",
      }));
      setCustomers(mapped);
    } catch (e) {
      console.error("Failed to load customers", e);
      MySwal.fire("โหลดรายชื่อลูกค้าไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setCustomerLoading(false);
    }
  }, []);

  const loadSchedules = useCallback(async () => {
    setScheduleLoading(true);
    try {
      const { data } = await api.get("/scheduler/lineflex-service-contract-invoice");
      const items = Array.isArray(data?.items) ? data.items : [];
      setSchedules(items);
    } catch (e) {
      console.error("Failed to load schedules", e);
      MySwal.fire("โหลดตารางเวลาไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setScheduleLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDestinations();
    loadCustomers("");
    loadSchedules();
  }, [loadDestinations, loadCustomers, loadSchedules]);

  useEffect(() => {
    const handle = setTimeout(() => {
      loadCustomers(customerQuery);
    }, 400);
    return () => clearTimeout(handle);
  }, [customerQuery, loadCustomers]);

  return (
    <div className="invoice-panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Service Contract Invoice Scheduler</h2>
          <p className="panel-subtitle">
            ส่งใบแจ้งหนี้อัตโนมัติผ่าน LINE OA ด้วยรูปแบบข้อความที่คุณกำหนดเอง พร้อมพรีวิวและจัดตารางล่วงหน้าได้ในที่เดียว
          </p>
        </div>
        <div className="panel-meta">
          <span className="meta-pill">Automation</span>
          <span className="meta-pill accent">LINE Flex</span>
        </div>
      </div>

      <div className="info-banner">
        <div className="info-icon">💡</div>
        <div>
          <div className="info-title">วิธีทำงาน</div>
          <p className="mb-0">
            ระบบจะดึงใบแจ้งหนี้จากฐานข้อมูล (quotations) ตามเดือนที่เลือก แล้วส่งข้อความผ่าน LINE OA ไปยังลูกค้าที่คุณตั้งค่าไว้ พร้อมแสดง
            พรีวิวก่อนส่งจริง
          </p>
        </div>
      </div>

      <div className="panel-content">
        <section className="step-card">
          <header className="step-header">
            <span className="step-number">1</span>
            <div>
              <h3 className="step-title">เลือกบริษัทและปลายทาง LINE</h3>
              <p className="step-subtitle">ค้นหาและเพิ่มบริษัทที่ต้องการส่งใบแจ้งหนี้ พร้อมเลือกปลายทาง LINE OA</p>
            </div>
          </header>
          <div className="row g-3">
            <div className="col-lg-4">
              <label className="form-label">ค้นหาบริษัท</label>
              <input
                type="text"
                className="form-control form-control-modern"
                placeholder="พิมพ์เพื่อค้นหา"
                value={customerQuery}
                onChange={(e) => setCustomerQuery(e.target.value)}
              />
            </div>
            <div className="col-lg-4">
              <label className="form-label">เลือกบริษัท</label>
              <select
                className="form-select form-control-modern"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                disabled={customerLoading}
              >
                <option value="">— เลือกบริษัท —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.taxId ? ` (${c.taxId})` : ''}
                  </option>
                ))}
              </select>
              {customerLoading && <div className="form-text text-muted">กำลังโหลดรายชื่อ...</div>}
            </div>
            <div className="col-lg-3">
              <label className="form-label">ปลายทาง LINE</label>
              <select
                className="form-select form-control-modern"
                value={selectedPeerId}
                onChange={(e) => setSelectedPeerId(e.target.value)}
                disabled={destLoading}
              >
                <option value="">— เลือกปลายทาง —</option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label || d.id} ({d.type})
                  </option>
                ))}
              </select>
              {destLoading && <div className="form-text text-muted">กำลังโหลดปลายทาง...</div>}
            </div>
            <div className="col-lg-1 d-flex align-items-end">
              <button className="btn btn-elevated" type="button" onClick={handleAddTarget}>
                เพิ่ม
              </button>
            </div>
          </div>

          <div className="mt-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h4 className="section-label">รายชื่อที่เลือก</h4>
              <span className="badge rounded-pill bg-primary-soft">{targets.length} บริษัท</span>
            </div>
            {targets.length ? (
              <div className="table-responsive">
                <table className="table table-modern align-middle">
                  <thead>
                    <tr>
                      <th>บริษัท</th>
                      <th>ปลายทาง LINE</th>
                      <th className="text-center" style={{ width: 110 }}>
                        จัดการ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {targets.map((t) => (
                      <tr key={t.customerId}>
                        <td>
                          <div className="fw-semibold">{t.customerName}</div>
                          <div className="small text-muted">#{t.customerId}</div>
                        </td>
                        <td>
                          <div className="fw-semibold">{t.destinationLabel}</div>
                          <div className="small text-muted">{t.destinationType}</div>
                        </td>
                        <td className="text-center">
                          <button className="btn btn-sm btn-outline-danger" onClick={() => handleRemoveTarget(t.customerId)}>
                            ลบ
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state">ยังไม่ได้เพิ่มบริษัท</div>
            )}
          </div>
        </section>

        <section className="step-card">
          <header className="step-header">
            <span className="step-number">2</span>
            <div>
              <h3 className="step-title">ตั้งค่ารอบการส่ง</h3>
              <p className="step-subtitle">กำหนดวัน เวลา สถานะ และข้อความสำหรับการส่งอัตโนมัติ</p>
            </div>
          </header>
          <div className="row g-3">
            <div className="col-md-3">
              <label className="form-label">วันที่ส่ง (ในเดือน)</label>
              <input
                type="date"
                className="form-control form-control-modern"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
              />
            </div>
            <div className="col-md-2">
              <label className="form-label">เวลาที่ส่ง</label>
              <input
                type="time"
                className="form-control form-control-modern"
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <label className="form-label">สถานะใบแจ้งหนี้</label>
              <select
                className="form-select form-control-modern"
                value={invoiceStatus}
                onChange={(e) => setInvoiceStatus(e.target.value)}
              >
                <option value="issued">ออกแล้ว (issued)</option>
                <option value="sent">ส่งแล้ว (sent)</option>
                <option value="paid">ชำระแล้ว (paid)</option>
                <option value="void">ยกเลิก (void)</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label">ข้อความกำกับรอบบิล (ถ้ามี)</label>
              <input
                type="text"
                className="form-control form-control-modern"
                placeholder="เช่น รอบบริการ พ.ค. 2567"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
              />
            </div>
          </div>

          <div className="row g-3 mt-1">
            <div className="col-md-4">
              <label className="form-label">ส่งแจ้งเตือน LINE</label>
              <div className="form-switch mt-1">
                <input
                  className="form-check-input"
                  type="checkbox"
                  checked={!notificationDisabled}
                  onChange={(e) => setNotificationDisabled(!e.target.checked)}
                  id="toggle-notification"
                />
                <label className="form-check-label ms-2" htmlFor="toggle-notification">
                  {notificationDisabled ? 'ปิดการแจ้งเตือน' : 'เปิดการแจ้งเตือน'}
                </label>
              </div>
            </div>
            <div className="col-md-4">
              <label className="form-label">สถานะตารางเวลา</label>
              <div className="form-switch mt-1">
                <input
                  className="form-check-input"
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  id="toggle-active"
                />
                <label className="form-check-label ms-2" htmlFor="toggle-active">
                  {isActive ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
                </label>
              </div>
            </div>
            <div className="col-md-4">
              <label className="form-label">กำหนดข้อความแจ้งเตือน</label>
              <textarea
                className="form-control form-control-modern"
                rows={3}
                value={messageTemplate}
                onChange={(e) => setMessageTemplate(e.target.value)}
              />
              <div className="form-text mt-1">
                รองรับตัวแปร: {'{invoiceRef}'}, {'{customerName}'}, {'{amountTHB}'}, {'{dueDate}'}
              </div>
            </div>
          </div>

          {scheduleSummary && (
            <div className="schedule-summary mt-4">
              <div>
                <span className="summary-label">รอบถัดไป</span>
                <div className="summary-value">{formatDateTimeThai(scheduleSummary.nextRun)}</div>
              </div>
              <div>
                <span className="summary-label">รอบใบแจ้งหนี้</span>
                <div className="summary-value">{scheduleSummary.invoiceMonth}</div>
              </div>
            </div>
          )}
        </section>

        <section className="step-card">
          <header className="step-header">
            <span className="step-number">3</span>
            <div>
              <h3 className="step-title">พรีวิวและส่งแบบครั้งเดียว</h3>
              <p className="step-subtitle">ทดลองส่งก่อนบันทึกตาราง พร้อมสรุปข้อมูลใบแจ้งหนี้ที่พบ</p>
            </div>
          </header>
          <div className="row g-3 align-items-end">
            <div className="col-md-4">
              <label className="form-label">ใช้ข้อมูลเดือน (YYYY-MM)</label>
              <input
                type="date"
                className="form-control form-control-modern"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
              />
            </div>
            <div className="col-md-8 d-flex justify-content-end gap-2 flex-wrap">
              <button
                className="btn btn-outline-secondary"
                onClick={resetForm}
                disabled={scheduleSaving || previewLoading || runLoading}
              >
                รีเซ็ตฟอร์ม
              </button>
              <button
                className="btn btn-outline-primary"
                onClick={handlePreview}
                disabled={previewLoading || scheduleSaving || runLoading}
              >
                {previewLoading ? 'กำลังพรีวิว...' : 'พรีวิวข้อความ'}
              </button>
              <button
                className="btn btn-primary"
                onClick={handleRunOnce}
                disabled={runLoading || previewLoading || scheduleSaving}
              >
                {runLoading ? 'กำลังส่ง...' : 'ส่งครั้งเดียว'}
              </button>
              <button
                className="btn btn-success"
                onClick={handleSaveSchedule}
                disabled={scheduleSaving || previewLoading || runLoading}
              >
                {scheduleSaving ? 'กำลังบันทึก...' : editingId ? 'อัปเดตตาราง' : 'บันทึกตาราง'}
              </button>
            </div>
          </div>

          {previewResult && (
            <div className="preview-card mt-4">
              <div className="preview-summary">
                <div>
                  <span className="summary-label">พรีวิวเดือน</span>
                  <div className="summary-value">{previewResult.month}</div>
                </div>
                <div>
                  <span className="summary-label">สถานะใบแจ้งหนี้</span>
                  <div className="summary-value">{previewResult.invoiceStatus}</div>
                </div>
                <div>
                  <span className="summary-label">จำนวนใบแจ้งหนี้</span>
                  <div className="summary-value">{previewResult.summary?.totalInvoices || 0}</div>
                </div>
                <div>
                  <span className="summary-label">บริษัทที่มีใบแจ้งหนี้</span>
                  <div className="summary-value">
                    {previewResult.summary?.customersWithInvoices ??
                      previewResult.summary?.companiesWithInvoices ?? 0} / {targets.length}
                  </div>
                </div>
                <div>
                  <span className="summary-label">มูลค่ารวม</span>
                  <div className="summary-value">{toCurrency(previewResult.summary?.totalAmount || 0)}</div>
                </div>
              </div>

              {previewResult.targets.map((entry, idx) => {
                const meta = findTargetMeta(entry.target) || entry.target;
                const hasInvoices = Array.isArray(entry.invoices) && entry.invoices.length > 0;
                return (
                  <div className="preview-detail-card" key={`${entry.target.customerId ?? entry.target.companyId}-${entry.target.peerId}-${idx}`}>
                    <div className="detail-header">
                      <div>
                        <div className="detail-title">
                          {meta.customerName ?? meta.companyName ?? `Customer ${entry.target.customerId ?? entry.target.companyId}`}
                        </div>
                        <div className="detail-subtitle">ส่งไปที่ {meta.destinationLabel || entry.target.peerId}</div>
                      </div>
                      <span className={`status-pill ${hasInvoices ? 'status-pill--success' : 'status-pill--empty'}`}>
                        {hasInvoices ? `${entry.invoices.length} รายการ` : 'ไม่มีใบแจ้งหนี้'}
                      </span>
                    </div>
                    <div className="detail-body">
                      {hasInvoices ? (
                        <div className="table-responsive">
                          <table className="table table-modern table-sm mb-0">
                            <thead>
                              <tr>
                                <th>เลขที่</th>
                                <th>วันที่</th>
                                <th>กำหนดชำระ</th>
                                <th>ยอดสุทธิ</th>
                                <th>ข้อความที่จะส่ง</th>
                              </tr>
                            </thead>
                            <tbody>
                              {entry.invoices.map((inv, i) => (
                                <tr key={inv.id || i}>
                                  <td>{inv.invoice_ref || inv.id}</td>
                                  <td>{inv.invoice_date ? String(inv.invoice_date).slice(0, 10) : '-'}</td>
                                  <td>{inv.due_date ? String(inv.due_date).slice(0, 10) : '-'}</td>
                                  <td>{toCurrency(inv.total)}</td>
                                  <td>
                                    <code className="message-preview">{entry.messages?.[i] || ''}</code>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="empty-state">ไม่มีใบแจ้งหนี้สำหรับบริษัทนี้ในเดือนที่เลือก</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="step-card">
          <header className="step-header">
            <span className="step-number">4</span>
            <div>
              <h3 className="step-title">ตารางเวลาที่มีอยู่</h3>
              <p className="step-subtitle">ตรวจสอบ แก้ไข หรือปิดการทำงานของตารางเวลาที่สร้างไว้</p>
            </div>
          </header>
          {scheduleLoading ? (
            <div className="empty-state">กำลังโหลด...</div>
          ) : schedules.length ? (
            <div className="table-responsive">
              <table className="table table-modern align-middle">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>เวลา</th>
                    <th>วันที่ส่ง</th>
                    <th>สถานะใบแจ้งหนี้</th>
                    <th>Targets</th>
                    <th>เปิดใช้งาน</th>
                    <th>อัปเดตล่าสุด</th>
                    <th style={{ width: 180 }}>การจัดการ</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((sch) => (
                    <tr key={sch.id}>
                      <td>#{sch.id}</td>
                      <td>{sch.time}</td>
                      <td>
                        {sch.params?.scheduleDate
                          ? `${sch.params.scheduleDate} (ทุกเดือน)`
                          : sch.dayOfMonth ?? sch.params?.dayOfMonth ?? '-'}
                      </td>
                      <td>{sch.params?.invoiceStatus || 'issued'}</td>
                      <td>{Array.isArray(sch.targets) ? sch.targets.length : 0}</td>
                      <td>
                        <span className={`status-pill ${sch.active ? 'status-pill--success' : 'status-pill--empty'}`}>
                          {sch.active ? 'เปิด' : 'ปิด'}
                        </span>
                      </td>
                      <td>{sch.updated_at ? new Date(sch.updated_at).toLocaleString() : '-'}</td>
                      <td>
                        <div className="d-flex gap-2 flex-wrap">
                          <button className="btn btn-sm btn-outline-primary" onClick={() => loadScheduleToForm(sch)}>
                            แก้ไข
                          </button>
                          <button className="btn btn-sm btn-outline-secondary" onClick={() => toggleScheduleActive(sch)}>
                            {sch.active ? 'ปิด' : 'เปิด'}
                          </button>
                          <button className="btn btn-sm btn-outline-danger" onClick={() => handleDeleteSchedule(sch)}>
                            ลบ
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">— ยังไม่มีตารางเวลา —</div>
          )}
        </section>
      </div>
    </div>
  );
}
