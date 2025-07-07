import React, { useState, useRef, useEffect } from 'react';
import { Navbar, Nav, Button, Dropdown, Spinner } from 'react-bootstrap';
import axios from 'axios';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'animate.css';
import { useParams, Link, useLocation } from 'react-router-dom'; // ✅ เพิ่ม

function NavbarWithSidebar() {
    const [sidebarShow, setSidebarShow] = useState(false);
    const [user, setUser] = useState({ username: 'User' });
    const [companies, setCompanies] = useState([]);
    const [loadingCompanies, setLoadingCompanies] = useState(true);
    const sidebarRef = useRef(null);
    const [animationClass, setAnimationClass] = useState('');
    const token = localStorage.getItem('token');
    const [collapsed, setCollapsed] = useState(false);
    const { id } = useParams(); // ✅ ดึง ID จาก URL
    const [currentCompany, setCurrentCompany] = useState(null); // ✅ ชื่อบริษัทที่ดูอยู่
    const location = useLocation(); // ใช้ path ปัจจุบัน
    const currentPath = location.pathname;
    const [collapsedSales, setCollapsedSales] = useState(true);

    // ดึงข้อมูลผู้ใช้
    useEffect(() => {
        const fetchUser = async () => {
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setUser(res.data);
            } catch (err) {
                console.error('ไม่สามารถโหลดข้อมูลผู้ใช้:', err);
            }
        };
        fetchUser();
    }, [token]);
    useEffect(() => {
        if (id && companies.length > 0) {
            const found = companies.find(c => String(c.id) === id);
            setCurrentCompany(found?.company_name || null);
        }
    }, [id, companies]);

    // ดึงข้อมูลบริษัท
    useEffect(() => {
        const fetchCompanies = async () => {
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                setCompanies(res.data || []);
            } catch (err) {
                console.error('โหลด sme_company ไม่ได้:', err);
            } finally {
                setLoadingCompanies(false);
            }
        };
        fetchCompanies();
    }, [token]);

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
                }}>
                    <i className="bi bi-list fs-4" style={{ cursor: 'pointer' }} />
                </Button>
                <Navbar.Brand>ระบบจัดการ</Navbar.Brand>
                <Nav className="ms-auto align-items-center">
                    <Dropdown className="me-3">
                        <Dropdown.Toggle variant="light">
                            👤 {user?.username || 'ผู้ใช้งาน'}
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
                                <span
                                    className="nav-link"
                                    style={{ cursor: 'pointer' }}
                                    onClick={() => setCollapsedSales(!collapsedSales)}
                                >
                                    <i className="bi bi-cart4" /> ขาย
                                </span>
                                <i
                                    className={`bi ${collapsedSales ? 'bi-chevron-down' : 'bi-chevron-up'} cursor-pointer`}
                                    onClick={() => setCollapsedSales(!collapsedSales)}
                                    style={{ fontSize: '1rem' }}
                                />
                            </div>

                            {!collapsedSales && (
                                <Nav className="flex-column ms-3 animate__animated animate__fadeIn">
                                    <Nav.Item>
                                        <Link
                                            to={`/${id}/sales/quotations`}
                                            className={`nav-link ${currentPath.includes('/sales/quotations') ? 'active text-primary fw-bold' : ''}`}
                                        >
                                            📄 ใบเสนอราคา
                                        </Link>
                                    </Nav.Item>
                                    <Nav.Item>
                                        <Link
                                            to={`/${id}/sales/invoices`}
                                            className={`nav-link ${currentPath.includes('/sales/invoices') ? 'active text-primary fw-bold' : ''}`}
                                        >
                                            📦 ใบส่งของ/แจ้งหนี้
                                        </Link>
                                    </Nav.Item>
                                    <Nav.Item>
                                        <Link
                                            to={`/${id}/sales/receipts`}
                                            className={`nav-link ${currentPath.includes('/sales/receipts') ? 'active text-primary fw-bold' : ''}`}
                                        >
                                            🧾 ใบเสร็จรับเงิน
                                        </Link>
                                    </Nav.Item>
                                    <Nav.Item>
                                        <Link
                                            to={`/${id}/sales/credit-notes`}
                                            className={`nav-link ${currentPath.includes('/sales/credit-notes') ? 'active text-primary fw-bold' : ''}`}
                                        >
                                            🔁 ใบลดหนี้
                                        </Link>
                                    </Nav.Item>
                                    <Nav.Item>
                                        <Link
                                            to={`/${id}/sales/customers`}
                                            className={`nav-link ${currentPath.includes('/sales/customers') ? 'active text-primary fw-bold' : ''}`}
                                        >
                                            👥 ลูกค้า
                                        </Link>
                                    </Nav.Item>
                                </Nav>
                            )}
                        </Nav.Item>




                    </div>

                    <div
                        className="position-fixed top-0 start-0 w-100 h-100"
                        style={{ background: 'rgba(0,0,0,0.2)', zIndex: 1030 }}
                    />
                </>
            )}
        </>
    );
}

export default NavbarWithSidebar;
