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
    // mimic the global styles so this page visually matches your auth UI
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.documentElement.style.margin = '0';
    document.documentElement.style.padding = '0';
    document.body.style.height = '100%';
    document.documentElement.style.height = '100%';
    // do not lock overflow to allow scrolling on small screens
    return () => {
      // minimal cleanup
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
      src="oaoffice.jpg"
      alt="Company Logo"
      style={{
        width: 'clamp(100px, 8.32vw, 62.4px)',
        height: 'clamp(100px, 8.32vw, 62.4px)',
        borderRadius: '100%',
        marginBottom: 'clamp(15.6px, 3.12vw, 20.8px)',
        border: '2px solid rgba(255, 255, 255, 1)',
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
      background: 'linear-gradient(to right, #f9efefff, #c9d6ff)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Montserrat', sans-serif",
      padding: 0,
      margin: 0,
      boxSizing: 'border-box'
    },
    card: {
      backgroundColor: '#fff',
      borderRadius: 'clamp(20px, 4vw, 30px)',
      boxShadow: '0 5px 15px rgba(0, 0, 0, 0.35)',
      width: 'clamp(350px, 92vw, 520px)',
      padding: 'clamp(20px, 4vw, 36px)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center'
    },
    title: {
      fontSize: 'clamp(20.8px, 4.16vw, 24.96px)',
      fontWeight: 'bold',
      color: '#333',
      margin: '0 0 clamp(10.4px, 2.08vw, 15.6px) 0'
    },
    span: {
      fontSize: 'clamp(11.44px, 2.08vw, 12.48px)',
      color: '#666',
      marginBottom: 'clamp(15.6px, 3.12vw, 20.8px)',
      textAlign: 'center'
    },
    input: {
      backgroundColor: '#eee',
      border: 'none',
      margin: 'clamp(6.24px, 1.04vw, 8.32px) 0',
      padding: 'clamp(8.32px, 2.08vw, 10.4px) clamp(12.48px, 2.08vw, 15.6px)',
      fontSize: 'clamp(12.48px, 2.08vw, 13.52px)',
      borderRadius: '8px',
      width: '100%',
      outline: 'none',
      boxSizing: 'border-box'
    },
    inputWrapper: { position: 'relative', width: '100%' },
    eyeBtn: {
      position: 'absolute',
      right: '10px',
      top: '50%',
      transform: 'translateY(-50%)',
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      fontSize: 'clamp(12.48px, 2.08vw, 14.56px)'
    },
    button: {
      backgroundColor: '#300398ff',
      color: '#fff',
      fontSize: 'clamp(11.44px, 2.08vw, 12.48px)',
      padding: 'clamp(8.32px, 2.08vw, 10.4px) clamp(36.4px, 6.24vw, 46.8px)',
      border: '1px solid transparent',
      borderRadius: '8px',
      fontWeight: '600',
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      marginTop: 'clamp(8.32px, 2.08vw, 10.4px)',
      cursor: 'pointer',
      width: '100%'
    },
    link: {
      color: '#333',
      fontSize: 'clamp(12.48px, 2.08vw, 13.52px)',
      textDecoration: 'none',
      marginTop: '12px',
      background: 'none',
      border: 'none',
      cursor: 'pointer'
    },
    successText: {
      color: '#2e7d32',
      backgroundColor: 'rgba(46,125,50,0.08)',
      border: '1px solid rgba(46,125,50,0.18)',
      padding: '10px 12px',
      borderRadius: 6,
      marginTop: 12,
      textAlign: 'center',
      width: '100%'
    },
    errorText: {
      color: '#ff6b6b',
      backgroundColor: 'rgba(255, 107, 107, 0.1)',
      border: '1px solid rgba(255, 107, 107, 0.3)',
      padding: '10px 12px',
      borderRadius: 6,
      marginTop: 12,
      textAlign: 'center',
      width: '100%'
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
      title: 'Updating password...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
      showConfirmButton: false,
      confirmButtonColor: '#300398ff'
    });

    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/reset-password`, {
        token,
        newPassword: password
      });

      Swal.close();

      setStatus(res.data.message || thaiMessages.success);
      setSuccess(true);

      await Swal.fire({
        icon: 'success',
        title: thaiMessages.success,
        text: res.data.message || 'You will be redirected to login',
        confirmButtonColor: '#300398ff',
        timer: 2000,
        showConfirmButton: false
      });

      // small delay to ensure UX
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
        initial={{ opacity: 0, y: 8, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.42, ease: 'easeOut' }}
        style={styles.card}
      >
        <CompanyLogo />
        <h1 style={styles.title}>🔑 ตั้งรหัสผ่านใหม่</h1>
        <div style={styles.span}>ตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณ</div>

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
              aria-label={showPassword ? 'Hide password' : 'Show password'}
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
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirm ? '👁️' : '👁️‍🗨️'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            style={{ ...styles.button, opacity: loading ? 0.75 : 1 }}
          >
            {loading ? 'Wait a moment...' : 'รีเซ็ตรหัสผ่าน'}
          </button>

          <button
            type="button"
            onClick={() => navigate('/login')}
            style={styles.link}
          >
            ย้อนกลับไปหน้าเข้าสู่ระบบ
          </button>

          {status && (
            <div style={success ? styles.successText : styles.errorText} role="alert">
              {status} {success && 'กำลังเปลี่ยนเส้นทาง...'}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}