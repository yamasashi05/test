import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import { motion } from 'framer-motion';

export default function ModernLoginComponent({ onAuthSuccess }) {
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

  useEffect(() => {
    // Remove all default margins and padding for full-screen layout
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.body.style.overflow = 'hidden';
    document.documentElement.style.margin = '0';
    document.documentElement.style.padding = '0';
    document.documentElement.style.height = '100%';
    document.body.style.height = '100%';
    
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, []);

  // Thai language messages for errors only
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
    try {
      const res = await axios.post(`${process.env.REACT_APP_API_URL}/api/auth/forgot-password`, {
        email: form.email,
      });
      await Swal.fire({
        icon: 'info',
        title: thaiMessages.resetLinkSent,
        text: res.data.message,
        confirmButtonColor: '#512da8'
      });
      setForgotMode(false);
    } catch (err) {
      setError(err.response?.data?.error || thaiMessages.generalError);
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

    setLoading(true);
    try {
      const payload = form.isRegister
        ? {
            username: form.username,
            email: form.email,
            password: form.password,
            confirmPassword: form.confirmPassword,
          }
        : { username: form.username, password: form.password };

      const res = await axios.post(url, payload);

      if (form.isRegister) {
        await Swal.fire({
          icon: 'success',
          title: thaiMessages.registrationSuccess,
          text: thaiMessages.confirmEmail,
          confirmButtonColor: '#512da8'
        });
        setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
      } else {
        localStorage.setItem('token', res.data.token);
        localStorage.setItem('role', res.data.user.role);
        localStorage.setItem('username', res.data.user.username);

        await axios.post(`${base}/api/auth/log`, {
          username: res.data.user.username,
          action: 'Login',
          role: res.data.user.role,
          timestamp: new Date().toISOString(),
        });

        onAuthSuccess?.(res.data.user);
        // Navigate to dashboard - you can handle this in the parent component
        console.log('Login successful, navigate to /dashboardformonth');
      }
    } catch (err) {
      // Handle specific error messages in Thai
      const errorMessage = err.response?.data?.error || '';
      if (errorMessage.includes('User not found') || errorMessage.includes('ไม่พบผู้ใช้')) {
        setError(thaiMessages.userNotFound);
      } else if (errorMessage.includes('Invalid password') || errorMessage.includes('รหัสผ่านไม่ถูกต้อง')) {
        setError(thaiMessages.wrongPassword);
      } else {
        setError(thaiMessages.loginError);
      }
    } finally {
      setLoading(false);
    }
  };

  // Company logo using oaoffice.jpg with 20% smaller size
  const CompanyLogo = () => (
    <img 
      src="oaoffice.jpg" 
      alt="Company Logo" 
      style={{
        width: 'clamp(100px, 8.32vw, 62.4px)', // 20% smaller than 65px-78px
        height: 'clamp(100px, 8.32vw, 62.4px)', // 20% smaller than 65px-78px
        borderRadius: '100%',
        marginBottom: 'clamp(15.6px, 3.12vw, 20.8px)', // 20% smaller than 19.5px-26px
        border: '2px solid rgba(255, 255, 255, 1)',
        //objectFit: 'cover'
      }}
    />
  );

  // Full-screen responsive styles with larger container for error messages
  const styles = {
    container: {
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      width: '100vw',
      height: '100vh',
      background: 'linear-gradient(to right, #e2e2e2, #c9d6ff)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'Montserrat', sans-serif",
      padding: 0,
      margin: 0,
      boxSizing: 'border-box',
      overflow: 'hidden'
    },
    loginContainer: {
      backgroundColor: '#fff',
      borderRadius: 'clamp(20px, 4vw, 30px)',
      boxShadow: '0 5px 15px rgba(0, 0, 0, 0.35)',
      position: 'relative',
      overflow: 'hidden',
      width: 'clamp(350px, 92vw, 820px)', // Increased from 320px-768px to 350px-820px
      maxWidth: '100%',
      minHeight: 'clamp(480px, 70vh, 580px)', // Increased from 400px-480px to 480px-580px
      height: 'auto',
      display: 'flex',
      flexDirection: window.innerWidth <= 768 ? 'column' : 'row',
      margin: 'clamp(10px, 2vw, 20px)'
    },
    formContainer: {
      position: window.innerWidth <= 768 ? 'relative' : 'absolute',
      top: 0,
      height: window.innerWidth <= 768 ? 'auto' : '100%',
      width: window.innerWidth <= 768 ? '100%' : '50%',
      left: 0,
      zIndex: form.isRegister ? 1 : 2,
      order: window.innerWidth <= 768 ? 1 : 'unset'
    },
    signUpContainer: {
      position: window.innerWidth <= 768 ? 'relative' : 'absolute',
      top: 0,
      height: window.innerWidth <= 768 ? 'auto' : '100%',
      width: window.innerWidth <= 768 ? '100%' : '50%',
      left: 0,
      zIndex: form.isRegister ? 5 : 1,
      order: window.innerWidth <= 768 ? 1 : 'unset'
    },
    formContent: {
      backgroundColor: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      padding: 'clamp(25px, 5vw, 45px)', // Increased padding from 20px-40px to 25px-45px
      height: window.innerWidth <= 768 ? 'auto' : '100%',
      minHeight: window.innerWidth <= 768 ? '350px' : 'auto' // Increased from 300px to 350px
    },
    input: {
      backgroundColor: '#eee',
      border: 'none',
      margin: 'clamp(6.24px, 1.04vw, 8.32px) 0', // 20% smaller than 7.8px-10.4px
      padding: 'clamp(8.32px, 2.08vw, 10.4px) clamp(12.48px, 2.08vw, 15.6px)', // 20% smaller than 10.4px-13px and 15.6px-19.5px
      fontSize: 'clamp(12.48px, 2.08vw, 13.52px)', // 20% smaller than 15.6px-16.9px
      borderRadius: '8px',
      width: '100%',
      outline: 'none',
      boxSizing: 'border-box'
    },
    button: {
      backgroundColor: '#512da8',
      color: '#fff',
      fontSize: 'clamp(11.44px, 2.08vw, 12.48px)', // 20% smaller than 14.3px-15.6px
      padding: 'clamp(8.32px, 2.08vw, 10.4px) clamp(36.4px, 6.24vw, 46.8px)', // 20% smaller than 10.4px-13px and 45.5px-58.5px
      border: '1px solid transparent',
      borderRadius: '8px',
      fontWeight: '600',
      letterSpacing: '0.5px',
      textTransform: 'uppercase',
      marginTop: 'clamp(8.32px, 2.08vw, 10.4px)', // 20% smaller than 10.4px-13px
      cursor: 'pointer'
    },
    toggleContainer: {
      position: window.innerWidth <= 768 ? 'relative' : 'absolute',
      top: 0,
      left: window.innerWidth <= 768 ? 'auto' : '50%',
      width: window.innerWidth <= 768 ? '100%' : '50%',
      height: window.innerWidth <= 768 ? 'auto' : '100%',
      minHeight: window.innerWidth <= 768 ? '220px' : 'auto', // Increased from 200px to 220px
      overflow: 'hidden',
      transition: 'all 0.6s ease-in-out',
      borderRadius: window.innerWidth <= 768 
        ? '0' 
        : (form.isRegister ? '0 150px 100px 0' : '150px 0 0 100px'),
      zIndex: 1000,
      transform: window.innerWidth <= 768 
        ? 'none' 
        : (form.isRegister ? 'translateX(-100%)' : 'translateX(0)'),
      order: window.innerWidth <= 768 ? 2 : 'unset'
    },
    toggle: {
      background: 'linear-gradient(to right, #5c6bc0, #512da8)',
      height: '100%',
      color: '#fff',
      position: 'relative',
      left: window.innerWidth <= 768 ? '0' : '-100%',
      width: window.innerWidth <= 768 ? '100%' : '200%',
      transform: window.innerWidth <= 768 
        ? 'none' 
        : (form.isRegister ? 'translateX(50%)' : 'translateX(0)'),
      transition: 'all 0.6s ease-in-out'
    },
    togglePanel: {
      position: window.innerWidth <= 768 ? 'relative' : 'absolute',
      width: window.innerWidth <= 768 ? '100%' : '50%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      padding: 'clamp(25px, 4.5vw, 35px)', // Increased from 20.8px-31.2px to 25px-35px
      textAlign: 'center',
      top: 0,
      transition: 'all 0.6s ease-in-out',
      minHeight: window.innerWidth <= 768 ? '220px' : 'auto' // Increased from 200px to 220px
    },
    toggleLeft: {
      left: window.innerWidth <= 768 ? 'auto' : 0,
      transform: window.innerWidth <= 768 
        ? 'none' 
        : (form.isRegister ? 'translateX(0)' : 'translateX(-200%)'),
      display: window.innerWidth <= 768 
        ? (form.isRegister ? 'flex' : 'none') 
        : 'flex'
    },
    toggleRight: {
      right: window.innerWidth <= 768 ? 'auto' : 0,
      transform: window.innerWidth <= 768 
        ? 'none' 
        : (form.isRegister ? 'translateX(200%)' : 'translateX(0)'),
      display: window.innerWidth <= 768 
        ? (form.isRegister ? 'none' : 'flex') 
        : 'flex'
    },
    hiddenButton: {
      backgroundColor: 'transparent',
      borderColor: '#fff',
      border: '2px solid #fff',
      color: '#fff'
    },
    link: {
      color: '#333',
      fontSize: 'clamp(12.48px, 2.08vw, 13.52px)', // 20% smaller than 15.6px-16.9px
      textDecoration: 'none',
      margin: 'clamp(12.48px, 2.08vw, 15.6px) 0 clamp(8.32px, 2.08vw, 10.4px)' // 20% smaller than 15.6px-19.5px and 10.4px-13px
    },
    span: {
      fontSize: 'clamp(11.44px, 2.08vw, 12.48px)', // 20% smaller than 14.3px-15.6px
      color: '#666',
      marginBottom: 'clamp(15.6px, 3.12vw, 20.8px)' // 20% smaller than 19.5px-26px
    },
    title: {
      fontSize: 'clamp(20.8px, 4.16vw, 24.96px)', // 20% smaller than 26px-31.2px
      fontWeight: 'bold',
      color: '#333',
      marginBottom: 'clamp(10.4px, 2.08vw, 15.6px)', // 20% smaller than 13px-19.5px
      margin: '0 0 clamp(10.4px, 2.08vw, 15.6px) 0',
      padding: 0
    },
    toggleTitle: {
      fontSize: 'clamp(22.88px, 4.16vw, 29.12px)', // 20% smaller than 28.6px-36.4px
      fontWeight: 'bold',
      color: '#fff',
      marginBottom: 'clamp(12.48px, 3.12vw, 16.64px)', // 20% smaller than 15.6px-20.8px
      margin: '0 0 clamp(12.48px, 3.12vw, 16.64px) 0',
      padding: 0
    },
    toggleText: {
      color: 'rgba(255, 255, 255, 0.9)',
      marginBottom: 'clamp(18.72px, 4.16vw, 24.96px)', // 20% smaller than 23.4px-31.2px
      lineHeight: '1.5',
      fontSize: 'clamp(13.52px, 2.6vw, 14.56px)', // 20% smaller than 16.9px-18.2px
      margin: '0 0 clamp(18.72px, 4.16vw, 24.96px) 0',
      padding: 0
    },
    errorText: {
      color: '#ff6b6b',
      fontSize: 'clamp(11.44px, 2.08vw, 12.48px)', // 20% smaller than 14.3px-15.6px
      marginTop: 'clamp(8.32px, 2.08vw, 10.4px)', // 20% smaller than 10.4px-13px
      textAlign: 'center',
      backgroundColor: 'rgba(255, 107, 107, 0.1)',
      padding: 'clamp(6.24px, 1.04vw, 8.32px) clamp(10.4px, 2.08vw, 12.48px)', // 20% smaller than 7.8px-10.4px and 13px-15.6px
      borderRadius: '6px',
      border: '1px solid rgba(255, 107, 107, 0.3)',
      maxWidth: '100%',
      wordWrap: 'break-word'
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.loginContainer}>
        {/* Sign In Form */}
        <motion.div 
          style={styles.formContainer}
          animate={window.innerWidth <= 768 ? {} : {
            x: form.isRegister ? '100%' : '0%',
            opacity: form.isRegister ? 0 : 1
          }}
          transition={{ duration: 0.6, ease: 'easeInOut' }}
        >
          {(!form.isRegister || window.innerWidth <= 768) && (
            <div style={styles.formContent}>
              <h1 style={styles.title}>Sign In</h1>
              
              <span style={styles.span}>Use your username and password</span>
              
              <form onSubmit={forgotMode ? (e) => { e.preventDefault(); handleForgot(); } : handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <input
                  type="text"
                  name="username"
                  placeholder="Username"
                  value={form.username}
                  onChange={handleChange}
                  style={styles.input}
                  required={!forgotMode}
                />
                
                {forgotMode && (
                  <input
                    type="email"
                    name="email"
                    placeholder="Email"
                    value={form.email}
                    onChange={handleChange}
                    style={styles.input}
                    required
                  />
                )}
                
                {!forgotMode && (
                  <div style={{ position: 'relative', width: '100%' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      placeholder="Password"
                      value={form.password}
                      onChange={handleChange}
                      style={styles.input}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: 'clamp(12.48px, 2.08vw, 14.56px)' // 20% smaller than 15.6px-18.2px
                      }}
                    >
                      {showPassword ? '👁️' : '👁️‍🗨️'}
                    </button>
                  </div>
                )}
                
                {!forgotMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
                      setError('');
                    }}
                    style={{...styles.link, background: 'none', border: 'none', cursor: 'pointer', marginTop: '10px'}}
                  >
                    Forget Your Password?
                  </button>
                )}
                
                <button type="submit" style={styles.button} disabled={loading}>
                  {loading ? 'Wait a moment...' : forgotMode ? 'Reset' : 'Sign In'}
                </button>
              </form>
              
              {forgotMode && (
                <button
                  onClick={() => {
                    setForgotMode(false);
                    setForm({ username: '', email: '', password: '', confirmPassword: '', isRegister: false });
                    setError('');
                  }}
                  style={{...styles.link, background: 'none', border: 'none', cursor: 'pointer', marginTop: '10px'}}
                >
                  Back to Login
                </button>
              )}
              
              {error && <p style={styles.errorText}>{error}</p>}
            </div>
          )}
        </motion.div>

        {/* Sign Up Form */}
        <motion.div 
          style={styles.signUpContainer}
          animate={window.innerWidth <= 768 ? {} : {
            x: form.isRegister ? '100%' : '0%',
            opacity: form.isRegister ? 1 : 0
          }}
          transition={{ duration: 0.6, ease: 'easeInOut' }}
        >
          {(form.isRegister || window.innerWidth <= 768) && (
            <div style={styles.formContent}>
              <h1 style={styles.title}>Create Account</h1>
              
              <span style={styles.span}>Use your email for registration</span>
              
              <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <input
                  type="text"
                  name="username"
                  placeholder="Username"
                  value={form.username}
                  onChange={handleChange}
                  style={styles.input}
                  required
                />
                
                <input
                  type="email"
                  name="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={handleChange}
                  style={styles.input}
                  required
                />
                
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="Password"
                    value={form.password}
                    onChange={handleChange}
                    style={styles.input}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: 'clamp(12.48px, 2.08vw, 14.56px)' // 20% smaller than 15.6px-18.2px
                    }}
                  >
                    {showPassword ? '👁️' : '👁️‍🗨️'}
                  </button>
                </div>
                
                <div style={{ position: 'relative', width: '100%' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    placeholder="Confirm Password"
                    value={form.confirmPassword}
                    onChange={handleChange}
                    style={styles.input}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: 'clamp(12.48px, 2.08vw, 14.56px)' // 20% smaller than 15.6px-18.2px
                    }}
                  >
                    {showConfirmPassword ? '👁️' : '👁️‍🗨️'}
                  </button>
                </div>
                
                <button type="submit" style={styles.button} disabled={loading}>
                  {loading ? 'Wait a moment...' : 'Sign Up'}
                </button>
              </form>
              
              {error && <p style={styles.errorText}>{error}</p>}
            </div>
          )}
        </motion.div>

        {/* Toggle Panel with Company Logo */}
        <div style={styles.toggleContainer}>
          <div style={styles.toggle}>
            <div style={{...styles.togglePanel, ...styles.toggleLeft}}>
              <CompanyLogo />
              <h1 style={styles.toggleTitle}>Welcome Back!</h1>
              <p style={styles.toggleText}>
                Enter your personal details to use all of site features
              </p>
              <button 
                onClick={toggleMode}
                style={{...styles.button, ...styles.hiddenButton}}
              >
                Sign In
              </button>
            </div>
            
            <div style={{...styles.togglePanel, ...styles.toggleRight}}>
              <CompanyLogo />
              <h1 style={styles.toggleTitle}>Hello, Friend!</h1>
              <p style={styles.toggleText}>
                Register with your personal details to use all of site features
              </p>
              <button 
                onClick={toggleMode}
                style={{...styles.button, ...styles.hiddenButton}}
              >
                Sign Up
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}