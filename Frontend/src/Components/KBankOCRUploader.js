import React, { useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import Sidebar from './Sidebar';
const MySwal = withReactContent(Swal);

export default function KBankOCRUploader() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState([]);
  const [loading, setLoading] = useState(false);
  const token = localStorage.getItem('token')
  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

const handleAnalyze = async () => {
  if (!file) return MySwal.fire('กรุณาเลือกไฟล์ก่อน', '', 'warning');

  const formData = new FormData();
  formData.append('file', file);

  try {
    // 🔔 แสดง SweetAlert รอการประมวลผล
    MySwal.fire({
      title: 'กำลังวิเคราะห์...',
      text: 'กรุณารอสักครู่ ข้อมูลกำลังถูกแปลงเป็นข้อความและวิเคราะห์',
      allowOutsideClick: false,
      didOpen: () => {
        MySwal.showLoading();
      },
    });

    const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/ocrKbank`, formData, {
      headers: { 
        'Authorization': `Bearer ${token}` },
        'Content-Type': 'multipart/form-data',
    });

    setResult(res.data.data || []);
    MySwal.fire('วิเคราะห์สำเร็จ', `พบรายการ ${res.data.data?.length || 0} แถว`, 'success');
  } catch (err) {
    console.error('❌ OCR Error:', err);
    MySwal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถวิเคราะห์ไฟล์ได้', 'error');
  }
};

  const handleDownloadExcel = async () => {
    if (!file) return MySwal.fire('กรุณาเลือกไฟล์ก่อน', '', 'warning');

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/ocrKbank/excel`, formData, {
        headers: { 'Content-Type': 'multipart/form-data', 'Authorization': `Bearer ${token}` },
        responseType: 'blob'
      });

      const blob = new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `kbank_result_${Date.now()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('❌ Excel Download Error:', err);
      MySwal.fire('ดาวน์โหลดไม่สำเร็จ', '', 'error');
    }
  };
  const exportToExcel = () => {
    if (result.length === 0) {
      MySwal.fire('ไม่มีข้อมูลให้ส่งออก', '', 'warning');
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(result);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'KBankOCR');

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    saveAs(blob, `kbank_ocr_export_${Date.now()}.xlsx`);
  };

  return (
    <div className="container mt-4">
      <Sidebar/>
      <h4 className="mb-3">📄 KBank OCR Uploader</h4>

      <input type="file" accept="image/*" className="form-control mb-3" onChange={handleFileChange} />

      <div className="d-flex gap-2 mb-3 flex-wrap">
        <button className="btn btn-success" onClick={handleAnalyze} disabled={loading}>
          🔍 วิเคราะห์ OCR
        </button>
        <button className="btn btn-primary" onClick={handleDownloadExcel} disabled={!file}>
          📥 ดาวน์โหลด Excel (จาก API)
        </button>
        <button className="btn btn-outline-secondary" onClick={exportToExcel} disabled={result.length === 0}>
          🧾 Export ตารางเป็น Excel
        </button>
      </div>


      {loading && <p>⏳ กำลังประมวลผล...</p>}

      {result.length > 0 && (
        <div className="table-responsive">
          <table className="table table-bordered table-sm">
            <thead>
              <tr>
                <th>วันที่</th>
                <th>เวลา</th>
                <th>รายการ</th>
                <th>ถอนเงิน/ฝากเงิน</th>
                <th>ยอดคงเหลือ</th>
                <th>ช่องทาง</th>
                <th>รายละเอียด</th>
              </tr>
            </thead>
            <tbody>
              {result.map((row, i) => (
                <tr key={i}>
                  <td>{row['วันที่']}</td>
                  <td>{row['เวลา']}</td>
                  <td>{row['รายการ']}</td>
                  <td>{row['ถอนเงิน/ฝากเงิน']}</td>
                  <td>{row['ยอดคงเหลือ']}</td>
                  <td>{row['ช่องทาง']}</td>
                  <td>{row['รายละเอียด']}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
