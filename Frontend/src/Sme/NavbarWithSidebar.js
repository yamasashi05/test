// import React, { useState } from 'react';
// import { Navbar, Container, Nav, Button } from 'react-bootstrap';
// import 'bootstrap-icons/font/bootstrap-icons.css';
// import 'animate.css';
// import './Sidebarsme.css'; // ใช้ custom CSS สำหรับ fade-in/out

// function NavbarWithSidebar({ user, onLogout, onLanguageToggle, language }) {
//   const [sidebarVisible, setSidebarVisible] = useState(false);

//   const toggleSidebarv2 = () => setSidebarVisible(!sidebarVisible);

//   return (
//     <>
//       {/* Navbar Top */}
//       <Navbar bg="light" className="shadow-sm px-3" expand="lg" fixed="top">
//         <Button variant="light" onClick={toggleSidebarv2} className="me-2">
//           <i className="bi bi-list fs-4" />
//         </Button>

//         <Navbar.Brand className="me-auto fw-bold">My Dashboard</Navbar.Brand>

//         <Nav className="ms-auto align-items-center">
//           <Nav.Item className="me-3">
//             <span className="text-muted">{user?.username || 'Guest'}</span>
//           </Nav.Item>
//           <Button variant="outline-secondary" size="sm" className="me-2" onClick={onLanguageToggle}>
//             🌐 {language === 'th' ? 'TH' : 'EN'}
//           </Button>
//           <Button variant="outline-danger" size="sm" onClick={onLogout}>
//             ออกจากระบบ
//           </Button>
//         </Nav>
//       </Navbar>

//       {/* Sidebar */}
//       <div
//         className={`sidebar ${sidebarVisible ? 'animate__animated animate__fadeInLeft' : 'animate__animated animate__fadeOutLeft'} ${sidebarVisible ? 'show' : 'hide'}`}
//         onAnimationEnd={() => {
//           if (!sidebarVisible) document.querySelector('.sidebar').classList.remove('show');
//         }}
//       >
//         <div className="sidebar-content p-3">
//           <h5 className="mb-3">เมนู</h5>
//           <ul className="list-unstyled">
//             <li><a href="/" className="text-decoration-none d-block py-1">🏠 หน้าหลัก</a></li>
//             <li><a href="/logs" className="text-decoration-none d-block py-1">📝 ดู Logs</a></li>
//             <li><a href="/adminpage" className="text-decoration-none d-block py-1">🧑‍💻 Admin Page</a></li>
//           </ul>
//           <hr />
//           <Button variant="outline-secondary" size="sm" onClick={toggleSidebarv2}>ปิดเมนู</Button>
//         </div>
//       </div>

//       {/* Spacer for fixed navbar */}
//       <div style={{ height: '56px' }} />
//     </>
//   );
// }

// export default NavbarWithSidebar;
