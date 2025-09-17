// About.jsx (ไฟล์เดียวจบ)
import React from "react";

export default function About() {
  return (
    <>
      <style>{`
        .about-container {
          max-width: 1200px;
          margin: 100px auto 0; /* เดิมมี marginTop 100px */
          padding: 40px 20px;
          font-family: "Prompt", sans-serif;
        }

        section { margin-bottom: 60px; }

        h1 {
          font-size: 2.5em;
          color: #5a5a5aff; /* คงค่าสีหัวข้อหลักตามไฟล์เดิม */
          margin-bottom: 30px;
          text-align: center;
        }

        h2 {
          font-size: 2em;
          color: #444;
          margin-bottom: 25px;
          position: relative;
          padding-bottom: 10px;
        }
        h2::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 0;
          width: 60px;
          height: 3px;
          background-color: #007bff;
        }

        h3 {
          font-size: 1.5em;
          color: #555;
          margin-bottom: 15px;
        }

        .highlight { color: #007bff; }

        .intro-text {
          font-size: 1.2em;
          line-height: 1.6;
          color: #666;
          text-align: justify;
        }

        .strengths-grid, .services-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 30px;
          margin-top: 30px;
        }

        .strength-item, .service-item {
          background: #f8f9fa;
          padding: 25px;
          border-radius: 8px;
          box-shadow: 0 2px 15px rgba(0, 0, 0, 0.1);
          transition: transform 0.3s ease;
        }
        .strength-item:hover, .service-item:hover { transform: translateY(-5px); }

        .service-item ul { list-style: none; padding-left: 0; }
        .service-item li {
          margin-bottom: 10px;
          padding-left: 20px;
          position: relative;
        }
        .service-item li::before {
          content: "•";
          color: #007bff;
          font-weight: bold;
          position: absolute;
          left: 0;
        }

        .mission {
          background: #f8f9fa;
          padding: 40px;
          border-radius: 8px;
          text-align: center;
        }
        .mission p {
          font-size: 1.2em;
          line-height: 1.8;
          color: #555;
        }

        strong { color: #007bff; }

        @media (max-width: 768px) {
          .about-container { padding: 20px; }
          h1 { font-size: 2em; }
          h2 { font-size: 1.8em; }
          h3 { font-size: 1.3em; }
          .strengths-grid, .services-grid { grid-template-columns: 1fr; }
          .mission { padding: 20px; }
        }
      `}</style>

      <div className="about-container">
        <section className="company-overview">
          <h1>
            ภาพรวมบริษัท <span className="highlight">Thai Tax & Law</span>
          </h1>
          <p className="intro-text">
            <strong>Thai Tax & Law</strong> คือสำนักงานกฎหมายที่มุ่งเน้นการให้บริการด้าน
            <strong>ทวงถามและติดตามหนี้</strong> โดยมีทีมทนายความและผู้เชี่ยวชาญเฉพาะด้านครบวงจร
            เพื่อให้ลูกค้าสามารถปกป้องสิทธิ์และประโยชน์ของตนได้อย่างถูกต้องตามกฎหมายและมีประสิทธิภาพ
          </p>
        </section>

        <section className="strengths">
          <h2>จุดแข็งและความเชี่ยวชาญ</h2>
          <div className="strengths-grid">
            <div className="strength-item">
              <h3>ทนายทวงหนี้</h3>
              <p>ทีมทนายความผู้เชี่ยวชาญด้านการติดตามหนี้และบังคับคดี</p>
            </div>
            <div className="strength-item">
              <h3>CPA ทำสำนวนคดี</h3>
              <p>จัดทำสำนวนเพื่อรองรับการใช้สิทธิทางภาษี สามารถบันทึกหนี้สูญได้ตามกฎหมาย</p>
            </div>
            <div className="strength-item">
              <h3>ทีมผู้เชี่ยวชาญหลากหลายสาขา</h3>
              <p>
                ประกอบด้วย <strong>ทนายความ, ผู้สอบบัญชี (CPA), ทีมนักสืบ และทีมนักข่าว</strong> ทำงานร่วมกันอย่างเป็นระบบ
              </p>
            </div>
          </div>
        </section>

        <section className="services">
          <h2>บริการเฉพาะทาง</h2>
          <div className="services-grid">
            <div className="service-item">
              <h3>Legal Due Diligence</h3>
              <p>ตรวจสอบเอกสารและความเสี่ยงทางกฎหมายอย่างรอบด้าน</p>
            </div>
            <div className="service-item">
              <h3>คดีครอบครัว</h3>
              <ul>
                <li><strong>การสมรส</strong> – ที่ปรึกษาด้านเอกสารและการจดทะเบียน</li>
                <li><strong>การหย่า</strong> – ให้คำแนะนำและดำเนินการด้านกฎหมายอย่างถูกต้องและรอบคอบ</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="mission">
          <h2>พันธกิจของเรา</h2>
          <p>
            Thai Tax & Law มุ่งมั่นที่จะเป็นที่พึ่งให้กับลูกค้าในทุกปัญหาด้านกฎหมาย โดยเน้น
            <strong>ความถูกต้อง โปร่งใส และประสิทธิภาพ</strong> เพื่อช่วยให้การจัดการหนี้สินและปัญหาทางกฎหมายต่าง ๆ
            เป็นไปอย่างราบรื่น พร้อมทั้งคำนึงถึงผลประโยชน์สูงสุดของลูกค้า
          </p>
        </section>
      </div>
    </>
  );
}
