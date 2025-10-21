import React, { useEffect, useMemo, useState } from 'react';
import { Navbar, Button, Dropdown, Spinner } from 'react-bootstrap';
import axios from 'axios';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'animate.css';
import { useParams, useNavigate } from 'react-router-dom';
import Sidebar from '../Components/Sidebar';
import './NavbarWithSidebar.css';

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
        if (!user) return 'กำลังโหลด...';
        return user?.name || user?.full_name || user?.email || 'ผู้ใช้งาน';
    }, [user]);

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
                    <Button
                        variant="outline-primary"
                        className="navbar-with-sidebar__sidebar-btn d-lg-none"
                        onClick={openSidebar}
                    >
                        <i className="bi bi-list" />
                    </Button>
                    <div className="navbar-with-sidebar__brand">
                        <div className="navbar-with-sidebar__brand-icon">
                            <i className="bi bi-bar-chart-line" />
                        </div>
                        <div>
                            <div className="navbar-with-sidebar__brand-title">แดชบอร์ดการขาย</div>
                            <div className="navbar-with-sidebar__brand-subtitle">ติดตามสถานะเอกสารแบบเรียลไทม์</div>
                        </div>
                    </div>
                </div>

                <div className="navbar-with-sidebar__right">
                    <Dropdown className="navbar-with-sidebar__dropdown">
                        <Dropdown.Toggle variant="light" id="company-dropdown" className="navbar-with-sidebar__toggle">
                            <span className="me-2">🏢</span>
                            <span>{currentCompany || 'เลือกบริษัท'}</span>
                        </Dropdown.Toggle>
                        <Dropdown.Menu className="navbar-with-sidebar__menu">
                            {loadingCompanies ? (
                                <Dropdown.Item disabled>
                                    <Spinner animation="border" size="sm" /> กำลังโหลด...
                                </Dropdown.Item>
                            ) : companies.length === 0 ? (
                                <Dropdown.Item disabled>ไม่มีบริษัท</Dropdown.Item>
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
                        </Dropdown.Menu>
                    </Dropdown>

                    <Button
                        variant="primary"
                        className="navbar-with-sidebar__quick-action"
                        onClick={() => {
                            const targetCompanyId = companyId || companies[0]?.id;
                            if (targetCompanyId) {
                                navigate(`/${targetCompanyId}/sales/quotations`);
                            } else {
                                navigate('/my-timesheet');
                            }
                        }}
                    >
                        <i className="bi bi-plus-circle me-2" />สร้างเอกสาร
                    </Button>

                    <Dropdown align="end" className="navbar-with-sidebar__user">
                        <Dropdown.Toggle
                            variant="light"
                            className="navbar-with-sidebar__user-toggle"
                            id="user-dropdown"
                        >
                            {loadingUser ? (
                                <Spinner animation="border" size="sm" />
                            ) : (
                                <>
                                    <span className="navbar-with-sidebar__avatar">{userInitials}</span>
                                    <span className="navbar-with-sidebar__user-info">
                                        <span className="navbar-with-sidebar__user-name">{userLabel}</span>
                                        {userSecondary && (
                                            <span className="navbar-with-sidebar__user-sub">{userSecondary}</span>
                                        )}
                                    </span>
                                </>
                            )}
                        </Dropdown.Toggle>
                        <Dropdown.Menu align="end">
                            <Dropdown.Header>{userLabel}</Dropdown.Header>
                            {userSecondary && <Dropdown.Item disabled>{userSecondary}</Dropdown.Item>}
                            <Dropdown.Divider />
                            <Dropdown.Item onClick={() => navigate('/settings')}>ไปยังการตั้งค่า</Dropdown.Item>
                            <Dropdown.Item onClick={() => navigate('/logout')}>ออกจากระบบ</Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown>
                </div>
            </Navbar>

            <Sidebar />
        </>
    );

}

export default NavbarWithSidebar;
