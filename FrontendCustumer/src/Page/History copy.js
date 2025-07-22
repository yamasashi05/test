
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

  return (
    <div className={`history-page ${isLoaded ? 'loaded' : ''}`} style={{ fontFamily: "Prompt, sans-serif", position: "relative", padding: "100px 0" }}>
      <div className="history-bg-text">HISTORY</div>
      <Container className="py-5">
        <h1 className="history-title text-center mb-5">บริษัท สำนักงานอรอนงค์การบัญชีและสอบบัญชี จำกัด</h1>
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
      </Container>
    </div>
  );
}

export default History;
