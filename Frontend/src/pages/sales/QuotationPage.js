// ✅ QuotationPage.js (Frontend React) with Socket.io + Toast + SweetAlert + Full Feature

import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Table, Container, Row, Col, Form, Button, Pagination, Spinner } from 'react-bootstrap';
import * as XLSX from 'xlsx';
import Swal from 'sweetalert2';
import { useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import QuotationSidebar from './QuotationSidebar';
import NavbarWithSidebar from '../../Sme/NavbarWithSidebar';
import toast from 'react-hot-toast';

const socket = io(process.env.REACT_APP_SOCKET_URL);

function QuotationPage() {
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

  useEffect(() => {
    if (!token) {
      Swal.fire('หมดอายุ', 'กรุณาเข้าสู่ระบบใหม่', 'warning').then(() => {
        window.location.href = '/login';
      });
    }
  }, []);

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
    try {
      await axios.put(`${process.env.REACT_APP_API_URL}/api/quotations/${id}/status`, { status: newStatus }, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success(`สถานะใบเสนอราคาถูกเปลี่ยนเป็น ${newStatus}`);
      socket.emit('quotationStatusUpdated', { id, newStatus });
      fetchQuotations();
    } catch (err) {
      toast.error('อัปเดตสถานะล้มเหลว');
    }
  };

  useEffect(() => {
    socket.on('quotationStatusUpdated', () => {
      fetchQuotations();
    });
    return () => socket.off('quotationStatusUpdated');
  }, []);

  const pageCount = Math.ceil(filtered.length / rowsPerPage);
  const displayed = filtered.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  return (
    <Container fluid className="mt-4">
      <NavbarWithSidebar />
      <Row className="mb-3">
        <p></p>        <p></p>
        <p></p>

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
          <Button className="ms-2" variant="primary" onClick={() => setShowSidebar(true)}>➕ สร้าง</Button>
        </Col>
      </Row>

      {loading ? <Spinner animation="border" /> : (
        <Table striped bordered hover>
          <thead>
            <tr>
              <th><Form.Check type="checkbox" onChange={(e) => setSelectedIds(e.target.checked ? filtered.map(q => q.id) : [])} /></th>
              <th>อัปเดตสถานะ</th>
              <th>ใบเสนอราคา</th>
              <th>วันที่</th>
              <th>ใบแจ้งหนี้/ส่งของ</th>
              <th>ชื่อลูกค้า</th>
              <th>สินค้า</th>
              <th>รหัสสินค้า</th>
              <th>ยอดรวม</th>
              <th>ยอดสุทธิ</th>
            </tr>
          </thead>
          <tbody>
            {displayed.map((q) => (
              <tr key={q.id}>
                <td><Form.Check checked={selectedIds.includes(q.id)} onChange={(e) => setSelectedIds(prev => e.target.checked ? [...prev, q.id] : prev.filter(id => id !== q.id))} /></td>
                <td>
                  <Button size="sm" variant={q.status === 'approved' ? 'warning' : 'success'} onClick={() => handleToggleStatus(q.id, q.status)}>
                    {q.status === 'approved' ? '↩ Draft' : '✅ Approve'}
                  </Button>
                </td>
                <td>{q.quotation_no}</td>
                <td>{new Date(q.quotation_date).toLocaleDateString('th-TH')}</td>
                <td>{q.invoice_ref}</td>
                <td>{q.customer_name}</td>
                <td>{q.description}</td>
                <td>{q.product_code}</td>
                <td>{parseFloat(q.total).toLocaleString()}</td>
                <td>{parseFloat(q.subtotal).toLocaleString()}</td>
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

      <QuotationSidebar
        show={showSidebar}
        onHide={() => setShowSidebar(false)}
        mode="create"
        quotationData={null}
        companyId={companyId}
        teamId={user?.team_id}
      />
    </Container>
  );
}

export default QuotationPage;
