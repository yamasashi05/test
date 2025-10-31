import React, { useEffect, useState } from 'react';
import axios from 'axios';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);

export default function OcrResultDocs() {
  const [results, setResults] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [openIndex, setOpenIndex] = useState(null);
  const [page, setPage] = useState(1);
  const pageSize = 5;
  const multidocumentType = ['thai_doc', 'iapp_doc'];
  const token = localStorage.getItem('token');

  const fetchResults = async () => {
    setLoading(true);
    try {
      const params = { documentType: multidocumentType };
      if (search) params.q = search;

      const response = await axios.get(`${process.env.REACT_APP_API_URL}/api/ocr-documents`, {
        params: { documentType: multidocumentType, ...(search && { q: search }) },
        headers: { Authorization: `Bearer ${token}` },
      });

      setResults(response.data);
    } catch (err) {
      console.error('Failed to fetch OCR documents:', err);
    } finally {
      setLoading(false);
    }
  };

  const exportDetailColumnOnly = (doc) => {
    try {
      const json = JSON.parse(doc.content || '{}');

      const data = Array.isArray(json.text)
        ? json.text.map((line, index) => ({
            No: index + 1,
            Detail: line
          }))
        : [{ No: 1, Detail: json.text || '' }];

      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Detail');

      const filename = doc.filename.replace(/\.[^/.]+$/, '') + '_numbered_detail.xlsx';
      XLSX.writeFile(workbook, filename);
    } catch (error) {
      console.error('❌ Export Numbered Detail Failed:', error);
    }
  };

  const exportRawJsonToExcel = (doc) => {
    try {
      const json = JSON.parse(doc.content || '{}');
      const data = Array.isArray(json.text) ? json.text.map((t, i) => ({ line: i + 1, text: t })) : [{ line: 1, text: json.text || '' }];
      const worksheet = XLSX.utils.json_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'RawJSON');
      XLSX.writeFile(workbook, `${doc.filename.replace(/\.[^/.]+$/, '')}_raw_json.xlsx`);
    } catch (err) {
      console.error('Export raw JSON failed:', err);
    }
  };

  const toggleOpen = (index) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const exportAllToExcel = () => {
    try {
      const allContent = results.map(doc => ({
        filename: doc.filename,
        created_at: new Date(doc.created_at).toLocaleString('th-TH'),
        ...JSON.parse(doc.content || '{}')
      }));
      const worksheet = XLSX.utils.json_to_sheet(allContent);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'All_OCR_Docs');
      XLSX.writeFile(workbook, `All_OCR_Documents.xlsx`);
    } catch (error) {
      console.error('Export all failed:', error);
    }
  };

  const handleDelete = async (id) => {
    const result = await MySwal.fire({
      title: 'คุณแน่ใจหรือไม่?',
      text: 'เอกสารนี้จะถูกลบแบบถาวร',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ใช่, ลบเลย',
      cancelButtonText: 'ยกเลิก'
    });

    if (!result.isConfirmed) return;

    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/ocr-documents/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setResults(results.filter(r => r.id !== id));
      MySwal.fire('ลบแล้ว!', 'เอกสารถูกลบเรียบร้อยแล้ว', 'success');
    } catch (err) {
      console.error('Failed to delete document:', err);
      MySwal.fire('ผิดพลาด', 'ไม่สามารถลบเอกสารได้', 'error');
    }
  };

  const onSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      fetchResults();
    }
  };

  const paginatedResults = results.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.ceil(results.length / pageSize);

  useEffect(() => {
    fetchResults();
  }, [search]);

  return (
    <div className="px-3 px-md-4 py-4 mx-auto" style={{ maxWidth: '1200px' }}>
      {/* Header / Hero */}
      <div
        className="p-4 p-md-5 mb-4 rounded-4"
        style={{
          background: 'linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)',
          color: '#fff',
          boxShadow: '0 10px 24px rgba(0,0,0,0.08)'
        }}
      >
        <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
          <div>
            <h2 className="m-0" style={{ fontWeight: 700 }}>📝 เอกสารทั่วไป (OCR)</h2>
            <div className="text-white-50 mt-1">จัดการ ค้นหา และส่งออกผลลัพธ์จาก OCR ได้อย่างง่าย</div>
          </div>
          <div className="d-flex gap-2">
            <button className="btn btn-light text-primary" onClick={exportAllToExcel} title="Export ทั้งหมด">
              📤 Export ทั้งหมด
            </button>
            <button className="btn btn-outline-light" onClick={fetchResults} title="รีเฟรชข้อมูล">
              🔄 รีเฟรช
            </button>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="mb-4">
        <div className="input-group input-group-sm shadow-sm rounded-3 overflow-hidden">
          <span className="input-group-text">🔍</span>
          <input
            type="text"
            className="form-control form-control-sm"
                style={{  height: 20,
                          paddingTop: 0,
                          paddingBottom: 0,
                          boxShadow: "none",
                          outline: "none",
                          caretColor: "#fff",
                          marginBottom: 0,}}
            placeholder="พิมพ์ชื่อไฟล์เพื่อตามหาเอกสารของคุณ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={onSearchKeyDown}
          />
          {search && (
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => setSearch('')}
              title="ล้างคำค้น"
            >
              ❌
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={fetchResults} title="ค้นหา">
            ค้นหา
          </button>
        </div>
        <div className="d-flex align-items-center gap-2 mt-2">
          <span className="badge text-bg-light border">
            พบทั้งหมด <strong className="mx-1">{results.length}</strong> รายการ
          </span>
          {search && <span className="text-muted small">ผลลัพธ์สำหรับ: "{search}"</span>}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="d-flex align-items-center gap-2 text-muted">
          <div className="spinner-border spinner-border-sm" role="status" />
          <span>กำลังโหลดข้อมูล...</span>
        </div>
      ) : (
        <div>
          {paginatedResults.map((doc, idx) => (
            <div key={idx} className="card shadow-sm border-0 mb-3 rounded-4">
              <div className="card-body">
                <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-2">
                  <div className="me-md-3" style={{ minWidth: 0 }}>
                    <div className="d-flex align-items-center gap-2">
                      <span style={{ fontSize: 24 }}>📄</span>
                      <h5
                        className="mb-0"
                        style={{
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          maxWidth: '62vw'
                        }}
                        title={doc.filename}
                      >
                        {doc.filename}
                      </h5>
                    </div>
                    <div className="text-muted mt-1" style={{ fontSize: 14 }}>
                      🕒 อัปโหลดเมื่อ: {new Date(doc.created_at).toLocaleString('th-TH')}
                    </div>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    <button className="btn btn-outline-primary" onClick={() => exportDetailColumnOnly(doc)} title="Export เฉพาะ Detail">
                      📥 Detail Only
                    </button>
                    <button className="btn btn-warning text-dark" onClick={() => exportRawJsonToExcel(doc)} title="Export JSON เป็น Excel">
                      📄 JSON → Excel
                    </button>
                    <button
                      className="btn btn-outline-secondary"
                      onClick={() => toggleOpen(idx)}
                      title={openIndex === idx ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด'}
                    >
                      {openIndex === idx ? '🔽 ซ่อนรายละเอียด' : '▶️ ดูรายละเอียด'}
                    </button>
                    <button className="btn btn-outline-danger" onClick={() => handleDelete(doc.id)} title="ลบเอกสาร">
                      🗑️ ลบ
                    </button>
                  </div>
                </div>

                {openIndex === idx && (
                  <div className="mt-3">
                    <pre
                      className="p-3 rounded-3"
                      style={{
                        background: '#0f172a',
                        color: '#e2e8f0',
                        maxHeight: 420,
                        overflow: 'auto',
                        boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)'
                      }}
                    >
{String(JSON.stringify(JSON.parse(doc.content || '{}'), null, 2))}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          ))}

          {results.length === 0 && (
            <div className="text-center text-muted py-5 border rounded-4">
              <div style={{ fontSize: 32 }}>🔎</div>
              <div className="mt-2">ไม่มีข้อมูล</div>
            </div>
          )}

          {totalPages > 1 && (
            <div className="d-flex justify-content-center align-items-center mt-4 gap-2">
              <button
                className="btn btn-outline-primary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage(1)}
                title="หน้าแรก"
              >
                ⏮️
              </button>
              <button
                className="btn btn-outline-primary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                title="ก่อนหน้า"
              >
                ◀️
              </button>
              <span className="mx-2 text-muted">หน้า {page} / {totalPages}</span>
              <button
                className="btn btn-outline-primary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                title="ถัดไป"
              >
                ▶️
              </button>
              <button
                className="btn btn-outline-primary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage(totalPages)}
                title="หน้าสุดท้าย"
              >
                ⏭️
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
