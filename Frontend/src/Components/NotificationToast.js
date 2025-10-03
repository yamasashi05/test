import React, { useEffect, useState } from 'react';
import '../Accounting/Dashboard'; // อย่าลืม import

export default function NotificationToast({ id, message, type = 'info', onRemove }) {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFadeOut(true), 4000); // เริ่ม fadeOut
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (fadeOut) {
      const timeout = setTimeout(() => onRemove(id), 500); // รอให้ fadeOut จบ
      return () => clearTimeout(timeout);
    }
  }, [fadeOut, id, onRemove]);

  const bgColor = {
    success: 'bg-success text-white',
    warning: 'bg-warning text-dark',
    danger: 'bg-danger text-white',
    info: 'bg-info text-white'
  }[type] || 'bg-light';

  return (
    <div
      className={`toast-custom ${fadeOut ? 'fade-out' : 'fade-in'} ${bgColor}`}
      style={{
        minWidth: '320px',
        marginBottom: '12px',
        borderLeft: '6px solid white'
      }}
    >
      <div className="toast-header bg-transparent border-0">
        <strong className="me-auto">🔔 แจ้งเตือน</strong>
        <button type="button" className="btn-close btn-close-white" onClick={() => setFadeOut(true)} />
      </div>

      <div className="toast-body small" style={{ lineHeight: '1.5' }}>
        {message.split('\n').map((line, idx) => {
          const highlight = line.replace(/(หัวข้อ|สถานะ|โดย|เวลา|ผู้ดำเนินงาน):/g, match => `<strong>${match}</strong>`);
          return <div key={idx} dangerouslySetInnerHTML={{ __html: highlight }} />;
        })}
      </div>
    </div>
  );
}
