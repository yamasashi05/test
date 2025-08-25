import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BsGlobe } from "react-icons/bs";
import { Button } from 'react-bootstrap';


export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [message, setMessage] = useState('Verifying your email...');
  const [email, setEmail] = useState(''); // State for resend email input
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "th");

  useEffect(() => {
    const onLangChange = (e) => {
      const newLang = (e && e.detail) || localStorage.getItem("language") || "th";
      setLanguage(newLang);
    };
    const onStorage = (e) => {
      if (e.key === "language") setLanguage(e.newValue || "th");
    };
    window.addEventListener("language-changed", onLangChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const lang = {
    th: {
      verifying: "กำลังยืนยันอีเมลของคุณ...",
      noToken: "ไม่พบโทเค็นการยืนยัน คุณสามารถขอใหม่ได้ด้านล่าง",
      successMessage: "ยืนยันอีเมลสำเร็จ! กำลังเปลี่ยนเส้นทางไปยังหน้าเข้าสู่ระบบ...",
      errorMessage: "ลิงก์ยืนยันไม่ถูกต้องหรือหมดอายุ",
      resendMessage: "ส่งอีเมลยืนยันใหม่แล้ว",
      resendErrorMessage: "ไม่สามารถส่งอีเมลยืนยันใหม่ได้",
      enterEmail: "กรุณากรอกที่อยู่อีเมลของคุณ",
      pageTitle: "🔐 การยืนยันอีเมล",
      resendPlaceholder: "กรอกอีเมลของคุณเพื่อส่งอีกครั้ง",
      resendButton: "ส่งอีเมลยืนยันอีกครั้ง",
      backToLogin: "กลับไปหน้าเข้าสู่ระบบ"
    },
    en: {
      verifying: "Verifying your email...",
      noToken: "No verification token found. You can request a new one below.",
      successMessage: "Email verified successfully! Redirecting to login...",
      errorMessage: "Invalid or expired verification link.",
      resendMessage: "A new verification email has been sent.",
      resendErrorMessage: "Failed to resend verification email.",
      enterEmail: "Please enter your email address.",
      pageTitle: "🔐 Email Verification",
      resendPlaceholder: "Enter your email to resend",
      resendButton: "Resend Verification Email",
      backToLogin: "Back to Login"
    }
  };


  useEffect(() => {
    setMessage(lang[language].verifying);
    document.body.style.margin = '0';
    document.documentElement.style.margin = '0';

    if (!token) {
      setMessage(lang[language].noToken);
      setStatus('error');
      return;
    }

    const verifyEmail = async () => {
      try {
        const base = process.env.REACT_APP_API_URL;
        const res = await axios.get(`${base}/api/auth/verify-email`, { params: { token } });
        setMessage(res.data.message || lang[language].successMessage);
        setStatus('success');
        setTimeout(() => navigate('/login'), 3500);
      } catch (err) {
        setMessage(err.response?.data?.error || lang[language].errorMessage);
        setStatus('error');
      }
    };

    verifyEmail();
  }, [token, navigate, language]);

  const toggleLanguage = () => {
    const newLang = language === "th" ? "en" : "th";
    setLanguage(newLang);
    localStorage.setItem("language", newLang);
    try { window.dispatchEvent(new CustomEvent('language-changed', { detail: newLang })); } catch (e) {}
  };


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
      background: 'linear-gradient(120deg, #f9f9f9, #e6e9ff)',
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
      cursor: 'pointer',
      transition: 'background-color 0.3s',
      width: '100%' // Ensure buttons take full width of their container
    },
    input: {
      backgroundColor: '#f0f2f5',
      border: '1px solid #ddd',
      marginBottom: '20px', // Use margin bottom instead of top
      padding: '12px',
      fontSize: '14px',
      borderRadius: '8px',
      width: '100%',
      outline: 'none',
      boxSizing: 'border-box',
    }
  };



  const handleResendVerification = async () => {
    if (!email) {
      setMessage(lang[language].enterEmail);
      return;
    }
    try {
      const base = process.env.REACT_APP_API_URL;
      const res = await axios.post(`${base}/api/auth/resend-verification`, { email });
      setMessage(res.data.message || lang[language].resendMessage);
      setStatus('success');
    } catch (err) {
      setMessage(err.response?.data?.error || lang[language].resendErrorMessage);
      setStatus('error');
    }
  };

  return (
    <div style={styles.container}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={styles.card}
      >
        <div style={{ position: 'absolute', top: '20px', right: '20px' }}>
          <Button
            variant="link"
            className="p-0 me-3 text-decoration-none"
            onClick={toggleLanguage}
          >
            <BsGlobe className="me-1" />
            {language === "th" ? "TH" : "EN"}
          </Button>
        </div>
        <CompanyLogo />
        <h1 style={styles.title}>{lang[language].pageTitle}</h1>

        <div style={{
          ...styles.statusText,
          ...(status === 'success' ? styles.successText : status === 'error' ? styles.errorText : {})
        }} role="alert">
          {message}
        </div>

        {status === 'error' && (
          <div style={{ width: '100%', marginTop: '20px' }}>
            <input
              type="email"
              placeholder={lang[language].resendPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={styles.input}
            />
            {/* Button container with spacing */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button type="button" onClick={handleResendVerification} style={styles.button}>
                {lang[language].resendButton}
              </button>
              <button
                type="button"
                onClick={() => navigate('/login')}
                style={{ ...styles.button, backgroundColor: '#6c757d' }}
              >
                {lang[language].backToLogin}
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}