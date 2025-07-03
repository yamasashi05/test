import React, { useState } from 'react';
import axios from 'axios';
import 'bootstrap/dist/css/bootstrap.min.css';
import './Merge.css';
import { Modal, Button } from 'react-bootstrap';

function MergeModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [newFile, setNewFile] = useState(null);
  const [oldFile, setOldFile] = useState(null);
  const [newStartRow, setNewStartRow] = useState(6);
  const [oldStartRow, setOldStartRow] = useState(6);
  const [status, setStatus] = useState('');

  const handleMerge = async (e) => {
    e.preventDefault();
    if (!newFile || !oldFile) {
      alert('กรุณาเลือกทั้งสองไฟล์');
      return;
    }

    const formData = new FormData();
    formData.append('newData', newFile);
    formData.append('oldData', oldFile);
    formData.append('newStartRow', newStartRow);
    formData.append('oldStartRow', oldStartRow);

    try {
      setStatus('🔄 กำลังประมวลผล...');
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/merge`, formData, {
        responseType: 'blob',
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const blob = new Blob([res.data], { type: res.headers['content-type'] });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'merged_by_taxid.xlsx';
      a.click();

      setStatus('✅ สำเร็จแล้ว! ดาวน์โหลดเรียบร้อย');
    } catch (error) {
      console.error(error);
      setStatus('❌ มีข้อผิดพลาด');
    }
  };

  return (
    <div>
      <div className="d-flex gap-2 mb-2">
        <button className="btn btn-outline-primary btn-sm" onClick={() => setIsOpen(true)}>
          📑 Merge TAX ID
        </button>
        <button className="btn btn-info btn-sm" onClick={() => setShowGuide(true)}>❓ คู่มือ</button>
      </div>

      {isOpen && (
        <div className="modal fade show d-block" tabIndex="-1" role="dialog">
          <div className="modal-dialog modal-lg modal-dialog-centered animate__animated animate__zoomIn">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">อัปโหลดไฟล์ Excel</h5>
                <button type="button" className="btn-close" onClick={() => setIsOpen(false)}></button>
              </div>

              <form onSubmit={handleMerge}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">📄 ไฟล์ข้อมูลใหม่:</label>
                    <input type="file" accept=".xlsx" className="form-control" onChange={(e) => setNewFile(e.target.files[0])} />
                    <label className="form-label mt-2">📌 แถวหัวตาราง new.xlsx:</label>
                    <input type="number" className="form-control" value={newStartRow} onChange={(e) => setNewStartRow(e.target.value)} />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">📄 ไฟล์ข้อมูลเก่า:</label>
                    <input type="file" accept=".xlsx" className="form-control" onChange={(e) => setOldFile(e.target.files[0])} />
                    <label className="form-label mt-2">📌 แถวหัวตาราง old.xlsx:</label>
                    <input type="number" className="form-control" value={oldStartRow} onChange={(e) => setOldStartRow(e.target.value)} />
                  </div>

                  {status && <div className="alert alert-info mt-3" role="alert">{status}</div>}
                </div>

                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setIsOpen(false)}>ยกเลิก</button>
                  <button type="submit" className="btn btn-primary">🛠 Merge</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <Modal show={showGuide} onHide={() => setShowGuide(false)}>
        <Modal.Header closeButton>
          <Modal.Title>📘 คู่มือ Merge TAX ID</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ol>
            <li>📂 เลือกไฟล์ใหม่ (new.xlsx) และเก่า (old.xlsx)</li>
            <li>📌 ระบุแถวหัวตารางของแต่ละไฟล์ (ค่าเริ่มต้นคือแถว 6)</li>
            <li>🛠 กดปุ่ม "Merge" เพื่อเริ่มรวมข้อมูลตาม Tax ID</li>
            <li>📥 ระบบจะดาวน์โหลดไฟล์ที่รวมข้อมูลแล้วชื่อว่า <code>merged_by_taxid.xlsx</code></li>
          </ol>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowGuide(false)}>ปิด</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

export default MergeModal;