import React, { useState } from 'react';
import axios from 'axios';
import { Button, Collapse, Form, Spinner, Modal } from 'react-bootstrap';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import Swal from 'sweetalert2';
import { FaBars } from 'react-icons/fa';
import Sidebar from './Sidebar';

const SidebarMenu = ({ show, onClose }) => {
  return (
    <Modal show={show} onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title>เมนู</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="d-flex flex-wrap gap-3 justify-content-center">
          <Button variant="outline-primary" href="/">หน้าแรก</Button>
          <Button variant="outline-primary" href="/ocr">OCR</Button>
          <Button variant="outline-primary" href="/user">ผู้ใช้งาน</Button>
          <Button variant="outline-primary" href="/alerts">แจ้งเตือน</Button>
          <Button variant="outline-primary" href="/permissions">Role Permission</Button>
          <Button variant="outline-primary" href="/reconcile">Reconcile</Button>
          <Button variant="outline-dark">Dark Mode</Button>
          <Button variant="outline-primary" href="/finance">Finance</Button>
          <Button variant="outline-danger" href="/logout">ออกจากระบบ</Button>
        </div>
      </Modal.Body>
    </Modal>
  );
};

const BankPanel = ({ title, bankType }) => {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const token = localStorage.getItem('token');

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
    } else {
      setFile(null);
    }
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
      await axios.post(`${process.env.REACT_APP_API_URL}/api/upload/${bankType}`, formData, {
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
          <div className="mb-3">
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
        </div>
      </Collapse>
    </div>
  );
};

export default function BankStatement() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="container py-4 position-relative">
      {/* Hamburger Button (top right) */}
      <Button
        variant="light"
        className="position-absolute top-0 end-0 mt-3 me-3"
        onClick={() => setSidebarOpen(true)}
      >
        <FaBars size={20} />
      </Button>

      <h2 className="mb-4">📄 Bank Statement</h2>
      <BankPanel title="KBank Progress" bankType="kbank" />
      <BankPanel title="BBL Bank Progress" bankType="bbl" />

      {/* Sidebar Modal */}
      <SidebarMenu show={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    </div>
  );
}
