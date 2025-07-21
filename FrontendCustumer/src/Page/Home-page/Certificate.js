import React, { useRef, useEffect, useState } from "react";
import certificate1 from "../../image/certificate1.webp";
import certificate2 from "../../image/certificate2.webp";
import certificate3 from "../../image/certificate3.webp";
import certificate4 from "../../image/certificate4.webp";
import certificate5 from "../../image/certificate5.webp";

function Certificate() {
  const certificateRef = useRef(null);
  const [progress, setProgress] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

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
      marginTop: isMobile ? '80px' : '150px',
      marginBottom: isMobile ? '80px' : '150px',
      minHeight: isMobile ? '50vh' : '70vh',
      display: 'flex',
      flexWrap: 'wrap',
      flexDirection: isMobile ? 'column' : 'row',
      justifyContent: 'center',
      alignItems: isMobile ? 'center' : 'flex-start',
      gap: isMobile ? 20 : 40,
      background: '#fff',
      fontFamily: 'Prompt, sans-serif',
      padding: isMobile ? '0 16px' : '0',
    }}>
      {/* Left Section */}
      <div style={{
        flex: isMobile ? 'none' : '0 0 35%',
        maxWidth: isMobile ? '100%' : '40%',
        width: isMobile ? '100%' : 'auto',
        minWidth: isMobile ? 'auto' : 320,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: isMobile ? 'center' : 'flex-start',
        textAlign: isMobile ? 'center' : 'left',
        padding: isMobile ? '0 16px' : '0 24px',
        boxSizing: 'border-box',
        position: isMobile ? 'static' : 'sticky',
        top: isMobile ? 'auto' : 100,
        zIndex: 2,
        height: 'fit-content',
      }}>
        {/* Progress Bar */}
        <div style={{
          height: 8,
          width: isMobile ? 120 : 160,
          background: '#eee',
          borderRadius: 4,
          marginBottom: isMobile ? 16 : 24,
          marginTop: isMobile ? 24 : 48,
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
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          marginBottom: isMobile ? 24 : 48, 
          marginTop: isMobile ? 32 : 64,
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? 8 : 0,
        }}>
          <span style={{ 
            fontSize: isMobile ? 36 : 60, 
            fontWeight: 600, 
            color: '#222', 
            letterSpacing: -1 
          }}>
            ใบรับรอง
          </span>
          <span style={{ 
            marginLeft: isMobile ? 0 : -10, 
            marginTop: isMobile ? 0 : 8, 
            transform: isMobile ? 'none' : 'translateY(-20px)' 
          }}>
            <svg
              width={isMobile ? 32 : 48}
              height={isMobile ? 32 : 48}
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
        <div style={{ 
          fontSize: isMobile ? 16 : 20, 
          color: '#444', 
          marginBottom: isMobile ? 24 : 40, 
          lineHeight: 1.5, 
          maxWidth: isMobile ? '100%' : 500 
        }}>
          บริษัทของเราได้รับใบรับรองต่าง ๆ ที่เป็นเครื่องยืนยันถึงความเชี่ยวชาญและความน่าเชื่อถือในงานบริการบัญชีและที่ปรึกษาทางธุรกิจ ทีมงานทุกคนผ่านการอบรมและได้รับการรับรองจากสถาบันที่มีชื่อเสียง เพื่อให้ลูกค้ามั่นใจในคุณภาพและมาตรฐานการทำงานของเรา
        </div>
        <a href="#our-services" style={{ textDecoration: 'none' }}>
          <button style={{
            background: '#1a232c',
            color: '#fff',
            fontSize: isMobile ? 16 : 18,
            fontWeight: 500,
            border: 'none',
            borderRadius: 32,
            padding: isMobile ? '14px 32px' : '16px 38px',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginTop: isMobile ? 24 : 150,
          }}>
            บริการของเรา
            <span style={{ display: 'inline-block', transform: 'translateY(1px)' }}>
              <svg width={isMobile ? 24 : 28} height={isMobile ? 24 : 28} viewBox="0 0 28 28" fill="none"><path d="M8 14h12M16 10l4 4-4 4" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </span>
          </button>
        </a>
      </div>
      {/* Right Section */}
      <div
        style={{
          flex: isMobile ? 'none' : '0 0 50%',
          width: isMobile ? '100%' : 'auto',
          maxWidth: '100%',
          minWidth: 0,
          position: 'relative',
          display: 'flex',
          alignItems: 'center', // ปรับให้ภาพอยู่ตรงกลางแนวตั้ง
          justifyContent: 'center', // ปรับให้ภาพอยู่ตรงกลางแนวนอน
          boxSizing: 'border-box',
          minHeight: isMobile ? '1400px' : '1200px',
          marginTop: isMobile ? 24 : 60,
        }}
      >
        <div style={{ 
          position: 'relative', 
          width: '100%', 
          height: '100%', 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center', // ปรับให้ภาพอยู่ตรงกลางแนวนอน
          justifyContent: 'center', // ปรับให้ภาพอยู่ตรงกลางแนวตั้ง
          gap: isMobile ? 32 : 120 // เพิ่มช่องว่างระหว่างภาพ
        }}>
          {/* รูปภาพที่ 1 */}
          <img
            src={certificate1}
            alt="Associates"
            style={{
              width: isMobile ? '100%' : '800px',
              height: isMobile ? '300px' : '565px',
              borderRadius: isMobile ? 16 : 32,
              objectFit: 'cover',
              border: '1px solid rgba(0, 0, 0, 0.1)',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
          

          {/* รูปภาพที่ 2 */}
          <img
            src={certificate2}
            alt="Associates"
            style={{
              width: isMobile ? '100%' : '800px',
              height: isMobile ? '300px' : '565px',
              borderRadius: isMobile ? 16 : 32,
              objectFit: 'cover',
              border: '1px solid rgba(0, 0, 0, 0.1)',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
          

          {/* รูปภาพที่ 3 */}
          <img
            src={certificate3}
            alt="Associates"
            style={{
              height: isMobile ? '100%' : '1000px',
              width: isMobile ? '300px' : '720px',
              borderRadius: isMobile ? 16 : 32,
              objectFit: 'cover',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
          

          {/* รูปภาพที่ 4 */}
          <img
            src={certificate4}
            alt="Associates"
            style={{
              height: isMobile ? '100%' : '1000px',
              width: isMobile ? '300px' : '720px',
              borderRadius: isMobile ? 16 : 32,
              objectFit: 'cover',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
          


          {/* รูปภาพที่ 5 */}
          <img
            src={certificate5}
            alt="Associates"
            style={{
              height: isMobile ? '100%' : '1000px',
              width: isMobile ? '280px' : '680px',
              borderRadius: isMobile ? 16 : 32,
              objectFit: 'cover',
              boxShadow: '0 4px 24px rgba(0,0,0,0.10)',
            }}
          />
         
          

        </div>
      </div>
    </div>
  );
}

export default Certificate;
