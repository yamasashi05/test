import React, { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import api from "../api";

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

  const [companies, setCompanies] = useState([]);
  const [companyQuery, setCompanyQuery] = useState("");
  const [companyLoading, setCompanyLoading] = useState(false);

  const [targets, setTargets] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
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

  const loadCompanies = useCallback(async (q = "") => {
    setCompanyLoading(true);
    try {
      const params = q ? { q } : {};
      const { data } = await api.get("/customers/search", { params });
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      const mapped = items.map((c) => ({
        id: c.id,
        name: c.name || "",
        taxId: c.tax_id || "",
      }));
      setCompanies(mapped);
    } catch (e) {
      console.error("Failed to load companies", e);
      MySwal.fire("โหลดรายชื่อบริษัทไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setCompanyLoading(false);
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
    loadCompanies("");
    loadSchedules();
  }, [loadDestinations, loadCompanies, loadSchedules]);

  useEffect(() => {
    const handle = setTimeout(() => {
      loadCompanies(companyQuery);
    }, 400);
    return () => clearTimeout(handle);
  }, [companyQuery, loadCompanies]);

  const targetsPayload = useMemo(() => normalizeTargetsForPayload(targets), [targets]);
  const scheduleDayOfMonth = useMemo(() => {
    const parsed = parseDateInput(scheduleDate);
    return parsed ? parsed.getDate() : null;
  }, [scheduleDate]);
  const monthOffsetNumber = 0;
  const scheduleSummary = useMemo(() => {
    const hhmm = ensureHHmm(schedTime);
    if (!scheduleDayOfMonth) return null;
    const nextRun = computeNextMonthlyRun(scheduleDayOfMonth, hhmm);
    if (!nextRun) return null;
    const invoiceMonth = computeMonthlyTarget(nextRun, monthOffsetNumber);
    return {
      nextRun,
      invoiceMonth,
    };
  }, [scheduleDayOfMonth, schedTime, monthOffsetNumber]);
  const manualTargetMonth = useMemo(
    () => computeTargetMonthFromString(manualDate, monthOffsetNumber),
    [manualDate, monthOffsetNumber]
  );

  const handleAddTarget = () => {
    const customer = companies.find((c) => String(c.id) === String(selectedCompanyId));
    const dest = destinations.find((d) => String(d.id) === String(selectedPeerId));
    if (!customer) {
      return MySwal.fire("ยังไม่เลือกบริษัท", "กรุณาเลือกบริษัทจากรายการ", "warning");
    }
    if (!dest) {
      return MySwal.fire("ยังไม่เลือกปลายทาง", "กรุณาเลือก LINE ปลายทาง", "warning");
    }
    setTargets((prev) => {
      const filtered = prev.filter((t) => String(t.customerId) !== String(customer.id));
      return [
        ...filtered,
        {
          customerId: Number(customer.id),
          customerName: customer.name,
          companyName: customer.name,
          peerId: dest.id,
          destinationLabel: dest.label || dest.id,
          destinationType: dest.type,
        },
      ];
    });
    setSelectedCompanyId("");
    setSelectedPeerId("");
  };

  const handleRemoveTarget = (customerId) => {
    setTargets((prev) => prev.filter((t) => String(t.customerId) !== String(customerId)));
  };

  const resetForm = () => {
    setSchedTime("09:00");
    setScheduleDate(defaultScheduleDate());
    setInvoiceStatus("issued");
    setNotificationDisabled(false);
    setMessageTemplate(DEFAULT_TEMPLATE);
    setPeriodLabel("");
    setTargets([]);
    setIsActive(true);
    setEditingId(null);
    setManualDate(defaultMonthBase());
  };

  const loadScheduleToForm = (schedule) => {
    setSchedTime(ensureHHmm(schedule.time));
    const scheduleDay = schedule.dayOfMonth ?? schedule.params?.dayOfMonth ?? 5;
    setScheduleDate(schedule.params?.scheduleDate || fallbackScheduleDate(scheduleDay));
    setInvoiceStatus(schedule.params?.invoiceStatus || "issued");
    setNotificationDisabled(schedule.params?.notificationDisabled === true);
    setMessageTemplate(schedule.params?.messageTemplate || DEFAULT_TEMPLATE);
    setPeriodLabel(schedule.params?.periodLabel || "");
    setIsActive(schedule.active !== false);

    const mappedTargets = Array.isArray(schedule.targets) ? schedule.targets : [];
    setTargets(
      mappedTargets.map((t) => {
        const customerId = t.customerId ?? t.companyId;
        const customer = companies.find((c) => String(c.id) === String(customerId));
        const dest = destinations.find((d) => String(d.id) === String(t.peerId));
        return {
          customerId: customerId,
          customerName: customer?.name || `Customer ${customerId}`,
          companyName: customer?.name || `Customer ${customerId}`,
          peerId: t.peerId,
          destinationLabel: dest?.label || t.peerId,
          destinationType: dest?.type || "unknown",
        };
      })
    );
    setEditingId(schedule.id);
  };

  const buildSchedulePayload = () => {
    const targetList = targetsPayload;
    if (!targetList.length) {
      MySwal.fire("ยังไม่มีเป้าหมาย", "กรุณาเพิ่มบริษัท + LINE ปลายทางอย่างน้อย 1 ราย", "warning");
      return null;
    }
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(schedTime || ""))) {
      MySwal.fire("เวลาไม่ถูกต้อง", "กรุณากำหนดเวลาเป็นรูปแบบ HH:mm", "warning");
      return null;
    }
    const scheduleDateObj = parseDateInput(scheduleDate);
    if (!scheduleDateObj) {
      MySwal.fire("วันที่ยังไม่ถูกต้อง", "กรุณาเลือกวันที่ที่จะใช้เป็นวันส่ง", "warning");
      return null;
    }
    const day = Number(scheduleDateObj.getDate());
    if (!Number.isFinite(day)) {
      MySwal.fire("วันที่ในเดือนไม่ถูกต้อง", "กรุณาเลือกวันที่ใหม่", "warning");
      return null;
    }
    const payload = {
      time: schedTime,
      dayOfMonth: day,
      monthOffset: monthOffsetNumber,
      invoiceStatus,
      notificationDisabled,
      targets: targetList,
      params: {
        messageTemplate,
        periodLabel: periodLabel || undefined,
        scheduleDate,
      },
      active: isActive,
    };
    return payload;
  };

  const handleSaveSchedule = async () => {
    const payload = buildSchedulePayload();
    if (!payload) return;
    setScheduleSaving(true);
    try {
      if (editingId) {
        await api.put(`/scheduler/lineflex-service-contract-invoice/${editingId}`, payload);
        MySwal.fire("บันทึกแล้ว", "อัปเดตตารางเวลาสำเร็จ", "success");
      } else {
        await api.post(`/scheduler/lineflex-service-contract-invoice`, payload);
        MySwal.fire("สร้างแล้ว", "เพิ่มตารางเวลาสำเร็จ", "success");
      }
      resetForm();
      loadSchedules();
    } catch (e) {
      MySwal.fire("บันทึกไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setScheduleSaving(false);
    }
  };

  const handleDeleteSchedule = async (schedule) => {
    const { isConfirmed } = await MySwal.fire({
      icon: "warning",
      title: `ลบตารางเวลา #${schedule.id}?`,
      text: "การลบไม่สามารถย้อนกลับได้",
      showCancelButton: true,
      confirmButtonText: "ลบ",
      cancelButtonText: "ยกเลิก",
    });
    if (!isConfirmed) return;
    try {
      await api.delete(`/scheduler/lineflex-service-contract-invoice/${schedule.id}`);
      if (editingId === schedule.id) resetForm();
      loadSchedules();
    } catch (e) {
      MySwal.fire("ลบไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    }
  };

  const toggleScheduleActive = async (schedule) => {
    try {
      await api.put(`/scheduler/lineflex-service-contract-invoice/${schedule.id}`, {
        time: ensureHHmm(schedule.time),
        dayOfMonth: schedule.dayOfMonth ?? schedule.params?.dayOfMonth ?? 5,
        monthOffset: 0,
        invoiceStatus: schedule.params?.invoiceStatus || "issued",
        notificationDisabled: schedule.params?.notificationDisabled === true,
        targets: normalizeTargetsForPayload(schedule.targets || schedule.params?.targets || []),
        params: {
          messageTemplate: schedule.params?.messageTemplate,
          periodLabel: schedule.params?.periodLabel,
          scheduleDate: schedule.params?.scheduleDate,
        },
        active: !schedule.active,
      });
      loadSchedules();
    } catch (e) {
      MySwal.fire("อัปเดตไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    }
  };

  const buildManualPayload = () => {
    const payload = buildSchedulePayload();
    if (!payload) return null;
    return {
      ...payload,
      date: manualDate || todayStr(),
    };
  };

  const handlePreview = async () => {
    const payload = buildManualPayload();
    if (!payload) return;
    setPreviewLoading(true);
    setPreviewResult(null);
    try {
      const { data } = await api.post(`/scheduler/lineflex-service-contract-invoice/preview`, payload);
      if (data?.ok) setPreviewResult(data);
      else throw new Error(data?.error || "preview failed");
    } catch (e) {
      MySwal.fire("พรีวิวไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleRunOnce = async () => {
    const payload = buildManualPayload();
    if (!payload) return;
    const { isConfirmed } = await MySwal.fire({
      icon: "question",
      title: "ยืนยันส่งใบแจ้งหนี้ไปยัง LINE?",
      html: [
        `จะส่งให้บริษัท <b>${targets.length}</b> รายการ`,
        manualTargetMonth ? `รอบข้อมูลใบแจ้งหนี้: <b>${manualTargetMonth}</b>` : null,
      ]
        .filter(Boolean)
        .join("<br/>"),
      showCancelButton: true,
      confirmButtonText: "ส่งทันที",
      cancelButtonText: "ยกเลิก",
    });
    if (!isConfirmed) return;
    setRunLoading(true);
    try {
      const { data } = await api.post(`/scheduler/lineflex-service-contract-invoice/run-once`, payload);
      if (data?.ok) {
        MySwal.fire("ส่งแล้ว", `ใบแจ้งหนี้ ${data.invoices} รายการ (${data.month})`, "success");
      } else {
        throw new Error(data?.error || "run failed");
      }
    } catch (e) {
      MySwal.fire("ส่งไม่สำเร็จ", e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setRunLoading(false);
    }
  };

  const findTargetMeta = useCallback(
    (target) => targets.find((t) => String(t.customerId) === String(target.customerId ?? target.companyId) && String(t.peerId) === String(target.peerId)),
    [targets]
  );

  return (
    <div className="mt-3">
      <h5 className="mb-3">📄 Service Contract Invoice Scheduler</h5>

      <div className="alert alert-info">
        ระบบนี้จะดึงใบแจ้งหนี้จากฐานข้อมูล (ตาราง quotations) ตามเดือนที่กำหนด แล้วส่งข้อความผ่าน LINE OA ไปยังลูกค้าที่เลือกไว้
        โดยใช้รูปแบบข้อความจาก Template ที่ตั้งค่าได้
      </div>

      <section className="mb-4">
        <h6 className="fw-semibold">1. เลือกบริษัทและปลายทาง LINE</h6>
        <div className="row g-3"> 
          <div className="col-md-4">
            <label className="form-label">ค้นหาบริษัท</label>
            <input
              type="text"
              className="form-control"
              placeholder="พิมพ์เพื่อค้นหา"
              value={companyQuery}
              onChange={(e) => setCompanyQuery(e.target.value)}
            />
          </div>
          <div className="col-md-4">
            <label className="form-label">เลือกบริษัท</label>
            <select
              className="form-select"
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              disabled={companyLoading}
            >
              <option value="">— เลือกบริษัท —</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.taxId ? ` (${c.taxId})` : ""}
                </option>
              ))}
            </select>
            {companyLoading && <div className="form-text text-muted">กำลังโหลดรายชื่อ...</div>}
          </div>
          <div className="col-md-3">
            <label className="form-label">ปลายทาง LINE</label>
            <select
              className="form-select"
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
          <div className="col-md-1 d-flex align-items-center"> {/* Change from "col-md-1 d-grid" */}
          <button className="btn btn-primary" type="button" onClick={handleAddTarget}>
            เพิ่ม
          </button>
        </div>
        </div>

        <div className="mt-3">
          <div className="fw-semibold mb-2">รายชื่อที่เลือก ({targets.length})</div>
          {targets.length ? (
            <div className="table-responsive">
              <table className="table table-sm table-bordered align-middle">
                <thead className="table-light">
                  <tr>
                    <th>บริษัท</th>
                    <th>ปลายทาง LINE</th>
                    <th className="text-center" style={{ width: 100 }}>ลบ</th>
                  </tr>
                </thead>
                <tbody>
                  {targets.map((t) => (
                    <tr key={t.customerId}>
                      <td>
                        <div className="fw-semibold">{t.companyName}</div>
                        <div className="text-muted small">ID: {t.customerId}</div>
                      </td>
                      <td>
                        <div>{t.destinationLabel}</div>
                        <div className="text-muted small">{t.peerId} ({t.destinationType})</div>
                      </td>
                      <td className="text-center">
                        <button
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => handleRemoveTarget(t.customerId)}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-muted">— ยังไม่มีบริษัทที่เลือก —</div>
          )}
        </div>
      </section>

      <section className="mb-4">
        <h6 className="fw-semibold">2. ตั้งค่าการส่ง</h6>
        <div className="row g-3">
          <div className="col-md-3">
            <label className="form-label">ส่งเวลา</label>
            <input type="time" className="form-control" value={schedTime} onChange={(e) => setSchedTime(e.target.value)} />
          </div>
          <div className="col-md-4">
            <label className="form-label">เลือกวันที่ส่ง</label>
            <input
              type="date"
              className="form-control"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
            />
            <div className="form-text">ระบบจะส่งอัตโนมัติทุกเดือนในวันที่เลือก</div>
          </div>
          <div className="col-md-3">
            <label className="form-label">สถานะใบแจ้งหนี้</label>
            <input
              type="text"
              className="form-control"
              value={invoiceStatus}
              onChange={(e) => setInvoiceStatus(e.target.value)}
            />
            <div className="form-text">เช่น issued, draft</div>
          </div>
        </div>

        <div className="row g-3 mt-1">
          <div className="col-md-6">
            <label className="form-label">Template ข้อความ</label>
            <textarea
              className="form-control"
              rows={3}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
            />
            <div className="form-text">
              ตัวแปรที่ใช้ได้: {'{invoiceRef}'}, {'{invoiceDate}'}, {'{dueDate}'}, {'{customerName}'}, {'{companyName}'}, {'{amount}'}, {'{amountTHB}'}, {'{period}'}
            </div>
          </div>
          <div className="col-md-3">
            <label className="form-label">ป้ายกำกับช่วง (Period Label)</label>
            <input
              type="text"
              className="form-control"
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              placeholder="เช่น 2024-05"
            />
            <div className="form-text">ถ้าเว้นว่าง ระบบจะใช้เดือนที่คำนวณได้อัตโนมัติ</div>
          </div>
          <div className="col-md-3">
            <div className="form-check mt-4 pt-2">
              <input
                className="form-check-input"
                type="checkbox"
                id="notifyOff"
                checked={notificationDisabled}
                onChange={(e) => setNotificationDisabled(e.target.checked)}
              />
              <label className="form-check-label" htmlFor="notifyOff">ปิดการแจ้งเตือน (notificationDisabled)</label>
            </div>
            <div className="form-check mt-2">
              <input
                className="form-check-input"
                type="checkbox"
                id="scheduleActive"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              <label className="form-check-label" htmlFor="scheduleActive">เปิดใช้งานตารางเวลา</label>
            </div>
          </div>
        </div>

        {scheduleSummary && (
          <div className="alert alert-secondary mt-3">
            <div className="fw-semibold">รอบการส่งถัดไป: {formatDateTimeThai(scheduleSummary.nextRun)}</div>
            {scheduleSummary.invoiceMonth && <div>จะดึงใบแจ้งหนี้ของเดือน: {scheduleSummary.invoiceMonth}</div>}
          </div>
        )}

        <div className="d-flex gap-2 mt-3">
          <button className="btn btn-success" type="button" onClick={handleSaveSchedule} disabled={scheduleSaving}>
            {scheduleSaving ? "กำลังบันทึก..." : editingId ? "บันทึกการแก้ไข" : "สร้างตารางเวลา"}
          </button>
          {editingId && (
            <button className="btn btn-outline-secondary" type="button" onClick={resetForm}>
              ยกเลิกการแก้ไข
            </button>
          )}
        </div>
      </section>

      <section className="mb-4">
        <h6 className="fw-semibold">3. ทดลองรัน / ส่งทันที</h6>
        <div className="row g-3 align-items-end">
          <div className="col-md-3">
            <label className="form-label">วันที่ฐาน (สำหรับคำนวณเดือน)</label>
            <input
              type="date"
              className="form-control"
              value={manualDate}
              onChange={(e) => setManualDate(e.target.value)}
            />
            {manualTargetMonth && (
              <div className="form-text">
                จะใช้ใบแจ้งหนี้เดือน {manualTargetMonth}
              </div>
            )}
          </div>
          <div className="col-md-9 d-flex gap-2">
            <button className="btn btn-outline-primary" type="button" onClick={handlePreview} disabled={previewLoading}>
              {previewLoading ? "กำลังพรีวิว..." : "พรีวิวข้อความ"}
            </button>
            <button className="btn btn-primary" type="button" onClick={handleRunOnce} disabled={runLoading}>
              {runLoading ? "กำลังส่ง..." : "ส่งทันที"}
            </button>
          </div>
        </div>

        {previewResult && (
          <div className="mt-3">
            <div className="alert alert-secondary">
              <div className="fw-semibold">พรีวิวเดือน {previewResult.month}</div>
              <div>สถานะใบแจ้งหนี้: {previewResult.invoiceStatus}</div>
              <div>จำนวนใบแจ้งหนี้ทั้งหมด: {previewResult.summary?.totalInvoices || 0}</div>
              <div>
                บริษัทที่มีใบแจ้งหนี้: {(previewResult.summary?.customersWithInvoices ?? previewResult.summary?.companiesWithInvoices ?? 0)} / {targets.length}
              </div>
              <div>มูลค่ารวม: {toCurrency(previewResult.summary?.totalAmount || 0)}</div>
            </div>
            {previewResult.targets.map((entry, idx) => {
              const meta = findTargetMeta(entry.target) || entry.target;
              const hasInvoices = Array.isArray(entry.invoices) && entry.invoices.length > 0;
              return (
                <div className="card mb-3" key={`${entry.target.customerId ?? entry.target.companyId}-${entry.target.peerId}-${idx}`}>
                  <div className="card-header d-flex justify-content-between align-items-center">
                    <div>
                      <div className="fw-semibold">{meta.companyName || `Customer ${entry.target.customerId ?? entry.target.companyId}`}</div>
                      <div className="small text-muted">ส่งไปที่ {meta.destinationLabel || entry.target.peerId}</div>
                    </div>
                    <span className={`badge ${hasInvoices ? "bg-success" : "bg-secondary"}`}>
                      {hasInvoices ? `${entry.invoices.length} รายการ` : "ไม่มีใบแจ้งหนี้"}
                    </span>
                  </div>
                  <div className="card-body">
                    {hasInvoices ? (
                      <div className="table-responsive">
                        <table className="table table-sm">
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
                                <td>{inv.invoice_date ? String(inv.invoice_date).slice(0, 10) : "-"}</td>
                                <td>{inv.due_date ? String(inv.due_date).slice(0, 10) : "-"}</td>
                                <td>{toCurrency(inv.total)}</td>
                                <td><code className="small">{entry.messages?.[i] || ""}</code></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="text-muted">ไม่มีใบแจ้งหนี้สำหรับบริษัทนี้ในเดือนที่เลือก</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mb-4">
        <h6 className="fw-semibold">4. ตารางเวลาที่มีอยู่</h6>
        {scheduleLoading ? (
          <div className="text-muted">กำลังโหลด...</div>
        ) : schedules.length ? (
          <div className="table-responsive">
            <table className="table table-bordered table-sm align-middle">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>เวลา</th>
                  <th>วันที่ส่ง</th>
                  <th>สถานะใบแจ้งหนี้</th>
                  <th>Targets</th>
                  <th>เปิดใช้งาน</th>
                  <th>อัปเดตล่าสุด</th>
                  <th style={{ width: 160 }}>การจัดการ</th>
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
                        : sch.dayOfMonth ?? sch.params?.dayOfMonth ?? "-"}
                    </td>
                    <td>{sch.params?.invoiceStatus || "issued"}</td>
                    <td>{Array.isArray(sch.targets) ? sch.targets.length : 0}</td>
                    <td>
                      <span className={`badge ${sch.active ? "bg-success" : "bg-secondary"}`}>
                        {sch.active ? "เปิด" : "ปิด"}
                      </span>
                    </td>
                    <td>{sch.updated_at ? new Date(sch.updated_at).toLocaleString() : "-"}</td>
                    <td>
                      <div className="d-flex gap-2">
                        <button className="btn btn-sm btn-outline-primary" onClick={() => loadScheduleToForm(sch)}>
                          แก้ไข
                        </button>
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => toggleScheduleActive(sch)}>
                          {sch.active ? "ปิด" : "เปิด"}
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
          <div className="text-muted">— ยังไม่มีตารางเวลา —</div>
        )}
      </section>
    </div>
  );
}
