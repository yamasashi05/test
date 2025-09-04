import React, { useState, useEffect } from 'react';
import { Navbar, Nav, Button, Dropdown, Spinner } from 'react-bootstrap';
import axios from 'axios';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'animate.css';
import { useParams, useNavigate } from 'react-router-dom';
import Sidebar from '../Components/Sidebar';

function NavbarWithSidebar() {
    const navigate = useNavigate();
    const [sidebarShow, setSidebarShow] = useState(false); // State to control sidebar visibility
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

    return (
        <>
            <Navbar bg="light" expand="lg" className="shadow-sm">
            
                {/* This button toggles the sidebar's visibility */}
                <Button variant="light" className="me-2" onClick={() => setSidebarShow(true)}>
                    
                </Button>

                <Navbar.Brand>ระบบจัดการ</Navbar.Brand>
                
                {/* Company Dropdown Selector */}
                <Dropdown className="ms-3">
                    <Dropdown.Toggle variant="light" id="company-dropdown">
                        🏢 {currentCompany || 'เลือกบริษัท'}
                    </Dropdown.Toggle>
                    <Dropdown.Menu>
                        {loadingCompanies ? (
                            <Dropdown.Item disabled><Spinner animation="border" size="sm" /></Dropdown.Item>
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

            </Navbar>

            {/* The Sidebar component itself, controlled by the Navbar's button */}
            <Sidebar show={sidebarShow} onHide={() => setSidebarShow(false)} />
        </>
    );

}

export default NavbarWithSidebar;
