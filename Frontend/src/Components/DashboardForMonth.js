import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Table, Button, Form, Modal, Row, Col } from 'react-bootstrap';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import ReactPaginate from 'react-paginate';
import Sidebar from './Sidebar';
import LineChat from './LineChat';
import Calendar from './Calendar';
import { io } from 'socket.io-client';
import TaxMonthly from './TaxMonthly';
// import Nightmode from './Nightmode'; // เส้นทางตามจริง

const MySwal = withReactContent(Swal);
const BASE_URL = `${process.env.REACT_APP_API_URL}`;
const socket = io(`${process.env.REACT_APP_API_URL}`);

export default function DashboardForMonth() {
    const [companies, setCompanies] = useState([]);
    const [form, setForm] = useState({ company_name: '', tax_id: '', company_group: '' });
    const [editingId, setEditingId] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [paymentFilter, setPaymentFilter] = useState('');
    const [groupFilter, setGroupFilter] = useState('');
    const [currentPage, setCurrentPage] = useState(0);
    const itemsPerPage = 10;

    const token = localStorage.getItem('token');
    function handleAxiosError(err) {
        if (err.response && (err.response.status === 401 || err.response.status === 403)) {
            MySwal.fire({
                icon: 'error',
                title: 'หมดสิทธิ์เข้าถึงหรือ Token หมดอายุ',
                text: 'กรุณา Login ใหม่ หรือขอสิทธิ์จากผู้ดูแลระบบ',
                confirmButtonText: 'เข้าสู่ระบบ',
            }).then(() => {
                // ตัวอย่าง: redirect ไปหน้า login หรือลบ token ทิ้ง
                localStorage.removeItem('token');
                window.location.href = '/login'; // หรือ path ที่คุณใช้
            });
        } else {
            MySwal.fire('❌ เกิดข้อผิดพลาด', err.message, 'error');
        }
    }

    const fetchCompanies = async () => {
        try {
            const res = await axios.get(`${BASE_URL}/api/companies`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            setCompanies(res.data);
        } catch (err) {
             handleAxiosError(err);
        }
    };

    useEffect(() => {
        fetchCompanies();
        socket.on('company-updated', fetchCompanies);
        return () => socket.off('company-updated');
    }, []);

    const handleSave = async () => {
        try {
            if (editingId) {
                await axios.put(`${BASE_URL}/api/companies/${editingId}`, form, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                MySwal.fire('✅ อัปเดตสำเร็จ', '', 'success');
            } else {
                await axios.post(`${BASE_URL}/api/companies`, form, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                MySwal.fire('✅ เพิ่มบริษัทใหม่เรียบร้อย', '', 'success');
            }
            setShowModal(false);
            setForm({ company_name: '', tax_id: '', company_group: '' });
            setEditingId(null);
            fetchCompanies();
        } catch (err) {
            MySwal.fire('❌ เกิดข้อผิดพลาด', err.message, 'error');
        }
    };

    const handleEdit = (company) => {
        setForm({ company_name: company.company_name, tax_id: company.tax_id, company_group: company.company_group });
        setEditingId(company.id);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        const result = await MySwal.fire({
            title: '⚠️ ยืนยันการลบ?',
            text: 'การลบนี้ไม่สามารถย้อนกลับได้',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'ลบ',
        });

        if (result.isConfirmed) {
            try {
                await axios.delete(`${BASE_URL}/api/companies/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                MySwal.fire('🗑 ลบแล้ว', '', 'success');
                fetchCompanies();
            } catch (err) {
                MySwal.fire('❌ ลบไม่สำเร็จ', err.message, 'error');
            }
        }
    };

    const togglePaymentStatus = async (company) => {
        const isPaid = company.payment_status === 'ชำระแล้ว';
        const nextStatus = isPaid ? 'ยังไม่ชำระ' : 'ชำระแล้ว';

        const result = await MySwal.fire({
            title: `💰 ยืนยันการเปลี่ยนสถานะ?`,
            text: `คุณต้องการเปลี่ยนสถานะเป็น "${nextStatus}" ใช่หรือไม่?`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'ใช่, เปลี่ยนเลย',
            cancelButtonText: 'ยกเลิก',
        });

        if (result.isConfirmed) {
            try {
                await axios.put(`${BASE_URL}/api/companies/${company.id}`, {
                    ...company,
                    payment_status: nextStatus,
                }, {
                    headers: { Authorization: `Bearer ${token}` },
                });

                MySwal.fire(`✅ เปลี่ยนสถานะเป็น "${nextStatus}" แล้ว`, '', 'success');
                fetchCompanies();
            } catch (err) {
                MySwal.fire('❌ ไม่สามารถอัปเดตสถานะได้', '', 'error');
            }
        }
    };

    const filteredCompanies = companies.filter(c =>
        (c.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (c.tax_id || '').toLowerCase().includes(searchTerm.toLowerCase())) &&
        (paymentFilter ? c.payment_status === paymentFilter : true) &&
        (groupFilter ? c.company_group === groupFilter : true)
    );

    const uniqueGroups = [...new Set(companies.map(c => c.company_group).filter(Boolean))];
    const pageCount = Math.ceil(filteredCompanies.length / itemsPerPage);
    const offset = currentPage * itemsPerPage;
    const currentCompanies = filteredCompanies.slice(offset, offset + itemsPerPage);

    const handlePageClick = ({ selected }) => {
        setCurrentPage(selected);
    };

    return (
        <div className="container mt-4">
            {/* <Calendar companies={companies} fetchCompanies={fetchCompanies} /> */}
            <Sidebar />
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
