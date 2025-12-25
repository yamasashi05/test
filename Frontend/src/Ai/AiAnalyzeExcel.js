import React, { useEffect, useMemo, useState } from "react";

const BACKEND = "http://192.168.0.120:3000";

const AiAnalyzeExcel = ({ token: tokenFromProps }) => {
  const [files, setFiles] = useState([]);
  const [selectedFileId, setSelectedFileId] = useState("");
  const [sheets, setSheets] = useState([]);
  const [selectedSheetId, setSelectedSheetId] = useState("");
  const [columns, setColumns] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [leadCol, setLeadCol] = useState("");
  const [groupCol, setGroupCol] = useState("");

  const [uploading, setUploading] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [loadingSheets, setLoadingSheets] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [error, setError] = useState("");

  // ✅ Step 3 AI state
  const [analyzing, setAnalyzing] = useState(false);
  const [aiJobId, setAiJobId] = useState(null);
  const [aiResult, setAiResult] = useState(null);

  // token
  const token = useMemo(() => {
    return (
      tokenFromProps ||
      localStorage.getItem("token") ||
      localStorage.getItem("access_token") ||
      ""
    );
  }, [tokenFromProps]);

  // fetch wrapper
  const apiFetch = async (url, options = {}) => {
    const headers = new Headers(options.headers || {});
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(url, { ...options, headers });
  };

  const handleExportFile = async () => {
    if (!selectedFileId) return;

    const url = `${BACKEND}/api/files/${selectedFileId}/export`;
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!res.ok) {
      let msg = "Export ไม่สำเร็จ";
      try {
        const j = await res.json();
        msg = j?.error || j?.message || msg;
      } catch { }
      setError(msg);
      return;
    }

    const blob = await res.blob();
    const a = document.createElement("a");
    const downloadUrl = window.URL.createObjectURL(blob);
    a.href = downloadUrl;
    a.download = `file-${selectedFileId}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(downloadUrl);
  };

  const handleExportSheet = async () => {
    if (!selectedSheetId) return;

    const url = `${BACKEND}/api/sheets/${selectedSheetId}/export`;

    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

    if (!res.ok) {
      let msg = "Export ไม่สำเร็จ";
      try {
        const j = await res.json();
        msg = j?.error || j?.message || msg;
      } catch { }
      setError(msg);
      return;
    }

    const blob = await res.blob();
    const a = document.createElement("a");
    const downloadUrl = window.URL.createObjectURL(blob);
    a.href = downloadUrl;
    a.download = `sheet-${selectedSheetId}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(downloadUrl);
  };

  // helper: parse error detail from backend
  const getErrorDetail = async (res, fallbackMsg) => {
    try {
      const text = await res.text(); // ✅ อ่านเป็น text ก่อนเสมอ
      if (!text) return fallbackMsg;

      // พยายาม parse เป็น JSON ถ้าได้
      try {
        const j = JSON.parse(text);
        const detail = j?.error || j?.message || "";
        return detail ? `${fallbackMsg}: ${detail}` : fallbackMsg;
      } catch {
        // ไม่ใช่ JSON ก็โชว์ text ตรงๆ
        return `${fallbackMsg}: ${text}`;
      }
    } catch {
      return fallbackMsg;
    }
  };

  const wrongItems = Array.isArray(aiResult?.wrong_items) ? aiResult.wrong_items : [];


  // load files on mount
  useEffect(() => {
    fetchFiles();
    // eslint-disable-next-line
  }, [token]);

  const fetchFiles = async () => {
    try {
      setError("");
      setLoadingFiles(true);

      const res = await apiFetch(`${BACKEND}/api/files`);
      if (!res.ok) {
        throw new Error(await getErrorDetail(res, "โหลดไฟล์ไม่สำเร็จ"));
      }

      const data = await res.json();
      setFiles(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setLoadingFiles(false);
    }
  };

  // wait until parsed (optional)
  const waitUntilParsed = async (fileId, timeoutMs = 30000) => {
    const start = Date.now();

    while (Date.now() - start < timeoutMs) {
      const res = await apiFetch(`${BACKEND}/api/files`);
      if (!res.ok) return;

      const list = await res.json();
      const f = (Array.isArray(list) ? list : []).find(
        (x) => String(x.id) === String(fileId)
      );
      if (!f) return;

      if (f.status === "parsed") return;
      if (f.status === "error") {
        throw new Error(f.parse_error || "Parse failed");
      }

      await new Promise((r) => setTimeout(r, 800));
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      setError("");
      setUploading(true);

      const res = await apiFetch(`${BACKEND}/api/files`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error(await getErrorDetail(res, "อัปโหลดไฟล์ไม่สำเร็จ"));
      }

      const data = await res.json();
      const newId = data?.id;

      await fetchFiles();

      // reset AI
      setAiJobId(null);
      setAiResult(null);

      // auto load sheets/preview after parsed (ถ้า parse async)
      if (newId) {
        try {
          await waitUntilParsed(newId);
          await fetchFiles();
          await handleSelectFile(String(newId));
        } catch (pollErr) {
          console.warn(pollErr);
        }
      }
    } catch (err) {
      setError(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSelectFile = async (fileId) => {
    setSelectedFileId(fileId);

    // reset
    setSheets([]);
    setSelectedSheetId("");
    setColumns([]);
    setPreviewRows([]);

    // reset AI
    setAiJobId(null);
    setAiResult(null);

    if (!fileId) return;

    try {
      setError("");
      setLoadingSheets(true);

      const res = await apiFetch(`${BACKEND}/api/sheets/files/${fileId}/sheets`);
      if (!res.ok) {
        throw new Error(await getErrorDetail(res, "โหลด sheets ไม่สำเร็จ"));
      }

      const data = await res.json();
      setSheets(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setLoadingSheets(false);
    }
  };

  const handleSelectSheet = async (sheetId) => {
    setSelectedSheetId(sheetId);

    // reset preview
    setColumns([]);
    setPreviewRows([]);

    // reset AI
    setAiJobId(null);
    setAiResult(null);

    if (!sheetId) return;

    try {
      setError("");
      setLoadingPreview(true);

      const [colsRes, rowsRes] = await Promise.all([
        apiFetch(`${BACKEND}/api/sheets/${sheetId}/columns`),
        apiFetch(`${BACKEND}/api/sheets/${sheetId}/preview?limit=20`),
      ]);

      if (!colsRes.ok) {
        throw new Error(await getErrorDetail(colsRes, "โหลด columns ไม่สำเร็จ"));
      }
      if (!rowsRes.ok) {
        throw new Error(await getErrorDetail(rowsRes, "โหลด preview ไม่สำเร็จ"));
      }

      const cols = await colsRes.json();
      const rows = await rowsRes.json();

      setColumns(Array.isArray(cols) ? cols : []);
      setPreviewRows(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setLoadingPreview(false);
    }
  };

  // ✅ Step 3: call AI classify
  const handleAnalyzeWithAI = async () => {
    if (!selectedFileId || !selectedSheetId) {
      setError("กรุณาเลือกไฟล์และ Sheet ก่อน");
      return;
    }

    try {
      setError("");
      setAnalyzing(true);
      setAiResult(null);
      setAiJobId(null);

      const res = await apiFetch(`${BACKEND}/api/ai-jobs/classify-leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          file_id: Number(selectedFileId),
          sheet_id: Number(selectedSheetId),
          // ✅ ส่งรายชื่อคอลัมน์ให้ backend ช่วยเดา
          columns: columns.map((c) => c.column_name),
          limit: 200,
        }),
      });

      if (!res.ok) throw new Error(await getErrorDetail(res, "AI วิเคราะห์ไม่สำเร็จ"));

      const data = await res.json();
      setAiJobId(data?.job_id || null);
      setAiResult(data?.result || null);
    } catch (err) {
      setError(err.message || "เกิดข้อผิดพลาด");
    } finally {
      setAnalyzing(false);
    }
  };

  // render-safe cell value (preview)
  const getCellValue = (rowDataStr, col) => {
    try {
      const row = typeof rowDataStr === "string" ? JSON.parse(rowDataStr) : rowDataStr;
      let v = row?.[col.column_name];

      if (v === null || v === undefined) return "";

      if (typeof v === "object") {
        if (v.result !== undefined && v.result !== null) return String(v.result);
        return JSON.stringify(v);
      }

      return String(v);
    } catch {
      return "";
    }
  };

  const aiItems = Array.isArray(aiResult?.items) ? aiResult.items : []

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6">
      <h1 className="text-2xl font-bold">Upload Excel + Preview</h1>

      {error && (
        <div className="bg-red-100 text-red-700 p-2 rounded text-sm">{error}</div>
      )}

      {/* Step 1 */}
      <section className="border rounded p-4 space-y-3">
        <h2 className="font-semibold">1) อัปโหลดไฟล์</h2>

        <input
          type="file"
          accept=".xls,.xlsx,.xlsm"
          onChange={handleUpload}
          disabled={uploading}
        />
        {uploading && <p className="text-sm text-gray-500">กำลังอัปโหลด...</p>}

        <div className="flex items-center flex-wrap gap-2">
          <select
            className="border px-2 py-1 text-sm"
            value={selectedFileId}
            onChange={(e) => handleSelectFile(e.target.value)}
            disabled={loadingFiles}
          >
            <option value="">-- เลือกไฟล์ --</option>
            {files.map((f) => (
              <option key={f.id} value={f.id}>
                {f.original_name} ({f.status})
              </option>
            ))}
          </select>

          <button
            className="border px-2 py-1 text-xs"
            onClick={fetchFiles}
            disabled={loadingFiles}
          >
            รีเฟรช
          </button>

          <button
            className="border px-3 py-1 text-xs rounded"
            onClick={handleExportSheet}
            disabled={!selectedSheetId}
          >
            Export ชีท
          </button>

          <button
            className="border px-2 py-1 text-xs"
            onClick={handleExportFile}
            disabled={!selectedFileId}
          >
            Export ทั้งไฟล์
          </button>

          {(loadingFiles || loadingSheets) && (
            <span className="text-xs text-gray-500">
              {loadingFiles ? "โหลดไฟล์..." : "โหลด sheets..."}
            </span>
          )}
        </div>
      </section>

      {/* Step 2 */}
      <section className="border rounded p-4 space-y-3">
        <h2 className="font-semibold">2) เลือก Sheet</h2>

        <div className="flex flex-wrap gap-2">
          {sheets.map((s) => (
            <button
              key={s.id}
              onClick={() => handleSelectSheet(s.id)}
              className={`px-3 py-1 text-sm rounded border ${String(selectedSheetId) === String(s.id)
                  ? "bg-blue-600 text-white"
                  : "bg-white"
                }`}
            >
              {s.sheet_name}
            </button>
          ))}
        </div>

        {loadingPreview && <p className="text-sm text-gray-500">โหลด preview...</p>}

        {columns.length > 0 && previewRows.length > 0 && (
          <div className="border rounded max-h-80 overflow-auto">
            <table className="min-w-full text-xs border-collapse">
              <thead className="bg-gray-100 sticky top-0 z-10">
                <tr>
                  {columns.map((c) => (
                    <th
                      key={c.id}
                      className="px-2 py-1 border border-gray-300 text-left whitespace-nowrap"
                    >
                      {c.column_name}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {previewRows.map((r, idx) => (
                  <tr key={r.row_index} className={idx % 2 ? "bg-gray-50" : "bg-white"}>
                    {columns.map((c) => (
                      <td
                        key={c.id}
                        className="px-2 py-1 border border-gray-300 whitespace-nowrap"
                      >
                        {getCellValue(r.row_data, c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {columns.length > 0 && previewRows.length === 0 && !loadingPreview && (
          <p className="text-sm text-gray-500">ไม่มีข้อมูลแถวให้ preview</p>
        )}
      </section>

      {/* Step 3 AI */}
      {/* Step 3: AI Result */}
      <section className="border rounded p-4 space-y-3">
        <h2 className="font-semibold">3) ผลวิเคราะห์ของ AI</h2>

        <div className="flex items-center gap-2">
          <button
            className="px-3 py-1 text-sm rounded border"
            onClick={handleAnalyzeWithAI}
            disabled={!selectedSheetId || analyzing}
          >
            {analyzing ? "กำลังประมวลผล..." : "วิเคราะห์ Group ที่ผิด"}
          </button>

          {analyzing && (
            <span className="text-xs text-gray-500">รอสักครู่...</span>
          )}
        </div>

        {/* ถ้ามีผล */}
        {aiResult && (
          <>
            <div className="text-xs text-gray-600">
              Detected: lead_column = <b>{aiResult.lead_column || "-"}</b>, group_column ={" "}
              <b>{aiResult.group_column || "-"}</b>
            </div>

            {Array.isArray(aiResult.wrong_items) && aiResult.wrong_items.length > 0 ? (
              <div className="border rounded overflow-auto">
                <table className="min-w-full text-xs border-collapse">
                  <thead className="bg-gray-100 sticky top-0">
                    <tr>
                      <th className="border px-2 py-1">row</th>
                      <th className="border px-2 py-1">lead</th>
                      <th className="border px-2 py-1">current</th>
                      <th className="border px-2 py-1">suggested</th>
                      <th className="border px-2 py-1">conf</th>
                      <th className="border px-2 py-1">reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {aiResult.wrong_items.map((it, idx) => (
                      <tr key={idx} className={idx % 2 ? "bg-gray-50" : "bg-white"}>
                        <td className="border px-2 py-1 whitespace-nowrap">{it.row_index}</td>
                        <td className="border px-2 py-1">{it.lead}</td>
                        <td className="border px-2 py-1 whitespace-nowrap">{it.current_group ?? "-"}</td>
                        <td className="border px-2 py-1 whitespace-nowrap font-semibold">
                          {it.suggested_group}
                        </td>
                        <td className="border px-2 py-1 whitespace-nowrap">
                          {typeof it.confidence === "number" ? it.confidence.toFixed(2) : "-"}
                        </td>
                        <td className="border px-2 py-1">{it.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-sm text-green-700 bg-green-50 border rounded p-2">
                ✅ ไม่พบรายการที่ผิด (Group ถูกต้องทั้งหมด หรือ AI ไม่พบความผิดปกติ)
              </div>
            )}

            {/* debug ดู raw */}
            <details className="text-xs">
              <summary className="cursor-pointer">ดูผลลัพธ์ดิบ (JSON)</summary>
              <pre className="whitespace-pre-wrap">{JSON.stringify(aiResult, null, 2)}</pre>
            </details>
          </>
        )}
      </section>

    </div>
  );
};

export default AiAnalyzeExcel;
