import React, { useState, useRef } from "react";
import "./css/Navigation-Bar.css";

const LINKS = [
  { label: "บริการของเรา", href: "/service" },
  { label: "อีเว้นท์", href: "/events" },
  { label: "บทความ", href: "/articles" },
  { label: "ติดต่อเรา", href: "/contact" },
];

export default function NavbarMain() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const hideDropdownTimeout = useRef(null);

  React.useEffect(() => {
    const isHomePage =
      window.location.pathname === "/" ||
      window.location.pathname === "/home" ||
      window.location.pathname === "/contact" ||
      window.location.pathname === "/events" ||
      window.location.pathname === "/service" ||
      window.location.pathname === "/articles";
    if (!isHomePage) {
      setIsScrolled(true);
      return;
    }
    const onScroll = () => setIsScrolled(window.scrollY > 80);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header style={{fontFamily: "Prompt, sans-serif"}}
      className={`mhp-nav ${isScrolled ? "mhp-nav--solid" : "mhp-nav--glass"}`}
    >
      <div className="mhp-nav__inner">
        {/* Left: Brand */}
        <a href="/home" className="mhp-brand" style={{marginRight: "30px", marginLeft: "30px"}}>
          Thai Tax &amp; Law
        </a>
        <button
          className="mhp-menu-btn"
          aria-label="Open menu"
          aria-controls="mhp-mobile-menu"
          aria-expanded={mobileOpen ? "true" : "false"}
          onClick={() => setMobileOpen((v) => !v)}
        >
          <span className={`mhp-menu-icon ${mobileOpen ? "is-open" : ""}`} aria-hidden="true"></span>
        </button>

        {/* Center: Links with bullets */}
        <nav className="mhp-links" aria-label="Primary" style={{fontSize  : "20px"}}>
          {LINKS.map((item, i) => (
            <a key={item.href} href={item.href} className="mhp-link">
              {item.label}
              {i < LINKS.length - 1 && <span className="mhp-bullet">•</span>}
            </a>
          ))}
        </nav>

        {/* Right: CTA */}
        <a href="/contact" className="mhp-cta" aria-label="Join waitlist" style={{marginRight: "30px", marginLeft: "30px"}}>
          ปรึกษาทนาย
          <span className="mhp-cta__icon" aria-hidden="true">↗</span>
        </a>
      </div>
      <div
        id="mhp-mobile-menu"
        className={`mhp-mobile ${mobileOpen ? "is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Main menu"
      >
        <nav className="mhp-mobile__nav">
          {LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="mhp-mobile__link"
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <a href="/contact" className="mhp-mobile__cta" onClick={() => setMobileOpen(false)}>
            ปรึกษาทนาย
          </a>
        </nav>
      </div>
    </header>
  );
}
