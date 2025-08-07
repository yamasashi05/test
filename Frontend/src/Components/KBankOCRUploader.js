import React, { useState } from 'react';
import axios from 'axios';
import { Button, Collapse, Form, Spinner } from 'react-bootstrap';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import Swal from 'sweetalert2';
import { useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';

const getUploadURL = (bankType) => {
  switch (bankType) {
    case 'kbank':
      return 'http://192.168.0.126:3000/api/ocrKbank/insert';
    case 'bbl':
      return 'http://192.168.0.126:3000/api/ocrBBLbank/insert';
    case 'uob':
      return 'http://192.168.0.126:3000/api/ocrUOBbank/insert';
    case 'krungsri':
      return 'http://192.168.0.126:3000/api/ocrKrungsriBank/insert';
    default:
      return '';
  }
};

const BankPanel = ({ title, bankType }) => {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const token = localStorage.getItem('token');
  const navigate = useNavigate();

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(selectedFiles);
  };

  const handleUpload = async () => {
    if (files.length === 0) {
      Swal.fire('Please select at least one file before uploading.', '', 'warning');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file);
    });

    const uploadURL = getUploadURL(bankType);
    if (!uploadURL) {
      Swal.fire('Invalid bank type.', '', 'error');
      setUploading(false);
      return;
    }

    try {
      await axios.post(`${uploadURL}?bankType=${bankType}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`,
        },
      });

      Swal.fire('File upload successful!', '', 'success');
      setFiles([]);
    } catch (err) {
      console.error('Upload error:', err);
      Swal.fire('Upload failed.', '', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleExportToExcel = () => {
    if (files.length === 0) {
      Swal.fire('Please select at least one file first.', '', 'warning');
      return;
    }

    const workbook = XLSX.utils.book_new();
    const sheetData = [['File Name', 'Size (bytes)', 'Type']];

    files.forEach((file) => {
      sheetData.push([file.name, file.size, file.type]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'File Info');

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    saveAs(blob, `${bankType}_uploaded_files_${Date.now()}.xlsx`);
  };

  const handleHistory = () => {
    navigate(`/history/${bankType}`);
  };

  const getButtonVariant = () => {
    switch (bankType) {
      case 'kbank':
        return 'success';
      case 'bbl':
        return 'primary';
      case 'uob':
        return 'dark';
      case 'krungsri':
        return 'warning';
      default:
        return 'secondary';
    }
  };

  return (
    <div className="p-3 my-3 shadow rounded bg-white">
      <Button
        variant={getButtonVariant()}
        onClick={() => setOpen(!open)}
        aria-controls={`collapse-${bankType}`}
        aria-expanded={open}
        className="w-100 mb-2"
      >
        {title} ⏷
      </Button>

      <Collapse in={open}>
        <div id={`collapse-${bankType}`} className="p-3 bg-light rounded">
          <Form.Group controlId={`file-upload-${bankType}`}>
            <Form.Label>📁 Select one or more files</Form.Label>
            <Form.Control type="file" accept="image/*" multiple onChange={handleFileChange} />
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

          <div className="d-flex gap-2 flex-wrap mt-3">
            <Button variant="warning" onClick={handleUpload} disabled={uploading}>
              {uploading ? <Spinner animation="border" size="sm" /> : '⬆️ Upload'}
            </Button>

            <Button
              variant="outline-success"
              onClick={handleExportToExcel}
              disabled={files.length === 0}
              title={files.length === 0 ? 'Select files first' : ''}
            >
              📤 Export Files to Excel
            </Button>

            <Button variant="outline-secondary" onClick={handleHistory}>
              📚 Data History
            </Button>
          </div>
        </div>
      </Collapse>
    </div>
  );
};

export default function BankStatement() {
  return (
    <div className="container py-4">
      <Sidebar />
      <h2 className="mb-4">📄 Bank Statement</h2>
      <BankPanel title="KBank Progress" bankType="kbank" />
      <BankPanel title="BBL Bank Progress" bankType="bbl" />
      <BankPanel title="UOB Bank Progress" bankType="uob" />
      <BankPanel title="Krungsri Bank Progress" bankType="krungsri" />
    </div>
  );
}
