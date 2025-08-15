import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { motion, AnimatePresence } from 'framer-motion';

export default function AuthForm({ onAuthSuccess }) {
  const [form, setForm] = useState({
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
  const navigate = useNavigate();

  useEffect(() => {
    // This effect removes default browser margins to prevent gaps.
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

  const thaiMessages = {
    userNotFound: 'ไม่พบผู้ใช้งาน',
    wrongPassword: 'รหัสผ่านไม่ถูกต้อง',
    fillAllFields: 'กรุณากรอกข้อมูลให้ครบถ้วน',
    passwordMismatch: 'รหัสผ่านไม่ตรงกัน',
    emailRequired: 'กรุณากรอกอีเมลเพื่อรีเซ็ตรหัสผ่าน',
    registrationSuccess: 'ลงทะเบียนสำเร็จ!',
    confirmEmail: 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ',
    resetLinkSent: 'ส่งลิงก์รีเซ็ตแล้ว',
    loginError: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ',
    generalError: 'เกิดข้อผิดพลาด'
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const toggleMode = () => {
    setForm({
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
      isRegister: !form.isRegister,
    });
    setError('');
    setForgotMode(false);
  };

  const handleForgot = async () => {
    if (!form.email) {
      setError(thaiMessages.emailRequired);
      return;
    }
    setError('');
    setLoading(true);
    Swal.fire({
      title: 'Sending reset link...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
      showConfirmButton: false,
      confirmButtonColor: '#00406A'
    });
    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/forgot-password`, {
        email: form.email,
      });
      Swal.close();
      await Swal.fire({
        icon: 'info',
        title: thaiMessages.resetLinkSent,
        text: res.data.message || '',
        confirmButtonColor: '#00406A'
      });
      setForgotMode(false);
      setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
    } catch (err) {
      Swal.close();
      const message = err.response?.data?.error || thaiMessages.generalError;
      setError(message);
      Swal.fire({ icon: 'error', title: 'Error', text: message, confirmButtonColor: '#00406A' });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const base = `${process.env.REACT_APP_API_URL}`;
    const url = `${base}/api/auth/${form.isRegister ? 'register' : 'login'}`;

    if (!form.username || !form.password || (form.isRegister && (!form.confirmPassword || !form.email))) {
      setError(thaiMessages.fillAllFields);
      return;
    }
    if (form.isRegister && form.password !== form.confirmPassword) {
      setError(thaiMessages.passwordMismatch);
      return;
    }
    setError('');
    setLoading(true);
    Swal.fire({
      title: form.isRegister ? 'Registering...' : 'Signing in...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
      showConfirmButton: false,
      confirmButtonColor: '#300398ff'
    });
    try {
      const payload = form.isRegister
        ? { username: form.username, email: form.email, password: form.password, confirmPassword: form.confirmPassword }
        : { username: form.username, password: form.password };
      const res = await axios.post(url, payload);
      Swal.close();
      if (form.isRegister) {
        await Swal.fire({
          icon: 'success',
          title: thaiMessages.registrationSuccess,
          text: thaiMessages.confirmEmail,
          confirmButtonColor: '#00406A'
        });
        setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
      } else {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('role', res.data.user.role || '');
        localStorage.setItem('username', res.data.user.username || '');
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
          title: 'Logged in',
          text: `Welcome, ${res.data.user.username || ''}!`,
          timer: 900,
          showConfirmButton: false,
          background: '#fff'
        });
        onAuthSuccess?.(res.data.user);
        navigate('/dashboardformonth');
      }
    } catch (err) {
      Swal.close();
      const errorMessage = err.response?.data?.error || '';
      if (errorMessage.includes('User not found') || errorMessage.includes('ไม่พบผู้ใช้')) {
        setError(thaiMessages.userNotFound);
        Swal.fire({ icon: 'error', title: thaiMessages.userNotFound, text: errorMessage, confirmButtonColor: '#00406A' });
      } else if (errorMessage.includes('Invalid password') || errorMessage.includes('รหัสผ่านไม่ถูกต้อง')) {
        setError(thaiMessages.wrongPassword);
        Swal.fire({ icon: 'error', title: thaiMessages.wrongPassword, text: errorMessage, confirmButtonColor: '#00406A' });
      } else {
        setError(thaiMessages.loginError);
        Swal.fire({ icon: 'error', title: thaiMessages.loginError, text: errorMessage || thaiMessages.generalError, confirmButtonColor: '#300398ff' });
      }
    } finally {
      setLoading(false);
    }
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

  const getStyles = (isMobile, isRegister) => ({
    container: {
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100vw', // Use viewport width to guarantee full coverage
      minHeight: '100vh', 
      background: 'linear-gradient(to right, #f9efefff, #c9d6ff)',
      display: 'flex',
      alignItems: isMobile ? 'flex-start' : 'center', 
      justifyContent: 'center',
      fontFamily: "'Montserrat', sans-serif",
      boxSizing: 'border-box',
      padding: isMobile ? '5vh 0' : '0',
      overflowX: 'hidden', // Prevents horizontal scrollbar caused by vw unit
    },
    loginContainer: {
      backgroundColor: '#fff',
      borderRadius: 'clamp(20px, 4vw, 30px)',
      boxShadow: '0 5px 15px rgba(0, 0, 0, 0.35)',
      position: 'relative', 
      overflow: 'hidden',
      width: 'clamp(350px, 95vw, 900px)',
      maxWidth: '100%',
      minHeight: isMobile ? 'auto' : 'clamp(520px, 80vh, 700px)',
      height: 'auto', 
      display: 'flex',
      flexDirection: isMobile ? 'column' : 'row',
      margin: 'clamp(10px, 2vw, 20px)',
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
      backgroundColor: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
      padding: 'clamp(30px, 5vw, 50px)',
      width: '100%', height: '100%', boxSizing: 'border-box',
    },
    input: {
      backgroundColor: '#eee', border: 'none',
      margin: 'clamp(7px, 1.2vw, 9px) 0',
      padding: 'clamp(10px, 2.2vw, 12px) clamp(14px, 2.2vw, 18px)', 
      fontSize: 'clamp(13.5px, 2.2vw, 14.5px)',
      borderRadius: '8px', width: '100%', outline: 'none', boxSizing: 'border-box'
    },
    button: {
      backgroundColor: '#00406A', color: '#fff',
      fontSize: 'clamp(12px, 2.2vw, 13px)',
      padding: 'clamp(10px, 2.2vw, 12px) clamp(40px, 6.5vw, 50px)', 
      border: '1px solid transparent', borderRadius: '8px',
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
    },
    toggle: {
      background: 'linear-gradient(to right, #033c63c4, #00406A)',
      height: '100%', color: '#fff', position: 'relative',
      left: isMobile ? '0' : '-100%',
      width: isMobile ? '100%' : '200%',
      transform: isMobile ? 'none' : (isRegister ? 'translateX(50%)' : 'translateX(0)'),
      transition: 'all 0.6s ease-in-out'
    },
    togglePanel: {
      position: isMobile ? 'relative' : 'absolute',
      width: isMobile ? '100%' : '50%',
      height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
      padding: 'clamp(30px, 5vw, 40px)', textAlign: 'center',
      top: 0, transition: 'all 0.6s ease-in-out',
      minHeight: isMobile ? '250px' : 'auto'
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
    hiddenButton: { backgroundColor: 'transparent', border: '2px solid #fff', color: '#fff' },
    link: { color: '#333', fontSize: 'clamp(13px, 2.2vw, 14px)', textDecoration: 'none', margin: '15px 0 10px' },
    span: { fontSize: 'clamp(12px, 2.2vw, 13px)', color: '#666', marginBottom: '20px' },
    title: { fontSize: 'clamp(22px, 4.5vw, 28px)', fontWeight: 'bold', color: '#333', margin: '0 0 15px 0', padding: 0 },
    toggleTitle: { fontSize: 'clamp(24px, 4.5vw, 32px)', fontWeight: 'bold', color: '#fff', margin: '0 0 15px 0', padding: 0 },
    toggleText: { color: 'rgba(255, 255, 255, 0.9)', marginBottom: '25px', lineHeight: '1.5', fontSize: 'clamp(14px, 2.8vw, 15px)', margin: '0 0 25px 0', padding: '0 15px' },
    errorText: { color: '#ff6b6b', fontSize: 'clamp(12px, 2.2vw, 13px)', marginTop: '10px', textAlign: 'center', backgroundColor: 'rgba(255, 107, 107, 0.1)', padding: '8px 12px', borderRadius: '6px', border: '1px solid rgba(255, 107, 107, 0.3)', maxWidth: '100%', wordWrap: 'break-word' }
  });

  const styles = getStyles(isMobile, form.isRegister);

  const formVariants = {
    initial: { y: -30, opacity: 0 },
    animate: { y: 0, opacity: 1, transition: { type: 'tween', duration: 0.4 } },
    exit: { y: 30, opacity: 0, transition: { type: 'tween', duration: 0.4 } },
  };

  const signInFormContent = (
    <div style={styles.formContent}>
      <h1 style={styles.title}>Sign In</h1>
      <span style={styles.span}>Use your username and password</span>
      <form onSubmit={forgotMode ? (e) => { e.preventDefault(); handleForgot(); } : handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <input type="text" name="username" placeholder="Username" value={form.username} onChange={handleChange} style={styles.input} required={!forgotMode} />
        {forgotMode && (<input type="email" name="email" placeholder="Email" value={form.email} onChange={handleChange} style={styles.input} required />)}
        {!forgotMode && (<div style={{ position: 'relative', width: '100%' }}><input type={showPassword ? 'text' : 'password'} name="password" placeholder="Password" value={form.password} onChange={handleChange} style={styles.input} required /><button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2em' }}> {showPassword ? '👁️' : '👁️‍🗨️'} </button></div>)}
        {!forgotMode && (<button type="button" onClick={() => { setForgotMode(true); setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false }); setError(''); }} style={{ ...styles.link, background: 'none', border: 'none', cursor: 'pointer' }}>Forget Your Password?</button>)}
        <button type="submit" style={styles.button} disabled={loading}>{loading ? 'Wait...' : forgotMode ? 'Reset' : 'Sign In'}</button>
      </form>
      {forgotMode && (<button onClick={() => { setForgotMode(false); setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false }); setError(''); }} style={{ ...styles.link, background: 'none', border: 'none', cursor: 'pointer' }}>Back to Login</button>)}
      {error && <p style={styles.errorText}>{error}</p>}
    </div>
  );
  
  const signUpFormContent = (
    <div style={styles.formContent}>
      <h1 style={styles.title}>Create Account</h1>
      <span style={styles.span}>Use your email for registration</span>
      <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <input type="text" name="username" placeholder="Username" value={form.username} onChange={handleChange} style={styles.input} required />
        <input type="email" name="email" placeholder="Email" value={form.email} onChange={handleChange} style={styles.input} required />
        <div style={{ position: 'relative', width: '100%' }}><input type={showPassword ? 'text' : 'password'} name="password" placeholder="Password" value={form.password} onChange={handleChange} style={styles.input} required /><button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2em' }}> {showPassword ? '👁️' : '👁️‍🗨️'} </button></div>
        <div style={{ position: 'relative', width: '100%' }}><input type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword" placeholder="Confirm Password" value={form.confirmPassword} onChange={handleChange} style={styles.input} required /><button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2em' }}> {showConfirmPassword ? '👁️' : '👁️‍🗨️'} </button></div>
        <button type="submit" style={styles.button} disabled={loading}>{loading ? 'Wait...' : 'Sign Up'}</button>
      </form>
      {error && <p style={styles.errorText}>{error}</p>}
    </div>
  );

  return (
    <div style={styles.container}>
      <div style={styles.loginContainer}>
        {isMobile ? (
          // MOBILE LAYOUT
          <>
            <div style={styles.toggleContainer}>
              <div style={styles.toggle}>
                <div style={{...styles.togglePanel, ...styles.toggleLeft}}>
                  <CompanyLogo />
                  <h1 style={styles.toggleTitle}>Hello, Friend!</h1>
                  <p style={styles.toggleText}>Register with your personal details to use all of site features</p>
                  <button onClick={toggleMode} style={{...styles.button, ...styles.hiddenButton}}>Sign In</button>
                </div>
                <div style={{...styles.togglePanel, ...styles.toggleRight}}>
                  <CompanyLogo />
                  <h1 style={styles.toggleTitle}>Welcome Back!</h1>
                  <p style={styles.toggleText}>Enter your personal details to use all of site features</p>
                  <button onClick={toggleMode} style={{...styles.button, ...styles.hiddenButton}}>Sign Up</button>
                </div>
              </div>
            </div>
            <div style={styles.mobileFormWrapper}>
                <AnimatePresence mode="wait">
                    {!form.isRegister ? (
                        <motion.div key="signin" variants={formVariants} initial="initial" animate="animate" exit="exit">
                           {signInFormContent}
                        </motion.div>
                    ) : (
                        <motion.div key="signup" variants={formVariants} initial="initial" animate="animate" exit="exit">
                           {signUpFormContent}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
          </>
        ) : (
          // DESKTOP LAYOUT
          <>
            <motion.div 
              style={styles.formContainerDesktop}
              animate={{ x: form.isRegister ? '100%' : '0%', opacity: form.isRegister ? 0 : 1 }}
              transition={{ duration: 0.6, ease: 'easeInOut' }}
            >
              {signInFormContent}
            </motion.div>
            <motion.div 
              style={styles.signUpContainerDesktop}
              animate={{ x: form.isRegister ? '100%' : '0%', opacity: form.isRegister ? 1 : 0 }}
              transition={{ duration: 0.6, ease: 'easeInOut' }}
            >
              {signUpFormContent}
            </motion.div>
            <div style={styles.toggleContainer}>
              <div style={styles.toggle}>
                <div style={{...styles.togglePanel, ...styles.toggleLeft}}>
                  <CompanyLogo />
                  <h1 style={styles.toggleTitle}>Hello, Friend!</h1>
                  <p style={styles.toggleText}>Register with your personal details to use all of site features</p>
                  <button onClick={toggleMode} style={{...styles.button, ...styles.hiddenButton}}>Sign In</button>
                </div>
                <div style={{...styles.togglePanel, ...styles.toggleRight}}>
                  <CompanyLogo />
                  <h1 style={styles.toggleTitle}>Welcome Back!</h1>
                  <p style={styles.toggleText}>Enter your personal details to use all of site features</p>
                  <button onClick={toggleMode} style={{...styles.button, ...styles.hiddenButton}}>Sign Up</button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}