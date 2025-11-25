import React, { useEffect, useMemo, useState } from "react";
import { Navbar, Dropdown, Spinner } from "react-bootstrap";
import axios from "axios";
import "bootstrap-icons/font/bootstrap-icons.css";
import "animate.css";
import { useParams, useNavigate } from "react-router-dom";
import Sidebar from "../Components/Sidebar";
import "./NavbarWithSidebar.css";

// ... (Translations object เหมือนเดิม ไม่ต้องแก้) ...
const translations = {
  th: {
    dashboardTitle: "แดชบอร์ดการขาย",
    dashboardSubtitle: "ติดตามสถานะเอกสารแบบเรียลไทม์",
    loading: "กำลังโหลด...",
    user: "ผู้ใช้งาน",
    selectCompany: "เลือกบริษัท",
    noCompanies: "ไม่มีบริษัท",
    allCompanies: "บริษัททั้งหมด",
  },
  en: {
    dashboardTitle: "Sales Dashboard",
    dashboardSubtitle: "Track document status in real time",
    loading: "Loading...",
    user: "User",
    selectCompany: "Select company",
    noCompanies: "No companies",
    allCompanies: "All Companies",
  },
};

const getInitialLang = () => {
  const raw =
    localStorage.getItem("language") ||
    localStorage.getItem("lang") ||
    localStorage.getItem("i18nextLng") ||
    "th";
  const v = String(raw).toLowerCase();
  if (v.startsWith("en")) return "en";
  if (v.startsWith("th")) return "th";
  return "th";
};

function NavbarWithSidebar() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const token = localStorage.getItem("token");
  
  const params = useParams();

  // ✅ 1. Logic จัดการ companyId: 
  // ถ้าไม่มีค่า หรือค่าเป็น string คำว่า ":companyId" ให้บังคับเป็น "all"
  const rawId = params.companyId || params.id;
  const companyId = (!rawId || rawId === ':companyId') ? "all" : rawId;
  
  const [currentCompany, setCurrentCompany] = useState(null);
  const [lang, setLang] = useState(getInitialLang());
  const t = (key) => (translations[lang] || translations.th)[key] || key;

  // ... (Language effect เหมือนเดิม) ...
  useEffect(() => {
    const onLanguageChange = () => setLang(getInitialLang());
    const onStorage = (e) => {
      if (e.key === "language" || e.key === "lang" || e.key === "i18nextLng")
        onLanguageChange();
    };
    window.addEventListener("languageChange", onLanguageChange);
    window.addEventListener("language-changed", onLanguageChange);
    window.addEventListener("app:languageChange", onLanguageChange);
    window.addEventListener("languageChanged", onLanguageChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("languageChange", onLanguageChange);
      window.removeEventListener("language-changed", onLanguageChange);
      window.removeEventListener("app:languageChange", onLanguageChange);
      window.removeEventListener("languageChanged", onLanguageChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // ... (Fetch User เหมือนเดิม) ...
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
      } catch (err) {
        setUser(null);
      }
    };
    fetchUser();
  }, [token]);

  // ✅ 2. Redirect Logic: ถ้า URL เป็นค่าว่าง หรือเป็น ":companyId" ให้ดีดไป /all
  useEffect(() => {
    const currentParam = params.companyId || params.id;
    
    if (!currentParam || currentParam === ':companyId') {
      // ใช้ replace: true เพื่อไม่ให้กด Back แล้ววนกลับมาที่เดิม
      navigate(`/all/sme-dashboard`, { replace: true });
    }
  }, [params, navigate]);

  // ... (Fetch Companies เหมือนเดิม) ...
  useEffect(() => {
    const fetchCompanies = async () => {
      setLoadingCompanies(true);
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/sme_company`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        setCompanies(res.data || []);
      } catch (err) {
        setCompanies([]);
      } finally {
        setLoadingCompanies(false);
      }
    };
    fetchCompanies();
  }, [token]);

  // Set current company name
  useEffect(() => {
    // ถ้าเป็น all ไม่ต้องหาชื่อ
    if (companyId === "all") {
        setCurrentCompany(null);
        return;
    }

    if (companyId && companies.length > 0) {
      const found = companies.find((c) => String(c.id) === String(companyId));
      setCurrentCompany(found?.company_name || null);
    } else {
      setCurrentCompany(null);
    }
  }, [companyId, companies]);

  return (
    <>
      <Navbar expand="lg" className="navbar-with-sidebar shadow-sm">
        <div className="navbar-with-sidebar__left">
          <div className="navbar-with-sidebar__brand">
            <div className="navbar-with-sidebar__brand-icon">
              <i className="bi bi-bar-chart-line" />
            </div>
            <div>
              <div className="navbar-with-sidebar__brand-title">
                {t("dashboardTitle")}
              </div>
              <div className="navbar-with-sidebar__brand-subtitle">
                {t("dashboardSubtitle")}
              </div>
            </div>
          </div>
        </div>

        <div className="navbar-with-sidebar__right">
          <Dropdown className="navbar-with-sidebar__dropdown">
            <Dropdown.Toggle
              variant="light"
              id="company-dropdown"
              className="navbar-with-sidebar__toggle"
            >
              <span className="me-2">🏢</span>
              {/* ✅ 3. แสดงผล: ถ้า companyId เป็น all (รวมถึงเคส :companyId ที่ถูกแก้แล้ว) ให้โชว์ บริษัททั้งหมด */}
              <span style={{ fontWeight: "bold"}}>
                {companyId === "all"
                  ? t("allCompanies")
                  : currentCompany || t("selectCompany")}
              </span>
            </Dropdown.Toggle>

            <Dropdown.Menu className="navbar-with-sidebar__menu">
              {loadingCompanies ? (
                <Dropdown.Item disabled>
                  <Spinner animation="border" size="sm" /> {t("loading")}
                </Dropdown.Item>
              ) : (
                <>
                  <Dropdown.Item
                    active={companyId === "all"}
                    onClick={() => navigate(`/all/sme-dashboard`)}
                  >
                    🏢 {t("allCompanies")}
                  </Dropdown.Item>

                  {companies.length > 0 && <Dropdown.Divider />}

                  {companies.length === 0 ? (
                    <Dropdown.Item disabled>{t("noCompanies")}</Dropdown.Item>
                  ) : (
                    companies.map((company) => (
                      <Dropdown.Item
                        key={company.id}
                        active={String(company.id) === String(companyId)}
                        onClick={() => navigate(`/${company.id}/sme-dashboard`)}
                      >
                        🏢 {company.company_name}
                      </Dropdown.Item>
                    ))
                  )}
                </>
              )}
            </Dropdown.Menu>
          </Dropdown>
        </div>
      </Navbar>

      <Sidebar />
    </>
  );
}

export default NavbarWithSidebar;