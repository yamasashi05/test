


import React, { useRef, useEffect, useState } from "react";

function Certificate() {
  const certificateRef = useRef(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const cert = certificateRef.current;
      if (!cert) return;
      const rect = cert.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      const totalHeight = cert.scrollHeight;
      // Calculate how much of Certificate is visible
      const scrolled = Math.min(Math.max(windowHeight - rect.top, 0), totalHeight);
      const maxScroll = totalHeight - windowHeight;
      const percent = maxScroll > 0 ? (window.scrollY - cert.offsetTop) / maxScroll * 100 : 0;
      setProgress(Math.max(0, Math.min(100, percent)));
    };
    window.addEventListener('scroll', handleScroll);
    window.addEventListener('resize', handleScroll);
    handleScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  return (
    <div ref={certificateRef} className="Certificate" style={{
      marginTop: '150px',
      marginBottom: '150px',
      minHeight: '70vh',
      display: 'flex',
      flexWrap: 'wrap',
      justifyContent: 'center',
      alignItems: 'flex-start',
      gap: 40,
      background: '#fff',
      fontFamily: 'Prompt, sans-serif',
    }}>
      {/* Left Section */}
      <div style={{
        flex: '0 0 30%',
        maxWidth: '40%',
        minWidth: 320,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '0 24px',
        boxSizing: 'border-box',
        position: 'sticky',
        top: 100,
        zIndex: 2,
        height: 'fit-content',
      }}>
        {/* Progress Bar */}
        <div style={{
          height: 8,
          width: 160,
          background: '#eee',
          borderRadius: 4,
          marginBottom: 24,
          marginTop: 48,
          overflow: 'hidden',
          position: 'relative',
        }}>
          <div style={{
            height: '100%',
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #f53f3f 0%, #ff6f61 100%)',
            borderRadius: 4,
            transition: 'width 0.2s',
            position: 'absolute',
            left: 0,
            top: 0,
          }} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 48, marginTop: 64 }}>
          <span style={{ fontSize: 60, fontWeight: 600, color: '#222', letterSpacing: -1 }}>ใบรับรอง</span>
          <span style={{ marginLeft: -10, marginTop: 8, transform: 'translateY(-20px)' }}>
            <svg
              width="48"
              height="48"
              viewBox="0 0 48 48"
              fill="none"
              style={{
                animation: 'tilt-spark-svg 1.2s ease-in-out infinite',
                display: 'inline-block',
              }}
            >
              <line x1="30" y1="9" x2="41" y2="3" stroke="#ff6f61" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="35" y1="18" x2="44" y2="17" stroke="#ff6f61" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="36" y1="27" x2="45" y2="30" stroke="#ff6f61" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
            <style>{`
              @keyframes tilt-spark-svg {
                0% { transform: rotate(-40deg); }
                50% { transform: rotate(-30deg); }
                100% { transform: rotate(-40deg); }
              }
            `}</style>
          </span>
        </div>
        <div style={{ fontSize: 20, color: '#444', marginBottom: 40, lineHeight: 1.5, maxWidth: 500 }}>
          บริษัทของเราได้รับใบรับรองต่าง ๆ ที่เป็นเครื่องยืนยันถึงความเชี่ยวชาญและความน่าเชื่อถือในงานบริการบัญชีและที่ปรึกษาทางธุรกิจ ทีมงานทุกคนผ่านการอบรมและได้รับการรับรองจากสถาบันที่มีชื่อเสียง เพื่อให้ลูกค้ามั่นใจในคุณภาพและมาตรฐานการทำงานของเรา
        </div>
        <a href="#our-services" style={{ textDecoration: 'none' }}>
          <button style={{
            background: '#1a232c',
            color: '#fff',
            fontSize: 18,
            fontWeight: 500,
            border: 'none',
            borderRadius: 32,
            padding: '16px 38px',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginTop: 150,
          }}>
            บริการของเรา
            <span style={{ display: 'inline-block', transform: 'translateY(1px)' }}>
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none"><path d="M8 14h12M16 10l4 4-4 4" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </span>
          </button>
        </a>
      </div>
      {/* Right Section */}
      <div
        style={{
          flex: '0 0 50%',
          maxWidth: '100%',
          minWidth: 0,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxSizing: 'border-box',
          minHeight: '1200px',
          // overflowY removed
        }}
      >
        <div style={{ position: 'relative', width: '100%', height: '100%' }}>
          {/* รูปภาพหลัก */}
          <img
            src="https://png.pngtree.com/png-clipart/20250513/original/pngtree-certificate-design-vector-png-image_20949637.png"
            alt="Associates"
            style={{
              width: '1000px',
              maxWidth: 1280,
              height: '720px',
              borderRadius: 32,
              objectFit: 'cover',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
          {/* Associates Label */}
          <div style={{
            position: 'absolute',
            top: 24,
            right: -20,
            background: '#fff',
            color: '#222',
            fontSize: 22,
            fontWeight: 500,
            padding: '10px 32px',
            borderRadius: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          }}>
            Associates
          </div>


          <img
            src="https://png.pngtree.com/png-clipart/20250513/original/pngtree-certificate-design-vector-png-image_20949637.png"
            alt="Associates"
            style={{
              width: '1000px',
              maxWidth: 1280,
              height: '720px',
              borderRadius: 32,
              objectFit: 'cover',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
          {/* Associates Label */}
          <div style={{
            position: 'absolute',
            top: 744,
            right: -20,
            background: '#fff',
            color: '#222',
            fontSize: 22,
            fontWeight: 500,
            padding: '10px 32px',
            borderRadius: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          }}>
            Associates
          </div>


          <img
            src="https://png.pngtree.com/png-clipart/20250513/original/pngtree-certificate-design-vector-png-image_20949637.png"
            alt="Associates"
            style={{
              width: '1000px',
              maxWidth: 1280,
              height: '720px',
              borderRadius: 32,
              objectFit: 'cover',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
          {/* Associates Label */}
          <div style={{
            position: 'absolute',
            top: 1464,
            right: -20,
            background: '#fff',
            color: '#222',
            fontSize: 22,
            fontWeight: 500,
            padding: '10px 32px',
            borderRadius: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          }}>
            Associates
          </div>

          <img
            src="https://png.pngtree.com/png-clipart/20250513/original/pngtree-certificate-design-vector-png-image_20949637.png"
            alt="Associates"
            style={{
              width: '1000px',
              maxWidth: 1280,
              height: '720px',
              borderRadius: 32,
              objectFit: 'cover',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
          {/* Associates Label */}
          <div style={{
            position: 'absolute',
            top: 2184,
            right: -20,
            background: '#fff',
            color: '#222',
            fontSize: 22,
            fontWeight: 500,
            padding: '10px 32px',
            borderRadius: 24,
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
          }}>
            Associates
          </div>


          

        </div>
      </div>
    </div>
  );
}

export default Certificate;
