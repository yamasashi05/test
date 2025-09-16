import React, { useState, useRef } from "react";
import { Navbar } from "react-bootstrap";
import logoImage from "../image/favicon.jpg";
import "./css/Navigation-Bar.css";

const NavbarMain = () => {
  const [showServicesDropdown, setShowServicesDropdown] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState(null);
  const hideDropdownTimeout = useRef(null);
  const [isScrolled, setIsScrolled] = useState(false); // เพิ่ม state สำหรับ navigation scroll
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); // เพิ่ม state สำหรับ mobile menu

  // เพิ่ม useEffect สำหรับตรวจจับการ scroll และเช็ค pathname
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
    
    // ปิด mobile menu เมื่อ resize หน้าจอ
    const handleResize = () => {
      if (window.innerWidth > 768) {
        setIsMobileMenuOpen(false);
      }
    };
    
    window.addEventListener("scroll", handleScroll);
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // เพิ่ม delay 250ms ก่อนซ่อน dropdown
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

  // เพิ่ม delay 250ms ก่อนซ่อน category dropdown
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

  // ฟังก์ชันสำหรับ toggle mobile menu
  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  // ปิด mobile menu เมื่อคลิกที่ link
  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  return (
  <div className="custom-navbar"
    style={{
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      zIndex: 1000,
      padding: isScrolled ? "10px 20px" : "20px 20px",
      background: isScrolled 
        ? "rgba(255, 255, 255, 0.9)" 
        : "transparent",
      borderBottom: isScrolled 
        ? "1px solid rgba(0, 0, 0, 0.1)" 
        : "none",
      transition: "all 0.5s ease",
      boxShadow: isScrolled 
        ? "0 2px 20px rgba(0, 0, 0, 0.1)" 
        : "none"
    }}
  >
    <div className="nav-left">
      <Navbar.Brand href="/home" className="d-flex align-items-center">
        {/* <img
          src={logoImage}
          alt="Logo"
          width={isScrolled ? "50" : "75"}
          height={isScrolled ? "50" : "75"}
          className="me-2"
          style={{ 
            borderRadius: "50%",
            transition: "all 0.3s ease"
          }}
        /> */}
        <span
          className=""
          style={{ 
            fontFamily: "Prompt, sans-serif",
            fontSize: isScrolled ? "1.1rem" : "2rem",
            color: isScrolled ? "#1e293b" : "rgba(255, 255, 255, 1)",
            transition: "all 0.3s ease",
            whiteSpace: "nowrap",
            marginLeft: "400px",   // ขยับไปทางขวา 400px
            fontWeight: "300W"
          }}
        >
          Thai Tax &amp; Law
        </span>

      </Navbar.Brand>
    </div>
    
    {/* Mobile Menu Button */}
    <div className="mobile-menu-btn" style={{ display: "none" }}>
      <button
        onClick={toggleMobileMenu}
        style={{
          background: "none",
          border: "none",
          fontSize: "1.5rem",
          color: isScrolled ? "#1e293b" : "rgb(0, 0, 0)",
          cursor: "pointer",
          padding: "8px",
          borderRadius: "6px",
          transition: "all 0.3s ease"
        }}
        onMouseEnter={(e) => {
          e.target.style.backgroundColor = "rgba(59, 130, 246, 0.1)";
        }}
        onMouseLeave={(e) => {
          e.target.style.backgroundColor = "transparent";
        }}
      >
        {isMobileMenuOpen ? "✕" : "☰"}
      </button>
    </div>
    
    <div className="nav-right">
      <a href="/home" style={{ textDecoration: "none" }}>
        <span 
          className="nav-item"
          style={{
            color: isScrolled ? " #1e293b" : "rgba(255, 255, 255, 1)",
            fontSize: isScrolled ? "1.1rem" : "1.4rem",
            transition: "all 0.3s ease",
          }}
        >
          หน้าแรก
        </span>
      </a>
      <div className="divider" style={{
        backgroundColor: isScrolled ? "rgb(115, 118, 122)" : "rgba(255, 255, 255, 0.5)",
        transition: "all 0.3s ease"
      }} />
      <a href="/home#getstart" style={{ textDecoration: "none" }}>
        <span 
          className="nav-item"
          style={{
            color: isScrolled ? " #1e293b" : "rgba(255, 255, 255, 1)",
            fontSize: isScrolled ? "1.1rem" : "1.4rem",
            transition: "all 0.3s ease",
          }}
        >
          เกี่ยวกับเรา
        </span>
      </a>
      <div className="divider" style={{
        backgroundColor: isScrolled ? "rgb(115, 118, 122)" : "rgba(255, 255, 255, 0.5)",
        transition: "all 0.3s ease"
      }} />
      
      <div 
        className="services-dropdown-container"
        onMouseEnter={handleServicesMouseEnter}
        onMouseLeave={handleServicesMouseLeave}
        style={{ position: "relative", display: "inline-block" }}
      >
        <a href="/home#our-services" style={{ textDecoration: "none" }}>
          <span 
            className="nav-item"
            style={{
              color: isScrolled ? " #1e293b" : "rgba(255, 255, 255, 1)",
              fontSize: isScrolled ? "1.1rem" : "1.4rem",
              transition: "all 0.3s ease",
              display: "flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            บริการของเรา
            <span 
              style={{
                display: "inline-block",
                transition: "transform 0.3s",
                transform: showServicesDropdown ? "rotate(135deg)" : "none",
                fontSize: "24px",
                color: showServicesDropdown ? "#f63b3bff" : "#ffffffff",
                fontWeight: "300"
              }}
            >
              +
            </span>
          </span>
        </a>
        
        
      </div>
      
      <div className="divider" style={{
        backgroundColor: isScrolled ? " rgb(115, 118, 122)" : "rgba(255, 255, 255, 0.5)",
        transition: "all 0.3s ease"
      }} />
      <a href="/careers" style={{ textDecoration: "none" }}>
        <span 
          className="nav-item"
          style={{
            color: isScrolled ? " #1e293b" : "rgba(255, 255, 255, 1)",
            fontSize: isScrolled ? "1.1rem" : "1.4rem",
            transition: "all 0.3s ease",
          }}
        >
          ฝึกงาน
        </span>
      </a>
      <div className="divider" style={{
        backgroundColor: isScrolled ? "rgb(115, 118, 122)" : "rgba(255, 255, 255, 0.5)",
        transition: "all 0.3s ease"
      }} />
      <a href="/home#contact" style={{ textDecoration: "none" }}>
        <span 
          className="nav-item"
          style={{
            color: isScrolled ? " #1e293b" : "rgba(255, 255, 255, 1)",
            fontSize: isScrolled ? "1.1rem" : "1.4rem",
            transition: "all 0.3s ease",
          }}
        >
          ติดต่อเรา
        </span>
      </a>
      <div />

      
    </div>

    {/* Mobile Menu Backdrop */}
    {isMobileMenuOpen && (
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: "rgba(0, 0, 0, 0.3)",
          zIndex: 998,
          opacity: isMobileMenuOpen ? 1 : 0,
          transition: "opacity 0.3s ease"
        }}
        onClick={closeMobileMenu}
      />
    )}

    {/* Mobile Menu */}
    <div 
      className="mobile-menu"
      style={{
        display: "none",
        position: "fixed",
        top: isScrolled ? "80px" : "115px",
        left: 0,
        right: 0,
        background: "rgba(255, 255, 255, 0)",
        borderRadius: "16px",
        backdropFilter: "blur(20px)", // <<--- fix blur for mobile
        borderBottom: "1px solid rgba(0, 0, 0, 0.1)",
        boxShadow: "0 4px 20px rgba(0, 0, 0, 0.1)",
        zIndex: 999,
        padding: "25px 0px",
        transform: isMobileMenuOpen ? "translateY(0)" : "translateY(-100%)",
        opacity: isMobileMenuOpen ? 1 : 0,
        visibility: isMobileMenuOpen ? "visible" : "hidden",
        transition: "all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
        maxHeight: "calc(100vh - 115px)",
        overflowY: "auto"
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <a href="/home" onClick={closeMobileMenu} style={{ textDecoration: "none" }}>
          <div style={{
            color: "#1e293b",
            fontSize: "1.1rem",
            fontWeight: "500",
            padding: "15px 20px",
            borderRadius: "12px",
            border: "1px solid rgba(0, 0, 0, 0.05)",
            background: "rgba(255, 255, 255, 0.8)",
            transition: "all 0.3s ease",
            cursor: "pointer"
          }}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "rgba(59, 130, 246, 0.1)";
            e.target.style.borderColor = "#3b82f6";
            e.target.style.transform = "translateX(5px)";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "rgba(255, 255, 255, 0.8)";
            e.target.style.borderColor = "rgba(0, 0, 0, 0.05)";
            e.target.style.transform = "translateX(0)";
          }}>
            🏠 หน้าแรก
          </div>
        </a>
        
        <a href="/home#getstart" onClick={closeMobileMenu} style={{ textDecoration: "none" }}>
          <div style={{
            color: "#1e293b",
            fontSize: "1.1rem",
            fontWeight: "500",
            padding: "15px 20px",
            borderRadius: "12px",
            border: "1px solid rgba(0, 0, 0, 0.05)",
            background: "rgba(255, 255, 255, 0.8)",
            transition: "all 0.3s ease",
            cursor: "pointer"
          }}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "rgba(59, 130, 246, 0.1)";
            e.target.style.borderColor = "#3b82f6";
            e.target.style.transform = "translateX(5px)";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "rgba(255, 255, 255, 0.8)";
            e.target.style.borderColor = "rgba(0, 0, 0, 0.05)";
            e.target.style.transform = "translateX(0)";
          }}>
            ℹ️ เกี่ยวกับเรา
          </div>
        </a>
        



        <a href="#our-services" onClick={closeMobileMenu} style={{ textDecoration: "none" }}>
          <div style={{
            color: "#1e293b",
            fontSize: "1.1rem",
            fontWeight: "500",
            padding: "15px 20px",
            borderRadius: "12px",
            border: "1px solid rgba(0, 0, 0, 0.05)",
            background: "rgba(255, 255, 255, 0.8)",
            transition: "all 0.3s ease",
            cursor: "pointer"
          }}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "rgba(59, 130, 246, 0.1)";
            e.target.style.borderColor = "#3b82f6";
            e.target.style.transform = "translateX(5px)";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "rgba(255, 255, 255, 0.8)";
            e.target.style.borderColor = "rgba(0, 0, 0, 0.05)";
            e.target.style.transform = "translateX(0)";
          }}>
            📜 บริการของเรา
          </div>
        </a>

        
        <a href="/careers" onClick={closeMobileMenu} style={{ textDecoration: "none" }}>
          <div style={{
            color: "#1e293b",
            fontSize: "1.1rem",
            fontWeight: "500",
            padding: "15px 20px",
            borderRadius: "12px",
            border: "1px solid rgba(0, 0, 0, 0.05)",
            background: "rgba(255, 255, 255, 0.8)",
            transition: "all 0.3s ease",
            cursor: "pointer"
          }}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "rgba(59, 130, 246, 0.1)";
            e.target.style.borderColor = "#3b82f6";
            e.target.style.transform = "translateX(5px)";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "rgba(255, 255, 255, 0.8)";
            e.target.style.borderColor = "rgba(0, 0, 0, 0.05)";
            e.target.style.transform = "translateX(0)";
          }}>
            🎓 ฝึกงาน
          </div>
        </a>
        
        <a href="/home#contact" onClick={closeMobileMenu} style={{ textDecoration: "none" }}>
          <div style={{
            color: "#1e293b",
            fontSize: "1.1rem",
            fontWeight: "500",
            padding: "15px 20px",
            borderRadius: "12px",
            border: "1px solid rgba(0, 0, 0, 0.05)",
            background: "rgba(255, 255, 255, 0.8)",
            transition: "all 0.3s ease",
            cursor: "pointer"
          }}
          onMouseEnter={(e) => {
            e.target.style.backgroundColor = "rgba(59, 130, 246, 0.1)";
            e.target.style.borderColor = "#3b82f6";
            e.target.style.transform = "translateX(5px)";
          }}
          onMouseLeave={(e) => {
            e.target.style.backgroundColor = "rgba(255, 255, 255, 0.8)";
            e.target.style.borderColor = "rgba(0, 0, 0, 0.05)";
            e.target.style.transform = "translateX(0)";
          }}>
            📞 ติดต่อเรา
          </div>
        </a>
      </div>
    </div>
  </div>
  );
};

export default NavbarMain;
