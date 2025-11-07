import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { motion, AnimatePresence } from 'framer-motion';
import { BsGlobe } from 'react-icons/bs';
import { Button } from 'react-bootstrap';
import { syncInternAccessCache } from './internAccessClient';

export default function AuthForm({ onAuthSuccess }) {
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    isRegister: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof document === 'undefined') {
      return false;
    }
    return document.documentElement.getAttribute('data-bs-theme') === 'dark';
  });
  const navigate = useNavigate();
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "th");

  const lang = {
    th: {
      login: "เข้าสู่ระบบ",
      register: "ลงทะเบียน",
      loginToContinue: "ใช้ชื่อผู้ใช้และรหัสผ่านของคุณ",
      resetPassword: "รีเซ็ตรหัสผ่าน",
      resetPasswordInstructions: "กรุณากรอกชื่อผู้ใช้และอีเมลเพื่อรีเซ็ตรหัสผ่าน",
      namePlaceholder: "ชื่อ",
      usernamePlaceholder: "ชื่อผู้ใช้",
      emailPlaceholder: "อีเมล",
      passwordPlaceholder: "รหัสผ่าน",
      confirmPasswordPlaceholder: "ยืนยันรหัสผ่าน",
      resetButton: "รีเซ็ต",
      registerButton: "ลงทะเบียน",
      loginButton: "เข้าสู่ระบบ",
      waitMessage: "กรุณารอสักครู่...",
      forgotPassword: "ลืมรหัสผ่าน?",
      backToLogin: "กลับไปหน้าเข้าสู่ระบบ",
      helloFriend: "สวัสดีเพื่อน!",
      registerDetails: "ลงทะเบียนด้วยข้อมูลส่วนตัวของคุณเพื่อใช้ฟีเจอร์ทั้งหมด",
      welcomeBack: "ยินดีต้อนรับกลับมา!",
      enterDetails: "กรอกข้อมูลส่วนตัวของคุณเพื่อเข้าสู่ระบบ",
      userNotFound: 'ไม่พบผู้ใช้งาน',
      wrongPassword: 'รหัสผ่านไม่ถูกต้อง',
      fillAllFields: 'กรุณากรอกข้อมูลให้ครบถ้วน',
      passwordMismatch: 'รหัสผ่านไม่ตรงกัน',
      emailRequired: 'กรุณากรอกอีเมลเพื่อรีเซ็ตรหัสผ่าน',
      registrationSuccess: 'ลงทะเบียนสำเร็จ!',
      confirmEmail: 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ',
      resetLinkSent: 'ส่งลิงก์รีเซ็ตแล้ว',
      loginError: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ',
      generalError: 'เกิดข้อผิดพลาด',
      sendingResetLink: 'กำลังส่งลิงก์รีเซ็ต...',
      registering: 'กำลังลงทะเบียน...',
      signingIn: 'กำลังเข้าสู่ระบบ...',
      loginSuccessTitle: 'เข้าสู่ระบบสำเร็จ',
      welcomeUserText: 'ยินดีต้อนรับ, ',
      errorTitle: 'ข้อผิดพลาด'
    },
    en: {
      login: "Sign In",
      register: "Create Account",
      loginToContinue: "Use your username and password",
      resetPassword: "Reset Password",
      resetPasswordInstructions: "Please enter username and email to reset password",
      namePlaceholder: "Name",
      usernamePlaceholder: "Username",
      emailPlaceholder: "Email",
      passwordPlaceholder: "Password",
      confirmPasswordPlaceholder: "Confirm Password",
      resetButton: "Reset",
      registerButton: "Sign Up",
      loginButton: "Sign In",
      waitMessage: "Wait a moment...",
      forgotPassword: "Forgot your password?",
      backToLogin: "Back to Login",
      helloFriend: "Hello, Friend!",
      registerDetails: "Register with your personal details to use all of site features",
      welcomeBack: "Welcome Back!",
      enterDetails: "Enter your personal details to use all of site features",
      userNotFound: 'User not found',
      wrongPassword: 'Invalid password',
      fillAllFields: 'Please fill all information.',
      passwordMismatch: 'Passwords do not match',
      emailRequired: 'Please enter your email to reset password.',
      registrationSuccess: 'Registration Successful!',
      confirmEmail: 'Please confirm your email before logging in.',
      resetLinkSent: 'Reset Link Sent',
      loginError: 'Error logging in.',
      generalError: 'An error occurred.',
      sendingResetLink: 'Sending reset link...',
      registering: 'Registering...',
      signingIn: 'Signing in...',
      loginSuccessTitle: 'Logged in',
      welcomeUserText: 'Welcome, ',
      errorTitle: 'Error'
    }
  };


  useEffect(() => {
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.documentElement.style.margin = '0';
    document.documentElement.style.padding = '0';

    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const syncTheme = () => {
      setIsDarkMode(document.documentElement.getAttribute('data-bs-theme') === 'dark');
    };

    syncTheme();

    const handleThemeChanged = (event) => {
      if (event?.detail) {
        setIsDarkMode(event.detail === 'dark');
        return;
      }
      syncTheme();
    };

    window.addEventListener('theme-changed', handleThemeChanged);

    return () => {
      window.removeEventListener('theme-changed', handleThemeChanged);
    };
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const toggleMode = () => {
    setForm({
      name: '',
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      isRegister: !form.isRegister,
    });
    setError('');
    setForgotMode(false);
  };
  
  const toggleLanguage = () => {
    const newLang = language === "th" ? "en" : "th";
    setLanguage(newLang);
    localStorage.setItem("language", newLang);
    // notify other components in same window to update language immediately
    try { window.dispatchEvent(new CustomEvent('language-changed', { detail: newLang })); } catch (e) {}
  };

  const handleForgot = async () => {
    if (!form.email) {
      setError(lang[language].emailRequired);
      return;
    }
    setError('');
    setLoading(true);
    Swal.fire({
      title: lang[language].sendingResetLink,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
      showConfirmButton: false,
      background: isDarkMode ? '#0f172a' : '#fff',
      color: isDarkMode ? '#e2e8f0' : undefined
    });
    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/forgot-password`, {
        email: form.email,
      });
      Swal.close();
      await Swal.fire({
        icon: 'info',
        title: lang[language].resetLinkSent,
        text: res.data.message || '',
        confirmButtonColor: '#00406A',
        background: isDarkMode ? '#0f172a' : '#fff',
        color: isDarkMode ? '#e2e8f0' : undefined
      });
      setForgotMode(false);
      setForm({ name: '', username: '', email: '', password: '', confirmPassword: '', isRegister: false });
    } catch (err) {
      Swal.close();
      const message = err.response?.data?.error || lang[language].generalError;
      setError(message);
      Swal.fire({ icon: 'error', title: lang[language].errorTitle, text: message, confirmButtonColor: '#00406A', background: isDarkMode ? '#0f172a' : undefined, color: isDarkMode ? '#e2e8f0' : undefined });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const base = `${process.env.REACT_APP_API_URL}`;
    const url = `${base}/api/auth/${form.isRegister ? 'register' : 'login'}`;

    if (!form.username || !form.password || (form.isRegister && (!form.name || !form.confirmPassword || !form.email))) {
      setError(lang[language].fillAllFields);
      return;
    }
    if (form.isRegister && form.password !== form.confirmPassword) {
      setError(lang[language].passwordMismatch);
      return;
    }
    setError('');
    setLoading(true);
    Swal.fire({
      title: form.isRegister ? lang[language].registering : lang[language].signingIn,
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
      showConfirmButton: false,
    });
    try {
      const payload = form.isRegister
        ? { name: form.name, username: form.username, email: form.email, password: form.password, confirmPassword: form.confirmPassword }
        : { username: form.username, password: form.password };
      const res = await axios.post(url, payload);
      Swal.close();
      if (form.isRegister) {
        await Swal.fire({
          icon: 'success',
          title: lang[language].registrationSuccess,
          text: lang[language].confirmEmail,
          confirmButtonColor: '#00406A',
          background: isDarkMode ? '#0f172a' : '#fff',
          color: isDarkMode ? '#e2e8f0' : undefined
        });
        setForm({ name: '', username: '', email: '', password: '', confirmPassword: '', isRegister: false });
      } else {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('role', res.data.user.role || '');
        localStorage.setItem('username', res.data.user.username || '');
        if (res?.data?.user?.name) localStorage.setItem('name', res.data.user.name);
        if (res?.data?.user?.email) localStorage.setItem('email', res.data.user.email);
        try {
          await syncInternAccessCache({ token: res.data.token, username: res.data.user.username });
        } catch (syncErr) {
          console.warn('Failed to sync intern access cache', syncErr);
        }
        try {
          await axios.post(`${base}/api/auth/log`, {
            username: res.data.user.username,
            action: 'Login',
            role: res.data.user.role,
            timestamp: new Date().toISOString(),
          });
        } catch (logErr) { /* ignore logging errors */ }
        await Swal.fire({
          icon: 'success',
          title: lang[language].loginSuccessTitle,
          text: `${lang[language].welcomeUserText}${res?.data?.user?.name || res?.data?.user?.username || ''}!`,
          timer: 900,
          showConfirmButton: false,
          background: isDarkMode ? '#0f172a' : '#fff',
          color: isDarkMode ? '#e2e8f0' : undefined
        });
        onAuthSuccess?.(res.data.user);
        navigate('/');
      }
    } catch (err) {
      Swal.close();
      const errorMessage = err.response?.data?.error || '';
      if (errorMessage.includes('User not found') || errorMessage.includes('ไม่พบผู้ใช้')) {
        setError(lang[language].userNotFound);
        Swal.fire({ icon: 'error', title: lang[language].userNotFound, text: errorMessage, confirmButtonColor: '#00406A', background: isDarkMode ? '#0f172a' : undefined, color: isDarkMode ? '#e2e8f0' : undefined });
      } else if (errorMessage.includes('Invalid password') || errorMessage.includes('รหัสผ่านไม่ถูกต้อง')) {
        setError(lang[language].wrongPassword);
        Swal.fire({ icon: 'error', title: lang[language].wrongPassword, text: errorMessage, confirmButtonColor: '#00406A', background: isDarkMode ? '#0f172a' : undefined, color: isDarkMode ? '#e2e8f0' : undefined });
      } else {
        setError(lang[language].loginError);
        Swal.fire({ icon: 'error', title: lang[language].loginError, text: errorMessage || lang[language].generalError, confirmButtonColor: '#300398ff', background: isDarkMode ? '#0f172a' : undefined, color: isDarkMode ? '#e2e8f0' : undefined });
      }
    } finally {
      setLoading(false);
    }
  };

  const palette = useMemo(() => (
    isDarkMode
      ? {
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          card: 'rgba(15, 23, 42, 0.92)',
          surface: 'rgba(30, 41, 59, 0.86)',
          shadow: '0 24px 55px rgba(8, 15, 34, 0.65)',
          text: '#e2e8f0',
          heading: '#f8fafc',
          muted: 'rgba(203, 213, 225, 0.82)',
          border: '1px solid rgba(148, 163, 184, 0.45)',
          inputBg: 'rgba(15, 23, 42, 0.68)',
          inputBorder: '1px solid rgba(148, 163, 184, 0.35)',
          link: '#38bdf8',
          buttonBg: '#0ea5e9',
          buttonColor: '#0b1120',
          buttonBorder: '1px solid rgba(14, 165, 233, 0.55)',
          toggleGradient: 'linear-gradient(135deg, rgba(14, 165, 233, 0.75), rgba(59, 130, 246, 0.82))',
          toggleText: 'rgba(226, 232, 240, 0.96)',
          toggleTitle: '#f8fafc',
          toggleSubtext: 'rgba(203, 213, 225, 0.88)',
          error: '#f87171',
          errorBg: 'rgba(248, 113, 113, 0.18)',
          errorBorder: '1px solid rgba(248, 113, 113, 0.45)',
          plainButtonBorder: '1px solid rgba(148, 163, 184, 0.4)',
          plainButtonColor: '#e2e8f0',
          overlay: 'rgba(15, 23, 42, 0.45)',
          logoBorder: '2px solid rgba(14, 165, 233, 0.6)'
        }
      : {
          background: 'linear-gradient(to right, #f9efefff, #c9d6ff)',
          card: '#fff',
          surface: '#fff',
          shadow: '0 5px 15px rgba(0, 0, 0, 0.35)',
          text: '#333',
          heading: '#333',
          muted: '#666',
          border: 'none',
          inputBg: '#eee',
          inputBorder: '1px solid transparent',
          link: '#333',
          buttonBg: '#00406A',
          buttonColor: '#fff',
          buttonBorder: '1px solid transparent',
          toggleGradient: 'linear-gradient(to right, #033c63c4, #00406A)',
          toggleText: 'rgba(255, 255, 255, 0.9)',
          toggleTitle: '#fff',
          toggleSubtext: 'rgba(255, 255, 255, 0.9)',
          error: '#ff6b6b',
          errorBg: 'rgba(255, 107, 107, 0.1)',
          errorBorder: '1px solid rgba(255, 107, 107, 0.3)',
          plainButtonBorder: '2px solid rgba(255, 255, 255, 1)',
          plainButtonColor: '#fff',
          overlay: 'rgba(255, 255, 255, 0.6)',
          logoBorder: '2px solid rgba(255, 255, 255, 1)'
        }
  ), [isDarkMode]);

  const CompanyLogo = () => (
    <img
      src="oaoffice.jpg"
      alt="Company Logo"
      style={{
        width: 'clamp(100px, 8.32vw, 62.4px)',
        height: 'clamp(100px, 8.32vw, 62.4px)',
        borderRadius: '100%',
        marginBottom: 'clamp(15.6px, 3.12vw, 20.8px)',
        border: palette.logoBorder,
      }}
    />
  );
  const getStyles = (isMobile, isRegister) => ({
    container: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100vw',
      minHeight: '100vh',
      background: palette.background,
      display: 'flex',
      alignItems: isMobile ? 'flex-start' : 'center',
      justifyContent: 'center',
      fontFamily: "'Montserrat', sans-serif",
      boxSizing: 'border-box',
      padding: isMobile ? '5vh 0' : '0',
      overflowX: 'hidden',
      color: palette.text,
    },
    loginContainer: {
      backgroundColor: palette.card,
      borderRadius: 'clamp(20px, 4vw, 30px)',
      boxShadow: palette.shadow,
      position: 'relative',
      overflow: 'hidden',
      width: 'clamp(350px, 95vw, 900px)',
      maxWidth: '100%',
      minHeight: isMobile ? 'auto' : 'clamp(520px, 80vh, 700px)',
      height: 'auto',
      display: 'flex',
      flexDirection: isMobile ? 'column' : 'row',
      margin: 'clamp(10px, 2vw, 20px)',
      border: palette.border,
    },
    formContainerDesktop: {
      position: 'absolute', top: 0, left: 0, height: '100%', width: '50%',
      zIndex: isRegister ? 1 : 2,
    },
    signUpContainerDesktop: {
      position: 'absolute', top: 0, left: 0, height: '100%', width: '50%',
      zIndex: isRegister ? 5 : 1,
    },
    mobileFormWrapper: {
        order: 2,
        position: 'relative',
        minHeight: '400px',
        flex: 1,
    },
    formContent: {
      backgroundColor: palette.surface,
      display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
      padding: 'clamp(30px, 5vw, 50px)',
      width: '100%', height: '100%', boxSizing: 'border-box',
      color: palette.text,
    },
    input: {
      backgroundColor: palette.inputBg, border: palette.inputBorder,
      margin: 'clamp(7px, 1.2vw, 9px) 0',
      padding: 'clamp(10px, 2.2vw, 12px) clamp(14px, 2.2vw, 18px)',
      fontSize: 'clamp(13.5px, 2.2vw, 14.5px)',
      borderRadius: '8px', width: '100%', outline: 'none', boxSizing: 'border-box',
      color: palette.text,
    },
    button: {
      backgroundColor: palette.buttonBg, color: palette.buttonColor,
      fontSize: 'clamp(12px, 2.2vw, 13px)',
      padding: 'clamp(10px, 2.2vw, 12px) clamp(40px, 6.5vw, 50px)',
      border: palette.buttonBorder, borderRadius: '8px',
      fontWeight: '600', letterSpacing: '0.5px', textTransform: 'uppercase',
      marginTop: 'clamp(10px, 2.2vw, 12px)', cursor: 'pointer'
    },
    toggleContainer: {
      position: isMobile ? 'relative' : 'absolute',
      order: isMobile ? 1 : 'unset',
      top: 0,
      left: isMobile ? 'auto' : '50%',
      width: isMobile ? '100%' : '50%',
      height: isMobile ? 'auto' : '100%',
      minHeight: isMobile ? '250px' : 'auto',
      overflow: 'hidden',
      transition: 'all 0.6s ease-in-out',
      borderRadius: isMobile ? '0' : (isRegister ? '0 150px 100px 0' : '150px 0 0 100px'),
      zIndex: 1000,
      transform: isMobile ? 'none' : (isRegister ? 'translateX(-100%)' : 'translateX(0)'),
      flexShrink: 0,
      background: palette.overlay,
    },
    toggle: {
      background: palette.toggleGradient,
      height: '100%', color: palette.toggleText, position: 'relative',
      left: isMobile ? '0' : '-100%',
      width: isMobile ? '100%' : '200%',
      transform: isMobile ? 'none' : (isRegister ? 'translateX(50%)' : 'translateX(0)'),
      transition: 'all 0.6s ease-in-out',
    },
    togglePanel: {
      position: isMobile ? 'relative' : 'absolute',
      width: isMobile ? '100%' : '50%',
      height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
      padding: 'clamp(30px, 5vw, 40px)', textAlign: 'center',
      top: 0, transition: 'all 0.6s ease-in-out',
      minHeight: isMobile ? '250px' : 'auto',
      color: palette.toggleText,
    },
    toggleLeft: {
      display: isMobile ? (isRegister ? 'flex' : 'none') : 'flex',
      left: isMobile ? 'auto' : 0,
      transform: isMobile ? 'none' : (isRegister ? 'translateX(0)' : 'translateX(-200%)'),
    },
    toggleRight: {
      display: isMobile ? (!isRegister ? 'flex' : 'none') : 'flex',
      right: isMobile ? 'auto' : 0,
      transform: isMobile ? 'none' : (isRegister ? 'translateX(200%)' : 'translateX(0)'),
    },
    hiddenButton: { backgroundColor: 'transparent', border: palette.plainButtonBorder, color: palette.plainButtonColor },
    link: { color: palette.link, fontSize: 'clamp(13px, 2.2vw, 14px)', textDecoration: 'none', margin: '15px 0 10px' },
    span: { fontSize: 'clamp(12px, 2.2vw, 13px)', color: palette.muted, marginBottom: '20px' },
    title: { fontSize: 'clamp(22px, 4.5vw, 28px)', fontWeight: 'bold', color: palette.heading, margin: '0 0 15px 0', padding: 0 },
    toggleTitle: { fontSize: 'clamp(24px, 4.5vw, 32px)', fontWeight: 'bold', color: palette.toggleTitle, margin: '0 0 15px 0', padding: 0 },
    toggleText: { color: palette.toggleSubtext, marginBottom: '25px', lineHeight: '1.5', fontSize: 'clamp(14px, 2.8vw, 15px)', margin: '0 0 25px 0', padding: '0 15px' },
    errorText: { color: palette.error, fontSize: 'clamp(12px, 2.2vw, 13px)', marginTop: '10px', textAlign: 'center', backgroundColor: palette.errorBg, padding: '8px 12px', borderRadius: '6px', border: palette.errorBorder, maxWidth: '100%', wordWrap: 'break-word' }
  });

  const styles = getStyles(isMobile, form.isRegister);

  const formVariants = {
    initial: { y: -30, opacity: 0 },
    animate: { y: 0, opacity: 1, transition: { type: 'tween', duration: 0.4 } },
    exit: { y: 30, opacity: 0, transition: { type: 'tween', duration: 0.4 } },
  };

  const signInFormContent = (
    <div style={styles.formContent}>
      {/* Change the h1 and span to be conditional */}
      <h1 style={styles.title}>
        {forgotMode ? lang[language].resetPassword : lang[language].login}
      </h1>
      <span style={styles.span}>
        {forgotMode ? lang[language].resetPasswordInstructions : lang[language].loginToContinue}
      </span>
      <form onSubmit={forgotMode ? (e) => { e.preventDefault(); handleForgot(); } : handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <input type="text" name="username" placeholder={lang[language].usernamePlaceholder} value={form.username} onChange={handleChange} style={styles.input} required={!forgotMode} />
        {forgotMode && (<input type="email" name="email" placeholder={lang[language].emailPlaceholder} value={form.email} onChange={handleChange} style={styles.input} required />)}
        {!forgotMode && (<div style={{ position: 'relative', width: '100%' }}><input type={showPassword ? 'text' : 'password'} name="password" placeholder={lang[language].passwordPlaceholder} value={form.password} onChange={handleChange} style={styles.input} required /><button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2em' }}> {showPassword ? '👁️' : '👁️‍🗨️'} </button></div>)}
        {!forgotMode && (<button type="button" onClick={() => { setForgotMode(true); setForm({ name: '', username: '', email: '', password: '', confirmPassword: '', isRegister: false }); setError(''); }} style={{ ...styles.link, background: 'none', border: 'none', cursor: 'pointer' }}>{lang[language].forgotPassword}</button>)}
        <button type="submit" style={styles.button} disabled={loading}>{loading ? lang[language].waitMessage : forgotMode ? lang[language].resetButton : lang[language].loginButton}</button>
      </form>
      {forgotMode && (<button onClick={() => { setForgotMode(false); setForm({ name: '', username: '', email: '', password: '', confirmPassword: '', isRegister: false }); setError(''); }} style={{ ...styles.link, background: 'none', border: 'none', cursor: 'pointer' }}>{lang[language].backToLogin}</button>)}
      {error && <p style={styles.errorText}>{error}</p>}
    </div>
  );

  const signUpFormContent = (
    <div style={styles.formContent}>
      <h1 style={styles.title}>{lang[language].register}</h1>
      <span style={styles.span}>{lang[language].registerDetails}</span>
      <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <input type="text" name="name" placeholder={lang[language].namePlaceholder} value={form.name} onChange={handleChange} style={styles.input} required />
        <input type="text" name="username" placeholder={lang[language].usernamePlaceholder} value={form.username} onChange={handleChange} style={styles.input} required />
        <input type="email" name="email" placeholder={lang[language].emailPlaceholder} value={form.email} onChange={handleChange} style={styles.input} required />
        <div style={{ position: 'relative', width: '100%' }}><input type={showPassword ? 'text' : 'password'} name="password" placeholder={lang[language].passwordPlaceholder} value={form.password} onChange={handleChange} style={styles.input} required /><button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2em' }}> {showPassword ? '👁️' : '👁️‍🗨️'} </button></div>
        <div style={{ position: 'relative', width: '100%' }}><input type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword" placeholder={lang[language].confirmPasswordPlaceholder} value={form.confirmPassword} onChange={handleChange} style={styles.input} required /><button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2em' }}> {showConfirmPassword ? '👁️' : '👁️‍🗨️'} </button></div>
        <button type="submit" style={styles.button} disabled={loading}>{loading ? lang[language].waitMessage : lang[language].registerButton}</button>
      </form>
      {error && <p style={styles.errorText}>{error}</p>}
    </div>
  );

  return (
    <div style={styles.container}>
      <div style={styles.loginContainer}>
        <div style={{ position: 'absolute', top: '20px', right: '20px', zIndex: 1001 }}>
          <Button
            variant="link"
            className="p-0 me-3 text-decoration-none"
            onClick={toggleLanguage}
          >
            <BsGlobe className="me-1" />
            {language === "th" ? "TH" : "EN"}
          </Button>
        </div>
        {isMobile ? (
          // MOBILE LAYOUT
          <>
            <div style={styles.toggleContainer}>
              <div style={styles.toggle}>
                <div style={{...styles.togglePanel, ...styles.toggleLeft}}>
                  <CompanyLogo />
                  <h1 style={styles.toggleTitle}>{lang[language].welcomeBack}</h1>
                  <p style={styles.toggleText}>{lang[language].enterDetails}</p>
                  <button onClick={toggleMode} style={{...styles.button, ...styles.hiddenButton}}>{lang[language].registerButton}</button>
                </div>
                <div style={{...styles.togglePanel, ...styles.toggleRight}}>
                   <CompanyLogo />
                  <h1 style={styles.toggleTitle}>{lang[language].helloFriend}</h1>
                  <p style={styles.toggleText}>{lang[language].registerDetails}</p>
                  <button onClick={toggleMode} style={{...styles.button, ...styles.hiddenButton}}>{lang[language].loginButton}</button>
                </div>
              </div>
            </div>
            <div style={styles.mobileFormWrapper}>
                <AnimatePresence mode="wait">
                    {form.isRegister ? (
                        <motion.div key="signup" variants={formVariants} initial="initial" animate="animate" exit="exit">
                           {signUpFormContent}
                        </motion.div>
                    ) : (
                        <motion.div key="signin" variants={formVariants} initial="initial" animate="animate" exit="exit">
                           {signInFormContent}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
          </>
        ) : (
          // DESKTOP LAYOUT
          <>
            <motion.div
              style={{...styles.signUpContainerDesktop, opacity: 0 }}
              animate={{ x: form.isRegister ? '100%' : '0%', opacity: form.isRegister ? 1 : 0, zIndex: form.isRegister ? 5 : 1 }}
              transition={{ duration: 0.6, ease: 'easeInOut' }}
            >
              {signUpFormContent}
            </motion.div>
            <motion.div
              style={styles.formContainerDesktop}
              animate={{ x: form.isRegister ? '100%' : '0%', opacity: form.isRegister ? 0 : 1 }}
              transition={{ duration: 0.6, ease: 'easeInOut' }}
            >
              {signInFormContent}
            </motion.div>
            <div style={styles.toggleContainer}>
              <div style={styles.toggle}>
                <div style={{...styles.togglePanel, ...styles.toggleLeft}}>
                  <CompanyLogo />
                  <h1 style={styles.toggleTitle}>{lang[language].helloFriend}</h1>
                  <p style={styles.toggleText}>{lang[language].registerDetails}</p>
                  <button onClick={toggleMode} style={{...styles.button, ...styles.hiddenButton}}>{lang[language].loginButton}</button>
                </div>
                <div style={{...styles.togglePanel, ...styles.toggleRight}}>
                  <CompanyLogo />
                  <h1 style={styles.toggleTitle}>{lang[language].welcomeBack}</h1>
                  <p style={styles.toggleText}>{lang[language].enterDetails}</p>
                  <button onClick={toggleMode} style={{...styles.button, ...styles.hiddenButton}}>{lang[language].registerButton}</button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
