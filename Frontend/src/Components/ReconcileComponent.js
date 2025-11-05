import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import React, { useEffect, useState } from 'react';
import { Button, Modal, Row, Col, Spinner, Alert } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);

export default function ReconcileModalButton() {
  const [show, setShow] = useState(false);
  const [ledgerFile, setLedgerFile] = useState(null);
  const [bankFile, setBankFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [draggingLedger, setDraggingLedger] = useState(false);
  const [draggingBank, setDraggingBank] = useState(false);
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');

  const lang = {
    th: {
      buttonTitle: '🔍 กระทบยอด Ledger กับ Bank',
      modalTitle: '🔍 กระทบยอด Ledger กับ Bank',
      ledger: 'Ledger',
      bank: 'Bank',
      dragLedger: '📂 ลากหรือเลือกไฟล์ Ledger',
      dragBank: '🏦 ลากหรือเลือกไฟล์ Bank',
      cancel: 'ยกเลิก',
      start: 'เริ่ม Reconcile',
      warnSelectBoth: 'กรุณาเลือกไฟล์ Ledger และ Bank',
      fileSelected: 'เลือกไฟล์แล้ว: ',
      downloadSuccess: 'ดาวน์โหลดไฟล์เปรียบเทียบแล้ว',
      errorTitle: 'เกิดข้อผิดพลาดในการเปรียบเทียบ',
    },
    en: {
      buttonTitle: '🔍 Reconcile Ledger & Bank',
      modalTitle: '🔍 Reconcile Ledger & Bank',
      ledger: 'Ledger',
      bank: 'Bank',
      dragLedger: '📂 Drag or choose Ledger file',
      dragBank: '🏦 Drag or choose Bank file',
      cancel: 'Cancel',
      start: 'Start Reconcile',
      warnSelectBoth: 'Please select both Ledger and Bank files',
      fileSelected: 'Selected file: ',
      downloadSuccess: 'Reconciled file downloaded',
      errorTitle: 'Error during reconciliation',
    },
  };

  useEffect(() => {
    const handleLanguageChange = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
    const handleStorage = (e) => {
      if (e.key === 'language') setLanguage(e.newValue || 'th');
    };
    window.addEventListener('language-changed', handleLanguageChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('language-changed', handleLanguageChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const handleClose = () => setShow(false);
  const handleShow = () => setShow(true);

  const handleReconcile = async () => {
    if (!ledgerFile || !bankFile) {
      return MySwal.fire({
        icon: 'warning',
        title: lang[language].warnSelectBoth,
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('ledger', ledgerFile);
    formData.append('bank', bankFile);

    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL || `${process.env.REACT_APP_API_URL}`}/api/reconcile`, formData, {
        responseType: 'blob'
      });

      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'reconciled_ledger.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();

      MySwal.fire({
        icon: 'success',
        title: lang[language].downloadSuccess,
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
      handleClose();
    } catch (err) {
      console.error(err);
      MySwal.fire({
        icon: 'error',
        title: lang[language].errorTitle,
        toast: true,
        position: 'top-end',
        timer: 3000,
        showConfirmButton: false
      });
    } finally {
      setLoading(false);
    }
  };

  const DragDropZone = ({ label, onFileSelect, dragging, setDragging }) => {
    const handleDrop = (e) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) {
        onFileSelect(file);
        MySwal.fire({
          icon: 'info',
          title: `${lang[language].fileSelected}${file.name}`,
          toast: true,
          position: 'top-end',
          timer: 1500,
          showConfirmButton: false
        });
      }
    };

    const handleDragOver = (e) => {
      e.preventDefault();
      setDragging(true);
    };

    const handleDragLeave = () => setDragging(false);

    const handleChange = (e) => {
      const file = e.target.files[0];
      if (file) {
        onFileSelect(file);
        MySwal.fire({
          icon: 'info',
          title: `${lang[language].fileSelected}${file.name}`,
          toast: true,
          position: 'top-end',
          timer: 1500,
          showConfirmButton: false
        });
      }
    };

    return (
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`border border-2 rounded p-4 text-center ${dragging ? 'bg-warning-subtle' : 'bg-light'}`}
        style={{ minHeight: '120px' }}
      >
        <div>{label}</div>
        <input type="file" accept=".xlsx" onChange={handleChange} className="form-control mt-2" />
      </div>
    );
  };

  return (
    <>
      <Button variant="outline-warning" onClick={handleShow}>
        {lang[language].buttonTitle}
      </Button>

      <Modal show={show} onHide={handleClose} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>{lang[language].modalTitle}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="mb-3">
            <Col md={6}>
              <h6 className="text-center text-muted">{lang[language].ledger}</h6>
              <DragDropZone label={lang[language].dragLedger} onFileSelect={setLedgerFile} dragging={draggingLedger} setDragging={setDraggingLedger} />
              {ledgerFile && (
                <Alert variant="info" className="mt-2 py-1 px-2">
                  📄 <strong>{ledgerFile.name}</strong>
                </Alert>
              )}
            </Col>
            <Col md={6}>
              <h6 className="text-center text-muted">{lang[language].bank}</h6>
              <DragDropZone label={lang[language].dragBank} onFileSelect={setBankFile} dragging={draggingBank} setDragging={setDraggingBank} />
              {bankFile && (
                <Alert variant="info" className="mt-2 py-1 px-2">
                  📄 <strong>{bankFile.name}</strong>
                </Alert>
              )}
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={handleClose}>{lang[language].cancel}</Button>
          <Button variant="warning" onClick={handleReconcile} disabled={loading}>
            {loading ? <Spinner animation="border" size="sm" /> : lang[language].start}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
