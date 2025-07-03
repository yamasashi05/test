import React, { useState } from 'react';
import axios from 'axios';
import { useSearchParams, useNavigate } from 'react-router-dom';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const handleReset = async () => {
    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/reset-password`, {
        token,
        newPassword: password
      });
      setStatus(res.data.message || 'ตั้งรหัสผ่านใหม่สำเร็จ');
      setSuccess(true);
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      setStatus(err.response?.data?.error || 'เกิดข้อผิดพลาด');
      setSuccess(false);
    }
  };

  return (
    <div
      className="container mt-5 animate__animated animate__fadeIn"
      style={{ maxWidth: 400 }}
    >
      <div className="text-center mb-4">
        <img src="/favicon.ico" alt="logo" style={{ width: 60 }} />
      </div>
      <h4 className="text-center mb-3">🔑 ตั้งรหัสผ่านใหม่</h4>
      <input
        type="password"
        placeholder="รหัสผ่านใหม่"
        className="form-control mb-3"
        value={password}
        onChange={e => setPassword(e.target.value)}
      />
      <button className="btn btn-primary w-100" onClick={handleReset}>รีเซ็ตรหัสผ่าน</button>
      {status && (
        <div className={`alert mt-3 ${success ? 'alert-success' : 'alert-danger'}`} role="alert">
          {status} {success && 'กำลังเปลี่ยนเส้นทาง...'}
        </div>
      )}
    </div>
  );
}
