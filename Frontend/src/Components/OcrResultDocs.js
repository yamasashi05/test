import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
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
  const navigate = useNavigate();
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

  const paginatedResults = results.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.ceil(results.length / pageSize);

  useEffect(() => {
    fetchResults();
  }, [search]);

  return (
    <div className="table-responsive px-4 py-4 mx-auto" style={{ maxWidth: '1280px', marginTop: '32px' }}>
      <button className="btn btn-outline-dark mb-3" onClick={() => navigate('/')}>🏠 กลับหน้า Dashboard</button>
      <h2 className="mb-4">📝 เอกสารทั่วไป (OCR)</h2>

      <div className="d-flex flex-wrap gap-2 mb-4">
        <input
          type="text"
          placeholder="🔍 ค้นหาด้วยชื่อไฟล์..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="form-control"
          style={{ maxWidth: '300px' }}
        />
        <button className="btn btn-outline-primary" onClick={fetchResults}>🔍 ค้นหา</button>
        <button className="btn btn-outline-success" onClick={exportAllToExcel}>📤 Export ทั้งหมด</button>
      </div>

      {loading ? (
        <p>⏳ กำลังโหลดข้อมูล...</p>
      ) : (
        <div className="bg-light p-3 border rounded">
          <p className="text-muted">พบทั้งหมด {results.length} รายการ</p>
          {paginatedResults.map((doc, idx) => (
            <div key={idx} className="mb-4">
              <h5>📄 {doc.filename}</h5>
              <p className="text-muted">🕒 อัปโหลดเมื่อ: {new Date(doc.created_at).toLocaleString('th-TH')}</p>
              <div className="d-flex gap-2 mb-2">
                <button className="btn btn-outline-primary" onClick={() => exportDetailColumnOnly(doc)}>
                  📥 Export (Detail Only)
                </button>
                <button className="btn btn-warning" onClick={() => exportRawJsonToExcel(doc)}>📄 Export JSON to Excel</button>
                <button className="btn btn-sm btn-outline-secondary" onClick={() => toggleOpen(idx)}> {openIndex === idx ? '🔽 ซ่อนรายละเอียด' : '▶️ ดูรายละเอียด'} </button>
                <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(doc.id)}>🗑️ ลบ</button>
              </div>
              {openIndex === idx && (
                <pre style={{ background: '#f8f9fa', padding: '10px', borderRadius: '6px' }}>
                  {JSON.stringify(JSON.parse(doc.content || '{}'), null, 2)}
                </pre>
              )}
            </div>
          ))}
          {results.length === 0 && <p className="text-center">ไม่มีข้อมูล</p>}
          {totalPages > 1 && (
            <div className="d-flex justify-content-center mt-4 gap-2">
              <button className="btn btn-sm btn-outline-primary" disabled={page <= 1} onClick={() => setPage(page - 1)}>⬅️ ก่อนหน้า</button>
              <span className="align-self-center">หน้า {page} / {totalPages}</span>
              <button className="btn btn-sm btn-outline-primary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>➡️ ถัดไป</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
