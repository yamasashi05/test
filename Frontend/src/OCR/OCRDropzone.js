import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'animate.css';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import Sidebar from '../Components/Sidebar';

const MySwal = withReactContent(Swal);
const API_BASE = process.env.REACT_APP_API_URL;

export default function OcrDropzone() {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState('');
  const navigate = useNavigate();

  // ---------- helpers ----------
  const summarize = (summary) => {
    const okList = summary.filter(s => s.status === 'ok');
    const errList = summary.filter(s => s.status === 'error');

    const html = `
      <div style="text-align:left">
        <div><b>สำเร็จ:</b> ${okList.length} ไฟล์</div>
        <div><b>ผิดพลาด:</b> ${errList.length} ไฟล์</div>
        ${
          errList.length
            ? `<hr/>
               ${errList.map(s => `
                 <div style="margin-bottom:6px">
                   • <b>${escapeHtml(s.name)}</b>
                   — <code>${escapeHtml(s.code || '-')}</code>
                   : ${escapeHtml(s.message || 'อัปโหลดไม่สำเร็จ')}
                 </div>
               `).join('')}
              `
            : ''
        }
      </div>
    `;

    MySwal.fire({
      title: errList.length ? 'อัปโหลดเสร็จ (มีบางไฟล์ผิดพลาด)' : 'อัปโหลดเสร็จสิ้น',
      html,
      icon: errList.length ? 'warning' : 'success',
      width: 640
    });
  };

  const escapeHtml = (s = '') =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');

  // ---------- main handlers ----------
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

    // เก็บผลลัพธ์ทุกรายการ (success/error ต่อไฟล์)
    const perFileSummary = [];

    try {
      // อัปโหลด “ทีละไฟล์” เพื่อให้สรุปรายไฟล์ชัดเจน
      for (const file of droppedFiles) {
        const formData = new FormData();
        formData.append('files', file);
        formData.append('documentType', docType);

        // ปล่อยให้อ่าน body ได้แม้ status 4xx/5xx เพื่อแสดงรายละเอียด
        let resp;
        try {
          resp = await axios.post(`${API_BASE}/api/ocr-results/upload`, formData, {
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'multipart/form-data'
            },
            validateStatus: () => true // สำคัญ: ให้เราอ่าน resp.data ได้ทุกกรณี
          });
        } catch (networkErr) {
          perFileSummary.push({
            name: file.name,
            status: 'error',
            code: 'NETWORK_ERROR',
            message: networkErr?.message || 'เชื่อมต่อเครือข่ายล้มเหลว'
          });
          // ไล่ไฟล์ถัดไป
          continue;
        }

        // รูปแบบที่ BE ส่งกลับ: { success: boolean, results: [ { filename, status, error_code?, message? } ] }
        const results = Array.isArray(resp?.data?.results) ? resp.data.results : [];
        // เราส่งทีละไฟล์ → คาดว่าจะมีผลลัพธ์ 1 ชิ้น
        if (results.length) {
          const r = results[0];
          if (r.status === 'inserted' || r.status === 'ok' || r.status === true) {
            perFileSummary.push({ name: r.filename || file.name, status: 'ok' });
          } else {
            perFileSummary.push({
              name: r.filename || file.name,
              status: 'error',
              code: r.error_code || mapHttpToCode(resp?.status),
              message: r.message || mapHttpToMessage(resp?.status)
            });
          }
        } else {
          // เผื่ออนาคตที่ BE เปลี่ยนโครงสร้าง
          if (resp?.status >= 200 && resp?.status < 300) {
            perFileSummary.push({ name: file.name, status: 'ok' });
          } else {
            perFileSummary.push({
              name: file.name,
              status: 'error',
              code: mapHttpToCode(resp?.status),
              message: mapHttpToMessage(resp?.status)
            });
          }
        }

        // UX: หน่วงเล็กน้อยให้ progress ดูเนียน
        await new Promise(r => setTimeout(r, 150));
      }

      Swal.close();
      summarize(perFileSummary);
    } catch (err) {
      Swal.close();
      console.error('OCR failed:', err);
      MySwal.fire('เกิดข้อผิดพลาดระหว่างการ OCR', err?.message || '', 'error');
    } finally {
      setUploading(false);
    }
  };

  const mapHttpToCode = (status) => {
    if (status === 429) return 'OCR_QUOTA_EXCEEDED';
    if (status === 503) return 'OCR_PROVIDER_DOWN';
    return 'OCR_REQUEST_FAILED';
    };
  const mapHttpToMessage = (status) => {
    if (status === 429) return 'โควต้า/สิทธิ์การใช้งาน OCR หมด หรือคีย์ไม่ถูกต้อง';
    if (status === 503) return 'บริการ OCR ขัดข้อง';
    return 'เรียกใช้งาน OCR ไม่สำเร็จ';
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

      <div className="mb-4">
        <label className="form-label fw-bold" htmlFor="docType">เลือกรูปแบบเอกสาร:</label>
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
              disabled={uploading}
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
        aria-busy={uploading}
      >
        {uploading ? (
          <>
            <div className="spinner-border text-primary mb-3" role="status" aria-live="polite">
              <span className="visually-hidden">กำลังอัปโหลด...</span>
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
                disabled={uploading}
              />
            </label>
          </>
        )}
      </div>
    </div>
  );
}
