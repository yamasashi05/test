import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Button, Collapse, Form, Spinner } from 'react-bootstrap';
import Swal from 'sweetalert2';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../Components/Sidebar';
import TutorialOCR from './TutorialOCR';

import kbankLogo from './LogoBank/kbank.jpg';
import bblLogo from './LogoBank/bbl.jpg';
import uobLogo from './LogoBank/uob.jpg';
import krungsriLogo from './LogoBank/krungsri.png';


const API_BASE = process.env.REACT_APP_API_URL;

// Simple i18n map driven by Sidebar's localStorage "language"
const i18n = {
  th: {
    pageTitle: 'ใบแจ้งยอดบัญชีธนาคาร',
    tutorial: 'วิธีใช้งาน',
    selectFiles: 'เลือกไฟล์อย่างน้อยหนึ่งไฟล์',
    dataHistory: 'ประวัติข้อมูล',
    uploadWarnSelect: 'กรุณาเลือกไฟล์อย่างน้อยหนึ่งไฟล์ก่อนอัปโหลด',
    invalidBankType: 'ประเภทธนาคารไม่ถูกต้อง',
    uploadSuccess: 'อัปโหลดไฟล์สำเร็จ!',
    uploadFailed: 'อัปโหลดล้มเหลว',
    needUploadBeforeExport: 'กรุณาอัปโหลดไฟล์ก่อนส่งออก',
    uploadFirst: 'อัปโหลดไฟล์ก่อน',
    titleKBank: 'OCR กสิกร',
    titleBBL: 'OCR ธนาคารกรุงเทพ',
    titleUOB: 'OCR UOB',
    titleKrungsri: 'OCR กรุงศรี',
  },
  en: {
    pageTitle: 'Bank Statement',
    tutorial: 'Tutorial',
    selectFiles: 'Select one or more files',
    dataHistory: 'Data History',
    uploadWarnSelect: 'Please select at least one file before uploading.',
    invalidBankType: 'Invalid bank type.',
    uploadSuccess: 'File upload successful!',
    uploadFailed: 'Upload failed.',
    needUploadBeforeExport: 'Please upload files before exporting.',
    uploadFirst: 'Upload files first',
    titleKBank: 'OCR KBank',
    titleBBL: 'OCR BBL Bank',
    titleUOB: 'OCR UOB Bank',
    titleKrungsri: 'OCR Krungsri Bank',
  },
};

const getUploadURL = (bankType) => {
  switch (bankType) {
    case 'kbank':
      return `${API_BASE}/api/ocrKbank/insert`;
    case 'bbl':
      return `${API_BASE}/api/ocrBBLbank/insert`;
    case 'uob':
      return `${API_BASE}/api/ocrUOBbank/insert`;
    case 'krungsri':
      return `${API_BASE}/api/ocrKrungsriBank/insert`;
    default:
      return '';
  }
};

const getExportURL = (bankType) => {
  switch (bankType) {
    case 'kbank':
      return `${API_BASE}/api/ocrKbank/excel/export-by-ids`;
    case 'bbl':
      return `${API_BASE}/api/ocrBBLbank/excel/export-by-ids`;
    case 'uob':
      return `${API_BASE}/api/ocrUOBbank/excel/export-by-ids`;
    case 'krungsri':
      return `${API_BASE}/api/ocrKrungsriBank/excel/export-by-ids`;
    default:
      return '';
  }
};

const BankPanel = ({ title, bankType, language }) => {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadedFileIds, setUploadedFileIds] = useState([]);
  const token = localStorage.getItem('token');
  const navigate = useNavigate();
  const L = i18n[language] || i18n.en;

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(selectedFiles);
  };

  const handleUpload = async () => {
    if (files.length === 0) {
      Swal.fire(L.uploadWarnSelect, '', 'warning');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });

    const uploadURL = getUploadURL(bankType);
    if (!uploadURL) {
      Swal.fire(L.invalidBankType, '', 'error');
      setUploading(false);
      return;
    }

    try {
      const uiLang = (language === 'th' ? 'tha' : 'eng');
      const res = await axios.post(`${uploadURL}?bankType=${bankType}&lang=${uiLang}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.data) {
        if (res.data.insertedIds) {
          setUploadedFileIds(res.data.insertedIds);
        } else if (res.data.ids) {
          setUploadedFileIds(res.data.ids);
        } else {
          Swal.fire('Upload succeeded but no file IDs returned', '', 'warning');
        }
      }

      Swal.fire(L.uploadSuccess, '', 'success');
      setFiles([]);
    } catch (err) {
      console.error('Upload error:', err);
      Swal.fire(L.uploadFailed, '', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleExportToExcel = async () => {
    if (uploadedFileIds.length === 0) {
      Swal.fire(L.needUploadBeforeExport, '', 'warning');
      return;
    }

    const exportURL = getExportURL(bankType);
    if (!exportURL) {
      Swal.fire(L.invalidBankType, '', 'error');
      return;
    }

    const idsQuery = uploadedFileIds.join(',');

    try {
      const res = await axios.get(`${exportURL}?ids=${idsQuery}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        responseType: 'blob', // download binary file
      });

      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const link = document.createElement('a');
      link.href = window.URL.createObjectURL(blob);
      link.download = `${bankType}_export_${Date.now()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Export error:', err);
      Swal.fire('Export failed.', '', 'error');
    }
  };

  const handleHistory = () => {
    navigate(`/history/${bankType}`);
  };

  const bankLogos = {
    kbank: kbankLogo,
    bbl: bblLogo,
    uob: uobLogo,
    krungsri: krungsriLogo,
  };

  const getButtonVariant = () => {
    switch (bankType) {
      case 'kbank':
        return 'success';
      case 'bbl':
        return 'primary'; // Keep the primary variant, but override with custom style
      case 'uob':
        return 'dark';
      case 'krungsri':
        return 'warning';
      default:
        return 'secondary';
    }
  };

  const getButtonStyle = (bankType) => {
    if (bankType === 'bbl') {
      return {
        backgroundColor: '#012E70',
        borderColor: '#012E70',
        color: '#FFFFFF', // Ensure text is readable (white)
      };
    }
    return {};
  };

  return (
    <div className="p-3 my-3 shadow rounded bg-white d-flex flex-column align-items-center">
      <Button
        variant={getButtonVariant()}
        style={{
          height: "70px",
          width: "900px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "12px",
          fontSize: "1.2rem",
          pointerEvents: "none",
          ...getButtonStyle(bankType), // Apply custom style for BBL
        }}
      >
        <div className="d-flex align-items-center">
          <img
            src={bankLogos[bankType]}
            alt={`${bankType} logo`}
            style={{ height: "32px", marginRight: "10px" }}
          />
          <span>{title}</span>
        </div>
      </Button>
      <div
        className="p-3 bg-light rounded"
        style={{ width: "900px", marginTop: "10px" }}
      >
        <div className="row align-items-center">
          <div className="col-md-6">
            <Form.Group controlId={`file-upload-${bankType}`}>
              <Form.Label>📁 {L.selectFiles}</Form.Label>
              <Form.Control
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
              />
            </Form.Group>
            {files.length > 0 && (
              <ul className="mt-2">
                {files.map((file, idx) => (
                  <li key={idx}>
                    {file.name} ({Math.round(file.size / 1024)} KB)
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="col-md-6 d-flex justify-content-end gap-2 flex-wrap mt-3 mt-md-0">
            <Button variant="warning" onClick={handleUpload} disabled={uploading}>
              {uploading ? <Spinner animation="border" size="sm" /> : "⬆️ Upload"}
            </Button>
            <Button
              variant="outline-success"
              onClick={handleExportToExcel}
              disabled={uploadedFileIds.length === 0}
              title={uploadedFileIds.length === 0 ? L.uploadFirst : ""}
            >
              📤 Export Files to Excel
            </Button>
            <Button variant="outline-secondary" onClick={handleHistory}>
              📚 {L.dataHistory}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default function BankStatement() {
  const [showTooltip, setShowTooltip] = useState(false);

  // Track UI language from Sidebar's setting
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');

  useEffect(() => {
    const handleLanguageChange = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
    const handleStorageChange = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
    window.addEventListener('language-changed', handleLanguageChange);
    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('language-changed', handleLanguageChange);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const L = i18n[language] || i18n.en;

  const toggleTooltip = () => {
    setShowTooltip((prev) => !prev);
  };

  return (
    <div className="container py-4 relative">
      <Sidebar />
      <h2 className="mb-4 cursor-pointer text-2xl font-bold inline-flex items-center">
         📄{L.pageTitle}
        <span
          className="ml-4 text-blue-500 underline cursor-pointer text-base"
          style={{ marginLeft: '1rem', textDecoration: 'underline', color: '#3b82f6', fontSize: '1.5rem' }}
          onClick={toggleTooltip}
        >
          {L.tutorial}
        </span>
      </h2>
      
      {showTooltip && <TutorialOCR onClose={() => setShowTooltip(false)} />}
      <BankPanel title={L.titleKBank} bankType="kbank" language={language} />
      <BankPanel title={L.titleBBL} bankType="bbl" language={language} />
      <BankPanel title={L.titleUOB} bankType="uob" language={language} />
      <BankPanel title={L.titleKrungsri} bankType="krungsri" language={language} />
    </div>
  );
}
