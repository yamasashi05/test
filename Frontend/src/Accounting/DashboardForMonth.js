import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Table, Button, Form, Modal, Row, Col } from 'react-bootstrap';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import ReactPaginate from 'react-paginate';
import LineChat from '../Line/LineChat';
import Calendar from '../Components/Calendar';
import { io } from 'socket.io-client';
import TaxMonthly from './TaxMonthly';
// import Nightmode from './Nightmode'; // เส้นทางตามจริง

const MySwal = withReactContent(Swal);
const BASE_URL = `${process.env.REACT_APP_API_URL}`;
const socket = io(`${process.env.REACT_APP_API_URL}`);

export default function DashboardForMonth() {
    // Sync language with Sidebar toggle
    const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
    useEffect(() => {
        const onLangEvt = (e) => setLanguage(e?.detail || localStorage.getItem('language') || 'th');
        const onStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
        window.addEventListener('language-changed', onLangEvt);
        window.addEventListener('storage', onStorage);
        return () => {
            window.removeEventListener('language-changed', onLangEvt);
            window.removeEventListener('storage', onStorage);
        };
    }, []);

    const STR = useMemo(() => ({
        th: {
            title: 'ภาษีรายเดือน',
            subtitle: 'แดชบอร์ดเช็กลิสต์และสถานะการวางบิล',
        },
        en: {
            title: 'Monthly Dashboard',
            subtitle: 'Checklist dashboard and billing status',
        }
    }), []);
    const L = STR[language] || STR.th;

    return (
        <div className="container mt-4">
            <div className="mb-3">
                <h3 className="mb-1">{L.title}</h3>
                <div className="text-muted">{L.subtitle}</div>
            </div>
            {/* <Calendar companies={companies} fetchCompanies={fetchCompanies} /> */}
            {/* <h4 className="mb-3">📋 รายชื่อบริษัท</h4>

            <Row className="mb-3 g-2">
                <Col md={4}>
                    <Form.Control
                        type="text"
                        placeholder="🔍 ค้นหาบริษัทหรือเลขผู้เสียภาษี..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </Col>
                <Col md={4}>
                    <Form.Select value={paymentFilter} onChange={e => setPaymentFilter(e.target.value)}>
                        <option value="">ทั้งหมด (สถานะการชำระ)</option>
                        <option value="ชำระแล้ว">ชำระแล้ว</option>
                        <option value="ยังไม่ชำระ">ยังไม่ชำระ</option>
                    </Form.Select>
                </Col>
                <Col md={4}>
                    <Form.Select value={groupFilter} onChange={e => setGroupFilter(e.target.value)}>
                        <option value="">ทั้งหมด (กลุ่มบริษัท)</option>
                        {uniqueGroups.map(group => (
                            <option key={group} value={group}>{group}</option>
                        ))}
                    </Form.Select>
                </Col>
            </Row>

            <Button variant="success" onClick={() => setShowModal(true)}>➕ เพิ่มบริษัท</Button>

            <Table bordered hover responsive className="mt-3">
                <thead className="table-light">
                    <tr>
                        <th>#</th>
                        <th>ชื่อบริษัท</th>
                        <th>เลขประจำตัวผู้เสียภาษี</th>
                        <th>กลุ่มบริษัท</th>
                        <th>ตัวเลือก</th>
                    </tr>
                </thead>
                <tbody>
                    {currentCompanies.map((c, i) => (
                        <tr key={c.id} className={c.payment_status === 'ชำระแล้ว' ? 'table-success' : ''}>
                            <td>
                                <Button
                                    variant={c.payment_status === 'ชำระแล้ว' ? 'success' : 'outline-secondary'}
                                    size="sm"
                                    className="me-2"
                                    onClick={() => togglePaymentStatus(c)}
                                    title="เปลี่ยนสถานะการชำระเงิน"
                                >
                                    <i className="bi bi-currency-dollar"></i>
                                </Button>
                                {offset + i + 1}
                            </td>
                            <td>{c.company_name}</td>
                            <td>{c.tax_id}</td>
                            <td>{c.company_group || '-'}</td>
                            <td>
                                <Button size="sm" variant="outline-primary" onClick={() => handleEdit(c)}>✏️</Button>{' '}
                                <Button size="sm" variant="outline-danger" onClick={() => handleDelete(c.id)}>🗑</Button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </Table>

            <div className="d-flex justify-content-center">
                <ReactPaginate
                    previousLabel={'← ก่อนหน้า'}
                    nextLabel={'ถัดไป →'}
                    breakLabel={'...'}
                    pageCount={pageCount}
                    marginPagesDisplayed={2}
                    pageRangeDisplayed={3}
                    onPageChange={handlePageClick}
                    containerClassName={'pagination'}
                    pageClassName={'page-item'}
                    pageLinkClassName={'page-link'}
                    previousClassName={'page-item'}
                    previousLinkClassName={'page-link'}
                    nextClassName={'page-item'}
                    nextLinkClassName={'page-link'}
                    breakClassName={'page-item'}
                    breakLinkClassName={'page-link'}
                    activeClassName={'active'}
                    forcePage={currentPage}
                />
            </div>

            <Modal show={showModal} onHide={() => setShowModal(false)}>
                <Modal.Header closeButton>
                    <Modal.Title>{editingId ? '✏️ แก้ไขบริษัท' : '➕ เพิ่มบริษัท'}</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form.Group className="mb-3">
                        <Form.Label>ชื่อบริษัท</Form.Label>
                        <Form.Control
                            type="text"
                            value={form.company_name}
                            onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                            placeholder="ใส่ชื่อบริษัท"
                        />
                    </Form.Group>
                    <Form.Group className="mb-3">
                        <Form.Label>เลขประจำตัวผู้เสียภาษี</Form.Label>
                        <Form.Control
                            type="text"
                            value={form.tax_id}
                            onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
                            placeholder="ใส่เลขผู้เสียภาษี (ไม่บังคับ)"
                        />
                    </Form.Group>
                    <Form.Group>
                        <Form.Label>กลุ่มบริษัท</Form.Label>
                        <Form.Control
                            type="text"
                            value={form.company_group || ''}
                            onChange={(e) => setForm({ ...form, company_group: e.target.value })}
                            placeholder="ระบุกลุ่มบริษัท (ไม่บังคับ)"
                        />
                    </Form.Group>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" onClick={() => setShowModal(false)}>
                        ❌ ยกเลิก
                    </Button>
                    <Button variant="primary" onClick={handleSave}>
                        💾 บันทึก
                    </Button>
                </Modal.Footer>
            </Modal> */}

            <TaxMonthly />

            <LineChat />
        </div>
    );
}
