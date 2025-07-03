import React, { useState } from 'react';
import axios from 'axios';

export default function InputFiles({ label, name, fileUrl, editId, onFileUpload }) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file || !editId) return;

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      alert('อนุญาตเฉพาะไฟล์ PDF และรูปภาพ (.jpg, .png) เท่านั้น');
      e.target.value = '';
      return;
    }

    const formData = new FormData();
    formData.append(name, file);

    try {
      setUploading(true);
      setProgress(0);

      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/api/financials/upload/${editId}`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`
          },
          onUploadProgress: (event) => {
            const percent = Math.round((event.loaded * 100) / event.total);
            setProgress(percent);
          }
        }
      );

      const filePath = `${process.env.REACT_APP_API_URL}${response.data.updated[name]}`;
      onFileUpload(name, filePath);
    } catch (err) {
      console.error('Upload failed:', err);
      alert('การอัปโหลดล้มเหลว');
    } finally {
      setUploading(false);
    }
  };

  const handleFileDelete = () => {
    if (window.confirm('ต้องการลบไฟล์นี้หรือไม่?')) {
      onFileUpload(name, '');
    }
  };

  return (
    <div className="mb-4">
      <label className="form-label fw-semibold">{label}</label>
      <div className="input-group">
        <input
          type="file"
          className="form-control"
          accept=".pdf, .jpg, .jpeg, .png"
          onChange={handleFileChange}
        />
      </div>

      {uploading && (
        <div className="progress mt-2" style={{ height: '8px' }}>
          <div
            className="progress-bar progress-bar-striped progress-bar-animated"
            role="progressbar"
            style={{ width: `${progress}%` }}
            aria-valuenow={progress}
            aria-valuemin="0"
            aria-valuemax="100"
          />
        </div>
      )}

      {fileUrl && (
        <div className="mt-2 d-flex align-items-center gap-2">
          <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary">
            🔗 ดูไฟล์
          </a>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={handleFileDelete}
          >
            ❌ ลบไฟล์
          </button>
        </div>
      )}
    </div>
  );
}
