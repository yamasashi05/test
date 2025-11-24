import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import * as XLSX from "xlsx";
import CreatableSelect from "react-select/creatable";
import LineChat from "../Line/LineChat";
import ServiceContractInvoicePanel from "../Line/ServiceContractInvoicePanel";
import useLanguage from "../Components/useLanguage";
import api from "../api"; // Keep if used elsewhere, though axios is used directly below
import {
  Container,
  Row,
  Col,
  Card,
  Button,
  Form,
  Modal,
  Alert,
  Spinner,
  OverlayTrigger,
  Tooltip,
  Badge,
  Table,
  ListGroup,
} from "react-bootstrap";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import ReceiptForm from "../Finance/ReceiptForm";
import "./ServiceContract.css";

const MySwal = withReactContent(Swal);

// --- 1. Setup STRINGS (Dictionary) ---
const STRINGS = {
  en: {
    // Page Header
    pageTitle: "Service Contracts",
    pageSubtitle: "Manage COA items (G1/G2) mapped to companies",
    refresh: "Refresh",
    
    // Metrics Cards
    companies: "Companies",
    totalCompanies: "Total Companies",
    total: "Total",
    companyUnit: "Co.",
    companiesWithContracts: "Companies with Contracts",
    contractsUnit: "Contracts",
    companiesNoContract: "Companies without Contracts",
    readyForInvoice: "Ready for Invoicing",
    invoiced: "Invoiced",
    withReceipts: "With Receipts",
    totalAmount: "Total Contract Amount",
    average: "Average",
    bahtPerItem: "THB / Payable Item",

    // Search & Filter
    searchCompanyLabel: "Search Company",
    searchCompanyPlaceholder: "Type company name or Tax ID...",
    serviceLabel: "Service Items",
    allServices: "All Services",
    manage: "Manage",
    showSelectedOnly: "Showing {n} selected items",
    showAllG1G2: "Showing all G1/G2 products",
    createBtn: "Create",
    exportExcel: "Export Excel",

    // Table
    tblNo: "No.",
    tblCompany: "Company Name",
    tblContractNo: "Contract No.",
    tblServices: "Services",
    tblStatus: "Status",
    tblActions: "Actions",
    tblTaxId: "Tax ID",
    tblTotalContract: "Total Contract:",
    
    // Status Badges
    stHasContract: "Has Contract",
    stNoContract: "No Contract",
    stHasInvoice: "Invoiced",
    stNoInvoice: "Not Invoiced",
    stLinkedSME: "SME Linked",
    stNoSME: "No SME Link",
    stSme: "SME",

    // Actions
    actCreateInv: "Create Inv.",
    actCreated: "Created",
    actCreating: "Creating...",
    actReceipt: "Payment",
    actManage: "Manage",
    actSchedule: "Schedule",
    
    // Tooltips / Warnings
    tipInvCreated: "Created (IV: {ref})",
    tipNoHeader: "Preparing monthly data...",
    tipNoSme: "Please link SME issuer first",
    tipNoPayable: "No payable contract items",
    tipCreating: "Creating Invoice...",
    tipReady: "Create invoice from this month's contract",

    // Modals (Common)
    close: "Close",
    save: "Save",
    cancel: "Cancel",
    confirm: "Confirm",
    loading: "Loading...",
    
    // Contract Modal
    modContractTitle: "Service Contract",
    modCreateTitle: "Create New Contract",
    modSelectCompany: "Select Company",
    modFindCompany: "Find company by name or Tax ID",
    modFoundComp: "Found {n} companies ready for setup",
    modNoComp: "No companies found",
    modContractDate: "Contract Date",
    modExpireDate: "Expire Date",
    modContractNo: "Contract Number",
    modCompanyInfo: "COMPANY",
    modReadyInv: "Ready for Monthly Invoice",
    modWaitInv: "Waiting for Invoice",
    modSmeLinkTitle: "Link SME Issuer",
    modSmeLinkDesc: "Select the SME company used for issuing invoices",
    modSmeLabel: "SME Company",
    modSmeSearch: "Search/Select SME...",
    modSmeSave: "Save Link",
    modSmeLinking: "Linking...",
    modAddItems: "Add Contract Items",
    modSelectedTitle: "Selected Contract Items",
    modSelectedDesc: "Enter monthly amount for each product",
    modSelectNote: "Select only necessary items to reduce clutter",
    modNoSelected: "No items selected yet",
    modColItem: "Item",
    modColAmount: "Amount/Month (THB)",
    modTotalSave: "Total to Save",
    modSaveNote: "* System saves only 'checked' items with amounts and source link.",
    modSourceUrl: "Contract Source URL",
    modOpenLink: "Open Link",
    modNoLink: "No link attached",

    // Picker Modal
    pickTitle: "Pick Contract Items (G1/G2)",
    pickSearch: "Type name or code (e.g. Service... / G101)...",
    pickSubtitle: "Showing G1/G2 COA — Found {n} items",
    pickNoItems: "No COA (G1/G2) items found",
    pickNote: "* Check to add/remove from bound list, then click 'Confirm'",

    // Product Picker (Filter)
    prodPickTitle: "Filter G1/G2 Products to Display",
    prodPickAll: "Select All",
    prodPickClear: "Clear Selection",

    // Export Modal
    expTitle: "Select Fields to Export",
    expBtn: "Export",

    // SweetAlerts
    swalErrTitle: "Error",
    swalSuccessTitle: "Success",
    swalInvCreated: "Invoice Created",
    swalInvExists: "Invoice Already Exists",
    swalSmeLinked: "Company Linked",
    swalSmeUnlinked: "Unlinked",
    swalSaveSuccess: "Contract Saved Successfully",
    swalExportSuccess: "Export Successful",
    swalNoExport: "No data to export",
    
    // Invoice Preview HTML Labels
    lblCustomer: "Customer:",
    lblSme: "SME (Issuer):",
    lblMonth: "Month:",
    lblItems: "Contract Items ({n} items)",
    lblTotal: "Total:",
    lblInvSend: "Invoice Sending Date",
    lblInvCreate: "Invoice Date (Created)",
    lblDue: "Due Date",
    lblNote: "* Invoice will be created from all items with amount > 0",
    
    // Automation
    autoInvTitle: "Auto Invoice Summary",
    autoRecTitle: "Auto Receipt Summary",
    lblAll: "Total:",
    lblSuccess: "Success:",
    lblSkip: "Skipped:",
    lblErr: "Error:",
    
    receiptTitle: "Create Receipt for",
  },
  th: {
    // Page Header
    pageTitle: "สัญญาการบริการ",
    pageSubtitle: "จัดการรายการ COA กลุ่ม G1/G2 ที่ผูกกับแต่ละบริษัท",
    refresh: "รีเฟรช",

    // Metrics Cards
    companies: "บริษัททั้งหมด",
    totalCompanies: "บริษัททั้งหมด",
    total: "ทั้งหมด",
    companyUnit: "บริษัท",
    companiesWithContracts: "บริษัทที่มีสัญญาจ้าง",
    contractsUnit: "สัญญา",
    companiesNoContract: "บริษัทที่ยังไม่มีสัญญา",
    readyForInvoice: "พร้อมสร้างใบแจ้งหนี้",
    invoiced: "สร้างแล้ว",
    withReceipts: "มีใบเสร็จแล้ว",
    totalAmount: "ยอดสัญญาที่เป็นจำนวนเงิน",
    average: "เฉลี่ย",
    bahtPerItem: "บาท/รายการที่ชำระได้",

    // Search & Filter
    searchCompanyLabel: "ค้นหาบริษัท",
    searchCompanyPlaceholder: "พิมพ์ชื่อบริษัทหรือเลขผู้เสียภาษี...",
    serviceLabel: "รายการบริการ",
    allServices: "บริการทั้งหมด",
    manage: "จัดการ",
    showSelectedOnly: "แสดงเฉพาะ {n} รายการที่เลือก",
    showAllG1G2: "แสดงทุกผลิตภัณฑ์ G1/G2",
    createBtn: "สร้าง",
    exportExcel: "ส่งออก Excel",

    // Table
    tblNo: "No.",
    tblCompany: "ชื่อบริษัท",
    tblContractNo: "เลขที่สัญญา",
    tblServices: "บริการ",
    tblStatus: "สถานะ",
    tblActions: "การจัดการ",
    tblTaxId: "เลขผู้เสียภาษี",
    tblTotalContract: "ยอดรวมสัญญา:",

    // Status Badges
    stHasContract: "มีสัญญาจ้าง",
    stNoContract: "ยังไม่มีสัญญา",
    stHasInvoice: "มีใบแจ้งหนี้แล้ว",
    stNoInvoice: "ยังไม่สร้างใบแจ้งหนี้",
    stLinkedSME: "เชื่อม SME แล้ว",
    stNoSME: "ยังไม่เชื่อม SME",
    stSme: "SME",

    // Actions
    actCreateInv: "สร้าง Invoice",
    actCreated: "สร้างแล้ว",
    actCreating: "กำลังสร้าง...",
    actReceipt: "รับชำระเงิน",
    actManage: "จัดการสัญญา",
    actSchedule: "ตั้งค่ากำหนดการ",

    // Tooltips / Warnings
    tipInvCreated: "สร้างแล้ว (IV: {ref})",
    tipNoHeader: "กำลังเตรียมข้อมูลหัวข้อของเดือนนี้",
    tipNoSme: "โปรดเชื่อมบริษัท SME ผู้ออกบิลก่อน",
    tipNoPayable: "ไม่มีรายการสัญญาจ้างที่เป็นจำนวนเงิน",
    tipCreating: "กำลังสร้างใบแจ้งหนี้...",
    tipReady: "สร้างใบแจ้งหนี้จากสัญญาจ้างของเดือนนี้",

    // Modals (Common)
    close: "ปิด",
    save: "บันทึก",
    cancel: "ยกเลิก",
    confirm: "ตกลง",
    loading: "กำลังโหลด...",

    // Contract Modal
    modContractTitle: "สัญญาการบริการ",
    modCreateTitle: "สร้างสัญญาใหม่",
    modSelectCompany: "เลือกบริษัทที่ต้องการสร้างสัญญา",
    modFindCompany: "ค้นหาด้วยชื่อบริษัทหรือเลขประจำตัวผู้เสียภาษี",
    modFoundComp: "พบ {n} บริษัทที่พร้อมสำหรับการตั้งค่าสัญญา",
    modNoComp: "ไม่พบบริษัทตามเงื่อนไขการค้นหา",
    modContractDate: "วันที่เริ่มสัญญา (Contract Date)",
    modExpireDate: "วันที่สิ้นสุด (Expire Date)",
    modContractNo: "เลขที่สัญญา",
    modCompanyInfo: "บริษัท",
    modReadyInv: "มีใบแจ้งหนี้ประจำเดือนแล้ว",
    modWaitInv: "รอสร้างใบแจ้งหนี้",
    modSmeLinkTitle: "เชื่อมบริษัท SME ผู้ออกบิล",
    modSmeLinkDesc: "เลือกบริษัทที่ต้องการใช้สำหรับการออกใบแจ้งหนี้",
    modSmeLabel: "บริษัท SME",
    modSmeSearch: "ค้นหา/เลือกบริษัท SME...",
    modSmeSave: "บันทึกการเชื่อม",
    modSmeLinking: "กำลังเชื่อม...",
    modAddItems: "เพิ่มรายการสัญญา",
    modSelectedTitle: "รายการสัญญาที่เลือก",
    modSelectedDesc: "กรอกจำนวนเงินต่อเดือนสำหรับแต่ละผลิตภัณฑ์",
    modSelectNote: "เลือกเฉพาะที่จำเป็น เพื่อลดความหนาแน่นของข้อมูล",
    modNoSelected: "ยังไม่มีรายการที่ถูกเลือก",
    modColItem: "หัวข้อ",
    modColAmount: "จำนวนเงิน/เดือน (บาท)",
    modTotalSave: "ยอดรวมที่จะบันทึก",
    modSaveNote: "* ระบบจะบันทึกเฉพาะรายการที่ “ถูกเลือกไว้” พร้อมจำนวนเงิน และลิงก์ที่มาระดับสัญญา (ทั้งชุด)",
    modSourceUrl: "ลิงก์ต้นทางสัญญา",
    modOpenLink: "เปิดลิงก์สัญญา",
    modNoLink: "ยังไม่มีการแนบลิงก์",

    // Picker Modal
    pickTitle: "เลือกสัญญา (COA กลุ่ม G1/G2)",
    pickSearch: "พิมพ์ชื่อหรือรหัส (เช่น ค่าบริการ… / G101)…",
    pickSubtitle: "แสดงเฉพาะ COA กลุ่ม G1/G2 — พบ {n} รายการ",
    pickNoItems: "ไม่พบรายการ COA (G1/G2)",
    pickNote: "* กดติ๊กเพื่อเพิ่ม/เอาออกจากรายการที่ผูกไว้ จากนั้น “ตกลง”",

    // Product Picker (Filter)
    prodPickTitle: "เลือกผลิตภัณฑ์ G1/G2 ที่จะแสดง",
    prodPickAll: "เลือกทั้งหมด",
    prodPickClear: "ล้างการเลือก",

    // Export Modal
    expTitle: "เลือกฟิลด์ที่จะส่งออก",
    expBtn: "ส่งออก",

    // SweetAlerts
    swalErrTitle: "เกิดข้อผิดพลาด",
    swalSuccessTitle: "สำเร็จ",
    swalInvCreated: "สร้างใบแจ้งหนี้สำเร็จ",
    swalInvExists: "มีใบแจ้งหนี้อยู่แล้ว",
    swalSmeLinked: "เชื่อมบริษัทสำเร็จ",
    swalSmeUnlinked: "ลบการเชื่อมแล้ว",
    swalSaveSuccess: "บันทึกสัญญาจ้างสำเร็จ",
    swalExportSuccess: "ส่งออกไฟล์สำเร็จ",
    swalNoExport: "ไม่มีข้อมูลให้ส่งออก",

    // Invoice Preview HTML Labels
    lblCustomer: "บริษัทลูกค้า:",
    lblSme: "SME (ผู้ออกบิล):",
    lblMonth: "เดือน:",
    lblItems: "รายการสัญญาจ้าง ({n} รายการ)",
    lblTotal: "ยอดรวม:",
    lblInvSend: "Invoice Sending Date",
    lblInvCreate: "Invoice Date (Created)",
    lblDue: "Due Date",
    lblNote: "* ใบแจ้งหนี้จะสร้างจากสัญญาจ้างที่มีจำนวนเงินมากกว่า 0 ทั้งหมด",

    // Automation
    autoInvTitle: "สรุปการสร้างใบแจ้งหนี้อัตโนมัติ",
    autoRecTitle: "สรุปการสร้างใบเสร็จอัตโนมัติ",
    lblAll: "ทั้งหมด:",
    lblSuccess: "สำเร็จ:",
    lblSkip: "ข้าม:",
    lblErr: "ผิดพลาด:",
    
    receiptTitle: "ออกใบเสร็จให้บริษัท",
  },
};

// Helper to escape HTML
const esc = (s = "") =>
  String(s).replace(
    /[&<>"']/g,
    (match) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        match
      ])
  );

const normalizeCoa = (raw = []) =>
  (Array.isArray(raw) ? raw : [])
    .map((r) => ({
      sub_account_id: r.sub_account_id ?? r.sub ?? "",
      code: r.code ?? r.product_code ?? "",
      name: r.name ?? r.product_name ?? r.product_code ?? "",
    }))
    .filter((i) => i.sub_account_id && i.code);

const toSafeUrl = (input) => {
  const value = String(input || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  if (/^www\./i.test(value)) return `https://${value}`;
  try {
    return new URL(value).href;
  } catch {
    return "";
  }
};

const formatNumber = (value) => {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return "0";
  return amount.toLocaleString("th-TH");
};

const formatCurrency = (value) => {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return "0.00";
  return amount.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

const toIsoDateString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const addDaysToIso = (isoDate, days) => {
  if (!isoDate) return "";
  const reference = new Date(isoDate);
  if (Number.isNaN(reference.getTime())) return "";
  reference.setDate(reference.getDate() + Number(days || 0));
  return toIsoDateString(reference);
};

const computeInvoiceAndDueDates = (inputDate = new Date()) => {
  let reference =
    inputDate instanceof Date ? new Date(inputDate) : new Date(inputDate);
  if (Number.isNaN(reference.getTime())) {
    reference = new Date();
  }

  const sendDate = new Date(reference.getFullYear(), reference.getMonth(), 5);
  if (reference.getDate() > 5) {
    sendDate.setMonth(sendDate.getMonth() + 1);
  }
  sendDate.setHours(0, 0, 0, 0);

  const invoiceSendIso = toIsoDateString(sendDate);
  const invoiceCreatedIso = toIsoDateString(new Date());
  const dueIso = addDaysToIso(invoiceSendIso, 7);
  return {
    invoiceCreatedDate: invoiceCreatedIso,
    invoiceSendDate: invoiceSendIso,
    invoiceDate: invoiceCreatedIso, 
    dueDate: dueIso,
  };
};

const companyName = (company) =>
  String(company?.name || company?.company_name || company?.companyName || "");

const companyTaxId = (company) =>
  String(company?.tax_id ?? company?.taxid ?? company?.taxId ?? "");

const LOCAL_STORAGE_KEY = "serviceContractSelectedProducts";
const EXPORT_FIELDS_STORAGE_KEY = "serviceContractExportFields";

// (Keep EXPORT_FIELD_DEFINITIONS as is, but labels are keys now)
const EXPORT_FIELD_DEFINITIONS = [
  { key: "Company Name", label: "Company Name", width: 36 },
  { key: "Tax ID", label: "Tax ID", width: 18 },
  { key: "Product Code", label: "Product Code", width: 18 },
  { key: "Product Name", label: "Product Name", width: 32 },
  { key: "Sub Account", label: "Sub Account", width: 14 },
  { key: "Amount (THB)", label: "Amount (THB)", width: 18 },
  { key: "Notes", label: "Notes", width: 32 },
  { key: "Start Date", label: "Start Date", width: 16 },
  { key: "End Date", label: "End Date", width: 16 },
  { key: "Invoice Ref", label: "Invoice Ref", width: 20 },
  { key: "SME Company", label: "SME Company", width: 20 },
  { key: "Has Invoice", label: "Has Invoice", width: 14 },
  { key: "Receipts", label: "Receipts", width: 32 },
  { key: "Contract Source URL", label: "Contract Source URL", width: 40 },
];

const buildDefaultExportSelection = () =>
  EXPORT_FIELD_DEFINITIONS.reduce((acc, field) => {
    acc[field.key] = true;
    return acc;
  }, {});

const ALLOWED_CONTRACT_SUBS = ["G1", "G2"];

const isAllowedSub = (value) =>
  ALLOWED_CONTRACT_SUBS.includes(String(value || "").toUpperCase());

const sanitizeContractItems = (items = [], allowedCodesSet) => {
  const allowedSet =
    allowedCodesSet instanceof Set
      ? allowedCodesSet
      : new Set(allowedCodesSet || []);
  return (Array.isArray(items) ? items : [])
    .map((item) => ({
      ...item,
      product_code: item?.product_code || item?.code,
    }))
    .filter((item) => {
      const code = item.product_code;
      const sub = String(item?.sub_account_id || "").toUpperCase();
      if (code && allowedSet.size > 0 && allowedSet.has(code)) return true;
      return ALLOWED_CONTRACT_SUBS.includes(sub);
    });
};

const getContractNumberFromItem = (item = {}) =>
  item?.contract_number ||
  item?.contract_no ||
  item?.contractNo ||
  item?.contractNumber ||
  item?.contract_ref ||
  item?.contractRef ||
  item?.document_number ||
  item?.reference_no ||
  item?.referenceNo ||
  item?.reference ||
  item?.number ||
  "";

const normalizeDateInput = (value) => {
  if (!value) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().split("T")[0];
    }
    return "";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().split("T")[0];
};

export default function ServiceContract() {
  const { language } = useLanguage();
  const L = STRINGS[language] || STRINGS.en;
  
  // Modal Titles & Placeholders updates
  useEffect(() => {
    try {
      const openModal = document.querySelector(".modal.show");
      if (openModal) {
        const inputs = openModal.querySelectorAll('input[placeholder]');
        inputs.forEach((inp) => {
            // Basic check to see if it's a search input
            if(inp.placeholder && (inp.placeholder.includes("...") || inp.placeholder.includes("ค้นหา"))) {
                // Optional: refine this logic if needed
            }
        });
      }
    } catch (_) {}
  }, [language]);


  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [contractSummary, setContractSummary] = useState({});
  const [contractDetails, setContractDetails] = useState({});
  const contractHeaders = contractDetails;
  const setContractHeaders = setContractDetails;
  const [searchTerm, setSearchTerm] = useState("");
  const [period, setPeriod] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });

  const [catalog, setCatalog] = useState([]);
  const [showProductPicker, setShowProductPicker] = useState(false);
  const [productPickerSearch, setProductPickerSearch] = useState("");
  const [selectedProductCodes, setSelectedProductCodes] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      const decoded = JSON.parse(saved || "[]");
      return Array.isArray(decoded) ? decoded : [];
    } catch {
      return [];
    }
  });
  const [activeProductFilter, setActiveProductFilter] = useState(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFieldSelection, setExportFieldSelection] = useState(() => {
    try {
      const saved = localStorage.getItem(EXPORT_FIELDS_STORAGE_KEY);
      const parsed = JSON.parse(saved || "{}");
      const defaults = buildDefaultExportSelection();
      Object.keys(defaults).forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(parsed, key)) {
          defaults[key] = !!parsed[key];
        }
      });
      return defaults;
    } catch {
      return buildDefaultExportSelection();
    }
  });
  
  const [batchInvoiceDate, setBatchInvoiceDate] = useState("");
  const [batchDueDate, setBatchDueDate] = useState("");
  const [batchCreateSubmitting, setBatchCreateSubmitting] = useState(false); // Kept for state shape
  const [batchSelectedCompanyIds, setBatchSelectedCompanyIds] = useState([]);
  const [batchSelectedProducts, setBatchSelectedProducts] = useState([]);
  const [batchValidationError, setBatchValidationError] = useState("");
  const [batchProductSearch, setBatchProductSearch] = useState("");

  const [contractModalCompany, setContractModalCompany] = useState(null);
  const [contractBusy, setContractBusy] = useState(false);
  const [contractSelected, setContractSelected] = useState([]);
  const [contractAmount, setContractAmount] = useState({});
  const [contractSourceUrl, setContractSourceUrl] = useState("");
  const [contractNumber, setContractNumber] = useState("");
  const [contractSearch, setContractSearch] = useState("");
  const [showContractPicker, setShowContractPicker] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);
  const [contractModalMode, setContractModalMode] = useState("manage");
  const [quickContractSearch, setQuickContractSearch] = useState("");
  const [showScheduleModal, setShowScheduleModal] = useState(false);

  const [smeOptions, setSmeOptions] = useState([]);
  const [smeSelected, setSmeSelected] = useState(null);
  const [smeBusy, setSmeBusy] = useState(false);
  const [smeSaving, setSmeSaving] = useState(false);

  const isCreateMode = contractModalMode === "create";

  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptCompany, setReceiptCompany] = useState(null);
  const [receiptInvoiceId, setReceiptInvoiceId] = useState(null);
  const [receiptsByCompany, setReceiptsByCompany] = useState({});
  const [invoiceCreatingId, setInvoiceCreatingId] = useState(null);
  const [autoInvoiceRunning, setAutoInvoiceRunning] = useState(false);
  const [autoInvoiceProgress, setAutoInvoiceProgress] = useState({
    current: 0,
    total: 0,
  });
  const [autoReceiptRunning, setAutoReceiptRunning] = useState(false);
  const [autoReceiptProgress, setAutoReceiptProgress] = useState({
    current: 0,
    total: 0,
  });

  const token = localStorage.getItem("token");
  const navigate = useNavigate();
  const location = useLocation();
  const autoOpenRef = useRef(null);
  const smeLinkSyncRef = useRef(null);
  const receiptsLoadedRef = useRef(new Set());
  const skipAutoDueDateRef = useRef(false);

  useEffect(() => {
    if (language !== "en") return;
    try {
      const openModal = document.querySelector(".modal.show");
      if (openModal) {
        const titleEl = openModal.querySelector(".modal-title");
        if (titleEl && typeof companyName === "function") {
          titleEl.textContent = `${L.receiptTitle} - ${
            companyName(receiptCompany) || "-"
          }`;
        }
      }
    } catch (_) {}
  }, [language, showReceiptModal, receiptCompany, L]);

  useEffect(() => {
    if (!batchInvoiceDate) return;
    if (skipAutoDueDateRef.current) {
      skipAutoDueDateRef.current = false;
      return;
    }
    const contractDate = new Date(batchInvoiceDate);
    if (Number.isNaN(contractDate.getTime())) return;
    const dueDate = new Date(contractDate);
    dueDate.setFullYear(dueDate.getFullYear() + 1);
    setBatchDueDate(dueDate.toISOString().split("T")[0]);
  }, [batchInvoiceDate]);

  const monthValue = useMemo(
    () => `${period.year}-${String(period.month).padStart(2, "0")}`,
    [period]
  );

  const currentSmeLinkKey = useMemo(() => {
    if (!contractModalCompany) return null;
    const header = contractHeaders[contractModalCompany.id];
    const linkId = header?.sme_company_id;
    if (linkId == null || linkId === "") return null;
    return `${contractModalCompany.id}:${linkId}`;
  }, [contractModalCompany, contractHeaders]);
  useEffect(() => {
    setContractHeaders({});
  }, [monthValue]);
  const allowedCodeSet = useMemo(
    () => new Set(catalog.map((item) => item.code)),
    [catalog]
  );

  const sanitizeItems = useCallback(
    (items) => sanitizeContractItems(items, allowedCodeSet),
    [allowedCodeSet]
  );

  const sanitizeContractDetail = useCallback(
    (data = {}) => {
      const sanitizedItems = sanitizeItems(data?.items);
      const contractId =
        data?.contract_id ?? data?.contractId ?? data?.header_id ?? null;
      return {
        ...data,
        contract_id: contractId,
        header_id: contractId,
        items: sanitizedItems,
      };
    },
    [sanitizeItems]
  );

  const sanitizeDetailMap = useCallback(
    (detailMap = {}) => {
      const result = {};
      Object.entries(detailMap).forEach(([id, data]) => {
        result[id] = sanitizeContractDetail(data);
      });
      return result;
    },
    [sanitizeContractDetail]
  );

  const loadReceiptsForContracts = useCallback(
    async (detailsMap = contractDetails) => {
      if (!token) return;
      const entries = Object.entries(detailsMap || {});
      if (!entries.length) return;
      const updates = {};

      for (const [companyId, detail] of entries) {
        const ivRef = detail?.invoice_ref;
        if (!ivRef || receiptsLoadedRef.current.has(ivRef)) continue;

        let invoiceId = null;
        try {
          const invRes = await axios.get(
            `${
              process.env.REACT_APP_API_URL
            }/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          invoiceId = invRes?.data?.id || null;
          if (!invoiceId) {
            receiptsLoadedRef.current.add(ivRef);
            continue;
          }

          const receiptRes = await axios.get(
            `${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const rows = Array.isArray(receiptRes.data) ? receiptRes.data : [];
          rows.sort(
            (a, b) =>
              new Date(b.created_at || b.receipt_date || 0) -
              new Date(a.created_at || a.receipt_date || 0)
          );

          const latestByType = {};
          rows.forEach((row) => {
            const t = String(row.receipt_type || "").toUpperCase();
            if (!latestByType[t]) {
              latestByType[t] = {
                type: t,
                id: row.id || null,
                ref: row.receipt_ref || "",
                date: row.receipt_date || "",
                amount: row.amount || 0,
                by: row.created_by_name || row.created_by || "",
              };
            }
          });

          updates[companyId] = latestByType;
          receiptsLoadedRef.current.add(ivRef);
        } catch (error) {
          if (axios.isAxiosError?.(error)) {
            const status = error.response?.status;
            if (status === 404) {
              receiptsLoadedRef.current.add(ivRef);
              continue;
            }
            if (status === 403) {
              console.warn(
                "loadReceiptsForContracts forbidden for invoice:",
                ivRef
              );
              continue;
            }
          }
          console.error("loadReceiptsForContracts error:", error);
        }
      }

      if (Object.keys(updates).length) {
        setReceiptsByCompany((prev) => ({ ...prev, ...updates }));
      }
    },
    [contractDetails, token]
  );

  const fetchSmeCompanies = useCallback(
    async (q = "") => {
      if (!token) return [];
      setSmeBusy(true);
      try {
        const res = await axios.get("/api/sme_company", {
          params: { q, limit: 50 },
          headers: { Authorization: `Bearer ${token}` },
        });
        const opts = (Array.isArray(res.data) ? res.data : []).map((r) => {
          const labelBase =
            String(r.company_name || r.name || "").trim() || `#${r.id}`;
          const taxPart = r.tax_id ? ` (${r.tax_id})` : "";
          return {
            value: String(r.id),
            label: `${labelBase}${taxPart}`,
          };
        });
        setSmeOptions(opts);
        return opts;
      } catch (error) {
        console.error("fetchSmeCompanies error:", error);
        return [];
      } finally {
        setSmeBusy(false);
      }
    },
    [token]
  );

  useEffect(() => {
    localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(selectedProductCodes)
    );
  }, [selectedProductCodes]);
  useEffect(() => {
    try {
      localStorage.setItem(
        EXPORT_FIELDS_STORAGE_KEY,
        JSON.stringify(exportFieldSelection)
      );
    } catch {
      // ignore write errors
    }
  }, [exportFieldSelection]);

  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const [g1, g2] = await Promise.all([
          axios.get("/api/chart-of-accounts-sub", {
            params: { sub: "G1" },
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get("/api/chart-of-accounts-sub", {
            params: { sub: "G2" },
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        const merged = [...normalizeCoa(g1.data), ...normalizeCoa(g2.data)];
        const items = [];
        const seen = new Set();
        merged.forEach((item) => {
          if (!isAllowedSub(item.sub_account_id)) return;
          if (!seen.has(item.code)) {
            seen.add(item.code);
            items.push(item);
          }
        });
        items.sort(
          (a, b) =>
            a.sub_account_id.localeCompare(b.sub_account_id) ||
            String(a.name || "").localeCompare(String(b.name || "")) ||
            String(a.code || "").localeCompare(String(b.code || ""))
        );
        setCatalog(items);
        setContractDetails((prev) => sanitizeDetailMap(prev));
        setSelectedProductCodes((prev) => {
          if (!prev.length) return prev;
          const codes = new Set(items.map((it) => it.code));
          return prev.filter((code) => codes.has(code));
        });
      } catch (error) {
        console.error("load contract catalog error:", error);
      }
    })();
  }, [token]);

  const fetchCustomers = useCallback(
    async (id) => {
      if (!token) return [];
      setLoadingCompanies(true);
      try {
        let list = [];
        if (id) {
          const res = await axios.get(`/api/customers/id/${id}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res && res.data && typeof res.data === "object") {
            list = [res.data];
          }
        } else {
          const res = await axios.get("/api/customers", {
            headers: { Authorization: `Bearer ${token}` },
          });
          list = Array.isArray(res.data) ? res.data : [];
        }

        const normalized = list
          .map((item) => ({
            ...item,
            name: item.name || item.company_name || item.companyName || "",
            tax_id: item.tax_id ?? item.taxid ?? item.taxId ?? "",
          }))
          .sort((a, b) => companyName(a).localeCompare(companyName(b)));
        setCompanies(normalized);
        return normalized;
      } catch (error) {
        console.error("fetch customers error:", error);
        MySwal.fire(
          L.swalErrTitle,
          error?.response?.data?.error || "",
          "error"
        );
        return [];
      } finally {
        setLoadingCompanies(false);
      }
    },
    [token, L]
  );

  const fetchContractDetailsForCompanies = useCallback(
    async (companyIds = []) => {
      if (!token || !companyIds.length) return {};
      const params = { year: period.year, month: period.month };
      const results = await Promise.allSettled(
        companyIds.map(async (id) => {
          const res = await axios.get(`/api/company-contracts/${id}`, {
            params,
            headers: { Authorization: `Bearer ${token}` },
          });
          return [id, sanitizeContractDetail(res.data || {})];
        })
      );
      const map = {};
      results.forEach((result) => {
        if (result.status === "fulfilled") {
          const [id, data] = result.value;
          map[id] = data;
        }
      });
      return map;
    },
    [period.month, period.year, sanitizeContractDetail, token]
  );

  const ensureContractDetail = useCallback(
    async (companyId, { force } = {}) => {
      if (!token || !companyId) return null;
      if (!force && contractDetails[companyId]) {
        return contractDetails[companyId];
      }
      try {
        const res = await axios.get(`/api/company-contracts/${companyId}`, {
          params: { year: period.year, month: period.month },
          headers: { Authorization: `Bearer ${token}` },
        });
        const sanitized = sanitizeContractDetail(res.data || {});
        setContractDetails((prev) => ({ ...prev, [companyId]: sanitized }));
        return sanitized;
      } catch (error) {
        console.error("ensureContractDetail error:", error);
        throw error;
      }
    },
    [contractDetails, period.month, period.year, sanitizeContractDetail, token]
  );

  const ensureContractHeader = useCallback(
    async (companyId, overrides = {}) => {
      if (!token || !companyId) return null;
      const hasSmeOverride = Object.prototype.hasOwnProperty.call(
        overrides,
        "sme_company_id"
      );
      if (hasSmeOverride) {
        try {
          const payload = {
            sme_company_id: overrides.sme_company_id,
            year: period.year,
            month: period.month,
          };
          await axios.patch(
            `/api/company-contracts/${companyId}/sme-company`,
            payload,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
        } catch (error) {
          console.error("ensureContractHeader (sme link) error:", error);
          throw error;
        }
      }
      return ensureContractDetail(companyId, { force: overrides.force });
    },
    [ensureContractDetail, period.month, period.year, token]
  );

  const fetchContractSummary = useCallback(
    async (year, month, companyList = []) => {
      if (!token) return;
      setSummaryLoading(true);
      try {
        const res = await axios.get("/api/company-contracts/summary", {
          params: { year, month },
          headers: { Authorization: `Bearer ${token}` },
        });
        const rows = Array.isArray(res.data) ? res.data : [];
        const summaryMap = {};
        rows.forEach((row) => {
          summaryMap[row.company_id] = !!(row.has_contract ?? row.count);
        });
        const idsToFetch = (companyList || [])
          .filter((company) => summaryMap[company.id])
          .map((company) => company.id);
        const detailMap = await fetchContractDetailsForCompanies(idsToFetch);
        const sanitizedDetails = sanitizeDetailMap(detailMap);
        const normalizedSummary = { ...summaryMap };
        Object.entries(sanitizedDetails).forEach(([id, data]) => {
          normalizedSummary[id] =
            (Array.isArray(data?.items) ? data.items.length : 0) > 0;
        });
        setContractSummary(normalizedSummary);
        setContractDetails(sanitizedDetails);
      } catch (error) {
        console.error("contract summary error:", error);
        if (companyList?.length) {
          try {
            const detailMap = await fetchContractDetailsForCompanies(
              companyList.map((company) => company.id)
            );
            const sanitizedDetails = sanitizeDetailMap(detailMap);
            const summaryMap = {};
            Object.entries(sanitizedDetails).forEach(([id, data]) => {
              const items = Array.isArray(data?.items) ? data.items : [];
              summaryMap[id] = items.length > 0;
            });
            setContractSummary(summaryMap);
            setContractDetails(sanitizedDetails);
          } catch (innerError) {
            console.error("contract detail fallback error:", innerError);
            setContractSummary({});
            setContractDetails({});
          }
        } else {
          setContractSummary({});
          setContractDetails({});
        }
      } finally {
        setSummaryLoading(false);
      }
    },
    [token, fetchContractDetailsForCompanies, sanitizeDetailMap]
  );

  const autoScheduleInvoice = useCallback(
    async ({
      invoiceId,
      invoiceRef,
      invoiceCreatedDate,
      invoiceSendDate,
      dueDate,
      companyId,
    }) => {
      if (!token || (!invoiceId && !invoiceRef)) return null;
      try {
        const payload = {
          invoice_id: invoiceId,
          invoice_ref: invoiceRef,
          invoice_created_date: invoiceCreatedDate,
          invoice_send_date: invoiceSendDate || invoiceCreatedDate,
          invoice_date: invoiceCreatedDate,
          schedule_date: invoiceSendDate || invoiceCreatedDate,
          due_date: dueDate,
          customer_id: companyId,
        };
        const { data } = await axios.post(
          "/api/scheduler/lineflex-service-contract-invoice/auto",
          payload,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        return data;
      } catch (error) {
        console.error("autoScheduleInvoice error:", error);
        return null;
      }
    },
    [token]
  );

   const scheduleModalTitle =

    language === "en"

      ? "Manage LINE invoice schedules"

      : "จัดการกำหนดการแจ้งเตือน LINE";

  useEffect(() => {
    if (!Object.keys(contractDetails || {}).length) return;
    loadReceiptsForContracts(contractDetails);
  }, [contractDetails, loadReceiptsForContracts]);

  const prepareInvoiceData = useCallback(
    async (company, options = {}) => {
      const companyId = company?.id;
      if (!companyId) {
        const error = new Error(L.modNoComp);
        error.code = "invalid_company";
        throw error;
      }

      let contract = contractDetails[companyId];
      if (!contract) {
        contract = await ensureContractDetail(companyId);
      }

      if (!contract?.contract_id) {
        const error = new Error(L.tipNoHeader); // Approximate message
        error.code = "no_contract";
        throw error;
      }

      if (!contract?.sme_company_id) {
        const error = new Error(L.tipNoSme);
        error.code = "missing_sme";
        throw error;
      }

      if (contract?.invoice_ref) {
        const ref = contract.invoice_ref;
        try {
          await axios.get(`/api/quotations/by-ref/${encodeURIComponent(ref)}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          const error = new Error(L.swalInvExists);
          error.code = "already";
          error.invoiceRef = ref;
          throw error;
        } catch (lookupError) {
          if (
            axios.isAxiosError?.(lookupError) &&
            lookupError.response?.status === 404
          ) {
            contract = { ...contract, invoice_ref: null };
            setContractDetails((prev) => ({ ...prev, [companyId]: contract }));
          } else {
            throw lookupError;
          }
        }
      }

      const items = Array.isArray(contract?.items) ? contract.items : [];
      const sanitizedCodes = Array.isArray(options?.productCodes)
        ? Array.from(
            new Set(
              options.productCodes
                .map((code) => String(code || "").trim())
                .filter(Boolean)
            )
          )
        : [];
      let payableContracts = items.filter(
        (item) => Number(item.amount || 0) > 0
      );
      if (sanitizedCodes.length) {
        const allowed = new Set(sanitizedCodes.map((code) => String(code)));
        payableContracts = payableContracts.filter((item) =>
          allowed.has(String(item.product_code || ""))
        );
      }

      if (!payableContracts.length) {
        const error = new Error(
          sanitizedCodes.length
            ? L.modNoSelected
            : L.tipNoPayable
        );
        error.code = "no_contracts";
        throw error;
      }

      return { contract, payableContracts };
    },
    [contractDetails, ensureContractDetail, setContractDetails, token, L]
  );

  const handleCreateInvoice = useCallback(
    async (company) => {
      if (!company) return;

      const companyId = company.id;
      setInvoiceCreatingId(companyId);
      try {
        let prepared;
        try {
          prepared = await prepareInvoiceData(company);
        } catch (error) {
          if (error?.code === "already") {
            MySwal.fire(
              L.swalInvExists,
              `${L.tblContractNo}: ${esc(error?.invoiceRef || "")}`,
              "info"
            );
          } else if (error?.code === "missing_sme") {
            MySwal.fire(
              error?.message || L.tipNoSme,
              "",
              "warning"
            );
          } else if (error?.code === "no_contracts") {
            MySwal.fire(
              error?.message || L.tipNoPayable,
              "",
              "warning"
            );
          } else if (error?.code === "no_header") {
            MySwal.fire(
              error?.message || L.tipNoHeader,
              "",
              "error"
            );
          } else {
            console.error("prepareInvoiceData error:", error);
            MySwal.fire(
              L.swalErrTitle,
              error?.message || "",
              "error"
            );
          }
          return;
        }

        const { contract, payableContracts } = prepared;
        const formatAmount = (value) => Number(value || 0).toLocaleString();
        const year = contract.year || period.year;
        const month = contract.month || period.month;
        const yearNum = Number(year);
        const monthNum = Number(month);
        const referenceDate =
          Number.isFinite(yearNum) && Number.isFinite(monthNum)
            ? new Date(yearNum, monthNum - 1, 1)
            : new Date();
        const {
          invoiceCreatedDate: invoiceCreatedDefault,
          invoiceSendDate: invoiceSendDefault,
          dueDate: dueDateDefault,
        } = computeInvoiceAndDueDates(referenceDate);

        const contractListHtml = payableContracts
          .map(
            (item) => `
          <li>${esc(item.name || item.product_code)}
            <small class="text-muted"> [${esc(item.product_code)}]</small>
            — ${formatAmount(item.amount)} THB
          </li>
        `
          )
          .join("");

        const totalAmount = payableContracts.reduce(
          (sum, item) => sum + Number(item.amount || 0),
          0
        );
        const html = `
        <div class="text-start">
          <div class="mb-2"><strong>${L.lblCustomer}</strong> ${esc(
            companyName(company)
          )}</div>
          <div class="mb-2"><strong>${L.lblSme}</strong> ${esc(
            contract.sme_company_id || "-"
          )}</div>
          <div class="mb-2"><strong>${L.lblMonth}</strong> ${year}-${String(
          month
        ).padStart(2, "0")}</div>
          <div class="mb-2"><strong>${L.lblItems.replace("{n}", payableContracts.length.toLocaleString())}</strong></div>
          <ul class="mb-3">${contractListHtml}</ul>
          <div class="mb-3"><strong>${L.lblTotal}</strong> ${formatAmount(
            totalAmount
          )} THB</div>
          <div class="row g-2">
            <div class="col-md-4">
              <label class="form-label">${L.lblInvSend}</label>
              <input id="contract_iv_send" type="date" class="form-control" value="${invoiceSendDefault}">
            </div>
            <div class="col-md-4">
              <label class="form-label">${L.lblInvCreate}</label>
              <input id="contract_iv_created" type="date" class="form-control" value="${invoiceCreatedDefault}">
            </div>
            <div class="col-md-4">
              <label class="form-label">${L.lblDue}</label>
              <input id="contract_iv_due" type="date" class="form-control" value="${dueDateDefault}">
            </div>
          </div>
          <div class="form-text mt-2">
            ${L.lblNote}
          </div>
        </div>
      `;

        const result = await MySwal.fire({
          title: L.actCreateInv,
          html,
          width: 680,
          showCancelButton: true,
          confirmButtonText: L.actCreateInv,
          cancelButtonText: L.cancel,
          focusConfirm: false,
          didOpen: () => {
            const sendInput = document.getElementById("contract_iv_send");
            const dueInput = document.getElementById("contract_iv_due");
            if (!sendInput || !dueInput) return;
            const syncDue = () => {
              const nextDue = addDaysToIso(sendInput.value, 7);
              if (nextDue) {
                dueInput.value = nextDue;
              }
            };
            sendInput.addEventListener("change", syncDue);
            sendInput.addEventListener("input", syncDue);
            syncDue();
          },
          preConfirm: () => {
            const invoiceSendDate =
              document.getElementById("contract_iv_send")?.value;
            const invoiceCreatedDate = document.getElementById(
              "contract_iv_created"
            )?.value;
            const dueDate = document.getElementById("contract_iv_due")?.value;
            if (!invoiceSendDate || !invoiceCreatedDate || !dueDate) {
              MySwal.showValidationMessage(
                "Please select all dates / กรุณาเลือกวันที่ให้ครบถ้วน"
              );
              return false;
            }
            return {
              invoice_send_date: invoiceSendDate,
              invoice_created_date: invoiceCreatedDate,
              due_date: dueDate,
            };
          },
        });

        if (!result.isConfirmed) return;
        const { invoice_send_date, invoice_created_date, due_date } =
          result.value;

        try {
          const payload = {
            contract_id: contract.contract_id,
            invoice_date: invoice_created_date,
            due_date,
            year,
            month,
            contract_codes: payableContracts.map((item) => item.product_code),
          };
          const storedTeamId = localStorage.getItem("team_id");
          if (storedTeamId) {
            const parsedTeam = Number(storedTeamId);
            payload.team_id = Number.isNaN(parsedTeam)
              ? storedTeamId
              : parsedTeam;
          }
          const response = await axios.post(
            `/api/company-contracts/${companyId}/invoices`,
            payload,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          const ivRef = response?.data?.invoice_ref || "";
          const already = response?.data?.already_exists;
          MySwal.fire(
            already ? L.swalInvExists : L.swalInvCreated,
            ivRef ? `Ref: ${esc(ivRef)}` : "",
            already ? "info" : "success"
          );

          

          const scheduleResult = await autoScheduleInvoice({
            invoiceId: response?.data?.id,
            invoiceRef: ivRef,
            invoiceCreatedDate: invoice_created_date,
            invoiceSendDate: invoice_send_date,
            dueDate: due_date,
            companyId,
          });
          if (scheduleResult?.ok) {
            console.info(
              "[ServiceContract] Auto-scheduled invoice",
              scheduleResult
            );
            const scheduleText = scheduleResult.scheduleDate
              ? `Scheduled: ${scheduleResult.scheduleDate}`
              : "LINE notification scheduled";
            MySwal.fire(
              "Scheduled for LINE notification",
              scheduleText,
              "success"
            );
          } else if (scheduleResult && scheduleResult.reason === "no_targets") {
            console.warn(
              "[ServiceContract] Auto schedule skipped (no LINE targets)",
              scheduleResult
            );
            MySwal.fire(
              "No Line ID for customer",
              "Please configure LINE recipient in scheduler / กรุณากำหนดผู้รับ LINE ใน Scheduler",
              "warning"
            );
          }

          const refToStore = ivRef || null;
          if (refToStore) {
            receiptsLoadedRef.current.delete(refToStore);
            const nextContract = {
              ...(contractHeaders[companyId] || contract),
              invoice_ref: refToStore,
              year,
              month,
            };
            setContractHeaders((prev) => ({
              ...prev,
              [companyId]: nextContract,
            }));
            await loadReceiptsForContracts({ [companyId]: nextContract });
          }
          await fetchContractSummary(period.year, period.month, companies);
        } catch (error) {
          console.error("handleCreateInvoice error:", error);
          MySwal.fire(
            L.swalErrTitle,
            error?.response?.data?.error || "",
            "error"
          );
        }
      } finally {
        setInvoiceCreatingId(null);
      }
    },
    [
      companies,
      ensureContractHeader,
      fetchContractSummary,
      autoScheduleInvoice,
      loadReceiptsForContracts,
      period.month,
      period.year,
      prepareInvoiceData,
      token,
      L,
      contractHeaders,
      contractDetails
    ]
  );

  const filteredCompanies = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return companies.filter((company) => {
      const name = companyName(company).toLowerCase();
      const tax = companyTaxId(company).toLowerCase();
      if (term && !name.includes(term) && !tax.includes(term)) return false;

      const detail = contractDetails[company.id];
      const items = Array.isArray(detail?.items) ? detail.items : [];
      if (!items.length && !contractSummary[company.id]) return false;

      if (activeProductFilter) {
        const hasProduct = items.some(
          (item) => (item.product_code || item.code) === activeProductFilter
        );
        if (!hasProduct) return false;
      }

      return items.length > 0 || !!contractSummary[company.id];
    });
  }, [
    companies,
    searchTerm,
    activeProductFilter,
    contractDetails,
    contractSummary,
  ]);

  const summaryMetrics = useMemo(() => {
    const stats = {
      totalCompanies: filteredCompanies.length,
      withContracts: 0,
      withoutContracts: 0,
      contractItems: 0,
      payableContracts: 0,
      totalAmount: 0,
      withInvoice: 0,
      readyForInvoice: 0,
      withReceipts: 0,
      averageAmount: 0,
    };

    filteredCompanies.forEach((company) => {
      const detail = contractDetails[company.id];
      const items = Array.isArray(detail?.items) ? detail.items : [];
      const hasContract = !!contractSummary[company.id] || items.length > 0;
      if (hasContract) stats.withContracts += 1;
      stats.contractItems += items.length;

      const header = contractHeaders[company.id] || {};
      const invoiceRef = header.invoice_ref || "";
      const hasInvoice = !!invoiceRef;
      const hasSmeLink =
        header?.sme_company_id != null && header.sme_company_id !== "";
      const receipts = receiptsByCompany[company.id] || {};
      const hasReceipts = ["RI", "RE", "TAX"].some((type) => receipts[type]);

      items.forEach((item) => {
        const amount = Number(item.amount || 0);
        if (Number.isFinite(amount) && amount > 0) {
          stats.payableContracts += 1;
          stats.totalAmount += amount;
        }
      });

      if (hasInvoice) {
        stats.withInvoice += 1;
        if (hasReceipts) {
          stats.withReceipts += 1;
        }
      } else if (
        hasSmeLink &&
        items.some((item) => Number(item.amount || 0) > 0)
      ) {
        stats.readyForInvoice += 1;
      }
    });

    stats.withoutContracts = Math.max(
      stats.totalCompanies - stats.withContracts,
      0
    );
    stats.averageAmount =
      stats.payableContracts > 0
        ? stats.totalAmount / stats.payableContracts
        : 0;
    return stats;
  }, [
    filteredCompanies,
    contractDetails,
    contractSummary,
    contractHeaders,
    receiptsByCompany,
  ]);

  const quickContractCompanies = useMemo(() => {
    const term = quickContractSearch.trim().toLowerCase();
    const list = [...companies].sort((a, b) => {
      const nameA = companyName(a).toLowerCase();
      const nameB = companyName(b).toLowerCase();
      if (nameA === nameB) {
        return companyTaxId(a).localeCompare(companyTaxId(b));
      }
      return nameA.localeCompare(nameB);
    });
    if (!term) return list;
    return list.filter((company) => {
      const name = companyName(company).toLowerCase();
      const taxId = companyTaxId(company).toLowerCase();
      return name.includes(term) || taxId.includes(term);
    });
  }, [companies, quickContractSearch]);

  const openReceiptForm = useCallback(
    async (company) => {
      if (!company) return;
      try {
        setReceiptCompany(company);
        setReceiptInvoiceId(null);

        let header = contractHeaders[company.id];
        if (!header) {
          header = await ensureContractHeader(company.id);
        }

        let invoiceId = header?.invoice_id || null;
        const ivRef = header?.invoice_ref;

        if (!invoiceId && ivRef) {
          try {
            const res = await axios.get(
              `${
                process.env.REACT_APP_API_URL
              }/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            invoiceId = res?.data?.id || null;
          } catch (error) {
            console.error("openReceiptForm lookup error:", error);
          }
        }

        if (invoiceId) {
          setReceiptInvoiceId(invoiceId);
        }

        setShowReceiptModal(true);
      } catch (error) {
        console.error("openReceiptForm error:", error);
        MySwal.fire(L.swalErrTitle, "Failed to open form", "error");
      }
    },
    [contractHeaders, ensureContractHeader, token, L]
  );

  const handleReceiptSuccess = useCallback(async () => {
    const company = receiptCompany;
    if (company?.id) {
      try {
        const header = await ensureContractHeader(company.id);
        if (header?.invoice_ref) {
          receiptsLoadedRef.current.delete(header.invoice_ref);
          await loadReceiptsForContracts({ [company.id]: header });
        }
      } catch (error) {
        console.error("handleReceiptSuccess ensure error:", error);
      }
    }

    try {
      await fetchContractSummary(period.year, period.month, companies);
    } catch (error) {
      console.error("handleReceiptSuccess refresh error:", error);
    }

    setShowReceiptModal(false);
    setReceiptInvoiceId(null);
    setReceiptCompany(null);
  }, [
    companies,
    ensureContractHeader,
    fetchContractSummary,
    loadReceiptsForContracts,
    period.month,
    period.year,
    receiptCompany,
  ]);

  const closeReceiptModal = useCallback(() => {
    setShowReceiptModal(false);
    setReceiptInvoiceId(null);
    setReceiptCompany(null);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const id = params.get("company") || params.get("id");
    fetchCustomers(id);
  }, [fetchCustomers, location.search]);

  useEffect(() => {
    if (!companies.length) return;
    fetchContractSummary(period.year, period.month, companies);
  }, [companies, period, fetchContractSummary]);
  const updateContractSelection = useCallback((code, shouldInclude) => {
    setContractSelected((prev) => {
      const set = new Set(prev);
      if (shouldInclude) {
        set.add(code);
      } else {
        set.delete(code);
      }
      return Array.from(set);
    });
    if (shouldInclude) {
      setContractAmount((prev) =>
        prev[code] != null ? prev : { ...prev, [code]: 0 }
      );
    }
  }, []);

  const visibleContractItems = useMemo(() => {
    const query = contractSearch.trim().toLowerCase();
    if (!catalog.length) return [];
    if (!query) return catalog;
    return catalog.filter(
      (item) =>
        String(item.name || "")
          .toLowerCase()
          .includes(query) ||
        String(item.code || "")
          .toLowerCase()
          .includes(query)
    );
  }, [catalog, contractSearch]);

  const displayedProducts = useMemo(() => {
    if (!catalog.length) return [];
    if (!selectedProductCodes.length) return catalog;
    const selected = new Set(selectedProductCodes);
    return catalog.filter((item) => selected.has(item.code));
  }, [catalog, selectedProductCodes]);

  const productPickerItems = useMemo(() => {
    const term = productPickerSearch.trim().toLowerCase();
    if (!catalog.length) return [];
    if (!term) return catalog;
    return catalog.filter(
      (item) =>
        String(item.name || "")
          .toLowerCase()
          .includes(term) ||
        String(item.code || "")
          .toLowerCase()
          .includes(term)
    );
  }, [catalog, productPickerSearch]);

  const populatedProducts = useMemo(() => catalog, [catalog]);

  const selectedExportHeaders = useMemo(
    () =>
      EXPORT_FIELD_DEFINITIONS.filter(
        (field) => exportFieldSelection[field.key]
      ).map((field) => field.key),
    [exportFieldSelection]
  );

  const runInvoiceAutomation = useCallback(async () => {
    if (!token) {
      MySwal.fire("Please login", "", "warning");
      return;
    }
    if (autoInvoiceRunning || autoReceiptRunning) {
      return;
    }

    const targets = filteredCompanies;
    if (!targets.length) {
      MySwal.fire(
        L.modNoComp,
        "Filter companies first / เลือกบริษัทก่อน",
        "info"
      );
      return;
    }

    const summary = { success: [], skipped: [], errors: [] };
    setAutoInvoiceRunning(true);
    setAutoInvoiceProgress({ current: 0, total: targets.length });

    try {
      for (let index = 0; index < targets.length; index += 1) {
        const company = targets[index];
        const label = companyName(company) || "-";

        try {
          let prepared;
          try {
            prepared = await prepareInvoiceData(company);
          } catch (error) {
            let reason = error?.message || "Prepare failed";
            if (error?.code === "missing_sme")
              reason = L.tipNoSme;
            else if (error?.code === "no_contracts")
              reason = L.tipNoPayable;
            else if (error?.code === "no_contract")
              reason = "No contract data";
            else if (error?.code === "already")
              reason = `${L.swalInvExists} (${error?.invoiceRef || "-"})`;
            summary.skipped.push({ company, reason });
            console.warn(`Skipped auto invoice for ${label}: ${reason}`);
            continue;
          }

          const { contract, payableContracts } = prepared;
          const bulkYear = Number(contract.year || period.year);
          const bulkMonth = Number(contract.month || period.month);
          const referenceDate =
            Number.isFinite(bulkYear) && Number.isFinite(bulkMonth)
              ? new Date(bulkYear, bulkMonth - 1, 1)
              : new Date();
          const { invoiceCreatedDate, dueDate } =
            computeInvoiceAndDueDates(referenceDate);

          const payload = {
            contract_id: contract.contract_id,
            invoice_date: invoiceCreatedDate,
            due_date: dueDate,
            year: bulkYear || period.year,
            month: bulkMonth || period.month,
            contract_codes: payableContracts.map((item) => item.product_code),
          };

          try {
            if (typeof window !== "undefined") {
              const storedTeamId = window.localStorage?.getItem("team_id");
              if (storedTeamId) {
                const parsedTeam = Number(storedTeamId);
                payload.team_id = Number.isNaN(parsedTeam)
                  ? storedTeamId
                  : parsedTeam;
              }
            }
          } catch (storageError) {
            console.error("auto invoice team id error:", storageError);
          }

          const response = await axios.post(
            `/api/company-contracts/${company.id}/invoices`,
            payload,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          const ivRef = response?.data?.invoice_ref || "";
          const already = response?.data?.already_exists;

          if (already) {
            summary.skipped.push({
              company,
              reason: `${L.swalInvExists} (${ivRef || "-"})`,
            });
            console.log(
              `Skipped auto invoice for ${label}: already exists (${
                ivRef || "-"
              })`
            );
            continue;
          }

          if (ivRef) {
            receiptsLoadedRef.current.delete(ivRef);
            const nextContract = {
              ...(contractHeaders[company.id] || contract),
              invoice_ref: ivRef,
              year: payload.year,
              month: payload.month,
            };
            setContractHeaders((prev) => ({
              ...prev,
              [company.id]: nextContract,
            }));
            await loadReceiptsForContracts({ [company.id]: nextContract });
          }

          summary.success.push({ company, invoiceRef: ivRef || "" });
          console.log(
            `Auto invoice created for ${label}${
              ivRef ? ` (IV: ${ivRef})` : ""
            }.`
          );
        } catch (error) {
          const message =
            error?.response?.data?.error || error?.message || "unknown error";
          summary.errors.push({ company, reason: message });
          console.error(`Auto invoice failed for ${label}: ${message}`);
        } finally {
          setAutoInvoiceProgress({ current: index + 1, total: targets.length });
        }
      }
    } finally {
      setAutoInvoiceRunning(false);
      setAutoInvoiceProgress({ current: 0, total: 0 });
    }

    if (summary.success.length) {
      try {
        await fetchContractSummary(period.year, period.month, companies);
      } catch (refreshError) {
        console.error("auto invoice refresh error:", refreshError);
      }
    }

    const formatList = (list, formatter) => {
      if (!list.length) return "";
      const preview = list.slice(0, 6).map(formatter);
      const extra = list.length > 6 ? "<br>…" : "";
      return `${preview.join("<br>")}${extra}`;
    };

    const summaryHtml = [
      `<div><strong>${L.lblAll}</strong> ${targets.length.toLocaleString()}</div>`,
      `<div><strong>${L.lblSuccess}</strong> ${summary.success.length.toLocaleString()}</div>`,
      `<div><strong>${L.lblSkip}</strong> ${summary.skipped.length.toLocaleString()}</div>`,
      `<div><strong>${L.lblErr}</strong> ${summary.errors.length.toLocaleString()}</div>`,
    ];

    const successPreview = formatList(summary.success, (entry) => {
      const ref = entry.invoiceRef ? ` (${esc(entry.invoiceRef)})` : "";
      return `${esc(companyName(entry.company) || "-")}${ref}`;
    });
    if (successPreview) {
      summaryHtml.push(
        `<div class="mt-2"><strong>${L.lblSuccess}</strong><br>${successPreview}</div>`
      );
    }

    const skippedPreview = formatList(
      summary.skipped,
      (entry) =>
        `${esc(companyName(entry.company) || "-")}: ${esc(entry.reason || "-")}`
    );
    if (skippedPreview) {
      summaryHtml.push(
        `<div class="mt-2"><strong>${L.lblSkip}</strong><br>${skippedPreview}</div>`
      );
    }

    const errorPreview = formatList(
      summary.errors,
      (entry) =>
        `${esc(companyName(entry.company) || "-")}: ${esc(entry.reason || "-")}`
    );
    if (errorPreview) {
      summaryHtml.push(
        `<div class="mt-2"><strong>${L.lblErr}</strong><br>${errorPreview}</div>`
      );
    }

    MySwal.fire(
      L.autoInvTitle,
      summaryHtml.join(""),
      "info"
    );
  }, [
    token,
    autoInvoiceRunning,
    autoReceiptRunning,
    filteredCompanies,
    contractHeaders,
    ensureContractHeader,
    prepareInvoiceData,
    contractDetails,
    period.year,
    period.month,
    loadReceiptsForContracts,
    fetchContractSummary,
    companies,
    L
  ]);

  const runReceiptAutomation = useCallback(async () => {
    if (!token) {
      MySwal.fire("Please login", "", "warning");
      return;
    }
    if (autoReceiptRunning || autoInvoiceRunning) {
      return;
    }

    const targets = filteredCompanies;
    if (!targets.length) {
      MySwal.fire(
        L.modNoComp,
        "Filter companies first / เลือกบริษัทก่อน",
        "info"
      );
      return;
    }

    const summary = { success: [], skipped: [], errors: [] };
    setAutoReceiptRunning(true);
    setAutoReceiptProgress({ current: 0, total: targets.length });

    try {
      for (let index = 0; index < targets.length; index += 1) {
        const company = targets[index];
        const label = companyName(company) || "-";

        try {
          let header = contractHeaders[company.id];
          if (!header) {
            header = await ensureContractHeader(company.id);
          }

          const ivRef = header?.invoice_ref || "";
          if (!ivRef) {
            summary.skipped.push({ company, reason: L.stNoInvoice });
            console.log(
              `Skipped auto receipt for ${label}: invoice not ready.`
            );
            continue;
          }

          let invoiceId = header?.invoice_id || null;
          if (!invoiceId) {
            try {
              const lookup = await axios.get(
                `${
                  process.env.REACT_APP_API_URL
                }/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
                { headers: { Authorization: `Bearer ${token}` } }
              );
              invoiceId = lookup?.data?.id || null;
            } catch (lookupError) {
              console.error("auto receipt lookup error:", lookupError);
            }
          }

          if (!invoiceId) {
            summary.errors.push({
              company,
              reason: "Invoice ID not found",
            });
            console.error(
              `Auto receipt failed for ${label}: invoice not found.`
            );
            continue;
          }

          if (!header?.invoice_id || header.invoice_id !== invoiceId) {
            setContractHeaders((prev) => ({
              ...prev,
              [company.id]: { ...header, invoice_id: invoiceId },
            }));
          }

          let invoiceData = null;
          try {
            const invoiceRes = await axios.get(
              `${process.env.REACT_APP_API_URL}/api/quotations/${invoiceId}`,
              { headers: { Authorization: `Bearer ${token}` } }
            );
            invoiceData = invoiceRes?.data || null;
          } catch (invoiceError) {
            console.error("auto receipt invoice fetch error:", invoiceError);
          }

          const totalAmount = Number(invoiceData?.total || 0);
          const todayIso = new Date().toISOString().slice(0, 10);
          const formData = new FormData();
          formData.append("invoice_id", invoiceId);
          formData.append("receipt_date", todayIso);
          formData.append("payment_date", todayIso);
          formData.append("payment_method", "โอน");
          formData.append("receipt_note", `Auto receipt for ${monthValue}`);
          if (Number.isFinite(totalAmount) && totalAmount > 0) {
            formData.append("amount", totalAmount);
          }

          const response = await axios.post(
            `${process.env.REACT_APP_API_URL}/api/receipts`,
            formData,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          const created = Array.isArray(response?.data?.created)
            ? response.data.created
            : [];

          const refreshed = await ensureContractHeader(company.id);
          const effectiveHeader = refreshed || header;
          if (effectiveHeader?.invoice_ref) {
            receiptsLoadedRef.current.delete(effectiveHeader.invoice_ref);
            await loadReceiptsForContracts({
              [company.id]: { ...effectiveHeader, invoice_id: invoiceId },
            });
          }

          if (!created.length) {
            summary.skipped.push({ company, reason: L.swalInvExists }); // using roughly "already exists"
            console.log(
              `Skipped auto receipt for ${label}: receipts already created.`
            );
            continue;
          }

          summary.success.push({ company, receipts: created });
          const createdTypes = created
            .map((item) => item.receipt_type)
            .filter(Boolean)
            .join(", ");
          console.log(
            `Auto receipts created for ${label}${
              createdTypes ? ` (${createdTypes})` : ""
            }.`
          );
        } catch (error) {
          const message =
            error?.response?.data?.error || error?.message || "unknown error";
          summary.errors.push({ company, reason: message });
          console.error(`Auto receipt failed for ${label}: ${message}`);
        } finally {
          setAutoReceiptProgress({ current: index + 1, total: targets.length });
        }
      }
    } finally {
      setAutoReceiptRunning(false);
      setAutoReceiptProgress({ current: 0, total: 0 });
    }

    const formatList = (list, formatter) => {
      if (!list.length) return "";
      const preview = list.slice(0, 6).map(formatter);
      const extra = list.length > 6 ? "<br>…" : "";
      return `${preview.join("<br>")}${extra}`;
    };

    const summaryHtml = [
      `<div><strong>${L.lblAll}</strong> ${targets.length.toLocaleString()}</div>`,
      `<div><strong>${L.lblSuccess}</strong> ${summary.success.length.toLocaleString()}</div>`,
      `<div><strong>${L.lblSkip}</strong> ${summary.skipped.length.toLocaleString()}</div>`,
      `<div><strong>${L.lblErr}</strong> ${summary.errors.length.toLocaleString()}</div>`,
    ];

    const successPreview = formatList(summary.success, (entry) => {
      const receiptLabels = Array.isArray(entry.receipts)
        ? entry.receipts
            .map((item) => item.receipt_type)
            .filter(Boolean)
            .join(", ")
        : "";
      const suffix = receiptLabels ? ` (${esc(receiptLabels)})` : "";
      return `${esc(companyName(entry.company) || "-")}${suffix}`;
    });
    if (successPreview) {
      summaryHtml.push(
        `<div class="mt-2"><strong>${L.lblSuccess}</strong><br>${successPreview}</div>`
      );
    }

    const skippedPreview = formatList(
      summary.skipped,
      (entry) =>
        `${esc(companyName(entry.company) || "-")}: ${esc(entry.reason || "-")}`
    );
    if (skippedPreview) {
      summaryHtml.push(
        `<div class="mt-2"><strong>${L.lblSkip}</strong><br>${skippedPreview}</div>`
      );
    }

    const errorPreview = formatList(
      summary.errors,
      (entry) =>
        `${esc(companyName(entry.company) || "-")}: ${esc(entry.reason || "-")}`
    );
    if (errorPreview) {
      summaryHtml.push(
        `<div class="mt-2"><strong>${L.lblErr}</strong><br>${errorPreview}</div>`
      );
    }

    MySwal.fire(L.autoRecTitle, summaryHtml.join(""), "info");
  }, [
    token,
    autoReceiptRunning,
    autoInvoiceRunning,
    filteredCompanies,
    contractHeaders,
    ensureContractHeader,
    loadReceiptsForContracts,
    monthValue,
    setContractHeaders,
    L
  ]);

  const handleExportToExcel = useCallback(() => {
    try {
      if (!selectedExportHeaders.length) {
        MySwal.fire("Please select at least 1 field", "", "warning");
        return;
      }

      const headerLabels = selectedExportHeaders;

      const rows = [];

      filteredCompanies.forEach((company) => {
        const header = contractHeaders[company.id] || {};
        const detail = contractDetails[company.id] || {};
        const items = Array.isArray(detail?.items) ? detail.items : [];
        const receipts = receiptsByCompany[company.id] || {};
        const receiptSummary = Object.values(receipts)
          .map((entry) => {
            if (!entry) return "";
            const type = entry.type || "";
            const ref = entry.ref || "";
            const amount = Number(entry.amount || 0);
            const formattedAmount =
              Number.isFinite(amount) && amount !== 0
                ? `${amount.toLocaleString()} THB`
                : "";
            const parts = [type, ref, formattedAmount].filter(Boolean);
            return parts.join(" ");
          })
          .filter(Boolean)
          .join("; ");

        const applyProductFilter = (item = {}) => {
          const code = item.product_code || item.code || "";
          if (activeProductFilter && code !== activeProductFilter) return false;
          if (
            selectedProductCodes.length &&
            !selectedProductCodes.includes(code)
          )
            return false;
          return true;
        };

        const filteredItems = items.filter((item) => applyProductFilter(item));
        const baseRow = {
          "Company Name": companyName(company),
          "Tax ID": companyTaxId(company),
          "Invoice Ref": header?.invoice_ref || "",
          "SME Company": header?.sme_company_id ?? "",
          "Has Invoice": header?.invoice_ref ? "Yes" : "No",
          Receipts: receiptSummary,
          "Contract Source URL": detail?.source_url || "",
        };

        if (filteredItems.length === 0) {
          rows.push({
            ...baseRow,
            "Product Code": "",
            "Product Name": "",
            "Sub Account": "",
            "Amount (THB)": "",
            Notes: "",
            "Start Date": "",
            "End Date": "",
          });
          return;
        }

        filteredItems.forEach((item) => {
          const code = item.product_code || item.code || "";
          const amountValue = Number(item.amount || 0);
          const normalizedAmount = Number.isFinite(amountValue)
            ? amountValue
            : "";
          const note = item.note || item.description || item.remark || "";
          const startDate =
            item.start_date || item.begin_date || item.contract_start || "";
          const endDate =
            item.end_date || item.finish_date || item.contract_end || "";

          rows.push({
            ...baseRow,
            "Product Code": code,
            "Product Name": item.name || "",
            "Sub Account": item.sub_account_id || "",
            "Amount (THB)": normalizedAmount,
            Notes: note,
            "Start Date": startDate,
            "End Date": endDate,
          });
        });
      });

      if (!rows.length) {
        MySwal.fire(
          L.swalNoExport,
          "Check filters / ตรวจสอบตัวกรอง",
          "info"
        );
        return;
      }

      const worksheet = XLSX.utils.aoa_to_sheet([
        ["Service Contract Export", monthValue],
        [],
        headerLabels, // Headers now match keys in EXPORT_FIELD_DEFINITIONS
      ]);

      const dataMatrix = rows.map((row) =>
        headerLabels.map((label) => row[label] ?? "")
      );
      XLSX.utils.sheet_add_aoa(worksheet, dataMatrix, { origin: "A4" });

      worksheet["!cols"] = headerLabels.map((label) => {
        const meta = EXPORT_FIELD_DEFINITIONS.find(
          (field) => field.key === label
        );
        return { wch: meta?.width || 20 };
      });

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Contracts");

      const filename = `service_contract_${period.year}_${String(
        period.month
      ).padStart(2, "0")}.xlsx`;
      XLSX.writeFile(workbook, filename);
      setShowExportModal(false);
      MySwal.fire(L.swalExportSuccess, filename, "success");
    } catch (error) {
      console.error("handleExportToExcel error:", error);
      MySwal.fire(L.swalErrTitle, error?.message || "", "error");
    }
  }, [
    activeProductFilter,
    contractDetails,
    contractHeaders,
    filteredCompanies,
    monthValue,
    period.month,
    period.year,
    receiptsByCompany,
    selectedProductCodes,
    selectedExportHeaders,
    L
  ]);

  const updateProductSelection = useCallback((code, shouldInclude) => {
    setSelectedProductCodes((prev) => {
      const set = new Set(prev);
      if (shouldInclude) {
        set.add(code);
      } else {
        set.delete(code);
      }
      return Array.from(set);
    });
  }, []);

  const toggleProductSelection = useCallback((code) => {
    setSelectedProductCodes((prev) => {
      const set = new Set(prev);
      if (set.has(code)) {
        set.delete(code);
      } else {
        set.add(code);
      }
      return Array.from(set);
    });
  }, []);

  const toggleExportField = useCallback((key) => {
    setExportFieldSelection((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const handleSelectAllProducts = useCallback(() => {
    setSelectedProductCodes(catalog.map((item) => item.code));
  }, [catalog]);

  const handleClearProducts = useCallback(() => {
    setSelectedProductCodes([]);
  }, []);
  useEffect(() => {
    if (
      activeProductFilter &&
      !populatedProducts.some((item) => item.code === activeProductFilter)
    ) {
      setActiveProductFilter(null);
    }
  }, [activeProductFilter, populatedProducts]);
  const resetContractFormState = useCallback(() => {
    skipAutoDueDateRef.current = false;
    setContractSelected([]);
    setContractAmount({});
    setContractSourceUrl("");
    setContractSearch("");
    setSmeSelected(null);
    setSmeSaving(false);
    setShowContractPicker(false);
    setContractBusy(false);
    setBatchInvoiceDate("");
    setBatchDueDate("");
    setContractNumber("");
  }, []);

  const openContractModal = useCallback(
    async (company, mode = "manage") => {
      if (!company) return;
      setContractModalMode(mode);
      setShowContractModal(true);
      resetContractFormState();
      setContractModalCompany(company);
      setContractBusy(true);
      try {
        if (!catalog.length) {
          const [g1, g2] = await Promise.all([
            axios.get("/api/chart-of-accounts-sub", {
              params: { sub: "G1" },
              headers: { Authorization: `Bearer ${token}` },
            }),
            axios.get("/api/chart-of-accounts-sub", {
              params: { sub: "G2" },
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);
          const merged = [...normalizeCoa(g1.data), ...normalizeCoa(g2.data)];
          const items = [];
          const seen = new Set();
          merged.forEach((item) => {
            if (!isAllowedSub(item.sub_account_id)) return;
            if (!seen.has(item.code)) {
              seen.add(item.code);
              items.push(item);
            }
          });
          items.sort(
            (a, b) =>
              a.sub_account_id.localeCompare(b.sub_account_id) ||
              String(a.name || "").localeCompare(String(b.name || "")) ||
              String(a.code || "").localeCompare(String(b.code || ""))
          );
          setCatalog(items);
          setContractDetails((prev) => sanitizeDetailMap(prev));
          setSelectedProductCodes((prev) => {
            if (!prev.length) return prev;
            const codes = new Set(items.map((it) => it.code));
            return prev.filter((code) => codes.has(code));
          });
        }

        try {
          await ensureContractHeader(company.id);
        } catch (headerError) {
          console.error(
            "ensureContractHeader (openContractModal) error:",
            headerError
          );
        }

        const res = await axios.get(`/api/company-contracts/${company.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = res.data || {};
        const rawContractRef =
          data.contract_ref ??
          data.contractRef ??
          data.contract_number ??
          data.contractNumber ??
          "";
        const contractStartRaw =
          data.contract_date ??
          data.contractDate ??
          data.start_date ??
          data.begin_date ??
          data.contract_start ??
          "";
        const contractEndRaw =
          data.expire_date ??
          data.expireDate ??
          data.end_date ??
          data.finish_date ??
          data.contract_end ??
          "";
        const nextContractStart = normalizeDateInput(contractStartRaw);
        const nextContractEnd = normalizeDateInput(contractEndRaw);
        skipAutoDueDateRef.current = !!(nextContractStart && nextContractEnd);
        setBatchInvoiceDate(nextContractStart);
        setBatchDueDate(nextContractEnd);
        setContractNumber(rawContractRef ? String(rawContractRef).trim() : "");
        const rawItems = Array.isArray(data.items) ? data.items : [];
        const sanitizedItems = sanitizeItems(rawItems);
        setContractSelected(sanitizedItems.map((item) => item.product_code));
        const amountMap = {};
        sanitizedItems.forEach((item) => {
          amountMap[item.product_code] = Number(item.amount || 0);
        });
        setContractAmount(amountMap);
        setContractSourceUrl(
          data.source_url || sanitizedItems.find((x) => x.url)?.url || ""
        );
        setContractDetails((prev) => ({
          ...prev,
          [company.id]: { ...data, items: sanitizedItems },
        }));
      } catch (error) {
        console.error("load contract modal error:", error);
        MySwal.fire(
          L.swalErrTitle,
          error?.response?.data?.error || "",
          "error"
        );
      } finally {
        setContractBusy(false);
      }
    },
    [catalog.length, ensureContractHeader, resetContractFormState, token, L]
  );

  useEffect(() => {
    if (!companies.length) return;
    const params = new URLSearchParams(location.search);
    const companyParam = params.get("company");
    if (!companyParam) {
      autoOpenRef.current = null;
      return;
    }
    if (autoOpenRef.current === companyParam) return;
    const target = companies.find(
      (company) => String(company.id) === companyParam
    );
    if (target) {
      autoOpenRef.current = companyParam;
      openContractModal(target, "manage");
    }
  }, [companies, location.search, openContractModal]);

  useEffect(() => {
    if (!contractModalCompany) {
      smeLinkSyncRef.current = null;
      setSmeSelected(null);
      return;
    }

    if (!currentSmeLinkKey) {
      smeLinkSyncRef.current = null;
      return;
    }

    if (smeLinkSyncRef.current === currentSmeLinkKey) {
      return;
    }
    smeLinkSyncRef.current = currentSmeLinkKey;

    const [, linkIdPart = ""] = currentSmeLinkKey.split(":");
    if (!linkIdPart) {
      return;
    }
    const linkValue = String(linkIdPart);

    const applySelection = (optionList = []) => {
      const found = optionList.find((opt) => opt.value === linkValue);
      setSmeSelected(found || { value: linkValue, label: `#${linkValue}` });
    };

    const existing = smeOptions.find((opt) => opt.value === linkValue);
    if (existing) {
      applySelection(smeOptions);
      return;
    }

    let cancelled = false;

    (async () => {
      const opts = await fetchSmeCompanies();
      if (cancelled) return;
      applySelection(opts);
    })();

    return () => {
      cancelled = true;
    };
  }, [contractModalCompany, currentSmeLinkKey, fetchSmeCompanies, smeOptions]);

  const openScheduleModal = useCallback(() => setShowScheduleModal(true), []);
  const closeScheduleModal = useCallback(() => setShowScheduleModal(false), []);

  const closeContractModal = useCallback(() => {
    resetContractFormState();
    setContractModalCompany(null);
    setShowContractModal(false);
    setContractModalMode("manage");
    setQuickContractSearch("");
    autoOpenRef.current = null;
    navigate("/service-contract", { replace: true });
  }, [navigate, resetContractFormState]);

  const saveContracts = useCallback(async () => {
    if (!contractModalCompany) return;
    const items = contractSelected.map((code) => ({
      product_code: code,
      amount: Number(contractAmount[code] || 0),
    }));
    try {
      setContractBusy(true);
      const payload = {
        source_url: String(contractSourceUrl || "").trim(),
        contract_date: normalizeDateInput(batchInvoiceDate) || null,
        expire_date: normalizeDateInput(batchDueDate) || null,
        contract_ref: contractNumber ? String(contractNumber).trim() : null,
        items,
      };
      await axios.put(
        `/api/company-contracts/${contractModalCompany.id}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      MySwal.fire(L.swalSaveSuccess, "", "success");
      await fetchContractSummary(period.year, period.month, companies);
      closeContractModal();
    } catch (error) {
      console.error("save contracts error:", error);
      MySwal.fire(
        L.swalErrTitle,
        error?.response?.data?.error || "",
        "error"
      );
    } finally {
      setContractBusy(false);
    }
  }, [
    companies,
    contractAmount,
    contractModalCompany,
    contractSelected,
    contractSourceUrl,
    batchInvoiceDate,
    batchDueDate,
    contractNumber,
    fetchContractSummary,
    period,
    token,
    closeContractModal,
    L
  ]);

  const handleSaveSmeLink = useCallback(async () => {
    if (!contractModalCompany) return;
    const rawValue = smeSelected?.value;
    const parsed =
      rawValue == null || rawValue === "" ? null : Number(rawValue);
    const smeId = parsed != null && !Number.isNaN(parsed) ? parsed : null;
    try {
      setSmeSaving(true);
      smeLinkSyncRef.current = null;
      const header = await ensureContractHeader(contractModalCompany.id, {
        sme_company_id: smeId,
      });
      if (smeId == null) {
        setContractHeaders((prev) => ({
          ...prev,
          [contractModalCompany.id]: {
            ...(prev[contractModalCompany.id] || {}),
            sme_company_id: null,
          },
        }));
        setSmeSelected(null);
      } else if (header?.sme_company_id != null) {
        setContractHeaders((prev) => ({
          ...prev,
          [contractModalCompany.id]: {
            ...(prev[contractModalCompany.id] || {}),
            sme_company_id: header.sme_company_id,
          },
        }));
      }
      const label =
        smeId != null ? smeSelected?.label || `#${smeId}` : L.swalSmeUnlinked;
      MySwal.fire(L.swalSmeLinked, label, "success");
    } catch (error) {
      console.error("handleSaveSmeLink error:", error);
      MySwal.fire(
        L.swalErrTitle,
        error?.response?.data?.error || "",
        "error"
      );
    } finally {
      setSmeSaving(false);
    }
  }, [contractModalCompany, ensureContractHeader, smeSelected, L]);

  const handleManageContracts = useCallback(
    (company, mode = "manage") => {
      if (!company) return;
      autoOpenRef.current = String(company.id);
      navigate(`/service-contract?company=${company.id}`);
      openContractModal(company, mode);
    },
    [navigate, openContractModal]
  );

  const startCreateMode = useCallback(() => {
    autoOpenRef.current = null;
    resetContractFormState();
    setContractModalMode("create");
    setShowContractModal(true);
    setContractModalCompany(null);
    setQuickContractSearch("");
    navigate("/service-contract", { replace: true });
  }, [navigate, resetContractFormState]);
  const applyRecommendedProductCodes = useCallback((codes = []) => {
    const sanitized = Array.isArray(codes)
      ? Array.from(
          new Set(
            codes.map((code) => String(code || "").trim()).filter(Boolean)
          )
        )
      : [];
    if (!sanitized.length) return;

    let changed = false;
    setSelectedProductCodes((prev) => {
      const prevKey = Array.isArray(prev) ? prev.join("|") : "";
      const nextKey = sanitized.join("|");
      if (prevKey === nextKey) {
        return prev;
      }
      changed = true;
      return sanitized;
    });

    // Removed AI logging when applying recommended product codes
  }, []);

  // Removed AI autopilot helpers and effect

  // Removed AI automation functions and effects

  const activeContractHeader = contractModalCompany
    ? contractHeaders[contractModalCompany.id]
    : null;
  const activeContractDetail = contractModalCompany
    ? contractDetails[contractModalCompany.id]
    : null;
  const activeContractItems = Array.isArray(activeContractDetail?.items)
    ? activeContractDetail.items
    : [];
  const activeInvoiceRef = activeContractHeader?.invoice_ref || "";
  const activeHasInvoice = !!activeInvoiceRef;
  const activeHasSmeLink =
    activeContractHeader?.sme_company_id != null &&
    activeContractHeader.sme_company_id !== "";
  const activeProductCount = activeContractItems.length;
  const activeContractTotal = activeContractItems.reduce(
    (sum, item) =>
      sum + (Number.isFinite(Number(item.amount)) ? Number(item.amount) : 0),
    0
  );
  const activePayableCount = activeContractItems.filter(
    (item) => Number(item.amount || 0) > 0
  ).length;
  const activeSelectedCount = contractSelected.length;
  const activeSelectedTotal = contractSelected.reduce((sum, code) => {
    const value = Number(contractAmount[code] ?? 0);
    return sum + (Number.isNaN(value) ? 0 : value);
  }, 0);

  return (
    <div className="service-contract clean-ui d-flex">
      <Container className="mt-4">
        <div className="d-flex align-items-center justify-content-between mb-4 flex-wrap gap-3">
          <div>
            <h2 className="mb-1">{L.pageTitle}</h2>
            <div className="text-muted small">
              {L.pageSubtitle}
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Button
              variant="outline-secondary"
              size="sm"
              onClick={() => {
                const p = new URLSearchParams(location.search);
                fetchCustomers(p.get("company") || p.get("id"));
              }}
              disabled={loadingCompanies}
            >
              <i className="bi bi-arrow-repeat me-1" /> {L.refresh}
            </Button>
          </div>
        </div>

        <Row className="g-3 mb-4">
          <Col lg={3} md={6}>
            <Card className="shadow-sm h-100 border-0">
              <Card.Body>
                <div className="d-flex justify-content-between align-items-start">
                  <div>
                    <div className="text-muted text-uppercase small fw-semibold">
                      {L.totalCompanies}
                    </div>
                    <div className="fs-2 fw-bold mb-1">
                      {formatNumber(summaryMetrics.totalCompanies)}
                    </div>
                    <div className="text-muted small">
                      {L.total} {formatNumber(companies.length)} {L.companyUnit}
                    </div>
                  </div>
                  {summaryLoading && (
                    <Spinner animation="border" size="sm" variant="primary" />
                  )}
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col lg={3} md={6}>
            <Card className="shadow-sm h-100 border-0">
              <Card.Body>
                <div className="text-muted text-uppercase small fw-semibold">
                  {L.companiesWithContracts}
                </div>
                <div className="fs-2 fw-bold mb-1">
                  {formatNumber(summaryMetrics.withContracts)}
                </div>
                <div className="text-muted small mb-1">
                  {L.total} {formatNumber(summaryMetrics.contractItems)}{" "}
                  {L.contractsUnit}
                </div>
                <div className="text-muted small">
                  {L.companiesNoContract}{" "}
                  {formatNumber(summaryMetrics.withoutContracts)} {L.companyUnit}
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col lg={3} md={6}>
            <Card className="shadow-sm h-100 border-0">
              <Card.Body>
                <div className="text-muted text-uppercase small fw-semibold">
                  {L.readyForInvoice}
                </div>
                <div className="fs-2 fw-bold mb-1">
                  {formatNumber(summaryMetrics.readyForInvoice)}
                </div>
                <div className="text-muted small mb-1">
                  {L.invoiced} {formatNumber(summaryMetrics.withInvoice)}{" "}
                  {L.companyUnit}
                </div>
                <div className="text-muted small">
                  {L.withReceipts} {formatNumber(summaryMetrics.withReceipts)}{" "}
                  {L.companyUnit}
                </div>
              </Card.Body>
            </Card>
          </Col>
          <Col lg={3} md={6}>
            <Card className="shadow-sm h-100 border-0">
              <Card.Body>
                <div className="text-muted text-uppercase small fw-semibold">
                  {L.totalAmount}
                </div>
                <div className="fs-2 fw-bold mb-1">
                  {formatCurrency(summaryMetrics.totalAmount)}
                </div>
                <div className="text-muted small">
                  {L.average} {formatCurrency(summaryMetrics.averageAmount)}{" "}
                  {L.bahtPerItem}
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>

        <Row className="g-3 align-items-end mb-3">
          <Col md={4}>
            <Form.Label>{L.searchCompanyLabel}</Form.Label>
            <Form.Control
              type="text"
              placeholder={L.searchCompanyPlaceholder}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </Col>
          <Col md={4}>
            <Form.Label>{L.serviceLabel}</Form.Label>
            <div className="d-flex gap-2">
              <Form.Select
                value={activeProductFilter || ""}
                onChange={(event) =>
                  setActiveProductFilter(event.target.value || null)
                }
                className="flex-grow-1"
              >
                <option value="">{L.allServices}</option>
                {displayedProducts.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name || item.code}
                  </option>
                ))}
              </Form.Select>
              <Button
                variant="outline-primary"
                size="sm"
                className="flex-shrink-0"
                onClick={() => setShowProductPicker(true)}
              >
                <i className="bi bi-ui-checks-grid me-1" /> {L.manage}
              </Button>
            </div>
            <div className="form-text mt-1">
              {selectedProductCodes.length > 0
                ? L.showSelectedOnly.replace("{n}", selectedProductCodes.length.toLocaleString())
                : L.showAllG1G2}
            </div>
          </Col>
          <Col md="auto" className="ms-auto">
            <div className="d-flex gap-2 mt-2 mt-md-4">
              <Button
                variant="primary"
                className="d-flex align-items-center"
                onClick={startCreateMode}
              >
                <span className="me-2" role="img" aria-label="create">
                  ➕
                </span>
                {L.createBtn}
              </Button>
              <Button
                variant="success"
                className="d-flex align-items-center"
                onClick={() => setShowExportModal(true)}
              >
                <i className="bi bi-file-earmark-excel me-2" /> {L.exportExcel}
              </Button>
            </div>
          </Col>
        </Row>
        <Modal
          show={showExportModal}
          onHide={() => setShowExportModal(false)}
          centered
        >
          <Modal.Header closeButton>
            <Modal.Title>{L.expTitle}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {EXPORT_FIELD_DEFINITIONS.map((field) => {
              const sanitized = field.key
                .replace(/[^a-z0-9]+/gi, "-")
                .toLowerCase();
              // Display the localized label (which is the key) or map if needed.
              // Since we use English keys for logic, we might want to translate display.
              // For simplicity here, we use the label from DEFINITIONS, but you could map it to L.
              return (
                <Form.Check
                  key={field.key}
                  id={`export-field-${sanitized}`}
                  type="checkbox"
                  label={`${field.label} (${field.key})`}
                  checked={!!exportFieldSelection[field.key]}
                  onChange={() => toggleExportField(field.key)}
                />
              );
            })}
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => setShowExportModal(false)}
            >
              {L.cancel}
            </Button>
            <Button variant="primary" onClick={handleExportToExcel}>
              {L.expBtn}
            </Button>
          </Modal.Footer>
        </Modal>

        {loadingCompanies ? (
          <div
            className="d-flex align-items-center justify-content-center"
            style={{ minHeight: "30vh" }}
          >
            <Spinner animation="border" role="status">
              <span className="visually-hidden">{L.loading}</span>
            </Spinner>
          </div>
        ) : filteredCompanies.length === 0 ? (
          <Alert variant="secondary">{L.modNoComp}</Alert>
        ) : (
          <Card className="shadow-sm">
            <Card.Body className="p-0">
              <div className="table-responsive">
                <Table striped hover responsive className="mb-0 align-middle">
                  <thead className="table-light">
                    <tr>
                      <th style={{ width: "60px" }}>{L.tblNo}</th>
                      <th>{L.tblCompany}</th>
                      <th>{L.tblContractNo}</th>
                      <th>{L.tblServices}</th>
                      <th>{L.tblStatus}</th>
                      <th style={{ width: "260px" }}>{L.tblActions}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCompanies.map((company, index) => {
                      const hasContract = !!contractSummary[company.id];
                      const detail = contractDetails[company.id];
                      const contractItems = Array.isArray(detail?.items)
                        ? detail.items
                        : [];
                      const contractNumbers = Array.from(
                        new Set(
                          contractItems
                            .map((item) => getContractNumberFromItem(item))
                            .filter(Boolean)
                        )
                      );
                      const serviceList = Array.from(
                        new Set(
                          contractItems
                            .map(
                              (item) =>
                                item.name ||
                                item.product_name ||
                                item.productName ||
                                item.product_code ||
                                item.code
                            )
                            .filter(Boolean)
                        )
                      );
                      const totalContract = contractItems.reduce(
                        (sum, item) => sum + Number(item.amount || 0),
                        0
                      );
                      const header = contractHeaders[company.id];
                      const invoiceRef = header?.invoice_ref || "";
                      const hasInvoice = !!invoiceRef;
                      const hasSmeLink =
                        header?.sme_company_id != null &&
                        header.sme_company_id !== "";
                      const payableContracts = contractItems.filter(
                        (item) => Number(item.amount || 0) > 0
                      );
                      const receipts = receiptsByCompany[company.id] || {};
                      const hasAnyReceipt = ["RI", "RE", "TAX"].some(
                        (type) => receipts[type]
                      );
                      const invoiceButtonDisabled =
                        hasInvoice ||
                        !hasSmeLink ||
                        payableContracts.length === 0 ||
                        invoiceCreatingId === company.id;
                        
                      const invoiceTooltipMessage = (() => {
                        if (hasInvoice) return L.tipInvCreated.replace("{ref}", invoiceRef);
                        if (!header?.header_id)
                          return L.tipNoHeader;
                        if (!hasSmeLink)
                          return L.tipNoSme;
                        if (!payableContracts.length)
                          return L.tipNoPayable;
                        if (invoiceCreatingId === company.id)
                          return L.tipCreating;
                        return L.tipReady;
                      })();
                      return (
                        <tr key={company.id}>
                          <td>{index + 1}</td>
                          <td>
                            <div className="fw-semibold">
                              {companyName(company) || "-"}
                            </div>
                            <div className="text-muted small">
                              {L.tblTaxId}: {companyTaxId(company) || "-"}
                            </div>
                          </td>
                          <td>
                            {contractNumbers.length
                              ? contractNumbers.join(", ")
                              : "-"}
                          </td>
                          <td>
                            {serviceList.length ? (
                              <div className="d-flex flex-wrap gap-1">
                                {serviceList.map((service) => (
                                  <Badge
                                    key={`${company.id}-${service}`}
                                    bg="light"
                                    text="dark"
                                    className="fw-normal"
                                  >
                                    {service}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-muted">-</span>
                            )}
                          </td>
                          <td>
                            <div className="d-flex flex-column gap-2">
                              <div className="d-flex flex-wrap gap-2">
                                <Badge
                                  bg={hasContract ? "success" : "secondary"}
                                  className="fw-normal text-uppercase"
                                >
                                  {hasContract
                                    ? L.stHasContract
                                    : L.stNoContract}
                                </Badge>
                                <Badge
                                  bg={hasInvoice ? "success" : "warning"}
                                  className={`fw-semibold ${
                                    hasInvoice ? "" : "text-dark"
                                  }`}
                                >
                                  {hasInvoice
                                    ? L.stHasInvoice
                                    : L.stNoInvoice}
                                </Badge>
                              </div>
                              {hasContract && (
                                <div className="text-muted small">
                                  {L.tblTotalContract} {totalContract.toLocaleString()}{" "}
                                  THB
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <div className="company-action-grid">
                              <OverlayTrigger
                                placement="top"
                                overlay={
                                  <Tooltip id={`invoice-tip-${company.id}`}>
                                    {invoiceTooltipMessage}
                                  </Tooltip>
                                }
                              >
                                <span className="company-action-grid__item d-inline-block">
                                  <Button
                                    variant={
                                      hasInvoice ? "success" : "outline-primary"
                                    }
                                    size="sm"
                                    disabled={invoiceButtonDisabled}
                                    style={
                                      invoiceButtonDisabled
                                        ? { pointerEvents: "none" }
                                        : undefined
                                    }
                                    className="company-action-btn"
                                    onClick={() => handleCreateInvoice(company)}
                                  >
                                    {invoiceCreatingId === company.id ? (
                                      <>
                                        <Spinner
                                          animation="border"
                                          size="sm"
                                          className="me-1"
                                        />
                                        {L.actCreating}
                                      </>
                                    ) : (
                                      <>
                                        <i className="bi bi-receipt-cutoff me-1" />{" "}
                                        {hasInvoice
                                          ? L.actCreated
                                          : L.actCreateInv}
                                      </>
                                    )}
                                  </Button>
                                </span>
                              </OverlayTrigger>
                              <div className="company-action-grid__item">
                                <Button
                                  variant="outline-success"
                                  size="sm"
                                  className="company-action-btn"
                                  onClick={() => openReceiptForm(company)}
                                >
                                  <i className="bi bi-cash-coin me-1" />{" "}
                                  {L.actReceipt}
                                </Button>
                              </div>
                              <div className="company-action-grid__item">
                                <Button
                                  variant="outline-primary"
                                  size="sm"
                                  className="company-action-btn"
                                  onClick={() => handleManageContracts(company)}
                                >
                                  <i className="bi bi-pencil-square me-1" />{" "}
                                  {L.actManage}
                                </Button>
                              </div>
                              <div className="company-action-grid__item">
                                <Button
                                  variant="outline-primary"
                                  size="sm"
                                  className="btn-outline-schedule company-action-btn"
                                  onClick={openScheduleModal}
                                >
                                  <i className="bi bi-bell me-1" />{" "}
                                  {L.actSchedule}
                                </Button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </div>
            </Card.Body>
          </Card>
        )}

        <Modal
          show={showContractModal}
          onHide={closeContractModal}
          size="lg"
          centered
        >
          <Modal.Header closeButton>
            <Modal.Title>
              {contractModalCompany ? (
                <>
                  {isCreateMode ? L.modCreateTitle : L.modContractTitle} —{" "}
                  {companyName(contractModalCompany)}
                </>
              ) : isCreateMode ? (
                L.modCreateTitle
              ) : (
                L.modContractTitle
              )}
            </Modal.Title>
          </Modal.Header>

          <Modal.Body>
            {!contractModalCompany ? (
              isCreateMode ? (
                <>
                  <div className="mb-3">
                    <div className="fw-semibold">
                      {L.modSelectCompany}
                    </div>
                    <div className="text-muted small">
                      {L.modFindCompany}
                    </div>
                  </div>
                  <Form.Control
                    type="text"
                    placeholder={L.searchCompanyPlaceholder}
                    value={quickContractSearch}
                    onChange={(event) =>
                      setQuickContractSearch(event.target.value)
                    }
                    className="mb-3"
                  />
                  <div className="small text-muted mb-3">
                    {L.modFoundComp.replace("{n}", quickContractCompanies.length.toLocaleString())}
                  </div>
                  <div style={{ maxHeight: "50vh", overflowY: "auto" }}>
                    {quickContractCompanies.length === 0 ? (
                      <Alert variant="secondary" className="py-3 text-center">
                        {L.modNoComp}
                      </Alert>
                    ) : (
                      <ListGroup variant="flush">
                        {quickContractCompanies.map((company) => {
                          const header = contractHeaders[company.id] || {};
                          const detail = contractDetails[company.id];
                          const items = Array.isArray(detail?.items)
                            ? detail.items
                            : [];
                          const total = items.reduce(
                            (sum, item) => sum + Number(item.amount || 0),
                            0
                          );
                          const hasContract = !!contractSummary[company.id];
                          const hasSmeLink =
                            header?.sme_company_id != null &&
                            header.sme_company_id !== "";
                          const hasInvoice = !!header?.invoice_ref;
                          return (
                            <ListGroup.Item key={company.id} className="py-3">
                              <div className="d-flex flex-column flex-lg-row gap-3 align-items-lg-center">
                                <div className="flex-grow-1">
                                  <div className="fw-semibold">
                                    {companyName(company) || "-"}
                                  </div>
                                  <div className="text-muted small">
                                    {L.tblTaxId}:{" "}
                                    {companyTaxId(company) || "-"}
                                  </div>
                                  <div className="d-flex flex-wrap gap-2 mt-2">
                                    <Badge
                                      bg={hasContract ? "success" : "secondary"}
                                      className="fw-normal"
                                    >
                                      {hasContract
                                        ? L.stHasContract
                                        : L.stNoContract}
                                    </Badge>
                                    <Badge
                                      bg={total > 0 ? "info" : "secondary"}
                                      className="fw-normal text-dark"
                                    >
                                      {total > 0
                                        ? `${L.tblTotalContract} ${total.toLocaleString()} THB`
                                        : "No Amount"}
                                    </Badge>
                                    <Badge
                                      bg={hasSmeLink ? "primary" : "secondary"}
                                      className="fw-normal"
                                    >
                                      {hasSmeLink
                                        ? L.stLinkedSME
                                        : L.stNoSME}
                                    </Badge>
                                    {hasInvoice && (
                                      <Badge bg="success" className="fw-normal">
                                        {L.stHasInvoice}
                                      </Badge>
                                    )}
                                  </div>
                                </div>
                                <div className="d-grid gap-2 d-lg-flex">
                                  <Button
                                    variant="outline-primary"
                                    size="sm"
                                    className="d-flex align-items-center justify-content-center gap-2"
                                    onClick={() =>
                                      handleManageContracts(company, "create")
                                    }
                                  >
                                    <i className="bi bi-pencil-square" />{" "}
                                    {L.manage}
                                  </Button>
                                </div>
                              </div>
                            </ListGroup.Item>
                          );
                        })}
                      </ListGroup>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-5 text-center">
                  <Spinner animation="border" className="mb-2" />
                  <div className="text-muted">{L.loading}</div>
                </div>
              )
            ) : (
              <>
                <Row className="g-3 mb-3">
                  <Col md={6}>
                    <Form.Label className="fw-semibold">
                      {L.modContractDate}
                    </Form.Label>
                    <Form.Control
                      type="date"
                      value={batchInvoiceDate}
                      onChange={(event) =>
                        setBatchInvoiceDate(event.target.value)
                      }
                      disabled={batchCreateSubmitting}
                    />
                  </Col>
                  <Col md={6}>
                    <Form.Label className="fw-semibold">{L.modExpireDate}</Form.Label>
                    <Form.Control
                      type="date"
                      value={batchDueDate}
                      onChange={(event) => setBatchDueDate(event.target.value)}
                      disabled={batchCreateSubmitting}
                    />
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="contractNumber">
                      <Form.Label>{L.modContractNo}</Form.Label>
                      <Form.Control
                        type="text"
                        value={contractNumber}
                        onChange={(e) => setContractNumber(e.target.value)}
                      />
                    </Form.Group>
                  </Col>
                </Row>
                <div className="bg-light border rounded-4 p-3 p-md-4 mb-4">
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                    <div>
                      <div className="small text-muted text-uppercase">
                        {L.modCompanyInfo}
                      </div>
                      <div className="fw-semibold fs-5">
                        {companyName(contractModalCompany) || "-"}
                      </div>
                      <div className="text-muted small">
                        {L.tblTaxId}:{" "}
                        {companyTaxId(contractModalCompany) || "-"}
                      </div>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <Badge
                        bg={activeHasInvoice ? "success" : "warning"}
                        className={`fw-semibold ${
                          activeHasInvoice ? "" : "text-dark"
                        }`}
                      >
                        <i className="bi bi-receipt-cutoff me-1" />
                        {activeHasInvoice
                          ? L.modReadyInv
                          : L.modWaitInv}
                      </Badge>
                      <Badge
                        bg={activeHasSmeLink ? "primary" : "secondary"}
                        className="fw-semibold"
                      >
                        <i className="bi bi-building-gear me-1" />
                        {activeHasSmeLink
                          ? L.stLinkedSME
                          : L.stNoSME}
                      </Badge>
                      <Badge
                        bg={activeProductCount ? "info" : "secondary"}
                        className="fw-semibold text-dark"
                      >
                        <i className="bi bi-box-seam me-1" />
                        {activeProductCount
                          ? `${activeProductCount.toLocaleString()} Items`
                          : "No Items"}
                      </Badge>
                    </div>
                  </div>
                  <Row className="g-3 mt-1">
                    <Col md={4}>
                      <div className="p-3 bg-white rounded-3 border h-100">
                        <div className="small text-muted text-uppercase">
                          Current Total
                        </div>
                        <div className="fs-5 fw-semibold mt-1 text-primary">
                          {activeContractTotal.toLocaleString()} THB/Month
                        </div>
                        <div className="small text-muted mt-2">
                          Total {activePayableCount.toLocaleString()}{" "}
                          payable items
                        </div>
                      </div>
                    </Col>
                    <Col md={4}>
                      <div className="p-3 bg-white rounded-3 border h-100">
                        <div className="small text-muted text-uppercase">
                          Selected in Form
                        </div>
                        <div className="fs-5 fw-semibold mt-1">
                          {activeSelectedCount
                            ? `${activeSelectedCount.toLocaleString()} Items`
                            : "None selected"}
                        </div>
                        <div className="small text-muted mt-2">
                          Total to save {activeSelectedTotal.toLocaleString()}{" "}
                          THB/Month
                        </div>
                      </div>
                    </Col>
                    <Col md={4}>
                      <div className="p-3 bg-white rounded-3 border h-100">
                        <div className="small text-muted text-uppercase">
                          {L.modSourceUrl}
                        </div>
                        {contractSourceUrl ? (
                          <Button
                            variant="link"
                            size="sm"
                            className="p-0 text-decoration-none"
                            onClick={() => {
                              if (!contractSourceUrl) return;
                              const url = toSafeUrl(contractSourceUrl);
                              if (url && typeof window !== "undefined") {
                                window.open(url, "_blank", "noopener");
                              }
                            }}
                          >
                            <i className="bi bi-box-arrow-up-right me-1" />{" "}
                            {L.modOpenLink}
                          </Button>
                        ) : (
                          <div className="small text-muted mt-1">
                            {L.modNoLink}
                          </div>
                        )}
                      </div>
                    </Col>
                  </Row>
                </div>

                <div className="border rounded-3 p-3 p-md-4 mb-4">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                    <div>
                      <div className="fw-semibold">
                        {L.modSmeLinkTitle}
                      </div>
                      <div className="text-muted small">
                        {L.modSmeLinkDesc}
                      </div>
                    </div>
                    {activeHasSmeLink && (
                      <Badge bg="success" className="fw-normal">
                        <i className="bi bi-check2-circle me-1" /> {L.stLinkedSME}
                      </Badge>
                    )}
                  </div>
                  <Row className="g-3 align-items-end">
                    <Col lg={5} md={12}>
                      <Form.Group>
                        <Form.Label className="fw-semibold">
                          {L.modSmeLabel}
                        </Form.Label>
                        <CreatableSelect
                          isClearable
                          isLoading={smeBusy}
                          options={smeOptions}
                          value={smeSelected}
                          onMenuOpen={() => fetchSmeCompanies()}
                          onInputChange={(input) => {
                            fetchSmeCompanies(input);
                            return input;
                          }}
                          getOptionValue={(opt) => String(opt?.value ?? "")}
                          getOptionLabel={(opt) => String(opt?.label ?? "")}
                          onChange={(opt) => {
                            setSmeSelected(opt);
                            smeLinkSyncRef.current = null;
                            if (contractModalCompany) {
                              const rawValue = opt?.value;
                              const parsed =
                                rawValue == null || rawValue === ""
                                  ? null
                                  : Number(rawValue);
                              const nextValue =
                                parsed != null && !Number.isNaN(parsed)
                                  ? parsed
                                  : rawValue ?? null;
                              setContractHeaders((prev) => ({
                                ...prev,
                                [contractModalCompany.id]: {
                                  ...(prev[contractModalCompany.id] || {}),
                                  sme_company_id: nextValue,
                                },
                              }));
                            }
                          }}
                          placeholder={L.modSmeSearch}
                          menuPortalTarget={
                            typeof document !== "undefined"
                              ? document.body
                              : null
                          }
                          menuPosition="fixed"
                          classNamePrefix="select"
                          styles={{
                            menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                          }}
                        />
                      </Form.Group>
                    </Col>
                    <Col lg={3} md={6}>
                      <Button
                        variant="primary"
                        size="sm"
                        className="w-100 d-flex align-items-center justify-content-center gap-2"
                        onClick={handleSaveSmeLink}
                        disabled={smeSaving}
                      >
                        {smeSaving ? (
                          <>
                            <Spinner
                              animation="border"
                              size="sm"
                              className="me-1"
                            />
                            {L.modSmeLinking}
                          </>
                        ) : (
                          <>
                            <i className="bi bi-link-45deg" /> {L.modSmeSave}
                          </>
                        )}
                      </Button>
                    </Col>
                    <Col lg={4} md={6}>
                      <div className="d-flex flex-column flex-lg-row gap-2">
                        <Button
                          variant="outline-secondary"
                          size="sm"
                          className="w-100 d-flex align-items-center justify-content-center gap-2"
                          onClick={() => setShowContractPicker(true)}
                        >
                          <i className="bi bi-plus-square" /> {L.modAddItems}
                        </Button>
                      </div>
                    </Col>
                  </Row>
                </div>

                <div className="border rounded-3 p-3 p-md-4">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                    <div>
                      <div className="fw-semibold">{L.modSelectedTitle}</div>
                      <div className="text-muted small">
                        {L.modSelectedDesc}
                      </div>
                    </div>
                    <div className="small text-muted">
                      {L.modSelectNote}
                    </div>
                  </div>

                  {contractSelected.length === 0 ? (
                    <Alert variant="secondary" className="py-3 text-center">
                      {L.modNoSelected}
                    </Alert>
                  ) : (
                    <>
                      <div className="rounded-3 border overflow-hidden">
                        <div className="d-none d-md-flex bg-light fw-semibold small text-muted px-3 py-2">
                          <div className="flex-grow-1">{L.modColItem}</div>
                          <div style={{ width: "220px" }} className="text-end">
                            {L.modColAmount}
                          </div>
                        </div>
                        {contractSelected.map((code) => {
                          const meta =
                            catalog.find((x) => x.code === code) ||
                            (Array.isArray(
                              contractDetails[contractModalCompany?.id]?.items
                            )
                              ? contractDetails[
                                  contractModalCompany?.id
                                ].items.find(
                                  (item) => item.product_code === code
                                )
                              : null);
                          return (
                            <div
                              key={code}
                              className="border-top px-3 py-3 d-flex flex-column flex-md-row align-items-md-center gap-2"
                              style={{
                                backgroundColor: "rgba(248,249,250,0.6)",
                              }}
                            >
                              <div className="flex-grow-1">
                                <div className="fw-semibold">
                                  {meta?.name || code}
                                </div>
                                <div className="small text-muted">
                                  [{code}] · {meta?.sub_account_id || "-"}
                                </div>
                              </div>
                              <div className="w-50 w-md-30">
                                <Form.Control
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={contractAmount[code] ?? ""}
                                  placeholder="0.00"
                                  className="shadow-sm"
                                  onChange={(e) =>
                                    setContractAmount((prev) => ({
                                      ...prev,
                                      [code]: e.target.value,
                                    }))
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="d-flex justify-content-between align-items-center bg-white border rounded-3 px-3 py-2 mt-3">
                        <div className="small text-muted">
                          {L.modTotalSave}
                        </div>
                        <div className="fw-semibold text-primary">
                          {activeSelectedTotal.toLocaleString()} THB/Month
                        </div>
                      </div>
                    </>
                  )}

                  <div className="form-text mt-3">
                    {L.modSaveNote}
                  </div>
                </div>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={closeContractModal}>
              {L.close}
            </Button>
            {contractModalCompany && (
              <Button
                variant="primary"
                onClick={saveContracts}
                disabled={contractBusy}
              >
                {contractBusy && (
                  <Spinner animation="border" size="sm" className="me-2">
                    <span className="visually-hidden">{L.loading}</span>
                  </Spinner>
                )}
                <i className="bi bi-save me-1" /> {L.save}
              </Button>
            )}
          </Modal.Footer>
        </Modal>

        <Modal
          show={showScheduleModal}
          onHide={closeScheduleModal}
          size="xl"
          fullscreen="lg-down"
          scrollable
        >
          <Modal.Header closeButton>
            <Modal.Title>{scheduleModalTitle}</Modal.Title>
          </Modal.Header>
          <Modal.Body className="p-0">
            <ServiceContractInvoicePanel compact />
          </Modal.Body>
        </Modal>

        <Modal
          show={showContractPicker}
          onHide={() => setShowContractPicker(false)}
          size="lg"
          centered
        >
          <Modal.Header closeButton>
            <Modal.Title>{L.pickTitle}</Modal.Title>
          </Modal.Header>

          <Modal.Body>
            <div className="mb-3">
              <Form.Control
                type="text"
                placeholder={L.pickSearch}
                value={contractSearch}
                onChange={(e) => setContractSearch(e.target.value)}
              />
              <div className="small text-muted mt-1">
                {L.pickSubtitle.replace("{n}", visibleContractItems.length.toLocaleString())}
              </div>
            </div>

            <div style={{ maxHeight: "50vh", overflow: "auto" }}>
              {visibleContractItems.length === 0 && (
                <Alert variant="secondary" className="py-2">
                  {L.pickNoItems}
                </Alert>
              )}

              <Row className="g-2">
                {visibleContractItems.map((item) => {
                  const checked = contractSelected.includes(item.code);
                  return (
                    <Col md={6} key={`${item.sub_account_id}_${item.code}`}>
                      <div
                        role="button"
                        tabIndex={0}
                        className={`contract-option ${
                          checked ? "selected" : ""
                        }`}
                        style={{
                          borderRadius: "12px",
                          border: checked
                            ? "2px solid #0d6efd"
                            : "1px solid #dee2e6",
                          padding: "10px 12px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "12px",
                          backgroundColor: checked
                            ? "rgba(13,110,253,0.08)"
                            : "#ffffff",
                          boxShadow: checked
                            ? "0 2px 6px rgba(13,110,253,0.18)"
                            : "0 1px 3px rgba(15,23,42,0.08)",
                          transition: "all 0.15s ease-in-out",
                          cursor: "pointer",
                        }}
                        onClick={() =>
                          updateContractSelection(item.code, !checked)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            updateContractSelection(item.code, !checked);
                          }
                        }}
                      >
                        <div className="me-3">
                          <div
                            className="fw-semibold"
                            style={{ fontSize: "0.9rem" }}
                          >
                            {item.name || item.code}
                          </div>
                          <div
                            className="text-muted"
                            style={{ fontSize: "0.75rem" }}
                          >
                            [{item.code}] · {item.sub_account_id}
                          </div>
                        </div>
                        <Form.Check
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            updateContractSelection(item.code, e.target.checked)
                          }
                          onClick={(e) => e.stopPropagation()}
                          style={{ pointerEvents: "auto" }}
                        />
                      </div>
                    </Col>
                  );
                })}
              </Row>
            </div>

            <div className="form-text mt-2">
              {L.pickNote}
            </div>
          </Modal.Body>

          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => setShowContractPicker(false)}
            >
              {L.cancel}
            </Button>
            <Button
              variant="primary"
              onClick={() => setShowContractPicker(false)}
            >
              {L.confirm}
            </Button>
          </Modal.Footer>
        </Modal>
        <Modal
          show={showReceiptModal}
          onHide={closeReceiptModal}
          size="xl"
          centered
        >
          <Modal.Header closeButton>
            <Modal.Title>
              🧾 {L.receiptTitle} — {companyName(receiptCompany) || "-"}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <ReceiptForm
              invoiceId={receiptInvoiceId}
              companyId={receiptCompany?.id || null}
              teamId={localStorage.getItem("team_id") || undefined}
              onSuccess={handleReceiptSuccess}
              onClose={closeReceiptModal}
            />
          </Modal.Body>
        </Modal>

        <Modal
          show={showProductPicker}
          onHide={() => setShowProductPicker(false)}
          size="lg"
          centered
        >
          <Modal.Header closeButton>
            <Modal.Title>{L.prodPickTitle}</Modal.Title>
          </Modal.Header>

          <Modal.Body>
            <div className="mb-3">
              <Form.Control
                type="text"
                placeholder={L.searchPlaceholder}
                value={productPickerSearch}
                onChange={(e) => setProductPickerSearch(e.target.value)}
              />
              <div className="small text-muted mt-1">
                Found {productPickerItems.length.toLocaleString()} items
              </div>
            </div>

            <div className="mb-3 d-flex gap-2 flex-wrap">
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={handleSelectAllProducts}
                disabled={!catalog.length}
              >
                {L.prodPickAll}
              </Button>
              <Button
                variant="outline-secondary"
                size="sm"
                onClick={handleClearProducts}
                disabled={!selectedProductCodes.length}
              >
                {L.prodPickClear}
              </Button>
            </div>

            <div style={{ maxHeight: "60vh", overflow: "auto" }}>
              {productPickerItems.length === 0 && (
                <Alert variant="secondary" className="py-2">
                  {L.noItems}
                </Alert>
              )}

              <Row className="g-2">
                {productPickerItems.map((item) => {
                  const picked = selectedProductCodes.includes(item.code);
                  return (
                    <Col md={6} key={`${item.sub_account_id}_${item.code}`}>
                      <div
                        role="button"
                        tabIndex={0}
                        className={`contract-option ${
                          picked ? "selected" : ""
                        }`}
                        style={{
                          borderRadius: "12px",
                          border: picked
                            ? "2px solid #0d6efd"
                            : "1px solid #dee2e6",
                          padding: "10px 12px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "12px",
                          backgroundColor: picked
                            ? "rgba(13,110,253,0.08)"
                            : "#ffffff",
                          boxShadow: picked
                            ? "0 2px 6px rgba(13,110,253,0.18)"
                            : "0 1px 3px rgba(15,23,42,0.08)",
                          transition: "all 0.15s ease-in-out",
                          cursor: "pointer",
                        }}
                        onClick={() => toggleProductSelection(item.code)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            toggleProductSelection(item.code);
                          }
                        }}
                      >
                        <div className="me-3" style={{ flex: 1 }}>
                          <div
                            className="fw-semibold d-flex align-items-center gap-2"
                            style={{ fontSize: "0.9rem" }}
                          >
                            <i className="bi bi-calculator" />
                            <span>{item.name || item.code}</span>
                          </div>
                          <div
                            className="text-muted"
                            style={{ fontSize: "0.75rem" }}
                          >
                            [{item.code}] ? {item.sub_account_id}
                          </div>
                        </div>
                        <Form.Check
                          type="checkbox"
                          checked={picked}
                          onChange={(e) =>
                            updateProductSelection(item.code, e.target.checked)
                          }
                          onClick={(e) => e.stopPropagation()}
                          style={{ pointerEvents: "auto" }}
                        />
                      </div>
                    </Col>
                  );
                })}
              </Row>
            </div>
          </Modal.Body>

          <Modal.Footer>
            <Button
              variant="secondary"
              onClick={() => setShowProductPicker(false)}
            >
              {L.close}
            </Button>
          </Modal.Footer>
        </Modal>
      </Container>
      <LineChat />
    </div>
  );
}