import React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';

const translations = {
  en: {
    loggedOut: "You've been logged out",
    thankYou: "Thank you for using our service. You can log back in at any time.",
    logBackIn: "Log back in",
    altLogo: "Company Logo"
  },
  th: {
    loggedOut: "คุณถูกออกจากระบบแล้ว",
    thankYou: "ขอบคุณที่ใช้บริการ คุณสามารถเข้าสู่ระบบอีกครั้งได้ทุกเมื่อ",
    logBackIn: "เข้าสู่ระบบอีกครั้ง",
    altLogo: "โลโก้บริษัท"
  }
};

const styles = {
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100vw',
    minHeight: '100vh',
    background: 'linear-gradient(to right, #f9efefff, #c9d6ff)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: "'Prompt', sans-serif",
    boxSizing: 'border-box',
    padding: '2rem'
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    backdropFilter: 'blur(10px)',
    borderRadius: 'clamp(20px, 4vw, 30px)',
    boxShadow: '0 8px 30px rgba(0, 0, 0, 0.12)',
    width: 'clamp(320px, 95vw, 500px)',
    padding: 'clamp(32px, 5vw, 50px)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center'
  },
  logo: {
    width: 'clamp(80px, 20vw, 100px)',
    height: 'clamp(80px, 20vw, 100px)',
    borderRadius: '50%',
    marginBottom: 'clamp(16px, 4vw, 24px)',
    border: '3px solid white',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)'
  },
  h1: {
    fontSize: 'clamp(1.5rem, 4vw, 2.5rem)',
    fontWeight: 'bold',
    color: '#00406A',
    margin: '0 0 1rem 0'
  },
  p: {
    fontSize: 'clamp(1rem, 3vw, 1.15rem)',
    color: '#666',
    lineHeight: 1.6
  },
  button: {
    backgroundColor: '#D80210',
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
};

export default function LogoutPage() {
  const navigate = useNavigate();

  const lang = React.useMemo(() => {
    try {
      const stored = localStorage.getItem('language');
      if (stored === 'th' || stored === 'en') return stored;
    } catch (e) {}
    return (navigator.language && navigator.language.startsWith('th')) ? 'th' : 'en';
  }, []);

  const t = translations[lang] || translations.en;

  const handleReturnToLogin = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('username');
    navigate('/login');
    window.location.reload();
  };

  return (
    <div style={styles.container}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={styles.card}
      >
        <img src="oaoffice.jpg" alt={t.altLogo} style={styles.logo} />
        <h1 style={styles.h1}>{t.loggedOut}</h1>
        <p style={styles.p}>{t.thankYou}</p>
        <button 
          onClick={handleReturnToLogin}
          style={styles.button}
        >
          {t.logBackIn}
        </button>
      </motion.div>
    </div>
  );
}
