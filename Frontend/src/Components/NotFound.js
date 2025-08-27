import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';



const styles = { 
  container: {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100vw',
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #f9efefff , #c9d6ff )',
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
    width: 'clamp(320px, 95vw, 600px)',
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
    border: '3px solid #fff',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)'
  },
  h1: {
    fontSize: 'clamp(3rem, 10vw, 5rem)',
    fontWeight: 'bold',
    color: '#00406A',
    margin: '0',
  },
  h2: {
    fontSize: 'clamp(1.25rem, 4vw, 2rem)',
    color: '#D80210',
    marginBottom: '1rem',
  },
  p: {
    fontSize: 'clamp(1rem, 3vw, 1.15rem)',
    color: '#666',
    lineHeight: 1.6
  },
  link: {
    color: '#00406A',
    textDecoration: 'underline',
    fontWeight: 'bold'
  }
};

export default function NotFound() {
  const [imgSrc, setImgSrc] = useState('/oaoffice.jpg'); // try public root first

  const fallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect fill="#00406A" width="100%" height="100%"/><text x="50%" y="55%" fill="#fff" font-size="120" font-family="Arial" text-anchor="middle">OA</text></svg>`;
  const fallbackLogo = 'data:image/svg+xml;utf8,' + encodeURIComponent(fallbackSvg);

  return (
    <div style={styles.container}>
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={styles.card}
      >
        <img
          src={imgSrc}
          alt="Company Logo"
          style={styles.logo}
          onError={() => {
            // if original fails, fall back to embedded SVG (only set once)
            if (imgSrc !== fallbackLogo) setImgSrc(fallbackLogo);
          }}
        />
        <h1 style={styles.h1}>404</h1>
        <h2 style={styles.h2}>ขออภัย ไม่พบหน้าที่คุณต้องการ</h2>
        <p style={styles.p}>
          กรุณาตรวจสอบลิงก์ หรือ <Link to="/" style={styles.link}>กลับไปหน้าแรก</Link>
        </p>
        <p className="mt-4" style={styles.p}>
          Sorry, the requested URL was not found on this server.
          <br />
          Please go back to <Link to="/" style={styles.link}>Homepage</Link>
        </p>
      </motion.div>
    </div>
  );
}
