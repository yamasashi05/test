import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Row, Col, Card, Spinner, Alert, Badge } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import getSocket from '../socket';
import NavbarWithSidebar from './NavbarWithSidebar'; // Assuming you have a NavbarWithSidebar component

const socket = getSocket();

function CompanyDashboard() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [user, setUser] = useState({});
    const [summary, setSummary] = useState({
        sales_today: 0,
        sales_month: 0,
        sales_year: 0,
        net_income: 0,
        total_expense: 0,
        company_name: '',
    });
    const [quotes, setQuotes] = useState([]);
    const [tasks, setTasks] = useState([]);
    const [charts, setCharts] = useState({ sales: [], expenses: [] });
    const [loading, setLoading] = useState(true);

    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    const fetchUser = async () => {
        try {
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/me`, { headers });
            setUser(res.data);
            if (res.data.role !== 'admin') {
                Swal.fire('ไม่อนุญาต', 'เฉพาะผู้ดูแลระบบเท่านั้น', 'error');
                navigate('/');
            }
        } catch {
            Swal.fire('ผิดพลาด', 'ไม่สามารถโหลดข้อมูลผู้ใช้ได้', 'error');
            navigate('/');
        }
    };

    const fetchData = async () => {
        try {
            const [sumRes, quoteRes, taskRes, chartRes] = await Promise.all([
                axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${id}/summary`, { headers }),
                axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${id}/quotes`, { headers }),
                axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${id}/tasks`, { headers }),
                axios.get(`${process.env.REACT_APP_API_URL}/api/sme_company/${id}/charts`, { headers }),
            ]);
            console.log('Summary:', sumRes.data); // 👉 ดูว่ามี company_name หรือไม่

            setSummary(sumRes.data || {});
            setQuotes(quoteRes.data || []);
            setTasks(taskRes.data || []);
            setCharts({
                sales: chartRes.data.map((c) => ({
                    date: `${c.month}/${c.year}`,
                    amount: c.total_income || 0
                })),
                expenses: chartRes.data.map((c) => ({
                    date: `${c.month}/${c.year}`,
                    amount: c.total_expense || 0
                }))
            });
        } catch {
            Swal.fire('ผิดพลาด', 'โหลดข้อมูลบริษัทไม่สำเร็จ', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const loadAll = async () => {
            await fetchUser();
            await fetchData();
        };
        loadAll();

        socket.on('companyDataUpdated', (data) => {
            if (data.company_id === parseInt(id)) fetchData();
        });

        return () => socket.off('companyDataUpdated');
    }, [id]);

    if (loading) return <Spinner animation="border" className="mt-4 mx-auto d-block" />;

    return (
        <Container className="py-4">
            <NavbarWithSidebar/>
            <p></p>
            <h4>🏢 Dashboard บริษัท {summary.company_name || 'กรุณาเลือกบริษัท'}</h4>

            <Row className="my-3">
                <Col md={4}>
                    <Card body bg="success" text="white">
                        💰 ยอดขายวันนี้: {(summary.sales_today || 0).toLocaleString()}
                    </Card>
                </Col>
                <Col md={4}>
                    <Card body bg="info" text="white">
                        📆 เดือนนี้: {(summary.sales_month || 0).toLocaleString()}
                    </Card>
                </Col>
                <Col md={4}>
                    <Card body bg="dark" text="white">
                        📅 ปีนี้: {(summary.sales_year || 0).toLocaleString()}
                    </Card>
                </Col>
            </Row>

            <Row className="mb-3">
                <Col md={6}>
                    <Card body>
                        💼 รายได้สุทธิ: <strong>{(summary.net_income || 0).toLocaleString()}</strong>
                    </Card>
                </Col>
                <Col md={6}>
                    <Card body>
                        💸 ค่าใช้จ่ายรวม: <strong>{(summary.total_expense || 0).toLocaleString()}</strong>
                    </Card>
                </Col>
            </Row>

            <Row className="mb-4">
                <Col md={6}>
                    <Card>
                        <Card.Header>📄 ใบเสนอราคาที่ยังไม่ชำระ</Card.Header>
                        <Card.Body style={{ maxHeight: '200px', overflowY: 'auto' }}>
                            {(quotes || []).length === 0 ? (
                                <Alert variant="success">ไม่มีใบเสนอราคาค้างชำระ</Alert>
                            ) : (
                                <ul className="mb-0">
                                    {quotes.map((q, idx) => (
                                        <li key={idx}>{q.quote_number} - {q.total_amount.toLocaleString()} บาท</li>
                                    ))}
                                </ul>
                            )}
                        </Card.Body>
                    </Card>
                </Col>

                <Col md={6}>
                    <Card>
                        <Card.Header>🛠 งานที่ยังไม่เสร็จ</Card.Header>
                        <Card.Body style={{ maxHeight: '200px', overflowY: 'auto' }}>
                            {(tasks || []).length === 0 ? (
                                <Alert variant="success">ไม่มีงานค้าง</Alert>
                            ) : (
                                <ul className="mb-0">
                                    {tasks.map((t, idx) => (
                                        <li key={idx}>
                                            {t.task_name} <Badge bg="warning">{t.status}</Badge>
                                        </li>
                                    ))}

                                </ul>
                            )}
                        </Card.Body>
                    </Card>
                </Col>
            </Row>

            <Row>
                <Col md={6}>
                    <Card>
                        <Card.Header>📊 กราฟยอดขาย</Card.Header>
                        <Card.Body>
                            <ResponsiveContainer width="100%" height={250}>
                                <BarChart data={(charts?.sales || [])}>
                                    <XAxis dataKey="date" />
                                    <YAxis />
                                    <Tooltip />
                                    <Bar dataKey="amount" fill="#28a745" />
                                </BarChart>
                            </ResponsiveContainer>
                        </Card.Body>
                    </Card>
                </Col>

                <Col md={6}>
                    <Card>
                        <Card.Header>📈 กราฟค่าใช้จ่าย</Card.Header>
                        <Card.Body>
                            <ResponsiveContainer width="100%" height={250}>
                                <LineChart data={(charts?.expenses || [])}>
                                    <XAxis dataKey="date" />
                                    <YAxis />
                                    <Tooltip />
                                    <Line type="monotone" dataKey="amount" stroke="#dc3545" />
                                </LineChart>
                            </ResponsiveContainer>
                        </Card.Body>
                    </Card>
                </Col>
            </Row>
        </Container>
    );
}

export default CompanyDashboard;