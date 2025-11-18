import React, { useCallback, useEffect, useMemo, useState } from "react";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import api from "../api";
import "./ServiceContractInvoicePanel.css";
import useLanguage from "../Components/useLanguage";

const MySwal = withReactContent(Swal);

// Localized strings (TH/EN) synced with Sidebar language
const STR = {
  th: {
    defaultTemplate: "ใบแจ้งหนี้ {invoiceRef} สำหรับ {customerName} ยอดสุทธิ {amountTHB} กำหนดชำระ {dueDate}",
    loadDestinationsFail: "โหลดปลายทางไม่สำเร็จ",
    loadCustomersFail: "โหลดรายชื่อลูกค้าไม่สำเร็จ",
    loadSchedulesFail: "โหลดตารางเวลาไม่สำเร็จ",
    notSelectCompanyTitle: "ยังไม่เลือกบริษัท",
    notSelectCompanyText: "กรุณาเลือกบริษัทจากรายการ",
    notSelectDestTitle: "ยังไม่เลือกปลายทาง",
    notSelectDestText: "กรุณาเลือก LINE ปลายทาง",
    noTargetsTitle: "ยังไม่มีเป้าหมาย",
    noTargetsText: "กรุณาเพิ่มบริษัท + LINE ปลายทางอย่างน้อย 1 ราย",
    invalidTimeTitle: "เวลาไม่ถูกต้อง",
    invalidTimeText: "กรุณากำหนดเวลาเป็นรูปแบบ HH:mm",
    invalidDateTitle: "วันที่ยังไม่ถูกต้อง",
    invalidDateText: "กรุณาเลือกวันที่ที่จะใช้เป็นวันส่ง",
    invalidDayTitle: "วันที่ในเดือนไม่ถูกต้อง",
    invalidDayText: "กรุณาเลือกวันที่ใหม่",
    savedTitle: "บันทึกแล้ว",
    savedText: "อัปเดตตารางเวลาสำเร็จ",
    createdTitle: "สร้างแล้ว",
    createdText: "เพิ่มตารางเวลาสำเร็จ",
    saveFailedTitle: "บันทึกไม่สำเร็จ",
    deleteScheduleTitle: (id) => `ลบตารางเวลา #${id}?`,
    deleteScheduleText: "การลบไม่สามารถย้อนกลับได้",
    deleteConfirm: "ลบ",
    cancel: "ยกเลิก",
    deleteFailedTitle: "ลบไม่สำเร็จ",
    updateFailedTitle: "อัปเดตไม่สำเร็จ",
    previewFailedTitle: "พรีวิวไม่สำเร็จ",
    noInvoicesSelectedTitle: "ยังไม่ได้เลือกใบแจ้งหนี้",
    noInvoicesSelectedText: "กรุณาติ๊กเลือกอย่างน้อย 1 รายการก่อนส่ง",
    confirmSendTitle: "ยืนยันส่งใบแจ้งหนี้ไปยัง LINE?",
    confirmSendCompanies: (n) => `จะส่งให้บริษัท <b>${n}</b> รายการ`,
    confirmSelectedCount: (n) => `จำนวนใบแจ้งหนี้ที่เลือก: <b>${n}</b>`,
    confirmInvoiceMonth: (m) => `รอบข้อมูลใบแจ้งหนี้: <b>${m}</b>`,
    sendNow: "ส่งทันที",
    sentTitle: "ส่งแล้ว",
    sentText: (count, month) => `ใบแจ้งหนี้ ${count} รายการ (${month})`,
    sendFailedTitle: "ส่งไม่สำเร็จ",
    heroSubtitle:
      "จัดการการส่งใบแจ้งหนี้อัตโนมัติให้ดูเป็นมืออาชีพ ควบคุมทุกขั้นตอนได้ในที่เดียว พร้อมพรีวิวข้อความก่อนส่งจริง",
    statSelectedCompaniesLabel: "บริษัทที่เลือก",
    statTotalDestinationsLabel: "ปลายทางทั้งหมด",
    statNextRunLabel: "รอบถัดไป",
    infoLine1:
      "ระบบจะดึงใบแจ้งหนี้จากฐานข้อมูล (ตาราง quotations) ตามเดือนที่กำหนด แล้วส่งข้อความผ่าน LINE OA ไปยังลูกค้าที่เลือกไว้",
    infoLine2: "โดยใช้รูปแบบข้อความจาก Template ที่ตั้งค่าได้",
    step1Chip: "ขั้นตอนที่ 1",
    step1Title: "เลือกบริษัทและปลายทาง LINE",
    step1Subtitle:
      "ค้นหาและเลือกบริษัทที่ต้องการส่ง พร้อมกำหนด LINE ปลายทางของแต่ละบริษัท",
    searchCompanyLabel: "ค้นหาบริษัท",
    searchPlaceholder: "พิมพ์เพื่อค้นหา",
    selectCompanyLabel: "เลือกบริษัท",
    selectCompanyPlaceholder: "— เลือกบริษัท —",
    lineDestLabel: "ปลายทาง LINE",
    lineDestPlaceholder: "— เลือกปลายทาง —",
    selectedListHeader: "รายชื่อที่เลือก",
    lineDestHeader: "ปลายทาง LINE",
    noCompanySelected: "ยังไม่มีบริษัทที่เลือก",
    step2Chip: "ขั้นตอนที่ 2",
    step2Title: "ตั้งค่าการส่ง",
    step2Subtitle:
      "กำหนดวันที่ เวลา สถานะใบแจ้งหนี้ และข้อความที่จะส่งถึงลูกค้า",
    sendTimeLabel: "ส่งเวลา",
    sendDateLabel: "เลือกวันที่ส่ง",
    autoSendHelp: "ระบบจะส่งอัตโนมัติทุกเดือนในวันที่เลือก",
    invoiceStatusLabel: "สถานะใบแจ้งหนี้",
    invoiceStatusHelp: "เช่น issued, draft",
    templateLabel: "Template ข้อความ",
    templateHelpPrefix: "ตัวแปรที่ใช้ได้:",
    periodLabel: "ป้ายกำกับช่วง (Period Label)",
    periodPlaceholder: "เช่น 2026-05",
    periodHelp: "ถ้าเว้นว่าง ระบบจะใช้เดือนที่คำนวณได้อัตโนมัติ",
    notifyOffLabel: "ปิดการแจ้งเตือน (notificationDisabled)",
    scheduleActiveLabel: "เปิดใช้งานตารางเวลา",
    nextRunPrefix: "รอบการส่งถัดไป:",
    willFetchMonthPrefix: "จะดึงใบแจ้งหนี้ของเดือน:",
    saving: "กำลังบันทึก...",
    saveChanges: "บันทึกการแก้ไข",
    createSchedule: "สร้างตารางเวลา",
    cancelEdit: "ยกเลิกการแก้ไข",
    step3Chip: "ขั้นตอนที่ 3",
    step3Title: "ทดลองรัน / ส่งทันที",
    step3Subtitle:
      "ทดลองพรีวิวข้อความก่อนส่งจริง หรือส่งทันทีสำหรับรอบปัจจุบัน",
    baseDateLabel: "วันที่ฐาน (สำหรับคำนวณเดือน)",
    willUseMonthPrefix: "จะใช้ใบแจ้งหนี้เดือน",
    preview: "พรีวิวข้อความ",
    previewing: "กำลังพรีวิว...",
    sending: "กำลังส่ง...",
    previewMonthPrefix: "พรีวิวเดือน",
    previewInvoiceStatusPrefix: "สถานะใบแจ้งหนี้:",
    previewTotalInvoicesPrefix: "จำนวนใบแจ้งหนี้ทั้งหมด:",
    previewCompaniesWithInvoicesPrefix: "บริษัทที่มีใบแจ้งหนี้:",
    totalAmountPrefix: "มูลค่ารวม:",
    sendToPrefix: "ส่งไปที่",
    itemsSuffix: "รายการ",
    noInvoices: "ไม่มีใบแจ้งหนี้",
    noInvoicesForCompanyMonth: "ไม่มีใบแจ้งหนี้สำหรับบริษัทนี้ในเดือนที่เลือก",
    schedulesTitle: "ตารางเวลาที่มีอยู่",
    schedulesSubtitle:
      "ติดตามสถานะของตารางเวลาที่ตั้งไว้ และจัดการได้อย่างรวดเร็ว",
    invoiceStatusHeader: "สถานะใบแจ้งหนี้",
    noSchedulesText: "ยังไม่มีตารางเวลาที่สร้างไว้",
  },
  en: {
    defaultTemplate:
      "Invoice {invoiceRef} for {customerName} Net {amountTHB} Due {dueDate}",
    loadDestinationsFail: "Failed to load destinations",
    loadCustomersFail: "Failed to load customers",
    loadSchedulesFail: "Failed to load schedules",
    notSelectCompanyTitle: "No company selected",
    notSelectCompanyText: "Please select a company from the list",
    notSelectDestTitle: "No destination selected",
    notSelectDestText: "Please choose a LINE destination",
    noTargetsTitle: "No targets yet",
    noTargetsText: "Please add at least one company + LINE destination",
    invalidTimeTitle: "Invalid time",
    invalidTimeText: "Please enter time in HH:mm format",
    invalidDateTitle: "Invalid date",
    invalidDateText: "Please select a send date",
    invalidDayTitle: "Invalid day of month",
    invalidDayText: "Please choose another date",
    savedTitle: "Saved",
    savedText: "Schedule updated",
    createdTitle: "Created",
    createdText: "Schedule added",
    saveFailedTitle: "Save failed",
    deleteScheduleTitle: (id) => `Delete schedule #${id}?`,
    deleteScheduleText: "This action cannot be undone",
    deleteConfirm: "Delete",
    cancel: "Cancel",
    deleteFailedTitle: "Delete failed",
    updateFailedTitle: "Update failed",
    previewFailedTitle: "Preview failed",
    noInvoicesSelectedTitle: "No invoices selected",
    noInvoicesSelectedText: "Please select at least one invoice to send",
    confirmSendTitle: "Confirm sending invoices via LINE?",
    confirmSendCompanies: (n) => `Will send to <b>${n}</b> companies`,
    confirmSelectedCount: (n) => `Selected invoices: <b>${n}</b>`,
    confirmInvoiceMonth: (m) => `Invoice period: <b>${m}</b>`,
    sendNow: "Send now",
    sentTitle: "Sent",
    sentText: (count, month) => `Invoices ${count} items (${month})`,
    sendFailedTitle: "Send failed",
    heroSubtitle:
      "Automate invoice messaging professionally with preview and full control.",
    statSelectedCompaniesLabel: "Companies selected",
    statTotalDestinationsLabel: "Destinations",
    statNextRunLabel: "Next run",
    infoLine1:
      "The system fetches invoices (table quotations) for the chosen month and sends via LINE OA to selected customers",
    infoLine2: "using a configurable message Template.",
    step1Chip: "Step 1",
    step1Title: "Pick companies and LINE destinations",
    step1Subtitle:
      "Search and select companies, then choose the LINE destination for each",
    searchCompanyLabel: "Search company",
    searchPlaceholder: "Type to search",
    selectCompanyLabel: "Select company",
    selectCompanyPlaceholder: "— Select company —",
    lineDestLabel: "LINE destination",
    lineDestPlaceholder: "— Select destination —",
    selectedListHeader: "Selected list",
    lineDestHeader: "LINE destination",
    noCompanySelected: "No companies selected",
    step2Chip: "Step 2",
    step2Title: "Send settings",
    step2Subtitle:
      "Set date, time, invoice status and the message template",
    sendTimeLabel: "Send time",
    sendDateLabel: "Select send date",
    autoSendHelp: "System runs monthly on the selected day",
    invoiceStatusLabel: "Invoice status",
    invoiceStatusHelp: "e.g., issued, draft",
    templateLabel: "Message template",
    templateHelpPrefix: "Available variables:",
    periodLabel: "Period label",
    periodPlaceholder: "e.g. 2026-05",
    periodHelp: "If blank, the computed month will be used",
    notifyOffLabel: "Disable notification (notificationDisabled)",
    scheduleActiveLabel: "Enable schedule",
    nextRunPrefix: "Next run:",
    willFetchMonthPrefix: "Fetch invoices for month:",
    saving: "Saving...",
    saveChanges: "Save changes",
    createSchedule: "Create schedule",
    cancelEdit: "Cancel edit",
    step3Chip: "Step 3",
    step3Title: "Try run / Send now",
    step3Subtitle: "Preview messages or send immediately for current cycle",
    baseDateLabel: "Base date (for month calculation)",
    willUseMonthPrefix: "Use invoices of month",
    preview: "Preview",
    previewing: "Previewing...",
    sending: "Sending...",
    previewMonthPrefix: "Preview month",
    previewInvoiceStatusPrefix: "Invoice status:",
    previewTotalInvoicesPrefix: "Total invoices:",
    previewCompaniesWithInvoicesPrefix: "Companies with invoices:",
    totalAmountPrefix: "Total amount:",
    sendToPrefix: "Send to",
    itemsSuffix: "items",
    noInvoices: "No invoices",
    noInvoicesForCompanyMonth: "No invoices for this company in selected month",
    schedulesTitle: "Existing schedules",
    schedulesSubtitle: "Track and manage configured schedules",
    invoiceStatusHeader: "Invoice status",
    noSchedulesText: "No schedules yet",
  },
};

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

export default function ServiceContractInvoicePanel({ compact = false } = {}) {
  const { language } = useLanguage();
  const L = STR[language] || STR.th;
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
  const [messageTemplate, setMessageTemplate] = useState(L.defaultTemplate);
  const [periodLabel, setPeriodLabel] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [editingId, setEditingId] = useState(null);

  const [manualDate, setManualDate] = useState(defaultMonthBase());
  const [previewResult, setPreviewResult] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [runLoading, setRunLoading] = useState(false);

  // Map-like object: { [customerId: string]: number[] } of selected invoice IDs
  const [selectedInvoiceIdsByCustomer, setSelectedInvoiceIdsByCustomer] = useState({});

  const [schedules, setSchedules] = useState([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleSaving, setScheduleSaving] = useState(false);

  const normalizeSelectionObject = useCallback((input) => {
    if (!input || typeof input !== "object") return {};
    const result = {};
    Object.entries(input).forEach(([cid, list]) => {
      const arr = Array.isArray(list) ? list : [list];
      const normalized = Array.from(
        new Set(
          arr
            .map((n) => Number(n))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      ).sort((a, b) => a - b);
      if (normalized.length) {
        result[cid] = normalized;
      }
    });
    return result;
  }, []);

  const buildSelectedInvoicesPayload = useCallback(() => {
    const payload = {};
    let total = 0;
    Object.entries(selectedInvoiceIdsByCustomer || {}).forEach(([cid, ids]) => {
      const arr = Array.isArray(ids) ? ids : [];
      const normalized = Array.from(
        new Set(
          arr
            .map((n) => Number(n))
            .filter((n) => Number.isFinite(n) && n > 0)
        )
      ).sort((a, b) => a - b);
      if (normalized.length) {
        payload[cid] = normalized;
        total += normalized.length;
      }
    });
    return {
      payload: Object.keys(payload).length ? payload : null,
      total,
    };
  }, [selectedInvoiceIdsByCustomer]);

  const loadDestinations = useCallback(async () => {
    setDestLoading(true);
    try {
      const { data } = await api.get("/linegroup/destinations");
      const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
      setDestinations(items);
    } catch (e) {
      console.error("Failed to load destinations", e);
      MySwal.fire(L.loadDestinationsFail, e?.response?.data?.error || e?.message || "Error", "error");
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
      MySwal.fire(L.loadCustomersFail, e?.response?.data?.error || e?.message || "Error", "error");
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
      MySwal.fire(L.loadSchedulesFail, e?.response?.data?.error || e?.message || "Error", "error");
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
    const customer = customers.find((c) => String(c.id) === String(selectedCustomerId));
    const dest = destinations.find((d) => String(d.id) === String(selectedPeerId));
    if (!customer) {
      return MySwal.fire(L.notSelectCompanyTitle, L.notSelectCompanyText, "warning");
    }
    if (!dest) {
      return MySwal.fire(L.notSelectDestTitle, L.notSelectDestText, "warning");
    }
    setTargets((prev) => {
      const filtered = prev.filter((t) => String(t.customerId) !== String(customer.id));
      return [
        ...filtered,
        {
          customerId: Number(customer.id),
          customerName: customer.name,
          peerId: dest.id,
          destinationLabel: dest.label || dest.id,
          destinationType: dest.type,
        },
      ];
    });
    setSelectedCustomerId("");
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
    setMessageTemplate(L.defaultTemplate);
    setPeriodLabel("");
    setTargets([]);
    setIsActive(true);
    setEditingId(null);
    setManualDate(defaultMonthBase());
    setSelectedInvoiceIdsByCustomer({});
  };

  const loadScheduleToForm = (schedule) => {
    setSchedTime(ensureHHmm(schedule.time));
    const scheduleDay = schedule.dayOfMonth ?? schedule.params?.dayOfMonth ?? 5;
    setScheduleDate(schedule.params?.scheduleDate || fallbackScheduleDate(scheduleDay));
    setInvoiceStatus(schedule.params?.invoiceStatus || "issued");
    setNotificationDisabled(schedule.params?.notificationDisabled === true);
    setMessageTemplate(schedule.params?.messageTemplate || L.defaultTemplate);
    setPeriodLabel(schedule.params?.periodLabel || "");
    setIsActive(schedule.active !== false);

    const mappedTargets = Array.isArray(schedule.targets) ? schedule.targets : [];
    setTargets(
      mappedTargets.map((t) => {
        const customerId = t.customerId ?? t.companyId;
        const customer = customers.find((c) => String(c.id) === String(customerId));
        const dest = destinations.find((d) => String(d.id) === String(t.peerId));
        return {
          customerId: customerId,
          customerName: customer?.name || `Customer ${customerId}`,
          peerId: t.peerId,
          destinationLabel: dest?.label || t.peerId,
          destinationType: dest?.type || "unknown",
        };
      })
    );
    const storedSelection =
      schedule.params?.selectedInvoices ||
      schedule.params?.selectedInvoiceIds ||
      schedule.params?.selected_invoice_ids ||
      {};
    setSelectedInvoiceIdsByCustomer(normalizeSelectionObject(storedSelection));
    setEditingId(schedule.id);
  };

  const buildSchedulePayload = () => {
    const targetList = targetsPayload;
    if (!targetList.length) {
      MySwal.fire(L.noTargetsTitle, L.noTargetsText, "warning");
      return null;
    }
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(String(schedTime || ""))) {
      MySwal.fire(L.invalidTimeTitle, L.invalidTimeText, "warning");
      return null;
    }
    const scheduleDateObj = parseDateInput(scheduleDate);
    if (!scheduleDateObj) {
      MySwal.fire(L.invalidDateTitle, L.invalidDateText, "warning");
      return null;
    }
    const day = Number(scheduleDateObj.getDate());
    if (!Number.isFinite(day)) {
      MySwal.fire(L.invalidDayTitle, L.invalidDayText, "warning");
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
    const { payload: selectedPayload } = buildSelectedInvoicesPayload();
    if (selectedPayload) {
      payload.selectedInvoices = selectedPayload;
      payload.params = payload.params || {};
      payload.params.selectedInvoices = selectedPayload;
    } else if (payload?.params) {
      delete payload.params.selectedInvoices;
      delete payload.selectedInvoices;
    }
    setScheduleSaving(true);
    try {
      if (editingId) {
        await api.put(`/scheduler/lineflex-service-contract-invoice/${editingId}`, payload);
        MySwal.fire(L.savedTitle, L.savedText, "success");
      } else {
        await api.post(`/scheduler/lineflex-service-contract-invoice`, payload);
        MySwal.fire(L.createdTitle, L.createdText, "success");
      }
      resetForm();
      loadSchedules();
    } catch (e) {
      MySwal.fire(L.saveFailedTitle, e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setScheduleSaving(false);
    }
  };

  const handleDeleteSchedule = async (schedule) => {
    const { isConfirmed } = await MySwal.fire({
      icon: "warning",
      title: L.deleteScheduleTitle(schedule.id),
      text: L.deleteScheduleText,
      showCancelButton: true,
      confirmButtonText: L.deleteConfirm,
      cancelButtonText: L.cancel,
    });
    if (!isConfirmed) return;
    try {
      await api.delete(`/scheduler/lineflex-service-contract-invoice/${schedule.id}`);
      if (editingId === schedule.id) resetForm();
      loadSchedules();
    } catch (e) {
      MySwal.fire(L.deleteFailedTitle, e?.response?.data?.error || e?.message || "Error", "error");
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
        selectedInvoices:
          schedule.params?.selectedInvoices ||
          schedule.params?.selectedInvoiceIds ||
          schedule.params?.selected_invoice_ids,
        params: {
          messageTemplate: schedule.params?.messageTemplate,
          periodLabel: schedule.params?.periodLabel,
          scheduleDate: schedule.params?.scheduleDate,
          selectedInvoices:
            schedule.params?.selectedInvoices ||
            schedule.params?.selectedInvoiceIds ||
            schedule.params?.selected_invoice_ids,
        },
        active: !schedule.active,
      });
      loadSchedules();
    } catch (e) {
      MySwal.fire(L.updateFailedTitle, e?.response?.data?.error || e?.message || "Error", "error");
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
      if (data?.ok) {
        setPreviewResult(data);
        // Default: select none; user must tick invoices to send
        setSelectedInvoiceIdsByCustomer({});
      }
      else throw new Error(data?.error || "preview failed");
    } catch (e) {
      MySwal.fire(L.previewFailedTitle, e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleRunOnce = async () => {
    const payload = buildManualPayload();
    if (!payload) return;
    // Attach selected invoice IDs mapping (only customers with selections)
    const { payload: selectedPayload, total: selectedCount } = buildSelectedInvoicesPayload();
    if (selectedPayload) {
      payload.selectedInvoices = selectedPayload;
      payload.params = payload.params || {};
      payload.params.selectedInvoices = selectedPayload;
    }
    if (selectedCount === 0) {
      await MySwal.fire(L.noInvoicesSelectedTitle, L.noInvoicesSelectedText, "warning");
      return;
    }

    const { isConfirmed } = await MySwal.fire({
      icon: "question",
      title: L.confirmSendTitle,
      html: [
        L.confirmSendCompanies(targets.length),
        selectedCount > 0 ? L.confirmSelectedCount(selectedCount) : null,
        manualTargetMonth ? L.confirmInvoiceMonth(manualTargetMonth) : null,
      ]
        .filter(Boolean)
        .join("<br/>"),
      showCancelButton: true,
      confirmButtonText: L.sendNow,
      cancelButtonText: L.cancel,
    });
    if (!isConfirmed) return;
    setRunLoading(true);
    try {
      const { data } = await api.post(`/scheduler/lineflex-service-contract-invoice/run-once`, payload);
      if (data?.ok) {
        MySwal.fire(L.sentTitle, L.sentText(data.invoices, data.month), "success");
      } else {
        throw new Error(data?.error || "run failed");
      }
    } catch (e) {
      MySwal.fire(L.sendFailedTitle, e?.response?.data?.error || e?.message || "Error", "error");
    } finally {
      setRunLoading(false);
    }
  };

  const toggleInvoice = (customerId, invoiceId, checked) => {
    const key = String(customerId);
    setSelectedInvoiceIdsByCustomer((prev) => {
      const current = new Set((prev?.[key] || []).map((n) => Number(n)).filter(Number.isFinite));
      const idNum = Number(invoiceId);
      if (!Number.isFinite(idNum)) return prev || {};
      if (checked) current.add(idNum);
      else current.delete(idNum);
      return { ...prev, [key]: Array.from(current) };
    });
  };

  const toggleAllInvoicesForCustomer = (customerId, invoiceIds, checked) => {
    const key = String(customerId);
    const ids = (Array.isArray(invoiceIds) ? invoiceIds : [])
      .map((n) => Number(n))
      .filter(Number.isFinite);
    setSelectedInvoiceIdsByCustomer((prev) => {
      if (checked) return { ...prev, [key]: ids };
      const next = { ...(prev || {}) };
      next[key] = [];
      return next;
    });
  };

  const findTargetMeta = useCallback(
    (target) => targets.find((t) => String(t.customerId) === String(target.customerId ?? target.companyId) && String(t.peerId) === String(target.peerId)),
    [targets]
  );

  return (
    <div className="service-invoice-panel py-4">
      <div className="container-xl panel-container">
        {!compact && (
          <>
            <div className="panel-hero mb-4">
              <div className="hero-copy">
                <span className="hero-pill">LINE Automation</span>
                <h1 className="hero-title">Service Contract Invoice Scheduler</h1>
                <p className="hero-subtitle">{L.heroSubtitle}</p>
                <div className="hero-stats">
                  <div className="hero-stat">
                    <span className="stat-label">{L.statSelectedCompaniesLabel}</span>
                    <span className="stat-value">{targets.length}</span>
                  </div>
                  <div className="hero-stat">
                    <span className="stat-label">{L.statTotalDestinationsLabel}</span>
                    <span className="stat-value">{destinations.length}</span>
                  </div>
                  {scheduleSummary?.nextRun && (
                    <div className="hero-stat">
                      <span className="stat-label">{L.statNextRunLabel}</span>
                      <span className="stat-value">{formatDateTimeThai(scheduleSummary.nextRun)}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="hero-illustration d-none d-md-flex" aria-hidden="true">
                <div className="bubble bubble-lg" />
                <div className="bubble bubble-md" />
                <div className="bubble bubble-sm" />
              </div>
            </div>

            <div className="panel-info mb-4">
              <i className="bi bi-magic me-2" aria-hidden="true" />
              <span>{L.infoLine1} {L.infoLine2}</span>
            </div>
          </>
        )}

        <section className="panel-card mb-4">
          <div className="section-heading">
            <div>
              <span className="section-chip">{L.step1Chip}</span>
              <h5 className="section-title">{L.step1Title}</h5>
              <p className="section-subtitle">{L.step1Subtitle}</p>
            </div>
          </div>

          <div className="row g-3 align-items-end">
            <div className="col-lg-4 col-md-6">
              <label className="form-label">{L.searchCompanyLabel}</label>
              <input
                type="text"
                className="form-control form-control-modern"
                placeholder={L.searchPlaceholder}
                value={customerQuery}
                onChange={(e) => setCustomerQuery(e.target.value)}
              />
            </div>
            <div className="col-lg-4 col-md-6">
              <label className="form-label">{L.selectCompanyLabel}</label>
              <select
                className="form-select form-control-modern"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                disabled={customerLoading}
              >
                <option value="">{L.selectCompanyPlaceholder}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.taxId ? ` (${c.taxId})` : ""}
                  </option>
                ))}
              </select>
              {customerLoading && <div className="form-text text-muted">กำลังโหลดรายชื่อ...</div>}
            </div>
            <div className="col-lg-3 col-md-6">
              <label className="form-label">{L.lineDestLabel}</label>
              <select
                className="form-select form-control-modern"
                value={selectedPeerId}
                onChange={(e) => setSelectedPeerId(e.target.value)}
                disabled={destLoading}
              >
                <option value="">{L.lineDestPlaceholder}</option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label || d.id} ({d.type})
                  </option>
                ))}
              </select>
              {destLoading && <div className="form-text text-muted">กำลังโหลดปลายทาง...</div>}
            </div>
            <div className="col-lg-1 col-md-6 d-grid">
              <button className="btn btn-primary btn-add-target" type="button" onClick={handleAddTarget}>
                เพิ่ม
              </button>
            </div>
          </div>

          <div className="mt-4">
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
              <div className="fw-semibold text-muted text-uppercase small tracking-wide">รายชื่อที่เลือก</div>
              <span className="badge badge-soft-primary rounded-pill">{targets.length} บริษัท</span>
            </div>
            {targets.length ? (
              <div className="table-responsive panel-table">
                <table className="table table-modern align-middle">
                  <thead>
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
                          <div className="fw-semibold">{t.customerName}</div>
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
              <div className="empty-state">
                <i className="bi bi-people" aria-hidden="true" />
                <div>ยังไม่มีบริษัทที่เลือก</div>
              </div>
            )}
          </div>
        </section>

        <section className="panel-card mb-4">
          <div className="section-heading">
            <div>
              <span className="section-chip">{L.step2Chip}</span>
              <h5 className="section-title">{L.step2Title}</h5>
              <p className="section-subtitle">{L.step2Subtitle}</p>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-lg-3 col-md-4">
              <label className="form-label">{L.sendTimeLabel}</label>
              <input
                type="time"
                className="form-control form-control-modern"
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
              />
            </div>
            <div className="col-lg-4 col-md-5">
              <label className="form-label">{L.sendDateLabel}</label>
              <input
                type="date"
                className="form-control form-control-modern"
                value={scheduleDate}
                onChange={(e) => setScheduleDate(e.target.value)}
              />
              <div className="form-text">{L.autoSendHelp}</div>
            </div>
            <div className="col-lg-3 col-md-4">
              <label className="form-label">{L.invoiceStatusLabel}</label>
              <input
                type="text"
                className="form-control form-control-modern"
                value={invoiceStatus}
                onChange={(e) => setInvoiceStatus(e.target.value)}
              />
              <div className="form-text">{L.invoiceStatusHelp}</div>
            </div>
          </div>

          <div className="row g-3 mt-1">
            <div className="col-lg-6">
              <label className="form-label">{L.templateLabel}</label>
              <textarea
                className="form-control form-control-modern"
                rows={3}
                value={messageTemplate}
                onChange={(e) => setMessageTemplate(e.target.value)}
              />
              <div className="form-text">
                {L.templateHelpPrefix} {'{invoiceRef}'}, {'{invoiceDate}'}, {'{dueDate}'}, {'{customerName}'}, {'{companyName}'}, {'{amount}'}, {'{amountTHB}'}, {'{period}'}
              </div>
            </div>
            <div className="col-lg-3 col-md-6">
              <label className="form-label">{L.periodLabel}</label>
              <input
                type="text"
                className="form-control form-control-modern"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder={L.periodPlaceholder}
              />
              <div className="form-text">{L.periodHelp}</div>
            </div>
            <div className="col-lg-3 col-md-6">
              <div className="form-check mt-4 pt-2">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="notifyOff"
                  checked={notificationDisabled}
                  onChange={(e) => setNotificationDisabled(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="notifyOff">{L.notifyOffLabel}</label>
              </div>
              <div className="form-check mt-2">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="scheduleActive"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <label className="form-check-label" htmlFor="scheduleActive">{L.scheduleActiveLabel}</label>
              </div>
            </div>
          </div>

          {scheduleSummary && (
            <div className="highlight-card mt-4">
              <div className="fw-semibold">{L.nextRunPrefix} {formatDateTimeThai(scheduleSummary.nextRun)}</div>
              {scheduleSummary.invoiceMonth && <div>{L.willFetchMonthPrefix} {scheduleSummary.invoiceMonth}</div>}
            </div>
          )}

          <div className="d-flex flex-wrap gap-2 mt-4">
            <button className="btn btn-success" type="button" onClick={handleSaveSchedule} disabled={scheduleSaving}>
              {scheduleSaving ? L.saving : editingId ? L.saveChanges : L.createSchedule}
            </button>
            {editingId && (
              <button className="btn btn-outline-secondary" type="button" onClick={resetForm}>
                {L.cancelEdit}
              </button>
            )}
          </div>
        </section>

        {!compact && (
          <>
            <section className="panel-card mb-4">
              <div className="section-heading">
                <div>
                  <span className="section-chip">{L.step3Chip}</span>
                  <h5 className="section-title">{L.step3Title}</h5>
                  <p className="section-subtitle">{L.step3Subtitle}</p>
                </div>
              </div>

          <div className="row g-3 align-items-end">
            <div className="col-lg-3 col-md-4">
              <label className="form-label">{L.baseDateLabel}</label>
              <input
                type="date"
                className="form-control form-control-modern"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
              />
              {manualTargetMonth && <div className="form-text">{L.willUseMonthPrefix} {manualTargetMonth}</div>}
            </div>
            <div className="col-lg-9 col-md-8 d-flex flex-wrap gap-2">
              <button className="btn btn-outline-primary" type="button" onClick={handlePreview} disabled={previewLoading}>
                {previewLoading ? L.previewing : L.preview}
              </button>
              <button className="btn btn-primary" type="button" onClick={handleRunOnce} disabled={runLoading}>
                {runLoading ? L.sending : L.sendNow}
              </button>
            </div>
          </div>

          {previewResult && (
            <div className="mt-4">
              <div className="highlight-card neutral">
                <div className="fw-semibold">{L.previewMonthPrefix} {previewResult.month}</div>
                <div>{L.previewInvoiceStatusPrefix} {previewResult.invoiceStatus}</div>
                <div>{L.previewTotalInvoicesPrefix} {previewResult.summary?.totalInvoices || 0}</div>
                <div>
                  {L.previewCompaniesWithInvoicesPrefix} {(previewResult.summary?.customersWithInvoices ?? previewResult.summary?.companiesWithInvoices ?? 0)} / {targets.length}
                </div>
                <div>{L.totalAmountPrefix} {toCurrency(previewResult.summary?.totalAmount || 0)}</div>
              </div>
              {previewResult.targets.map((entry, idx) => {
                const meta = findTargetMeta(entry.target) || entry.target;
                const hasInvoices = Array.isArray(entry.invoices) && entry.invoices.length > 0;
                return (
                  <div
                    className="panel-subcard mb-3"
                    key={`${entry.target.customerId ?? entry.target.companyId}-${entry.target.peerId}-${idx}`}
                  >
                    <div className="panel-subcard__header">
                      <div>
                        <div className="fw-semibold">
                          {meta.customerName ?? meta.companyName ?? `Customer ${entry.target.customerId ?? entry.target.companyId}`}
                        </div>
                        <div className="small text-muted">{L.sendToPrefix} {meta.destinationLabel || entry.target.peerId}</div>
                      </div>
                      <span className={`badge ${hasInvoices ? "bg-success" : "bg-secondary"}`}>
                        {hasInvoices ? `${entry.invoices.length} ${L.itemsSuffix}` : L.noInvoices}
                      </span>
                    </div>
                    <div className="panel-subcard__body">
                      {hasInvoices ? (
                        <div className="table-responsive panel-table">
                          <table className="table table-modern table-sm">
                            <thead>
                              <tr>
                                <th style={{ width: 40 }}>
                                  {/* Select all for this customer */}
                                  <input
                                    type="checkbox"
                                    className="form-check-input"
                                    checked={(() => {
                                      const cid = String(entry.target.customerId ?? entry.target.companyId);
                                      const sel = selectedInvoiceIdsByCustomer?.[cid] || [];
                                      return sel.length > 0 && sel.length === (entry.invoices?.length || 0);
                                    })()}
                                    onChange={(e) => {
                                      const cid = entry.target.customerId ?? entry.target.companyId;
                                      const ids = (entry.invoices || []).map((inv) => inv.id);
                                      toggleAllInvoicesForCustomer(cid, ids, e.target.checked);
                                    }}
                                  />
                                </th>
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
                                  <td>
                                    <input
                                      type="checkbox"
                                      className="form-check-input"
                                      checked={(() => {
                                        const cid = String(entry.target.customerId ?? entry.target.companyId);
                                        const sel = selectedInvoiceIdsByCustomer?.[cid] || [];
                                        return sel.includes(Number(inv.id));
                                      })()}
                                      onChange={(e) =>
                                        toggleInvoice(entry.target.customerId ?? entry.target.companyId, inv.id, e.target.checked)
                                      }
                                    />
                                  </td>
                                  <td>{inv.invoice_ref || inv.id}</td>
                                  <td>{inv.invoice_date ? String(inv.invoice_date).slice(0, 10) : "-"}</td>
                                  <td>{inv.due_date ? String(inv.due_date).slice(0, 10) : "-"}</td>
                                  <td>{toCurrency(inv.total)}</td>
                                  <td>
                                    <code className="small">{entry.messages?.[i] || ""}</code>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="empty-state">
                          <i className="bi bi-inboxes" aria-hidden="true" />
                          <div>{L.noInvoicesForCompanyMonth}</div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
            </section>

            <section className="panel-card mb-4">
              <div className="section-heading">
                <div>
                  <span className="section-chip">Overview</span>
                  <h5 className="section-title">{L.schedulesTitle}</h5>
                  <p className="section-subtitle">{L.schedulesSubtitle}</p>
                </div>
              </div>

          {scheduleLoading ? (
            <div className="empty-state">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">กำลังโหลด...</span>
              </div>
              <div>กำลังโหลด...</div>
            </div>
          ) : schedules.length ? (
            <div className="table-responsive panel-table">
              <table className="table table-modern table-sm align-middle">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>เวลา</th>
                    <th>วันที่ส่ง</th>
                    <th>{L.invoiceStatusHeader}</th>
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
                        <div className="d-flex flex-wrap gap-2">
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
            <div className="empty-state">
              <i className="bi bi-calendar2-check" aria-hidden="true" />
              <div>{L.noSchedulesText}</div>
            </div>
          )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
