import React from "react";
import "./Infographic.css";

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
    { number: "3,500+", title: "LAWYERS ACROSS OUR GLOBAL PLATFORM" },
    { number: "100%", title: "ON HUMAN RIGHTS CAMPAIGN\nFOUNDATION'S 2022\nCORPORATE EQUITY INDEX" },
    { number: "95%", title: "LATHAM LAWYERS PARTICIPATE\nIN PRO BONO WORK" },
    { number: "60+", title: "LANGUAGES SPOKEN" },
    { number: "270,400+", title: "PRO BONO HOURS IN 2024" },
    { number: "CPA", title: "COUNTRIES IN WHICH THE FIRM\nIS LOCATED" },
  ];

  return (
    <section className="infographic-root" style={{fontFamily: "Prompt, sans-serif"}}>
      <div className="infographic-overlay" />
      <div className="infographic-content container">
        <h2 className="infographic-heading">By the Numbers</h2>
        <p className="infographic-subtext">
          At Latham, we leverage our vast global resources to work relentlessly and efficiently to accomplish
          client goals. Additionally, we embrace our responsibility to act as a good corporate citizen. We value
          our people and our communities, drawing strength from the vibrant places in which we live and
          work, and giving back.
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


    
