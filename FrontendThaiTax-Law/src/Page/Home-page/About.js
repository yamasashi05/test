import React from "react";
import "./About.css";

function About() {
  return (
    <div className="about-container">
      <section className="company-overview">
        <h1>ภาพรวมบริษัท <span className="highlight">Thai Tax & Law</span></h1>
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
            <p>ประกอบด้วย <strong>ทนายความ, ผู้สอบบัญชี (CPA), ทีมนักสืบ และทีมนักข่าว</strong> ทำงานร่วมกันอย่างเป็นระบบ</p>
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
  );
}

export default About;


    
