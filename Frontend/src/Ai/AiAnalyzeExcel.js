import React, { useEffect, useMemo, useState, useCallback } from "react";
import axios from "axios";
import * as XLSX from "xlsx";

// ===== CONFIG =====
const API_BASE_URL = "http://localhost:3000/api";

// สร้าง axios instance แยก (ไม่แก้ defaults global)
const api = axios.create({
  baseURL: API_BASE_URL,
});

const STATUS_ORDER = ["pending", "edited", "rejected", "approved"];

const LeadGroupReviewPage = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [groups, setGroups] = useState([]);

  // ===== QUEUE =====
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [error, setError] = useState("");
  const [queuePage, setQueuePage] = useState(1);
  const [queueLimit, setQueueLimit] = useState(10);
  const [queueHasMore, setQueueHasMore] = useState(true);
  const [queueTotalPages, setQueueTotalPages] = useState(1);

  // ===== FILES (excel_files) =====
  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesDeleting, setFilesDeleting] = useState(false);
  const [filesError, setFilesError] = useState("");
  const [selectedFileId, setSelectedFileId] = useState("");

  // ===== SHEETS (tabs) =====
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetsError, setSheetsError] = useState("");
  const [sheets, setSheets] = useState([]);
  const [activeSheetId, setActiveSheetId] = useState(null);

  // ===== ACTIVE SHEET COLUMNS =====
  const [columnsLoading, setColumnsLoading] = useState(false);
  const [columnsError, setColumnsError] = useState("");
  const [columns, setColumns] = useState([]);

  // ===== ACTIVE SHEET ROWS (pagination + limit) =====
  const [sheetRows, setSheetRows] = useState([]);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [rowsError, setRowsError] = useState("");
  const [page, setPage] = useState(1);
  const [rowsLimit, setRowsLimit] = useState(10);
  const [rowsHasMore, setRowsHasMore] = useState(true);

  const token = localStorage.getItem("token");

  const canShowSheets = Boolean(selectedFileId);

  const [sendingSheet, setSendingSheet] = useState(false);

  // ===== EDIT STATE (QUEUE) =====
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    suggested_group_id: "",
    suggested_group_code: "",
    suggested_group_name: "",
  });

  // ===== EDIT STATE (SHEET GRID) =====

  const [editingCell, setEditingCell] = useState(null);
  const [cellDraft, setCellDraft] = useState("");

  const [dirtyCells, setDirtyCells] = useState({});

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

    // รองรับทั้งแบบ array ตรง ๆ และแบบ { rows: [...] }
    if (Array.isArray(res.data)) return res.data;
    if (Array.isArray(res.data?.rows)) return res.data.rows;
    return [];
  };

  useEffect(() => {
    (async () => {
      try {
        const g = await fetchGroups();
        setGroups(g);
      } catch (e) {
        console.error(e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

    try {
      setSendingSheet(true);
      setError("");

      const { id: userId, username } = getUserInfo();
      const excelFileId = Number(selectedFileId);
      const blob = await fetchFileAsBlob(excelFileId);

      const filename =
        selectedFile?.original_name || `export_${excelFileId}.xlsx`;
      const realFile = new File([blob], filename, {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      // ต้องมี file จริง (ถ้า n8n ต้องรับไฟล์)
      if (!selectedFile) return alert("กรุณาเลือกไฟล์ (File) ก่อน");

      const excelSheetId = Number(activeSheetId);

      const n8nForm = new FormData();
      n8nForm.append("userId", String(userId));
      n8nForm.append("excel_file_id", String(excelFileId));
      n8nForm.append("excel_sheet_id", String(excelSheetId));
      n8nForm.append("file", realFile);
      n8nForm.append("sheet_name", activeSheet.sheet_name);

      n8nForm.append(
        "meta",
        JSON.stringify({
          userId,
          username,
          uploadedBy: username,
          note: "upload from React",
          originalFileName: selectedFile?.name,
          uploadedAt: new Date().toISOString(),
          excel_file_id: excelFileId,
          excel_sheet_id: excelSheetId,
          sheet_name: activeSheet?.sheet_name,
        })
      );

      const n8nUrl = "http://localhost:5678/webhook-test/A-excel";
      const resp = await fetch(n8nUrl, {
        method: "POST",
        body: n8nForm,
      });

      await applyGroupsToSheet(excelSheetId);

      if (!resp.ok) {
        const text = await resp.text().catch(() => "");
        throw new Error(`n8n error ${resp.status}: ${text}`);
      }

      alert(
        `ส่งชีท "${activeSheet?.sheet_name || activeSheetId}" ไปประมวลผลแล้ว`
      );

      setQueuePage(1);
      fetchQueue(1, queueLimit);

      const keepSheetId = Number(activeSheetId);

      setPage(1);
      fetchSheetRows(keepSheetId, 1, rowsLimit);

      if (activeSheetId) {
        fetchColumns(activeSheetId); // เผื่อโครงสร้างเปลี่ยน
        fetchSheetRows(activeSheetId, 1, rowsLimit); // โหลดตารางใหม่
        fetchSheets(selectedFileId); // อัปเดต meta ของชีท
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || "ส่งชีทไม่เสร็จ");
    } finally {
      setSendingSheet(false);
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
          .join("")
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

  // ---- auth header helper (อ่าน token ล่าสุดทุกครั้ง) ----
  const getAuthHeader = () => {
    const token = localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  // ===== FETCH QUEUE =====
  const fetchQueue = async (pageNo = queuePage, limitNo = queueLimit) => {
    try {
      setLoading(true);
      setError("");

      const params = { page: pageNo, limit: limitNo };
      if (statusFilter) params.status = statusFilter;

      const res = await api.get("/lead-group-review-queue", {
        params,
        headers: getAuthHeader(),
      });

      const data = res.data;
      const list = Array.isArray(data) ? data : data?.rows || [];

      setRows(list);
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
  const fetchFiles = async () => {
    try {
      setFilesLoading(true);
      setFilesError("");

      const res = await api.get("/files", { headers: getAuthHeader() });
      const list = Array.isArray(res.data) ? res.data : [];
      setFiles(list);

      if (!selectedFileId && list[0]?.id) {
        setSelectedFileId(String(list[0].id));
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
    return Boolean(selectedFileId); // ใส่เงื่อนไขเพิ่มได้ เช่น selectedFile?.status === "uploaded"
  }, [selectedFileId]);

  // ===== SHEETS (✅ FIX PATH for app.use("/api/sheets", sheetsExcel)) =====
  const fetchSheets = async (fileId) => {
    if (!fileId) return;

    try {
      setSheetsLoading(true);
      setSheetsError("");

      // ✅ จำชีทที่ผู้ใช้เลือกอยู่ตอนนี้ไว้
      const prevActiveId = activeSheetId;

      // ❌ ไม่ล้าง setSheets([]) และไม่ setActiveSheetId(null)
      // เพราะจะทำให้เด้ง/กระพริบ และทำให้ useEffect ของ activeSheetId ทำงานเกินจำเป็น

      const res = await api.get(`/sheets/files/${fileId}/sheets`, {
        headers: getAuthHeader(),
      });

      const list = Array.isArray(res.data) ? res.data : [];
      setSheets(list);

      // ✅ ถ้ามีชีทที่เลือกอยู่แล้ว และยังมีอยู่ใน list ใหม่ -> คงไว้
      const stillExists = list.some(
        (s) => Number(s.id) === Number(prevActiveId)
      );
      if (prevActiveId && stillExists) {
        // ไม่ต้อง setActiveSheetId อะไร ปล่อยให้เป็นชีทเดิม
        return;
      }

      // ✅ ถ้าไม่มีชีทเดิมแล้ว (หรือยังไม่เคยเลือก) ค่อยตั้งเป็นชีทแรก
      if (list.length > 0) setActiveSheetId(list[0].id);
      else setActiveSheetId(null);
    } catch (err) {
      console.error(err);
      setSheetsError("โหลดชีทไม่สำเร็จ");
    } finally {
      setSheetsLoading(false);
    }
  };

  const activeSheet = useMemo(() => {
    if (!activeSheetId) return null;
    return sheets.find((s) => Number(s.id) === Number(activeSheetId)) || null;
  }, [sheets, activeSheetId]);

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
    if (!sheetId) return;

    try {
      setRowsLoading(true);
      setRowsError("");

      const res = await api.get(`/sheets/${sheetId}/rows`, {
        params: { page: pageNo, limit: limitNo },
        headers: getAuthHeader(),
      });

      const data = res.data || {};
      const list = Array.isArray(data?.rows) ? data.rows : [];

      setSheetRows(list);
      setPage(data?.page ?? pageNo);

      const hasMore =
        typeof data?.has_more === "boolean"
          ? data.has_more
          : list.length === limitNo;
      setRowsHasMore(hasMore);
    } catch (err) {
      console.error(err);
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

  const applyGroupsToSheet = async (sheetId) => {
    if (!sheetId) return;

    try {
      await api.post(
        "/lead-group-review-queue/apply-to-sheet",
        { excel_sheet_id: sheetId },
        { headers: getAuthHeader() }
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
    { retries = 10, delayMs = 800 } = {}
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

    // allow blank -> ""
    if (s === "") return "";

    // special null
    if (s.toLowerCase() === "null") return null;

    // boolean
    if (s.toLowerCase() === "true") return true;
    if (s.toLowerCase() === "false") return false;

    // number (but avoid treating "001" as 1? -> ถ้าต้องการคง leading zeros ให้พิมพ์เป็นข้อความ)
    if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);

    // json object/array
    const first = s.trim()[0];
    if (first === "{" || first === "[") {
      try {
        return JSON.parse(s);
      } catch {
        // keep as string if invalid json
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
    setEditingCell({ row_index, col_name });
    // draft should reflect dirty value if exists
    const k = getCellKey(row_index, col_name);
    const v = dirtyCells[k] ? dirtyCells[k].value : currentValue;
    setCellDraft(v === null || v === undefined ? "" : String(v));
  };

  const cancelEditCell = () => {
    setEditingCell(null);
    setCellDraft("");
  };

  const commitCellDraft = async ({ sheetId, row_index, col_name }) => {
    const valueParsed = parseUserValue(cellDraft);

    // mark dirty first (optimistic)
    const k = getCellKey(row_index, col_name);
    setDirtyCells((prev) => ({
      ...prev,
      [k]: { row_index, col_name, value: valueParsed },
    }));

    // auto-save single cell immediately (ตามคำขอ “เปิดให้แก้เลย”)
    // ถ้าอยากให้เป็น manual save อย่างเดียว ให้คอมเมนต์บล็อคนี้ออก
    try {
      await api.patch(
        `/sheets/${sheetId}/rows/${row_index}/cells`,
        { updates: { [col_name]: valueParsed } },
        { headers: getAuthHeader() }
      );

      // success -> clear dirty for that cell
      setDirtyCells((prev) => {
        const cp = { ...prev };
        delete cp[k];
        return cp;
      });

      // refresh current page to reflect server
      await fetchSheetRows(sheetId, page, rowsLimit);
    } catch (err) {
      console.error(err);
      setError("บันทึก cell ไม่สำเร็จ");
      // keep dirty so user can retry
    } finally {
      cancelEditCell();
    }
  };

  const saveAllDirty = async () => {
    if (!activeSheetId) return;
    const sheetId = Number(activeSheetId);

    const list = Object.values(dirtyCells);
    if (list.length === 0) return alert("ไม่มีรายการที่แก้ค้างไว้");

    // group by row_index to reduce API calls
    const grouped = new Map();
    for (const it of list) {
      if (!grouped.has(it.row_index)) grouped.set(it.row_index, {});
      grouped.get(it.row_index)[it.col_name] = it.value;
    }

    try {
      setRowsLoading(true);
      setError("");

      for (const [row_index, updates] of grouped.entries()) {
        await api.patch(
          `/sheets/${sheetId}/rows/${row_index}/cells`,
          { updates },
          { headers: getAuthHeader() }
        );
      }

      setDirtyCells({});
      await fetchSheetRows(sheetId, page, rowsLimit);
      alert("บันทึกทั้งหมดแล้ว");
    } catch (err) {
      console.error(err);
      setError("บันทึกทั้งหมดไม่สำเร็จ");
    } finally {
      setRowsLoading(false);
    }
  };

  const discardAllDirty = () => {
    if (Object.keys(dirtyCells).length === 0) return;
    if (!window.confirm("ยกเลิกการแก้ไขที่ยังไม่บันทึกทั้งหมด?")) return;
    setDirtyCells({});
    cancelEditCell();
  };

  // ===== LIFECYCLE =====
  useEffect(() => {
    // เปลี่ยน status -> รีเซ็ตหน้า + โหลดใหม่
    setQueuePage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    if (!canShowQueue) {
      setRows([]); // เคลียร์คิว
      setError("");
      return;
    }
    fetchQueue(queuePage, queueLimit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canShowQueue, queuePage, queueLimit]);

  useEffect(() => {
    fetchFiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // เปลี่ยนไฟล์ -> โหลด sheets + reset sheet paging
  useEffect(() => {
    // รีเซ็ต Queue ทุกครั้งที่เปลี่ยนไฟล์
    setQueuePage(1);
    setRows([]);
    setQueueHasMore(false);

    // รีเซ็ต Sheet/Table ทุกครั้ง
    setSheets([]);
    setActiveSheetId(null);
    setColumns([]);
    setSheetRows([]);
    setPage(1);
    setRowsHasMore(false);

    // ถ้ายังไม่เลือกไฟล์ → จบเลย (ไม่ fetch อะไร)
    if (!selectedFileId) return;

    // ===== กรณีเลือกไฟล์แล้ว =====
    setQueueHasMore(true);
    setRowsHasMore(true);
    setDirtyCells({});
    cancelEditCell();

    // โหลด sheets ของไฟล์นี้
    fetchSheets(selectedFileId);

    // โหลด queue หน้าแรก
    fetchQueue(1, queueLimit);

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
    if (!file) return alert("กรุณาเลือกไฟล์ Excel");

    try {
      setUploading(true);
      setError("");

      const { id: userId, username } = getUserInfo();

      const dbForm = new FormData();
      dbForm.append("userId", userId);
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
        })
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

      alert("อัปโหลดไฟล์สำเร็จ (ยังไม่ส่งชีท)");

      // refresh UI
      await fetchFiles();
      setSelectedFileId(String(excelFileId));

      // รอให้ backend parse สร้าง sheets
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

      // โหลด queue ใหม่ (ถ้าต้องการ)
      setQueuePage(1);
      fetchQueue(1, queueLimit);
    } catch (err) {
      console.error(err);
      setError(err?.message || "อัปโหลดไฟล์ไม่สำเร็จ");
    } finally {
      setUploading(false);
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
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({
      suggested_group_id: "",
      suggested_group_code: "",
      suggested_group_name: "",
    });
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: value }));
  };

  const saveEdit = async (queueId) => {
    try {
      await api.put(
        `/lead-group-review-queue/${queueId}/edit`,
        {
          suggested_group_id: editForm.suggested_group_id || null,
          suggested_group_code: editForm.suggested_group_code || null,
          suggested_group_name: editForm.suggested_group_name || null,
        },
        { headers: getAuthHeader() }
      );

      fetchQueue(queuePage, queueLimit);
      cancelEdit();
    } catch (err) {
      console.error(err);
      setError("บันทึกการแก้ไขไม่สำเร็จ");
    }
  };

  // ===== UPDATE STATUS =====
  const updateStatus = async (queueId, status) => {
    try {
      await api.put(
        `/lead-group-review-queue/${queueId}/status`,
        { status },
        { headers: getAuthHeader() }
      );
      fetchQueue(queuePage, queueLimit);
      if (status === "approved" && activeSheetId) {
        fetchSheetRows(activeSheetId, page, rowsLimit);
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

  return (
    <div
      style={{ padding: 20, fontFamily: "sans-serif", background: "#fafafa" }}
    >
      <h1 style={{ marginTop: 0 }}>Lead Group Review</h1>

      {/* ===== UPLOAD + FILE PICKER ===== */}
      <div style={panelStyle}>
        <div style={panelHeaderStyle}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Excel Manager</div>
            <div style={{ color: "#666", fontSize: 12 }}>
              เลือกไฟล์ → เลือกชีท → แสดงข้อมูลทันที (คลิก cell เพื่อแก้)
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {selectedFileId && (
              <button
                style={btnPrimary}
                onClick={() =>
                  downloadExportFile(
                    selectedFileId,
                    selectedFile?.original_name
                  )
                }
              >
                Export
              </button>
            )}
          </div>
        </div>

        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
        >
          <div style={cardStyle}>
            <div style={cardTitle}>อัปโหลดไฟล์</div>
            <form onSubmit={handleUpload}>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
              />
              <button
                type="submit"
                disabled={uploading}
                style={{ ...btn, marginLeft: 8 }}
              >
                {uploading ? "กำลังอัปโหลด..." : "อัปโหลด"}
              </button>
            </form>
            {error && (
              <div style={{ marginTop: 8, color: "crimson" }}>{error}</div>
            )}
          </div>

          <div style={cardStyle}>
            <div style={cardTitle}>เลือกไฟล์</div>

            {error && (
              <div style={{ marginTop: 8, color: "crimson" }}>
                {renderCell(error)}
              </div>
            )}

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <select
                value={selectedFileId}
                onChange={(e) => setSelectedFileId(e.target.value)}
                style={selectStyle}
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
                {filesLoading
                  ? "\u0e01\u0e33\u0e25\u0e31\u0e07\u0e23\u0e35\u0e40\u0e1f\u0e23\u0e0a..."
                  : "\u0e23\u0e35\u0e40\u0e1f\u0e23\u0e0a"}
              </button>

              <button
                style={btnDanger}
                onClick={deleteSelectedFile}
                disabled={!selectedFileId || filesDeleting}
                type="button"
              >
                {filesDeleting
                  ? "\u0e01\u0e33\u0e25\u0e31\u0e07\u0e25\u0e1a..."
                  : "\u0e25\u0e1a\u0e44\u0e1f\u0e25\u0e4c"}
              </button>
            </div>

            {selectedFile && (
              <div style={{ marginTop: 8, fontSize: 12, color: "#666" }}>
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
            <div style={{ color: "#666", padding: "8px 10px" }}>
              กรุณาเลือกไฟล์ก่อน แล้วคิวจะแสดงที่นี่
            </div>
          ) : (
            <>
              <div style={panelHeaderStyle}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    Lead Group Review Queue
                  </div>
                  <div style={{ color: "#666", fontSize: 12 }}>
                    แสดง {queueLimit} รายการ / หน้า (หน้า {queuePage})
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <label style={{ fontSize: 12, color: "#666" }}>
                    Status:&nbsp;
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      style={selectSmall}
                    >
                      <option value="">ทั้งหมด</option>
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ fontSize: 12, color: "#666" }}>
                    Limit:&nbsp;
                    <select
                      value={queueLimit}
                      onChange={(e) => {
                        const v = Number(e.target.value) || 10;
                        setQueuePage(1);
                        setQueueLimit(v);
                      }}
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
                    style={btn}
                    type="button"
                    disabled={loading}
                    onClick={() => fetchQueue(queuePage, queueLimit)}
                  >
                    รีเฟรช
                  </button>
                </div>
              </div>

              {error && <p style={{ color: "crimson" }}>{renderCell(error)}</p>}

              {loading && <p style={{ color: "#666" }}>กำลังโหลด...</p>}
              {rows.length === 0 && !loading && (
                <p style={{ color: "#666" }}>ยังไม่มีข้อมูล</p>
              )}

              {rows.length > 0 && (
                <>
                  <div
                    style={{
                      overflowX: "auto",
                      overflowY: "auto",
                      maxHeight: 500,
                    }}
                  >
                    <table style={excelTable}>
                      <thead>
                        <tr>
                          <th style={excelTh}>Queue ID</th>
                          <th style={excelTh}>Account Code</th>
                          <th style={excelTh}>Account Name</th>
                          <th style={excelTh}>Reason</th>
                          <th style={excelTh}>Suggested Group</th>
                          <th style={excelTh}>Final Group</th>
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

                          return (
                            <tr key={row.queue_id}>
                              <td style={excelTd}>{row.queue_id}</td>
                              <td style={excelTd}>{row.account_code}</td>
                              <td style={excelTd}>{row.account_name}</td>
                              <td style={excelTd}>{row.reason}</td>

                              <td style={excelTd}>
                                {isEditing ? (
                                  <div style={{ display: "grid", gap: 6 }}>
                                    <select
                                      value={String(
                                        editForm.suggested_group_id || ""
                                      )}
                                      onChange={handleGroupSelect}
                                      style={selectStyle}
                                    >
                                      <option value="">
                                        -- เลือก Group --
                                      </option>
                                      {groups.map((g) => (
                                        <option key={g.id} value={String(g.id)}>
                                          {g.group_code} - {g.group_name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                ) : (
                                  <>
                                    <div style={{ fontWeight: 600 }}>
                                      {row.suggested_group_code}
                                    </div>
                                    <small style={{ color: "#666" }}>
                                      {row.suggested_group_name}
                                    </small>
                                  </>
                                )}
                              </td>

                              <td style={excelTd}>
                                <div style={{ fontWeight: 600 }}>
                                  {row.final_group_code}
                                </div>
                                <small style={{ color: "#666" }}>
                                  {row.final_group_name}
                                </small>
                              </td>

                              <td style={excelTd}>
                                <span style={statusPill(row.status)}>
                                  {row.status}
                                </span>
                              </td>

                              <td style={excelTd}>
                                {isEditing ? (
                                  <div
                                    style={{
                                      display: "flex",
                                      gap: 8,
                                      flexWrap: "wrap",
                                    }}
                                  >
                                    <button
                                      style={btnPrimary}
                                      onClick={() => saveEdit(row.queue_id)}
                                      type="button"
                                    >
                                      บันทึก
                                    </button>
                                    <button
                                      style={btn}
                                      onClick={cancelEdit}
                                      type="button"
                                    >
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    style={btn}
                                    onClick={() => startEdit(row)}
                                    type="button"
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
                                    disabled={row.status === "correct"}
                                    onClick={() =>
                                      updateStatus(row.queue_id, "approved")
                                    }
                                    type="button"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    style={btnDanger}
                                    disabled={row.status === "rejected"}
                                    onClick={() =>
                                      updateStatus(row.queue_id, "rejected")
                                    }
                                    type="button"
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

                    <span style={{ color: "#666", fontSize: 12 }}>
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
            <div style={{ color: "#666", padding: "8px 10px" }}>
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
                  <button
                    type="button"
                    style={btnPrimary}
                    disabled={!activeSheetId || sendingSheet}
                    onClick={sendActiveSheetToProcess}
                  >
                    {sendingSheet ? "กำลังส่ง..." : "ส่งชีทนี้ไปประมวลผล"}
                  </button>

                  <button
                    type="button"
                    style={btn}
                    disabled={!selectedFileId || sheetsLoading}
                    onClick={() => fetchSheets(selectedFileId)}
                  >
                    {sheetsLoading ? "โหลดชีท..." : "รีเฟรชชีท"}
                  </button>

                  <button
                    type="button"
                    style={btnPrimary}
                    disabled={!activeSheetId || dirtyCount === 0 || rowsLoading}
                    onClick={saveAllDirty}
                    title="บันทึกทุก cell ที่แก้ค้างไว้"
                  >
                    Save All ({dirtyCount})
                  </button>

                  <button
                    type="button"
                    style={btn}
                    disabled={dirtyCount === 0}
                    onClick={discardAllDirty}
                    title="ยกเลิกทุกการแก้ที่ยังไม่บันทึก"
                  >
                    Discard ({dirtyCount})
                  </button>
                </div>
              </div>

              {sheetsError && (
                <div style={{ color: "crimson", marginTop: 6 }}>
                  {sheetsError}
                </div>
              )}

              {/* tabs */}
              <div style={tabsBarStyle}>
                {sheets.length === 0 && !sheetsLoading && (
                  <div style={{ color: "#666", padding: "8px 10px" }}>
                    ยังไม่มีชีท (หรือ parse ยังไม่เสร็จ)
                  </div>
                )}

                {sheets.map((sh) => {
                  const active = Number(activeSheetId) === Number(sh.id);
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => setActiveSheetId(sh.id)}
                      style={{ ...tabStyle, ...(active ? tabActiveStyle : {}) }}
                      title={`rows: ${sh.row_count ?? "-"} cols: ${
                        sh.col_count ?? "-"
                      }`}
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
                  <div>
                    <div style={cardTitle}>
                      {activeSheet?.sheet_name || "เลือกชีท"}
                    </div>
                    {activeSheet && (
                      <div style={{ fontSize: 12, color: "#666" }}>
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
                    <label style={{ fontSize: 12, color: "#666" }}>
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
                  <div style={{ color: "crimson", marginTop: 8 }}>
                    {columnsError}
                  </div>
                )}
                {rowsError && (
                  <div style={{ color: "crimson", marginTop: 8 }}>
                    {rowsError}
                  </div>
                )}

                <div style={{ marginTop: 10, overflowX: "auto" }}>
                  {columnsLoading || rowsLoading ? (
                    <div style={{ padding: 10, color: "#666" }}>
                      กำลังโหลดข้อมูล...
                    </div>
                  ) : tableHeaders.length === 0 ? (
                    <div style={{ padding: 10, color: "#666" }}>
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
                            <td colSpan={tableHeaders.length} style={excelTd}>
                              ไม่มีข้อมูล
                            </td>
                          </tr>
                        ) : (
                          sheetRows.map((r) => {
                            const obj = getRowObj(r);

                            return (
                              <tr key={r.row_index}>
                                {tableHeaders.map((h) => {
                                  const isEditing =
                                    editingCell?.row_index === r.row_index &&
                                    editingCell?.col_name === h;

                                  const cellKey = getCellKey(r.row_index, h);
                                  const isDirty = Boolean(dirtyCells[cellKey]);

                                  const displayValue = getCellDisplayValue(
                                    r.row_index,
                                    h,
                                    obj?.[h]
                                  );

                                  const tdStyle = {
                                    ...excelTd,
                                    ...(isEditing ? excelTdEditing : {}),
                                    ...(isDirty ? excelTdDirty : {}),
                                  };

                                  return (
                                    <td
                                      key={`${r.row_index}-${h}`}
                                      style={tdStyle}
                                      onDoubleClick={() =>
                                        startEditCell(r.row_index, h, obj?.[h])
                                      }
                                      title="ดับเบิลคลิกเพื่อแก้"
                                    >
                                      {isEditing ? (
                                        <input
                                          autoFocus
                                          value={cellDraft}
                                          onChange={(e) =>
                                            setCellDraft(e.target.value)
                                          }
                                          style={cellInputStyle}
                                          onBlur={() =>
                                            commitCellDraft({
                                              sheetId: Number(activeSheetId),
                                              row_index: r.row_index,
                                              col_name: h,
                                            })
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                              commitCellDraft({
                                                sheetId: Number(activeSheetId),
                                                row_index: r.row_index,
                                                col_name: h,
                                              });
                                            }
                                            if (e.key === "Escape")
                                              cancelEditCell();
                                          }}
                                        />
                                      ) : (
                                        displayValue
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

                {/* pagination */}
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

                  <span style={{ color: "#666", fontSize: 12 }}>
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
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ===== STYLES =====
const panelStyle = {
  border: "1px solid #e6e6e6",
  background: "#fff",
  borderRadius: 12,
  padding: 14,
  boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
};

const panelHeaderStyle = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "center",
  marginBottom: 10,
};

const cardStyle = {
  border: "1px solid #eee",
  borderRadius: 12,
  padding: 12,
  background: "#fff",
};

const cardTitle = {
  fontWeight: 700,
  marginBottom: 8,
};

const tabsBarStyle = {
  display: "flex",
  gap: 6,
  padding: 6,
  border: "1px solid #eee",
  borderRadius: 12,
  background: "#fff",
  overflowX: "auto",
  marginTop: 8,
};

const tabStyle = {
  border: "1px solid #ddd",
  background: "#f8f8f8",
  borderRadius: 10,
  padding: "6px 10px",
  cursor: "pointer",
  whiteSpace: "nowrap",
  fontSize: 13,
};

const tabActiveStyle = {
  background: "#fff",
  borderColor: "#999",
  fontWeight: 700,
};

const excelTable = {
  width: "100%",
  borderCollapse: "collapse",

  fontSize: 13,
};

const excelTh = {
  position: "sticky",
  top: 0,
  background: "#f3f3f3",
  border: "1px solid #e1e1e1",
  padding: "8px 10px",
  textAlign: "left",
  whiteSpace: "nowrap",
};

const excelTd = {
  border: "1px solid #eaeaea",
  padding: "8px 10px",
  verticalAlign: "top",
  whiteSpace: "nowrap",
  cursor: "text",
};

const excelTdEditing = {
  outline: "2px solid rgba(11,95,255,0.35)",
  outlineOffset: "-2px",
};

const excelTdDirty = {
  background: "rgba(255, 229, 100, 0.20)",
};

const cellInputStyle = {
  width: "100%",
  minWidth: 120,
  border: "1px solid #0b5fff",
  borderRadius: 8,
  padding: "6px 8px",
  fontSize: 13,
  outline: "none",
  background: "#fff",
};

const btn = {
  border: "1px solid #ddd",
  background: "#fff",
  padding: "7px 10px",
  borderRadius: 10,
  cursor: "pointer",
};

const btnPrimary = {
  ...btn,
  border: "1px solid #111",
  background: "#111",
  color: "#fff",
};

const btnDanger = {
  ...btn,
  border: "1px solid #b42318",
  background: "#b42318",
  color: "#fff",
};

const selectStyle = {
  width: "100%",
  border: "1px solid #ddd",
  borderRadius: 10,
  padding: "8px 10px",
  background: "#fff",
};

const selectSmall = {
  border: "1px solid #ddd",
  borderRadius: 10,
  padding: "6px 8px",
  background: "#fff",
};

const statusPill = (status) => {
  const base = {
    display: "inline-block",
    padding: "3px 8px",
    borderRadius: 999,
    fontSize: 12,
    border: "1px solid #ddd",
    background: "#fff",
  };
  if (status === "approved") return { ...base, borderColor: "#1a7f37" };
  if (status === "rejected") return { ...base, borderColor: "#b42318" };
  if (status === "edited") return { ...base, borderColor: "#0b5fff" };
  if (status === "pending") return { ...base, borderColor: "#999" };
  return base;
};

const excelHeaderTh = {
  position: "sticky",
  top: 0,
  zIndex: 2,
  background: "#eaeaea",
  color: "#000",
  border: "1px solid #ddd",
  padding: "6px 10px",
  textAlign: "left",
  whiteSpace: "nowrap",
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
  border: "1px solid rgba(0,0,0,0.25)",
  borderRadius: 4,
  background: "#fff",
  fontSize: 12,
  lineHeight: "12px",
};

export default LeadGroupReviewPage;
