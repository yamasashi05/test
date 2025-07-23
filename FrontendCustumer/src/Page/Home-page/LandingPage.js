import React from 'react';
import { ReactTyped } from 'react-typed';
import '../../components/css/Main.css';

function LandingPage() {
  return (
    <div className="main-container" style={{ fontFamily: "Prompt, sans-serif" }}>
      <h1 className="main-heading">
        เราจัดการเรื่องบัญชีและภาษีของท่านด้วย
        <span className="animated-underline">
          <ReactTyped
            strings={["ความใส่ใจ", "ความเชี่ยวชาญ", "ความโปร่งใส"]}
            typeSpeed={80}
            backSpeed={50}
            backDelay={2000}
            loop
          />
        </span>
      </h1>
      <p className="main-paragraph">
        ผู้เชี่ยวชาญด้านบัญชี การสอบบัญชี และการให้คำปรึกษาทางการเงินด้วยทีมงานมืออาชีพและประสบการณ์จริงกว่า 50 ปี
      </p>
    </div>
  );
}

export default LandingPage;
