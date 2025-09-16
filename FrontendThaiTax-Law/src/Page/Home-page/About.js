import React from "react";
import './About.css';
import backgroundImage from '../../image/favicon1.png';

function About() {
  return (
    <div className="about-page" style={{marginTop: "70px"}}>
      <header className="about-hero">
        <div className="about-hero-inner">
          <h1 className="about-title">About Us</h1>

          <button className="lang-btn" aria-haspopup="listbox" aria-label="Choose language">
            <span className="lang-icon">🌐</span>
            <span className="lang-text">ENGLISH</span>
            <span className="lang-caret">▾</span>
          </button>
        </div>
      </header>

      <section className="about-content" style={{
        background: `linear-gradient(rgba(255,255,255,0.7), rgba(255,255,255,0.7)), url(${backgroundImage}) center/cover no-repeat`,
        backgroundSize: "150px 150px",}}>
        <div className="container">
          <div className="about-grid">
            <aside className="about-left">
              <h2>Overview</h2>
              <span className="left-underline" aria-hidden="true"></span>
            </aside>

            <div className="about-right" >
              <p>
                We are an international law firm that serves a broad range of clients around the world in private
                equity, M&A and other complex corporate transactions; investment fund formation and alternative
                asset management; restructurings; high-stakes commercial and intellectual property litigation; and
                white collar and government disputes. We offer the highest quality legal advice coupled with
                extraordinary, tailored service to deliver exceptional results to our clients and help their businesses
                succeed. We invest in the brightest legal talent and build dynamic teams that operate at the
                pinnacle of their respective areas. And we believe in empowering our lawyers, encouraging
                entrepreneurialism, operating ethically and with integrity, and collaborating to bring our best to
                every engagement. These principles have guided us in building successful long-term partnerships
                with clients since our founding in 1909.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default About;