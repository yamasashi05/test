import React, { useState, useRef } from "react";
import { Navbar } from "react-bootstrap";
import logoImage from "../image/favicon.jpg";
import "./css/Navigation-Bar.css";

const NavbarMain = () => {
  const [showServicesDropdown, setShowServicesDropdown] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const hideDropdownTimeout = useRef(null);
  const [isScrolled, setIsScrolled] = useState(false); // state scroll

  // ตรวจจับการ scroll
  React.useEffect(() => {
    const isHomePage = window.location.pathname === "/" || window.location.pathname === "/home";
    if (!isHomePage) {
      setIsScrolled(true);
      return;
    }
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      setIsScrolled(scrollTop > 100);
    };
    window.addEventListener("scroll", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // dropdown event
  const handleServicesMouseEnter = () => {
    if (hideDropdownTimeout.current) {
      clearTimeout(hideDropdownTimeout.current);
      hideDropdownTimeout.current = null;
    }
    setShowServicesDropdown(true);
  };

  const handleServicesMouseLeave = () => {
    hideDropdownTimeout.current = setTimeout(() => {
      setShowServicesDropdown(false);
      setHoveredCategory(null);
    }, 250);
  };

  const handleCategoryMouseEnter = (category) => {
    if (hideDropdownTimeout.current) {
      clearTimeout(hideDropdownTimeout.current);
      hideDropdownTimeout.current = null;
    }
    setHoveredCategory(category);
  };

  const handleCategoryMouseLeave = () => {
    hideDropdownTimeout.current = setTimeout(() => {
      setHoveredCategory(null);
    }, 250);
  };

  return (
    <div
      className="custom-navbar"
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        padding: isScrolled ? "10px 20px" : "20px 20px",
        background: isScrolled ? "rgba(255, 255, 255, 1)" : "transparent",
        borderBottom: isScrolled ? "1px solid rgba(0, 0, 0, 0.1)" : "none",
        transition: "all 0.5s ease",
        boxShadow: isScrolled ? "0 2px 20px rgba(0, 0, 0, 0.1)" : "none",
      }}
    >
      <div className="nav-left">
        <Navbar.Brand href="/home" className="d-flex align-items-center">
          <span
            style={{
              fontFamily: "Prompt, sans-serif",
              fontSize: isScrolled ? "1.4rem" : "2.2rem",
              fontWeight: "600",
              color: isScrolled ? "#1e293b" : "rgba(255, 255, 255, 1)",
              transition: "all 0.3s ease",
              whiteSpace: "nowrap",
              marginLeft: "50px",
            }}
          >
            Thai Tax &amp; Law
          </span>
        </Navbar.Brand>
      </div>

      <div className="nav-right">
        <a href="/home" style={{ textDecoration: "none" }}>
          <span
            className="nav-item"
            style={{
              color: isScrolled ? "#1e293b" : "rgba(255, 255, 255, 1)",
              fontSize: isScrolled ? "1.1rem" : "1.4rem",
              transition: "all 0.3s ease",
            }}
          >
            บริการของเรา
          </span>
        </a>
        <div
          className="divider"
          style={{
            backgroundColor: isScrolled ? "rgb(115, 118, 122)" : "rgba(255, 255, 255, 0.5)",
            transition: "all 0.3s ease",
          }}
        />

        <div
          className="services-dropdown-container"
          onMouseEnter={handleServicesMouseEnter}
          onMouseLeave={handleServicesMouseLeave}
          style={{ position: "relative", display: "inline-block" }}
        >
          <a href="/event" style={{ textDecoration: "none" }}>
            <span
              className="nav-item"
              style={{
                color: isScrolled ? "#1e293b" : "rgba(255, 255, 255, 1)",
                fontSize: isScrolled ? "1.1rem" : "1.4rem",
                transition: "all 0.3s ease",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              อีเว้นท์
            </span>
          </a>
        </div>

        <div
          className="divider"
          style={{
            backgroundColor: isScrolled ? "rgb(115, 118, 122)" : "rgba(255, 255, 255, 0.5)",
            transition: "all 0.3s ease",
          }}
        />
        <a href="/blog" style={{ textDecoration: "none" }}>
          <span
            className="nav-item"
            style={{
              color: isScrolled ? "#1e293b" : "rgba(255, 255, 255, 1)",
              fontSize: isScrolled ? "1.1rem" : "1.4rem",
              transition: "all 0.3s ease",
            }}
          >
            บทความ
          </span>
        </a>
        <div
          className="divider"
          style={{
            backgroundColor: isScrolled ? "rgb(115, 118, 122)" : "rgba(255, 255, 255, 0.5)",
            transition: "all 0.3s ease",
          }}
        />
        <a href="/home#contact" style={{ textDecoration: "none" }}>
          <span
            className="nav-item"
            style={{
              color: isScrolled ? "#1e293b" : "rgba(255, 255, 255, 1)",
              fontSize: isScrolled ? "1.1rem" : "1.4rem",
              transition: "all 0.3s ease",
            }}
          >
            ติดต่อเรา
          </span>
        </a>
      </div>
    </div>
  );
};

export default NavbarMain;
