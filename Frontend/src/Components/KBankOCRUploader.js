import React, { useState } from 'react';
import axios from 'axios';
import { Button, Collapse, Form, Spinner } from 'react-bootstrap';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import Swal from 'sweetalert2';
import Sidebar from './Sidebar';

const BankPanel = ({ title, bankType }) => {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const token = localStorage.getItem('token');

  const handleFileChange = (e) => {
    setFile(e.target.files[0] || null);
  };

  const handleUpload = async () => {
    if (!file) {
      Swal.fire('Please select a file before uploading.', '', 'warning');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      await axios.post(`http://192.168.0.126:3000/api/upload/${bankType}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`,
        },
      });
      Swal.fire('File upload successful!', '', 'success');
      setFile(null);
    } catch (err) {
      console.error('Upload error:', err);
      Swal.fire('Upload failed.', '', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleExportToExcel = () => {
    if (!file) {
      Swal.fire('Please select a file first.', '', 'warning');
      return;
    }

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet([
      ['File Name', 'Size (bytes)', 'Type'],
      [file.name, file.size, file.type],
    ]);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'File Info');

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    saveAs(blob, `${bankType}_uploaded_file_${Date.now()}.xlsx`);
  };

  const handleHistory = () => {
    window.open(`/history/${bankType}`, '_blank');
  };

  return (
    <div className="p-3 my-3 shadow rounded bg-white">
      <Button
        variant={bankType === 'kbank' ? 'success' : 'primary'}
        onClick={() => setOpen(!open)}
        aria-controls={`collapse-${bankType}`}
        aria-expanded={open}
        className="w-100 mb-2"
      >
        {title} ⏷
      </Button>

      <Collapse in={open}>
        <div id={`collapse-${bankType}`} className="p-3 bg-light rounded">
          <Form.Label>📁 Drop file here</Form.Label>
          <Form.Control type="file" accept="image/*" onChange={handleFileChange} />
          <div className="d-flex gap-2 flex-wrap mt-2">
            <Button variant="warning" onClick={handleUpload} disabled={uploading}>
              {uploading ? <Spinner animation="border" size="sm" /> : 'Upload'}
            </Button>
            <Button variant="outline-success" onClick={handleExportToExcel}>
              📤 Export File to Excel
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
    </div>
  );
}
