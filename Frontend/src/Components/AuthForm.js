import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

export default function AuthForm({ onAuthSuccess }) {
  const [form, setForm] = useState({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const navigate = useNavigate();

  const toggleMode = () => {
    setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: !form.isRegister });
    setError('');
  };  

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleForgot = async () => {
    if (!form.email) {
      setError('กรุณากรอกอีเมลเพื่อรีเซ็ตรหัสผ่าน');
      return;
    }
    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/forgot-password`, {
        email: form.email
      });
      alert(res.data.message);
      setForgotMode(false);
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาดขณะส่งคำขอรีเซ็ตรหัสผ่าน');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const base = `${process.env.REACT_APP_API_URL}`;
    const url = `${base}/api/auth/${form.isRegister ? 'register' : 'login'}`;

    if (!form.username || !form.password || (form.isRegister && (!form.confirmPassword || !form.email))) {
      setError('กรุณากรอกข้อมูลให้ครบ');
      return;
    }
    if (form.isRegister && form.password !== form.confirmPassword) {
      setError('รหัสผ่านไม่ตรงกัน');
      return;
    }

    setLoading(true);
    try {
      const payload = form.isRegister
        ? { username: form.username, email: form.email, password: form.password, confirmPassword: form.confirmPassword }
        : { username: form.username, password: form.password };

      const res = await axios.post(url, payload);

      if (form.isRegister) {
        alert('สมัครสมาชิกสำเร็จ กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ');
        setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
      } else {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('role', res.data.user.role);
        localStorage.setItem('username', res.data.user.username);

        await axios.post(`${base}/api/auth/log`, {
          username: res.data.user.username,
          action: 'login',
          role: res.data.user.role,
          timestamp: new Date().toISOString()
        });

        onAuthSuccess?.(res.data.user);
        navigate('/dashboardformonth');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5 animate__animated animate__fadeIn">
      <div className="auth-box card p-4 shadow mx-auto" style={{ maxWidth: 400 }}>
        <div className="text-center">
          <img src="/favicon.ico" alt="logo" style={{ width: 60, marginBottom: 20 }} />
        </div>
        <h2 className="mb-3 text-center">
          {forgotMode ? '🔁 ขอรีเซ็ตรหัสผ่าน' : form.isRegister ? '📝 สมัครสมาชิก' : '🔐 เข้าสู่ระบบ'}
        </h2>

        <form onSubmit={forgotMode ? (e) => { e.preventDefault(); handleForgot(); } : handleSubmit}>
          <div className="mb-3">
            <label className="form-label">👤 Username</label>
            <input type="text" name="username" value={form.username} onChange={handleChange} className="form-control" required={!forgotMode} />
          </div>

          {(form.isRegister || forgotMode) && (
            <div className="mb-3">
              <label className="form-label">📧 Email</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} className="form-control" required />
            </div>
          )}

          {!forgotMode && (
            <div className="mb-3">
              <label className="form-label">🔒 Password</label>
              <input type="password" name="password" value={form.password} onChange={handleChange} className="form-control" required />
            </div>
          )}

          {form.isRegister && (
            <div className="mb-3">
              <label className="form-label">🔒 ยืนยันรหัสผ่าน</label>
              <input type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} className="form-control" required />
            </div>
          )}

          <button type="submit" className="btn btn-primary w-100">
            {loading ? '⏳ กำลังดำเนินการ...' : forgotMode ? '📩 ส่งลิงก์รีเซ็ตรหัสผ่าน' : form.isRegister ? '✅ สมัครสมาชิก' : '➡️ เข้าสู่ระบบ'}
          </button>
        </form>

        {error && <p className="text-danger mt-3 text-center">{error}</p>}

        <div className="text-center mt-3">
          {!forgotMode && (
            <p>
              {form.isRegister ? 'มีบัญชีแล้ว?' : 'ยังไม่มีบัญชี?'}{' '}
              <button onClick={toggleMode} className="btn btn-link p-0">
                {form.isRegister ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
              </button>
            </p>
          )}
          <p>
            <button
              onClick={() => {
                setForgotMode(!forgotMode);
                setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
                setError('');
              }}
              className="btn btn-link p-0"
            >
              {forgotMode ? '🔙 กลับเข้าสู่ระบบ' : '🔁 ลืมรหัสผ่าน?'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
