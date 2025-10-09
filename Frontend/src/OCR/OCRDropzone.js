import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'animate.css';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import Sidebar from '../Components/Sidebar';

const MySwal = withReactContent(Swal);

export default function OcrDropzone() {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState('');
  const [apiKey, setApiKey] = useState(localStorage.getItem('OCR_API_KEY') || '');
  const [showKey, setShowKey] = useState(false);
  const navigate = useNavigate();

  const apiBase = process.env.REACT_APP_API_URL;

  const saveKey = () => {
    localStorage.setItem('OCR_API_KEY', apiKey.trim());
    MySwal.fire('บันทึก API Key แล้ว', '', 'success');
  };
  const clearKey = () => {
    localStorage.removeItem('OCR_API_KEY');
    setApiKey('');
    MySwal.fire('ลบ API Key จากเครื่องแล้ว', '', 'success');
  };

  const showResultsToast = (summary) => {
    const ok = summary.filter(s => s.status === 'ok').length;
    const er = summary.filter(s => s.status === 'error').length;

    if (er === 0) {
      MySwal.fire('อัปโหลดเสร็จสิ้นแล้ว', `สำเร็จ ${ok} ไฟล์`, 'success');
      return;
    }

    const html = `
      <div style="text-align:left">
        <div><b>สำเร็จ:</b> ${ok} ไฟล์</div>
        <div><b>ผิดพลาด:</b> ${er} ไฟล์</div>
        <hr/>
        ${summary
          .filter(s => s.status === 'error')
          .map(s => `<div>• ${s.name} — <code>${s.code || '-'}</code> : ${s.message || ''}</div>`)
          .join('')}
      </div>
    `;
    MySwal.fire({ title: 'อัปโหลดเสร็จ (มีบางไฟล์ผิดพลาด)', html, icon: 'warning', width: 600 });
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    const droppedFiles = Array.from(e?.dataTransfer?.files || []);
    if (!droppedFiles.length) return;

    setFiles(droppedFiles);

    if (!docType) {
      MySwal.fire('กรุณาเลือกรูปแบบเอกสารก่อนอัปโหลด', '', 'warning');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      MySwal.fire('ยังไม่ได้ล็อกอิน', 'กรุณาเข้าสู่ระบบก่อน', 'error');
      return;
    }

    setUploading(true);
    MySwal.fire({
      title: 'กำลังอัปโหลดไฟล์...',
      html: 'กรุณารอสักครู่',
      allowOutsideClick: false,
      didOpen: () => MySwal.showLoading()
    });

    const perFileSummary = [];

    try {
      // อัปโหลดทีละไฟล์เพื่อได้ผลลัพธ์/ข้อผิดพลาดแยกไฟล์
      for (let i = 0; i < droppedFiles.length; i++) {
        const file = droppedFiles[i];
        const formData = new FormData();
        formData.append('files', file);
        formData.append('documentType', docType);

        try {
          const resp = await axios.post(`${apiBase}/api/ocr-results/upload`, formData, {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'multipart/form-data',
              ...(apiKey?.trim() ? { 'X-OCR-APIKEY': apiKey.trim() } : {})
            },
            // ให้ axios โยน error เมื่อสถานะ 4xx/5xx
            validateStatus: (s) => s >= 200 && s < 300
          });

          // ปกติเราส่งทีละไฟล์ → results มี 1 ชิ้น
          const results = Array.isArray(resp?.data?.results) ? resp.data.results : [];
          if (results.length && results[0]?.status === 'error') {
            const r = results[0];
            perFileSummary.push({
              name: r.filename || file.name,
              status: 'error',
              code: r.error_code,
              message: r.provider_message || r.message || 'อัปโหลดไม่สำเร็จ'
            });
          } else {
            perFileSummary.push({ name: (results[0]?.filename) || file.name, status: 'ok' });
          }
        } catch (err) {
          // แยก error ตามสถานะจาก BE (429/503/อื่น ๆ) + ใช้ provider_message ถ้ามี
          const status = err?.response?.status;
          const r = err?.response?.data;
          const item = Array.isArray(r?.results) ? r.results[0] : null;
          const providerMsg = item?.provider_message || r?.message || r?.error;

          const fallbackMsg =
            status === 429 ? (providerMsg || 'โควต้า/เครดิตหมด')
          : status === 503 ? (providerMsg || 'บริการ OCR ขัดข้อง')
          : (providerMsg || err?.message || 'อัปโหลดไม่สำเร็จ');

          perFileSummary.push({
            name: (item?.filename) || file.name,
            status: 'error',
            code:
              status === 429 ? 'OCR_QUOTA_EXCEEDED'
              : status === 503 ? 'OCR_PROVIDER_DOWN'
              : (item?.error_code || 'OCR_REQUEST_FAILED'),
            message: fallbackMsg
          });
        }

        // UX หน่วงเล็กน้อย
        await new Promise((r) => setTimeout(r, 150));
      }

      Swal.close();
      showResultsToast(perFileSummary);
    } catch (error) {
      Swal.close();
      console.error('OCR failed:', error);
      MySwal.fire('เกิดข้อผิดพลาดระหว่างการ OCR', error.message || '', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (e) => e.preventDefault();

  return (
    <div className="container py-5 animate__animated animate__fadeIn">
      <Sidebar />
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <h4 className="mb-0">📤 อัปโหลดไฟล์ OCR</h4>
        <div className="d-flex flex-wrap gap-2">
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results')}>📄 ใบกำกับภาษี</button>
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results-doc')}>📑 เอกสารทั่วไป</button>
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results-taxcert')}>📄 ใบหัก ณ ที่จ่าย</button>
          <button className="btn btn-secondary" onClick={() => navigate('/credit')}>💳 เครดิต</button>
          <button className="btn btn-secondary" onClick={() => navigate('/bankstatement')}>💳 BankStatement</button>
        </div>
      </div>

      {/* 🔑 Admin-only: ตั้งค่า API Key override */}
      <div className="mb-3">
        <label className="form-label fw-bold">🔑 OCR API Key (Override ชั่วคราว)</label>
        <div className="input-group">
          <input
            type={showKey ? 'text' : 'password'}
            className="form-control"
            placeholder="วางคีย์ ถ้าเว้นว่างจะใช้ค่า .env ที่เซิร์ฟเวอร์"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <button className="btn btn-outline-secondary" type="button" onClick={() => setShowKey(s => !s)}>
            {showKey ? 'ซ่อน' : 'แสดง'}
          </button>
          <button className="btn btn-primary" type="button" onClick={saveKey}>
            บันทึก
          </button>
          <button className="btn btn-outline-danger" type="button" onClick={clearKey}>
            ลบคีย์จากเครื่อง
          </button>
        </div>
        <div className="form-text">
          {apiKey?.trim()
            ? 'กำลังใช้คีย์จากหน้าเว็บ (X-OCR-APIKEY)'
            : 'กำลังใช้คีย์จากฝั่งเซิร์ฟเวอร์ (.env)'}
        </div>
      </div>

      <div className="mb-4">
        <label className="form-label fw-bold">เลือกรูปแบบเอกสาร:</label>
        {[
          { value: 'invoice', label: '🧾 ใบกำกับภาษี / ใบเสร็จ / วางบิล' },
          { value: 'thai_doc', label: '📑 เอกสารทั่วไปภาษาไทย' },
          { value: 'tax_cert', label: '📄 ใบหัก ณ ที่จ่าย / ภ.ง.ด. 50 ทวิ' },
          { value: 'thai_credit', label: '💳 ใบแจ้งยอดบัตรเครดิตไทย' }
        ].map(option => (
          <div className="form-check" key={option.value}>
            <input
              className="form-check-input"
              type="radio"
              name="docType"
              id={option.value}
              value={option.value}
              onChange={(e) => setDocType(e.target.value)}
            />
            <label className="form-check-label" htmlFor={option.value}>{option.label}</label>
          </div>
        ))}
        <p className="mt-2 small text-muted">📌 เลือกประเภทเอกสารก่อนอัปโหลดไฟล์</p>
      </div>

      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        className="border border-primary rounded p-5 text-center bg-light animate__animated animate__zoomIn"
        style={{ borderStyle: 'dashed' }}
      >
        {uploading ? (
          <>
            <div className="spinner-border text-primary mb-3" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
            <ul className="list-unstyled small">
              {files.map((file, idx) => <li key={idx}>📄 {file.name}</li>)}
            </ul>
          </>
        ) : (
          <>
            <p className="lead">📂 ลากและวางไฟล์ PDF หรือรูปภาพเพื่อตรวจ OCR</p>
            <label className="btn btn-outline-primary mt-3">
              📁 เลือกไฟล์
              <input
                type="file"
                multiple
                accept=".pdf,.png,.jpg,.jpeg"
                hidden
                onChange={async (e) => {
                  const selectedFiles = Array.from(e.target.files || []);
                  if (!selectedFiles.length) return;
                  const fakeEvent = { preventDefault: () => {}, dataTransfer: { files: selectedFiles } };
                  await handleDrop(fakeEvent);
                }}
              />
            </label>
          </>
        )}
      </div>
    </div>
  );
}
