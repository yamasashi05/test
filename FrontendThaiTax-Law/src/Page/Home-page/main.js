import React from "react";
import BGvideo from "./bgVideo2.mp4";
import { BsBriefcase,BsPersonCheck  } from "react-icons/bs";
import { GoLaw } from "react-icons/go";



function HomePage() {
  return (
    <>
      <style>{`
        .hero-overlay {
          position: absolute;
          width: 100vw;
          height: 100vh;
          background: linear-gradient(90deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.15) 60%, rgba(0,0,0,0.05) 100%);
          z-index: 2;
          left: 0;
          top: 0;
        }
        .hero-video {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          z-index: 1;
        }
        .hero-content {
          position: relative;
          z-index: 3;
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: flex-end;
          height: 100vh;
          padding: 60px;
          box-sizing: border-box;
        }
        .hero-left {
          color: #fff;
          max-width: 600px;
        }
        .hero-left h1 {
          font-size: 4rem;
          font-weight: 600;
          margin-bottom: 40px;
          line-height: 1.1;
        }
        .hero-features {
          margin-top: 30px;
        }
        .feature {
          display: flex;
          align-items: flex-start;
          margin-bottom: 22px;
        }
        .feature-icon {
          font-size: 2rem;
          margin-right: 18px;
          margin-top: 2px;
        }
        .feature-desc {
          font-size: 1.05rem;
          opacity: 0.85;
          margin-top: 2px;
        }
        .hero-right {
          color: #fff;
          text-align: left;
          max-width: 600px;
          margin-bottom: 40px;
        }
        .hero-main-text {
          font-size: 2.5rem;
          font-weight: 500;
          margin-bottom: 32px;
          line-height: 1.2;
        }
        .hero-btn {
          background: #fff;
          color: #222;
          border: none;
          border-radius: 30px;
          padding: 16px 32px;
          font-size: 1.15rem;
          font-weight: 500;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          transition: background 0.2s;
          box-shadow: 0 2px 16px rgba(0,0,0,0.08);
        }
        .hero-btn:hover {
          background: #f5f5f5;
        }
        .arrow {
          font-size: 1.2em;
          margin-left: 8px;
        }
        @media (max-width: 900px) {
          .hero-content {
            flex-direction: column;
            align-items: flex-start;
            padding: 32px 16px;
            height: auto;
          }
          .hero-left, .hero-right {
            max-width: 100%;
            margin-bottom: 32px;
          }
          .hero-main-text {
            font-size: 2rem;
          }
          .hero-left h1 {
            font-size: 2.5rem;
          }
        }
      `}</style>

      <div
        className="hero-section"
        style={{
          fontFamily: "Prompt, sans-serif",
          position: "relative",
          width: "100vw",
          height: "100vh",
          overflow: "hidden",
        }}
      >
        {/* Background Video */}
        <video className="hero-video" autoPlay muted loop playsInline>
          <source src={BGvideo} type="video/mp4" />
        </video>

        <div className="hero-overlay" />
        <div className="hero-content">
          <div className="hero-left">
            <h1 style={{marginBottom: "300px"}}>บริษัทกฎหมายชั้นนำที่เชี่ยวชาญด้านการติดตามทวงหนี้</h1>
            <div className="hero-features">
              <div className="feature">
                <span className="feature-icon"><BsBriefcase /></span>
                <div>
                  <strong>CPA</strong>
                  <div className="feature-desc">
                    ทำสำนวนคดี เพื่อให้สามารถใช้สิทธ์ทางภาษี หนี้สูญได้
                  </div>
                </div>
              </div>
              <div className="feature">
                <span className="feature-icon"><GoLaw /></span>
                <div>
                  <strong>ทนาย</strong>
                  <div className="feature-desc">
                    ทนายผู้เชี่ยวชาญด้านติดตามทวงหนี้
                  </div>
                </div>
              </div>
              <div className="feature">
                <span className="feature-icon"><BsPersonCheck /></span>
                <div>
                  <strong>ทีมผู้เชี่ยวชาญ</strong>
                  <div className="feature-desc">
                    ทนาย / CPA / ทีมนักสืบ / ทีมนักข่าว
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="hero-right">
            <div className="hero-main-text">
              ให้บริการโดยทีมทนายผู้เชี่ยวชาญ<br />— ทวงหนี้ สมรส และหย่า
            </div>
            <button className="hero-btn">
              Join the Waitlist <span className="arrow">↗</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export default HomePage;
