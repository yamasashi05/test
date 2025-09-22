import React from "react";
import "./Infographic.css";
import videoBG from "./bgVideo3.mp4";

function Metric({ number, title }) {
  return (
    <div className="metric">
      <div className="metric-number">{number}</div>
      <div className="metric-title">{title}</div>
    </div>
  );
}

function Infographic() {
  const metrics = [
    { number: "LDD", title: "ผู้เชี่ยวชาญด้าน Legal Due Diligence ตรวจสอบเชิงลึก" },
    { number: "CPA", title: "ใบอนุญาตผู้สอบบัญชีรับอนุญาต \n (Certified Public Accountant)" },
    { number: "5 ปี", title: "ประสบการณ์จริงในวงการกฎหมาย\nและการทวงหนี้" },
    { number: "ทนาย", title: "ทีมทนายผู้เชี่ยวชาญคดีทวงหนี้ ครอบครัว และธุรกิจ" },
    { number: "นักสืบ", title: "ทีมสืบมืออาชีพ สนับสนุนการหาข้อมูล\nและหลักฐานในคดี" },
    { number: "นักข่าว", title: "ทีมข่าวคอยช่วยวิเคราะห์และเผยแพร่ข้อมูลอย่างโปร่งใส" },
  ];

  return (
    <section className="infographic-root" style={{ fontFamily: "Prompt, sans-serif", position: "relative", overflow: "hidden" }}>
      
      {/* --- Video Background --- */}
      <video
        className="infographic-video"
        src={videoBG}
        autoPlay
        muted
        loop
        playsInline
      />

      {/* --- Overlay --- */}
      <div className="infographic-overlay" />

      {/* --- Content --- */}
      <div className="infographic-content container">
        <h2 className="infographic-heading">By the Numbers</h2>
        <p className="infographic-subtext">
          “Thai Tax & Law ให้บริการโดยทีมทนายผู้เชี่ยวชาญด้านทวงหนี้ สมรส และหย่า พร้อมความน่าเชื่อถือจากการมีใบอนุญาต CPA เพื่อจัดทำสำนวนคดีและใช้สิทธิ์ทางภาษีหนี้สูญได้อย่างถูกต้อง เสริมด้วยทีมสืบมือโปรและทีมข่าวที่ช่วยตรวจสอบเชิงลึกและสื่อสารอย่างโปร่งใส ทำให้เราเป็นสำนักงานกฎหมายครบวงจรที่พร้อมปกป้องสิทธิ์ของคุณทุกมิติ”
        </p>

        <div className="infographic-grid">
          <div className="arrow arrow-left">‹</div>
          <div className="grid-inner">
            {metrics.map((m, i) => (
              <div key={i} className={`grid-cell cell-${i}`}>
                <Metric number={m.number} title={m.title} />
              </div>
            ))}
          </div>
          <div className="arrow arrow-right">›</div>
        </div>
      </div>
    </section>
  );
}

export default Infographic;
