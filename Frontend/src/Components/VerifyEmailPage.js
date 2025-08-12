import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const navigate = useNavigate();

  const [status, setStatus] = useState('verifying'); // 'verifying' | 'success' | 'error'
  const [message, setMessage] = useState('กำลังตรวจสอบ...');

  const CompanyLogo = () => (
    <img src="/oaoffice.jpg" alt="Company Logo" style={{
      width: 'clamp(100px, 8.32vw, 62.4px)',
      height: 'clamp(100px, 8.32vw, 62.4px)',
      borderRadius: '100%',
      marginBottom: 'clamp(15.6px, 3.12vw, 20.8px)',
      border: '2px solid rgba(255, 255, 255, 1)',
    }} />
  );

  const styles = {
    container: { position: 'fixed', top:0,left:0,right:0,bottom:0,width:'100vw',height:'100vh',background:'linear-gradient(to right, #f9efefff, #c9d6ff)',display:'flex',alignItems:'center',justifyContent:'center',fontFamily:"'Montserrat', sans-serif",padding:0,margin:0,boxSizing:'border-box' },
    card: { backgroundColor: '#fff', borderRadius: 'clamp(20px, 4vw, 30px)', boxShadow: '0 5px 15px rgba(0,0,0,0.35)', width: 'clamp(350px,92vw,520px)', padding: 'clamp(20px,4vw,36px)', display:'flex',flexDirection:'column',alignItems:'center' },
    title: { fontSize:'clamp(20.8px,4.16vw,24.96px)', fontWeight:'bold',color:'#333', margin:'0 0 12px 0' },
    span: { fontSize:'clamp(11.44px,2.08vw,12.48px)', color:'#666', marginBottom:'12px', textAlign:'center' },
    successText: { color: '#2e7d32', backgroundColor: 'rgba(46,125,50,0.08)', border: '1px solid rgba(46,125,50,0.18)', padding:'10px 12px', borderRadius:6, marginTop:12, textAlign:'center', width:'100%' },
    errorText: { color: '#ff6b6b', backgroundColor: 'rgba(255,107,107,0.1)', border:'1px solid rgba(255,107,107,0.3)', padding:'10px 12px', borderRadius:6, marginTop:12, textAlign:'center', width:'100%' },
    button: { backgroundColor: '#300398ff', color:'#fff', fontSize:'14px', padding:'10px 36px', border:'none', borderRadius:8, fontWeight:600, marginTop:12, cursor:'pointer' }
  };

  useEffect(() => {
    document.body.style.margin = '0';
    document.body.style.padding = '0';
    document.documentElement.style.margin = '0';
    document.documentElement.style.padding = '0';
    document.body.style.height = '100%';
    document.documentElement.style.height = '100%';

    if (!token) {
      setMessage('❌ ไม่พบ token สำหรับยืนยันอีเมล');
      setStatus('error');
      return;
    }

    (async function verify() {
      try {
        const base = process.env.REACT_APP_API_URL;
        const res = await axios.get(`${base}/api/auth/verify-email`, { params: { token } });
        setMessage(res.data.message || '✅ ยืนยันอีเมลเรียบร้อยแล้ว กำลังนำคุณไปยังหน้าล็อกอิน...');
        setStatus('success');
        setTimeout(() => navigate('/login'), 3000);
      } catch (err) {
        setMessage(err.response?.data?.error || '❌ ลิงก์ไม่ถูกต้องหรือหมดอายุ');
        setStatus('error');
      }
    })();
  }, [token, navigate]);

  return (
    <div style={styles.container}>
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} style={styles.card}>
        <CompanyLogo />
        <h1 style={styles.title}>🔐 ยืนยันอีเมล</h1>
        <div style={styles.span}>{status === 'verifying' ? 'กำลังตรวจสอบ...' : ''}</div>

        <div style={status === 'success' ? styles.successText : styles.errorText} role="alert">
          {message}
        </div>

        {status === 'error' && (
          <button type="button" onClick={() => navigate('/login')} style={styles.button}>
            กลับไปยังหน้าเข้าสู่ระบบ
          </button>
        )}
      </motion.div>
    </div>
  );
}