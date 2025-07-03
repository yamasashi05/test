import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';

export default function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [message, setMessage] = useState('กำลังตรวจสอบ...');
  const [status, setStatus] = useState('info'); // 'info', 'success', 'danger'

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get('token');

    if (!token) {
      setMessage('❌ ไม่พบ token สำหรับยืนยันอีเมล');
      setStatus('danger');
      return;
    }

    axios.get(`${process.env.REACT_APP_API_URL}/api/auth/verify-email?token=${token}`)
      .then(res => {
        setMessage('✅ ยืนยันอีเมลเรียบร้อยแล้ว กำลังนำคุณไปยังหน้าล็อกอิน...');
        setStatus('success');
        setTimeout(() => navigate('/login'), 3000);
      })
      .catch(err => {
        setMessage(err.response?.data?.error || '❌ ลิงก์ไม่ถูกต้องหรือหมดอายุ');
        setStatus('danger');
      });
  }, [location, navigate]);

  return (
    <div className="d-flex justify-content-center align-items-center min-vh-100 bg-light">
      <div className="card shadow-sm p-4 animate__animated animate__fadeIn" style={{ maxWidth: 480 }}>
        <div className="card-body text-center">
          <img src="/favicon.ico" alt="logo" className="mb-3" style={{ width: 60 }} />
          <h3 className="mb-3">🔐 ยืนยันอีเมล</h3>
          <div className={`alert alert-${status}`} role="alert">
            {message}
          </div>
          {status === 'danger' && (
            <button className="btn btn-outline-primary mt-3" onClick={() => navigate('/login')}>
              กลับไปยังหน้าเข้าสู่ระบบ
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
