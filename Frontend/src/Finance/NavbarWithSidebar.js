import React, { useEffect, useMemo, useState } from "react";
import { Navbar, Dropdown, Spinner } from "react-bootstrap";
import axios from "axios";
import "bootstrap-icons/font/bootstrap-icons.css";
import "animate.css";
import { useParams, useNavigate } from "react-router-dom";
import Sidebar from "../Components/Sidebar";
import "./NavbarWithSidebar.css";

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
  return "th";
};

// ✅ กันหลายรูปแบบ response: res.data.data / res.data / []
const pickArray = (res) => {
  const a = res?.data?.data ?? res?.data ?? res;
  return Array.isArray(a) ? a : [];
};

// ✅ normalize ให้ companyId เป็น "all" หรือ id จริงเท่านั้น
const normalizeCompanyId = (raw) => {
  const v = String(raw ?? "").trim();
  if (!v || v === ":companyId" || v === "undefined" || v === "null") return "all";
  return v;
};

function NavbarWithSidebar() {
  const navigate = useNavigate();
  const params = useParams();
  const token = localStorage.getItem("token");

  const [user, setUser] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [loadingCompanies, setLoadingCompanies] = useState(true);

  const [lang, setLang] = useState(getInitialLang());
  const t = (key) => (translations[lang] || translations.th)[key] || key;

  // ✅ ตัวจริงที่ใช้ทั้งไฟล์
  const rawCompanyId = params.companyId ?? params.id; // fallback เฉย ๆ
  const companyId = useMemo(() => normalizeCompanyId(rawCompanyId), [rawCompanyId]);

  const [currentCompany, setCurrentCompany] = useState(null);

  // language listeners
  useEffect(() => {
    const onLanguageChange = () => setLang(getInitialLang());
    const onStorage = (e) => {
      if (e.key === "language" || e.key === "lang" || e.key === "i18nextLng") onLanguageChange();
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

  // fetch user
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser(res.data);
      } catch {
        setUser(null);
      }
    };
    if (token) fetchUser();
  }, [token]);

  // ✅ redirect ถ้า param แปลก (เช่น :companyId) ให้ไป all
  useEffect(() => {
    const raw = params.companyId ?? params.id;
    const normalized = normalizeCompanyId(raw);

    // ถ้า normalize แล้วกลายเป็น all แต่ raw ไม่ใช่ all จริง -> แปลว่า URL เพี้ยน
    if (normalized === "all" && String(raw ?? "") !== "all") {
      navigate(`/all/sme-dashboard`, { replace: true });
    }
  }, [params.companyId, params.id, navigate]);

  // fetch companies
  useEffect(() => {
    const fetchCompanies = async () => {
      setLoadingCompanies(true);
      try {
        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCompanies(pickArray(res));
      } catch {
        setCompanies([]);
      } finally {
        setLoadingCompanies(false);
      }
    };
    if (token) fetchCompanies();
  }, [token]);

  // set current company name
  useEffect(() => {
    if (companyId === "all") {
      setCurrentCompany(null);
      return;
    }
    if (companies.length > 0) {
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
              <div className="navbar-with-sidebar__brand-title">{t("dashboardTitle")}</div>
              <div className="navbar-with-sidebar__brand-subtitle">{t("dashboardSubtitle")}</div>
            </div>
          </div>
        </div>

        <div className="navbar-with-sidebar__right">
          <Dropdown className="navbar-with-sidebar__dropdown">
            <Dropdown.Toggle variant="light" id="company-dropdown" className="navbar-with-sidebar__toggle">
              <span className="me-2">🏢</span>
              <span style={{ fontWeight: "bold" }}>
                {companyId === "all" ? t("allCompanies") : currentCompany || t("selectCompany")}
              </span>
            </Dropdown.Toggle>

            <Dropdown.Menu className="navbar-with-sidebar__menu">
              {loadingCompanies ? (
                <Dropdown.Item disabled>
                  <Spinner animation="border" size="sm" /> {t("loading")}
                </Dropdown.Item>
              ) : (
                <>
                  <Dropdown.Item active={companyId === "all"} onClick={() => navigate(`/all/sme-dashboard`)}>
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
