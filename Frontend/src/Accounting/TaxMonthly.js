// TaxMonthlyCards.js
// ==================
// หน้านี้ใช้จัดการ "Checklist ภาษีรายเดือน" ต่อบริษัท มี Dashboard/KPI, ตัวกรอง, การ์ดบริษัท, Modal กรอก และรับชำระเงิน
// ปรับปรุงครั้งนี้ (เวอร์ชันปรับให้ใช้ COA จริง + เสถียรภาพ/ความปลอดภัย):
// 1) ดึงรายการ checklistItems แบบ Dynamic จากตาราง chart_of_accounts_sub (เฉพาะ sub_account_id=G3)
//    - ใช้ product_code เป็น key เก็บ/ส่งให้ BE
//    - ใช้ product_name เป็นชื่อที่แสดงบน UI
// 2) ปรับการแสดงผล/ตัวกรอง/Export-Import ให้ใช้ code เป็นแกน (โชว์ชื่อจาก name)
// 3) ปรับ Socket ให้สร้าง connection ใน useEffect + cleanup (กันเปิดหลายเส้น)
// 4) ปิดช่อง XSS ใน toast ด้วยการ escape ค่าที่มาจากผู้ใช้
// 5) แก้ฟังก์ชันตรวจ "ครบถ้วน" ให้จำนวนเงิน = 0 ยังถือว่าครบได้ หากฟิลด์อื่นครบ
// 6) ยกเลิกการ "เพิ่มรายการ" จากการ์ด (กดที่ tile = ลบเท่านั้น ตาม requirement)
// 7) แก้ stale state ตอนเปลี่ยนเดือน: fetchAll(year, month)
// 8) ยอดค้างชำระไม่ให้ติดลบในการ์ด
// 9) Export header เป็น "ชื่อ [code] - ฟิลด์" และ Import อ่านจาก header ตามนี้
// 10) ✅ เพิ่ม logic สร้าง Invoice ได้ครั้งเดียว/เดือน/บริษัท, การ์ดเป็นพื้นหลังเขียวเมื่อมี IV หรือจ่ายครบ, และแสดงเลข IV มุมขวาบน
// 11) ✅ เปลี่ยน “รับชำระเงิน” ให้เปิด ReceiptForm (RI/RE/TAX) แทน payment-receipts modal เก่า
// 12) ✅ (ใหม่) เมื่อเกิน Due Date และยังค้างชำระ → การ์ดเป็นพื้นหลังแดง + แสดง “เกินกำหนด X วัน”

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Select from "react-select";
import CreatableSelect from "react-select/creatable";
import axios from "axios";
import api from "../api";
import { useNavigate } from "react-router-dom";
import {
  Card,
  Button,
  Form,
  Modal,
  Row,
  Col,
  Container,
  OverlayTrigger,
  Tooltip,
  Alert,
} from "react-bootstrap";
import io from "socket.io-client";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import * as XLSX from "xlsx";

// ✅ ใช้ ReceiptForm แบบ popup
import ReceiptForm from "../Finance/ReceiptForm";
import QuotationSidebar from "../Finance/QuotationSidebar";
const BILLING_BASE =
  process.env.REACT_APP_BILLING_BASE_URL || window.location.origin;

// ===== SweetAlert2 =====
const MySwal = withReactContent(Swal);

// ===== รายชื่อผู้จัดทำ/ผู้ตรวจทาน แบบเลือกหรือพิมพ์เพิ่มได้ (โหลดจาก API) =====

// ทำให้ข้อมูลจาก BE อยู่ในรูปแบบเดียวกันเสมอ

export default function TaxMonthlyCards() {
  // ====== State หลัก ======
  const [companies, setCompanies] = useState([]); // รายชื่อบริษัททั้งหมด
  const [dataByCompany, setDataByCompany] = useState({}); // { company_id: { header, checklists: { [code]: {...} } } }
  const [formData, setFormData] = useState({}); // ใช้โชว์ใน "การ์ดบริษัท"
  const [editingForm, setEditingForm] = useState({}); // ข้อมูลใน Modal ที่กำลังแก้ไข
  const [showModal, setShowModal] = useState(false); // Modal แก้ไข checklist ของบริษัท
  const [activeCompany, setActiveCompany] = useState(null); // บริษัทที่กำลังแก้ไขใน Modal
  // ใบเสร็จที่ผูกกับ IV ของแต่ละบริษัท: { [company_id]: { RI: rec|undefined, RE: rec|undefined, TAX: rec|undefined } }
  const [receiptsByCompany, setReceiptsByCompany] = useState({});
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarMode, setSidebarMode] = useState("iv-create");
  const [sidebarInvoice, setSidebarInvoice] = useState(null);
  const [sidebarCompany, setSidebarCompany] = useState(null);

  // ✅ Modal ใบเสร็จ (ReceiptForm)
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [manuallyAddedCompanies, setManuallyAddedCompanies] = useState([]);
  const [showAddCompanyModal, setShowAddCompanyModal] = useState(false);
  const [selectedCompanyIdToAdd, setSelectedCompanyIdToAdd] = useState(null);
  const pendingManualCompaniesRef = useRef(new Set());
  // Default checklist item to auto-focus when adding a company (Thai name)
  const DEFAULT_AUTO_ITEM_NAME = "กองทุนช่วยเหลือประชาชนทางกฎหมาย";

  // ====== Language (sync with Sidebar toggle) ======
  const [language, setLanguage] = useState(
    () => localStorage.getItem("language") || "th"
  );
  useEffect(() => {
    const onLangEvt = (e) =>
      setLanguage(e?.detail || localStorage.getItem("language") || "th");
    const onStorage = (e) => {
      if (e.key === "language") setLanguage(e.newValue || "th");
    };
    window.addEventListener("language-changed", onLangEvt);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangEvt);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // addNew
  // const [checklist, setChecklist] = useState([]);
  // const [selectedMonth, setSelectedMonth] = useState(getPreviousMonthStr());

  // const init = new Date();
  // init.setMonth(init.getMonth() - 1);
  // const getMonthStr = (year, month) => `${year}-${String(month).padStart(2, "0")}`;

  const handleClearOne = (companyId, code) => {
    const key = `${companyId}_${code}`;

    setEditingForm((prev) => ({
      ...prev,
      [key]: {
        prepared_by: "",
        reviewed_by: "",
        prepared_date: "",
        reviewed_date: "",
        amount: "",
        payment_type: "",
      },
    }));
  };

  const handleClearSelectedItems = async () => {
    if (!activeCompany || modalSelectedItems.length === 0) return;

    const companyId = activeCompany.id;
    const header = dataByCompany[companyId]?.header || {};
    const monthStr = `${header.year || headerData.year}-${String(
      header.month || headerData.month
    ).padStart(2, "0")}`;

    const confirm = await MySwal.fire({
      icon: "warning",
      title: "ยืนยันการลบรายการทั้งหมด",
      html: `คุณแน่ใจหรือไม่ว่าต้องการลบทุกรายการที่เลือก?<br><span class="text-danger">ข้อมูลทั้งหมดของรายการเหล่านี้จะหายไป</span>`,
      showCancelButton: true,
      confirmButtonText: "ลบทั้งหมด",
      cancelButtonText: "ยกเลิก",
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      await Promise.all(
        modalSelectedItems.map((code) =>
          axios.delete("/api/monthly-tax-checklists", {
            data: { company_id: companyId, item_type: code, month: monthStr },
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      );

      showToast({
        icon: "success",
        title: activeCompany.name,
        html: "ลบรายการที่เลือกทั้งหมดสำเร็จ",
      });

      setModalSelectedItems([]);
      await fetchAll(); // รีเฟรชข้อมูล
    } catch (err) {
      showToast({
        icon: "error",
        title: activeCompany.name,
        html: "ไม่สามารถลบรายการทั้งหมดได้",
      });
      console.error(err);
    }
  };

  const getInitialPrevYearMonth = () => {
    const date = new Date();
    date.setMonth(date.getMonth() - 1); // ถอยหลังไป 1 เดือน
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1, // แปลงจาก 0-11 เป็น 1-12
    };
  };

  const { year: initYear, month: initMonth } = getInitialPrevYearMonth();

  // const fetchChecklist = async (monthStr) => {
  //   try {
  //     const token = localStorage.getItem("token"); // หรือเอาจาก state/props
  //     const res = await axios.get(
  //       `${process.env.REACT_APP_API_URL}/api/monthly-tax-checklists`,
  //       {
  //         params: { month: monthStr },
  //         headers: {
  //           Authorization: `Bearer ${token}`,
  //         },
  //       }
  //     );

  //     console.log("API Loaded:", monthStr, res.data);
  //     setChecklist(res.data);
  //   } catch (err) {
  //     console.error("Error fetching:", err);
  //   }
  // };

  // const handleMonthChange = (newMonthStr) => {
  //   setSelectedMonth(newMonthStr); // อัปเดต state
  //   // fetchChecklist(newMonthStr);   // ดึงข้อมูลใหม่ทันที
  // };

  // useEffect(() => {
  //   // เมื่อ selectedMonth เปลี่ยนให้โหลดข้อมูลใหม่ทันที
  //   fetchChecklist(selectedMonth);
  // }, [selectedMonth]);

  // end addNew

  // UI strings
  const STR = useMemo(
    () => ({
      th: {
        currency: "บาท",
        company: "บริษัท",
        unknownCompany: "ไม่ทราบชื่อบริษัท",
        notice: "แจ้งเตือน",
        notFoundInvoice: "ไม่พบใบแจ้งหนี้",
        notFoundReceipt: "ไม่พบใบเสร็จ",
        newPayment: "รับเงินใหม่",
        amountLabel: "จำนวน",
        taxTotal: "รวมภาษี",
        customerDue: "ลูกค้าต้องชำระ",
        outstanding: "ยอดค้าง",
        dueToday: "(ภายในวันนี้)",
        overdueDays: (n) => `(เกินกำหนด ${n} วัน)`,
        created: "สร้างแล้ว",
        createInvoice: "สร้าง Invoice",
        ivCreatedWithRef: (iv) => `สร้างแล้ว (IV: ${iv})`,
        tipLinkSMEFirst: "โปรดเชื่อมบริษัท SME ผู้ออกบิลก่อน",
        tipNoDeposit: "ไม่มีรายการ “ฝากจ่าย” ที่มีจำนวนเงิน",
        tipCreateFromDeposit: "สร้างใบแจ้งหนี้จากรายการฝากจ่ายของเดือนนี้",
        receivePayment: "รับชำระเงิน",
        details: "ข้อมูล",
        linkCompanySME: "เชื่อมบริษัท (SME - ผู้ออกบิล IV)",
        clearAllSelectedItems: "ล้างรายการที่เลือกทั้งหมด",
        searchSMEPlaceholder: "ค้นหา/เลือกบริษัท SME...",
        linkCompany: "เชื่อมบริษัท",
        invoiceBy: "Invoice By",
        invoiceByPlaceholder: "ชื่อผู้วางบิล",
        selectCreate: "เลือก/สร้าง",
        selectedItems: "รายการที่เลือก",
        noItemsSelected: "ยังไม่ได้เลือกรายการ",
        noChecklistSelected: "ยังไม่ได้เลือกรายการ checklist",
        selectCreateChecklist: "เลือก/สร้าง Checklist",
        preparedBy: "ผู้จัดทำ",
        reviewedBy: "ผู้ตรวจทาน",
        chooseOrTypeName: "เลือกหรือพิมพ์ชื่อ",
        preparedDate: "วันที่จัดทำ",
        reviewedDate: "วันที่ตรวจ",
        amount: "จำนวนเงิน",
        paymentType: "ประเภทการจ่ายเงิน",
        clear: "ล้างรายการนี้",
        // การแสดงผลของประเภทการจ่ายเงิน (map จากค่า canonical → ป้ายแสดงผล)
        paymentTypeMap: {
          ลูกค้าจ่าย: "ลูกค้าจ่าย",
          จ่ายแทน: "จ่ายแทน",
          ฝากจ่าย: "ฝากจ่าย",
        },
        close: "ปิด",
        saveAll: "บันทึกทั้งหมด",
        recordReceiptTitle: "บันทึกใบเสร็จ",
        unknownName: "ไม่ทราบชื่อ",
        updatedItems: "รายการอัปเดตใหม่",
        export: "ส่งออก",
        cancel: "ยกเลิก",
        clickCardTip: "คลิกการ์ดเพื่อเลือก/แก้ไขหัวข้อในโมดอล",
        dueTodayBadge: "ภายในวันนี้",
        dueTodayTitle: (d) => `ครบกำหนด: วันนี้ (${d || "-"})`,
        overdueBadge: (n) => `เกินกำหนด ${n} วัน`,
        overdueTitle: (d) => `ครบกำหนดเมื่อ: ${d || "-"}`,
        // KPI / Top summary
        clearFilter: "ล้างการกรอง",
        totalTaxAllCompanies: "ยอดรวมภาษีทั้งหมดจากทุกบริษัท",
        kpiCustomerPays: "ลูกค้าจ่าย",
        kpiAdvance: "จ่ายแทน",
        kpiDepositCollect: "ฝากจ่าย (ต้องเรียกเก็บ)",
        kpiReceived: "ยอดรับชำระแล้ว",
        kpiOutstanding: "ยอดค้างชำระ",
        // Page controls
        selectMonth: "เลือกเดือน",
        searchCompanyPlaceholder: "🔍 ค้นหาชื่อบริษัท...",
        monthlyTaxItems: "รายการภาษีรายเดือน",
        // Add company modal
        addCompanyButton: "เพิ่มบริษัท",
        addCompanyModalTitle: "เลือกบริษัทเพื่อแสดงในเดือนนี้",
        addCompanyPlaceholder: "เลือกหรือค้นหาบริษัท...",
        addCompanyNoMore: "ไม่มีบริษัทให้เพิ่มในเดือนนี้แล้ว",
        addCompanyNoMatch: "ไม่พบบริษัทที่ตรงกับการค้นหา",
        deleteCompanyButton: "ลบบริษัท",
        deleteCompanyConfirmTitle: "ยืนยันการลบบริษัทนี้?",
        deleteCompanyConfirmHtml: (name, monthLabel) =>
          "การลบ <strong>" +
          name +
          "</strong> จะลบข้อมูลทั้งหมดของเดือน " +
          monthLabel +
          " ทิ้งถาวร",
        deleteCompanySuccess: "ลบการ์ดออกจากรายการเรียบร้อยแล้ว",
        deleteCompanyError: "ลบการ์ดไม่สำเร็จ",
        // Tips
        clickCardTip: "คลิกการ์ดเพื่อเลือก/แก้ไขหัวข้อและข้อมูลภาษี",
        // Board selection controls
        boardSelectButton: "เลือกหัวข้อที่แสดง",
        boardShowingSelected: (n) => `แสดงเฉพาะ ${n} หัวข้อที่เลือก`,
        boardShowingAll: "แสดงทุกหัวข้อ (ที่บริษัทนั้นมีอยู่จริง)",
        // List filters
        filtersAriaLabel: "ตัวกรองรายการการ์ด",
        filterContractLabel: "มีสัญญาจ้าง",
        filterHasIVLabel: "มี IV",
        filterNoIVLabel: "ไม่มี IV",
        filterContractTooltip: "แสดงเฉพาะบริษัทที่ “มีสัญญาจ้าง” ผูกไว้",
        filterHasIVTooltip: "แสดงเฉพาะบริษัทที่ “มีใบแจ้งหนี้ (IV)” ในเดือนนี้",
        filterNoIVTooltip: "แสดงเฉพาะบริษัทที่ “ยังไม่มีใบแจ้งหนี้ (IV)”",
        // Board picker dialog
        boardPickerTitle: "เลือกหัวข้อที่จะแสดงในการ์ดบริษัท",
        boardPickerConfirm: "ยืนยัน",
        boardPickerClear: "ล้างเลือก",
        boardPickerCancel: "ยกเลิก",
        // Create-invoice dialog from deposit
        createFromDepositTitle: "สร้างใบแจ้งหนี้จากรายการฝากจ่าย",
        customerCompanyLabel: "บริษัทลูกค้า:",
        smeIssuerLabel: "ผู้ออกบิล (SME ID):",
        monthLabel: "เดือน:",
        depositItemsLabel: "รายการฝากจ่าย:",
        noDepositItems: "— ไม่มีรายการฝากจ่าย —",
        contractItemsLabel: "รายการสัญญาจ้าง (G1/G2):",
        noContractItems: "— ไม่มีรายการสัญญาจ้าง —",
        depositTotalLabel: "รวมฝากจ่าย:",
        contractsTotalLabel: "รวมสัญญาจ้าง:",
        includeContractsCheckboxLabel:
          "รวมสัญญาจ้างเข้าในใบแจ้งหนี้ครั้งนี้ด้วย",
        invoiceDateLabel: "วันที่ออกใบแจ้งหนี้",
        dueDateLabel: "วันครบกำหนด",
        createdFromDepositAlwaysNote: "สร้างจาก “ฝากจ่าย” เสมอ",
        includeContractsOptionalSuffix: " + (เลือกได้ว่าจะรวมสัญญาจ้างหรือไม่)",
        validationFillDates: "กรุณากรอกวันที่ให้ครบ",
      },
      en: {
        currency: "THB",
        company: "Company",
        unknownCompany: "Unknown company",
        notice: "Notice",
        notFoundInvoice: "Invoice not found",
        notFoundReceipt: "Receipt not found",
        newPayment: "New payment received",
        amountLabel: "Amount",
        taxTotal: "Tax Total",
        customerDue: "Customer Due",
        outstanding: "Outstanding",
        dueToday: "(Due Today)",
        overdueDays: (n) => `(Overdue ${n} days)`,
        created: "Created",
        createInvoice: "Create Invoice",
        ivCreatedWithRef: (iv) => `Created (IV: ${iv})`,
        tipLinkSMEFirst: "Link SME billing company first",
        tipNoDeposit: 'No "deposit" items with amount',
        tipCreateFromDeposit: "Create invoice from this month’s deposit items",
        receivePayment: "Receive Payment",
        details: "Details",
        linkCompanySME: "Link Company (SME - Invoice Issuer)",
        clearAllSelectedItems: "Clear all selected items",
        searchSMEPlaceholder: "Search/Select SME company...",
        linkCompany: "Link Company",
        invoiceBy: "Invoice By",
        invoiceByPlaceholder: "Biller Name",
        selectCreate: "Select/Create",
        selectedItems: "Selected Items",
        noItemsSelected: "No items selected",
        noChecklistSelected: "No checklist selected",
        selectCreateChecklist: "Select/Create Checklist",
        preparedBy: "Prepared By",
        reviewedBy: "Reviewed By",
        chooseOrTypeName: "Choose or type a name",
        preparedDate: "Prepared Date",
        reviewedDate: "Reviewed Date",
        amount: "Amount",
        paymentType: "Payment Type",
        clear: "Clear Form",
        // Display labels for canonical payment types (store canonical Thai values)
        paymentTypeMap: {
          ลูกค้าจ่าย: "Customer Pays",
          จ่ายแทน: "Advance (Paid on Behalf)",
          ฝากจ่าย: "Deposit",
        },
        close: "Close",
        saveAll: "Save All",
        recordReceiptTitle: "Record Receipt",
        unknownName: "Unknown",
        updatedItems: "New updates",
        export: "Export",
        cancel: "Cancel",
        clickCardTip: "Click the card to select/edit items in the modal",
        dueTodayBadge: "Due Today",
        dueTodayTitle: (d) => `Due: Today (${d || "-"})`,
        overdueBadge: (n) => `Overdue ${n} days`,
        overdueTitle: (d) => `Due on: ${d || "-"}`,
        // KPI / Top summary
        clearFilter: "Clear filter",
        totalTaxAllCompanies: "Total tax from all companies",
        kpiCustomerPays: "Customer Pays",
        kpiAdvance: "Advance (Paid on Behalf)",
        kpiDepositCollect: "Deposit (to collect)",
        kpiReceived: "Received",
        kpiOutstanding: "Outstanding",
        // Page controls
        selectMonth: "Select Month",
        searchCompanyPlaceholder: "🔍 Search company name...",
        monthlyTaxItems: "Monthly Tax Items",
        // Add company modal
        addCompanyButton: "Add Company",
        addCompanyModalTitle: "Select a company to show this month",
        addCompanyPlaceholder: "Select or search company...",
        addCompanyNoMore: "No more companies to add for this month",
        addCompanyNoMatch: "No companies match your search",
        deleteCompanyButton: "Delete company",
        deleteCompanyConfirmTitle: "Remove this company?",
        deleteCompanyConfirmHtml: (name, monthLabel) =>
          "Deleting <strong>" +
          name +
          "</strong> removes every checklist item for " +
          monthLabel +
          ".",
        deleteCompanySuccess: "Company removed from this month.",
        deleteCompanyError: "Unable to delete the card.",
        // Tips
        clickCardTip: "Click the card to select/edit items and tax details",
        // Board selection controls
        boardSelectButton: "Select visible items",
        boardShowingSelected: (n) => `Showing ${n} selected items`,
        boardShowingAll: "Show all items (existing for each company)",
        // List filters
        filtersAriaLabel: "Card filters",
        filterContractLabel: "Has Contract",
        filterHasIVLabel: "Has IV",
        filterNoIVLabel: "No IV",
        filterContractTooltip: "Show only companies with a linked contract",
        filterHasIVTooltip:
          "Show only companies with an invoice (IV) this month",
        filterNoIVTooltip: "Show only companies without an invoice (IV)",
        // Board picker dialog
        boardPickerTitle: "Select items to show on company cards",
        boardPickerConfirm: "Confirm",
        boardPickerClear: "Clear selection",
        boardPickerCancel: "Cancel",
        // Create-invoice dialog from deposit
        createFromDepositTitle: "Create Invoice from Deposit Items",
        customerCompanyLabel: "Customer company:",
        smeIssuerLabel: "SME issuer (ID):",
        monthLabel: "Month:",
        depositItemsLabel: "Deposit items:",
        noDepositItems: "— No deposit items —",
        contractItemsLabel: "Contract items (G1/G2):",
        noContractItems: "— No contract items —",
        depositTotalLabel: "Deposit total:",
        contractsTotalLabel: "Contracts total:",
        includeContractsCheckboxLabel: "Include contract items in this invoice",
        invoiceDateLabel: "Invoice Date",
        dueDateLabel: "Due Date",
        createdFromDepositAlwaysNote: "Always created from “deposit” items",
        includeContractsOptionalSuffix: " + (optional: include contract items)",
        validationFillDates: "Please fill in both dates",
      },
    }),
    []
  );

  const L = STR[language] || STR.th;
  const [receiptCompany, setReceiptCompany] = useState(null);
  const [receiptInvoiceId, setReceiptInvoiceId] = useState(null); // ส่งให้ ReceiptForm ถ้ามี
  // ใกล้ๆ บรรทัด state อื่นๆ
  const [receivedByCompany, setReceivedByCompany] = useState({}); // { company_id: paid_all_time_of_IV_this_month }

  // ====== รายการ Checklist (Dynamic จาก COA) ======
  const [accountItems, setAccountItems] = useState([]); // [{ code, name, sub_account_id }]
  const itemMap = useMemo(
    () => Object.fromEntries(accountItems.map((i) => [i.code, i.name])),
    [accountItems]
  );

  // ====== หัวข้อที่เลือกใน "โมดอล" (เฉพาะบริษัทที่เปิดอยู่) ======
  const [modalSelectedItems, setModalSelectedItems] = useState([]); // array of code

  // ====== หัวข้อที่เลือกให้ "การ์ดบริษัท" แสดง (global) ======
  const [boardSelectedItems, setBoardSelectedItems] = useState([]); // array of code (เก็บใน localStorage)

  // Canonical payment types used for storage; labels localized via STR.paymentTypeMap
  const PAYMENT_TYPES = useMemo(() => ["ลูกค้าจ่าย", "จ่ายแทน", "ฝากจ่าย"], []);

  // ====== Header ต่อหน้าจอ/เดือนที่ดู ======
  // const [headerData, setHeaderData] = useState({
  //   year: new Date().getFullYear(),
  //   month: new Date().getMonth() + 1,
  //   invoice_by: "",
  // });

  const [headerData, setHeaderData] = useState({
    year: initYear, // ใช้ปีของเดือนที่แล้ว
    month: initMonth, // ใช้เดือนที่แล้ว
    invoice_by: "",
  });

  useEffect(() => {
    pendingManualCompaniesRef.current = new Set();
  }, [headerData.year, headerData.month]);

  // Load/save manually added companies keyed by month (YYYY-MM)
  useEffect(() => {
    const key = `taxManualCompanies:${headerData.year}-${String(
      headerData.month
    ).padStart(2, "0")}`;
    try {
      const raw = localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];
      setManuallyAddedCompanies(Array.isArray(arr) ? arr : []);
    } catch {
      setManuallyAddedCompanies([]);
    }
  }, [headerData.year, headerData.month]);

  useEffect(() => {
    const key = `taxManualCompanies:${headerData.year}-${String(
      headerData.month
    ).padStart(2, "0")}`;
    try {
      localStorage.setItem(key, JSON.stringify(manuallyAddedCompanies || []));
    } catch {
      /* ignore */
    }
  }, [manuallyAddedCompanies, headerData.year, headerData.month]);

  // ====== KPI & Filter อื่น ๆ ======
  const [totalsByItem, setTotalsByItem] = useState({}); // { [code]: sum }
  const [filterItem, setFilterItem] = useState(null); // code ของหัวข้อที่จะฟิลเตอร์
  const [filterPaymentType, setFilterPaymentType] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  // 🔽 NEW: ฟิลเตอร์ระดับรายการการ์ด
  const [listFilter, setListFilter] = useState("ALL"); // ALL | CONTRACT | HAS_IV | NO_IV

  // 🔽 NEW: แผนที่บอกว่าบริษัทไหน “มีสัญญาจ้าง” (true/false)
  const [contractsByCompany, setContractsByCompany] = useState({}); // { [company_id]: boolean }

  // ====== Export / Import ======
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFields, setExportFields] = useState({
    amount: true,
    prepared_by: true,
    prepared_date: true,
    reviewed_by: true,
    reviewed_date: true,
    payment_type: true,
  });

  // ====== รับชำระเงิน (KPI จากสรุป) ======
  const [paymentsReceived, setPaymentsReceived] = useState({}); // { company_id: amount_received_sum }
  // ====== ยอดค้างจากฝั่งเอกสารใบแจ้งหนี้ (quotations - receipts) ======
  const [outstandingByCompany, setOutstandingByCompany] = useState({}); // { company_id: outstanding }

  const [invoiceTotalByCompany, setInvoiceTotalByCompany] = useState({}); // { company_id: total_of_IV_this_month }

  // ====== เดือน/ปี global บนหน้า (type="month") ======
  // const [globalHeaderData, setGlobalHeaderData] = useState({
  //   month: init.getMonth() + 1,
  //   year: init.getFullYear(),
  // });
  const [globalHeaderData, setGlobalHeaderData] = useState({
    year: initYear, // ใช้ปีของเดือนที่แล้ว
    month: initMonth, // ใช้เดือนที่แล้ว
  });

  // ====== UX flags ======
  const [triedSubmit, setTriedSubmit] = useState(false);

  // ====== Users for Prepared/Reviewed By ======
  const [users, setUsers] = useState([]);
  const [usersBusy, setUsersBusy] = useState(false);

  // โหลดรายชื่อผู้ใช้สำหรับ preparedByOptions/reviewedByOptions
  useEffect(() => {
    const loadUsers = async () => {
      try {
        setUsersBusy(true);
        const { data } = await api.get("/users");
        setUsers(Array.isArray(data) ? data : []);
      } catch (e) {
        setUsers([]);
      } finally {
        setUsersBusy(false);
      }
    };
    loadUsers();
  }, []);

  const preparedByOptions = useMemo(
    () =>
      (users || [])
        .map((u) => u && (u.username || u.name || u.email))
        .filter(Boolean)
        .map((name) => ({ value: name, label: name })),
    [users]
  );

  // ====== Utils ======
  const token = localStorage.getItem("token");
  const navigate = useNavigate();

  // ====== Socket (สร้าง connection แบบปลอดภัย) ======
  const socketRef = useRef(null);
  useEffect(() => {
    const base = process.env.REACT_APP_API_URL || window.location.origin;
    const s = io(base, { transports: ["websocket"] });
    socketRef.current = s;
    return () => s.close();
  }, []);

  // 🔽 NEW: โหลดสรุปสัญญาจ้างครั้งเดียว/เดือน แล้ว cache ไว้
  const loadContractSummary = useCallback(
    async (year, month, companyList = []) => {
      try {
        const res = await axios.get("/api/company-contracts/summary", {
          params: { year, month },
          headers: { Authorization: `Bearer ${token}` },
        });
        const map = {};
        const rows = Array.isArray(res.data) ? res.data : [];
        rows.forEach((r) => {
          map[r.company_id] = !!(r.has_contract ?? r.count);
        });
        setContractsByCompany(map);
        return;
      } catch (e) {
        const results = await Promise.all(
          companyList.map(async (c) => {
            try {
              const r = await axios.get(`/api/company-contracts/${c.id}`, {
                headers: { Authorization: `Bearer ${token}` },
              });
              const items = Array.isArray(r.data?.items) ? r.data.items : [];
              return [c.id, items.length > 0];
            } catch {
              return [c.id, false];
            }
          })
        );
        const map = Object.fromEntries(results);
        setContractsByCompany(map);
      }
    },
    [token]
  );

  const openInvoiceFormByRef = async (ivRef, company) => {
    if (!ivRef) return;
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(
        `${
          process.env.REACT_APP_API_URL
        }/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const id = res?.data?.id;
      if (!id) throw new Error("not_found");
      const detailRes = await axios.get(
        `${process.env.REACT_APP_API_URL}/api/invoices/${id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setSidebarInvoice(detailRes.data || null);
      setSidebarCompany(
        company ||
          companies.find(
            (c) =>
              String(c.id) ===
              String(
                detailRes.data?.company_id ||
                  detailRes.data?.customer_company_id ||
                  detailRes.data?.sme_company_id
              )
          ) ||
          null
      );
      setSidebarMode("iv-edit");
      setShowSidebar(true);
    } catch (e) {
      // เผื่อ BE ไม่มี by-ref หรือหาไม่เจอ
      Swal.fire(L.notFoundInvoice, ivRef, "info");
    }
  };

  const openReceiptPrint = async (receiptObj) => {
    if (!receiptObj) return;

    // ถ้ามี id แล้ว เปิดเลย
    if (receiptObj.id) {
      window.open(
        `${BILLING_BASE}/receipt/${receiptObj.id}/print`,
        "_blank",
        "noopener,noreferrer"
      );
      return;
    }

    // ถ้าไม่มี id แต่มี ref → ลอง map ด้วย API by-ref
    if (receiptObj.ref) {
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get(
          `${
            process.env.REACT_APP_API_URL
          }/api/receipts/by-ref/${encodeURIComponent(receiptObj.ref)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const id = res?.data?.id;
        if (id) {
          window.open(
            `${BILLING_BASE}/receipt/${id}/print`,
            "_blank",
            "noopener,noreferrer"
          );
          return;
        }
      } catch {}
    }

    Swal.fire(L.notFoundReceipt, receiptObj.ref || "", "info");
  };

  // --------------------------------------------
  // helper: escape HTML (กัน XSS) + toast
  // --------------------------------------------
  const esc = (s = "") =>
    String(s).replace(
      /[&<>"']/g,
      (m) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[m])
    );

  const showToast = ({ icon = "info", title, html = "", timer = 5000 }) => {
    // Default title localized if missing
    if (!title) title = L.notice;
    MySwal.fire({
      toast: true,
      icon,
      position: "top-end",
      title: esc(title),
      html: `<div class="text-start">${html}</div>`,
      showConfirmButton: false,
      timer,
      timerProgressBar: true,
    });
  };

  // ✅ เปิด ReceiptForm (พยายาม map IV → invoice_id ก่อน)
  const openReceiptForm = async (company) => {
    try {
      setReceiptCompany(company);
      setReceiptInvoiceId(null);

      const hdr = dataByCompany[company.id]?.header;
      const ivRef = hdr?.invoice_ref;
      const token = localStorage.getItem("token");

      if (ivRef) {
        try {
          const res = await axios.get(
            `${
              process.env.REACT_APP_API_URL
            }/api/quotations/by-ref/${encodeURIComponent(ivRef)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (res.data?.id) {
            setReceiptInvoiceId(res.data.id);
          }
        } catch {
          /* ไม่มี/by-ref หรือหาไม่เจอ → ให้เลือกเองในฟอร์ม */
        }
      }

      setShowReceiptModal(true);
    } catch (e) {
      console.error(e);
      MySwal.fire("ไม่สามารถเปิดฟอร์มใบเสร็จได้", "", "error");
    }
  };

  const loadReceiptsForCompanies = useCallback(async (grouped) => {
    const token = localStorage.getItem("token");
    const out = {};
    const companiesToFetch = Object.entries(grouped)
      .filter(([, v]) => v?.header?.invoice_ref)
      .map(([cid, v]) => ({
        company_id: Number(cid),
        iv: v.header.invoice_ref,
      }));

    // ยิงทีละตัว (จำนวนบริษัทต่อเดือนไม่เยอะ ถ้าอยากเร็วขึ้นค่อยทำ parallel+Promise.all)
    for (const { company_id, iv } of companiesToFetch) {
      try {
        // 1) map IV → invoice_id
        const ivRes = await axios.get(
          `${
            process.env.REACT_APP_API_URL
          }/api/quotations/by-ref/${encodeURIComponent(iv)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const invoiceId = ivRes.data?.id;
        if (!invoiceId) continue;

        // 2) ดึงใบเสร็จทั้งหมดของ invoice นี้
        const rRes = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const rows = Array.isArray(rRes.data) ? rRes.data : [];

        // 3) เก็บแยกชนิด (เอาใบล่าสุดของแต่ละชนิด ถ้ามีหลายใบ)
        const pickLatestByType = {};
        rows.sort(
          (a, b) =>
            new Date(b.created_at || b.receipt_date || 0) -
            new Date(a.created_at || a.receipt_date || 0)
        );
        for (const r of rows) {
          const t = (r.receipt_type || "").toUpperCase(); // RI/RE/TAX
          if (!pickLatestByType[t]) {
            pickLatestByType[t] = {
              type: t,
              id: r.id || 0,
              ref: r.receipt_ref || "",
              by: r.created_by_name || r.created_by || "", // ถ้า BE ส่งชื่อมา ก็จะโชว์ by; ถ้าไม่มีจะเว้นว่าง
              date: r.receipt_date || "",
              amount: r.amount || 0,
            };
          }
        }

        out[company_id] = {
          RI: pickLatestByType.RI,
          RE: pickLatestByType.RE,
          TAX: pickLatestByType.TAX,
        };
      } catch (e) {
        // ไม่ต้องล้มทั้งหน้า ถ้าอันไหนพังให้ข้ามไป
        // console.warn('load receipt failed', company_id, iv, e);
      }
    }

    setReceiptsByCompany(out);
  }, []);

  // --------------------------------------------
  // โหลดรายการบัญชี (COA: G3) และปรับเป็น {code, name}
  // --------------------------------------------
  useEffect(() => {
    (async () => {
      try {
        const res = await axios.get("/api/chart-of-accounts-sub", {
          params: { sub: "G3" },
          headers: { Authorization: `Bearer ${token}` },
        });

        const raw = Array.isArray(res.data) ? res.data : [];
        const normalized = raw.map((r) => ({
          sub_account_id: r.sub_account_id ?? r.sub ?? "",
          code: r.code ?? r.product_code ?? "",
          name: r.name ?? r.product_name ?? r.product_code ?? "",
        }));
        const onlyG3 = normalized.filter(
          (i) => i.sub_account_id === "G3" && i.code
        );

        setAccountItems(onlyG3);
        const saved = localStorage.getItem("taxBoardSelectedItems");
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            const codes = new Set(onlyG3.map((x) => x.code));
            const valid = Array.isArray(parsed)
              ? parsed.filter((v) => codes.has(v))
              : [];
            setBoardSelectedItems(valid);
          } catch {
            setBoardSelectedItems([]);
          }
        }
      } catch (err) {
        console.error("Load COA error:", err);
      }
    })();
  }, [token]);

  // --------------------------------------------
  // ดึงค่า boardSelectedItems จาก localStorage
  // --------------------------------------------
  useEffect(() => {
    const saved = localStorage.getItem("taxBoardSelectedItems");
    if (saved) {
      try {
        const arr = JSON.parse(saved);
        setBoardSelectedItems(Array.isArray(arr) ? arr : []);
      } catch {}
    }
  }, []);

  // ===== SME Link state =====
  const [smeOptions, setSmeOptions] = useState([]);
  const [smeSelected, setSmeSelected] = useState(null);
  const [smeBusy, setSmeBusy] = useState(false);

  const fetchSmeCompanies = useCallback(
    async (q = "") => {
      setSmeBusy(true);
      try {
        const res = await axios.get("/api/sme_company", {
          params: { q, limit: 50 },
          headers: { Authorization: `Bearer ${token}` },
        });
        const opts = (Array.isArray(res.data) ? res.data : []).map((r) => ({
          value: String(r.id),
          label: String(`${r.company_name}${r.tax_id ? ` (${r.tax_id})` : ""}`),
        }));
        setSmeOptions(opts);
        return opts;
      } finally {
        setSmeBusy(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (!activeCompany) return;
    (async () => {
      const opts = await fetchSmeCompanies();
      const hdr = dataByCompany[activeCompany.id]?.header;
      const linkId =
        hdr?.sme_company_id != null ? String(hdr.sme_company_id) : null;
      if (!linkId) return setSmeSelected(null);
      const found = opts.find((o) => o.value === linkId);
      setSmeSelected(found || { value: linkId, label: `#${linkId}` });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCompany]);

  const handleSaveSmeLink = async () => {
    if (!activeCompany) return;
    const y = headerData.year || globalHeaderData.year;
    const m = headerData.month || globalHeaderData.month;

    const smeId = smeSelected?.value ? Number(smeSelected.value) : null;

    try {
      const ensureRes = await axios.post(
        "/api/monthly-tax-checklists/headers/ensure",
        {
          company_id: activeCompany.id,
          year: y,
          month: m,
          invoice_by: headerData.invoice_by || "",
          sme_company_id: smeId,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const ensuredHeaderId = ensureRes.data?.header?.header_id;
      // (หากต้องยิง PUT ต่อไปก็ทำได้ แต่ไม่จำเป็นเมื่อ ensure เก็บ sme_company_id แล้ว)

      showToast({
        icon: "success",
        title: "เชื่อมบริษัทสำเร็จ",
        html: esc(smeSelected?.label || "ลบการเชื่อมแล้ว"),
      });

      await fetchAll();
    } catch (e) {
      console.error("handleSaveSmeLink error:", e);
      MySwal.fire(
        "เกิดข้อผิดพลาดในการเชื่อมบริษัท",
        e?.response?.data?.error || "",
        "error"
      );
    }
  };

  // บันทึกลง localStorage เมื่อเปลี่ยน
  useEffect(() => {
    localStorage.setItem(
      "taxBoardSelectedItems",
      JSON.stringify(boardSelectedItems)
    );
  }, [boardSelectedItems]);

  // แทนที่ fetchOutstandingByInvoiceId เดิมทั้งหมดด้วยเวอร์ชันนี้
  const fetchOutstandingByInvoiceId = async (invoiceId) => {
    if (!invoiceId) return { total: 0, paid: 0, outstanding: 0 };
    const headers = { Authorization: `Bearer ${token}` };

    // 1) total ของใบแจ้งหนี้
    const ivRes = await axios.get(
      `${process.env.REACT_APP_API_URL}/api/quotations/${invoiceId}`,
      { headers }
    );
    const total = Number(ivRes.data?.total || 0);

    // 2) รวมยอดใบเสร็จของใบนี้ (ทุกประเภทที่เป็นเงินเข้า)
    const rRes = await axios.get(
      `${process.env.REACT_APP_API_URL}/api/receipts/invoice/${invoiceId}`,
      { headers }
    );
    const rows = Array.isArray(rRes.data) ? rRes.data : [];
    const paidAll = rows.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const paidRI = rows
      .filter((r) => String(r.receipt_type || "").toUpperCase() === "RI")
      .reduce((sum, r) => sum + Number(r.amount || 0), 0);
    // 3) ยอดค้าง
    const outstanding = Math.max(total - paidAll, 0);
    return { total, paidRI, paidAll, outstanding };
  };

  // แทนที่ fetchOutstandingAll เดิมทั้งหมดด้วยเวอร์ชันนี้
  const fetchOutstandingAll = useCallback(
    async (companiesList = [], groupedMap = dataByCompany) => {
      if (!companiesList.length) {
        setOutstandingByCompany({});
        setReceivedByCompany({});
        setInvoiceTotalByCompany({});
        return;
      }
      try {
        const results = await Promise.all(
          companiesList.map(async (c) => {
            const hdr = groupedMap?.[c.id]?.header || {};
            let invoiceId = hdr.invoice_id || null;

            // map ref -> id หากยังไม่มี id
            if (!invoiceId && hdr.invoice_ref) {
              try {
                const mapRes = await axios.get(
                  `${
                    process.env.REACT_APP_API_URL
                  }/api/quotations/by-ref/${encodeURIComponent(
                    hdr.invoice_ref
                  )}`,
                  { headers: { Authorization: `Bearer ${token}` } }
                );
                invoiceId = mapRes?.data?.id || null;
              } catch {
                /* noop */
              }
            }

            if (!invoiceId)
              return [c.id, { total: 0, paid: 0, outstanding: 0 }];

            try {
              const { total, paidRI, paidAll, outstanding } =
                await fetchOutstandingByInvoiceId(invoiceId);
              return [c.id, { total, paidRI, paidAll, outstanding }];
            } catch {
              return [
                c.id,
                { total: 0, paidRI: 0, paidAll: 0, outstanding: 0 },
              ];
            }
          })
        );

        const paidMap = {};
        const outMap = {};
        const totalMap = {};
        results.forEach(([cid, obj]) => {
          // ✅ “ยอดรับชำระแล้ว” = เฉพาะ RI
          paidMap[cid] = Number(obj.paidRI || 0);
          outMap[cid] = Number(obj.outstanding || 0);
          totalMap[cid] = Number(obj.total || 0);
        });
        setReceivedByCompany(paidMap);
        setOutstandingByCompany(outMap);
        setInvoiceTotalByCompany(totalMap);
      } catch {
        setReceivedByCompany({});
        setOutstandingByCompany({});
        setInvoiceTotalByCompany({});
      }
    },
    [dataByCompany, token]
  );

  // --------------------------------------------
  // โหลดข้อมูลบริษัท + checklist ทั้งหมดของเดือนที่เลือก
  // --------------------------------------------
  const fetchAll = useCallback(
    async (y, m) => {
      const year = y ?? headerData.year;
      const month = m ?? headerData.month;
      const monthStr = `${year}-${String(month).padStart(2, "0")}`;

      try {
        const [companiesRes, checklistRes] = await Promise.all([
          axios.get("/api/customers", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          // ดึง Checklist ตาม monthStr
          axios.get("/api/monthly-tax-checklists", {
            params: { month: monthStr },
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        const companyList = Array.isArray(companiesRes.data)
          ? companiesRes.data
          : [];
        setCompanies(companyList);
        const grouped = {};
        const form = {};
        const totals = {};

        checklistRes.data.forEach((row) => {
          if (!grouped[row.company_id]) {
            grouped[row.company_id] = {
              header: {
                year: row.year,
                month: row.month,
                invoice_by: row.invoice_by,
                header_id: row.header_id,
                sme_company_id: row.sme_company_id ?? null,
                invoice_id: row.invoice_id ?? null, // ✅ ดึง id ใบแจ้งหนี้มาเก็บ
                invoice_ref: row.invoice_ref ?? null, // ✅ ดึงเลข IV
                invoice_date: row.invoice_date ?? null,
                due_date: row.due_date ?? null,
                created_by: row.created_by ?? null,
                updated_by: row.updated_by ?? null,
                header_by_name: row.header_by_name ?? null,
                created_by_name: row.created_by_name ?? null,
                updated_by_name: row.updated_by_name ?? null,
              },
              checklists: {},
            };
          }

          if (row.item_type) {
            const formatDate = (str) => (str ? String(str).slice(0, 10) : "");
            grouped[row.company_id].checklists[row.item_type] = {
              amount: row.amount || "",
              prepared_by: row.prepared_by || "",
              prepared_date: formatDate(row.prepared_date),
              reviewed_by: row.reviewed_by || "",
              reviewed_date: formatDate(row.reviewed_date),
              updated_at: row.updated_at || null,
              payment_type: row.payment_type || "",
            };

            form[`${row.company_id}_${row.item_type}`] =
              grouped[row.company_id].checklists[row.item_type];

            const amt = parseFloat(row.amount || 0);
            if (!isNaN(amt)) {
              totals[row.item_type] = (totals[row.item_type] || 0) + amt;
            }
          }
        });

        setCompanies(companiesRes.data || []);
        setDataByCompany(grouped);
        setFormData(form);
        setTotalsByItem(totals);
        loadReceiptsForCompanies(grouped);

        // KPI: สรุปยอดรับแล้วต่อบริษัท (ยังใช้ summary เดิมได้)
        const receivedRes = await axios.get("/api/payment-receipts/summary", {
          params: { year, month },
          headers: { Authorization: `Bearer ${token}` },
        });
        setPaymentsReceived(receivedRes.data);

        // สรุป “มีสัญญาจ้างไหม”
        await loadContractSummary(year, month, companiesRes.data);

        // ดึงยอดค้างจากฝั่งเอกสาร (IV/RE) ของแต่ละบริษัท
        await fetchOutstandingAll(companyList, grouped);
      } catch (err) {
        console.error("Error fetching all:", err);
      }
    },
    [headerData.year, headerData.month, token, loadContractSummary]
  );

  const handleSidebarClose = () => {
    setShowSidebar(false);
    setSidebarMode("iv-create");
    setSidebarInvoice(null);
    setSidebarCompany(null);
    fetchAll();
  };

  useEffect(() => {
    fetchAll();
  }, [headerData.year, headerData.month, fetchAll]);

  // --------------------------------------------
  // toggle ฟิลเตอร์ประเภทการจ่าย (KPI การ์ด)
  // --------------------------------------------
  const handlePaymentTypeClick = (type) => {
    setFilterPaymentType(filterPaymentType === type ? null : type);
  };

  // --------------------------------------------
  // Socket: checklist update
  // --------------------------------------------
  useEffect(() => {
    const handler = async (data) => {
      if (showModal) return;
      const html =
        data.items?.length > 0 ? data.items.join("") : esc(L.updatedItems);
      const companyName = esc(data.name || L.unknownCompany);
      showToast({ icon: "info", title: `${L.company} ${companyName}`, html });
      await fetchAll();
    };

    socketRef.current?.on("checklistUpdated", handler);
    return () => socketRef.current?.off("checklistUpdated", handler);
  }, [fetchAll, showModal]);

  // --------------------------------------------
  // Socket: payment received (ยังคงแจ้งเตือนเมื่อมีการบันทึก)
  // --------------------------------------------
  useEffect(() => {
    const handlePayment = (data) => {
      showToast({
        icon: "success",
        title: `💰 ${L.newPayment}: ${esc(data.name || L.unknownName)}`,
        html: esc(
          `${L.amountLabel}: ${parseFloat(
            data.amount_received
          ).toLocaleString()} ${L.currency}`
        ),
      });
      fetchAll();
    };
    socketRef.current?.on("paymentReceived", handlePayment);
    return () => socketRef.current?.off("paymentReceived", handlePayment);
  }, [fetchAll]);

  // --------------------------------------------
  // helper: checklist ครบฟิลด์สำคัญหรือยัง
  // --------------------------------------------
  const isChecklistComplete = (d = {}) =>
    Number.isFinite(parseFloat(d.amount)) &&
    !!d.prepared_by?.trim() &&
    !!d.prepared_date &&
    !!d.reviewed_by?.trim() &&
    !!d.reviewed_date;

  // --------------------------------------------
  // Filtered company list
  // --------------------------------------------
  const filteredCompanies = companies.filter((c) => {
    const nameMatch = c.name.toLowerCase().includes(searchTerm.toLowerCase());

    // Only show companies that have any checklist data for the selected month
    const checklistMap = dataByCompany[c.id]?.checklists || {};
    const hasData = Object.keys(checklistMap).length > 0;
    const getOutstandingByCompany = (companyId) => {
      const getTotalDueByCompany = (companyId) => {
        const hasInvoice = !!dataByCompany[companyId]?.header?.invoice_ref;
        if (hasInvoice) {
          // ✅ ถ้ามีใบแจ้งหนี้ของเดือนนี้ → ใช้ total จาก IV
          const t = Number(invoiceTotalByCompany[companyId] ?? 0);
          return Math.max(t, 0);
        }

        // 🔁 ถ้ายังไม่มี IV → fallback: รวมเฉพาะรายการ 'ฝากจ่าย' ใน checklist
        const checklist = dataByCompany[companyId]?.checklists || {};
        return Object.values(checklist).reduce((sum, item) => {
          const amt = parseFloat(item.amount || 0);
          return item.payment_type?.trim() === "ฝากจ่าย"
            ? sum + (isNaN(amt) ? 0 : amt)
            : sum;
        }, 0);
      };
      const due = getTotalDueByCompany(companyId);
      const received = paymentsReceived[companyId] || 0;
      return Math.max(due - received, 0);
    };
    const manuallyIncluded = manuallyAddedCompanies.includes(c.id);
    if (!hasData && !manuallyIncluded) return false;

    if (!filterPaymentType) {
      // pass through to other filters
    } else {
      if (filterPaymentType === "ยอดค้าง") {
        if (!(nameMatch && getOutstandingByCompany(c.id) > 0)) return false;
      } else if (filterPaymentType === "ยอดรับ") {
        if (!(nameMatch && (receivedByCompany[c.id] || 0) > 0)) return false;
      } else {
        const checklist = dataByCompany[c.id]?.checklists || {};
        const matchPT = Object.values(checklist).some(
          (item) =>
            item.payment_type?.trim() === filterPaymentType &&
            parseFloat(item.amount || 0) > 0
        );
        if (!(nameMatch && matchPT)) return false;
      }
    }

    const hdr = dataByCompany[c.id]?.header || {};
    if (listFilter === "HAS_IV" && !hdr.invoice_ref) return false;
    if (listFilter === "NO_IV" && !!hdr.invoice_ref) return false;
    if (listFilter === "CONTRACT") {
      const hasContract = !!contractsByCompany[c.id];
      if (!hasContract) return false;
    }

    if (!filterItem) return nameMatch;

    const checklist = dataByCompany[c.id]?.checklists || {};
    const hasThisItem = !!checklist[filterItem];
    return nameMatch && hasThisItem;
  }); // --------------------------------------------

  // Companies available to add (no data yet and not manually added)
  const normalizeSearchText = useCallback((value) => {
    if (value == null) return "";
    return value
      .toString()
      .toLowerCase()
      .normalize("NFC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "") // remove zero-width chars
      .replace(/\s+/g, " ")
      .trim();
  }, []);

  const companiesAvailableToAdd = useMemo(() => {
    const idsWithData = new Set(
      Object.keys(dataByCompany || {}).map((id) => Number(id))
    );
    const added = new Set(manuallyAddedCompanies || []);
    return (companies || []).filter(
      (c) => !idsWithData.has(c.id) && !added.has(c.id)
    );
  }, [companies, dataByCompany, manuallyAddedCompanies]);
  const addCompanyOptions = useMemo(() => {
    return companiesAvailableToAdd.map((c) => {
      const tokens = [
        c.name,
        c.name_th,
        c.name_en,
        c.nickname,
        c.short_name,
        c.alias,
        c.tax_id,
      ]
        .map(normalizeSearchText)
        .filter(Boolean);
      const searchValue = normalizeSearchText(tokens.join(" "));
      return {
        value: c.id,
        label: c.name || c.name_th || c.name_en || `Company #${c.id}`,
        data: c,
        searchValue,
      };
    });
  }, [companiesAvailableToAdd, normalizeSearchText]);
  const filterCompanyOption = useCallback(
    (option, rawInput) => {
      if (!rawInput) return true;
      const keyword = normalizeSearchText(rawInput);
      if (!keyword) return true;
      const haystack =
        option?.searchValue || normalizeSearchText(option?.label || "");
      return haystack.includes(keyword);
    },
    [normalizeSearchText]
  );
  const handleEditInputChange = (companyId, code, field, value) => {
    const key = `${companyId}_${code}`;
    setEditingForm((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }));
  };

  // --------------------------------------------
  // KPI helpers
  // --------------------------------------------
  const getTotalDueByCompany = (companyId) => {
    const hasInvoice = !!dataByCompany[companyId]?.header?.invoice_ref;
    if (hasInvoice) {
      // ✅ ถ้ามีใบแจ้งหนี้ของเดือนนี้ → ใช้ total จาก IV
      const t = Number(invoiceTotalByCompany[companyId] ?? 0);
      return Math.max(t, 0);
    }

    // 🔁 ถ้ายังไม่มี IV → fallback: รวมเฉพาะรายการ 'ฝากจ่าย' ใน checklist
    const checklist = dataByCompany[companyId]?.checklists || {};
    return Object.values(checklist).reduce((sum, item) => {
      const amt = parseFloat(item.amount || 0);
      return item.payment_type?.trim() === "ฝากจ่าย"
        ? sum + (isNaN(amt) ? 0 : amt)
        : sum;
    }, 0);
  };

  const getOutstandingByCompany = (companyId) => {
    const due = getTotalDueByCompany(companyId);
    const received = paymentsReceived[companyId] || 0;
    return Math.max(due - received, 0);
  };

  // แทนที่ getTotalOutstanding เดิม
  const getTotalOutstanding = () =>
    Object.values(outstandingByCompany).reduce(
      (sum, v) => sum + Number(v || 0),
      0
    );

  // --------------------------------------------
  // (ใหม่) Helpers: วันปัจจุบัน (โซนเวลา กทม.) + คำนวณ “เกินกำหนดกี่วัน”
  // --------------------------------------------
  const bangkokToday = () =>
    new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Bangkok" }));

  const calcOverdueDays = (dueISO) => {
    if (!dueISO) return 0;
    const due = new Date(String(dueISO).slice(0, 10) + "T00:00:00");
    const today = bangkokToday();
    // ปัดลงเป็นจำนวนวันเต็ม ๆ
    const diffMs = today - due;
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return days > 0 ? days : 0;
  };

  // ใหม่
  const toYMD = (d) => {
    if (!d) return "";
    if (d instanceof Date) {
      const pad = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }
    return String(d).slice(0, 10);
  };
  const isSameDay = (a, b) => !!a && !!b && toYMD(a) === toYMD(b);

  // --------------------------------------------
  // คลิก tile บนการ์ด → ลบ checklist รายการนั้น
  // --------------------------------------------
  const handleChecklistClick = async (companyId, code) => {
    const key = `${companyId}_${code}`;
    const header = dataByCompany[companyId]?.header || {};
    const isSelected = !!formData[key] && Object.keys(formData[key]).length > 0;
    const itemName = itemMap[code] || code;
    const monthStr = `${header.year || headerData.year}-${String(
      header.month || headerData.month
    ).padStart(2, "0")}`;
    const company = companies.find((c) => c.id === companyId);
    const companyName = company?.name || "ไม่ทราบชื่อบริษัท";

    try {
      if (isSelected) {
        const confirm = await MySwal.fire({
          icon: "warning",
          title: "ยืนยันการลบรายการ",
          html: `คุณแน่ใจหรือไม่ว่าต้องการลบ <strong>${esc(
            itemName
          )}</strong>?<br><span class="text-danger">ข้อมูลทั้งหมดของรายการนี้จะหายไป</span>`,
          showCancelButton: true,
          confirmButtonText: "ลบ",
          cancelButtonText: "ยกเลิก",
          reverseButtons: true,
        });
        if (!confirm.isConfirmed) return;

        await axios.delete("/api/monthly-tax-checklists", {
          data: { company_id: companyId, item_type: code, month: monthStr },
          headers: { Authorization: `Bearer ${token}` },
        });
        showToast({
          icon: "success",
          title: companyName,
          html: `${esc(itemName)}<br>ลบรายการสำเร็จ`,
        });
      }
      await fetchAll();
    } catch {
      showToast({
        icon: "error",
        title: companyName,
        html: `${esc(itemName)}<br>ไม่สามารถอัปเดตได้`,
      });
    }
  };

  // --------------------------------------------
  // เปลี่ยนเดือน/ปีทั้งหน้า
  // --------------------------------------------
  const handleGlobalMonthYearChange = (newYear, newMonth) => {
    setHeaderData((prev) => ({ ...prev, year: newYear, month: newMonth }));
    setGlobalHeaderData({ year: newYear, month: newMonth });
    fetchAll(newYear, newMonth);
  };

  // --------------------------------------------
  // เปิด Modal บริษัท: preload หัวข้อที่บริษัทนี้ "มีบันทึกไว้จริง"
  // --------------------------------------------
  const openModal = (company, initialCodes = null) => {
    setActiveCompany(company);

    const header = dataByCompany[company.id]?.header || {};
    setHeaderData({
      year: globalHeaderData.year,
      month: globalHeaderData.month,
      invoice_by: header.invoice_by || "",
    });

    const existingCodes = Object.keys(
      dataByCompany[company.id]?.checklists || {}
    );
    const selectedCodes =
      Array.isArray(initialCodes) && initialCodes.length
        ? initialCodes
        : existingCodes;
    setModalSelectedItems(selectedCodes);

    const subset = {};
    const def = {
      amount: "",
      prepared_by: "",
      prepared_date: toYMD(bangkokToday()),
      reviewed_by: "",
      reviewed_date: toYMD(bangkokToday()),
      payment_type: "",
    };
    selectedCodes.forEach((code) => {
      const key = `${company.id}_${code}`;
      subset[key] = formData[key] ? { ...formData[key] } : { ...def };
    });
    setEditingForm(subset);

    setShowModal(true);
  };

  // --------------------------------------------
  // เลือกหัวข้อสำหรับ "โมดอลของบริษัท"
  // --------------------------------------------
  const openChecklistPicker = async () => {
    if (!activeCompany) return;
    const html = `
      <div class="text-start" style="max-height:50vh;overflow:auto">
        ${accountItems
          .map(({ code, name }) => {
            const safeCode = String(code ?? "");
            const id = `chk_modal_${safeCode.replace(/\s|\./g, "_")}`;
            const checked = modalSelectedItems.includes(code) ? "checked" : "";
            return `
            <div class="form-check mb-1">
              <input class="form-check-input" type="checkbox" value="${esc(
                code
              )}" id="${id}" name="itemPickModal" ${checked} />
              <label class="form-check-label" for="${id}">${esc(
              name
            )} <small class="text-muted">[${esc(code)}]</small></label>
            </div>`;
          })
          .join("")}
      </div>
    `;

    const res = await MySwal.fire({
      title: "เลือก/สร้าง Checklist (บริษัทนี้)",
      html,
      width: 600,
      confirmButtonText: "ยืนยัน",
      cancelButtonText: "ยกเลิก",
      showCancelButton: true,
      focusConfirm: false,
      preConfirm: () => {
        const nodes = Array.from(
          document.querySelectorAll('input[name="itemPickModal"]:checked')
        );
        return nodes.map((n) => n.value);
      },
    });
    if (!res.isConfirmed) return;

    const selected = res.value || [];
    setModalSelectedItems(selected);

    const subset = {};
    const def = {
      amount: "",
      prepared_by: "",
      prepared_date: toYMD(bangkokToday()),
      reviewed_by: "",
      reviewed_date: toYMD(bangkokToday()),
      payment_type: "",
    };
    selected.forEach((code) => {
      const key = `${activeCompany.id}_${code}`;
      subset[key] = formData[key] ? { ...formData[key] } : { ...def };
    });
    setEditingForm(subset);
  };

  // --------------------------------------------
  // เลือกหัวข้อสำหรับ "การ์ดบริษัททั้งหน้า" (global)
  // --------------------------------------------
  const openBoardChecklistPicker = async () => {
    const html = `
      <div class="text-start" style="max-height:50vh;overflow:auto">
        ${accountItems
          .map(({ code, name }) => {
            const safeCode = String(code ?? "");
            const id = `chk_board_${safeCode.replace(/\s|\./g, "_")}`;
            const checked = boardSelectedItems.includes(code) ? "checked" : "";
            return `
            <div class="form-check mb-1">
              <input class="form-check-input" type="checkbox" value="${esc(
                code
              )}" id="${id}" name="itemPickBoard" ${checked} />
              <label class="form-check-label" for="${id}">${esc(
              name
            )} <small class="text-muted">[${esc(code)}]</small></label>
            </div>`;
          })
          .join("")}
      </div>
    `;
    const res = await MySwal.fire({
      title: L.boardPickerTitle,
      html,
      width: 600,
      confirmButtonText: L.boardPickerConfirm,
      cancelButtonText: L.boardPickerClear,
      showDenyButton: true,
      denyButtonText: L.boardPickerCancel,
      showCancelButton: true,
      focusConfirm: false,
      preConfirm: () => {
        const nodes = Array.from(
          document.querySelectorAll('input[name="itemPickBoard"]:checked')
        );
        return nodes.map((n) => n.value);
      },
    });

    if (res.isDismissed && res.dismiss === Swal.DismissReason.cancel) {
      setBoardSelectedItems([]);
      return;
    }
    if (res.isDenied) return;

    if (res.isConfirmed) {
      setBoardSelectedItems(res.value || []);
    }
  };

  // --------------------------------------------
  // บันทึก checklist จาก Modal (เฉพาะหัวข้อที่เลือก)
  // --------------------------------------------
  // const handleSaveAll = async () => {
  //   if (!activeCompany) return;
  //   const { year, month, invoice_by } = headerData;
  //   const monthStr = `${year}-${String(month).padStart(2, "0")}`;

  //   try {
  //     for (const code of modalSelectedItems) {
  //       const key = `${activeCompany.id}_${code}`;
  //       const data = editingForm[key];
  //       if (!data) continue;

  //       const amount = parseFloat(data?.amount || 0);
  //       if (amount > 0 && !data?.payment_type) {
  //         setTriedSubmit(true);
  //         return MySwal.fire({
  //           icon: "warning",
  //           title: "กรุณาเลือกประเภทการจ่ายเงิน",
  //           html: `ยังไม่ได้เลือกประเภทการจ่ายเงินสำหรับรายการ <strong>${esc(
  //             itemMap[code] || code
  //           )}</strong>`,
  //         });
  //       }

  //       await axios.post(
  //         "/api/monthly-tax-checklists",
  //         {
  //           company_id: activeCompany.id,
  //           item_type: code, // ส่ง product_code
  //           month: monthStr,
  //           invoice_by: invoice_by || null,
  //           ...data,
  //         },
  //         { headers: { Authorization: `Bearer ${token}` } }
  //       );
  //     }

  //     const updatedItems = modalSelectedItems.flatMap((code) => {
  //       const key = `${activeCompany.id}_${code}`;
  //       const oldData =
  //         dataByCompany[activeCompany.id]?.checklists?.[code] || {};
  //       const newData = editingForm[key] || {};
  //       const changes = [];
  //       const fields = {
  //         amount: L.amount,
  //         prepared_by: L.preparedBy,
  //         prepared_date: L.preparedDate,
  //         reviewed_by: L.reviewedBy,
  //         reviewed_date: L.reviewedDate,
  //         payment_type: L.paymentType,
  //       };
  //       for (const field in fields) {
  //         const oldValue = oldData[field] ?? "-";
  //         const newValue = newData[field] ?? "-";
  //         if (oldValue !== newValue) {
  //           changes.push(
  //             `<div><small>└ ${esc(fields[field])}: ${esc(oldValue)} → ${esc(
  //               newValue
  //             )}</small></div>`
  //           );
  //         }
  //       }
  //       return changes.length
  //         ? [
  //             `<div><strong>• ${esc(itemMap[code] || code)}</strong></div>`,
  //             ...changes,
  //           ]
  //         : [];
  //     });

  //     const company = companies.find((c) => c.id === activeCompany.id);
  //     const companyName = company?.name || L.unknownCompany;

  //     showToast({
  //       icon: "success",
  //       title: `บันทึก: ${esc(companyName)}`,
  //       html:
  //         updatedItems.length > 0
  //           ? updatedItems.join("")
  //           : '<div class="text-muted">ไม่มีการเปลี่ยนแปลง</div>',
  //     });

  //     socketRef.current?.emit("checklistUpdated", {
  //       company_id: activeCompany.id,
  //       items: updatedItems,
  //       name: companyName,
  //     });

  //     await fetchAll();
  //     if (pendingManualCompaniesRef.current.has(activeCompany.id)) {
  //       pendingManualCompaniesRef.current.delete(activeCompany.id);
  //       setManuallyAddedCompanies((prev) => {
  //         const next = new Set(prev || []);
  //         next.add(activeCompany.id);
  //         return Array.from(next);
  //       });
  //     }
  //     setShowModal(false);
  //   } catch (err) {
  //     console.error("❌ Save Error:", err);
  //     showToast({ icon: "error", title: "บันทึกไม่สำเร็จ" });
  //   }
  // };

  const handleSaveAll = async () => {
    if (!activeCompany) {
      return;
    }

    const { year, month, invoice_by } = headerData;
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;

    try {
      for (const code of modalSelectedItems) {
        const key = `${activeCompany.id}_${code}`;
        const data = editingForm[key];

        if (!data) {
          continue;
        }

        const amount = parseFloat(data?.amount || 0);

        if (amount > 0 && !data?.payment_type) {
          setTriedSubmit(true);
          return MySwal.fire({
            icon: "warning",
            title: "กรุณาเลือกประเภทการจ่ายเงิน",
            html: `ยังไม่ได้เลือกประเภทการจ่ายเงินสำหรับรายการ <strong>${esc(
              itemMap[code] || code
            )}</strong>`,
          });
        }

        const payload = {
          company_id: activeCompany.id,
          item_type: code,
          month: monthStr,
          invoice_by: invoice_by || null,
          ...data,
        };

        const res = await axios.post("/api/monthly-tax-checklists", payload, {
          headers: { Authorization: `Bearer ${token}` },
        });
      }

      const updatedItems = modalSelectedItems.flatMap((code) => {
        const key = `${activeCompany.id}_${code}`;
        const oldData =
          dataByCompany[activeCompany.id]?.checklists?.[code] || {};
        const newData = editingForm[key] || {};

        const changes = [];
        const fields = {
          amount: L.amount,
          prepared_by: L.preparedBy,
          prepared_date: L.preparedDate,
          reviewed_by: L.reviewedBy,
          reviewed_date: L.reviewedDate,
          payment_type: L.paymentType,
        };

        for (const field in fields) {
          const oldValue = oldData[field] ?? "-";
          const newValue = newData[field] ?? "-";

          if (oldValue !== newValue) {
            changes.push(
              `<div><small>└ ${esc(fields[field])}: ${esc(oldValue)} → ${esc(
                newValue
              )}</small></div>`
            );
          }
        }

        return changes.length
          ? [
              `<div><strong>• ${esc(itemMap[code] || code)}</strong></div>`,
              ...changes,
            ]
          : [];
      });

      const company = companies.find((c) => c.id === activeCompany.id);
      const companyName = company?.name || L.unknownCompany;

      showToast({
        icon: "success",
        title: `บันทึก: ${esc(companyName)}`,
        html:
          updatedItems.length > 0
            ? updatedItems.join("")
            : '<div class="text-muted">ไม่มีการเปลี่ยนแปลง</div>',
      });

      socketRef.current?.emit("checklistUpdated", {
        company_id: activeCompany.id,
        items: updatedItems,
        name: companyName,
      });

      await fetchAll();

      if (pendingManualCompaniesRef.current.has(activeCompany.id)) {
        pendingManualCompaniesRef.current.delete(activeCompany.id);

        setManuallyAddedCompanies((prev) => {
          const next = new Set(prev || []);
          next.add(activeCompany.id);
          return Array.from(next);
        });
      }

      setShowModal(false);
    } catch (err) {
      console.error("❌ Save Error:", err);
      showToast({ icon: "error", title: "บันทึกไม่สำเร็จ" });
    }
  };

  const handleDeleteCompanyCard = async (company) => {
    if (!company) return;
    const header = dataByCompany[company.id]?.header || {};
    const year = header.year || headerData.year;
    const month = header.month || headerData.month;
    const monthLabel = `${year}-${String(month).padStart(2, "0")}`;
    const companyName = company.name || L.unknownCompany;

    const confirm = await MySwal.fire({
      icon: "warning",
      title: L.deleteCompanyConfirmTitle,
      html: STR[language].deleteCompanyConfirmHtml(
        esc(companyName),
        esc(monthLabel)
      ),
      showCancelButton: true,
      confirmButtonColor: "#dc3545",
      confirmButtonText: L.deleteCompanyButton,
      cancelButtonText: L.cancel,
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    try {
      await axios.post(
        "/api/monthly-tax-checklists/delete",
        {
          company_id: company.id,
          month: monthLabel,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      pendingManualCompaniesRef.current.delete(company.id);
      setManuallyAddedCompanies((prev) =>
        (prev || []).filter((id) => id !== company.id)
      );

      showToast({
        icon: "success",
        title: companyName,
        html: esc(L.deleteCompanySuccess),
      });

      await fetchAll();
    } catch (err) {
      console.error("handleDeleteCompanyCard error:", err);
      showToast({
        icon: "error",
        title: companyName,
        html: esc(L.deleteCompanyError),
      });
    }
  };

  // ✅ ใช้วันที่ "ปัจจุบัน (โซนเวลา กทม.)" เป็นค่า default
  // แทนที่ของเดิมทั้งหมด
  const lastDayOfMonth = (y, m) => {
    const d = new Date(Date.UTC(y, m, 0)); // m = 1..12? คุณส่งมาจาก (month) แบบ 1-based
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(
      d.getUTCDate()
    )}`;
  };

  const addDays = (iso, days) => {
    const d = new Date(iso);
    d.setDate(d.getDate() + days);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };

  // ✅ สร้างใบแจ้งหนี้: สร้างได้ครั้งเดียว/เดือน/หัวตาราง
  // ✅ สร้างใบแจ้งหนี้: แสดงทั้ง "ฝากจ่าย" + "สัญญาจ้าง" และให้ติ๊กเลือกว่าจะรวมสัญญาด้วยไหม
  const handleCreateInvoice = async (company) => {
    const header = dataByCompany[company.id]?.header;
    const list = dataByCompany[company.id]?.checklists || {};
    if (!header?.header_id)
      return MySwal.fire("ไม่พบ header ของบริษัทนี้", "", "error");
    if (!header?.sme_company_id)
      return MySwal.fire("โปรดเชื่อมบริษัท SME ผู้ออกบิลก่อน", "", "warning");

    if (header?.invoice_ref) {
      return MySwal.fire(
        "สร้างใบแจ้งหนี้แล้ว",
        `เลขที่: ${esc(header.invoice_ref)}`,
        "info"
      );
    }

    const year = header.year || headerData.year;
    const month = header.month || headerData.month;
    const today = new Date().toISOString().split("T")[0];

    const defInvoiceDate = today;
    const defDueDate = addDays(defInvoiceDate, 0);

    // 1) รวบรวมรายการ "ฝากจ่าย" จาก checklist เดือนนี้
    const deposit = Object.entries(list)
      .filter(
        ([, it]) =>
          it.payment_type === "ฝากจ่าย" && parseFloat(it.amount || 0) > 0
      )
      .map(([code, it]) => ({
        code,
        name: itemMap[code] || code,
        amount: parseFloat(it.amount || 0),
      }));

    // 2) ดึง "สัญญาจ้าง" ของบริษัทนี้ (G1/G2) แล้วเลือกเฉพาะที่ amount > 0
    let contractItems = [];
    try {
      const token = localStorage.getItem("token");
      const conRes = await axios.get(`/api/company-contracts/${company.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const rows = Array.isArray(conRes.data?.items) ? conRes.data.items : [];
      contractItems = rows
        .filter((it) => Number(it.amount) > 0)
        .map((it) => ({
          code: it.product_code,
          name: itemMap[it.product_code] || it.product_code,
          amount: Number(it.amount || 0),
        }));
    } catch (e) {
      // เงียบไว้ (ถ้าดึงไม่ได้ก็แค่ไม่แสดง/ไม่รวม)
    }

    // รวมยอดไว้โชว์
    const sum = (arr) => arr.reduce((s, x) => s + Number(x.amount || 0), 0);
    const depTotal = sum(deposit);
    const conTotal = sum(contractItems);
    const defaultIncludeContracts = contractItems.length > 0; // มีสัญญา → ติ๊กไว้

    // HTML ใน SweetAlert (localized)
    const html = `
    <div class="text-start">
      <div class="mb-2"><strong>${esc(L.customerCompanyLabel)}</strong> ${esc(
      company.name
    )}</div>
      <div class="mb-2"><strong>${esc(L.smeIssuerLabel)}</strong> ${esc(
      header.sme_company_id
    )}</div>
      <div class="mb-2"><strong>${esc(L.invoiceBy)}:</strong> ${esc(
      header.invoice_by || headerData.invoice_by || "-"
    )}</div>
      <div class="mb-2"><strong>${esc(L.monthLabel)}</strong> ${year}-${String(
      month
    ).padStart(2, "0")}</div>

      <div class="mb-2"><strong>${esc(L.depositItemsLabel)}</strong></div>
      ${
        deposit.length
          ? `<ul class="mb-3">${deposit
              .map(
                (d) =>
                  `<li>${esc(d.name)} <small class="text-muted">[${esc(
                    d.code
                  )}]</small> — ${d.amount.toLocaleString()} ${esc(
                    L.currency
                  )}</li>`
              )
              .join("")}</ul>
             <div class="mb-3"><strong>${esc(
               L.depositTotalLabel
             )}</strong> ${depTotal.toLocaleString()} ${esc(L.currency)}</div>`
          : `<div class="text-muted mb-3">${esc(L.noDepositItems)}</div>`
      }

      <div class="mb-2"><strong>${esc(L.contractItemsLabel)}</strong></div>
      ${
        contractItems.length
          ? `<ul class="mb-3">${contractItems
              .map(
                (d) =>
                  `<li>${esc(d.name)} <small class=\"text-muted\">[${esc(
                    d.code
                  )}]</small> — ${d.amount.toLocaleString()} ${esc(
                    L.currency
                  )}</li>`
              )
              .join("")}</ul>
             <div class="mb-2"><strong>${esc(
               L.contractsTotalLabel
             )}</strong> ${conTotal.toLocaleString()} ${esc(L.currency)}</div>
             <div class="form-check mb-3">
              <input class="form-check-input" type="checkbox" id="include_contracts"
           ${defaultIncludeContracts ? "checked" : ""} />               
            <label class="form-check-label" for="include_contracts">
                 ${esc(L.includeContractsCheckboxLabel)}
               </label>
             </div>`
          : `<div class="text-muted mb-3">—</div>`
      }

      <div class="row g-2">
        <div class="col-6">
          <label class="form-label">${esc(L.invoiceDateLabel)}</label>
          <input id="iv_date" type="date" class="form-control" value="${defInvoiceDate}">
        </div>
        <div class="col-6">
          <label class="form-label">${esc(L.dueDateLabel)}</label>
          <input id="iv_due" type="date" class="form-control" value="${defDueDate}">
        </div>
      </div>
      <div class="form-text mt-2">
        * ${esc(L.createdFromDepositAlwaysNote)}
        ${contractItems.length ? esc(L.includeContractsOptionalSuffix) : ""}
      </div>
    </div>
  `;

    const res = await MySwal.fire({
      title: L.createFromDepositTitle,
      html,
      width: 680,
      showCancelButton: true,
      confirmButtonText: L.createInvoice,
      cancelButtonText: L.cancel,
      focusConfirm: false,
      preConfirm: () => {
        const iv = document.getElementById("iv_date")?.value;
        const due = document.getElementById("iv_due")?.value;
        const includeContracts =
          document.getElementById("include_contracts")?.checked || false;
        if (!iv || !due) {
          MySwal.showValidationMessage(L.validationFillDates);
          return false;
        }
        return { invoice_date: iv, due_date: due, includeContracts };
      },
    });

    if (!res.isConfirmed) return;
    const { invoice_date, due_date, includeContracts } = res.value;

    try {
      const payload = {
        header_id: header.header_id,
        invoice_date,
        due_date,
        // ส่ง flag/รหัสสัญญาไปให้ BE (ถ้า BE รองรับ)
        include_contracts: !!includeContracts,
        contract_codes: includeContracts
          ? contractItems.map((i) => i.code)
          : [],
      };
      const r = await axios.post("/api/invoices/from-monthly-tax", payload, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const ivRef = r?.data?.invoice_ref || "";
      const already = r?.data?.already_exists;
      MySwal.fire(
        already ? "มีใบแจ้งหนี้อยู่แล้ว" : "✅ สร้างใบแจ้งหนี้สำเร็จ",
        `เลขที่: ${esc(ivRef)}`,
        already ? "info" : "success"
      );
      await fetchAll();
    } catch (e) {
      console.error(e);
      MySwal.fire(
        "❌ สร้างใบแจ้งหนี้ไม่สำเร็จ",
        e?.response?.data?.error || "",
        "error"
      );
    }
  };

  // --------------------------------------------
  // ส่งออก Excel
  // --------------------------------------------
  function handleExportToExcel() {
    setShowExportModal(false);
    MySwal.fire({
      title: "ยืนยันการดาวน์โหลด?",
      text: "คุณต้องการส่งออกไฟล์ Excel หรือไม่?",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ใช่, ดาวน์โหลดเลย",
      cancelButtonText: "ยกเลิก",
    }).then((result) => {
      if (!result.isConfirmed) return;

      const headers = ["ชื่อบริษัท"];
      accountItems.forEach(({ code, name }) => {
        const prefix = `${name} [${code}]`;
        if (exportFields.amount) headers.push(`${prefix} - จำนวนเงิน`);
        if (exportFields.prepared_by) headers.push(`${prefix} - ผู้จัดทำ`);
        if (exportFields.prepared_date) headers.push(`${prefix} - วันที่จัดทำ`);
        if (exportFields.reviewed_by) headers.push(`${prefix} - ผู้ตรวจ`);
        if (exportFields.reviewed_date) headers.push(`${prefix} - วันที่ตรวจ`);
        if (exportFields.payment_type)
          headers.push(`${prefix} - ประเภทการจ่ายเงิน`);
      });
      if (exportFields.amount) headers.push("รวมภาษี&SSO");

      const rows = [];
      filteredCompanies.forEach((company) => {
        const checklist = dataByCompany[company.id]?.checklists || {};
        const row = [company.name];
        let total = 0;

        accountItems.forEach(({ code }) => {
          const entry = checklist[code] || {};
          const amount = parseFloat(entry.amount);
          if (exportFields.amount) {
            row.push(!isNaN(amount) ? amount : "");
            if (!isNaN(amount)) total += amount;
          }
          if (exportFields.prepared_by) row.push(entry.prepared_by || "");
          if (exportFields.prepared_date) row.push(entry.prepared_date || "");
          if (exportFields.reviewed_by) row.push(entry.reviewed_by || "");
          if (exportFields.reviewed_date) row.push(entry.reviewed_date || "");
          if (exportFields.payment_type) row.push(entry.payment_type || "");
        });

        if (exportFields.amount) row.push(total);
        rows.push(row);
      });

      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Checklist Summary");
      XLSX.writeFile(workbook, "tax_monthly_summary.xlsx");
    });
  }

  // --------------------------------------------
  // นำเข้า Excel (อ่านตาม header: "ชื่อ [code] - field")
  // --------------------------------------------
  function handleImportFromExcel(e) {
    const file = e.target.files[0];
    if (!file) return;

    const fieldMapTh = {
      จำนวนเงิน: "amount",
      ผู้จัดทำ: "prepared_by",
      วันที่จัดทำ: "prepared_date",
      ผู้ตรวจ: "reviewed_by",
      วันที่ตรวจ: "reviewed_date",
      ประเภทการจ่ายเงิน: "payment_type",
    };

    const parseHeaderMapping = (headerRow) => {
      const mapping = [];
      headerRow.forEach((h, i) => {
        if (i === 0) return; // ชื่อบริษัท
        const text = String(h || "").trim();
        const m = text.match(/^(.+)\s+\[([^\]]+)\]\s+-\s+(.+)$/);
        if (m) {
          const code = m[2];
          const fieldTh = m[3].trim();
          const fieldKey = fieldMapTh[fieldTh];
          if (fieldKey) mapping.push({ code, fieldKey, index: i });
        }
      });
      return mapping;
    };

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: "binary" });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws, { header: 1 });

      const [headerRow, ...rows] = data;
      if (!headerRow) return;

      const mapping = parseHeaderMapping(headerRow);
      const imported = {};

      rows.forEach((row) => {
        const companyName = row[0];
        const company = companies.find((c) => c.name === companyName);
        if (!company) return;

        const checklists = {};
        mapping.forEach(({ code, fieldKey, index }) => {
          const v = row[index];
          if (!checklists[code]) {
            checklists[code] = {
              amount: "",
              prepared_by: "",
              prepared_date: "",
              reviewed_by: "",
              reviewed_date: "",
              payment_type: "",
            };
          }
          if (fieldKey === "amount") {
            const num = parseFloat(v);
            if (!isNaN(num)) checklists[code].amount = num;
          } else {
            checklists[code][fieldKey] = v || "";
          }
        });

        imported[company.id] = { header: {}, checklists };
      });

      setDataByCompany(imported);

      const newFormData = {};
      Object.entries(imported).forEach(([companyId, value]) => {
        Object.entries(value.checklists).forEach(([code, itemData]) => {
          const key = `${companyId}_${code}`;
          newFormData[key] = itemData;
        });
      });
      setFormData(newFormData);

      MySwal.fire("✅ นำเข้าข้อมูลสำเร็จ", "", "success");
    };
    reader.readAsBinaryString(file);
  }

  // --------------------------------------------
  // รายชื่อบริษัทที่ผ่านตัวกรอง

  // --------------------------------------------
  // KPI: ผลรวมแยกตามประเภทการจ่าย
  // --------------------------------------------
  // แทน getTotalByPaymentType สำหรับเคส 'ยอดรับ'
  const getTotalByPaymentType = (type) => {
    if (type === "ยอดรับ") {
      // รวมยอดที่ "รับแล้ว" ของ IV เดือนนี้ (ทุกใบเสร็จ ไม่จำกัดวัน)
      return Object.values(receivedByCompany).reduce(
        (sum, v) => sum + Number(v || 0),
        0
      );
    }
    if (type === "ยอดค้าง") {
      // ไม่ใช้แล้วในที่นี้ (มีฟังก์ชันด้านล่าง) — คงไว้เผื่อเรียกที่อื่น
      return Object.values(outstandingByCompany).reduce(
        (sum, v) => sum + Number(v || 0),
        0
      );
    }
    // เคสอื่นคงเดิม
    let sum = 0;
    Object.values(dataByCompany).forEach((company) => {
      const checklists = company.checklists || {};
      Object.values(checklists).forEach((item) => {
        const amt = parseFloat(item.amount || 0);
        if (item.payment_type === type && !isNaN(amt)) sum += amt;
      });
    });
    return sum;
  };

  // --------------------------------------------
  // รวมยอดภาษีของบริษัท
  // --------------------------------------------
  const formatTotalAmount = (companyId) => {
    const list = dataByCompany[companyId]?.checklists || {};
    const total = Object.values(list).reduce((sum, entry) => {
      const value = parseFloat(entry?.amount || 0);
      return sum + (isNaN(value) ? 0 : value);
    }, 0);
    return total.toLocaleString();
  };

  const pageStyles = `
    .tax-monthly-page {
      background: #f6f7fb;
    }
    .kpi-hero {
      background: linear-gradient(135deg, #4f8dfd 0%, #2563eb 100%) !important;
      border: none;
      border-radius: 16px;
      box-shadow: 0 14px 34px rgba(37, 99, 235, 0.25);
      color: #fff;
    }
    .kpi-hero .card-title {
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      opacity: 0.93;
    }
    .kpi-hero .fs-4 {
      font-size: 1.68rem !important;
      letter-spacing: 0.2px;
    }
    .kpi-card {
      background: #fdfefe;
      border: 1px solid #e5e7eb;
      border-radius: 14px;
      box-shadow: 0 10px 26px rgba(15, 23, 42, 0.06);
      transition: transform 0.18s ease, box-shadow 0.18s ease, border 0.18s ease, background 0.18s ease;
    }
    .kpi-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 14px 32px rgba(15, 23, 42, 0.1);
    }
    .kpi-card.active {
      border: 1.4px solid #2563eb;
      box-shadow: 0 16px 40px rgba(37, 99, 235, 0.16);
      background: #f1f5ff;
    }
    .kpi-card .card-title {
      font-weight: 700;
      color: #0f172a;
    }
    .kpi-card .fs-5 {
      color: #0b1224;
      font-weight: 800;
      letter-spacing: 0.1px;
    }
  `;

  return (
    <Container className="mt-4 tax-monthly-page">
      <style>{pageStyles}</style>
      {/* ปุ่มล้างฟิลเตอร์หัวข้อเดิม (single filter) */}
      {filterItem && (
        <div className="mb-3 text-end">
          <Button
            variant="outline-danger"
            size="sm"
            onClick={() => setFilterItem(null)}
            className="fw-semibold"
          >
            <i className="bi bi-x-circle me-1" /> {L.clearFilter}
          </Button>
        </div>
      )}

      {/* KPI Cards บนสุด */}
      <Row className="g-3 mb-3">
        <Col xs={12}>
          <Card className="text-center kpi-hero">
            <Card.Body>
              <Card.Title>
                <i className="bi bi-bar-chart-line-fill me-2" />
                {L.totalTaxAllCompanies}
              </Card.Title>
              <div className="fs-4 fw-bold">
                {Object.values(totalsByItem)
                  .reduce((sum, val) => sum + (parseFloat(val) || 0), 0)
                  .toLocaleString()}{" "}
                {L.currency}
              </div>
            </Card.Body>
          </Card>
        </Col>

        {[
          {
            title: L.kpiCustomerPays,
            key: "ลูกค้าจ่าย",
            gradient: { start: "#e8eefc", end: "#dae7ff" }, // ฟ้าใสโทนอ่อน
            icon: "wallet2",
            amount: () => getTotalByPaymentType("ลูกค้าจ่าย"),
          },
          {
            title: L.kpiAdvance,
            key: "จ่ายแทน",
            gradient: { start: "#e5f4ff", end: "#d7eefc" }, // ฟ้าพาสเทลอมเขียว
            icon: "person-check",
            amount: () => getTotalByPaymentType("จ่ายแทน"),
          },
          {
            title: L.kpiDepositCollect,
            key: "ฝากจ่าย",
            gradient: { start: "#fff4e6", end: "#ffe8cc" }, // เหลืองครีมอ่อน
            icon: "arrow-repeat",
            amount: () => getTotalByPaymentType("ฝากจ่าย"),
          },
          {
            title: L.kpiReceived,
            key: "ยอดรับ",
            gradient: { start: "#e8f8f0", end: "#d9f2e7" }, // เขียวมิ้นต์นุ่ม
            icon: "arrow-repeat",
            amount: () => getTotalByPaymentType("ยอดรับ"),
          },
          {
            title: L.kpiOutstanding,
            key: "ยอดค้าง",
            gradient: { start: "#fdecef", end: "#f9d9df" }, // ชมพูอ่อนเตือน
            icon: "exclamation-circle",
            amount: () => getTotalOutstanding(),
          },
        ].map((item) => {
          const isActive = filterPaymentType === item.key;

          return (
            <Col md={3} key={item.key}>
              <Card
                className={`text-center shadow-sm rounded-3 kpi-card ${
                  isActive ? "active" : ""
                }`}
                onClick={() => handlePaymentTypeClick(item.key)}
                style={{
                  cursor: "pointer",
                  transition: "transform .2s",

                  // สีพื้นเป็น Gradient เข้มขึ้น
                  background: `linear-gradient(135deg, ${item.gradient.start}, ${item.gradient.end})`,

                  // ยกระดับ Shadow ให้ดูแพงขึ้น
                  boxShadow: isActive
                    ? "0 6px 20px rgba(0, 0, 0, 0.18)"
                    : "0 4px 14px rgba(0, 0, 0, 0.12)",

                  color: "#1F2937", // Corporate Text
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.transform = "scale(1.03)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.transform = "scale(1)")
                }
              >
                <Card.Body>
                  <Card.Title>
                    <i className={`bi bi-${item.icon} me-2`} />
                    {item.title}
                  </Card.Title>

                  <div className="fs-5 fw-bold">
                    {item.amount().toLocaleString()} {L.currency}
                  </div>
                </Card.Body>
              </Card>
            </Col>
          );
        })}
      </Row>

      {/* ปุ่ม "เลือกหัวข้อที่แสดง" + ตัวกรองการ์ด */}
      <Row className="mb-3">
        <Row className="mb-3">
          <Col xs={12} className="d-flex flex-wrap gap-2 align-items-center">
            <Button
              variant="outline-primary"
              size="sm"
              className="rounded-pill"
              onClick={openBoardChecklistPicker}
            >
              <i className="bi bi-ui-checks-grid me-1" /> {L.boardSelectButton}
            </Button>

            {boardSelectedItems.length > 0 && (
              <div className="d-flex flex-wrap gap-1">
                {boardSelectedItems.map((code) => (
                  <span key={code} className="badge text-bg-primary">
                    {itemMap[code] || code}
                  </span>
                ))}
              </div>
            )}

            <span className="ms-auto small text-muted me-2">
              {boardSelectedItems.length > 0
                ? L.boardShowingSelected(boardSelectedItems.length)
                : L.boardShowingAll}
            </span>

            <div
              className="d-flex align-items-center gap-2 flex-wrap"
              role="group"
              aria-label={L.filtersAriaLabel}
            >
              <OverlayTrigger
                placement="top"
                overlay={<Tooltip>{L.filterContractTooltip}</Tooltip>}
              >
                <Button
                  size="sm"
                  variant={
                    listFilter === "CONTRACT" ? "primary" : "outline-primary"
                  }
                  onClick={() =>
                    setListFilter(
                      listFilter === "CONTRACT" ? "ALL" : "CONTRACT"
                    )
                  }
                  className="rounded-pill"
                >
                  <i className="bi bi-file-earmark-text me-1" />{" "}
                  {L.filterContractLabel}
                </Button>
              </OverlayTrigger>

              <OverlayTrigger
                placement="top"
                overlay={<Tooltip>{L.filterHasIVTooltip}</Tooltip>}
              >
                <Button
                  size="sm"
                  variant={
                    listFilter === "HAS_IV" ? "success" : "outline-success"
                  }
                  onClick={() =>
                    setListFilter(listFilter === "HAS_IV" ? "ALL" : "HAS_IV")
                  }
                  className="rounded-pill"
                >
                  <i className="bi bi-receipt me-1" /> {L.filterHasIVLabel}
                </Button>
              </OverlayTrigger>

              <OverlayTrigger
                placement="top"
                overlay={<Tooltip>{L.filterNoIVTooltip}</Tooltip>}
              >
                <Button
                  size="sm"
                  variant={
                    listFilter === "NO_IV" ? "warning" : "outline-warning"
                  }
                  onClick={() =>
                    setListFilter(listFilter === "NO_IV" ? "ALL" : "NO_IV")
                  }
                  className="rounded-pill"
                >
                  <i className="bi bi-receipt-cutoff me-1" />{" "}
                  {L.filterNoIVLabel}
                </Button>
              </OverlayTrigger>
            </div>
          </Col>
        </Row>
      </Row>

      {/* สรุปยอดรายหัวข้อ */}
      <Row xs={2} md={5} className="g-3 mb-4">
        {accountItems
          .filter(({ code }) => totalsByItem[code] || 0 > 0)
          .map(({ code, name }) => (
            <Col key={code}>
              <Card
                className={`text-center shadow-sm rounded-3 ${
                  code === filterItem
                    ? "border border-primary border-2 bg-white"
                    : "bg-light"
                }`}
                onClick={() => setFilterItem(code === filterItem ? null : code)}
                style={{ cursor: "pointer" }}
                aria-pressed={code === filterItem}
                aria-label={`กรองบริษัทที่มีหัวข้อ ${name}`}
              >
                <Card.Body>
                  <Card.Title className="small text-primary">
                    <i className="bi bi-calculator me-1" />
                    {name}
                  </Card.Title>
                  <div className="fw-bold">
                    {(totalsByItem[code] || 0).toLocaleString()} {L.currency}
                  </div>
                </Card.Body>
              </Card>
            </Col>
          ))}
      </Row>

      {/* ตัวเลือกเดือนแบบกลางหน้า */}
      <Row className="mb-3">
        <Col xs={12} className="d-flex justify-content-center">
          <div style={{ maxWidth: "300px", width: "100%" }}>
            {/* <Form.Group>
              <Form.Label
                className="fw-bold text-primary text-center d-block"
                style={{ fontSize: "1.25rem" }}
              >
                📆 {L.selectMonth}
              </Form.Label>
              <Form.Control
                type="month"
                className="text-center fw-bold"
                style={{
                  fontSize: "1.25rem",
                  padding: "10px",
                  borderColor: "#0d6efd",
                  boxShadow: "0 0 5px rgba(13,110,253,0.5)",
                }}
                value={`${globalHeaderData.year}-${String(
                  globalHeaderData.month
                ).padStart(2, "0")}`}
                onChange={(e) => {
                  const [year, month] = e.target.value.split("-");
                  setGlobalHeaderData({
                    year: parseInt(year),
                    month: parseInt(month),
                  });
                  handleGlobalMonthYearChange(parseInt(year), parseInt(month));
                }}
              />
            </Form.Group> */}
            <Form.Group>
              <Form.Label
                className="fw-bold text-primary text-center d-block"
                style={{ fontSize: "1.25rem" }}
              >
                📆 {L.selectMonth}
              </Form.Label>

              <Form.Control
                type="month"
                className="text-center fw-bold"
                style={{
                  fontSize: "1.25rem",
                  padding: "10px",
                  borderColor: "#0d6efd",
                  boxShadow: "0 0 5px rgba(13,110,253,0.5)",
                }}
                value={`${globalHeaderData.year}-${String(
                  globalHeaderData.month
                ).padStart(2, "0")}`}
                onChange={(e) => {
                  const [yearStr, monthStr] = e.target.value.split("-");
                  const year = parseInt(yearStr, 10);
                  const month = parseInt(monthStr, 10);

                  // อัปเดต global state
                  setGlobalHeaderData({ year, month });

                  // เรียกฟังก์ชันเพื่ออัปเดต headerData และ fetch ข้อมูลใหม่
                  handleGlobalMonthYearChange(year, month);
                }}
              />
            </Form.Group>
          </div>
        </Col>
      </Row>

      {/* ค้นหาชื่อบริษัท */}
      <Row className="mb-3">
        <Col xs={12} md={6}>
          <Form.Control
            type="text"
            placeholder={L.searchCompanyPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </Col>
      </Row>

      {/* ส่วนหัวรายการ + ปุ่ม Export/Import */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="fw-bold text-primary mb-0">
          <i className="bi bi-journal-check me-2" />
          {L.monthlyTaxItems}
          <Button
            variant="outline-secondary"
            onClick={() => fetchAll()}
            className="ms-2"
            title="Reload"
          >
            🔄
          </Button>
        </h4>
        <div>
          <Button
            variant="outline-success"
            onClick={() => setShowExportModal(true)}
            className="me-2"
          >
            <i className="bi bi-file-earmark-excel me-2" />
            ส่งออก Excel
          </Button>
          <Form.Control
            type="file"
            accept=".xlsx"
            onChange={handleImportFromExcel}
            style={{ display: "inline-block", width: "auto" }}
          />
          <Button
            variant="primary"
            className="ms-2 rounded-pill"
            onClick={() => {
              setSelectedCompanyIdToAdd(null);
              setShowAddCompanyModal(true);
            }}
          >
            <i className="bi bi-plus-circle me-1" /> {L.addCompanyButton}
          </Button>
        </div>
      </div>

      {/* Modal เลือกฟิลด์ส่งออก */}
      <Modal show={showExportModal} onHide={() => setShowExportModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>เลือกฟิลด์ที่จะส่งออก</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {[
            "amount",
            "prepared_by",
            "prepared_date",
            "reviewed_by",
            "reviewed_date",
            "payment_type",
          ].map((field) => (
            <Form.Check
              type="checkbox"
              label={field}
              key={field}
              checked={exportFields[field]}
              onChange={(e) =>
                setExportFields((prev) => ({
                  ...prev,
                  [field]: e.target.checked,
                }))
              }
            />
          ))}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowExportModal(false)}>
            {L.cancel}
          </Button>
          <Button variant="primary" onClick={handleExportToExcel}>
            {L.export}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Modal: Add Company Card */}
      <Modal
        show={showAddCompanyModal}
        onHide={() => setShowAddCompanyModal(false)}
      >
        <Modal.Header closeButton>
          <Modal.Title>{L.addCompanyModalTitle}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group controlId="addCompanySelect">
            <Form.Label>{L.company}</Form.Label>
            <Select
              classNamePrefix="select"
              options={addCompanyOptions}
              value={
                addCompanyOptions.find(
                  (opt) => opt.value === selectedCompanyIdToAdd
                ) || null
              }
              onChange={(option) =>
                setSelectedCompanyIdToAdd(option ? option.value : null)
              }
              placeholder={L.addCompanyPlaceholder}
              isClearable
              isDisabled={companiesAvailableToAdd.length === 0}
              filterOption={filterCompanyOption}
              noOptionsMessage={() =>
                companiesAvailableToAdd.length === 0
                  ? L.addCompanyNoMore
                  : L.addCompanyNoMatch
              }
            />
            {companiesAvailableToAdd.length === 0 && (
              <Alert variant="info" className="mt-2 mb-0">
                No more companies to add for this month
              </Alert>
            )}
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="secondary"
            onClick={() => setShowAddCompanyModal(false)}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              if (!selectedCompanyIdToAdd) return;
              pendingManualCompaniesRef.current.add(selectedCompanyIdToAdd); // show card after Save All

              // Open the Details modal and pre-select the requested checklist item
              const company = (companies || []).find(
                (c) => c.id === selectedCompanyIdToAdd
              );
              if (company) {
                // Try to find the COA item by Thai name
                const found = (accountItems || []).find((i) =>
                  String(i.name || "").includes(DEFAULT_AUTO_ITEM_NAME)
                );
                const codes = found?.code ? [found.code] : [];
                openModal(company, codes);
              }

              setShowAddCompanyModal(false);
            }}
            disabled={!selectedCompanyIdToAdd}
          >
            Add
          </Button>
        </Modal.Footer>
      </Modal>

      {/* กริดการ์ดบริษัท */}
      <Row xs={1} md={2} className="g-4">
        {filteredCompanies
          .filter((company) => {
            if (!filterItem) return true;
            const checklist = dataByCompany[company.id]?.checklists || {};
            return !!checklist[filterItem];
          })
          .map((company) => {
            const list = dataByCompany[company.id]?.checklists || {};
            const existingCodes = Object.keys(list);
            const itemsToShow = boardSelectedItems.length
              ? existingCodes.filter((i) => boardSelectedItems.includes(i))
              : existingCodes;

            const hdr = dataByCompany[company.id]?.header || {};
            const hasInvoice = !!hdr.invoice_ref;

            // ใหม่: อิง outstandingByCompany โดยตรง (ตาม invoice)
            const outstanding = Number(outstandingByCompany[company.id] || 0);
            const isFullyPaid = outstanding <= 0 && hasInvoice;

            // (ใหม่) สถานะ Due ภายในวันนี้ (เมื่อ invoice_date == due_date)
            const dueToday = hdr?.due_date
              ? isSameDay(hdr.due_date, bangkokToday())
              : false;

            // (อัปเดต) คำนวณ OverdueDays — แต่ไม่นับเป็น Overdue หากเป็น “ภายในวันนี้”
            const overdueDays = hdr?.due_date
              ? calcOverdueDays(hdr.due_date)
              : 0;
            const isOverdue = outstanding > 0 && !dueToday && overdueDays > 0;

            // สีการ์ด: ถ้า Overdue → แดง, รองลงมา ถ้ามี IV หรือจ่ายครบ → เขียว, ไม่งั้นเทาอ่อน
            const cardVariantClass = isOverdue
              ? "bg-danger bg-opacity-10"
              : hasInvoice || isFullyPaid
              ? "bg-success bg-opacity-10"
              : "bg-light";

            return (
              <Col key={company.id}>
                <OverlayTrigger
                  placement="top"
                  overlay={<Tooltip>{L.clickCardTip}</Tooltip>}
                >
                  <Card
                    className={`position-relative shadow-sm rounded-4 border-0 mb-3 ${cardVariantClass}`}
                    onClick={() => openModal(company)}
                    style={{
                      cursor: "pointer",
                      transition: "transform 0.2s ease",
                      animation: isFullyPaid ? "no" : "none",
                    }}
                  >
                    {/* Badge มุมซ้ายบน: ภายในวันนี้ / เกินกำหนด X วัน */}
                    {outstanding > 0 && (
                      <div
                        style={{
                          position: "absolute",
                          top: "0.5rem",
                          left: "0.5rem",
                          zIndex: 11,
                        }}
                      >
                        {dueToday ? (
                          <div
                            style={{
                              backgroundColor: "#ffc107",
                              color: "#212529",
                              padding: "0.25rem 0.6rem",
                              fontSize: "0.8rem",
                              borderRadius: "1rem",
                              boxShadow: "0 0 4px rgba(0,0,0,0.2)",
                              userSelect: "none",
                            }}
                            title={STR[language].dueTodayTitle(hdr?.due_date)}
                          >
                            ⏳ {L.dueTodayBadge}
                          </div>
                        ) : isOverdue ? (
                          <div
                            style={{
                              backgroundColor: "#dc3545",
                              color: "#fff",
                              padding: "0.25rem 0.6rem",
                              fontSize: "0.8rem",
                              borderRadius: "1rem",
                              boxShadow: "0 0 4px rgba(0,0,0,0.2)",
                              userSelect: "none",
                            }}
                            title={STR[language].overdueTitle(hdr?.due_date)}
                          >
                            ⏰ {STR[language].overdueBadge(overdueDays)}
                          </div>
                        ) : null}
                      </div>
                    )}

                    {/* Badge มุมขวาบน: IV + Chips ใบเสร็จ */}
                    {hasInvoice && (
                      <div
                        style={{
                          position: "absolute",
                          top: "0.5rem",
                          right: "0.5rem",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "flex-end",
                          gap: "6px",
                          zIndex: 10,
                        }}
                      >
                        {/* div #1: ป้าย IV (คลิกได้ แยก handler ได้) */}
                        <div
                          style={{
                            backgroundColor: "#198754",
                            color: "#fff",
                            padding: "0.25rem 0.6rem",
                            fontSize: "0.75rem",
                            borderRadius: "1rem",
                            boxShadow: "0 0 4px rgba(0,0,0,0.2)",
                            cursor: "pointer",
                            userSelect: "none",
                          }}
                          title={`เลขที่ใบแจ้งหนี้: ${hdr.invoice_ref}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openInvoiceFormByRef(hdr.invoice_ref);
                          }}
                          role="button"
                          aria-label={`เปิดใบแจ้งหนี้ ${hdr.invoice_ref}`}
                        >
                          <i className="bi bi-receipt me-1" />
                          IV: {hdr.invoice_ref}
                          {(() => {
                            const byName =
                              hdr?.updated_by_name?.trim() ||
                              hdr?.created_by_name?.trim() ||
                              hdr?.header_by_name?.trim() ||
                              "";
                            if (!byName) return null;
                            return (
                              <div className="mt-1" style={{ opacity: 0.9 }}>
                                by {byName}
                              </div>
                            );
                          })()}
                        </div>

                        {/* div #2: แถบชิป RE/RI/TAX (แต่ละชิปคลิกได้แยกกัน) */}
                        {(() => {
                          const rec = receiptsByCompany[company.id] || {};
                          const types = ["RI", "RE", "TAX"];
                          const chips = types
                            .map((t) => {
                              const r = rec[t];
                              if (!r) return null;
                              const tooltip = `${t}: ${r.ref || "-"}${
                                r.by ? " — by " + r.by : ""
                              }${r.date ? " (" + r.date + ")" : ""}${
                                r.amount
                                  ? " • " +
                                    Number(r.amount).toLocaleString() +
                                    " บาท"
                                  : ""
                              }`;
                              return (
                                <div
                                  key={t}
                                  style={{
                                    background: "#0d6efd",
                                    color: "#fff",
                                    borderRadius: "999px",
                                    padding: "2px 8px",
                                    display: "inline-block",
                                    marginLeft: "6px",
                                    boxShadow: "0 0 3px rgba(0,0,0,0.15)",
                                    cursor: "pointer",
                                    userSelect: "none",
                                    fontSize: "0.72rem",
                                  }}
                                  title={tooltip}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openReceiptPrint(r);
                                  }}
                                  role="button"
                                  aria-label={`เปิดเอกสาร ${t} ${r.ref || ""}`}
                                >
                                  {t}: {r.ref || "-"}
                                </div>
                              );
                            })
                            .filter(Boolean);

                          if (!chips.length) return null;

                          return (
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                flexWrap: "wrap",
                                justifyContent: "flex-end",
                              }}
                            >
                              {chips}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    <Card.Body>
                      <Card.Title className="fw-bold fs-5 text-dark mb-3">
                        <i className="bi bi-building me-2 text-primary" />
                        {company.name}
                      </Card.Title>

                      <div className="alert alert-primary py-1 px-2 small mb-3 rounded-3 shadow-sm d-inline-flex align-items-center">
                        <i className="bi bi-pencil-square me-2"></i>
                        {L.clickCardTip}
                      </div>

                      {itemsToShow.length > 0 && (
                        <Row className="g-2 mb-3">
                          {itemsToShow.map((code) => {
                            const data = list[code];
                            const complete = data && isChecklistComplete(data);
                            const color = complete
                              ? "bg-success text-white"
                              : "bg-warning text-dark";

                            return (
                              <Col key={code} xs={6} md={4} lg={3}>
                                <div
                                  className={`p-2 rounded text-center small fw-semibold ${color}`}
                                  style={{
                                    minHeight: "100px",
                                    height: "100%",
                                    cursor: "pointer",
                                    transition: "all 0.2s ease-in-out",
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleChecklistClick(company.id, code);
                                  }}
                                  title="กดเพื่อลบรายการออก"
                                >
                                  <div className="mb-2">
                                    <i className="bi bi-card-checklist me-1" />
                                    {itemMap[code] || code}
                                  </div>
                                  <div>
                                    <i className="bi bi-person me-1" />
                                    {data?.prepared_by || "-"}
                                  </div>
                                  <div>
                                    <i className="bi bi-cash-coin me-1" />
                                    {parseFloat(
                                      data?.amount || 0
                                    ).toLocaleString()}{" "}
                                    บาท
                                  </div>
                                </div>
                              </Col>
                            );
                          })}
                        </Row>
                      )}

                      <Row className="text-center g-2 mb-3">
                        <Col xs={12} md={4}>
                          <Alert variant="info" className="py-2 mb-0 shadow-sm">
                            <i className="bi bi-calculator me-1" />
                            <strong>{L.taxTotal}:</strong>{" "}
                            {formatTotalAmount(company.id)} {L.currency}
                          </Alert>
                        </Col>
                        <Col xs={12} md={4}>
                          <Alert
                            variant="warning"
                            className="py-2 mb-0 shadow-sm"
                          >
                            <i className="bi bi-arrow-repeat me-1" />
                            <strong>{L.customerDue}:</strong>{" "}
                            {getTotalDueByCompany(company.id).toLocaleString()}{" "}
                            {L.currency}
                          </Alert>
                        </Col>
                        <Col xs={12} md={4}>
                          <Alert
                            variant={
                              isOverdue
                                ? "danger"
                                : dueToday
                                ? "warning"
                                : "secondary"
                            }
                            className="py-2 mb-0 shadow-sm"
                          >
                            <i className="bi bi-exclamation-circle-fill me-1" />
                            <strong>{L.outstanding}:</strong>{" "}
                            {Number(
                              outstandingByCompany[company.id] ?? 0
                            ).toLocaleString()}{" "}
                            {L.currency}
                            {dueToday ? (
                              <span className="ms-2">{L.dueToday}</span>
                            ) : isOverdue ? (
                              <span className="ms-2">
                                {STR[language].overdueDays(overdueDays)}
                              </span>
                            ) : null}
                          </Alert>
                        </Col>
                      </Row>

                      <div className="d-flex flex-wrap justify-content-end gap-2 mt-3">
                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCompanyCard(company);
                          }}
                        >
                          <i className="bi bi-trash me-1" />{" "}
                          {L.deleteCompanyButton}
                        </Button>

                        {/* ปุ่มสร้าง Invoice */}
                        <OverlayTrigger
                          placement="top"
                          overlay={
                            <Tooltip>
                              {(() => {
                                const hasSME =
                                  !!dataByCompany[company.id]?.header
                                    ?.sme_company_id;
                                if (!hasSME) return L.tipLinkSMEFirst;
                                if (
                                  dataByCompany[company.id]?.header?.invoice_ref
                                )
                                  return STR[language].ivCreatedWithRef(
                                    dataByCompany[company.id]?.header
                                      ?.invoice_ref
                                  );
                                const hasDeposit = Object.values(list).some(
                                  (it) =>
                                    it.payment_type === "ฝากจ่าย" &&
                                    parseFloat(it.amount || 0) > 0
                                );
                                if (!hasDeposit) return L.tipNoDeposit;
                                return L.tipCreateFromDeposit;
                              })()}
                            </Tooltip>
                          }
                        >
                          <span>
                            <Button
                              variant="outline-primary"
                              size="sm"
                              disabled={
                                !!!dataByCompany[company.id]?.header
                                  ?.sme_company_id ||
                                !!dataByCompany[company.id]?.header?.invoice_ref
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCreateInvoice(company);
                              }}
                            >
                              <i className="bi bi-receipt-cutoff me-1" />{" "}
                              {dataByCompany[company.id]?.header?.invoice_ref
                                ? L.created
                                : L.createInvoice}
                            </Button>
                          </span>
                        </OverlayTrigger>

                        {/* ✅ ปุ่ม “รับชำระเงิน” → เปิด ReceiptForm */}
                        <Button
                          variant="outline-success"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            openReceiptForm(company);
                          }}
                        >
                          <i className="bi bi-cash-coin me-1" />{" "}
                          {L.receivePayment}
                        </Button>
                      </div>
                    </Card.Body>
                  </Card>
                </OverlayTrigger>
              </Col>
            );
          })}
      </Row>

      <QuotationSidebar
        show={showSidebar}
        onHide={handleSidebarClose}
        mode={sidebarMode}
        quotationData={sidebarInvoice}
        companyId={
          sidebarCompany?.id ||
          sidebarInvoice?.company_id ||
          sidebarInvoice?.customer_company_id ||
          sidebarInvoice?.sme_company_id
        }
        teamId={localStorage.getItem("team_id") || undefined}
        company={sidebarCompany || {}}
      />

      {/* Modal กรอก/แก้ไข Checklist ต่อบริษัท */}
      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg">
        <Modal.Header closeButton className="bg-primary text-white">
          <div className="w-100">
            <div
              style={{
                whiteSpace: "normal",
                overflowWrap: "break-word",
                wordBreak: "break-word",
                width: "100%",
                fontWeight: "600",
                fontSize: "1.25rem",
                lineHeight: "1.3",
              }}
            >
              🧾 {L.details} {activeCompany?.name}
            </div>

            <div className="mt-2">
              <Row className="g-2 align-items-end">
                <Col md={4}>
                  <Form.Group>
                    <Form.Label className="text-white fw-bold">
                      {L.linkCompanySME}
                    </Form.Label>

                    <CreatableSelect
                      isClearable
                      classNamePrefix="select"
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
                      onChange={(opt) => setSmeSelected(opt)}
                      placeholder={L.searchSMEPlaceholder}
                      menuPortalTarget={
                        typeof document !== "undefined" ? document.body : null
                      }
                      menuPosition="fixed"
                      styles={{
                        control: (base) => ({
                          ...base,
                          minHeight: "30px",
                          height: "30px",
                          fontSize: "0.875rem",
                          borderRadius: "0.25rem",
                          paddingLeft: "6px",
                          paddingRight: "6px",
                          display: "flex",
                          alignItems: "center",
                        }),
                        valueContainer: (base) => ({
                          ...base,
                          padding: "2px 4px",
                        }),
                        input: (base) => ({
                          ...base,
                          margin: 0,
                          padding: 0,
                        }),
                        menuPortal: (base) => ({
                          ...base,
                          zIndex: 9999,
                        }),
                      }}
                    />
                  </Form.Group>
                </Col>

                <Col md="auto" className="d-flex justify-content-end">
                  <Button
                    variant="light"
                    size="sm"
                    className="d-flex align-items-center gap-2 px-2 py-1 rounded-2"
                    style={{
                      height: "30px",
                      width: "220px",
                      whiteSpace: "normal",
                      textAlign: "center",
                      lineHeight: "1.1",
                      justifyContent: "center",
                    }}
                    onClick={handleSaveSmeLink}
                  >
                    <i className="bi bi-link-45deg" />
                    {L.linkCompany}
                  </Button>
                </Col>

                <Col md="auto" className="d-flex justify-content-end">
                  <Button
                    variant="light"
                    size="sm"
                    className="d-flex align-items-center gap-2 px-2 py-1 rounded-2"
                    style={{
                      height: "30px",
                      width: "220px",
                      whiteSpace: "normal",
                      textAlign: "center",
                      lineHeight: "1.1",
                      justifyContent: "center",
                    }}
                    onClick={openChecklistPicker}
                  >
                    <i className="bi bi-plus-square me-1" />
                    {L.selectCreate}
                  </Button>
                </Col>
              </Row>
            </div>
          </div>
        </Modal.Header>

        <Modal.Body
          className="bg-light px-4 pt-3"
          style={{ maxHeight: "70vh", overflowY: "hidden" }}
        >
          <Row>
            <Col
              md={3}
              className="border-end pe-2"
              style={{ overflowY: "auto", maxHeight: "65vh" }}
            >
              <div className="fw-bold mb-2">
                <i className="bi bi-bookmarks me-1" /> {L.selectedItems}
              </div>

              {modalSelectedItems.length === 0 && (
                <Alert variant="secondary" className="py-2 small">
                  {L.noItemsSelected}
                </Alert>
              )}

              {modalSelectedItems.map((code) => (
                <Button
                  key={code}
                  variant="outline-primary"
                  size="sm"
                  className="w-100 mb-2 text-start"
                  onClick={() => {
                    const el = document.getElementById(`checklist-${code}`);
                    if (el)
                      el.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  <i className="bi bi-dot me-1" />
                  {itemMap[code] || code}
                </Button>
              ))}
            </Col>

            <Col md={9} style={{ overflowY: "auto", maxHeight: "65vh" }}>
              {modalSelectedItems.length === 0 && (
                <div
                  className="d-flex flex-column align-items-center justify-content-center text-muted"
                  style={{ minHeight: 240 }}
                >
                  <i
                    className="bi bi-ui-checks-grid"
                    style={{ fontSize: 48 }}
                  />
                  <div className="mt-2">{L.noChecklistSelected}</div>
                  <Button
                    variant="outline-primary"
                    size="sm"
                    className="mt-3"
                    onClick={openChecklistPicker}
                  >
                    <i className="bi bi-plus-square me-1" />{" "}
                    {L.selectCreateChecklist}
                  </Button>
                </div>
              )}

              {activeCompany &&
                modalSelectedItems.map((code) => {
                  const key = `${activeCompany.id}_${code}`;
                  const data = editingForm[key];
                  if (!data) return null;

                  return (
                    <div
                      key={code}
                      id={`checklist-${code}`}
                      className="border rounded-3 p-3 mb-4 bg-white shadow-sm"
                    >
                      <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
                        <h5 className="fw-bold text-primary m-0">
                          <i className="bi bi-card-checklist me-1" />
                          {itemMap[code] || code}
                        </h5>

                        <Button
                          variant="outline-danger"
                          size="sm"
                          onClick={() => handleClearOne(activeCompany.id, code)}
                        >
                          <i className="bi bi-eraser-fill me-1" />{" "}
                          {STR[language].clear}
                        </Button>
                      </div>

                      <Row className="g-3">
                        <Col md={6}>
                          <Form.Label>{L.preparedBy}</Form.Label>
                          <CreatableSelect
                            options={preparedByOptions}
                            value={
                              data.prepared_by
                                ? preparedByOptions.find(
                                    (o) => o.value === data.prepared_by
                                  ) || {
                                    value: data.prepared_by,
                                    label: data.prepared_by,
                                  }
                                : null
                            }
                            onChange={(selected) =>
                              handleEditInputChange(
                                activeCompany.id,
                                code,
                                "prepared_by",
                                selected ? selected.value : ""
                              )
                            }
                            placeholder={L.chooseOrTypeName}
                            classNamePrefix="select"
                            isClearable
                            getOptionValue={(opt) => String(opt?.value ?? "")}
                            getOptionLabel={(opt) => String(opt?.label ?? "")}
                            menuPortalTarget={
                              typeof document !== "undefined"
                                ? document.body
                                : null
                            }
                            menuPosition="fixed"
                            styles={{
                              menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                            }}
                          />
                        </Col>

                        <Col md={6}>
                          <Form.Label>{L.reviewedBy}</Form.Label>
                          <CreatableSelect
                            options={preparedByOptions}
                            value={
                              data.reviewed_by
                                ? preparedByOptions.find(
                                    (o) => o.value === data.reviewed_by
                                  ) || {
                                    value: data.reviewed_by,
                                    label: data.reviewed_by,
                                  }
                                : null
                            }
                            onChange={(selected) =>
                              handleEditInputChange(
                                activeCompany.id,
                                code,
                                "reviewed_by",
                                selected ? selected.value : ""
                              )
                            }
                            placeholder={L.chooseOrTypeName}
                            classNamePrefix="select"
                            isClearable
                            getOptionValue={(opt) => String(opt?.value ?? "")}
                            getOptionLabel={(opt) => String(opt?.label ?? "")}
                            menuPortalTarget={
                              typeof document !== "undefined"
                                ? document.body
                                : null
                            }
                            menuPosition="fixed"
                            styles={{
                              menuPortal: (base) => ({ ...base, zIndex: 9999 }),
                            }}
                          />
                        </Col>

                        <Col md={6}>
                          <Form.Label>{L.preparedDate}</Form.Label>
                          <Form.Control
                            type="date"
                            value={data.prepared_date}
                            onChange={(e) =>
                              handleEditInputChange(
                                activeCompany.id,
                                code,
                                "prepared_date",
                                e.target.value
                              )
                            }
                          />
                        </Col>

                        <Col md={6}>
                          <Form.Label>{L.reviewedDate}</Form.Label>
                          <Form.Control
                            type="date"
                            value={data.reviewed_date}
                            onChange={(e) =>
                              handleEditInputChange(
                                activeCompany.id,
                                code,
                                "reviewed_date",
                                e.target.value
                              )
                            }
                          />
                        </Col>

                        <Col md={6}>
                          <Form.Label>{L.amount}</Form.Label>
                          <Form.Control
                            type="number"
                            step="0.01"
                            min="0"
                            value={data.amount}
                            onChange={(e) =>
                              handleEditInputChange(
                                activeCompany.id,
                                code,
                                "amount",
                                e.target.value
                              )
                            }
                          />
                        </Col>

                        <Col md={6}>
                          <Form.Label>{L.paymentType}</Form.Label>
                          <div
                            className="btn-group w-100"
                            role="group"
                            aria-label={L.paymentType}
                          >
                            {PAYMENT_TYPES.map((type) => (
                              <input
                                key={type}
                                type="button"
                                className={`btn btn-outline-primary ${
                                  data.payment_type === type ? "active" : ""
                                } ${
                                  !data.payment_type && triedSubmit
                                    ? "border-danger"
                                    : ""
                                }`}
                                style={{
                                  width: "calc(100% / 3 - 6px)",
                                  height: "42px",
                                  fontSize: "0.76rem",
                                  whiteSpace: "normal",
                                  textAlign: "center",
                                  lineHeight: "1.05",
                                  padding: "2px",
                                }}
                                value={
                                  STR[language].paymentTypeMap[type] || type
                                }
                                onClick={() =>
                                  handleEditInputChange(
                                    activeCompany.id,
                                    code,
                                    "payment_type",
                                    type
                                  )
                                }
                              />
                            ))}
                          </div>
                        </Col>
                      </Row>
                    </div>
                  );
                })}
            </Col>
          </Row>
        </Modal.Body>

        <Modal.Footer className="bg-white">
          <Button variant="secondary" onClick={() => setShowModal(false)}>
            <i className="bi bi-x-lg me-1" />
            {L.close}
          </Button>

          {/* ปุ่มเคลียร์รายการทั้งหมด */}
          <Button variant="danger" onClick={handleClearSelectedItems}>
            <i className="bi bi-eraser-fill me-1" /> ล้างรายการที่เลือกทั้งหมด
          </Button>

          <Button variant="primary" onClick={handleSaveAll}>
            <i className="bi bi-save me-1" />
            {L.saveAll}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ✅ Modal ใบเสร็จ (แทนที่ modal รับชำระเงินเดิมทั้งหมด) */}
      <Modal
        show={showReceiptModal}
        onHide={() => setShowReceiptModal(false)}
        size="xl"
        centered
      >
        <Modal.Header closeButton>
          <Modal.Title>
            🧾 {L.recordReceiptTitle} — {receiptCompany?.name || "-"}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ReceiptForm
            invoiceId={receiptInvoiceId} // map แล้วจะ preselect
            companyId={receiptCompany?.id || null} // ให้เลือก invoice ได้เมื่อไม่มี invoiceId
            teamId={localStorage.getItem("team_id") || undefined} // ถ้าจำเป็น
            onSuccess={() => {
              fetchAll(); // refresh KPI / badge IV / outstanding
              setShowReceiptModal(false);
            }}
            onClose={() => setShowReceiptModal(false)}
          />
        </Modal.Body>
      </Modal>
    </Container>
  );
}
