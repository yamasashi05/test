import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [message, setMessage] = useState('กำลังตรวจสอบข้อมูลการยืนยัน...');

  const CompanyLogo = () => (
    <img src="/oaoffice.jpg" alt="Company Logo" style={{
      width: 'clamp(80px, 20vw, 120px)',
      height: 'clamp(80px, 20vw, 120px)',
      borderRadius: '50%',
      marginBottom: 'clamp(16px, 4vw, 24px)',
      border: '3px solid white',
      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)'
    }} />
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
      background: 'linear-gradient(120deg, #f9efefff, #c9d6ff)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Montserrat', 'Kanit', sans-serif",
      padding: '16px',
      boxSizing: 'border-box'
    },
    card: {
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      backdropFilter: 'blur(10px)',
      borderRadius: 'clamp(20px, 4vw, 30px)',
      boxShadow: '0 8px 30px rgba(0, 0, 0, 0.12)',
      width: 'clamp(320px, 95vw, 520px)',
      padding: 'clamp(24px, 5vw, 40px)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      textAlign: 'center'
    },
    title: {
      fontSize: 'clamp(22px, 5vw, 28px)',
      fontWeight: 'bold',
      color: '#333',
      margin: '0 0 16px 0'
    },
    statusText: {
      fontSize: 'clamp(14px, 3vw, 16px)',
      padding: '12px 16px',
      borderRadius: 8,
      width: '100%',
      fontWeight: '500'
    },
    successText: {
      color: '#2e7d32',
      backgroundColor: 'rgba(46, 125, 50, 0.1)',
    },
    errorText: {
      color: '#d32f2f',
      backgroundColor: 'rgba(211, 47, 47, 0.1)',
    },
    button: {
      backgroundColor: '#00406A',
      color: '#fff',
      fontSize: 'clamp(14px, 3vw, 16px)',
      padding: '12px 24px',
      border: 'none',
      borderRadius: 8,
      fontWeight: 600,
      marginTop: 20,
      cursor: 'pointer',
      transition: 'background-color 0.3s'
    }
  };

  useEffect(() => {
    // Basic styles for full-page layout
    document.body.style.margin = '0';
    document.documentElement.style.margin = '0';

    if (!token) {
      setMessage('❌ ไม่พบ Token สำหรับยืนยันอีเมล');
      setStatus('error');
      return;
    }

    const verifyEmail = async () => {
      try {
        const base = process.env.REACT_APP_API_URL;
        const res = await axios.get(`${base}/api/auth/verify-email`, { params: { token } });
        setMessage(res.data.message || '✅ ยืนยันอีเมลสำเร็จ! กำลังนำคุณไปหน้าเข้าสู่ระบบ...');
        setStatus('success');
        setTimeout(() => navigate('/login'), 3500);
      } catch (err) {
        setMessage(err.response?.data?.error || '❌ ลิงก์ยืนยันไม่ถูกต้องหรือหมดอายุแล้ว');
        setStatus('error');
      }
    };

    verifyEmail();
  }, [token, navigate]);

  return (
    <div style={styles.container}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={styles.card}
      >
        <CompanyLogo />
        <h1 style={styles.title}>🔐 ยืนยันอีเมล</h1>

        <div style={{
          ...styles.statusText,
          ...(status === 'success' ? styles.successText : styles.errorText)
        }} role="alert">
          {message}
        </div>

        {status === 'error' && (
          <button type="button" onClick={() => navigate('/login')} style={styles.button}>
            กลับไปหน้าเข้าสู่ระบบ
          </button>
        )}
      </motion.div>
    </div>
  );
}