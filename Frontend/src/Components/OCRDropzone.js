import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'animate.css';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import Sidebar from './Sidebar';
const MySwal = withReactContent(Swal);

export default function OcrDropzone() {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState('');
  const navigate = useNavigate();

  const handleDrop = async (e) => {
    e.preventDefault();
    const droppedFiles = Array.from(e.dataTransfer.files);
    setFiles(droppedFiles);

    if (!docType) {
      MySwal.fire('กรุณาเลือกรูปแบบเอกสารก่อนอัปโหลด', '', 'warning');
      return;
    }

    const token = localStorage.getItem('token');
    setUploading(true);

    const loadingSwal = MySwal.fire({
      title: 'กำลังอัปโหลดไฟล์...',
      html: 'กรุณารอสักครู่',
      allowOutsideClick: false,
      didOpen: () => MySwal.showLoading()
    });

    try {
      for (let i = 0; i < droppedFiles.length; i++) {
        const file = droppedFiles[i];
        const formData = new FormData();
        formData.append('files', file);
        formData.append('documentType', docType);

        for (let pair of formData.entries()) {
          console.log('🧾 FormData:', pair[0], pair[1]);
        }

        await axios.post(`${process.env.REACT_APP_API_URL}/api/ocr-results/upload`, formData, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        });

        await new Promise(resolve => setTimeout(resolve, 300));
      }

      MySwal.fire('อัปโหลดเสร็จสิ้นแล้ว', '', 'success');
    } catch (error) {
      console.error('OCR failed:', error);
      MySwal.fire('เกิดข้อผิดพลาดระหว่างการ OCR', error.message || '', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (e) => e.preventDefault();

  return (

    <div className="container py-5 animate__animated animate__fadeIn">
      {/* <Sidebar /> */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <h4 className="mb-0">📤 อัปโหลดไฟล์ OCR</h4>
        <div className="d-flex flex-wrap gap-2">
          <button className="btn btn-outline-dark" onClick={() => navigate('/')}>🏠 กลับหน้า Dashboard</button>
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results')}>📄 ใบกำกับภาษี</button>
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results-doc')}>📑 เอกสารทั่วไป</button>
          <button className="btn btn-secondary" onClick={() => navigate('/ocr-results-taxcert')}>📄 ใบหัก ณ ที่จ่าย</button>
          <button className="btn btn-secondary" onClick={() => navigate('/credit')}>💳 เครดิต</button>
          <button className="btn btn-secondary" onClick={() => navigate('/bankstatement')}>💳 BankStatement</button>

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
            <input className="form-check-input" type="radio" name="docType" id={option.value} value={option.value} onChange={(e) => setDocType(e.target.value)} />
            <label className="form-check-label" htmlFor={option.value}>{option.label}</label>
          </div>
        ))}
        <p className="mt-2 small text-muted">📌 เลือกประเภทเอกสารก่อนอัปโหลดไฟล์</p>
      </div>

      <div onDrop={handleDrop} onDragOver={handleDragOver} className="border border-primary rounded p-5 text-center bg-light animate__animated animate__zoomIn" style={{ borderStyle: 'dashed' }}>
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
                  const selectedFiles = Array.from(e.target.files);
                  const fakeEvent = { preventDefault: () => { }, dataTransfer: { files: selectedFiles } };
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
