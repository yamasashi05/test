import React, { useEffect, useMemo, useState, useRef, memo } from "react";
import axios from "axios";
import { Modal, Button, Form } from "react-bootstrap";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "./AiAnalyzyeExcel.css";
import excelIcon from "./excel.jpg";
import Swal from "sweetalert2";
import FinancialStatementPreview, {
  generateBalanceSheetPDF,
} from "./FinancialStatementPreview";

// ===== CONFIG =====
const API_BASE_URL = `${process.env.REACT_APP_API_URL}/api`;

// สร้าง axios instance แยก (ไม่แก้ defaults global)
const api = axios.create({
  baseURL: API_BASE_URL,
});

const STATUS_ORDER = ["pending", "edited", "rejected", "approved"];



const sheetSummaryText = (sheet) => {
  if (!sheet) return "ไม่พบชีท";
  const name = sheet.sheet_name || "";
  return `"${name}" (sheetId: ${sheet.id}, index: ${sheet.sheet_index ?? "-"})`;
};

// ===== LAST SENT STORAGE (per excel file) =====
const getLastSentKey = (excelFileId) => `last_sent_sheet::file_${excelFileId}`;

const getLastSent = (excelFileId) => {
  try {
    return JSON.parse(
      localStorage.getItem(getLastSentKey(excelFileId)) || "null",
    );
  } catch {
    return null;
  }
};

const setLastSent = (excelFileId, payload) => {
  localStorage.setItem(getLastSentKey(excelFileId), JSON.stringify(payload));
};

const LeadGroupReviewPage = () => {
  const LS_SELECTED_FILE_ID = "excel_selected_file_id";
  const LS_SELECTED_SHEET_ID = "excel_selected_sheet_id";
  const LS_SELECTED_COMPANY_ID = "excel_selected_company_id";

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [groups, setGroups] = useState([]);

  // ===== QUEUE =====
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");
  const [queuePage, setQueuePage] = useState(1);
  const [queueLimit, setQueueLimit] = useState(15);
  const [queueHasMore, setQueueHasMore] = useState(true);
  const [queueTotalPages, setQueueTotalPages] = useState(1);
  const [report, setReport] = useState(null);

  // ===== FILES (excel_files) =====
  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesDeleting, setFilesDeleting] = useState(false);
  const [filesError, setFilesError] = useState("");
  const [selectedFileId, setSelectedFileId] = useState(
    localStorage.getItem(LS_SELECTED_FILE_ID) || "",
  );

  // ===== SHEETS (tabs) =====
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetsError, setSheetsError] = useState("");
  const [sheets, setSheets] = useState([]);
  const [selectedSheet, setSelectedSheet] = useState(null);
  const [activeSheetId, setActiveSheetId] = useState(
    localStorage.getItem(LS_SELECTED_SHEET_ID) || null,
  );

  // 🟢 EFFECT 1: บันทึก selectedFileId ลง localStorage
  useEffect(() => {
    if (selectedFileId) {
      localStorage.setItem(LS_SELECTED_FILE_ID, selectedFileId);
    } else {
      localStorage.removeItem(LS_SELECTED_FILE_ID);
    }
  }, [selectedFileId, LS_SELECTED_FILE_ID]);

  // 🟢 EFFECT 2: บันทึก activeSheetId ลง localStorage
  useEffect(() => {
    if (activeSheetId) {
      localStorage.setItem(LS_SELECTED_SHEET_ID, activeSheetId);
    } else {
      localStorage.removeItem(LS_SELECTED_SHEET_ID);
    }
  }, [activeSheetId, LS_SELECTED_SHEET_ID]);

  // ===== ACTIVE SHEET COLUMNS =====
  const [columnsLoading, setColumnsLoading] = useState(false);
  const [columnsError, setColumnsError] = useState("");
  const [columns, setColumns] = useState([]);

  // ===== ACTIVE SHEET ROWS (pagination + limit) =====
  const [sheetRows, setSheetRows] = useState([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [rowsError, setRowsError] = useState("");
  const [page, setPage] = useState(1);
  const [rowsLimit, setRowsLimit] = useState(50);
  const [rowsHasMore, setRowsHasMore] = useState(true);

  const token = localStorage.getItem("token");

  const canShowSheets = Boolean(selectedFileId);

  const [sendingSheet, setSendingSheet] = useState(false);

  const [successOverlay, setSuccessOverlay] = useState(null);

  const fileInputRef = useRef(null);
  const leadFileInputRef = useRef(null);

  const [loadingMinimized, setLoadingMinimized] = useState(false);

  const minimizedDuringWorkRef = useRef(false);

  // ===== QUEUE COLLAPSE =====
  const [queueCollapsed, setQueueCollapsed] = useState(false);

  // ===== EDIT STATE (QUEUE) =====
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    suggested_group_id: "",
    suggested_group_code: "",
    suggested_group_name: "",
    review_note: "",
  });

  // ===== EDIT STATE (SHEET GRID) =====
  const [editingCell, setEditingCell] = useState(null);
  const [cellDraft, setCellDraft] = useState("");
  const [dirtyCells, setDirtyCells] = useState({});

  // ===== EDIT SHEET + COLUMNS UI =====
  const [showSheetEditor, setShowSheetEditor] = useState(false);
  const [sheetNameDraft, setSheetNameDraft] = useState("");
  const [renamingSheet, setRenamingSheet] = useState(false);

  const [newColName, setNewColName] = useState("");
  const [newColType, setNewColType] = useState("");
  const [addingCol, setAddingCol] = useState(false);

  const [renameColId, setRenameColId] = useState("");
  const [renameColNewName, setRenameColNewName] = useState("");
  const [renameColType, setRenameColType] = useState("");
  const [renamingCol, setRenamingCol] = useState(false);

  const [deleteColId, setDeleteColId] = useState("");
  const [deletingCol, setDeletingCol] = useState(false);

  const [creatingSheet, setCreatingSheet] = useState(false);
  const [deletingSheet, setDeletingSheet] = useState(false);
  const [deletingAllSheets, setDeletingAllSheets] = useState(false);

  const [queueEnabled, setQueueEnabled] = useState(false);
  // ✅ queue summary: ใช้ lock ปุ่ม generate ถ้ายัง review ไม่ครบ
  const [queueSummary, setQueueSummary] = useState({ pending: 0, edited: 0, rejected: 0, approved: 0, correct: 0, total: 0, can_generate: false });

  const [sheetCollapsed, setSheetCollapsed] = useState(false);

  const [showCoverModal, setShowCoverModal] = useState(false);

  // ===== ADJ (dropdown accounts from Input sheet) =====
  /*const [adjAccounts, setAdjAccounts] = useState([]);
  const [adjAccountsLoading, setAdjAccountsLoading] = useState(false);
  const [adjAccountsError, setAdjAccountsError] = useState("");
  const [adjAccountSearch, setAdjAccountSearch] = useState("");
  const [selectedAdjAccount, setSelectedAdjAccount] = useState(null);*/

  const [companies, setCompanies] = useState([]);
  const [companiesLoading, setCompaniesLoading] = useState(false);
  const [selectedCompanyId, setSelectedCompanyId] = useState(
    localStorage.getItem(LS_SELECTED_COMPANY_ID) || "",
  );

  // (ใส่ไว้บริเวณที่มี useState อื่นๆ)
  const [showMultiNoteModal, setShowMultiNoteModal] = useState(false);

  // ===== FINANCIAL NOTES MANAGER =====
  const [showNotesManagerModal, setShowNotesManagerModal] = useState(false);
  // ✅ FIX: ดึงปีจาก documentCover state แทน hardcode
  const [documentCoverYear, setDocumentCoverYear] = useState(null);

  // ===== FINANCIAL DASHBOARD PANEL =====
  const [showFinancialDashboard, setShowFinancialDashboard] = useState(false);
  const [financialPayload, setFinancialPayload] = useState(null);
  const [financialPayloadLoading, setFinancialPayloadLoading] = useState(false);
  const currentFinancialYear = documentCoverYear || new Date().getFullYear() + 543;

// ==========================================
  // ฟังก์ชันใหม่: ส่งข้อมูลเข้า n8n (Webhook) พร้อม Sum Lead Data
  // ==========================================
  const handleSendToN8nNotes = async (selectedNotes) => {
    // 1. ตรวจสอบข้อมูลเบื้องต้น
    if (!selectedFileId || !activeSheetId) {
      return Swal.fire("แจ้งเตือน", "กรุณาเลือกไฟล์และชีทก่อน", "warning");
    }

    try {
      setRowsLoading(true); // แสดงสถานะ Loading

      // 2. เตรียม Token และ User Data
      const tokenNow = localStorage.getItem("token");
      const last = getLastSent(selectedFileId); // ข้อมูลการส่งครั้งล่าสุด (ถ้ามี)

      // 3. ดึงไฟล์ Excel ปัจจุบันออกมาเป็น Blob (เพื่อส่งไป n8n)
      // (เรียกใช้ fetchFileAsBlob ที่มีอยู่แล้วในโค้ดเดิม)
      const blob = await fetchFileAsBlob(selectedFileId);
      const filename = selectedFile?.original_name || `export_${selectedFileId}.xlsx`;
      
      const realFile = new File([blob], filename, {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      // 4. สร้าง FormData ตามที่คุณต้องการ
      const n8nForm = new FormData();
      n8nForm.append("userId", String(userId));
      n8nForm.append("excel_file_id", String(selectedFileId));
      n8nForm.append("excel_sheet_id", String(activeSheetId));
      n8nForm.append("company_id", String(selectedCompanyId));
      n8nForm.append("file", realFile); // ไฟล์ Excel
      n8nForm.append("sheet_name", activeSheet?.sheet_name || "");
      n8nForm.append("last_sent", JSON.stringify(last || null));
      n8nForm.append("token", tokenNow);

      // 🟢 เพิ่ม: ส่งข้อมูล Config ที่เลือกจาก Modal ไปด้วย
      n8nForm.append("selected_notes_config", JSON.stringify(selectedNotes));

      // 🟢 เพิ่ม: ส่งข้อมูล Sum Lead ทั้งหมด (sheetRows ปัจจุบัน) ไปด้วย
      n8nForm.append("sum_lead_rows", JSON.stringify(sheetRows));


      // 5. ยิงผ่าน Backend Proxy แทนการยิงตรงไป n8n
      //    เหตุผล: Browser ถูกบล็อกโดย CORS เมื่อยิงตรงไป localhost:5678
      //    Backend (Express) จะส่งต่อ (proxy) ไปให้ n8n อีกที
 const resp = await fetch(`${API_BASE_URL}/n8n/note-balancesheet`, {
  method: "POST",
  body: n8nForm,
  headers: {
    "Authorization": `Bearer ${tokenNow}`, // ✅ เพิ่มตรงนี้
    "x-user-id": String(userId),
  }
});

      if (!resp.ok) {
         throw new Error(`N8N Error: ${resp.status} ${resp.statusText}`);
      }

      // 6. สำเร็จ
      Swal.fire("สำเร็จ!", "ส่งข้อมูลไปยัง Note Balance Sheet Webhook เรียบร้อยแล้ว", "success");
      setShowMultiNoteModal(false); // ปิด Modal

    } catch (err) {
      console.error("Error sending to n8n:", err);
      Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถส่งข้อมูลไปยัง n8n ได้", "error");
    } finally {
      setRowsLoading(false);
    }
  };


  // ==========================================
// Modal สำหรับเลือกเพิ่มหมายเหตุหลายรายการจาก Sum Lead (ดึงทุกคอลัมน์)
// ==========================================
const AddMultipleNotesModal = ({ open, onClose, sumLeadRows, onSubmit, loading }) => {
  const [selectedItems, setSelectedItems] = useState(new Set());
  const [itemsList, setItemsList] = useState([]);

  // ดึงข้อมูลและตัดตัวซ้ำเมื่อ Modal เปิดขึ้นมา
  useEffect(() => {
    if (!open) return;

    const extracted = sumLeadRows.map(r => {
      let obj = {};
      try {
        obj = typeof r.row_data === "string" ? JSON.parse(r.row_data) : r.row_data || {};
      } catch (e) {}

      const groupCodeKey = Object.keys(obj).find(k => k.toUpperCase().includes("GROUP") && !k.toUpperCase().includes("NAME"));
      const groupNameKey = Object.keys(obj).find(k => k.toUpperCase().includes("GROUP NAME"));

      return {
        code: obj[groupCodeKey]?.toString().trim() || "",
        name: obj[groupNameKey]?.toString().trim() || "ไม่ระบุชื่อบัญชี",
        // ✅ เก็บข้อมูลของทุกคอลัมน์ในแถวนี้เอาไว้ทั้งหมด
        raw_data: obj 
      };
    }).filter(item => item.code !== ""); // กรองเอาเฉพาะที่มี Code

    // ลบรายการที่ Code ซ้ำกันออก
    const uniqueItems = [];
    const seen = new Set();
    for (const item of extracted) {
      if (!seen.has(item.code)) {
        seen.add(item.code);
        uniqueItems.push(item);
      }
    }

    setItemsList(uniqueItems);
    // ค่าเริ่มต้น ให้ติ๊กเลือกทั้งหมด
    setSelectedItems(new Set(uniqueItems.map(it => it.code)));
  }, [open, sumLeadRows]);

  if (!open) return null;

  const handleToggle = (code) => {
    const next = new Set(selectedItems);
    if (next.has(code)) next.delete(code);
    else next.add(code);
    setSelectedItems(next);
  };

  const handleToggleAll = () => {
    if (selectedItems.size === itemsList.length) {
      setSelectedItems(new Set()); // เอาออกหมด
    } else {
      setSelectedItems(new Set(itemsList.map(it => it.code))); // เลือกหมด
    }
  };

  const handleSubmit = () => {
    // กรองเฉพาะอันที่ถูกเลือก ส่งกลับไปให้ function หลัก
    const result = itemsList
      .filter(item => selectedItems.has(item.code))
      .map(item => {
        const raw = item.raw_data || {};
        
        // ฟังก์ชันช่วยหาค่าจาก Key โดยไม่สนตัวพิมพ์เล็ก/ใหญ่ และการเว้นวรรค
        const getVal = (searchKey) => {
          const foundKey = Object.keys(raw).find(
            k => k.toUpperCase().replace(/\s+/g, '') === searchKey.toUpperCase().replace(/\s+/g, '')
          );
          return foundKey && raw[foundKey] !== undefined && raw[foundKey] !== null ? raw[foundKey] : 0;
        };

        // จัดเรียงและกำหนดชื่อ Key ให้เป๊ะตามที่ต้องการ
        return {
          "Group": item.code,
          "Group Name": item.name,
          "Sum of YP2": getVal("SUMOFYP2"),
          "Sum of YP1": getVal("SUMOFYP1"),
          "Sum of PY": getVal("SUMOFPY"),
          "Sum of ADJ": getVal("SUMOFADJ"),
          "Sum of PY(Final)": getVal("SUMOFPY(FINAL)")
        };
      });
    
    onSubmit(result);
  };

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 100000,
      display: "flex", alignItems: "center", justifyContent: "center", padding: 16
    }}>
      <div style={{
        width: "min(500px, 96vw)", maxHeight: "85vh", background: "#fff",
        borderRadius: 14, display: "flex", flexDirection: "column",
        boxShadow: "0 20px 60px rgba(0,0,0,0.18)"
      }}>
        {/* Header */}
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #eee", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
            <span>📝</span> เลือกหมวดบัญชีเพื่อสร้างหมายเหตุ
          </div>
          <button onClick={onClose} style={{ border: "none", background: "transparent", fontSize: 20, cursor: "pointer", color: "#6b7280" }}>✕</button>
        </div>

        {/* Body (Scrollable List) */}
        <div style={{ padding: "16px 20px", flex: 1, overflowY: "auto" }}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontWeight: 700, color: "#10b981" }}>
              <input 
                type="checkbox" 
                checked={selectedItems.size === itemsList.length && itemsList.length > 0} 
                onChange={handleToggleAll} 
                style={{ width: 18, height: 18, cursor: "pointer" }}
              />
              เลือกทั้งหมด ({selectedItems.size}/{itemsList.length})
            </label>
          </div>
          
          <hr style={{ border: "none", borderTop: "1px dashed #e5e7eb", margin: "0 0 16px 0" }} />

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {itemsList.map((item, idx) => (
              <label key={idx} style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
                <input 
                  type="checkbox" 
                  checked={selectedItems.has(item.code)}
                  onChange={() => handleToggle(item.code)}
                  style={{ width: 18, height: 18, cursor: "pointer", marginTop: 2 }}
                />
                <div style={{ fontSize: 14 }}>
                  <span style={{ fontWeight: 600, color: "#2563eb", display: "inline-block", width: 40 }}>{item.code}</span>
                  <span style={{ color: "#374151" }}>{item.name}</span>
                </div>
              </label>
            ))}
            {itemsList.length === 0 && (
              <div style={{ textAlign: "center", color: "#6b7280", padding: 20 }}>ไม่พบข้อมูลหมวดบัญชีในชีทนี้</div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: "16px 20px", borderTop: "1px solid #eee", display: "flex", justifyContent: "flex-end", gap: 10, background: "#f9fafb", borderRadius: "0 0 14px 14px" }}>
          <button onClick={onClose} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer", fontWeight: 600, color: "#374151" }}>ยกเลิก</button>
          <button 
            onClick={handleSubmit} 
            disabled={loading || selectedItems.size === 0}
            style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontWeight: 600 }}
          >
            {loading ? "กำลังส่งข้อมูล..." : `บันทึกหมายเหตุ (${selectedItems.size} ข้อ)`}
          </button>
        </div>
      </div>
    </div>
  );
};

const DocumentCoverModal = ({ open, onClose, fileId, getAuthHeader, api }) => {
  const [loading, setLoading] = useState(false);
  const [smeCompanies, setSmeCompanies] = useState([]);
  
  const [formData, setFormData] = useState({
    sme_company_id: "",
    financial_year: "2569",
    auditor_name: "",
    auditor_license: "",
    report_date: ""
  });

  // โหลดรายชื่อ SME Company และข้อมูลที่เคยบันทึกไว้
  useEffect(() => {
    if (!open || !fileId) return;
    
    const fetchData = async () => {
      try {
        setLoading(true);
        // 1. โหลดรายชื่อบริษัทเรา
        const smeRes = await api.get("/sme_company", { headers: getAuthHeader() });
        setSmeCompanies(smeRes.data || []);

        // 2. โหลดข้อมูล Setting ของไฟล์นี้ (ถ้ามี)
        const configRes = await api.get(`/document-cover/${fileId}`, { headers: getAuthHeader() });
        if (configRes.data && configRes.data.data) {
          setFormData(configRes.data.data);
        } else {
          // ถ้าไม่มี ให้เคลียร์ฟอร์ม
          setFormData({
            sme_company_id: "",
            financial_year: "2567",
            auditor_name: "",
            auditor_license: "",
            report_date: new Date().toISOString().split('T')[0] // วันที่ปัจจุบัน
          });
        }
      } catch (err) {
        console.error("Fetch cover config error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [open, fileId]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (!formData.sme_company_id) {
      return Swal.fire("แจ้งเตือน", "กรุณาเลือกบริษัทสำนักงานบัญชี", "warning");
    }

    try {
      setLoading(true);
      // ✅ FIX B10: sme_company_id ในฟอร์มนี้คือ "บริษัทสำนักงานบัญชีเรา" (auditor firm)
      // document_cover.auditor_company_name เป็น free text ไม่ใช่ FK
      // ดังนั้นต้อง map ชื่อบริษัทจาก smeCompanies list แล้วส่งเป็น auditor_company_name
      const selectedAuditorSme = smeCompanies.find(
        (c) => String(c.id) === String(formData.sme_company_id)
      );
      const payload = {
        sme_company_id:       null, // customer company ไม่ได้ set ที่นี่
        financial_year:       formData.financial_year,
        auditor_name:         formData.auditor_name,
        auditor_license:      formData.auditor_license,
        auditor_company_name: selectedAuditorSme?.company_name || "",
        auditor_address:      selectedAuditorSme?.address || "",
        report_date:          formData.report_date,
      };
      await api.post(`/document-cover/${fileId}`, payload, { headers: getAuthHeader() });
      Swal.fire("สำเร็จ", "บันทึกข้อมูลหน้าปกรายงานแล้ว", "success");
      onClose();
    } catch (err) {
      console.error(err);
      Swal.fire("ผิดพลาด", "ไม่สามารถบันทึกข้อมูลได้", "error");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  // หาข้อมูลบริษัทที่เลือกเพื่อแสดง Preview
  const selectedSme = smeCompanies.find(c => String(c.id) === String(formData.sme_company_id));

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 100000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ width: "min(700px, 96vw)", background: "#fff", borderRadius: 14, display: "flex", flexDirection: "column", boxShadow: "0 20px 60px rgba(0,0,0,0.18)", overflow: "hidden" }}>
        
        {/* Header */}
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #eee", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f8fafc" }}>
          <div style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
            <span>📑</span> ตั้งค่าหน้าปกรายงานและผู้สอบบัญชี
          </div>
          <button onClick={onClose} style={{ border: "none", background: "transparent", fontSize: 20, cursor: "pointer", color: "#6b7280" }}>✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: "20px", flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 20 }}>
          
          {/* ส่วนเลือกบริษัทเรา (SME Company) */}
          <div>
            <label style={{ display: "block", fontSize: 14, fontWeight: 700, marginBottom: 8 }}>🏢 เลือกบริษัทสำนักงานบัญชี (Header)</label>
            <select 
              name="sme_company_id" 
              value={formData.sme_company_id} 
              onChange={handleChange}
              style={{ width: "100%", padding: "10px", borderRadius: 8, border: "1px solid #d1d5db", outline: "none" }}
            >
              <option value="">-- กรุณาเลือกบริษัท --</option>
              {smeCompanies.map(c => (
                <option key={c.id} value={c.id}>{c.company_name}</option>
              ))}
            </select>
          </div>

          {/* Preview Header เหมือนในรูป PDF */}
          {selectedSme && (
            <div style={{ padding: "16px", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, display: "flex", gap: 16, alignItems: "center" }}>
              {/* รูปโลโก้ (จำลอง) */}
              <div style={{ width: 70, height: 70, borderRadius: "50%", background: "#ef4444", border: "4px solid #1e3a8a", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontSize: 30 }}>
                ⚖️
              </div>
              <div style={{ fontFamily: "'Sarabun', sans-serif", color: "#334155" }}>
                <div style={{ fontSize: 18, fontWeight: "bold", color: "#000" }}>{selectedSme.company_name}</div>
                <div style={{ fontSize: 14 }}>{selectedSme.address}</div>
                <div style={{ fontSize: 14 }}>โทร. {selectedSme.tel || '-'} Email: {selectedSme.email || '-'}</div>
              </div>
            </div>
          )}

          {/* ส่วนข้อมูลผู้สอบบัญชี */}
          <div style={{ background: "#f1f5f9", padding: 16, borderRadius: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, color: "#0f172a" }}>✍️ ข้อมูลผู้สอบบัญชี (สำหรับหน้า 2-4)</div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>ปีงบการเงิน</label>
                <input name="financial_year" value={formData.financial_year} onChange={handleChange} style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1" }} />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>วันที่ออกรายงาน</label>
                <input type="date" name="report_date" value={formData.report_date} onChange={handleChange} style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1" }} />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>ชื่อผู้สอบบัญชีรับอนุญาต (เช่น นางสาวนพมาศ สหเกียรติมนตรี)</label>
                <input name="auditor_name" value={formData.auditor_name} onChange={handleChange} style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1" }} />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>เลขทะเบียน (เช่น เลขทะเบียน 6399)</label>
                <input name="auditor_license" value={formData.auditor_license} onChange={handleChange} style={{ width: "100%", padding: "8px", borderRadius: 6, border: "1px solid #cbd5e1" }} />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: "16px 20px", borderTop: "1px solid #eee", display: "flex", justifyContent: "flex-end", gap: 10, background: "#f8fafc" }}>
          <button onClick={onClose} style={{ padding: "8px 16px", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer", fontWeight: 600 }}>ยกเลิก</button>
          <button 
            onClick={handleSave} 
            disabled={loading}
            style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontWeight: 600 }}
          >
            {loading ? "กำลังบันทึก..." : "💾 บันทึกการตั้งค่า"}
          </button>
        </div>

      </div>
    </div>
  );
};
// ==========================================
// Modal สำหรับจัดการและแก้ไขหมายเหตุประกอบงบ
// ==========================================
const FinancialNotesManagerModal = ({ open, onClose, companyId, fileId, year, getAuthHeader, api }) => {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // State สำหรับการแก้ไข
  const [editingNote, setEditingNote] = useState(null);
  const [saveLoading, setSaveLoading] = useState(false);

  useEffect(() => {
    if (open && companyId && fileId && year) {
      fetchNotes();
    } else {
      setNotes([]);
      setEditingNote(null);
      setError("");
    }
  }, [open, companyId, fileId, year]);

  const fetchNotes = async () => {
    try {
      setLoading(true);
      setError("");
      // ✅ FIX B6a: route จริงคือ /api/fin-notes/:fileId (mount ใน index.js)
      // ไม่ใช่ /note-config/:companyId/:year/:fileId ซึ่งไม่มีใน backend
      // response format คือ apiOk: {ok: true, data: [...notes]}
      const res = await api.get(`/fin-notes/${fileId}`, {
        headers: getAuthHeader(),
      });
      if (res.data?.ok) {
        setNotes(res.data.data || []);
      } else if (Array.isArray(res.data)) {
        setNotes(res.data);
      } else {
        setNotes([]);
      }
    } catch (err) {
      console.error("Fetch notes error:", err);
      setError(err.response?.data?.error || err.response?.data?.message || "ไม่สามารถโหลดข้อมูลหมายเหตุได้ (อาจยังไม่มีการสร้างหมายเหตุ)");
    } finally {
      setLoading(false);
    }
  };

  const handleEditClick = (note) => {
    // แปลงข้อมูลจาก DB ให้เป็น Object ทันที
    let parsedHeaders = [];
    let parsedRows = [];
    try { parsedHeaders = typeof note.table_headers === 'string' ? JSON.parse(note.table_headers || "[]") : (note.table_headers || []); } catch(e){}
    try { parsedRows = typeof note.table_rows === 'string' ? JSON.parse(note.table_rows || "[]") : (note.table_rows || []); } catch(e){}

    setEditingNote({ 
      ...note,
      table_headers: parsedHeaders,
      table_rows: parsedRows
    });
  };

  const handleCancelEdit = () => {
    setEditingNote(null);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setEditingNote((prev) => ({ ...prev, [name]: value }));
  };

  // --- ฟังก์ชันสำหรับจัดการตาราง (CRUD Headers & Rows) ---

  const handleHeaderChange = (index, value) => {
    const newHeaders = [...(editingNote.table_headers || [])];
    newHeaders[index] = value;
    setEditingNote({ ...editingNote, table_headers: newHeaders });
  };

  const addHeader = () => {
    const currentHeaders = editingNote.table_headers || [];
    setEditingNote({ ...editingNote, table_headers: [...currentHeaders, `คอลัมน์ ${currentHeaders.length + 1}`] });
  };

  const removeHeader = (index) => {
    const newHeaders = (editingNote.table_headers || []).filter((_, i) => i !== index);
    const newRows = (editingNote.table_rows || []).map(row => {
      const newValues = [...(row.values || [])];
      if (index > 0) newValues.splice(index - 1, 1);
      return { ...row, values: newValues };
    });
    setEditingNote({ ...editingNote, table_headers: newHeaders, table_rows: newRows });
  };

  const handleRowChange = (rowIndex, field, value, valIndex = null) => {
    const newRows = [...(editingNote.table_rows || [])];
    if (field === 'label') newRows[rowIndex].label = value;
    if (field === 'is_total_row') newRows[rowIndex].is_total_row = value;
    if (field === 'value') {
      const newVals = [...(newRows[rowIndex].values || [])];
      newVals[valIndex] = value === '' ? null : Number(value);
      newRows[rowIndex].values = newVals;
    }
    setEditingNote({ ...editingNote, table_rows: newRows });
  };

  const addRow = () => {
    const valCount = Math.max(0, (editingNote.table_headers?.length || 1) - 1);
    const newRows = [...(editingNote.table_rows || []), { label: '', values: Array(valCount).fill(null), is_total_row: false }];
    setEditingNote({ ...editingNote, table_rows: newRows });
  };

  const removeRow = (rowIndex) => {
    const newRows = (editingNote.table_rows || []).filter((_, i) => i !== rowIndex);
    setEditingNote({ ...editingNote, table_rows: newRows });
  };

  const moveRow = (index, direction) => {
    const newRows = [...(editingNote.table_rows || [])];
    if (index + direction < 0 || index + direction >= newRows.length) return;
    const temp = newRows[index];
    newRows[index] = newRows[index + direction];
    newRows[index + direction] = temp;
    setEditingNote({ ...editingNote, table_rows: newRows });
  };

  // --------------------------------------------------------

  const handleSave = async () => {
    try {
      setSaveLoading(true);
      // ✅ FIX B6b: route จริงคือ PUT /api/fin-notes/:fileId/:noteId
      // excelNote.js validateBody() ต้องการ mapped_group_code ด้วย (required)
      await api.put(
        `/fin-notes/${fileId}/${editingNote.id}`,
        {
          mapped_group_code: editingNote.mapped_group_code || editingNote.mapped_group_code,
          note_title:        editingNote.note_title,
          note_type:         editingNote.note_type,
          description_top:   editingNote.description_top,
          description_bottom: editingNote.description_bottom,
          table_headers:     editingNote.table_headers,
          table_rows:        editingNote.table_rows,
        },
        { headers: getAuthHeader() }
      );

      Swal.fire("สำเร็จ!", "บันทึกการแก้ไขหมายเหตุเรียบร้อยแล้ว", "success");
      setEditingNote(null);
      fetchNotes(); 
    } catch (err) {
      console.error("Save note error:", err);
      Swal.fire("เกิดข้อผิดพลาด", err.response?.data?.message || "บันทึกข้อมูลไม่สำเร็จ", "error");
    } finally {
      setSaveLoading(false);
    }
  };

  const formatAccountingNumber = (num) => {
    if (num === null || num === undefined || num === '') return ''; 
    const n = Number(num);
    if (isNaN(n)) return num;
    if (n === 0) return '-';
    return n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const renderNotePreview = (note) => {
    let headers = note.table_headers || [];
    let rows = note.table_rows || [];
    if (typeof headers === 'string') { try { headers = JSON.parse(headers); } catch {} }
    if (typeof rows === 'string') { try { rows = JSON.parse(rows); } catch {} }

    return (
      <div style={{ 
        padding: "24px 32px", 
        background: "#fff", 
        border: "1px solid #e5e7eb", 
        boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)",
        fontFamily: "'Sarabun', 'TH Sarabun New', sans-serif", 
        color: "#000",
        marginBottom: 20
      }}>
        <div style={{ fontSize: "16px", fontWeight: "bold", marginBottom: "12px", display: "flex", gap: "8px" }}>
          {/* แสดง note_number จากฐานข้อมูลโดยตรง */}
          <span>{note.note_number}.</span>
          <span>{note.note_title}</span>
        </div>

        {note.description_top && (
          <div style={{ marginBottom: "12px", textIndent: "40px", fontSize: "15px", whiteSpace: "pre-line", lineHeight: "1.6" }}>
            {note.description_top}
          </div>
        )}

        {(note.note_type === 'STANDARD_TABLE' || note.note_type === 'COMPLEX_TABLE') && headers.length > 0 && (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px", marginTop: "16px", marginBottom: "16px" }}>
            <thead>
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} style={{ 
                    borderTop: "1.5px solid #000", 
                    borderBottom: "1.5px solid #000", 
                    padding: "8px", 
                    textAlign: idx === 0 ? "left" : "right",
                    fontWeight: "normal"
                  }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, rIdx) => {
                const isLastTotal = r.is_total_row && rIdx === rows.length - 1;
                return (
                  <tr key={rIdx}>
                    <td style={{ 
                      padding: "6px 8px", 
                      whiteSpace: "pre-wrap", 
                      fontWeight: r.is_total_row ? "bold" : "normal"
                    }}>
                      {r.label}
                    </td>
                    {(r.values || []).map((val, vIdx) => (
                      <td key={vIdx} style={{ 
                        padding: "6px 8px", 
                        textAlign: "right",
                        fontWeight: r.is_total_row ? "bold" : "normal",
                        borderTop: r.is_total_row ? "1px solid #000" : "none",
                        borderBottom: isLastTotal ? "3px double #000" : (r.is_total_row ? "1px solid #000" : "none")
                      }}>
                        {formatAccountingNumber(val)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {note.description_bottom && (
          <div style={{ marginTop: "12px", textIndent: "40px", fontSize: "15px", whiteSpace: "pre-line", lineHeight: "1.6" }}>
            {note.description_bottom}
          </div>
        )}
      </div>
    );
  };

  if (!open) return null;

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100000,
      display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      backdropFilter: "blur(4px)"
    }}>
      <div style={{
        width: "min(1200px, 98vw)", height: "92vh", background: "#f3f4f6",
        borderRadius: 14, display: "flex", flexDirection: "column",
        boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)", overflow: "hidden"
      }}>
        {/* Header */}
        <div style={{ padding: "16px 24px", borderBottom: "1px solid #e5e7eb", display: "flex", justifyContent: "space-between", alignItems: "center", background: "#fff" }}>
          <div style={{ fontSize: 18, fontWeight: 700, display: "flex", alignItems: "center", gap: 10, color: "#111827" }}>
            <span style={{ background: "#f3f4f6", padding: "6px 10px", borderRadius: 8 }}>📄</span> 
            แสดงและจัดการหมายเหตุประกอบงบการเงิน
          </div>
          <button onClick={onClose} style={{ border: "none", background: "transparent", fontSize: 24, cursor: "pointer", color: "#9ca3af" }}>✕</button>
        </div>

        {/* Body */}
        <div style={{ padding: "24px", flex: 1, overflowY: "auto" }}>
          {error && !editingNote && (
            <div style={{ padding: 16, background: "#fee2e2", color: "#b91c1c", borderRadius: 8, marginBottom: 20 }}>{error}</div>
          )}

          {loading ? (
            <div style={{ textAlign: "center", padding: 60, color: "#6b7280", fontSize: 16 }}>กำลังโหลดข้อมูลหมายเหตุ...</div>
          ) : editingNote ? (
            /* --- ฟอร์มแก้ไข --- */
            <div style={{ background: "#fff", padding: 24, borderRadius: 12, border: "1px solid #e5e7eb", boxShadow: "0 1px 3px rgba(0,0,0,0.1)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <h3 style={{ margin: 0, color: "#1f2937", fontSize: 18 }}>✏️ แก้ไขหมายเหตุข้อ {editingNote.note_number}</h3>
                <span style={{ fontSize: 12, background: "#e0e7ff", color: "#4338ca", padding: "4px 8px", borderRadius: 6, fontWeight: 600 }}>{editingNote.mapped_group_code}</span>
              </div>
              
              <div style={{ display: "grid", gap: 16, marginBottom: 24 }}>
                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>ชื่อหมายเหตุ (Note Title)</label>
                    <input name="note_title" value={editingNote.note_title || ""} onChange={handleChange} style={{ width: "100%", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 6, outline: "none" }} />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>รูปแบบ (Note Type)</label>
                    <select name="note_type" value={editingNote.note_type || ""} onChange={handleChange} style={{ width: "100%", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 6, outline: "none", background: "#fff" }}>
                      <option value="TEXT_ONLY">ข้อความอธิบาย (TEXT_ONLY)</option>
                      <option value="STANDARD_TABLE">ตารางมาตรฐาน (STANDARD_TABLE)</option>
                      <option value="COMPLEX_TABLE">ตารางซับซ้อน (COMPLEX_TABLE)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>คำอธิบายส่วนบน (Description Top)</label>
                  <textarea name="description_top" value={editingNote.description_top || ""} onChange={handleChange} rows={2} style={{ width: "100%", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 6, resize: "vertical", outline: "none", fontFamily: "inherit" }} />
                </div>

                {/* --- UI จัดการตาราง (ใหม่) --- */}
                {(editingNote.note_type === 'STANDARD_TABLE' || editingNote.note_type === 'COMPLEX_TABLE') && (
                  <div style={{ background: "#f8fafc", padding: "16px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ marginBottom: "16px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <label style={{ fontSize: 14, fontWeight: 700, color: "#0f172a" }}>🛠️ จัดการโครงสร้างตาราง</label>
                      </div>
                      
                      {/* จัดการคอลัมน์ */}
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "16px", alignItems: "center" }}>
                        <span style={{ fontSize: 13, color: "#64748b", fontWeight: 600, marginRight: 8 }}>หัวคอลัมน์:</span>
                        {(editingNote.table_headers || []).map((header, idx) => (
                          <div key={idx} style={{ display: "flex", alignItems: "center", background: "#fff", border: "1px solid #cbd5e1", borderRadius: "6px", overflow: "hidden" }}>
                            <input 
                              value={header} 
                              onChange={(e) => handleHeaderChange(idx, e.target.value)} 
                              style={{ width: "100px", border: "none", padding: "6px 10px", fontSize: 13, outline: "none" }}
                              placeholder={`คอลัมน์ ${idx+1}`}
                            />
                            <button onClick={() => removeHeader(idx)} title="ลบคอลัมน์" style={{ background: "#fee2e2", color: "#ef4444", border: "none", borderLeft: "1px solid #cbd5e1", padding: "6px 10px", cursor: "pointer", fontSize: 13 }}>✕</button>
                          </div>
                        ))}
                        <button onClick={addHeader} style={{ background: "#e2e8f0", border: "none", padding: "6px 12px", borderRadius: "6px", cursor: "pointer", fontSize: 13, fontWeight: 600, color: "#334155" }}>+ เพิ่มคอลัมน์</button>
                      </div>

                      {/* จัดการแถว (Data Grid) */}
                      <div style={{ overflowX: "auto", border: "1px solid #cbd5e1", borderRadius: "8px", background: "#fff" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                          <thead>
                            <tr style={{ background: "#f1f5f9", borderBottom: "1px solid #cbd5e1" }}>
                              <th style={{ padding: "10px", textAlign: "center", width: "40px", color: "#64748b" }}>จัดเรียง</th>
                              <th style={{ padding: "10px", textAlign: "left", color: "#334155" }}>{editingNote.table_headers?.[0] || 'รายการ'} (Label)</th>
                              {(editingNote.table_headers || []).slice(1).map((h, i) => (
                                <th key={i} style={{ padding: "10px", textAlign: "right", color: "#334155" }}>{h || `ค่าที่ ${i+1}`}</th>
                              ))}
                              <th style={{ padding: "10px", textAlign: "center", width: "80px", color: "#334155" }}>ยอดรวม?</th>
                              <th style={{ padding: "10px", textAlign: "center", width: "60px" }}>ลบ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(editingNote.table_rows || []).map((row, rIdx) => (
                              <tr key={rIdx} style={{ borderBottom: "1px solid #e2e8f0", background: row.is_total_row ? "#f8fafc" : "#fff" }}>
                                {/* ปุ่มเลื่อนแถว */}
                                <td style={{ padding: "8px", textAlign: "center" }}>
                                  <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                    <button onClick={() => moveRow(rIdx, -1)} disabled={rIdx === 0} style={{ background: "transparent", border: "none", cursor: rIdx === 0 ? "default" : "pointer", color: rIdx === 0 ? "#cbd5e1" : "#64748b", fontSize: 10 }}>▲</button>
                                    <button onClick={() => moveRow(rIdx, 1)} disabled={rIdx === (editingNote.table_rows.length - 1)} style={{ background: "transparent", border: "none", cursor: rIdx === (editingNote.table_rows.length - 1) ? "default" : "pointer", color: rIdx === (editingNote.table_rows.length - 1) ? "#cbd5e1" : "#64748b", fontSize: 10 }}>▼</button>
                                  </div>
                                </td>
                                {/* Label */}
                                <td style={{ padding: "8px" }}>
                                  <input 
                                    value={row.label} 
                                    onChange={(e) => handleRowChange(rIdx, 'label', e.target.value)}
                                    placeholder="ชื่อรายการ"
                                    style={{ width: "100%", padding: "6px 8px", border: "1px solid #cbd5e1", borderRadius: "4px", outline: "none", fontWeight: row.is_total_row ? "bold" : "normal" }}
                                  />
                                </td>
                                {/* Values */}
                                {(editingNote.table_headers || []).slice(1).map((_, vIdx) => (
                                  <td key={vIdx} style={{ padding: "8px" }}>
                                    <input 
                                      type="number"
                                      value={row.values?.[vIdx] ?? ''} 
                                      onChange={(e) => handleRowChange(rIdx, 'value', e.target.value, vIdx)}
                                      placeholder="0.00"
                                      style={{ width: "100%", minWidth: "80px", padding: "6px 8px", border: "1px solid #cbd5e1", borderRadius: "4px", outline: "none", textAlign: "right", fontWeight: row.is_total_row ? "bold" : "normal" }}
                                    />
                                  </td>
                                ))}
                                {/* Checkbox ยอดรวม */}
                                <td style={{ padding: "8px", textAlign: "center" }}>
                                  <input 
                                    type="checkbox" 
                                    checked={row.is_total_row || false} 
                                    onChange={(e) => handleRowChange(rIdx, 'is_total_row', e.target.checked)}
                                    style={{ width: "16px", height: "16px", cursor: "pointer" }}
                                  />
                                </td>
                                {/* ปุ่มลบแถว */}
                                <td style={{ padding: "8px", textAlign: "center" }}>
                                  <button onClick={() => removeRow(rIdx)} style={{ background: "transparent", color: "#ef4444", border: "none", cursor: "pointer", fontSize: 16 }} title="ลบแถวนี้">🗑️</button>
                                </td>
                              </tr>
                            ))}
                            {/* ปุ่มเพิ่มแถว */}
                            <tr>
                              <td colSpan={(editingNote.table_headers?.length || 1) + 3} style={{ padding: "10px", textAlign: "center", background: "#f8fafc" }}>
                                <button onClick={addRow} style={{ background: "#2563eb", color: "#fff", border: "none", padding: "6px 16px", borderRadius: "6px", cursor: "pointer", fontSize: 13, fontWeight: 600 }}>+ เพิ่มแถวใหม่</button>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 6 }}>คำอธิบายส่วนล่าง (Description Bottom)</label>
                  <textarea name="description_bottom" value={editingNote.description_bottom || ""} onChange={handleChange} rows={2} style={{ width: "100%", padding: "10px 12px", border: "1px solid #d1d5db", borderRadius: 6, resize: "vertical", outline: "none", fontFamily: "inherit" }} />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, borderTop: "1px solid #e5e7eb", paddingTop: 16 }}>
                <button onClick={handleCancelEdit} style={{ padding: "10px 20px", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer", fontWeight: 600, color: "#374151" }}>ยกเลิก</button>
                <button onClick={handleSave} disabled={saveLoading} style={{ padding: "10px 20px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", cursor: "pointer", fontWeight: 600 }}>
                  {saveLoading ? "กำลังบันทึก..." : "💾 บันทึกการแก้ไข"}
                </button>
              </div>
            </div>
          ) : (
            /* --- รายการหมายเหตุ (แบบ Preview กระดาษ) --- */
            <div style={{ display: "flex", flexDirection: "column", gap: 24, maxWidth: "800px", margin: "0 auto" }}>
              {notes.length === 0 && !error ? (
                 <div style={{ textAlign: "center", padding: 60, color: "#6b7280", background: "#fff", borderRadius: 12, border: "1px dashed #d1d5db" }}>ยังไม่มีข้อมูลหมายเหตุประกอบงบการเงินสำหรับไฟล์นี้</div>
              ) : (
                notes.map((note) => (
                  <div key={note.id} style={{ position: "relative" }}>
                    <div style={{ position: "absolute", top: 10, right: 10, zIndex: 10 }}>
                      <button 
                        onClick={() => handleEditClick(note)}
                        style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #d1d5db", background: "#f9fafb", cursor: "pointer", fontWeight: 600, color: "#374151", fontSize: "12px", boxShadow: "0 2px 4px rgba(0,0,0,0.05)" }}
                        title="แก้ไขโครงสร้างหมายเหตุนี้"
                      >
                        ✏️ แก้ไข
                      </button>
                    </div>
                    {renderNotePreview(note)}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

  // บันทึกการเลือกบริษัทลง LocalStorage
  useEffect(() => {
    if (selectedCompanyId) {
      localStorage.setItem(LS_SELECTED_COMPANY_ID, selectedCompanyId);
    } else {
      localStorage.removeItem(LS_SELECTED_COMPANY_ID);
    }
  }, [selectedCompanyId]);

  const fetchCompanies = async () => {
    try {
      setCompaniesLoading(true);
      // สมมติว่า base URL ของ axios คือ /api อยู่แล้ว
      const res = await api.get("/companies", { headers: getAuthHeader() });
      setCompanies(res.data || []);
    } catch (err) {
      console.error("❌ Fetch companies error:", err);
      // setError("ไม่สามารถโหลดรายชื่อบริษัทได้");
    } finally {
      setCompaniesLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies(); // โหลดรายชื่อบริษัท
    fetchFiles(); // โหลดรายชื่อไฟล์
    // ✅ FIX B9: โหลด account_groups สำหรับ queue edit dropdown ตั้งแต่ mount
    // (เดิม fetchGroups ถูกเรียกใน useEffect แยก ซึ่งยังดีอยู่ แต่เพิ่ม failsafe ที่นี่ด้วย)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===== ADJ MODAL =====
  /*const [showAdjModal, setShowAdjModal] = useState(false);*/

  const activeSheet = useMemo(() => {
  if (!activeSheetId) return null;
  return sheets.find((s) => Number(s.id) === Number(activeSheetId)) || null;
}, [sheets, activeSheetId]);

const isInputSheet = useMemo(() => {
  return String(activeSheet?.sheet_name || "").toUpperCase() === "INPUT";
}, [activeSheet]);

const isLeadSheet = useMemo(() => {
  return String(activeSheet?.sheet_name || "").toUpperCase() === "LEAD";
}, [activeSheet]);

const isSumLeadSheet = useMemo(() => {
  return String(activeSheet?.sheet_name || "").toUpperCase() === "SUM LEAD";
}, [activeSheet]);

useEffect(() => {
  (async () => {
    try {
      const g = await fetchGroups();
      setGroups(g);
    } catch (err) {
      console.error("fetchGroups error:", err);
      setGroups([]);
    }
  })();
}, []);
     
  
  /* useEffect(() => {
    // ถ้าเปลี่ยนไปชีทอื่น ให้ปิด modal อัตโนมัติ
     if (!isAdjSheet) setShowAdjModal(false);
  }, [isAdjSheet]);

  useEffect(() => {
    // ...ของเดิม
   /* if (selectedFileId) fetchInputAccountsForAdj(selectedFileId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFileId]); */

  /* useEffect(() => {
    if (!selectedFileId) return;
    if ((activeSheet?.sheet_name || "").toUpperCase() === "ADJ") {
      fetchInputAccountsForAdj(selectedFileId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSheetId]); */

  /* const addAdjRowFromDropdown = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    if ((activeSheet?.sheet_name || "").toUpperCase() !== "ADJ") return;

    if (
      !selectedAdjAccount?.account_code &&
      !selectedAdjAccount?.account_name
    ) {
      return alert("กรุณาเลือก Account ก่อน");
    }

    try {
      setRowsLoading(true);
      setError("");

      const payload = {
        row_data: {
          "Account code": selectedAdjAccount.account_code,
          "Account name": selectedAdjAccount.account_name,
          // คุณจะใส่ field เพิ่มของ ADJ ได้ทีหลัง เช่น "ADJ", "Note", ฯลฯ
        },
      };

      await api.post(`/sheets/${activeSheetId}/rows`, payload, {
        headers: getAuthHeader(),
      });

      // refresh ตาราง + meta
      await fetchSheetRows(activeSheetId, 1, rowsLimit);
      await fetchSheets(selectedFileId);

      // reset selection
      setSelectedAdjAccount(null);
      setAdjAccountSearch("");
    } catch (e) {
      console.error(e);
      setError("เพิ่มแถว ADJ ไม่สำเร็จ");
    } finally {
      setRowsLoading(false);
    }
  }; */

const handleDownloadWord = async (templateName) => {
    if (!selectedFileId) return Swal.fire("แจ้งเตือน", "กรุณาเลือกไฟล์ก่อน", "warning");
    try {
      setLoading(true);
      // ✅ ส่ง company_id และ company_name ไปด้วยเพื่อให้ backend ดึงข้อมูลลูกค้าได้ถูก
      const selectedCompany = companies.find(c => String(c.id) === String(selectedCompanyId));
      const res = await api.post(
        `/financial/word/${selectedFileId}`,
        {
          template: templateName,
          company_id: selectedCompanyId || '',
          company_name: selectedCompany?.name || selectedCompany?.short_name || '',
        },
        { headers: getAuthHeader(), responseType: "blob" },
      );

      // ถ้า backend ตอบ JSON (template ยังไม่มี) → แจ้งเตือน
      if (res.headers["content-type"]?.includes("application/json")) {
        const text = await res.data.text();
        const json = JSON.parse(text);
        return Swal.fire("แจ้งเตือน", json.message || "ยังไม่มี template", "warning");
      }

      const label = { cover: "ปกงบการเงิน", auditor: "รายงานผู้สอบบัญชี", notes: "หมายเหตุประกอบงบ" };
      const url = URL.createObjectURL(new Blob([res.data]));
      const a   = document.createElement("a");
      a.href     = url;
      a.download = `${label[templateName] || templateName}.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("handleDownloadWord error:", err);
      // ✅ จับ 422 = queue ยัง review ไม่ครบ
      const status = err?.response?.status;
      const errData = err?.response?.data;
      if (status === 422 && errData?.not_done) {
        Swal.fire("ยัง review ไม่ครบ", `กรุณา review queue ให้ครบก่อน (ค้างอีก ${errData.not_done} รายการ)`, "warning");
      } else {
        Swal.fire("เกิดข้อผิดพลาด", "ไม่สามารถดาวน์โหลดไฟล์ Word ได้", "error");
      }
    } finally {
      setLoading(false);
    }
  };

const handlePrintFinancialPDF = async () => {
    if (!activeSheetId)
      return Swal.fire("แจ้งเตือน", "กรุณาเลือกชีทก่อน", "warning");
      
    // ตรวจสอบว่ามีข้อมูลบริษัทและไฟล์หรือไม่ (จำเป็นสำหรับการดึงหมายเหตุ)
    if (!selectedCompanyId || !selectedFileId) {
      return Swal.fire("แจ้งเตือน", "กรุณาเลือกบริษัทและไฟล์ก่อนพิมพ์", "warning");
    }

    try {
      setLoading(true);

      // ✅ NEW: ใช้ /financial/pdf/:fileId แทน /notes/financial-statement/sheet/:sheetId
      // endpoint ใหม่คืน payload ครบ (company + cover + sections + notes) ในครั้งเดียว
      const res = await api.post(
        `/financial/pdf/${selectedFileId}`,
        {},
        { headers: getAuthHeader() },
      );

      if (!res.data?.ok || !res.data?.data) {
        return Swal.fire("ผิดพลาด", res.data?.error || "ไม่พบข้อมูลสำหรับสร้าง PDF", "error");
      }

      const originalData    = res.data.data;  // FinancialStatementPreviewData
      const financialNotes  = originalData.financial_notes || [];
      const documentCoverData = originalData.meta || null;

      // ✅ อัปเดต currentFinancialYear จาก payload ที่ได้กลับมา
      if (originalData.meta?.financial_year) {
        setDocumentCoverYear(Number(originalData.meta.financial_year));
      }

      // ─── ข้อมูลจาก /financial/pdf/ ครบในตัว ──────────────
      // assets / liabilities / equity / income / expenses ถูก map มาแล้ว
      // ตาม account_groups จริง (A1.x/A2.x/L1.x/L2.x/O1.x/R/E)
      const assets      = originalData.assets?.current?.items
                            ?.concat(originalData.assets?.non_current?.items || []) || [];
      const liabilities = originalData.liabilities?.current?.items
                            ?.concat(originalData.liabilities?.non_current?.items || []) || [];
      const equity      = originalData.equity?.items || [];
      const revenues    = originalData.income?.items || [];
      const expenses    = originalData.expenses?.items || [];

      if (
        assets.length === 0 &&
        liabilities.length === 0 &&
        equity.length === 0 &&
        revenues.length === 0 &&
        expenses.length === 0
      ) {
        setLoading(false);
        return Swal.fire(
          "ไม่พบข้อมูลรายการ",
          "API ไม่ได้ส่งรายการใดๆ กลับมา \n(ลองกด F12 ดู Console เพื่อเช็คโครงสร้างข้อมูล)",
          "question",
        );
      }

      // ฟังก์ชันช่วยสร้าง HTML Checkbox
      const generateSectionHTML = (title, items, sectionKey) => {
        if (!items || items.length === 0) return "";

        const sortedItems = [...items].sort((a, b) =>
          (a.code || "").localeCompare(b.code || ""),
        );

        let html = `<div style="margin-top: 15px; margin-bottom: 5px; font-weight: bold; color: #1a1d23; border-bottom: 2px solid #eee; padding-bottom: 5px;">${title} (${items.length})</div>`;

        html += sortedItems
          .map((item, idx) => {
            const uniqueId = `${sectionKey}_${idx}`;
            const code = item.code || item.account_code || "-";
            const name = item.name || item.account_name || "ไม่มีชื่อ";

            const subItemsCount =
              item.items && item.items.length > 0
                ? `<span style="font-size: 11px; color: #888;">(มี ${item.items.length} รายการย่อย)</span>`
                : "";

            return `
            <div style="display: flex; align-items: center; padding: 4px 0; border-bottom: 1px solid #f3f4f6;">
              <input type="checkbox" id="${uniqueId}" class="swal-item-checkbox" data-section="${sectionKey}" data-idx="${idx}" checked style="width: 18px; height: 18px; cursor: pointer; margin-right: 10px;">
              <label for="${uniqueId}" style="cursor: pointer; width: 100%; text-align: left; font-size: 13px;">
                <strong style="color: #2563eb; display: inline-block; min-width: 40px;">${code}</strong>
                <span>${name}</span> ${subItemsCount}
              </label>
            </div>
          `;
          })
          .join("");

        return html;
      };

      // 2. สร้าง HTML แสดงผล 5 หมวดหลัก (เพิ่มส่วนแจ้งเตือนหมายเหตุ)
      const noteNotice = financialNotes.length > 0 
        ? `<div style="background: #e0f2fe; color: #0369a1; padding: 8px; border-radius: 6px; font-size: 13px; margin-bottom: 10px;">
             📝 พบหมายเหตุประกอบงบจำนวน ${financialNotes.length} รายการ จะถูกแนบท้าย PDF อัตโนมัติ
           </div>`
        : '';

      const htmlContent = `
        <div style="text-align: left; max-height: 400px; overflow-y: auto; padding-right: 5px;">
          ${noteNotice}
          <div style="font-size: 12px; color: #6b7280; margin-bottom: 10px;">
            ติ๊ก ☑ เพื่อเลือกรายการที่จะแสดงใน PDF
          </div>
          ${generateSectionHTML("💰 สินทรัพย์ (Assets)", assets, "assets")}
          ${generateSectionHTML("📉 หนี้สิน (Liabilities)", liabilities, "liabilities")}
          ${generateSectionHTML("📊 ส่วนของผู้ถือหุ้น (Equity)", equity, "equity")}
          ${generateSectionHTML("📈 รายได้ (Revenues)", revenues, "revenues")}
          ${generateSectionHTML("📉 ค่าใช้จ่าย (Expenses)", expenses, "expenses")}
        </div>
      `;

      // 3. แสดง Popup
      const result = await Swal.fire({
        title: "🖨️ เลือกรายการที่จะแสดงใน PDF",
        html: htmlContent,
        showCancelButton: true,
        confirmButtonText: "สร้าง PDF",
        cancelButtonText: "ยกเลิก",
        confirmButtonColor: "#1a1d23",
        width: 600,
        preConfirm: () => {
          const checkboxes = document.querySelectorAll(".swal-item-checkbox");

          const selection = {
            assets: [],
            liabilities: [],
            equity: [],
            revenues: [],
            expenses: [],
          };

          checkboxes.forEach((chk) => {
            if (chk.checked) {
              const section = chk.getAttribute("data-section");
              const idx = parseInt(chk.getAttribute("data-idx"));

              if (section === "assets" && assets[idx]) selection.assets.push(assets[idx]);
              if (section === "liabilities" && liabilities[idx]) selection.liabilities.push(liabilities[idx]);
              if (section === "equity" && equity[idx]) selection.equity.push(equity[idx]);
              if (section === "revenues" && revenues[idx]) selection.revenues.push(revenues[idx]);
              if (section === "expenses" && expenses[idx]) selection.expenses.push(expenses[idx]);
            }
          });
          return selection;
        },
      });

      if (!result.isConfirmed) {
        setLoading(false);
        return;
      }

      // 4. เตรียมข้อมูลส่งไป PDF
      // ✅ originalData จาก /financial/pdf/ มี structure ตรงกับที่ generateBalanceSheetPDF ต้องการแล้ว
      // ไม่ต้อง arrayToSection อีกต่อไป เพราะ backend map ให้ครบแล้ว
      const filteredData = {
        ...originalData,
        financial_notes: financialNotes,
      };

      // 🟢 นำข้อมูลผู้สอบไปทับไว้ใน meta ด้วย (เผื่อฟังก์ชัน PDF เรียกใช้จาก meta)
      if (documentCoverData) {
        filteredData.meta = {
          ...filteredData.meta,
          auditor_name: documentCoverData.auditor_name,
          auditor_license: documentCoverData.auditor_license,
          report_date: documentCoverData.report_date || filteredData.meta?.report_date,
          financial_year: documentCoverData.financial_year
        };
      }

      // ✅ แปลง array → object ที่ generateBalanceSheetPDF ต้องการ
      // normalizeData คาดว่า assets = { current: {items:[...]}, non_current: {items:[...]} }
      // แต่เราส่ง array ไป → ต้องแปลงก่อน
      const arrayToSection = (arr) => {
        if (!arr || !Array.isArray(arr)) return arr; // ถ้าไม่ใช่ array ส่งกลับเลย
        const allItems = arr.flatMap(g => {
          // แต่ละ group → แปลงเป็น item ที่ normalizeItem รับได้
          return [{
            name: g.name || g.label_th || g.label || "",
            note: g.note || "",
            amount_current: Number(g.curr || g.current || g.amount_current || 0),
            amount_previous: Number(g.prev || g.previous || g.amount_previous || 0),
            bold: true,
            // ถ้า group มี sub-items ให้ใส่เข้าไปด้วย
            ...(Array.isArray(g.items) && g.items.length > 0 ? { items: g.items } : {}),
          }];
        });
        const totalCurr = allItems.reduce((s, i) => s + (i.amount_current || 0), 0);
        const totalPrev = allItems.reduce((s, i) => s + (i.amount_previous || 0), 0);
        return {
          items: allItems,
          total: { curr: totalCurr, prev: totalPrev },
          total_curr: totalCurr,
          total_prev: totalPrev,
        };
      };

      filteredData.assets      = arrayToSection(result.value.assets);
      filteredData.liabilities = arrayToSection(result.value.liabilities);
      filteredData.equity      = arrayToSection(result.value.equity);
      filteredData.income      = arrayToSection(result.value.revenues);   // normalizeData ใช้ income
      filteredData.expenses    = arrayToSection(result.value.expenses);
      // compat aliases
      filteredData.Assets      = filteredData.assets;
      filteredData.Liabilities = filteredData.liabilities;
      filteredData.Equity      = filteredData.equity;

      // 5. Generate PDF
      const blob = await generateBalanceSheetPDF(
        filteredData,
        filteredData?.meta?.company_name || "Financial Statement",
        { mode: "preview" },
      );

      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.error(err);
      Swal.fire("เกิดข้อผิดพลาด", err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const showSuccess = (text) => {
    setSuccessOverlay({
      text: text || "สำเร็จแล้ว",
      minimized: minimizedDuringWorkRef.current || loadingMinimized,
    });
  };

  const closeSuccess = () => setSuccessOverlay(null);

  const createSheet = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    const name = prompt("ชื่อชีทใหม่", "New Sheet");
    if (name == null) return;

    try {
      setCreatingSheet(true);
      setError("");

      await api.post(
        `/sheets/files/${selectedFileId}/sheets`,
        { sheet_name: name },
        { headers: getAuthHeader() },
      );

      await fetchSheets(selectedFileId);
      // alert("สร้างชีทแล้ว");
      showSuccess("สร้างชีทแล้ว ✅");
    } catch (e) {
      console.error(e);
      setError("สร้างชีทไม่สำเร็จ");
    } finally {
      setCreatingSheet(false);
    }
  };

  // const fetchFinancialStatementReport = async (sheetId) => {
  //   if (!sheetId) throw new Error("missing sheetId");

  //   // 🔴 ป้องกันการดึงข้อมูลถ้ายังไม่ได้เลือกบริษัท
  //   if (!selectedCompanyId) {
  //     console.warn("ยังไม่ได้เลือกบริษัท จะไม่มีการดึงหมายเหตุ");
  //   }

  //   const year = 2569; // กำหนดปี (ถ้าอนาคตมี state ให้เลือกปี ก็เอามาใส่ตรงนี้ได้)

  //   // 🟢 แนบตัวแปร customerId และ year ไปกับ URL
  //   const res = await api.get(
  //     `/ai-jobs/financial-statement/sheet/${sheetId}?customerId=${selectedCompanyId}&year=${year}`,
  //     {
  //       headers: getAuthHeader(),
  //     }
  //   );

  //   if (!res.data) throw new Error("ไม่พบข้อมูล report จาก API");
  //   return res.data;
  // };

  // ==========================================
  // 🟢 AUTO LOG: ดึงข้อมูลและ console.log อัตโนมัติเมื่อเลือกชีท
  // ==========================================
  // useEffect(() => {
  //   if (!activeSheetId) return;

  //   const autoFetchAndLog = async () => {
  //     console.group(
  //       `📊 [AUTO LOG] ข้อมูล Financial Statement (Sheet ID: ${activeSheetId})`,
  //     );
  //     console.log("⏳ กำลังดึงข้อมูลจาก API...");

  //     try {
  //       const data = await fetchFinancialStatementReport(activeSheetId);
  //       setReport(data);
  //       console.log("✅ ดึงข้อมูลสำเร็จ! Data from API:", data);
  //     } catch (err) {
  //       console.error("❌ ดึงข้อมูลไม่สำเร็จ:", err.message);
  //     } finally {
  //       console.groupEnd();
  //     }
  //   };

  //   autoFetchAndLog();
  // }, [activeSheetId]);

  const deleteActiveSheet = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    if (!window.confirm("ยืนยันลบชีทนี้? (rows/columns ในชีทจะถูกลบทั้งหมด)"))
      return;

    try {
      setDeletingSheet(true);
      setError("");

      await api.delete(`/sheets/${activeSheetId}`, {
        headers: getAuthHeader(),
      });

      // refresh tabs + clear view
      await fetchSheets(selectedFileId);
      setColumns([]);
      setSheetRows([]);
      setEditingCell(null);
      setDirtyCells({});
      showSuccess("ลบชีทแล้ว 🗑️");
    } catch (e) {
      console.error(e);
      setError("ลบชีทไม่สำเร็จ");
    } finally {
      setDeletingSheet(false);
    }
  };
  const deleteAllSheets = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    if (!sheets || sheets.length === 0) return alert("ไม่มีชีทให้ลบ");

    const ok = window.confirm(
      `ยืนยันลบชีททั้งหมด ${sheets.length} ชีท?\n` +
      `⚠️ rows/columns ในทุกชีทจะถูกลบทั้งหมด และไม่สามารถกู้คืนได้`,
    );
    if (!ok) return;

    try {
      setDeletingAllSheets(true);
      setError("");

      // ลบทีละชีท (ปลอดภัยสุด)
      for (const sh of sheets) {
        await api.delete(`/sheets/${sh.id}`, {
          headers: getAuthHeader(),
        });
      }

      // เคลียร์ UI + รีโหลดรายการชีท
      setActiveSheetId(null);
      setColumns([]);
      setSheetRows([]);
      setEditingCell(null);
      setDirtyCells({});
      setPage(1);
      setRowsHasMore(false);

      await fetchSheets(selectedFileId);

      showSuccess("ลบชีททั้งหมดแล้ว 🗑️");
    } catch (e) {
      console.error(e);
      setError("ลบชีททั้งหมดไม่สำเร็จ");
    } finally {
      setDeletingAllSheets(false);
    }
  };

  // sync draft when active sheet changes
  useEffect(() => {
    setSheetNameDraft(activeSheet?.sheet_name || "");
    setNewColName("");
    setNewColType("");
    setRenameColId("");
    setRenameColNewName("");
    setRenameColType("");
    setDeleteColId("");
  }, [activeSheetId]); // eslint-disable-line react-hooks/exhaustive-deps

  const renameSheet = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    const name = String(sheetNameDraft || "").trim();
    if (!name) return alert("กรุณากรอกชื่อชีทใหม่");

    try {
      setRenamingSheet(true);
      setError("");

      await api.put(
        `/sheets/${activeSheetId}`,
        { sheet_name: name },
        { headers: getAuthHeader() },
      );

      // refresh sheets meta + keep active
      await fetchSheets(selectedFileId);
      showSuccess("เปลี่ยนชื่อชีทแล้ว ✏️");
    } catch (e) {
      console.error(e);
      setError("เปลี่ยนชื่อชีทไม่สำเร็จ");
    } finally {
      setRenamingSheet(false);
    }
  };

  const addColumn = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    const name = String(newColName || "").trim();
    if (!name) return alert("กรุณากรอกชื่อคอลัมน์");

    try {
      setAddingCol(true);
      setError("");

      await api.post(
        `/sheets/${activeSheetId}/columns`,
        { column_name: name, data_type: newColType || null },
        { headers: getAuthHeader() },
      );

      setNewColName("");
      setNewColType("");

      // reload columns + rows + sheet meta counts
      await fetchColumns(activeSheetId);
      await fetchSheetRows(activeSheetId, page, rowsLimit);
      await fetchSheets(selectedFileId);

      // alert("เพิ่มคอลัมน์แล้ว");
      // showSuccess("เพิ่มคอลัมน์แล้ว ➕");
    } catch (e) {
      console.error(e);
      setError("เพิ่มคอลัมน์ไม่สำเร็จ");
    } finally {
      setAddingCol(false);
    }
  };

  const renameColumn = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    const colId = Number(renameColId);
    if (!colId) return alert("กรุณาเลือกคอลัมน์ที่จะเปลี่ยนชื่อ");

    const newName = String(renameColNewName || "").trim();
    if (!newName) return alert("กรุณากรอกชื่อคอลัมน์ใหม่");

    try {
      setRenamingCol(true);
      setError("");

      await api.patch(
        `/sheets/${activeSheetId}/columns/${colId}`,
        {
          column_name: newName,
          data_type: renameColType || undefined,
          rename_in_rows: true, // ✅ migrate key ใน row_data + __formulas
        },
        { headers: getAuthHeader() },
      );

      setRenameColId("");
      setRenameColNewName("");
      setRenameColType("");

      await fetchColumns(activeSheetId);
      await fetchSheetRows(activeSheetId, page, rowsLimit);
      await fetchSheets(selectedFileId);

      // alert("เปลี่ยนชื่อคอลัมน์แล้ว");
      showSuccess("เปลี่ยนชื่อคอลัมน์แล้ว ✏️");
    } catch (e) {
      console.error(e);
      setError("เปลี่ยนชื่อคอลัมน์ไม่สำเร็จ");
    } finally {
      setRenamingCol(false);
    }
  };

  const deleteColumn = async () => {
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");
    const colId = Number(deleteColId);
    if (!colId) return alert("กรุณาเลือกคอลัมน์ที่จะลบ");
    if (
      !window.confirm("ยืนยันลบคอลัมน์นี้? (ข้อมูลในทุกแถวจะถูกลบ key นี้ด้วย)")
    )
      return;

    try {
      setDeletingCol(true);
      setError("");

      await api.delete(`/sheets/${activeSheetId}/columns/${colId}`, {
        headers: getAuthHeader(),
      });

      setDeleteColId("");

      await fetchColumns(activeSheetId);
      await fetchSheetRows(activeSheetId, page, rowsLimit);
      await fetchSheets(selectedFileId);

      // alert("ลบคอลัมน์แล้ว");
      // showSuccess("ลบคอลัมน์แล้ว 🗑️");
    } catch (e) {
      console.error(e);
      setError("ลบคอลัมน์ไม่สำเร็จ");
    } finally {
      setDeletingCol(false);
    }
  };

  const fetchFileAsBlob = async (fileId) => {
    const res = await api.get(`/files/${fileId}/export`, {
      responseType: "blob",
      headers: getAuthHeader(),
    });
    return res.data; // Blob
  };

  const fetchGroups = async () => {
    const res = await api.get("/lead-group-review-queue/groups", {
      headers: getAuthHeader(),
    });

    // ✅ FIX B8: backend ใช้ apiOk wrapper → {ok:true, data:{total,rows:[...]}}
    const raw = res.data;
    const d = (raw?.ok === true && raw?.data !== undefined) ? raw.data : raw;
    if (Array.isArray(d)) return d;
    if (Array.isArray(d?.rows)) return d.rows;
    return [];
  };

  const handleGroupSelect = (e) => {
    const selectedId = e.target.value;

    // ถ้าเลือก "-- ไม่เลือก --"
    if (!selectedId) {
      setEditForm((prev) => ({
        ...prev,
        suggested_group_id: "",
        suggested_group_code: "",
        suggested_group_name: "",
      }));
      return;
    }

    const g = groups.find((x) => String(x.id) === String(selectedId));
    if (!g) return;

    setEditForm((prev) => ({
      ...prev,
      suggested_group_id: String(g.id ?? ""),
      suggested_group_code: String(g.group_code ?? ""),
      suggested_group_name: String(g.group_name ?? ""),
    }));
  };

  const sendActiveSheetToProcess = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");

    const excelFileId = Number(selectedFileId);
    const excelSheetId = Number(activeSheetId);
    const sheetName = activeSheet?.sheet_name || "";

    // ✅ 1) ถามก่อน
    const result = await Swal.fire({
      title: "ยืนยันการส่งชีท",
      text: `ยืนยันส่งชีท "${sheetName || activeSheetId}" ไปประมวลผล?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ยืนยัน",
      cancelButtonText: "ยกเลิก",
    });

    if (!result.isConfirmed) return;

    try {
      // ✅ 2) ค่อยเริ่ม loading หลังยืนยัน
      setLoadingMinimized(false);
      setSendingSheet(true);
      setError("");

      // ---- โค้ดเดิมของคุณต่อจากนี้ได้เลย ----
      const tokenNow = localStorage.getItem("token");
      if (!tokenNow) return alert("ไม่พบ token กรุณา login ใหม่");

      if (!selectedFile) return alert("กรุณาเลือกไฟล์ (File) ก่อน");

      const blob = await fetchFileAsBlob(excelFileId);
      const filename =
        selectedFile?.original_name || `export_${excelFileId}.xlsx`;

      const realFile = new File([blob], filename, {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const last = getLastSent(excelFileId);

      const n8nForm = new FormData();
      n8nForm.append("userId", String(userId));
      n8nForm.append("excel_file_id", String(excelFileId));
      n8nForm.append("excel_sheet_id", String(excelSheetId));
      n8nForm.append("file", realFile);
      n8nForm.append("sheet_name", sheetName);
      n8nForm.append("last_sent", JSON.stringify(last || null));
      n8nForm.append("token", tokenNow);

      n8nForm.append(
        "meta",
        JSON.stringify({ userId, username, uploadedBy: username }),
      );

      // ยิงผ่าน Backend Proxy แทนการยิงตรงไป n8n (แก้ CORS)
      const resp = await fetch(
        `${API_BASE_URL}/n8n/process-sheet`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenNow}`,
            "x-auth-token": tokenNow,
            "x-user-id": String(userId),
          },
          body: n8nForm,
        },
      );

      if (!resp.ok) {
        let msg = "";
        try {
          const j = await resp.json();
          msg = j?.message || JSON.stringify(j);
        } catch {
          msg = await resp.text().catch(() => "");
        }
        throw new Error(`n8n error ${resp.status}: ${msg}`);
      }

      setLastSent(excelFileId, {
        excel_sheet_id: excelSheetId,
        sheet_name: sheetName,
        sent_at: new Date().toISOString(),
      });

      // ✅ FIX: หลัง n8n ประมวลผล Input sheet เสร็จ
      // n8n แค่สร้าง queue entries แต่ไม่ได้สร้าง Lead sheet ใน DB
      // ต้องเรียก build-lead-from-input ด้วยถึงจะมี Lead tab โผล่ขึ้นมา
      if (String(sheetName || "").toUpperCase() === "INPUT") {
        try {
          await api.post(
            `/adj/files/${excelFileId}/build-lead-from-input`,
            { mode: "replace" },
            { headers: getAuthHeader() }
          );
          console.log("✅ Lead sheet built from Input");
        } catch (leadErr) {
          console.warn("⚠️ build-lead-from-input failed (non-fatal):", leadErr?.message);
        }
      }

      showSuccess(`ส่งชีท "${sheetName || activeSheetId}" ไปประมวลผลแล้ว ✅`);

      // refresh queue + summary
      setQueuePage(1);
      fetchQueue(1, queueLimit);
      fetchQueueSummary();

      // refresh sheets meta — Lead sheet ที่เพิ่งสร้างจะโผล่ใน tabs
      await fetchSheets(selectedFileId);

      // refresh active sheet data (ครั้งเดียว ไม่ซ้ำ)
      if (activeSheetId) {
        setPage(1);
        fetchColumns(activeSheetId);
        fetchSheetRows(activeSheetId, 1, rowsLimit);
      }

    } catch (err) {
      console.error(err);
      setError(err?.message || "ส่งชีทไม่เสร็จ");
    } finally {
      setSendingSheet(false);
      setLoadingMinimized(false);
    }
  };

  const handleUploadLeadToN8n = async (event) => {
    // 1) รับไฟล์จาก Input
    const file = event.target.files[0];
    if (!file) return;

    // เคลียร์ค่า input เพื่อให้เลือกไฟล์เดิมซ้ำได้ถ้ายกเลิก
    if (leadFileInputRef.current) {
      leadFileInputRef.current.value = "";
    }

    // 2) เช็ค State ปัจจุบัน (ดึงจาก Active Sheet ตามที่ต้องการ)
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ในระบบก่อน");
    if (!activeSheetId) return alert("กรุณาเลือกชีทก่อน");

    const excelFileId = Number(selectedFileId);
    const excelSheetId = Number(activeSheetId);
    const sheetName = activeSheet?.sheet_name || "";

    // 3) ถามยืนยันก่อนส่ง
    const result = await Swal.fire({
      title: "ยืนยันการนำเข้า Lead",
      text: `ยืนยันส่งไฟล์ "${file.name}" เข้าชีท "${sheetName || activeSheetId}" ไปประมวลผล?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "ยืนยัน",
      cancelButtonText: "ยกเลิก",
    });

    if (!result.isConfirmed) return;

    try {
      // 4) เริ่มโหลด (ใช้ state ของปุ่ม import)
      setUploading(true);
      setError("");

      const tokenNow = localStorage.getItem("token");
      if (!tokenNow) return alert("ไม่พบ token กรุณา login ใหม่");

      const last = getLastSent(excelFileId);

      // 5) จัดเตรียมข้อมูล FormData
      const n8nForm = new FormData();
      n8nForm.append("userId", String(userId));
      if (selectedCompanyId) {
        n8nForm.append("company_id", selectedCompanyId);
      }
      n8nForm.append("excel_file_id", String(excelFileId)); // ดึงจาก State
      n8nForm.append("excel_sheet_id", String(excelSheetId)); // ดึงจาก State
      n8nForm.append("file", file); // แนบไฟล์จากเครื่องผู้ใช้
      n8nForm.append("sheet_name", sheetName); // ดึงจาก State
      n8nForm.append("last_sent", JSON.stringify(last || null));
      n8nForm.append("token", tokenNow);
      n8nForm.append(
        "meta",
        JSON.stringify({ userId, username, uploadedBy: username }),
      );

      // ยิงผ่าน Backend Proxy แทนการยิงตรงไป n8n (แก้ CORS)
      const resp = await fetch(
        `${API_BASE_URL}/n8n/import-lead`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${tokenNow}`,
            "x-auth-token": tokenNow,
            "x-user-id": String(userId),
          },
          body: n8nForm,
        },
      );

      if (!resp.ok) {
        let msg = "";
        try {
          const j = await resp.json();
          msg = j?.message || JSON.stringify(j);
        } catch {
          msg = await resp.text().catch(() => "");
        }
        throw new Error(`n8n error ${resp.status}: ${msg}`);
      }

      // 7) สำเร็จแล้วแจ้งเตือน + อัปเดตข้อมูลที่จำเป็น
      setLastSent(excelFileId, {
        excel_sheet_id: excelSheetId,
        sheet_name: sheetName,
        sent_at: new Date().toISOString(),
      });

      // หากคุณมีฟังก์ชัน showSuccess แจ้งเตือน ให้เปิดใช้ตรงนี้
      // showSuccess(`ส่งไฟล์ไปประมวลผลแล้ว ✅`);
      Swal.fire({
        title: "สำเร็จ!",
        text: `ส่งไฟล์ "${file.name}" ไปประมวลผลแล้ว ✅`,
        icon: "success",
      });

      // Refresh ข้อมูลหน้าจอ (หากจำเป็น ปรับใช้ตามโค้ดเดิมได้เลยครับ)
      // setQueuePage(1);
      // fetchQueue(1, queueLimit);
      fetchQueueSummary(); // ✅ refresh summary หลัง action
    } catch (err) {
      console.error(err);
      setError(err?.message || "ส่งไฟล์ไม่สำเร็จ");
      Swal.fire({
        title: "เกิดข้อผิดพลาด",
        text: err?.message || "ส่งไฟล์ไม่สำเร็จ",
        icon: "error",
      });
    } finally {
      setUploading(false);
    }
  };



  const decodeToken = (token) => {
    try {
      const base64Url = token.split(".")[1];
      const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join(""),
      );
      return JSON.parse(jsonPayload);
    } catch (e) {
      console.error("❌ Error decoding token:", e);
      return null;
    }
  };

  const getUserInfo = () => {
    const usernameLocal = localStorage.getItem("username");

    if (!token) {
      return { id: null, username: usernameLocal || "ไม่ทราบชื่อผู้ใช้" };
    }

    const decoded = decodeToken(token);
    return {
      id: decoded?.id || null,
      username: decoded?.username || usernameLocal || "ไม่ทราบชื่อผู้ใช้",
    };
  };

  const { id: userId, username } = getUserInfo();

  // ---- auth header helper (อ่าน token ล่าสุดทุกครั้ง) ----
  const getAuthHeader = () => {
    const token = localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  // ===== FINANCIAL DASHBOARD — โหลด pdf-payload แล้วเปิด panel =====
  const handleOpenDashboard = async () => {
    if (!selectedFileId)
      return Swal.fire("แจ้งเตือน", "กรุณาเลือกไฟล์ก่อน", "warning");
    setShowFinancialDashboard(true);
    setFinancialPayloadLoading(true);
    setFinancialPayload(null);
    try {
      // ✅ FIX B4: endpoint จริงคือ POST /financial/pdf/:fileId ไม่ใช่ GET /financial/:id/pdf-payload
      // (ยังคง GET alias ไว้ด้วยใน backend แต่ frontend ใช้ POST ซึ่ง stable กว่า)
      const res = await api.post(
        `/financial/pdf/${selectedFileId}`,
        {},
        { headers: getAuthHeader() },
      );
      if (res.data?.ok) {
        setFinancialPayload(res.data.data);
        if (res.data.data?.meta?.financial_year) {
          setDocumentCoverYear(Number(res.data.data.meta.financial_year));
        }
      } else {
        Swal.fire("ผิดพลาด", res.data?.error || "โหลดข้อมูลไม่สำเร็จ", "error");
      }
    } catch (e) {
      console.error("handleOpenDashboard:", e);
      Swal.fire("ผิดพลาด", e.message, "error");
    } finally {
      setFinancialPayloadLoading(false);
    }
  };

  // ===== FETCH QUEUE =====
  // ✅ ดึง summary สำหรับ lock ปุ่ม generate
  const fetchQueueSummary = async (fileId = selectedFileId) => {
    if (!fileId) return;
    try {
      const res = await api.get('/lead-group-review-queue/summary', {
        params: { excel_file_id: Number(fileId) },
        headers: getAuthHeader(),
      });
      // ✅ FIX B2: unwrap apiOk wrapper {ok:true, data:{...summary}}
      const raw = res.data;
      const sd = (raw?.ok === true && raw?.data !== undefined) ? raw.data : raw;
      setQueueSummary(sd || { pending: 0, edited: 0, rejected: 0, approved: 0, correct: 0, total: 0, can_generate: false });
    } catch (err) {
      console.error('fetchQueueSummary error:', err);
    }
  };

  const fetchQueue = async (
    pageNo = queuePage,
    limitNo = queueLimit,
    fileId = selectedFileId,
  ) => {
    if (!fileId) return;

    try {
      setLoading(true);
      setError("");

      const params = {
        page: pageNo,
        limit: limitNo,
        excel_file_id: Number(fileId),
      };
      if (statusFilter) params.status = statusFilter;

      const res = await api.get("/lead-group-review-queue", {
        params,
        headers: getAuthHeader(),
      });

      // ✅ FIX B1: backend ใช้ apiOk wrapper → {ok:true, data:{page,limit,total,rows,...}}
      const raw = res.data;
      const data = (raw?.ok === true && raw?.data !== undefined) ? raw.data : raw;
      const list = Array.isArray(data) ? data : data?.rows || [];

      setRows(list);

      const hasAny =
        (Number.isFinite(data?.total) && data.total > 0) ||
        (Array.isArray(list) && list.length > 0);

      setQueueEnabled(hasAny);

      setQueuePage(data?.page ?? pageNo);
      setQueueLimit(data?.limit ?? limitNo);

      const totalPages =
        Number.isFinite(data?.total_pages) && data.total_pages > 0
          ? data.total_pages
          : Number.isFinite(data?.total)
            ? Math.max(1, Math.ceil(data.total / limitNo))
            : null;
      if (totalPages != null) setQueueTotalPages(totalPages);

      const pageNow = data?.page ?? pageNo;
      const hasMore =
        totalPages != null
          ? pageNow < totalPages
          : typeof data?.has_more === "boolean"
            ? data.has_more
            : list.length === limitNo;
      setQueueHasMore(hasMore);
    } catch (err) {
      console.error(err);
      setError("โหลดข้อมูลไม่สำเร็จ");
      setRows([]);
      setQueueEnabled(false); // ✅ ถ้าโหลดไม่สำเร็จ ก็ไม่แสดงคิว
    } finally {
      setLoading(false);
    }
  };

  const sortByStatusOrder = (data) => {
    return [...data].sort((a, b) => {
      const aIndex = STATUS_ORDER.indexOf(a.status);
      const bIndex = STATUS_ORDER.indexOf(b.status);
      if (aIndex === -1 && bIndex === -1) return 0;
      if (aIndex === -1) return 1;
      if (bIndex === -1) return -1;
      return aIndex - bIndex;
    });
  };

  // ===== FETCH FILES =====
  // ===== FETCH FILES =====
  const fetchFiles = async () => {
    try {
      setFilesLoading(true);
      setFilesError("");

      const res = await api.get("/files", { headers: getAuthHeader() });
      const list = Array.isArray(res.data) ? res.data : [];
      setFiles(list);

      // 🟢 แก้ไข Logic การเลือกไฟล์ Default
      // 1. ถ้ามีไฟล์ที่เลือกอยู่แล้ว (selectedFileId) และไฟล์นั้นยังมีอยู่ใน list -> ไม่ต้องทำอะไร (ใช้ค่าเดิม)
      const currentStillExists = list.some(
        (f) => String(f.id) === String(selectedFileId),
      );

      if (!currentStillExists && list.length > 0) {
        // 2. ถ้าไฟล์เดิมหายไป หรือยังไม่เคยเลือก -> เลือกไฟล์แรก
        setSelectedFileId(String(list[0].id));
      } else if (list.length === 0) {
        setSelectedFileId("");
      }
    } catch (err) {
      console.error(err);
      setFilesError("โหลดรายการไฟล์ไม่สำเร็จ");
    } finally {
      setFilesLoading(false);
    }
  };

  const deleteSelectedFile = async () => {
    if (!selectedFileId) return alert("กรุณาเลือกไฟล์ก่อน");
    if (!window.confirm("ยืนยันลบไฟล์และข้อมูลที่เกี่ยวข้องทั้งหมด?")) {
      return;
    }

    try {
      setFilesDeleting(true);
      setError("");
      await api.delete(`/files/${selectedFileId}`, {
        headers: getAuthHeader(),
      });

      setSelectedFileId("");
      setSheets([]);
      setActiveSheetId(null);
      setColumns([]);
      setSheetRows([]);
      setPage(1);
      setRowsHasMore(true);

      await fetchFiles();
    } catch (err) {
      console.error(err);
      setError("ลบไฟล์ไม่สำเร็จ");
    } finally {
      setFilesDeleting(false);
    }
  };

  const selectedFile = useMemo(() => {
    const idNum = Number(selectedFileId);
    return files.find((f) => Number(f.id) === idNum) || null;
  }, [files, selectedFileId]);

  const canShowQueue = useMemo(() => {
    return Boolean(selectedFileId) && queueEnabled;
  }, [selectedFileId, queueEnabled]);

  // ===== SHEETS (✅ FIX PATH for app.use("/api/sheets", sheetsExcel)) =====
  // ===== SHEETS =====
  const fetchSheets = async (fileId) => {
    if (!fileId) return;

    try {
      setSheetsLoading(true);
      setSheetsError("");

      // ✅ จำชีทที่ผู้ใช้เลือกอยู่ตอนนี้ไว้ (ซึ่งอาจจะมาจาก localStorage ตอนโหลดหน้าแรก)
      const targetSheetId = activeSheetId;

      const res = await api.get(`/sheets/files/${fileId}/sheets`, {
        headers: getAuthHeader(),
      });

      const list = Array.isArray(res.data) ? res.data : [];
      setSheets(list);

      // 🟢 ตรวจสอบว่า Sheet ID เดิม ยังมีอยู่ในไฟล์นี้ไหม
      const sheetExists = list.some(
        (s) => Number(s.id) === Number(targetSheetId),
      );

      if (targetSheetId && sheetExists) {
        // ถ้ามีอยู่ ให้ใช้ค่าเดิม (ไม่ต้องทำอะไร หรือ set ซ้ำเพื่อให้มั่นใจ)
        setActiveSheetId(targetSheetId);
      } else {
        // ถ้าไม่มี (เช่น เปลี่ยนไฟล์ใหม่ หรือชีทถูกลบ) ให้เลือกชีทแรก
        if (list.length > 0) setActiveSheetId(list[0].id);
        else setActiveSheetId(null);
      }
    } catch (err) {
      console.error(err);
      setSheetsError("โหลดชีทไม่สำเร็จ");
    } finally {
      setSheetsLoading(false);
    }
  };

  // ===== COLUMNS =====
  const fetchColumns = async (sheetId) => {
    if (!sheetId) return;

    try {
      setColumnsLoading(true);
      setColumnsError("");
      setColumns([]);

      const res = await api.get(`/sheets/${sheetId}/columns`, {
        headers: getAuthHeader(),
      });

      const cols = Array.isArray(res.data) ? res.data : [];
      setColumns(cols);
    } catch (err) {
      console.error(err);
      setColumnsError("โหลดคอลัมน์ไม่สำเร็จ");
    } finally {
      setColumnsLoading(false);
    }
  };

  // ===== ROWS =====
  const fetchSheetRows = async (sheetId, pageNo = 1, limitNo = rowsLimit) => {
    if (!sheetId) {
      console.warn("[fetchSheetRows] missing sheetId");
      return;
    }

    try {
      setRowsLoading(true);
      setRowsError("");

      const res = await api.get(`/sheets/${sheetId}/rows`, {
        params: { page: pageNo, limit: limitNo },
        headers: getAuthHeader(),
      });

      const data = res.data || {};
      const list = Array.isArray(data?.rows)
        ? data.rows
        : Array.isArray(data)
          ? data
          : [];

      setSheetRows(list);
      setPage(data?.page ?? pageNo);

      const hasMore =
        typeof data?.has_more === "boolean"
          ? data.has_more
          : list.length === limitNo;

      setRowsHasMore(hasMore);
    } catch (err) {
      console.error("[fetchSheetRows] error", err);

      setRowsError("โหลดข้อมูลแถวไม่สำเร็จ");
      setSheetRows([]);
      setRowsHasMore(false);
    } finally {
      setRowsLoading(false);
    }
  };

  // ===== DOWNLOAD EXPORT =====
  const downloadExportFile = async (fileId, originalName) => {
    if (!fileId) return;

    try {
      const res = await api.get(`/files/${fileId}/export`, {
        responseType: "blob",
        headers: getAuthHeader(),
      });

      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;

      const base =
        (originalName || `export_${fileId}`).replace(/\.[^/.]+$/, "") ||
        "export";
      a.download = `${base}.xlsx`;

      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setFilesError("Export ไม่สำเร็จ");
    }
  };

  // ✅ Apply final_group → Recompute Sum Lead ในครั้งเดียว
  const handleApplyAndRecompute = async () => {
    if (!selectedFileId) return;

    // หา Lead sheet id จาก sheets list
    const leadSheet = sheets.find(s => String(s.sheet_name || '').toUpperCase() === 'LEAD');
    if (!leadSheet) {
      return Swal.fire('แจ้งเตือน', 'ไม่พบชีท Lead ในไฟล์นี้', 'warning');
    }

    try {
      setLoading(true);
      const res = await api.post(
        '/lead-group-review-queue/apply-and-recompute',
        { excel_file_id: Number(selectedFileId), lead_sheet_id: Number(leadSheet?.id) },
        { headers: getAuthHeader() }
      );

      // ✅ FIX B3: unwrap apiOk wrapper {ok:true, data:{apply:{},sumLead:{}}}
      const raw = res.data;
      const d = (raw?.ok === true && raw?.data !== undefined) ? raw.data : raw;
      await fetchQueueSummary(selectedFileId);

      Swal.fire({
        icon: 'success',
        title: '✅ Apply & Recompute สำเร็จ',
        html: `<div style="text-align:left;font-size:14px;">
          <b>Apply ลง Lead:</b> เปลี่ยน ${d.apply?.changedRows ?? 0} แถว<br/>
          <b>Sum Lead:</b> ${d.sumLead?.groups ?? 0} กลุ่ม
        </div>`,
      });

            // refresh active sheet rows (ไม่ว่าจะเป็น Lead, Sum Lead หรือ sheet ไหน)
      if (activeSheetId) {
        fetchSheetRows(activeSheetId, 1, rowsLimit);
      }
      // refresh sheets meta (row_count อาจเปลี่ยน)
      if (selectedFileId) fetchSheets(selectedFileId);
    } catch (err) {
      const msg = err.response?.data?.error || err.message;
      Swal.fire('เกิดข้อผิดพลาด', msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const applyGroupsToSheet = async (sheetId) => {
    if (!sheetId) return;

    try {
      await api.post(
        "/lead-group-review-queue/apply-to-sheet",
        { excel_sheet_id: sheetId },
        { headers: getAuthHeader() },
      );
    } catch (err) {
      console.error(err);
      setError("Apply group to sheet failed");
    }
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const fetchSheetsForFile = async (fileId) => {
    const res = await api.get(`/sheets/files/${fileId}/sheets`, {
      headers: getAuthHeader(),
    });
    return Array.isArray(res.data) ? res.data : [];
  };

  // รอจน sheets ถูกสร้าง (กันกรณี backend parse async)
  const waitForSheets = async (
    fileId,
    { retries = 10, delayMs = 800 } = {},
  ) => {
    for (let i = 0; i < retries; i++) {
      const list = await fetchSheetsForFile(fileId);
      if (list.length > 0) return list;
      await sleep(delayMs);
    }
    return [];
  };

  const renderCell = (v) => {
    if (v === null || v === undefined) return "";
    if (
      typeof v === "string" ||
      typeof v === "number" ||
      typeof v === "boolean"
    ) {
      return String(v);
    }
    try {
      return JSON.stringify(v);
    } catch {
      return String(v);
    }
  };

  // ===== cell value parsing =====
  const parseUserValue = (raw) => {
    const s = String(raw ?? "");

    if (s === "") return "";
    if (s.toLowerCase() === "null") return null;

    if (s.toLowerCase() === "true") return true;
    if (s.toLowerCase() === "false") return false;

    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);

    const first = s.trim()[0];
    if (first === "{" || first === "[") {
      try {
        return JSON.parse(s);
      } catch {
        return s;
      }
    }

    return s;
  };

  const getRowObj = (r) => {
    try {
      return typeof r.row_data === "string"
        ? JSON.parse(r.row_data)
        : r.row_data || {};
    } catch {
      return {};
    }
  };

  const getCellKey = (row_index, col_name) => `${row_index}::${col_name}`;

  const getCellDisplayValue = (row_index, col_name, fallbackValue) => {
    const k = getCellKey(row_index, col_name);
    if (dirtyCells[k]) return renderCell(dirtyCells[k].value);
    return renderCell(fallbackValue);
  };

  const startEditCell = (row_index, col_name, currentValue) => {
    // ถ้ากำลังแก้อีก cell อยู่แล้ว และคลิ๊ก cell ใหม่ → ยกเลิกของเดิมก่อน (กัน save ผิดช่อง)
    if (
      editingCell &&
      (editingCell.row_index !== row_index || editingCell.col_name !== col_name)
    ) {
      cancelEditCell();
    }

    setEditingCell({ row_index, col_name });

    const k = getCellKey(row_index, col_name);
    const v = dirtyCells[k] ? dirtyCells[k].value : currentValue;
    setCellDraft(v === null || v === undefined ? "" : String(v));
  };

  const cancelEditCell = () => {
    setEditingCell(null);
    setCellDraft("");
  };

const commitCellDraft = async ({ sheetId, row_index, col_name }) => {
    // 1. ดูค่าที่รับเข้ามาตอนเรียกฟังก์ชัน และค่า draft ปัจจุบัน
    console.log("🔥 [commitCellDraft] START", { sheetId, row_index, col_name });
    console.log("👉 [commitCellDraft] cellDraft (ก่อน parse):", cellDraft);

    const valueParsed = parseUserValue(cellDraft);
    const k = getCellKey(row_index, col_name);

    // 2. ดูค่าที่ผ่านการ Parse แล้ว และ Key ที่ใช้เก็บ
    console.log("👉 [commitCellDraft] valueParsed (หลัง parse):", valueParsed);
    console.log("👉 [commitCellDraft] Cell Key (k):", k);

    setDirtyCells((prev) => ({
      ...prev,
      [k]: { row_index, col_name, value: valueParsed },
    }));

    try {
      const payload = { updates: { [col_name]: valueParsed } };
      
      // 3. ดู Payload ที่จะยิงไปให้ Backend
      console.log("🚀 [commitCellDraft] Sending API PATCH...");
      console.log("   URL:", `/sheets/${sheetId}/rows/${row_index}/cells`);
      console.log("   Payload:", payload);

      const res = await api.patch(
        `/sheets/${sheetId}/rows/${row_index}/cells`,
        payload,
        { headers: getAuthHeader() },
      );

      // 4. ดู Response ที่ตอบกลับมาจาก Backend
      console.log("✅ [commitCellDraft] API Success! Response:", res);

      setDirtyCells((prev) => {
        const cp = { ...prev };
        delete cp[k];
        return cp;
      });

      console.log("🔄 [commitCellDraft] Refetching sheet rows...");
      await fetchSheetRows(sheetId, page, rowsLimit);

    } catch (err) {
      // 5. ดู Error กรณีที่ยิงไม่ผ่าน
      console.error("❌ [commitCellDraft] API Error:", err);
      setError("บันทึก cell ไม่สำเร็จ");
    } finally {
      console.log("🏁 [commitCellDraft] FINALLY - Calling cancelEditCell()");
      cancelEditCell();
    }
  };

  const patchRowCells = async (sheetId, rowIndex, updates) => {
    await api.patch(
      `/sheets/${sheetId}/rows/${rowIndex}/cells`,
      { updates },
      { headers: getAuthHeader() },
    );
  };

  // อัปเดต GROUP + GROUP NAME พร้อมกัน
  // อัปเดต GROUP + GROUP NAME พร้อมกัน (แก้ไขเรื่องตัวพิมพ์เล็ก/ใหญ่)
  const applyGroupPairToRow = async (rowIndex, pickedGroup) => {
    // 1. เช็คความพร้อม
    if (!activeSheetId || !pickedGroup) return;

    // 2. ดึงชื่อคอลัมน์จริงจาก Headers (เพื่อกันเรื่อง Case Sensitive)
    // tableHeaders คือ state ที่เก็บชื่อคอลัมน์ทั้งหมดอยู่แล้ว
    const findRealKey = (keyword) => {
      return (
        tableHeaders.find((h) => String(h).toUpperCase().trim() === keyword) ||
        keyword
      );
    };

    const groupKey = findRealKey("GROUP"); // เช่นจะได้ "Group" หรือ "GROUP"
    const groupNameKey = findRealKey("GROUP NAME"); // เช่นจะได้ "Group Name"

    const updates = {
      [groupKey]: pickedGroup.group_code,
      [groupNameKey]: pickedGroup.group_name,
    };

    console.log(`Applying to row ${rowIndex}:`, updates);

    // 3. อัปเดตหน้าจอทันที (Optimistic Update)
    setSheetRows((prev) =>
      prev.map((r) => {
        if (r.row_index !== rowIndex) return r;

        // แปลง row_data จาก Text เป็น Object ก่อน
        let currentData = r.row_data || {};
        if (typeof currentData === "string") {
          try {
            currentData = JSON.parse(currentData);
          } catch (e) {
            currentData = {};
          }
        }

        // Return Object ใหม่ โดย Merge updates เข้าไป
        return {
          ...r,
          row_data: { ...currentData, ...updates },
        };
      }),
    );

    // 4. ส่งไปบันทึกที่ Backend
    try {
      await patchRowCells(activeSheetId, rowIndex, updates);
    } catch (e) {
      console.error("Save failed:", e);
      alert("บันทึกไม่สำเร็จ");
      // ถ้า Error ควรโหลดข้อมูลใหม่
      fetchSheetRows(activeSheetId, page, rowsLimit);
    }
  };

  // const saveAllDirty = async () => {
  //   if (!activeSheetId) return;
  //   const sheetId = Number(activeSheetId);

  //   const list = Object.values(dirtyCells);
  //   if (list.length === 0) return alert("ไม่มีรายการที่แก้ค้างไว้");

  //   const grouped = new Map();
  //   for (const it of list) {
  //     if (!grouped.has(it.row_index)) grouped.set(it.row_index, {});
  //     grouped.get(it.row_index)[it.col_name] = it.value;
  //   }

  //   try {
  //     setRowsLoading(true);
  //     setError("");

  //     for (const [row_index, updates] of grouped.entries()) {
  //       await api.patch(
  //         `/sheets/${sheetId}/rows/${row_index}/cells`,
  //         { updates },
  //         { headers: getAuthHeader() },
  //       );
  //     }

  //     setDirtyCells({});
  //     await fetchSheetRows(sheetId, page, rowsLimit);
  //     alert("บันทึกทั้งหมดแล้ว");
  //   } catch (err) {
  //     console.error(err);
  //     setError("บันทึกทั้งหมดไม่สำเร็จ");
  //   } finally {
  //     setRowsLoading(false);
  //   }
  // };

  // const discardAllDirty = () => {
  //   if (Object.keys(dirtyCells).length === 0) return;
  //   if (!window.confirm("ยกเลิกการแก้ไขที่ยังไม่บันทึกทั้งหมด?")) return;
  //   setDirtyCells({});
  //   cancelEditCell();
  // };

  // ===== LIFECYCLE =====
  useEffect(() => {
    setQueuePage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    if (!selectedFileId) {
      setRows([]);
      setQueueEnabled(false);
      setError("");
      return;
    }

    fetchQueue(queuePage, queueLimit, selectedFileId);
    fetchQueueSummary(selectedFileId); // ✅ ดึง summary ทุกครั้งที่ queue refresh

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFileId, queuePage, queueLimit, statusFilter]);
  useEffect(() => {
    fetchFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // เปลี่ยนไฟล์ -> โหลด sheets + reset sheet paging
  // เปลี่ยนไฟล์ -> โหลด sheets + reset sheet paging
  useEffect(() => {
    setQueuePage(1);
    setRows([]);
    setQueueHasMore(false);

    // setSheets([]); // ไม่ต้องเคลียร์ sheets ทันทีเพื่อให้ UI ไม่กระพริบหายวูบหนึ่ง (Optional)

    // 🔴 ลบบรรทัดนี้ออก หรือ Comment ไว้: setActiveSheetId(null);
    // เพราะเราต้องการให้มันจำค่าเดิมไว้ก่อน แล้วให้ fetchSheets ไปเช็คว่า ID นี้มีจริงในไฟล์นี้ไหม
    // setActiveSheetId(null);

    setColumns([]);
    setSheetRows([]);
    setPage(1);
    setRowsHasMore(false);

    if (!selectedFileId) return;

    setQueueHasMore(true);
    setRowsHasMore(true);
    setDirtyCells({});
    cancelEditCell();

    setQueueEnabled(false);

    fetchSheets(selectedFileId);
    fetchQueue(1, queueLimit, selectedFileId);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFileId]);

  // เปลี่ยนชีท -> โหลด columns + rows หน้า 1
  useEffect(() => {
    if (!activeSheetId) return;
    setPage(1);
    setRowsHasMore(true);
    setDirtyCells({});
    cancelEditCell();
    fetchColumns(activeSheetId);
    fetchSheetRows(activeSheetId, 1, rowsLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSheetId]);

  // เปลี่ยน limit ของ sheet rows -> รีเซ็ตหน้า 1 แล้วโหลดใหม่
  useEffect(() => {
    if (!activeSheetId) return;
    setPage(1);
    setDirtyCells({});
    cancelEditCell();
    fetchSheetRows(activeSheetId, 1, rowsLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowsLimit]);

  // ===== UPLOAD EXCEL =====
  const handleFileChange = (e) => {
    setFile(e.target.files[0] || null);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedCompanyId) return alert("กรุณาเลือกบริษัท (ลูกค้า) ก่อนอัปโหลดไฟล์");
    if (!file) return alert("กรุณาเลือกไฟล์ Excel");

    try {
      minimizedDuringWorkRef.current = false;

      setLoadingMinimized(false);

      setUploading(true);
      setError("");

      const dbForm = new FormData();
      dbForm.append("userId", userId);
      if (selectedCompanyId) {
        dbForm.append("company_id", selectedCompanyId);
      }
      dbForm.append("file", file);
      dbForm.append(
        "meta",
        JSON.stringify({
          userId,
          username,
          uploadedBy: username,
          note: `created by ${username || "someone"}`,
          originalFileName: file?.name,
          uploadedAt: new Date().toISOString(),
        }),
      );

      const saveRes = await api.post("/files", dbForm, {
        headers: {
          ...getAuthHeader(),
          "Content-Type": "multipart/form-data",
        },
      });

      const excelFileId = saveRes?.data?.id;
      if (!excelFileId)
        throw new Error("Upload DB สำเร็จแต่ไม่ได้ file id กลับมา");

      // alert("อัปโหลดไฟล์สำเร็จ (ยังไม่ส่งชีท)");
      showSuccess("อัปโหลดไฟล์สำเร็จ ✨");

      await fetchFiles();
      setSelectedFileId(String(excelFileId));
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";

      const sheetList = await waitForSheets(excelFileId, {
        retries: 12,
        delayMs: 800,
      });
      if (sheetList.length > 0) {
        setSheets(sheetList);
        setActiveSheetId(sheetList[0].id);
      } else {
        await fetchSheets(String(excelFileId));
      }

      setQueuePage(1);
      fetchQueue(1, queueLimit);
      fetchQueueSummary(); // ✅ refresh summary หลัง action
    } catch (err) {
      console.error(err);
      setError(err?.message || "อัปโหลดไฟล์ไม่สำเร็จ");
    } finally {
      setUploading(false);
      setLoadingMinimized(false);
    }
  };

  const startEdit = (row) => {
    setEditingId(row.queue_id);
    setEditForm({
      suggested_group_id: row.suggested_group_id
        ? String(row.suggested_group_id)
        : "",
      suggested_group_code: row.suggested_group_code || "",
      suggested_group_name: row.suggested_group_name || "",
      review_note: row.review_note || "", // ✅ โหลดค่า Note เดิม
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({
      suggested_group_id: "",
      suggested_group_code: "",
      suggested_group_name: "",
      review_note: "", // ✅ เคลียร์ค่า Note
    });
  };

  const saveEdit = async (queueId) => {
    try {
      // 1. อัปเดต Group
      await api.put(
        `/lead-group-review-queue/${queueId}/edit`,
        {
          suggested_group_id: editForm.suggested_group_id || null,
          suggested_group_code: editForm.suggested_group_code || null,
          suggested_group_name: editForm.suggested_group_name || null,
        },
        { headers: getAuthHeader() },
      );

      // 2. อัปเดต Review Note (เรียก API เส้นใหม่ที่เพิ่งเพิ่มไป)
      await api.put(
        `/lead-group-review-queue/${queueId}/note`,
        {
          review_note: editForm.review_note || null,
        },
        { headers: getAuthHeader() },
      );

      fetchQueue(queuePage, queueLimit);
      cancelEdit();
    } catch (err) {
      console.error(err);
      setError("บันทึกการแก้ไขไม่สำเร็จ");
    }
  };

  // ===== UPDATE STATUS =====
  const updateStatus = async (queueId, status, userId) => {
    if (!userId) {
      setError("กรุณาเข้าสู่ระบบก่อนทำรายการ");
      return;
    }

    try {
      await api.put(
        `/lead-group-review-queue/${queueId}/status`,
        { status, username },
        { headers: getAuthHeader() },
      );

            // ✅ หลัง approve/correct → apply final_group ลง Lead sheet (ไม่ใช่ activeSheetId)
      if (status === "approved" || status === "correct") {
        try {
          const leadSheet = sheets.find(s => String(s.sheet_name || '').toUpperCase() === 'LEAD');
          if (leadSheet) {
            await applyGroupsToSheet(leadSheet.id);
            // recompute Sum Lead จาก Lead ที่ apply แล้ว
            await api.post(
              `/adj/files/${selectedFileId}/recompute-lead`,
              {},
              { headers: getAuthHeader() }
            ).catch(() => {});
          }
        } catch (e) {
          console.warn("applyGroupsToSheet after approve failed:", e);
        }
      }

      fetchQueue(queuePage, queueLimit);
      fetchQueueSummary();

      // refresh active sheet rows (ไม่ว่าจะเป็น sheet ไหน)
      if (status === "approved" || status === "correct") {
        if (activeSheetId) {
          fetchSheetRows(activeSheetId, page, rowsLimit);
        }
        // refresh sheets meta ด้วย (row_count อาจเปลี่ยน)
        if (selectedFileId) fetchSheets(selectedFileId);
      }
    } catch (err) {
      console.error(err);
      setError("เปลี่ยนสถานะไม่สำเร็จ");
    }
  };

  // ===== table headers from columns =====
  const tableHeaders = useMemo(() => {
    if (!columns || columns.length === 0) return [];
    return columns
      .slice()
      .sort((a, b) => (a.column_index ?? 0) - (b.column_index ?? 0))
      .map((c) => c.column_name);
  }, [columns]);

  const dirtyCount = Object.keys(dirtyCells).length;
  const PdfPreviewModal = ({ url, onClose, onDownload }) => {
    if (!url) return null;

    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          background: "rgba(0,0,0,0.4)",
          zIndex: 99999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: "min(980px, 96vw)",
            height: "90vh",
            background: "#fff",
            borderRadius: 12,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              padding: 10,
              borderBottom: "1px solid #eee",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ fontWeight: 700 }}>🔍 PDF Preview</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={onClose}>ปิด</button>
              <button onClick={onDownload}>ดาวน์โหลด PDF</button>
            </div>
          </div>

          <iframe
            title="pdf-preview"
            src={url}
            style={{ width: "100%", height: "100%", border: "none" }}
          />
        </div>
      </div>
    );
  };

  /////////////////////////// return LeadGroupReview main /////////////////////////////////
  return (
    <div
      style={{
        padding: "24px 28px",
        fontFamily:
          "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        background: "#f5f6f8",
        minHeight: "100vh",
        color: "#1a1d23",
      }}
    >
      {(uploading || sendingSheet) && (
        <CuteLoadingOverlay
          text={uploading ? "กำลังอัปโหลดไฟล์..." : "กำลังส่งไปประมวลผล..."}
          minimized={loadingMinimized}
          onMinimize={() => {
            setLoadingMinimized(true);
            minimizedDuringWorkRef.current = true;
          }}
        />
      )}

      {successOverlay && (
        <CuteSuccessOverlay
          text={successOverlay.text}
          minimized={!!successOverlay.minimized}
          onClose={() => setSuccessOverlay(null)}
        />
      )}

      {/* ✅ Financial Dashboard Panel */}
      {showFinancialDashboard && (
        <FinancialDashboardPanel
          payload={financialPayload}
          loading={financialPayloadLoading}
          onClose={() => setShowFinancialDashboard(false)}
          onRefresh={handleOpenDashboard}
        />
      )}

      {/* Page Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 24,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <img
            src={excelIcon}
            alt="Excel"
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              objectFit: "cover",
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.10)",
            }}
          />
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: 22,
                fontWeight: 800,
                color: "#1a1d23",
                letterSpacing: "-0.3px",
              }}
            >
              Lead Group Review
            </h1>
            <div
              style={{
                fontSize: 13,
                color: "#6b7280",
                marginTop: 2,
                fontWeight: 500,
              }}
            >
              AI-Powered Excel Analysis & Financial Processing
            </div>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 12,
            color: "#9ca3af",
            fontWeight: 500,
          }}
        ></div>
      </div>

      {/* ===== UPLOAD + FILE PICKER ===== */}
      <div style={panelStyle}>
        <div style={panelHeaderStyle}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: "rgba(37, 99, 235, 0.08)",
                display: "grid",
                placeItems: "center",
                fontSize: 16,
              }}
            >
              📁
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: "#1a1d23" }}>
                Excel Manager
              </div>
              <div style={{ color: "#9ca3af", fontSize: 12, fontWeight: 500 }}>
                เลือกไฟล์ → เลือกชีท → แสดงข้อมูลทันที
              </div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {selectedFileId && (
              <button
                style={{
                  ...btnPrimary,
                  background: "#2563eb",
                  borderColor: "#2563eb",
                }}
                onClick={() =>
                  downloadExportFile(
                    selectedFileId,
                    selectedFile?.original_name,
                  )
                }
              >
                Export
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1.5fr",
            gap: 16,
          }}
        >
          {/* 1. การ์ดเลือกบริษัท (เพิ่มใหม่) */}
          <div style={cardStyle}>
            <div style={cardTitle}>เลือกบริษัท (ลูกค้า)</div>
            <div style={{ display: "flex", gap: 8 }}>
              <select
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                style={{ ...selectStyle, flex: 1 }}
                disabled={companiesLoading}
              >
                <option value="">-- เลือกบริษัท --</option>
                {companies.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} {c.branch ? `(${c.branch})` : ""}
                  </option>
                ))}
              </select>
              <button
                style={btn}
                onClick={fetchCompanies}
                disabled={companiesLoading}
                title="รีเฟรชรายชื่อบริษัท"
              >
                {companiesLoading ? "..." : "🔄"}
              </button>
            </div>
            {selectedCompanyId && (
              <div style={{ marginTop: 8, fontSize: 12, color: "#6b7280" }}>
                Company ID: {selectedCompanyId}
              </div>
            )}
          </div>
          <div style={cardStyle}>
            <div style={cardTitle}>อัปโหลดไฟล์</div>
            <form
              onSubmit={handleUpload}
              style={{ display: "flex", alignItems: "center", gap: 8 }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.xlsm"
                onChange={handleFileChange}
                style={{ flex: 1 }} // ✅ input กินพื้นที่ที่เหลือ
              />

              <button type="submit" disabled={uploading} style={btn}>
                {uploading ? "กำลังอัปโหลด..." : "อัปโหลด"}
              </button>
            </form>

            {error && (
              <div style={{ marginTop: 8, color: "#dc2626" }}>{error}</div>
            )}
          </div>

          <div style={cardStyle}>
            <div style={cardTitle}>เลือกไฟล์</div>

            {error && (
              <div style={{ marginTop: 8, color: "#dc2626" }}>
                {renderCell(error)}
              </div>
            )}

            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                style={{
                  ...selectStyle,
                  flex: 1, // ✅ กินพื้นที่ที่เหลือ
                  minWidth: 260, // ✅ กันเล็กเกิน (ปรับได้)
                }}
              >
                <option value="">-- เลือกไฟล์ --</option>
                {files.map((f) => (
                  <option key={f.id} value={String(f.id)}>
                    #{f.id} - {f.original_name} ({f.status})
                  </option>
                ))}
              </select>

              <button
                style={btn}
                onClick={fetchFiles}
                disabled={filesLoading}
                type="button"
              >
                {filesLoading ? "กำลังรีเฟรช..." : "รีเฟรช"}
              </button>

              <button
                style={btnDanger}
                onClick={deleteSelectedFile}
                disabled={!selectedFileId || filesDeleting}
                type="button"
              >
                {filesDeleting ? "กำลังลบ..." : "ลบไฟล์"}
              </button>
            </div>

            {selectedFile && (
              <div style={{ marginTop: 8, fontSize: 12, color: "#6b7280" }}>
                <div>Selected: {selectedFile.original_name}</div>
                <div>
                  Created:{" "}
                  {selectedFile.created_at
                    ? new Date(selectedFile.created_at).toLocaleString()
                    : "-"}
                </div>
              </div>
            )}
          </div>
        </div>

        

        {/* ===== SHEET TABS ===== */}
        <div style={{ ...panelStyle, marginTop: 16 }}>
          {!canShowQueue ? (
            <div style={{ color: "#6b7280", padding: "8px 10px" }}>
              กรุณาเลือกไฟล์ก่อน แล้วคิวจะแสดงที่นี่
            </div>
          ) : (
            <>
              <div style={panelHeaderStyle}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <button
                    type="button"
                    style={triBtn}
                    onClick={() => setQueueCollapsed((v) => !v)}
                    title={queueCollapsed ? "แสดงคิว" : "ซ่อนคิว"}
                  >
                    <span
                      style={{
                        ...triIcon,
                        transform: queueCollapsed
                          ? "rotate(-90deg)"
                          : "rotate(0deg)",
                      }}
                    >
                      ▾
                    </span>
                    {queueCollapsed ? "แสดงคิว" : "ซ่อนคิว"}
                  </button>

                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>
                      Lead Group Review Queue
                    </div>
                    <div style={{ color: "#6b7280", fontSize: 12 }}>
                      แสดง {queueLimit} รายการ / หน้า (หน้า {queuePage})
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <label style={{ fontSize: 12, color: "#6b7280" }}>
                    Status:&nbsp;
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      style={selectSmall}
                      disabled={queueCollapsed}
                    >
                      <option value="">ทั้งหมด</option>
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ fontSize: 12, color: "#6b7280" }}>
                    Limit:&nbsp;
                    <select
                      value={queueLimit}
                      onChange={(e) => {
                        const v = Number(e.target.value) || 10;
                        setQueuePage(1);
                        setQueueLimit(v);
                      }}
                      style={selectSmall}
                      disabled={queueCollapsed}
                    >
                      {[10, 20, 50, 100].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    style={btn}
                    type="button"
                    disabled={loading || queueCollapsed}
                    onClick={() => fetchQueue(queuePage, queueLimit)}
                  >
                    รีเฟรช
                  </button>
                </div>
              </div>

              {error && <p style={{ color: "#dc2626" }}>{renderCell(error)}</p>}

              {loading && <p style={{ color: "#6b7280" }}>กำลังโหลด...</p>}
              {rows.length === 0 && !loading && (
                <p style={{ color: "#6b7280" }}>ยังไม่มีข้อมูล</p>
              )}

              {!queueCollapsed && rows.length > 0 && (
                <>
                  <div
                    style={{
                      overflowX: "auto",
                      overflowY: "auto",
                      maxHeight: 520,
                      border: "1px solid #eee",
                      borderRadius: 12,
                    }}
                  >
                    <table style={excelTable}>
                      {/* ✅ คุมความกว้างคอลัมน์ */}
                      <colgroup>
                        <col style={{ width: 90 }} />
                        <col style={{ width: 140 }} />
                        <col style={{ width: 220 }} />
                        <col style={{ width: 520 }} /> {/* Reason */}
                        <col style={{ width: 320 }} />
                        <col style={{ width: 240 }} />
                        <col style={{ width: 120 }} />
                        <col style={{ width: 220 }} />
                      </colgroup>

                      <thead>
                        <tr>
                          <th style={excelTh}>Queue ID</th>
                          <th style={excelTh}>Account Code</th>
                          <th style={excelTh}>Account Name</th>
                          <th style={excelTh}>Reason</th>
                          <th style={excelTh}>Suggested Group</th>
                          <th style={excelTh}>Review Note</th>
                          <th style={excelTh}>Status</th>
                          <th style={excelTh}>Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {(statusFilter === ""
                          ? sortByStatusOrder(rows)
                          : rows
                        ).map((row) => {
                          const isEditing = editingId === row.queue_id;
                          // const expanded = !!expandedReasons[row.queue_id];

                          return (
                            <tr key={row.queue_id}>
                              <td style={excelTd}>{row.queue_id}</td>
                              <td style={excelTd}>{row.account_code}</td>
                              <td style={excelTd}>{row.account_name}</td>

                              {/* ✅ Reason: ย่อ/ขยาย */}
                              <td style={excelTd}>{row.reason}</td>

                              <td style={excelTd}>
                                {isEditing ? (
                                  <select
                                    value={String(
                                      editForm.suggested_group_id || "",
                                    )}
                                    onChange={handleGroupSelect}
                                    style={selectStyle}
                                  >
                                    <option value="">-- เลือก Group --</option>
                                    {groups.map((g) => (
                                      <option key={g.id} value={String(g.id)}>
                                        {g.group_code} - {g.group_name}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <>
                                    <div style={{ fontWeight: 600 }}>
                                      {row.suggested_group_code}
                                    </div>
                                    <small style={{ color: "#6b7280" }}>
                                      {row.suggested_group_name}
                                    </small>
                                  </>
                                )}
                              </td>

                              {/* ✅ Review Note (ไม่คั่นระหว่าง Suggested Group กับ Status) */}
                              <td style={excelTd}>
                                {isEditing ? (
                                  <textarea
                                    value={editForm.review_note || ""}
                                    onChange={(e) =>
                                      setEditForm((prev) => ({
                                        ...prev,
                                        review_note: e.target.value,
                                      }))
                                    }
                                    placeholder="ใส่หมายเหตุสำหรับการรีวิว..."
                                    rows={3}
                                    style={{
                                      width: "100%",
                                      border: "1px solid #e5e7eb",
                                      borderRadius: 8,
                                      padding: "8px 10px",
                                      fontSize: 13,
                                      outline: "none",
                                      resize: "vertical",
                                      fontFamily: "inherit",
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                  />
                                ) : (
                                  <div
                                    style={{
                                      whiteSpace: "pre-wrap",
                                      color: row.review_note
                                        ? "#111827"
                                        : "#9ca3af",
                                    }}
                                  >
                                    {row.review_note ? row.review_note : "—"}
                                  </div>
                                )}
                              </td>

                              <td style={excelTd}>
                                <span style={statusPill(row.status)}>
                                  {row.status}
                                </span>
                              </td>

                              <td style={excelTd}>
                                {isEditing ? (
                                  <div style={{ display: "flex", gap: 8 }}>
                                    <button
                                      style={btnPrimary}
                                      onClick={() => saveEdit(row.queue_id)}
                                    >
                                      บันทึก
                                    </button>
                                    <button style={btn} onClick={cancelEdit}>
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    style={btn}
                                    onClick={() => startEdit(row)}
                                  >
                                    แก้ไข
                                  </button>
                                )}

                                <div
                                  style={{
                                    marginTop: 8,
                                    display: "flex",
                                    gap: 8,
                                  }}
                                >
                                  <button
                                    style={btnPrimary}
                                    onClick={() =>
                                      updateStatus(
                                        row.queue_id,
                                        "approved",
                                        userId,
                                      )
                                    }
                                  >
                                    Approve
                                  </button>
                                  <button
                                    style={btnDanger}
                                    onClick={() =>
                                      updateStatus(
                                        row.queue_id,
                                        "rejected",
                                        userId,
                                      )
                                    }
                                  >
                                    Reject
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Queue pagination */}
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      marginTop: 8,
                      alignItems: "center",
                    }}
                  >
                    <button
                      style={btn}
                      disabled={queuePage === 1 || loading}
                      onClick={() => setQueuePage((p) => Math.max(1, p - 1))}
                      type="button"
                    >
                      ◀ ก่อนหน้า
                    </button>

                    <span style={{ color: "#6b7280", fontSize: 12 }}>
                      หน้า {queuePage}
                    </span>

                    <button
                      style={btn}
                      disabled={!queueHasMore || loading}
                      onClick={() => setQueuePage((p) => p + 1)}
                      type="button"
                    >
                      ถัดไป ▶
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* ===== SHEETS ===== */}
        <div style={{ marginTop: 12 }}>
          {!canShowSheets ? (
            <div style={{ color: "#6b7280", padding: "8px 10px" }}>
              กรุณาเลือกไฟล์ก่อน แล้วค่อยเลือกชีทเพื่อแสดงตาราง
            </div>
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div style={{ fontWeight: 700 }}>Sheets</div>

                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  {isInputSheet && (
                    <>
                     <button
                    type="button"
                    style={{
                      ...btnPrimary,
                      background: "#1a1d23",
                      borderColor: "#1a1d23",
                    }}
                    disabled={!activeSheetId || sendingSheet}
                    onClick={sendActiveSheetToProcess}
                  >
                    {sendingSheet ? "กำลังส่ง..." : "ส่งชีทนี้ไปประมวลผล"}
                  </button>

                    </>
                  )}
                 
                  {isLeadSheet && (
                    <>
                     <button
                    type="button"
                    style={{
                      ...btnPrimary,
                      background: "#1a1d23",
                      borderColor: "#1a1d23",
                    }}
                    disabled={!activeSheetId || sendingSheet}
                    onClick={sendActiveSheetToProcess}
                  >
                    {sendingSheet ? "กำลังส่ง..." : "ส่งชีทนี้ไปประมวลผล"}
                  </button>

                      <input
                        type="file"
                        accept=".xlsx,.xls,.xlsm"
                        ref={leadFileInputRef}
                        style={{ display: "none" }}
                        onChange={handleUploadLeadToN8n}
                      />

                      <button
                        type="button"
                        style={{
                          ...btnPrimary,
                          background: "#059669",
                          borderColor: "#059669",
                        }}
                        disabled={uploading}
                        onClick={() => leadFileInputRef.current?.click()}
                      >
                        {uploading
                          ? "กำลังนำเข้า..."
                          : "📥 Import ไฟล์ Lead (สร้าง YP1)"}
                      </button>
                    </>
                  )}

    

                  {isSumLeadSheet && (
                    <>
                      {/* ปุ่มใหม่สำหรับเปิด Modal เลือกเพิ่มหลายหมายเหตุ */}

                      <button
      type="button"
      style={{
        ...btnPrimary,
        background: "#0f766e", // สีเขียวเข้ม
        borderColor: "#0f766e",
      }}
      disabled={!selectedFileId}
      onClick={() => setShowCoverModal(true)}
    >
      📑 ตั้งค่าหน้าปก/ผู้สอบบัญชี
    </button>
                      <button
                        type="button"
                        style={{
                          ...btnPrimary,
                          background: "#2563eb", // สีน้ำเงิน
                          borderColor: "#2563eb",
                        }}
                        disabled={!activeSheetId || sheetRows.length === 0}
                        onClick={() => setShowMultiNoteModal(true)}
                      >
                        📝 เพิ่มหมายเหตุ (เลือกหลายรายการ)
                      </button>

                      <button
                        type="button"
                        style={{
                          ...btnPrimary,
                          background: "#8b5cf6", // สีม่วงอ่อนให้ดูแตกต่าง
                          borderColor: "#8b5cf6",
                        }}
                        disabled={!selectedCompanyId || !selectedFileId}
                        onClick={() => setShowNotesManagerModal(true)}
                      >
                        ⚙️ จัดการ/แก้ไขหมายเหตุ
                      </button>

                      {/* ✅ Queue Status Badge */}
                      {queueSummary.total > 0 && (
                        <div style={{
                          display: "inline-flex", alignItems: "center", gap: 6,
                          padding: "5px 12px", borderRadius: 8, fontSize: 12,
                          background: queueSummary.can_generate ? "#dcfce7" : "#fef3c7",
                          color: queueSummary.can_generate ? "#166534" : "#92400e",
                          border: `1px solid ${queueSummary.can_generate ? "#86efac" : "#fcd34d"}`,
                          fontWeight: 600,
                        }}>
                          {queueSummary.can_generate
                            ? `✅ Review ครบแล้ว (${queueSummary.approved + queueSummary.correct} รายการ)`
                            : `⏳ Review ค้าง: pending ${queueSummary.pending} | edited ${queueSummary.edited} | rejected ${queueSummary.rejected}`}
                        </div>
                      )}

                      <button
                        type="button"
                        style={{
                          ...btnPrimary,
                          background: "#059669",
                          borderColor: "#059669",
                        }}
                        disabled={!selectedFileId || loading || (queueSummary.total > 0 && !queueSummary.can_generate)}
                        title={queueSummary.total > 0 && !queueSummary.can_generate ? `ยังมี queue ค้างอยู่ ${queueSummary.pending + queueSummary.edited + queueSummary.rejected} รายการ กรุณา review ให้ครบก่อน` : ""}
                        onClick={handlePrintFinancialPDF}
                      >
                        {queueSummary.total > 0 && !queueSummary.can_generate
                          ? `🔒 Print Official Balance Sheet (review ค้าง ${queueSummary.pending + queueSummary.edited + queueSummary.rejected})`
                          : "📄 Print Official Balance Sheet"}
                      </button>

                      {/* ✅ Financial Dashboard Button */}
                      <button
                        type="button"
                        style={{
                          ...btnPrimary,
                          background: "#7c3aed",
                          borderColor: "#7c3aed",
                        }}
                        disabled={!selectedFileId || loading}
                        onClick={handleOpenDashboard}
                      >
                        📊 Financial Dashboard
                      </button>

                      {/* ✅ ปุ่ม Download Word ทั้ง 3 ชุด */}
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {[
                          { label: "📑 ปกงบ (.docx)",         tpl: "cover"   },
                          { label: "✍️ รายงานผู้สอบ (.docx)", tpl: "auditor" },
                          { label: "📝 หมายเหตุ (.docx)",      tpl: "notes"   },
                        ].map(({ label, tpl }) => (
                          <button
                            key={tpl}
                            type="button"
                            style={{
                              ...btnPrimary,
                              background: "#1e40af",
                              borderColor: "#1e40af",
                              fontSize: 12,
                              padding: "7px 13px",
                            }}
                            disabled={!selectedFileId || loading || (queueSummary.total > 0 && !queueSummary.can_generate)}
                            title={queueSummary.total > 0 && !queueSummary.can_generate ? `review queue ให้ครบก่อน (ค้าง ${queueSummary.pending + queueSummary.edited + queueSummary.rejected})` : ""}
                            onClick={() => handleDownloadWord(tpl)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      
                    </>
                  )}

                  <button
                    type="button"
                    style={btn}
                    disabled={!selectedFileId || sheetsLoading}
                    onClick={() => fetchSheets(selectedFileId)}
                  >
                    {sheetsLoading ? "โหลดชีท..." : "รีเฟรชชีท"}
                  </button>

                  {/* ✅ Apply final_group → Recompute Sum Lead */}
                  {queueSummary.total > 0 && (
                    <button
                      type="button"
                      style={{
                        ...btn,
                        background: queueSummary.can_generate ? "#1e40af" : "#9ca3af",
                        color: "#fff",
                        borderColor: queueSummary.can_generate ? "#1e40af" : "#9ca3af",
                        fontWeight: 600,
                        cursor: queueSummary.can_generate ? "pointer" : "not-allowed",
                      }}
                      disabled={!queueSummary.can_generate || loading}
                      title={queueSummary.can_generate ? "Apply group ลง Lead + Recompute Sum Lead" : "Review ให้ครบก่อน"}
                      onClick={handleApplyAndRecompute}
                    >
                      {loading ? "⏳ ประมวลผล..." : "⚡ Apply → Recompute Sum Lead"}
                    </button>
                  )}

                  {/* <button
                    type="button"
                    style={btnPrimary}
                    disabled={!activeSheetId || dirtyCount === 0 || rowsLoading}
                    onClick={saveAllDirty}
                    title="บันทึกทุก cell ที่แก้ค้างไว้"
                  >
                    Save All ({dirtyCount})
                  </button> */}

                  {/* <button
                    type="button"
                    style={btn}
                    disabled={dirtyCount === 0}
                    onClick={discardAllDirty}
                    title="ยกเลิกทุกการแก้ที่ยังไม่บันทึก"
                  >
                    Discard ({dirtyCount})
                  </button> */}
                </div>
              </div>

              {sheetsError && (
                <div style={{ color: "#dc2626", marginTop: 6 }}>
                  {sheetsError}
                </div>
              )}

              {/* tabs */}
              <div style={tabsBarStyle}>
                {sheets.length === 0 && !sheetsLoading && (
                  <div style={{ color: "#6b7280", padding: "8px 10px" }}>
                    ยังไม่มีชีท (หรือ parse ยังไม่เสร็จ)
                  </div>
                )}

                {sheets
  .filter((sh) => String(sh.sheet_name || "").toUpperCase() !== "ADJ")
  .map((sh) => {
    const active = Number(activeSheetId) === Number(sh.id);
    return (
      <button
        key={sh.id}
        type="button"
        onClick={() => setActiveSheetId(sh.id)}
        style={{ ...tabStyle, ...(active ? tabActiveStyle : {}) }}
        title={`rows: ${sh.row_count ?? "-"} cols: ${sh.col_count ?? "-"}`}
      >
        {sh.sheet_name || `Sheet ${Number(sh.sheet_index) + 1}`}
      </button>
    );
  })}
              </div>

              {/* active sheet content */}
              <div style={{ ...cardStyle, marginTop: 10 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div
                    style={{ display: "flex", gap: 8, alignItems: "center" }}
                  >
                    <button
                      type="button"
                      style={btn}
                      onClick={() => setShowSheetEditor((v) => !v)}
                    >
                      {showSheetEditor
                        ? "ซ่อนแก้ชีท/คอลัมน์ ▲"
                        : "แก้ชีท/คอลัมน์ ▼"}
                    </button>

                    {/* ✅ ปุ่มซ่อน/แสดงตาราง (เหมือน Queue) */}
                    <button
                      type="button"
                      style={triBtn}
                      onClick={() => setSheetCollapsed((v) => !v)}
                      title={sheetCollapsed ? "แสดงตาราง" : "ซ่อนตาราง"}
                    >
                      <span
                        style={{
                          ...triIcon,
                          transform: sheetCollapsed
                            ? "rotate(-90deg)"
                            : "rotate(0deg)",
                        }}
                      >
                        ▾
                      </span>
                      {sheetCollapsed ? "แสดงตาราง" : "ซ่อนตาราง"}
                    </button>
                  </div>

                  <div>
                    <div style={cardTitle}>
                      {activeSheet?.sheet_name || "เลือกชีท"}
                    </div>
                    {activeSheet && (
                      <div style={{ fontSize: 12, color: "#6b7280" }}>
                        sheetId: {activeSheet.id} | rows:{" "}
                        {activeSheet.row_count ?? "-"} | cols:{" "}
                        {activeSheet.col_count ?? "-"}
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    <label style={{ fontSize: 12, color: "#6b7280" }}>
                      Limit:&nbsp;
                      <select
                        value={rowsLimit}
                        onChange={(e) =>
                          setRowsLimit(Number(e.target.value) || 10)
                        }
                        style={selectSmall}
                      >
                        {[10, 20, 50, 100].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      style={btn}
                      disabled={!activeSheetId || columnsLoading}
                      onClick={() => fetchColumns(activeSheetId)}
                    >
                      {columnsLoading ? "โหลดคอลัมน์..." : "รีเฟรชคอลัมน์"}
                    </button>

                    <button
                      type="button"
                      style={btn}
                      disabled={!activeSheetId || rowsLoading}
                      onClick={() =>
                        fetchSheetRows(activeSheetId, page, rowsLimit)
                      }
                    >
                      {rowsLoading ? "โหลดแถว..." : "รีเฟรชแถว"}
                    </button>
                  </div>
                </div>

                {columnsError && (
                  <div style={{ color: "#dc2626", marginTop: 8 }}>
                    {columnsError}
                  </div>
                )}
                {rowsError && (
                  <div style={{ color: "#dc2626", marginTop: 8 }}>
                    {rowsError}
                  </div>
                )}

                {/* ===== NEW: Sheet & Column Editor ===== */}
                {showSheetEditor && (
                  <div
                    style={{
                      marginTop: 10,
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 12,
                    }}
                  >
                    {/* Rename Sheet */}
                    <div style={cardStyle}>
                      <div style={{ ...cardTitle, marginBottom: 6 }}>
                        แก้ชื่อชีท
                      </div>
                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <input
                          value={sheetNameDraft}
                          onChange={(e) => setSheetNameDraft(e.target.value)}
                          placeholder="ชื่อชีทใหม่"
                          style={{
                            ...cellInputStyle,
                            height: 40, // ✅ สูงเท่าปุ่ม
                            minWidth: 220,
                            flex: 1, // ✅ ให้ input กินพื้นที่ที่เหลือ
                          }}
                        />

                        <button
                          type="button"
                          style={sheetBtnPrimary}
                          disabled={!activeSheetId || renamingSheet}
                          onClick={renameSheet}
                        >
                          💾{" "}
                          {renamingSheet ? "กำลังบันทึก..." : "บันทึกชื่อชีท"}
                        </button>

                        <button
                          type="button"
                          style={sheetBtnPrimary}
                          disabled={!selectedFileId || creatingSheet}
                          onClick={createSheet}
                        >
                          ➕ {creatingSheet ? "กำลังเพิ่มชีท..." : "เพิ่มชีท"}
                        </button>

                        <button
                          type="button"
                          style={sheetBtnDanger}
                          disabled={
                            !activeSheetId || deletingSheet || deletingAllSheets
                          }
                          onClick={() => deleteActiveSheet({ all: false })}
                        >
                          🗑️ {deletingSheet ? "กำลังลบ..." : "ลบชีทนี้"}
                        </button>

                        <button
                          type="button"
                          style={sheetBtnDanger}
                          disabled={
                            !selectedFileId ||
                            sheets.length === 0 ||
                            deletingAllSheets ||
                            deletingSheet
                          }
                          onClick={() => deleteActiveSheet({ all: true })}
                        >
                          🧨{" "}
                          {deletingAllSheets
                            ? "กำลังลบทั้งหมด..."
                            : "ลบชีททั้งหมด"}
                        </button>
                      </div>

                      <div
                        style={{ fontSize: 12, color: "#6b7280", marginTop: 6 }}
                      >
                        ใช้ API: PUT /api/sheets/:sheetId
                      </div>
                    </div>

                    {/* Columns Editor */}
                    <div style={cardStyle}>
                      <div style={{ ...cardTitle, marginBottom: 6 }}>
                        แก้คอลัมน์
                      </div>

                      {/* Add column */}
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <input
                          value={newColName}
                          onChange={(e) => setNewColName(e.target.value)}
                          placeholder="ชื่อคอลัมน์ใหม่"
                          style={{ ...cellInputStyle, minWidth: 160 }}
                        />
                        <button
                          type="button"
                          style={btnPrimary}
                          disabled={!activeSheetId || addingCol}
                          onClick={addColumn}
                        >
                          {addingCol ? "กำลังเพิ่ม..." : "เพิ่มคอลัมน์"}
                        </button>
                      </div>

                      <hr
                        style={{
                          border: "none",
                          borderTop: "1px solid #eee",
                          margin: "10px 0",
                        }}
                      />

                      {/* Rename column */}
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <select
                          value={renameColId}
                          onChange={(e) => {
                            const v = e.target.value;
                            setRenameColId(v);
                            const c = columns.find(
                              (x) => String(x.id) === String(v),
                            );
                            setRenameColNewName(c?.column_name || "");
                            setRenameColType(c?.data_type || "");
                          }}
                          style={{ ...selectSmall, minWidth: 200 }}
                        >
                          <option value="">
                            -- เลือกคอลัมน์ที่จะเปลี่ยนชื่อ --
                          </option>
                          {columns
                            .slice()
                            .sort(
                              (a, b) =>
                                (a.column_index ?? 0) - (b.column_index ?? 0),
                            )
                            .map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                [{c.column_index}] {c.column_name}
                              </option>
                            ))}
                        </select>

                        <input
                          value={renameColNewName}
                          onChange={(e) => setRenameColNewName(e.target.value)}
                          placeholder="ชื่อใหม่"
                          style={{ ...cellInputStyle, minWidth: 160 }}
                        />

                        <button
                          type="button"
                          style={btnPrimary}
                          disabled={
                            !activeSheetId || !renameColId || renamingCol
                          }
                          onClick={renameColumn}
                          title="จะ migrate key ใน row_data ให้ด้วย (rename_in_rows=true)"
                        >
                          {renamingCol
                            ? "กำลังบันทึก..."
                            : "เปลี่ยนชื่อคอลัมน์"}
                        </button>
                      </div>

                      <hr
                        style={{
                          border: "none",
                          borderTop: "1px solid #eee",
                          margin: "10px 0",
                        }}
                      />

                      {/* Delete column */}
                      <div
                        style={{
                          display: "flex",
                          gap: 8,
                          flexWrap: "wrap",
                          alignItems: "center",
                        }}
                      >
                        <select
                          value={deleteColId}
                          onChange={(e) => setDeleteColId(e.target.value)}
                          style={{ ...selectSmall, minWidth: 240 }}
                        >
                          <option value="">-- เลือกคอลัมน์ที่จะลบ --</option>
                          {columns
                            .slice()
                            .sort(
                              (a, b) =>
                                (a.column_index ?? 0) - (b.column_index ?? 0),
                            )
                            .map((c) => (
                              <option key={c.id} value={String(c.id)}>
                                [{c.column_index}] {c.column_name}
                              </option>
                            ))}
                        </select>

                        <button
                          type="button"
                          style={btnDanger}
                          disabled={
                            !activeSheetId || !deleteColId || deletingCol
                          }
                          onClick={deleteColumn}
                        >
                          {deletingCol ? "กำลังลบ..." : "ลบคอลัมน์"}
                        </button>
                      </div>

                      <div
                        style={{ fontSize: 12, color: "#6b7280", marginTop: 6 }}
                      >
                        ใช้ API: POST /columns, PATCH /columns/:colId, DELETE
                        /columns/:colId
                      </div>
                    </div>
                  </div>
                )}

                {/* ✅ SHEET TABLE (ซ่อน/แสดงได้) */}
                {sheetCollapsed ? (
                  <div style={{ color: "#6b7280", padding: "10px 6px" }}>
                    ตารางถูกซ่อนอยู่ (กด “แสดงตาราง” เพื่อเปิด)
                  </div>
                ) : (
                  <>
                    <div style={{ marginTop: 10, overflowX: "auto" }}>
                      {columnsLoading || rowsLoading ? (
                        <div style={{ padding: 10, color: "#6b7280" }}>
                          กำลังโหลดข้อมูล...
                        </div>
                      ) : tableHeaders.length === 0 ? (
                        <div style={{ padding: 10, color: "#6b7280" }}>
                          ไม่มีคอลัมน์
                        </div>
                      ) : (
                        <table style={excelTable}>
                          <thead>
                            <tr>
                              {tableHeaders.map((h) => (
                                <th key={`hdr-${h}`} style={excelHeaderTh}>
                                  <div style={excelHeaderCell}>
                                    <span>{h}</span>
                                    <span style={excelFilterIcon}>▾</span>
                                  </div>
                                </th>
                              ))}
                              
                             
                            </tr>
                          </thead>

                          <tbody>
                            {sheetRows.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={tableHeaders.length}
                                  style={excelTd}
                                >
                                  ไม่มีข้อมูล
                                </td>
                              </tr>
                            ) : (
                              sheetRows.map((r) => {
                                const obj = getRowObj(r); // แปลงข้อมูลแถวเป็น Object

                                return (
                                  <tr key={r.row_index}>
                                    {tableHeaders.map((h) => {
                                      // --- เริ่มส่วนตรวจสอบเงื่อนไข ---

                                      // 1. กำลังแก้ช่องนี้อยู่ไหม?
                                      const isEditing =
                                        editingCell?.row_index ===
                                        r.row_index &&
                                        editingCell?.col_name === h;

                                      // 2. เป็นชีท Lead หรือไม่? (แปลงเป็นตัวพิมพ์ใหญ่หมด เพื่อกันพลาด)
                                      const sheetName = String(
                                        activeSheet?.sheet_name || "",
                                      ).toUpperCase();
                                      const isLeadSheet =
                                        sheetName.includes("LEAD");

                                      // 3. เป็นคอลัมน์ Group หรือ Group Name หรือไม่?
                                      const colName = String(h || "")
                                        .toUpperCase()
                                        .trim();
                                      const isTargetCol =
                                        colName === "GROUP" ||
                                        colName === "GROUP NAME";

                                      // สรุป: ต้องโชว์ Dropdown ไหม?
                                      const showDropdown =
                                        isEditing && isLeadSheet && isTargetCol;

                                      // --- จบส่วนตรวจสอบ ---

                                      return (
                                        <td
                                          key={`${r.row_index}-${h}`}
                                          style={{
                                            ...excelTd,
                                            ...(isEditing
                                              ? excelTdEditing
                                              : {}),
                                            ...(dirtyCells[
                                              getCellKey(r.row_index, h)
                                            ]
                                              ? excelTdDirty
                                              : {}),
                                          }}
                                          onClick={() => {
                                            if (!isEditing)
                                              startEditCell(
                                                r.row_index,
                                                h,
                                                obj?.[h],
                                              );
                                          }}
                                        >
                                          {isEditing ? (
                                            showDropdown ? (
                                              // ✅ แสดง Dropdown (Select)
                                              <select
                                                autoFocus
                                                style={{
                                                  width: "100%",
                                                  border: "none",
                                                  background: "transparent",
                                                  height: "38px",
                                                  cursor: "pointer",
                                                  fontWeight: "bold",
                                                  color: "#2563eb",
                                                }}
                                                onClick={(e) =>
                                                  e.stopPropagation()
                                                }
                                                // หาค่าเริ่มต้น
                                                defaultValue={(() => {
                                                  const val = String(
                                                    obj?.[h] || "",
                                                  ).trim();
                                                  const found = groups.find(
                                                    (g) =>
                                                      colName === "GROUP"
                                                        ? g.group_code == val
                                                        : g.group_name == val,
                                                  );
                                                  return found ? found.id : "";
                                                })()}
                                                onChange={(e) => {
                                                  const gId = e.target.value;
                                                  const picked = groups.find(
                                                    (x) =>
                                                      String(x.id) ===
                                                      String(gId),
                                                  );
                                                  if (picked) {
                                                    applyGroupPairToRow(
                                                      r.row_index,
                                                      picked,
                                                    ); // เรียกฟังก์ชันอัปเดต
                                                    cancelEditCell(); // ปิดโหมดแก้ไข
                                                  }
                                                }}
                                                onBlur={() =>
                                                  setTimeout(
                                                    cancelEditCell,
                                                    200,
                                                  )
                                                } // หน่วงเวลาเล็กน้อยกันปิดก่อนเลือก
                                              >
                                                <option value="">
                                                  -- เลือก Group --
                                                </option>
                                                {groups.map((g) => (
                                                  <option
                                                    key={g.id}
                                                    value={g.id}
                                                  >
                                                    {g.group_code} -{" "}
                                                    {g.group_name}
                                                  </option>
                                                ))}
                                              </select>
                                            ) : (
                                              // ❌ แสดง Input ปกติ
                                              <input
                                                autoFocus
                                                value={cellDraft}
                                                onChange={(e) =>
                                                  setCellDraft(e.target.value)
                                                }
                                                style={cellInputStyle}
                                                onBlur={() =>
                                                  commitCellDraft({
                                                    sheetId:
                                                      Number(activeSheetId),
                                                    row_index: r.row_index,
                                                    col_name: h,
                                                  })
                                                }
                                                onKeyDown={(e) => {
                                                  if (e.key === "Enter")
                                                    commitCellDraft({
                                                      sheetId:
                                                        Number(activeSheetId),
                                                      row_index: r.row_index,
                                                      col_name: h,
                                                    });
                                                  if (e.key === "Escape")
                                                    cancelEditCell();
                                                }}
                                              />
                                            )
                                          ) : (
                                            // แสดงค่าปกติ (Text)
                                            getCellDisplayValue(
                                              r.row_index,
                                              h,
                                              obj?.[h],
                                            )
                                          )}
                                        </td>
                                      );
                                    })}
                                   
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      )}
                    </div>

                    {/* ✅ pagination (ซ่อนพร้อมตาราง) */}
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        marginTop: 8,
                        alignItems: "center",
                      }}
                    >
                      <button
                        style={btn}
                        disabled={page === 1 || rowsLoading || !activeSheetId}
                        onClick={() => {
                          const next = Math.max(1, page - 1);
                          setPage(next);
                          fetchSheetRows(activeSheetId, next, rowsLimit);
                        }}
                        type="button"
                      >
                        ◀ ก่อนหน้า
                      </button>

                      <span style={{ color: "#6b7280", fontSize: 12 }}>
                        หน้า {page} (limit {rowsLimit})
                      </span>

                      <button
                        style={btn}
                        disabled={!rowsHasMore || rowsLoading || !activeSheetId}
                        onClick={() => {
                          const next = page + 1;
                          setPage(next);
                          fetchSheetRows(activeSheetId, next, rowsLimit);
                        }}
                        type="button"
                      >
                        ถัดไป ▶
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <AddMultipleNotesModal
        open={showMultiNoteModal}
        onClose={() => setShowMultiNoteModal(false)}
        sumLeadRows={sheetRows}
        onSubmit={handleSendToN8nNotes}
        loading={rowsLoading}
      />
      <FinancialNotesManagerModal
        open={showNotesManagerModal}
        onClose={() => setShowNotesManagerModal(false)}
        companyId={selectedCompanyId}
        fileId={selectedFileId}
        year={currentFinancialYear}
        getAuthHeader={getAuthHeader}
        api={api}
      />

      <DocumentCoverModal 
        open={showCoverModal}
        onClose={() => setShowCoverModal(false)}
        fileId={selectedFileId}
        getAuthHeader={getAuthHeader}
        api={api}
      />
    </div>
  );
};

// ===== STYLES — Modern Professional Redesign =====

const btn = {
  border: "1px solid #e5e7eb",
  background: "#fff",
  padding: "8px 14px",
  borderRadius: 8,
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 500,
  color: "#374151",
  transition: "all 180ms ease",
  fontFamily: "inherit",
  lineHeight: "20px",
};

const btnPrimary = {
  ...btn,
  border: "1px solid #1a1d23",
  background: "#1a1d23",
  color: "#fff",
};

const btnDanger = {
  ...btn,
  border: "1px solid #dc2626",
  background: "#dc2626",
  color: "#fff",
};

// ✅ ปุ่ม action ใน Sheet Editor
const sheetActionBtnBase = {
  height: 38,
  padding: "0 16px",
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 500,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
  lineHeight: "38px",
  whiteSpace: "nowrap",
  minWidth: 120,
  cursor: "pointer",
  fontFamily: "inherit",
  transition: "all 180ms ease",
};

const sheetBtn = {
  ...btn,
  ...sheetActionBtnBase,
};

const sheetBtnPrimary = {
  ...btnPrimary,
  ...sheetActionBtnBase,
};

const sheetBtnDanger = {
  ...btnDanger,
  ...sheetActionBtnBase,
};

const triBtn = {
  border: "1px solid #e5e7eb",
  background: "#fff",
  borderRadius: 8,
  padding: "6px 12px",
  cursor: "pointer",
  fontSize: 13,
  fontWeight: 500,
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  color: "#374151",
  transition: "all 180ms ease",
  fontFamily: "inherit",
};

const triIcon = {
  display: "inline-block",
  transition: "transform 180ms cubic-bezier(0.4, 0, 0.2, 1)",
  fontSize: 12,
  lineHeight: "12px",
  color: "#9ca3af",
};

const loadingOverlay = {
  position: "fixed",
  inset: 0,
  background: "rgba(15, 17, 23, 0.4)",
  backdropFilter: "blur(8px)",
  WebkitBackdropFilter: "blur(8px)",
  zIndex: 9999,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
  animation: "fadeIn 200ms ease-out",
};

const loadingCard = {
  width: "min(400px, 92vw)",
  borderRadius: 16,
  background: "#fff",
  border: "1px solid #e5e7eb",
  boxShadow: "0 20px 60px rgba(0,0,0,0.12), 0 4px 12px rgba(0,0,0,0.06)",
  padding: "24px 24px 20px",
  animation: "slideUp 250ms ease-out",
  textAlign: "center",
};

const loadingIconWrap = {
  position: "relative",
  width: 72,
  height: 72,
  margin: "4px auto 12px",
  display: "grid",
  placeItems: "center",
};

const loadingSpinner = {
  width: 52,
  height: 52,
  borderRadius: "50%",
  border: "3px solid #e5e7eb",
  borderTopColor: "#2563eb",
  animation: "spin 0.9s linear infinite",
};

const loadingSparkle = {
  position: "absolute",
  right: 4,
  top: 4,
  fontSize: 16,
  animation: "floaty 1.2s ease-in-out infinite",
};

const loadingTitle = {
  fontWeight: 700,
  fontSize: 16,
  color: "#1a1d23",
  marginTop: 4,
  letterSpacing: "-0.2px",
};

const loadingSub = {
  fontSize: 13,
  color: "#6b7280",
  marginTop: 6,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
};

const loadingHint = {
  fontSize: 12,
  color: "#9ca3af",
  marginTop: 10,
};

const dotBounceWrap = {
  display: "inline-flex",
  gap: 4,
  marginLeft: 2,
};

const dotBounce = {
  display: "inline-block",
  animation: "bounceDot 650ms ease-in-out infinite",
};

const panelStyle = {
  border: "1px solid #e5e7eb",
  background: "#fff",
  borderRadius: 14,
  padding: 20,
  boxShadow: "0 1px 3px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.02)",
};

const panelHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "center",
  marginBottom: 16,
  paddingBottom: 14,
  borderBottom: "1px solid #f0f1f3",
};

const cardStyle = {
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 16,
  background: "#fff",
};

const cardTitle = {
  fontWeight: 700,
  fontSize: 14,
  color: "#1a1d23",
  marginBottom: 10,
  letterSpacing: "-0.1px",
};

const tabsBarStyle = {
  display: "flex",
  gap: 4,
  padding: 4,
  border: "1px solid #e5e7eb",
  borderRadius: 10,
  background: "#f5f6f8",
  overflowX: "auto",
  marginTop: 8,
};

const tabStyle = {
  border: "1px solid transparent",
  background: "transparent",
  borderRadius: 8,
  padding: "7px 14px",
  cursor: "pointer",
  whiteSpace: "nowrap",
  fontSize: 13,
  fontWeight: 500,
  color: "#6b7280",
  transition: "all 180ms ease",
  fontFamily: "inherit",
};

const tabActiveStyle = {
  background: "#fff",
  // borderColor: "#e5e7eb",
  color: "#1a1d23",
  fontWeight: 600,
  boxShadow: "0 1.5px 1px rgb(3, 239, 74)",
};

const excelTable = {
  width: "100%",
  tableLayout: "auto",
  borderCollapse: "collapse",
  fontSize: 13,
};

const excelTh = {
  position: "sticky",
  top: 0,
  background: "#f5f6f8",
  border: "1px solid #e5e7eb",
  padding: "10px 12px",
  textAlign: "left",
  fontWeight: 600,
  fontSize: 12,
  color: "#000",
  textTransform: "uppercase",
  letterSpacing: "0.4px",
};

const excelTd = {
  border: "1px solid #e5e7eb",
  padding: "10px 12px",
  verticalAlign: "top",
  wordBreak: "break-word",
  cursor: "text",
  fontSize: 13,
  color: "#000",
  transition: "background 120ms ease",
};

const excelTdEditing = {
  outline: "2px solid rgba(37, 99, 235, 0.4)",
  outlineOffset: "-2px",
  background: "rgba(37, 99, 235, 0.02)",
};

const excelTdDirty = {
  background: "rgba(217, 119, 6, 0.06)",
};

const cellInputStyle = {
  width: "100%",
  minWidth: 120,
  height: 38,
  border: "1px solid #e5e7eb",
  borderRadius: 8,
  padding: "0 12px",
  fontSize: 13,
  outline: "none",
  background: "#fff",
  color: "#1a1d23",
  fontFamily: "inherit",
  transition: "border-color 180ms ease, box-shadow 180ms ease",
};

const selectStyle = {
  width: "100%",
  border: "1px solid #e5e7eb",
  borderRadius: 8,
  padding: "8px 12px",
  background: "#fff",
  fontSize: 13,
  color: "#1a1d23",
  fontFamily: "inherit",
};

const selectSmall = {
  border: "1px solid #e5e7eb",
  borderRadius: 8,
  padding: "6px 10px",
  background: "#fff",
  fontSize: 13,
  color: "#374151",
  fontFamily: "inherit",
};

const successIconWrap = {
  position: "relative",
  width: 72,
  height: 72,
  margin: "4px auto 12px",
  display: "grid",
  placeItems: "center",
};

const successCircle = {
  width: 56,
  height: 56,
  borderRadius: "50%",
  border: "3px solid rgba(5, 150, 105, 0.15)",
  display: "grid",
  placeItems: "center",
  background: "rgba(5, 150, 105, 0.05)",
  animation: "popIn 160ms ease-out",
};

const successCheck = {
  fontSize: 28,
  fontWeight: 900,
  lineHeight: "28px",
  color: "#059669",
  animation: "checkPop 420ms cubic-bezier(.2,1.4,.3,1) forwards",
  transform: "scale(0.6)",
  opacity: 0,
};

const successSparkle = {
  position: "absolute",
  right: 2,
  top: 2,
  fontSize: 18,
  animation: "floaty 1.2s ease-in-out infinite",
};

const CuteSuccessOverlay = ({
  text = "สำเร็จแล้ว ✅",
  minimized = false,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // ✅ โหมดขวาบน (ไม่บล็อคคลิกหน้าอื่น)
  if (minimized) {
    return (
      <div
        style={{
          position: "fixed",
          top: 12,
          right: 12,
          zIndex: 9999,
          pointerEvents: "none", // ✅ ให้คลิกทะลุพื้นที่ว่าง
        }}
      >
        <div
          style={{
            pointerEvents: "auto", // ✅ แต่ “ปุ่มปิด” กดได้
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 14px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.95)",
            border: "1px solid #e5e7eb",
            boxShadow:
              "0 12px 40px rgba(0,0,0,0.08), 0 2px 6px rgba(0,0,0,0.04)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
          }}
        >
          <div
            style={{
              width: 22,
              height: 22,
              borderRadius: 999,
              background: "rgba(5,150,105,0.1)",
              border: "1.5px solid rgba(5,150,105,0.25)",
              display: "grid",
              placeItems: "center",
              fontWeight: 800,
              fontSize: 12,
              color: "#059669",
            }}
          >
            ✓
          </div>

          <div style={{ fontSize: 13, fontWeight: 600, color: "#1a1d23" }}>
            {text}
          </div>

          <button
            type="button"
            onClick={() => onClose?.()}
            style={{
              marginLeft: 6,
              border: "1px solid #e5e7eb",
              background: "#fff",
              borderRadius: 8,
              padding: "5px 10px",
              cursor: "pointer",
              fontSize: 12,
              fontWeight: 500,
              color: "#374151",
              fontFamily: "inherit",
            }}
          >
            ปิด
          </button>
        </div>
      </div>
    );
  }

  // ✅ โหมดใหญ่เดิม (กดปิดเองได้)
  return (
    <div style={loadingOverlay} onClick={() => onClose?.()}>
      <div style={loadingCard} onClick={(e) => e.stopPropagation()}>
        <div style={successIconWrap}>
          <div style={successCircle}>
            <div style={successCheck}>✓</div>
          </div>
          <div style={successSparkle}>✨</div>
        </div>

        <div style={loadingTitle}>{text}</div>

        <div style={loadingSub}>
          เรียบร้อยแล้ว
          <span style={dotBounceWrap}>
            <span style={{ ...dotBounce, animationDelay: "0ms" }}>•</span>
            <span style={{ ...dotBounce, animationDelay: "150ms" }}>•</span>
            <span style={{ ...dotBounce, animationDelay: "300ms" }}>•</span>
          </span>
        </div>

        <div
          style={{ marginTop: 12, display: "flex", justifyContent: "center" }}
        >
          <button style={btnPrimary} type="button" onClick={() => onClose?.()}>
            ปิด
          </button>
        </div>

        <style>
          {`
            @keyframes checkPop {
              0% { transform: scale(0.6); opacity: 0; }
              60% { transform: scale(1.12); opacity: 1; }
              100% { transform: scale(1); opacity: 1; }
            }
          `}
        </style>
      </div>
    </div>
  );
};

const statusPill = (status) => {
  const base = {
    display: "inline-block",
    padding: "3px 10px",
    borderRadius: 999,
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.3px",
    textTransform: "uppercase",
    border: "1px solid #e5e7eb",
    background: "#f9fafb",
    color: "#6b7280",
  };
  if (status === "approved")
    return {
      ...base,
      borderColor: "rgba(5,150,105,0.2)",
      background: "rgba(5,150,105,0.08)",
      color: "#059669",
    };
  if (status === "rejected")
    return {
      ...base,
      borderColor: "rgba(220,38,38,0.2)",
      background: "rgba(220,38,38,0.06)",
      color: "#dc2626",
    };
  if (status === "edited")
    return {
      ...base,
      borderColor: "rgba(37,99,235,0.2)",
      background: "rgba(37,99,235,0.06)",
      color: "#2563eb",
    };
  if (status === "pending")
    return {
      ...base,
      borderColor: "rgba(156,163,175,0.3)",
      background: "rgba(156,163,175,0.08)",
      color: "#6b7280",
    };
  return base;
};

const excelHeaderTh = {
  position: "sticky",
  top: 0,
  zIndex: 2,
  background: "#f5f6f8",
  color: "#000",
  border: "1px solid #e5e7eb",
  padding: "8px 12px",
  textAlign: "left",
  whiteSpace: "nowrap",
  fontWeight: 600,
  fontSize: 12,
  textTransform: "uppercase",
  letterSpacing: "0.4px",
};

const excelHeaderCell = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
};

const excelFilterIcon = {
  display: "inline-flex",
  width: 18,
  height: 18,
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid #ccc",
  borderRadius: 4,
  background: "#fff",
  fontSize: 10,
  lineHeight: "10px",
  color: "#000",
};

const CuteLoadingOverlay = ({
  text = "กำลังทำงาน...",
  minimized = false,
  onMinimize,
}) => {
  // ✅ โหมดมุมขวาบน (คลิกทะลุ)
  if (minimized) {
    return (
      <div
        style={{
          position: "fixed",
          top: 12,
          right: 12,
          zIndex: 9999,
          pointerEvents: "none", // ✅ สำคัญ: คลิกทะลุได้
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 16px",
            borderRadius: 12,
            background: "rgba(255,255,255,0.95)",
            border: "1px solid #e5e7eb",
            boxShadow:
              "0 12px 40px rgba(0,0,0,0.08), 0 2px 6px rgba(0,0,0,0.04)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              border: "2.5px solid #e5e7eb",
              borderTopColor: "#2563eb",
              animation: "spin 0.9s linear infinite",
            }}
          />
          <div style={{ fontSize: 13, fontWeight: 600, color: "#1a1d23" }}>
            {text}
          </div>

          <style>
            {`
              @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}
          </style>
        </div>
      </div>
    );
  }

  // ✅ โหมด overlay เต็มจอ (คลิก “พื้นที่ว่าง” แล้วย่อ)
  return (
    <div
      style={loadingOverlay}
      onClick={() => onMinimize?.()} // ✅ คลิกพื้นหลังเพื่อย่อ
    >
      <div
        style={loadingCard}
        onClick={(e) => e.stopPropagation()} // ✅ คลิกในกล่องไม่ย่อ
      >
        <div style={loadingIconWrap}>
          <div style={loadingSpinner} />
          <div style={loadingSparkle}>✨</div>
        </div>

        <div style={loadingTitle}>{text}</div>

        <div style={loadingSub}>
          คลิกพื้นที่ว่างเพื่อย่อ
          <span style={dotBounceWrap}>
            <span style={{ ...dotBounce, animationDelay: "0ms" }}>•</span>
            <span style={{ ...dotBounce, animationDelay: "150ms" }}>•</span>
            <span style={{ ...dotBounce, animationDelay: "300ms" }}>•</span>
          </span>
        </div>

        <div style={loadingHint}>ระบบกำลังทำงานอยู่ (ย่อได้)</div>

        <style>
          {`
            @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            @keyframes floaty { 0%,100% { transform: translateY(0px); opacity: 0.9; } 50% { transform: translateY(-6px); opacity: 1; } }
            @keyframes bounceDot { 0%,100% { transform: translateY(0px); opacity: 0.6; } 50% { transform: translateY(-6px); opacity: 1; } }
            @keyframes popIn { from { transform: scale(0.98); opacity: 0; } to { transform: scale(1); opacity: 1; } }
          `}
        </style>
      </div>
    </div>
  );
};

export default LeadGroupReviewPage;

// ═══════════════════════════════════════════════════════════════
// FinancialDashboardPanel
// Overlay แสดง Dashboard + Preview งบการเงิน
// ไม่ขึ้นกับ state ใน LeadGroupReviewPage
// ═══════════════════════════════════════════════════════════════
function FinancialDashboardPanel({ payload, loading, onClose, onRefresh }) {
  const [tab, setTab] = useState("dashboard"); // dashboard | preview

  // ── number formatter ────────────────────────────────────────
  const thb = (v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return "-";
    const abs = Math.abs(n).toLocaleString("th-TH", {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    });
    return n < 0 ? `(${abs})` : abs;
  };

  // ── overlay styles ───────────────────────────────────────────
  const overlay = {
    position: "fixed", inset: 0, zIndex: 9000,
    background: "rgba(10,12,20,0.55)",
    backdropFilter: "blur(6px)",
    display: "flex", alignItems: "center", justifyContent: "center",
    padding: 20, animation: "fadeIn 200ms ease-out",
  };
  const panel = {
    background: "#fff", borderRadius: 16, width: "100%",
    maxWidth: 1100, maxHeight: "95vh",
    display: "flex", flexDirection: "column",
    boxShadow: "0 24px 80px rgba(0,0,0,0.18)",
    overflow: "hidden",
  };

  return (
    <div style={overlay} onClick={onClose}>
      <div style={panel} onClick={(e) => e.stopPropagation()}>

        {/* ── Top Bar ─────────────────────────────────────────── */}
        <div style={{
          display: "flex", alignItems: "center", gap: 12,
          padding: "14px 20px", borderBottom: "1px solid #e5e7eb",
          background: "#1e1b4b", color: "#fff", flexShrink: 0,
        }}>
          <span style={{ fontSize: 20 }}>📊</span>
          <span style={{ fontWeight: 700, fontSize: 16 }}>
            Financial Dashboard
            {payload?.meta?.company_name && ` — ${payload.meta.company_name}`}
          </span>
          {payload?.meta?.financial_year && (
            <span style={{
              background: "rgba(255,255,255,0.15)", borderRadius: 999,
              padding: "2px 10px", fontSize: 12, fontWeight: 600,
            }}>ปี {payload.meta.financial_year}</span>
          )}
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            {/* Tab buttons */}
            {["dashboard", "preview"].map((t) => (
              <button key={t} type="button"
                onClick={() => setTab(t)}
                style={{
                  padding: "5px 14px", borderRadius: 8, fontSize: 13,
                  fontWeight: 600, cursor: "pointer", border: "none",
                  background: tab === t ? "#fff" : "rgba(255,255,255,0.15)",
                  color: tab === t ? "#1e1b4b" : "#fff",
                }}>
                {t === "dashboard" ? "📊 สรุป" : "📄 Preview"}
              </button>
            ))}
            <button type="button" onClick={onRefresh}
              style={{
                padding: "5px 12px", borderRadius: 8, fontSize: 13,
                background: "rgba(255,255,255,0.15)", border: "none",
                color: "#fff", cursor: "pointer",
              }}>🔄</button>
            <button type="button" onClick={onClose}
              style={{
                padding: "5px 12px", borderRadius: 8, fontSize: 13,
                background: "rgba(220,38,38,0.7)", border: "none",
                color: "#fff", cursor: "pointer", fontWeight: 700,
              }}>✕</button>
          </div>
        </div>

        {/* ── Content ─────────────────────────────────────────── */}
        <div style={{ flex: 1, overflowY: "auto", background: "#f5f6f8" }}>
          {loading && (
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: 14, padding: 60, color: "#6b7280",
            }}>
              <div style={{
                width: 28, height: 28, borderRadius: "50%",
                border: "3px solid #e5e7eb", borderTopColor: "#7c3aed",
                animation: "spin 0.8s linear infinite",
              }} />
              <span style={{ fontSize: 15 }}>กำลังโหลดงบการเงิน...</span>
            </div>
          )}

          {!loading && !payload && (
            <div style={{
              display: "flex", flexDirection: "column", alignItems: "center",
              padding: 60, color: "#9ca3af", gap: 12,
            }}>
              <div style={{ fontSize: 48 }}>📂</div>
              <div>ไม่พบข้อมูลงบการเงิน กรุณาตั้งค่าหน้าปกก่อน</div>
            </div>
          )}

          {!loading && payload && tab === "dashboard" && (
            <FSDashboardTab payload={payload} thb={thb} />
          )}

          {!loading && payload && tab === "preview" && (
            <div style={{ padding: 24 }}>
              <FinancialStatementPreview data={payload} />
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity:0 } to { opacity:1 } }
        @keyframes spin { from { transform:rotate(0deg) } to { transform:rotate(360deg) } }
      `}</style>
    </div>
  );
}

// ── Dashboard Tab Content ────────────────────────────────────
function FSDashboardTab({ payload, thb }) {
  const { assets, liabilities, equity, income, expenses, profit_loss, checks, meta } = payload;

  const cards = [
    { label: "สินทรัพย์รวม",       val: assets?.total?.curr,                    color: "#2563eb" },
    { label: "หนี้สินรวม",          val: liabilities?.total?.curr,               color: "#dc2626" },
    { label: "ส่วนของผู้ถือหุ้น",   val: equity?.total?.curr,                    color: "#059669" },
    { label: "รายได้รวม",           val: income?.total?.curr,                    color: "#7c3aed" },
    { label: "ค่าใช้จ่ายรวม",      val: expenses?.total?.curr,                  color: "#d97706" },
    {
      label: "กำไร (ขาดทุน) สุทธิ",
      val:   profit_loss?.net_profit_loss?.curr,
      color: (profit_loss?.net_profit_loss?.curr ?? 0) >= 0 ? "#059669" : "#dc2626",
    },
  ];

  return (
    <div style={{ padding: 24 }}>

      {/* Balance check alert */}
      {checks && !checks.balance_sheet_balanced && (
        <div style={{
          background: "#fef2f2", border: "1px solid #fecaca",
          borderRadius: 10, padding: "12px 16px", marginBottom: 20,
          color: "#991b1b", fontSize: 13,
        }}>
          <strong>⚠️ งบดุลไม่สมดุล</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 20 }}>
            {checks.issues?.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </div>
      )}

      {/* Stat cards */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
        gap: 14, marginBottom: 24,
      }}>
        {cards.map((c) => (
          <div key={c.label} style={{
            background: "#fff", borderRadius: 12, padding: "16px 18px",
            borderTop: `3px solid ${c.color}`,
            boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
          }}>
            <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 6 }}>{c.label}</div>
            <div style={{ fontSize: 19, fontWeight: 700, color: c.color, fontFamily: "monospace" }}>
              {thb(c.val)}
            </div>
          </div>
        ))}
      </div>

      {/* Financial tables */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(300px,1fr))",
        gap: 16,
      }}>
        <FSMiniSection title="สินทรัพย์" data={assets} thb={thb} />
        <FSMiniSection title="หนี้สิน + ทุน" data={liabilities} extra={equity} thb={thb} />
        <FSIncomeSection income={income} expenses={expenses} pl={profit_loss} thb={thb} />
      </div>
    </div>
  );
}

function FSMiniSection({ title, data, extra, thb }) {
  const card = {
    background: "#fff", borderRadius: 12, padding: 16,
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
  };
  const th = { fontWeight: 600, fontSize: 12, color: "#374151", padding: "6px 8px", borderBottom: "1px solid #e5e7eb", textAlign: "left" };
  const td = { padding: "5px 8px", fontSize: 13 };
  const tdR = { ...td, textAlign: "right", fontFamily: "monospace", fontSize: 12 };
  const trTotal = { borderTop: "1px solid #e5e7eb", fontWeight: 600 };

  return (
    <div style={card}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>{title}</div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={th}>รายการ</th>
            <th style={{ ...th, textAlign: "right" }}>ปีปัจจุบัน</th>
            <th style={{ ...th, textAlign: "right" }}>ปีก่อน</th>
          </tr>
        </thead>
        <tbody>
          {data?.current?.items?.map((i) => (
            <tr key={i.code}>
              <td style={{ ...td, color: "#374151", paddingLeft: 16 }}>{i.label}</td>
              <td style={tdR}>{thb(i.curr)}</td>
              <td style={{ ...tdR, color: "#9ca3af" }}>{thb(i.prev)}</td>
            </tr>
          ))}
          <tr style={trTotal}>
            <td style={{ ...td, fontWeight: 700 }}>รวมหมุนเวียน</td>
            <td style={{ ...tdR, fontWeight: 700 }}>{thb(data?.current?.total?.curr)}</td>
            <td style={{ ...tdR, color: "#9ca3af" }}>{thb(data?.current?.total?.prev)}</td>
          </tr>
          {data?.non_current?.items?.map((i) => (
            <tr key={i.code}>
              <td style={{ ...td, color: "#374151", paddingLeft: 16 }}>{i.label}</td>
              <td style={tdR}>{thb(i.curr)}</td>
              <td style={{ ...tdR, color: "#9ca3af" }}>{thb(i.prev)}</td>
            </tr>
          ))}
          <tr style={trTotal}>
            <td style={{ ...td, fontWeight: 700 }}>รวมไม่หมุนเวียน</td>
            <td style={{ ...tdR, fontWeight: 700 }}>{thb(data?.non_current?.total?.curr)}</td>
            <td style={{ ...tdR, color: "#9ca3af" }}>{thb(data?.non_current?.total?.prev)}</td>
          </tr>
          <tr style={{ ...trTotal, borderTop: "2px solid #1e1b4b" }}>
            <td style={{ ...td, fontWeight: 800 }}>รวมทั้งหมด</td>
            <td style={{ ...tdR, fontWeight: 800 }}>{thb(data?.total?.curr)}</td>
            <td style={{ ...tdR, color: "#9ca3af", fontWeight: 700 }}>{thb(data?.total?.prev)}</td>
          </tr>
          {extra && extra.items?.map((i) => (
            <tr key={i.code}>
              <td style={{ ...td, color: "#374151", paddingLeft: 16 }}>{i.label}</td>
              <td style={tdR}>{thb(i.curr)}</td>
              <td style={{ ...tdR, color: "#9ca3af" }}>{thb(i.prev)}</td>
            </tr>
          ))}
          {extra && (
            <tr style={{ ...trTotal, borderTop: "2px solid #1e1b4b" }}>
              <td style={{ ...td, fontWeight: 800 }}>รวมส่วนของผู้ถือหุ้น</td>
              <td style={{ ...tdR, fontWeight: 800 }}>{thb(extra?.total?.curr)}</td>
              <td style={{ ...tdR, color: "#9ca3af" }}>{thb(extra?.total?.prev)}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function FSIncomeSection({ income, expenses, pl, thb }) {
  const card = {
    background: "#fff", borderRadius: 12, padding: 16,
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
  };
  const th  = { fontWeight: 600, fontSize: 12, color: "#374151", padding: "6px 8px", borderBottom: "1px solid #e5e7eb", textAlign: "left" };
  const td  = { padding: "5px 8px", fontSize: 13 };
  const tdR = { ...td, textAlign: "right", fontFamily: "monospace", fontSize: 12 };
  const trT = { borderTop: "1px solid #e5e7eb", fontWeight: 600 };
  const netVal = pl?.net_profit_loss?.curr ?? 0;

  return (
    <div style={card}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>งบกำไรขาดทุน</div>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={th}>รายการ</th>
            <th style={{ ...th, textAlign: "right" }}>ปีปัจจุบัน</th>
            <th style={{ ...th, textAlign: "right" }}>ปีก่อน</th>
          </tr>
        </thead>
        <tbody>
          {income?.items?.map((i) => (
            <tr key={i.code}>
              <td style={{ ...td, paddingLeft: 16, color: "#374151" }}>{i.label}</td>
              <td style={tdR}>{thb(i.curr)}</td>
              <td style={{ ...tdR, color: "#9ca3af" }}>{thb(i.prev)}</td>
            </tr>
          ))}
          <tr style={trT}>
            <td style={{ ...td, fontWeight: 700 }}>รายได้รวม</td>
            <td style={{ ...tdR, fontWeight: 700 }}>{thb(income?.total?.curr)}</td>
            <td style={{ ...tdR, color: "#9ca3af" }}>{thb(income?.total?.prev)}</td>
          </tr>
          {expenses?.items?.map((i) => (
            <tr key={i.code}>
              <td style={{ ...td, paddingLeft: 16, color: "#374151" }}>{i.label}</td>
              <td style={tdR}>{thb(i.curr)}</td>
              <td style={{ ...tdR, color: "#9ca3af" }}>{thb(i.prev)}</td>
            </tr>
          ))}
          <tr style={trT}>
            <td style={{ ...td, fontWeight: 700 }}>ค่าใช้จ่ายรวม</td>
            <td style={{ ...tdR, fontWeight: 700 }}>{thb(expenses?.total?.curr)}</td>
            <td style={{ ...tdR, color: "#9ca3af" }}>{thb(expenses?.total?.prev)}</td>
          </tr>
          <tr style={{ ...trT, borderTop: "2px solid #1e1b4b" }}>
            <td style={{ ...td, fontWeight: 800 }}>กำไร (ขาดทุน) สุทธิ</td>
            <td style={{ ...tdR, fontWeight: 800, color: netVal >= 0 ? "#059669" : "#dc2626" }}>
              {thb(netVal)}
            </td>
            <td style={{ ...tdR, color: "#9ca3af" }}>{thb(pl?.net_profit_loss?.prev)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}