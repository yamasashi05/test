import React, { useState, useRef, useEffect } from 'react';
import { Navbar, Nav, Button, Dropdown, Spinner } from 'react-bootstrap';
import axios from 'axios';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'animate.css';
import { useParams, Link, useLocation } from 'react-router-dom';

function NavbarWithSidebar() {
    const [sidebarShow, setSidebarShow] = useState(false);
    const [user, setUser] = useState(null);
    const [loadingUser, setLoadingUser] = useState(true);
    const [companies, setCompanies] = useState([]);
    const [loadingCompanies, setLoadingCompanies] = useState(true);
    const sidebarRef = useRef(null);
    const [animationClass, setAnimationClass] = useState('');
    const token = localStorage.getItem('token');
    const [collapsed, setCollapsed] = useState(false);
    const params = useParams();
    const companyId = params.companyId || params.id;
    const [currentCompany, setCurrentCompany] = useState(null);
    const location = useLocation();
    const currentPath = location.pathname;
    const [collapsedSales, setCollapsedSales] = useState(true);

    // ดึงข้อมูลผู้ใช้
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

    // ดึงข้อมูลบริษัท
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

    // ตั้งชื่อบริษัทปัจจุบัน
    useEffect(() => {
        if (companyId && companies.length > 0) {
            const found = companies.find(c => String(c.id) === String(companyId));
            setCurrentCompany(found?.company_name || null);
        } else {
            setCurrentCompany(null);
        }
    }, [companyId, companies]);

    // ปิด sidebar เมื่อคลิกข้างนอก
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (sidebarRef.current && !sidebarRef.current.contains(event.target)) {
                setAnimationClass('animate__animated animate__fadeOutLeft');
                setTimeout(() => {
                    setSidebarShow(false);
                    setAnimationClass('');
                }, 300);
            }
        };
        if (sidebarShow) document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [sidebarShow]);

    return (
        <>
            <Navbar bg="light" expand="lg" fixed="top" className="shadow-sm px-3">
                <Button variant="light" className="me-2" onClick={() => {
                    setSidebarShow(true);
                    setAnimationClass('animate__animated animate__fadeInLeft');
                    setCollapsedSales(false);  // ⭐ เพิ่มบรรทัดนี้
                }}>
                    <i className="bi bi-list fs-4" style={{ cursor: 'pointer' }} />
                </Button>
                <Navbar.Brand>ระบบจัดการ</Navbar.Brand>
                <Nav className="ms-auto align-items-center">
                    <Dropdown className="me-3">
                        <Dropdown.Toggle variant="light">
                            👤 {loadingUser ? <Spinner animation="border" size="sm" /> : (user?.username || 'ผู้ใช้งาน')}
                        </Dropdown.Toggle>
                        <Dropdown.Menu>
                            <Dropdown.Item onClick={() => {
                                localStorage.removeItem('token');
                                window.location.href = '/login';
                            }}>
                                🚪 ออกจากระบบ
                            </Dropdown.Item>
                        </Dropdown.Menu>
                    </Dropdown>
                </Nav>
            </Navbar>

            {sidebarShow && (
                <>
                    <div
                        ref={sidebarRef}
                        className={`position-fixed top-0 start-0 h-100 bg-white shadow p-3 ${animationClass}`}
                        style={{ width: '260px', zIndex: 1040 }}
                    >
                        <div>
                            <div className="d-flex justify-content-between align-items-center">
                                <h6 className="text-muted mb-2">
                                    🏢 {currentCompany || 'บริษัท SME'}
                                </h6>
                                <i
                                    className={`bi ${collapsed ? 'bi-chevron-down' : 'bi-chevron-up'} cursor-pointer`}
                                    onClick={() => setCollapsed(!collapsed)}
                                    style={{ fontSize: '1.2rem' }}
                                    title={collapsed ? 'แสดงรายการ' : 'หุบรายการ'}
                                />
                            </div>
                            {!collapsed && (
                                <div className="animate__animated animate__fadeIn">
                                    {loadingCompanies ? (
                                        <Spinner animation="border" size="sm" />
                                    ) : companies.length === 0 ? (
                                        <p className="text-muted">ไม่มีบริษัท</p>
                                    ) : (
                                        <Nav className="flex-column">
                                            {companies.map((company) => (
                                                <Nav.Item key={company.id}>
                                                    <Link to={`/${company.id}/sme-dashboard`} className="nav-link">
                                                        🏢 {company.company_name}
                                                    </Link>
                                                </Nav.Item>
                                            ))}
                                        </Nav>
                                    )}
                                </div>
                            )}
                        </div>
                        <h5 className="mb-3">📂 เมนู</h5>
                        <Nav className="flex-column mb-3">
                            <Nav.Item>
                                <Link
                                    to="/dashboardsme"
                                    className={`nav-link ${currentPath === '/dashboardsme' ? 'active fw-bold text-primary' : ''}`}
                                >
                                    <i className="bi bi-house-door" /> หน้าหลัก
                                </Link>
                            </Nav.Item>
                            <Nav.Item>
                                <Link
                                    to="/logsviewer"
                                    className={`nav-link ${currentPath === '/logsviewer' ? 'active fw-bold text-primary' : ''}`}
                                >
                                    <i className="bi bi-clock-history" /> ดู Logs
                                </Link>
                            </Nav.Item>
                            <Nav.Item>
                                <Link
                                    to="/adminpage"
                                    className={`nav-link ${currentPath === '/adminpage' ? 'active fw-bold text-primary' : ''}`}
                                >
                                    <i className="bi bi-tools" /> Admin Page
                                </Link>
                            </Nav.Item>
                            <Nav.Item>
                                <Link
                                    to="/team-management"
                                    className={`nav-link ${currentPath === '/team-management' ? 'active fw-bold text-primary' : ''}`}
                                >
                                    <i className="bi bi-person-lines-fill" /> จัดการทีม
                                </Link>
                            </Nav.Item>
                        </Nav>
                        <Nav.Item>
                            <div className="d-flex justify-content-between align-items-center">
                                <span className="nav-link" style={{ cursor: 'default' }}>
                                    <i className="bi bi-cart4" /> ขาย
                                </span>
                                {/* ถ้าอยากโชว์ลูกศรค้างไว้ก็ได้ หรือลบออกเลย */}
                                {/* <i className="bi bi-chevron-up" style={{ fontSize: '1rem', opacity: 0.2 }} /> */}
                            </div>
                            {/* เมนู “ขาย” เปิดตลอด */}
                            <Nav className="flex-column ms-3 animate__animated animate__fadeIn">
                                <Nav.Item>
                                    <Link
                                        to={`/${companyId}/sales/quotations`}
                                        className={`nav-link ${currentPath.includes('/sales/quotations') ? 'active text-primary fw-bold' : ''}`}
                                    >
                                        📄 ใบเสนอราคา
                                    </Link>
                                </Nav.Item>
                                <Nav.Item>
                                    <Link
                                        to={`/${companyId}/sales/invoices`}
                                        className={`nav-link ${currentPath.includes('/sales/invoices') ? 'active text-primary fw-bold' : ''}`}
                                    >
                                        📦 ใบส่งของ/แจ้งหนี้
                                    </Link>
                                </Nav.Item>
                                <Nav.Item>
                                    <Link
                                        to={`/${companyId}/sales/receipts`}
                                        className={`nav-link ${currentPath.includes('/sales/receipts') ? 'active text-primary fw-bold' : ''}`}
                                    >
                                        🧾 ใบเสร็จรับเงิน
                                    </Link>
                                </Nav.Item>
                                <Nav.Item>
                                    <Link
                                        to={`/${companyId}/sales/credit-notes`}
                                        className={`nav-link ${currentPath.includes('/sales/credit-notes') ? 'active text-primary fw-bold' : ''}`}
                                    >
                                        🔁 ใบลดหนี้
                                    </Link>
                                </Nav.Item>
                                <Nav.Item>
                                    <Link
                                        to={`/${companyId}/sales/customers`}
                                        className={`nav-link ${currentPath.includes('/sales/customers') ? 'active text-primary fw-bold' : ''}`}
                                    >
                                        👥 ลูกค้า
                                    </Link>
                                </Nav.Item>
                            </Nav>
                        </Nav.Item>

                    </div>
                    {/* backdrop ปิด sidebar */}
                    <div
                        className="position-fixed top-0 start-0 w-100 h-100"
                        style={{ background: 'rgba(0,0,0,0.2)', zIndex: 1030 }}
                    // onClick={() => setSidebarShow(false)}
                    />
                </>
            )}
        </>
    );
}

export default NavbarWithSidebar;
