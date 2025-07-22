
import React, { useEffect, useState } from 'react';
import { Container } from 'react-bootstrap';
import './History.css';

function History() {
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    setIsLoaded(true);
  }, []);

  const timelineData = [
    {
      year: "2517",
      title: "ก่อตั้งสำนักงาน",
      content: "สำนักงานอรอนงค์การบัญชี เริ่มก่อตั้งครั้งแรกโดยคุณอรอนงค์ สหเกียรติมนตรี"
    },
    {
      year: "2538",
      title: "จดทะเบียนบริษัท",
      content: "จดทะเบียนเป็น บริษัท สำนักงานอรอนงค์การบัญชี จำกัด ด้วยทุนจดทะเบียน 2,000,000.00 บาท"
    },
    {
      year: "2552",
      title: "ขยายธุรกิจ",
      content: "จดทะเบียนจัดตั้ง บริษัท ไทย แทคซ์ แอนด์ ลอว์ จำกัด เพื่อให้บริการด้านการตรวจสอบบัญชีและให้คำปรึกษาทางกฎหมาย"
    },
    {
      year: "2563",
      title: "เปลี่ยนชื่อบริษัท",
      content: "เปลี่ยนชื่อเป็น บริษัท สำนักงานอรอนงค์การบัญชีและสอบบัญชี จำกัด"
    },
    {
      year: "ปัจจุบัน",
      title: "50 ปีแห่งความเชี่ยวชาญ",
      content: "บริหารงานโดยทายาทรุ่นที่ 2 คือ คุณนพมาศ สหเกียรติมนตรี และคุณประภาศรี สหเกียรติมนตรี"
    }
  ];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? timelineData.length - 1 : prev - 1));
  };
  const handleNext = () => {
    setCurrentIndex((prev) => (prev === timelineData.length - 1 ? 0 : prev + 1));
  };

  // Animated Counter Hook
  // Easing function: easeOutQuad
  function easeOutQuad(t) {
    return t * (2 - t);
  }

  function useCountUp(target, start = 0, duration = 1200, trigger = true) {
    const [count, setCount] = useState(start);
    useEffect(() => {
      if (!trigger) return;
      let startTimestamp = null;
      function step(timestamp) {
        if (!startTimestamp) startTimestamp = timestamp;
        const rawProgress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easedProgress = easeOutQuad(rawProgress);
        setCount(Math.floor(easedProgress * (target - start) + start));
        if (rawProgress < 1) {
          window.requestAnimationFrame(step);
        } else {
          setCount(target);
        }
      }
      window.requestAnimationFrame(step);
      // eslint-disable-next-line
    }, [target, start, duration, trigger]);
    return count;
  }

  // Intersection Observer for stats section
  const [statsInView, setStatsInView] = useState(false);
  const statsRef = React.useRef(null);
  useEffect(() => {
    const observer = new window.IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setStatsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );
    if (statsRef.current) {
      observer.observe(statsRef.current);
    }
    return () => observer.disconnect();
  }, []);

  const count1 = useCountUp(50, 0, 5000, statsInView);
  const count2 = useCountUp(450, 0, 3000, statsInView);
  const count3 = useCountUp(37, 0, 4500, statsInView);

  return (
    <div className={`history-page ${isLoaded ? 'loaded' : ''}`} style={{ fontFamily: "Prompt, sans-serif", position: "relative", padding: "300px 0" }}>
      <div className="history-bg-text">HISTORY</div>
      <Container className="py-5">
        {/* <h1 className="history-title text-center mb-5">บริษัท สำนักงานอรอนงค์การบัญชีและสอบบัญชี จำกัด</h1> */}
        <div className="timeline-carousel-container">
          <button className="timeline-arrow left" onClick={handlePrev} aria-label="Previous">&#8249;</button>
          <div className="timeline-carousel">
            {timelineData.map((item, idx) => (
              <div
                key={idx}
                className={`timeline-carousel-item${idx === currentIndex ? ' active' : ''}`}
              >
                <div className="timeline-circle">
                  <span className="timeline-year">{item.year}</span>
                </div>
                <div className="timeline-line"></div>
                <div className="timeline-info">
                  <h3 className="timeline-event-title">{item.title}</h3>
                  <p className="timeline-event-desc">{item.content}</p>
                </div>
              </div>
            ))}
          </div>
          <button className="timeline-arrow right" onClick={handleNext} aria-label="Next">&#8250;</button>
        </div>
        <div className="timeline-pagination">
          {timelineData.map((_, idx) => (
            <span key={idx} className={`timeline-dot${idx === currentIndex ? ' active' : ''}`}></span>
          ))}
        </div>
        {/* Stats Section */}
        <div ref={statsRef} className="stats-section" style={{ display: "flex", justifyContent: "center", gap: "32px", marginTop: "64px" }}>
          <div style={{ background: "#fff", borderRadius: "16px", boxShadow: "0 2px 16px rgba(0,0,0,0.07)", padding: "32px 48px", minWidth: "220px", textAlign: "center" }}>
            <div style={{ fontSize: "2.5rem", fontWeight: "bold", color: "#4F46E5" }}>{count1}+ </div>
            <div style={{ fontSize: "1.1rem", color: "#555", marginTop: "8px" }}>ประสบการณ์ในวงการบัญชี</div>
          </div>
          <div style={{ background: "#fff", borderRadius: "16px", boxShadow: "0 2px 16px rgba(0,0,0,0.07)", padding: "32px 48px", minWidth: "220px", textAlign: "center" }}>
            <div style={{ fontSize: "2.5rem", fontWeight: "bold", color: "#4F46E5" }}>{count2}+ </div>
            <div style={{ fontSize: "1.1rem", color: "#555", marginTop: "8px" }}>บริษัทที่ไว้วางใจ</div>
          </div>
          <div style={{ background: "#fff", borderRadius: "16px", boxShadow: "0 2px 16px rgba(0,0,0,0.07)", padding: "32px 48px", minWidth: "220px", textAlign: "center" }}>
            <div style={{ fontSize: "2.5rem", fontWeight: "bold", color: "#4F46E5" }}>{count3}</div>
            <div style={{ fontSize: "1.1rem", color: "#555", marginTop: "8px" }}>บริการบัญชีและตรวจสอบบัญชี</div>
          </div>
        </div>
      </Container>
    </div>
  );
}

export default History;
