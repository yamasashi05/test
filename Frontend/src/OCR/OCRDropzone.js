import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'animate.css';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import useLanguage from '../Components/useLanguage';

const MySwal = withReactContent(Swal);
const API_BASE = process.env.REACT_APP_API_URL;

export default function OcrDropzone() {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState('');
  const navigate = useNavigate();
  const { language } = useLanguage();

  const lang = {
    th: {
      summarySuccess: 'สำเร็จ',
      summaryError: 'ผิดพลาด',
      uploadFailed: 'อัปโหลดไม่สำเร็จ',
      uploadDoneSomeFailed: 'อัปโหลดเสร็จ (มีบางไฟล์ผิดพลาด)',
      uploadDone: 'อัปโหลดเสร็จสิ้น',
      mustChooseDocType: 'กรุณาเลือกรูปแบบเอกสารก่อนอัปโหลด',
      notLoggedInTitle: 'ยังไม่ได้ล็อกอิน',
      notLoggedInText: 'กรุณาเข้าสู่ระบบก่อน',
      uploadingTitle: 'กำลังอัปโหลดไฟล์...',
      pleaseWait: 'กรุณารอสักครู่',
      netError: 'เชื่อมต่อเครือข่ายล้มเหลว',
      ocrError: 'เกิดข้อผิดพลาดระหว่างการ OCR',
      quotaExceeded: 'โควต้า/สิทธิ์การใช้งาน OCR หมด หรือคีย์ไม่ถูกต้อง',
      providerDown: 'บริการ OCR ขัดข้อง',
      requestFailed: 'เรียกใช้งาน OCR ไม่สำเร็จ',
      header: '📤 อัปโหลดไฟล์ OCR',
      navInvoices: '📄 ใบกำกับภาษี',
      navDocs: '📑 เอกสารทั่วไป',
      navTaxCert: '📄 ใบหัก ณ ที่จ่าย',
      navCredit: '💳 เครดิต',
      navBankStatement: '💳 BankStatement',
      chooseDocType: 'เลือกรูปแบบเอกสาร:',
      optInvoice: '🧾 ใบกำกับภาษี / ใบเสร็จ / วางบิล',
      optThaiDoc: '📑 เอกสารทั่วไปภาษาไทย',
      optTaxCert: '📄 ใบหัก ณ ที่จ่าย / ภ.ง.ด. 50 ทวิ',
      optThaiCredit: '💳 ใบแจ้งยอดบัตรเครดิตไทย',
      chooseDocTypeHint: '📌 เลือกประเภทเอกสารก่อนอัปโหลดไฟล์',
      spinnerUploading: 'กำลังอัปโหลด...',
      dragDropLead: '📂 ลากและวางไฟล์ PDF หรือรูปภาพเพื่อตรวจ OCR',
      chooseFiles: '📁 เลือกไฟล์',
    },
    en: {
      summarySuccess: 'Success',
      summaryError: 'Errors',
      uploadFailed: 'Upload failed',
      uploadDoneSomeFailed: 'Upload finished (some files failed)',
      uploadDone: 'Upload complete',
      mustChooseDocType: 'Please select a document type before uploading',
      notLoggedInTitle: 'Not logged in',
      notLoggedInText: 'Please log in first',
      uploadingTitle: 'Uploading files...',
      pleaseWait: 'Please wait',
      netError: 'Network connection failed',
      ocrError: 'An error occurred during OCR',
      quotaExceeded: 'OCR quota exhausted or invalid key',
      providerDown: 'OCR provider unavailable',
      requestFailed: 'OCR request failed',
      header: '📤 Upload OCR Files',
      navInvoices: '📄 Tax Invoices',
      navDocs: '📑 General Documents',
      navTaxCert: '📄 Withholding Tax Cert',
      navCredit: '💳 Credit',
      navBankStatement: '💳 Bank Statement',
      chooseDocType: 'Choose document type:',
      optInvoice: '🧾 Tax invoice / receipt / billing',
      optThaiDoc: '📑 Thai general document',
      optTaxCert: '📄 Withholding tax / PND 50 bis',
      optThaiCredit: '💳 Thai credit card statement',
      chooseDocTypeHint: '📌 Select document type before uploading files',
      spinnerUploading: 'Uploading...',
      dragDropLead: '📂 Drag and drop PDF or images to OCR',
      chooseFiles: '📁 Choose files',
    },
  };
  const t = lang[language] || lang.th;

  // ---------- helpers ----------
  const summarize = (summary) => {
    const okList = summary.filter(s => s.status === 'ok');
    const errList = summary.filter(s => s.status === 'error');

    const html = `
      <div style="text-align:left">
        <div><b>${t.summarySuccess}:</b> ${okList.length}</div>
        <div><b>${t.summaryError}:</b> ${errList.length}</div>
        ${
          errList.length
            ? `<hr/>
               ${errList.map(s => `
                 <div style="margin-bottom:6px">
                   • <b>${escapeHtml(s.name)}</b>
                   — <code>${escapeHtml(s.code || '-')}</code>
                   : ${escapeHtml(s.message || t.uploadFailed)}
                 </div>
               `).join('')}
              `
            : ''
        }
      </div>
    `;

    MySwal.fire({
      title: errList.length ? t.uploadDoneSomeFailed : t.uploadDone,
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
      MySwal.fire(t.mustChooseDocType, '', 'warning');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      MySwal.fire(t.notLoggedInTitle, t.notLoggedInText, 'error');
      return;
    }

    setUploading(true);
    MySwal.fire({
      title: t.uploadingTitle,
      html: t.pleaseWait,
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
            message: networkErr?.message || t.netError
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
      MySwal.fire(t.ocrError, err?.message || '', 'error');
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
    if (status === 429) return t.quotaExceeded;
    if (status === 503) return t.providerDown;
    return t.requestFailed;
  };

  const handleDragOver = (e) => e.preventDefault();

  return (
    <div className="container py-5 animate__animated animate__fadeIn">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <h4 className="mb-0">{t.header}</h4>
        <div className="d-flex flex-wrap gap-2">
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results')}>{t.navInvoices}</button>
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results-doc')}>{t.navDocs}</button>
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results-taxcert')}>{t.navTaxCert}</button>
          <button className="btn btn-secondary" onClick={() => navigate('/credit')}>{t.navCredit}</button>
          <button className="btn btn-secondary" onClick={() => navigate('/bankstatement')}>{t.navBankStatement}</button>
        </div>
      </div>

      <div className="mb-4">
        <label className="form-label fw-bold" htmlFor="docType">{t.chooseDocType}</label>
        {[
          { value: 'invoice', label: t.optInvoice },
          { value: 'thai_doc', label: t.optThaiDoc },
          { value: 'tax_cert', label: t.optTaxCert },
          { value: 'thai_credit', label: t.optThaiCredit }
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
        <p className="mt-2 small text-muted">{t.chooseDocTypeHint}</p>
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
              <span className="visually-hidden">{t.spinnerUploading}</span>
            </div>
            <ul className="list-unstyled small">
              {files.map((file, idx) => <li key={idx}>📄 {file.name}</li>)}
            </ul>
          </>
        ) : (
          <>
            <p className="lead">{t.dragDropLead}</p>
            <label className="btn btn-outline-primary mt-3">
              {t.chooseFiles}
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
