// ✅ RecieptPage.js (Frontend React) with Optimistic Update for socket.io

import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Table, Container, Row, Col, Form, Button, Pagination, Spinner } from 'react-bootstrap';
import Swal from 'sweetalert2';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import QuotationSidebar from './QuotationSidebar';
import NavbarWithSidebar from '../../Sme/NavbarWithSidebar';
import QuotationChart from './QuotationChart';
import ExportModal from './ExportModal';
import socket from '../../socket';
import { motion } from 'framer-motion';

function RecieptPage() {
    const { companyId } = useParams();
    const token = localStorage.getItem('token');

    const [user, setUser] = useState(null);
    const [quotations, setQuotations] = useState([]);
    const [filtered, setFiltered] = useState([]);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const rowsPerPage = 10;
    const [showSidebar, setShowSidebar] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const team_id = user?.team_id || '';
    const [mode, setMode] = useState('iv-create'); // 👈 สร้าง state สำหรับ mode
    const [company, setCompany] = useState({});

    useEffect(() => {
        if (!token) {
            Swal.fire('หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', 'warning').then(() => {
                window.location.href = '/login';
            });
        }
    }, []);

    useEffect(() => {
        socket.on('connect', () => console.log('📡 Connected'));
        socket.on('disconnect', () => console.log('⚠️ Disconnected'));
        socket.io.on('reconnect', () => console.log('📡 Reconnected'));
        return () => {
            socket.off('connect');
            socket.off('disconnect');
            socket.io.off('reconnect');
        };
    }, []);

    useEffect(() => {
        if (!companyId) return;
        axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${companyId}`, {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then(res => {
                console.log("Fetched company", res.data);
                setCompany(res.data || {});
            })
            .catch(() => setCompany({}));
    }, [companyId, token]);


    useEffect(() => {
        const fetchUser = async () => {
            try {
                const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                setUser(res.data);
            } catch (err) {
                console.error(err);
            }
        };
        if (token) fetchUser();
    }, [token]);

    const fetchQuotations = async () => {
        if (!user?.team_id || !companyId) return;
        setLoading(true);
        try {
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations`, {
                params: { team_id: user.team_id, company_id: companyId, limit: 100 },
                headers: { Authorization: `Bearer ${token}` },
            });
            setQuotations(res.data?.data || []);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (user && companyId) fetchQuotations();
    }, [user, companyId]);

    useEffect(() => {
        let data = [...quotations];
        if (search) data = data.filter((q) => q.customer_name?.toLowerCase().includes(search.toLowerCase()));
        if (statusFilter) data = data.filter((q) => q.status === statusFilter);
        if (startDate) data = data.filter((q) => new Date(q.quotation_date) >= new Date(startDate));
        if (endDate) data = data.filter((q) => new Date(q.quotation_date) <= new Date(endDate));
        setFiltered(data);
        setCurrentPage(1);
    }, [search, statusFilter, startDate, endDate, quotations]);

    const handleToggleStatus = async (id, currentStatus) => {
        const newStatus = currentStatus === 'approved' ? 'draft' : 'approved';
        const statusText = newStatus === 'approved' ? 'อนุมัติ (Approve)' : 'กลับเป็นฉบับร่าง (Draft)';

        const result = await Swal.fire({
            title: 'ยืนยันการเปลี่ยนสถานะ?',
            text: `คุณต้องการเปลี่ยนสถานะเป็น "${statusText}" หรือไม่`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'ใช่, เปลี่ยนสถานะ',
            cancelButtonText: 'ยกเลิก',
        });

        if (!result.isConfirmed) return;

        try {
            const res = await axios.put(
                `${process.env.REACT_APP_API_URL}/api/quotations/${id}/status`,
                { status: newStatus },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const { invoice_ref } = res.data;

            toast.success(`สถานะใบเสนอราคาถูกเปลี่ยนเป็น ${newStatus}`);

            // ✅ อัปเดตสถานะ + เลขใบแจ้งหนี้ใน frontend
            setQuotations((prev) =>
                prev.map((q) =>
                    q.id === id ? { ...q, status: newStatus, invoice_ref: invoice_ref || q.invoice_ref } : q
                )
            );

            socket.emit('quotationStatusUpdated', { id, newStatus });

        } catch (err) {
            toast.error('อัปเดตสถานะล้มเหลว');
        }
    };


    // useEffect(() => {
    //   socket.on('quotationStatusUpdated', ({ id, newStatus }) => {
    //     setQuotations((prev) =>
    //       prev.map((q) => (q.id === id ? { ...q, status: newStatus } : q))
    //     );
    //   });
    //   return () => socket.off('quotationStatusUpdated');
    // }, []);

    useEffect(() => {
        socket.on('invoiceCreated', (data) => {
            toast.success(`📄 เพิ่มใบเสนอราคาสำเร็จ: ${data.invoice_ref}`);
            setQuotations((prev) => [data, ...prev]);
        });

        socket.on('quotationUpdated', ({ id, ...rest }) => {
            toast(`✏️ แก้ไขใบเสนอราคาสำเร็จ (ID: ${id})`);
            setQuotations((prev) => prev.map((q) => (q.id === id ? { ...q, ...rest } : q)));
        });

        socket.on('quotationStatusUpdated', ({ id, newStatus, invoice_ref }) => {
            setQuotations((prev) =>
                prev.map((q) =>
                    q.id === id ? { ...q, status: newStatus, invoice_ref } : q
                )
            );
        });

        socket.on('quotationDeleted', ({ id }) => {
            toast(`🗑️ ลบใบเสนอราคาสำเร็จ (ID: ${id})`);
            setQuotations((prev) => prev.filter((q) => q.id !== id));
        });

        return () => {
            socket.off('quotationStatusUpdated');
            socket.off('invoiceCreated');
            socket.off('quotationUpdated');
            socket.off('quotationDeleted');
        };
    }, [team_id, companyId]); // ✅ รอ team_id/company_id พร้อมก่อนค่อย bind socket 

    const pageCount = Math.ceil(filtered.length / rowsPerPage);
    const displayed = filtered.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

    return (
        <>
            <NavbarWithSidebar />
            <Container fluid className="mt-4">
                <Row className="mb-3">
                    <QuotationChart team_id={team_id} company_id={companyId} />
                    <Col><Form.Control type="text" placeholder="ค้นหาลูกค้า" value={search} onChange={(e) => setSearch(e.target.value)} /></Col>
                    <Col><Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                        <option value="">-- ทุกสถานะ --</option>
                        <option value="draft">Draft</option>
                        <option value="sent">Sent</option>
                        <option value="approved">Approved</option>
                        <option value="cancelled">Cancelled</option>
                    </Form.Select></Col>
                    <Col><Form.Control type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></Col>
                    <Col><Form.Control type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Col>
                    <Col className="text-end">
                        <Button variant="secondary" onClick={() => fetchQuotations()}>🔄 Refresh</Button>
                        <Button
                            className="ms-2"
                            variant="primary"
                            onClick={() => {
                                setEditData(null);
                                setMode('iv-create'); // 👈 ต้องกำหนด mode
                                setShowSidebar(true);
                            }}
                        >
                            ➕ สร้าง
                        </Button>


                        <QuotationSidebar
                            show={showSidebar}
                            onHide={() => {
                                setShowSidebar(false);
                                setEditData(null);
                                setMode('iv-create'); // 👈 reset เป็นโหมดสร้างเมื่อปิด
                            }}
                            mode={mode} // ✅ ใช้ mode ที่มาจาก state
                            quotationData={editData || {}} // ✅ ป้องกัน null
                            companyId={companyId}
                            teamId={user?.team_id}
                        />


                        <Button variant="success" disabled={selectedIds.length === 0} onClick={() => setShowModal(true)}>📤 Export ที่เลือก</Button>
                        <ExportModal show={showModal} onClose={() => setShowModal(false)} quotationIds={selectedIds} />
                    </Col>
                </Row>

                {loading ? <Spinner animation="border" /> : (
                    <Table striped bordered hover>
                        <thead>
                            <tr>
                                <th>
                                    <Form.Check
                                        type="checkbox"
                                        onChange={(e) =>
                                            setSelectedIds(e.target.checked ? filtered.map((q) => q.id) : [])
                                        }
                                    />
                                </th>
                                <th>อัปเดตสถานะ</th>
                                <th>ใบเสร็จรับเงิน</th>
                                <th>สถานะ</th>
                                <th>วันที่</th>
                                <th>ใบแจ้งหนี้</th>
                                <th>ชื่อลูกค้า</th>
                                <th>รายละเอียดการชำระเงิน</th>
                                <th>สินค้า</th>
                                <th>ยอดเงินรวม</th>
                                <th>ยอดสุทธิ</th>
                            </tr>
                        </thead>
                        <tbody>
                            {displayed.map((q) => (
                                <tr key={q.id}>
                                    <td>
                                        <Form.Check
                                            checked={selectedIds.includes(q.id)}
                                            onChange={(e) =>
                                                setSelectedIds((prev) =>
                                                    e.target.checked
                                                        ? [...prev, q.id]
                                                        : prev.filter((id) => id !== q.id)
                                                )
                                            }
                                        />
                                    </td>
                                    <td>
                                        <Button
                                            size="sm"
                                            variant={q.status === 'approved' ? 'warning' : 'success'}
                                            onClick={() => handleToggleStatus(q.id, q.status)}
                                        >
                                            {q.status === 'approved' ? '↩ Draft' : '✅ Approve'}
                                        </Button>
                                    </td>
                                    <td>
                                        {q.receipt_ref ? (
                                            <span
                                                style={{ color: 'blue', textDecoration: 'underline', cursor: 'pointer' }}
                                                onClick={async () => {
                                                    try {
                                                        const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`, {
                                                            headers: { Authorization: `Bearer ${token}` },
                                                        });
                                                        setEditData(res.data);
                                                        setMode('re-edit');
                                                        setShowSidebar(true);
                                                    } catch (err) {
                                                        console.error(err);
                                                        Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถโหลดข้อมูลใบเสร็จได้', 'error');
                                                    }
                                                }}
                                            >
                                                {q.receipt_ref}
                                            </span>
                                        ) : (
                                            <span className="text-secondary"><i className="bi bi-clock"></i> ยังไม่มีใบเสร็จ</span>
                                        )}
                                    </td>
                                    <td>
                                        <span className={`badge bg-${q.status === 'approved' ? 'success' : 'secondary'}`}>
                                            {q.status}
                                        </span>
                                    </td>
                                    <td>{new Date(q.invoice_date).toLocaleDateString('th-TH')}</td>
                                    <td>
                                        <span
                                            style={{ color: 'blue', textDecoration: 'underline', cursor: 'pointer' }}
                                            onClick={async () => {
                                                try {
                                                    const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/quotations/${q.id}`, {
                                                        headers: { Authorization: `Bearer ${token}` },
                                                    });
                                                    setEditData(res.data);
                                                    setMode('iv-edit');
                                                    setShowSidebar(true);
                                                } catch (err) {
                                                    console.error(err);
                                                    Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถโหลดข้อมูลใบแจ้งหนี้ได้', 'error');
                                                }
                                            }}
                                        >
                                            {q.invoice_ref}
                                        </span>
                                    </td>
                                    <td>{q.customer_name}</td>
                                    <td>{q.payment_method || '-'}</td> {/* รายละเอียดการชำระเงิน */}
                                    <td>{q.description}</td>
                                    <td>{parseFloat(q.total || 0).toLocaleString()}</td>
                                    <td>{parseFloat(q.subtotal || 0).toLocaleString()}</td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                )}



                <Pagination>{Array.from({ length: pageCount }, (_, i) => (
                    <Pagination.Item key={i + 1} active={i + 1 === currentPage} onClick={() => setCurrentPage(i + 1)}>
                        {i + 1}
                    </Pagination.Item>
                ))}</Pagination>
                {showSidebar && (
                    <motion.div initial={{ opacity: 0, x: 100 }} animate={{ opacity: 1, x: 0 }}>

                        <QuotationSidebar
                            show={showSidebar}
                            onHide={() => {
                                setShowSidebar(false);
                                setEditData(null);
                            }}
                            mode={mode} // 👈 เพิ่มตรงนี้
                            quotationData={editData || {}} // ✅ ป้องกัน null
                            companyId={companyId}
                            teamId={user?.team_id}
                            company={company}

                        />

                    </motion.div>
                )}


            </Container>
        </>
    );
}

export default RecieptPage;
