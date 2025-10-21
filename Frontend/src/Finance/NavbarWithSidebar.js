import React, { useState, useEffect } from "react";
import { Navbar, Button, Dropdown, Spinner } from "react-bootstrap";
import axios from "axios";
import "bootstrap-icons/font/bootstrap-icons.css";
import "animate.css";
import { useParams, useNavigate } from "react-router-dom";
import Sidebar from "../Components/Sidebar";
import "./NavbarWithSidebar.css";

function NavbarWithSidebar() {
  const navigate = useNavigate();
  const [sidebarShow, setSidebarShow] = useState(false);
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const token = localStorage.getItem("token");
  const params = useParams();
  const companyId = params.companyId || params.id;
  const [currentCompany, setCurrentCompany] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      setLoadingUser(true);
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
      } catch (err) {
        setUser(null);
      } finally {
        setLoadingUser(false);
      }
    };
    if (token) {
      fetchUser();
    }
  }, [token]);

  useEffect(() => {
    const fetchCompanies = async () => {
      setLoadingCompanies(true);
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCompanies(res.data || []);
      } catch (err) {
        setCompanies([]);
      } finally {
        setLoadingCompanies(false);
      }
    };
    if (token) {
      fetchCompanies();
    }
  }, [token]);

  useEffect(() => {
    if (companyId && companies.length > 0) {
      const found = companies.find((c) => String(c.id) === String(companyId));
      setCurrentCompany(found?.company_name || null);
    } else {
      setCurrentCompany(null);
    }
  }, [companyId, companies]);

  const renderCompanyDropdown = () => (
    <Dropdown className="finance-navbar__selector">
      <Dropdown.Toggle variant="link" className="finance-navbar__selector-toggle">
        <span className="finance-navbar__selector-icon">🏢</span>
        <span>{currentCompany || "เลือกบริษัท"}</span>
      </Dropdown.Toggle>
      <Dropdown.Menu className="finance-navbar__selector-menu">
        {loadingCompanies ? (
          <Dropdown.Item disabled>
            <Spinner animation="border" size="sm" /> กำลังโหลด...
          </Dropdown.Item>
        ) : companies.length === 0 ? (
          <Dropdown.Item disabled>ไม่มีบริษัทในระบบ</Dropdown.Item>
        ) : (
          companies.map((company) => (
            <Dropdown.Item
              key={company.id}
              active={String(company.id) === String(companyId)}
              onClick={() => navigate(`/${company.id}/sme-dashboard`)}
            >
              <span className="finance-navbar__selector-option">🏢 {company.company_name}</span>
            </Dropdown.Item>
          ))
        )}
      </Dropdown.Menu>
    </Dropdown>
  );

  const renderUserBadge = () => {
    if (loadingUser) {
      return (
        <div className="finance-navbar__user-loading">
          <Spinner animation="border" size="sm" />
        </div>
      );
    }

    if (!user) {
      return <span className="finance-navbar__user-anon">ผู้ใช้งาน</span>;
    }

    return (
      <div className="finance-navbar__user">
        <span className="finance-navbar__user-avatar">{user.first_name?.[0] || user.name?.[0] || "👤"}</span>
        <div className="finance-navbar__user-details">
          <span className="finance-navbar__user-name">{user.name || `${user.first_name || ""} ${user.last_name || ""}`.trim()}</span>
          {user.email && <span className="finance-navbar__user-meta">{user.email}</span>}
        </div>
      </div>
    );
  };

  return (
    <>
      <Navbar expand="lg" className="finance-navbar shadow-sm" variant="dark">
        <div className="finance-navbar__container">
          <div className="finance-navbar__brand-group">
            <Button
              variant="link"
              className="finance-navbar__sidebar-toggle"
              onClick={() => setSidebarShow(true)}
              aria-label="เปิดเมนูนำทาง"
            >
              <i className="bi bi-list" />
            </Button>
            <Navbar.Brand
              href="#"
              className="finance-navbar__brand"
              onClick={(event) => {
                event.preventDefault();
                navigate("/");
              }}
            >
              <span className="finance-navbar__brand-icon">📊</span>
              <div className="finance-navbar__brand-text">
                <span className="finance-navbar__brand-title">ระบบจัดการ</span>
                <span className="finance-navbar__brand-subtitle">ภาพรวมธุรกิจของคุณ</span>
              </div>
            </Navbar.Brand>
          </div>

          <div className="finance-navbar__actions">
            {renderCompanyDropdown()}
            <div className="finance-navbar__divider" aria-hidden="true" />
            {renderUserBadge()}
          </div>
        </div>
      </Navbar>

      <Sidebar show={sidebarShow} onHide={() => setSidebarShow(false)} user={user} loadingUser={loadingUser} />
    </>
  );
}

export default NavbarWithSidebar;
