import React, { useEffect, useMemo, useState } from 'react';
import { Navbar, Button, Dropdown, Spinner } from 'react-bootstrap';
import axios, { all } from 'axios';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'animate.css';
import { useParams, useNavigate } from 'react-router-dom';
import Sidebar from '../Components/Sidebar';
import './NavbarWithSidebar.css';
import { AiFillCode } from 'react-icons/ai';

// Add simple i18n for EN/TH driven by Sidebar's language button via localStorage/events
const translations = {
    th: {
        dashboardTitle: 'แดชบอร์ดการขาย',
        dashboardSubtitle: 'ติดตามสถานะเอกสารแบบเรียลไทม์',
        loading: 'กำลังโหลด...',
        user: 'ผู้ใช้งาน',
        selectCompany: 'เลือกบริษัท',
        noCompanies: 'ไม่มีบริษัท',
        allCompanies: 'บริษัททั้งหมด',
    },
    en: {
        dashboardTitle: 'Sales Dashboard',
        dashboardSubtitle: 'Track document status in real time',
        loading: 'Loading...',
        user: 'User',
        selectCompany: 'Select company',
        noCompanies: 'No companies',
<<<<<<< Updated upstream
        allCompanies: 'All Companies',
=======
        allCompanies: 'All Companies'
>>>>>>> Stashed changes
    },
};
const getInitialLang = () => {
    const raw =
        localStorage.getItem('language') ||
        localStorage.getItem('lang') ||
        localStorage.getItem('i18nextLng') ||
        'th';
    const v = String(raw).toLowerCase();
    if (v.startsWith('en')) return 'en';
    if (v.startsWith('th')) return 'th';
    return 'th';
};

function NavbarWithSidebar() {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [loadingUser, setLoadingUser] = useState(true);
    const [companies, setCompanies] = useState([]);
    const [loadingCompanies, setLoadingCompanies] = useState(true);
    const token = localStorage.getItem('token');
    const params = useParams();
    const companyId = params.companyId || params.id;
    const [currentCompany, setCurrentCompany] = useState(null);

    // Track selected language from Sidebar
    const [lang, setLang] = useState(getInitialLang());
    const t = (key) => (translations[lang] || translations.th)[key] || key;

    useEffect(() => {
        const onLanguageChange = () => setLang(getInitialLang());
        const onStorage = (e) => {
            if (e.key === 'language' || e.key === 'lang' || e.key === 'i18nextLng') onLanguageChange();
        };
        window.addEventListener('languageChange', onLanguageChange);
        window.addEventListener('app:languageChange', onLanguageChange);
        window.addEventListener('languageChanged', onLanguageChange); // extra compatibility
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener('languageChange', onLanguageChange);
            window.removeEventListener('app:languageChange', onLanguageChange);
            window.removeEventListener('languageChanged', onLanguageChange);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

    // Fetch user data
    useEffect(() => {
        const fetchUser = async () => {
            setLoadingUser(true);
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setUser(res.data);
            } catch (err) {
                setUser(null);
            } finally {
                setLoadingUser(false);
            }
        };
        fetchUser();
    }, [token]);

    useEffect(() => {
    if (companyId) {
        navigate(`/all/sme-dashboard`, { replace: true });
    }
}, [companyId, navigate]);

    // Fetch company data
    useEffect(() => {
        const fetchCompanies = async () => {
            setLoadingCompanies(true);
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setCompanies(res.data || []);
            } catch (err) {
                setCompanies([]);
            } finally {
                setLoadingCompanies(false);
            }
        };
        fetchCompanies();
    }, [token]);

    // Set current company name based on URL
    useEffect(() => {
        if (companyId && companies.length > 0) {
            const found = companies.find(c => String(c.id) === String(companyId));
            setCurrentCompany(found?.company_name || null);
        } else {
            setCurrentCompany(null);
        }
    }, [companyId, companies]);

    const userInitials = useMemo(() => {
        const name = user?.name || user?.full_name || user?.email || '';
        return name
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join('') || 'U';
    }, [user]);

    const userLabel = useMemo(() => {
        if (!user) return t('loading');
        return user?.name || user?.full_name || user?.email || t('user');
    }, [user, lang]);

    const userSecondary = useMemo(() => {
        if (!user) return '';
        if (user?.email && user?.email !== userLabel) {
            return user.email;
        }
        return user?.role || '';
    }, [user, userLabel]);

    const openSidebar = () => {
        const toggle = document.querySelector('.mobile-sidebar-toggle');
        if (toggle) {
            toggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        }
    };

    return (
        <>
            <Navbar expand="lg" className="navbar-with-sidebar shadow-sm">
    <div className="navbar-with-sidebar__left">
        <div className="navbar-with-sidebar__brand">
            <div className="navbar-with-sidebar__brand-icon">
                <i className="bi bi-bar-chart-line" />
            </div>
            <div>
                <div className="navbar-with-sidebar__brand-title">{t('dashboardTitle')}</div>
                <div className="navbar-with-sidebar__brand-subtitle">{t('dashboardSubtitle')}</div>
            </div>
        </div>
    </div>

    <div className="navbar-with-sidebar__right">
        <Dropdown className="navbar-with-sidebar__dropdown">
            <Dropdown.Toggle variant="light" id="company-dropdown" className="navbar-with-sidebar__toggle">
                <span className="me-2">🏢</span>
                {/* ถ้าไม่มี companyId หรือเป็น 'all' ให้แสดงคำว่า บริษัททั้งหมด */}
                <span>
                    {(!companyId || companyId === 'all') 
                        ? (t('allCompanies') || 'บริษัททั้งหมด') 
                        : (currentCompany || t('selectCompany'))}
                </span>
            </Dropdown.Toggle>
            <Dropdown.Menu className="navbar-with-sidebar__menu">
                {loadingCompanies ? (
                    <Dropdown.Item disabled>
                        <Spinner animation="border" size="sm" /> {t('loading')}
                    </Dropdown.Item>
                ) : (
                    <>
                        {/* ✅ 1. เพิ่มตัวเลือก บริษัททั้งหมด */}
                        <Dropdown.Item
                            active={!companyId || companyId === 'all'} // ตรวจสอบว่ากำลังเลือก All อยู่หรือไม่
                            onClick={() => navigate(`/all/sme-dashboard`)} // ⚠️ แก้ Path นี้ให้ตรงกับ Route ที่คุณใช้แสดงข้อมูลรวม
                        >
                            🏢 {t('allCompanies') || 'บริษัททั้งหมด'}
                        </Dropdown.Item>

                        {/* เส้นคั่นเพื่อความสวยงาม (ถ้ามีบริษัทให้เลือก) */}
                        {companies.length > 0 && <Dropdown.Divider />}

                        {/* ✅ 2. รายการบริษัทรายตัว (Logic เดิม) */}
                        {companies.length === 0 ? (
                            <Dropdown.Item disabled>{t('noCompanies')}</Dropdown.Item>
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
