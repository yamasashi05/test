import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import Swal from 'sweetalert2';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [status, setStatus] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Apply global styles for consistent page appearance
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.documentElement.style.margin = '0';
    document.documentElement.style.padding = '0';
    document.body.style.height = '100%';
    document.documentElement.style.height = '100%';
    return () => {
      // Cleanup styles if needed when component unmounts
    };
  }, []);

  const thaiMessages = {
    passwordMismatch: 'รหัสผ่านไม่ตรงกัน',
    success: 'ตั้งรหัสผ่านใหม่สำเร็จ',
    generalError: 'เกิดข้อผิดพลาด',
    fillAll: 'กรุณากรอกข้อมูลให้ครบถ้วน'
  };

  const CompanyLogo = () => (
    <img
      src="/oaoffice.jpg" // Using absolute path for consistency
      alt="Company Logo"
      style={{
        width: 'clamp(80px, 20vw, 120px)', // Responsive logo size
        height: 'clamp(80px, 20vw, 120px)',
        borderRadius: '50%',
        marginBottom: 'clamp(16px, 4vw, 24px)',
        border: '3px solid white',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)'
      }}
    />
  );

  const styles = {
    container: {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: '100vw',
      height: '100vh',
      background: 'linear-gradient(120deg, #f9efefff, #c9d6ff)', // Softer gradient
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Montserrat', 'Kanit', sans-serif",
      padding: '16px', // Padding for small screens
      boxSizing: 'border-box'
    },
    card: {
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(10px)',
      borderRadius: 'clamp(20px, 4vw, 30px)',
      boxShadow: '0 8px 30px rgba(0, 0, 0, 0.12)',
      width: 'clamp(320px, 95vw, 500px)', // Responsive width
      padding: 'clamp(24px, 5vw, 40px)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      border: '1px solid rgba(255, 255, 255, 0.2)'
    },
    title: {
      fontSize: 'clamp(22px, 5vw, 28px)',
      fontWeight: 'bold',
      color: '#333',
      margin: '0 0 clamp(10px, 2vw, 16px) 0'
    },
    span: {
      fontSize: 'clamp(14px, 3vw, 16px)',
      color: '#666',
      marginBottom: 'clamp(20px, 4vw, 30px)',
      textAlign: 'center'
    },
    input: {
      backgroundColor: '#f0f2f5',
      border: '1px solid #ddd',
      margin: 'clamp(8px, 1.5vw, 12px) 0',
      padding: 'clamp(12px, 2.5vw, 16px)',
      fontSize: 'clamp(14px, 3vw, 16px)',
      borderRadius: '10px',
      width: '100%',
      outline: 'none',
      boxSizing: 'border-box',
      transition: 'box-shadow 0.2s, border-color 0.2s'
    },
    inputWrapper: { position: 'relative', width: '100%' },
    eyeBtn: {
      position: 'absolute',
      right: '12px',
      top: '50%',
      transform: 'translateY(-50%)',
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      fontSize: 'clamp(16px, 4vw, 20px)',
      color: '#777'
    },
    button: {
      backgroundColor: '#00406A',
      color: '#fff',
      fontSize: 'clamp(14px, 3vw, 16px)',
      padding: 'clamp(12px, 2.5vw, 16px)',
      border: 'none',
      borderRadius: '10px',
      fontWeight: '600',
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      marginTop: 'clamp(12px, 2vw, 16px)',
      cursor: 'pointer',
      width: '100%',
      transition: 'background-color 0.3s, transform 0.2s'
    },
    link: {
      color: '#555',
      fontSize: 'clamp(12px, 2.5vw, 14px)',
      textDecoration: 'none',
      marginTop: '16px',
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      fontWeight: '500'
    },
    statusText: {
      padding: '12px 16px',
      borderRadius: 8,
      marginTop: 16,
      textAlign: 'center',
      width: '100%',
      fontSize: 'clamp(13px, 2.8vw, 15px)'
    },
    successText: {
      color: '#2e7d32',
      backgroundColor: 'rgba(46,125,50,0.1)',
      border: '1px solid rgba(46,125,50,0.2)',
    },
    errorText: {
      color: '#d32f2f',
      backgroundColor: 'rgba(211,47,47,0.1)',
      border: '1px solid rgba(211,47,47,0.2)',
    }
  };

  const handleReset = async () => {
    if (!password || !confirmPassword) {
      setStatus(thaiMessages.fillAll);
      setSuccess(false);
      return;
    }
    if (password !== confirmPassword) {
      setStatus(thaiMessages.passwordMismatch);
      setSuccess(false);
      return;
    }

    setLoading(true);
    setStatus('');

    Swal.fire({
      title: 'กำลังอัปเดตรหัสผ่าน...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
      showConfirmButton: false
    });

    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/reset-password`, {
        token,
        newPassword: password
      });

      Swal.close();
      setSuccess(true);
      setStatus(res.data.message || thaiMessages.success);

      await Swal.fire({
        icon: 'success',
        title: thaiMessages.success,
        text: 'กำลังนำคุณไปยังหน้าเข้าสู่ระบบ',
        timer: 2500,
        showConfirmButton: false,
        timerProgressBar: true
      });

      setTimeout(() => navigate('/login'), 500);
    } catch (err) {
      Swal.close();
      const message = err.response?.data?.error || thaiMessages.generalError;
      setStatus(message);
      setSuccess(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={styles.card}
      >
        <CompanyLogo />
        <h1 style={styles.title}>🔑 ตั้งรหัสผ่านใหม่</h1>
        <span style={styles.span}>โปรดป้อนรหัสผ่านใหม่สำหรับบัญชีของคุณ</span>

        <div style={{ width: '100%' }}>
          <div style={styles.inputWrapper}>
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="รหัสผ่านใหม่"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={styles.input}
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={styles.eyeBtn}
              aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
            >
              {showPassword ? '👁️' : '👁️‍🗨️'}
            </button>
          </div>

          <div style={styles.inputWrapper}>
            <input
              type={showConfirm ? 'text' : 'password'}
              placeholder="ยืนยันรหัสผ่านใหม่"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              style={styles.input}
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              style={styles.eyeBtn}
              aria-label={showConfirm ? 'ซ่อนรหัสผ่านยืนยัน' : 'แสดงรหัสผ่านยืนยัน'}
            >
              {showConfirm ? '👁️' : '👁️‍🗨️'}
            </button>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={handleReset}
            disabled={loading}
            style={{ ...styles.button, opacity: loading ? 0.7 : 1 }}
          >
            {loading ? 'กรุณารอสักครู่...' : 'รีเซ็ตรหัสผ่าน'}
          </motion.button>

          <button
            type="button"
            onClick={() => navigate('/login')}
            style={styles.link}
          >
            ย้อนกลับไปหน้าเข้าสู่ระบบ
          </button>

          {status && (
            <div style={{ ...styles.statusText, ...(success ? styles.successText : styles.errorText) }} role="alert">
              {status}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}