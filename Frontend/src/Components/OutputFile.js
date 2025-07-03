import React from 'react';
import './OutputFile.css';

export default function OutputFile({ fileUrl, label, fileType, companyName }) {
  if (!fileUrl) return null;

  // 👇 กำหนดชื่อแสดงผลแทน fileName
  let displayFileName = fileUrl.split('/').pop(); // fallback กรณีอื่น

  if (fileType === 'invoice_file' && companyName) {
    displayFileName = `ค่าทำของ ${companyName}`;
  } else if (fileType === 'supporting_file' && companyName) {
    displayFileName = `ค่าสอบของ ${companyName}`;
  }

  return (
    <div className="output-file-container">
      <p className="output-file-label">{label}</p>
      <a
        href={fileUrl}
        download
        target="_blank"
        rel="noopener noreferrer"
        className="download-button"
      >
        {displayFileName}
      </a>
    </div>
  );
}
