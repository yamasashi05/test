import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Container, Card, Form, Button, Badge, Row, Col, Spinner } from 'react-bootstrap';
import Swal from 'sweetalert2';
import { useTasks } from './TasksContext';
import socket from '../socket'; // ✅ เพิ่ม

function StatusUpdate() {
    const [users, setUsers] = useState([]);
    const [userId, setUserId] = useState(null);
    const [role, setRole] = useState('');
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    const { tasks, fetchTasks } = useTasks(); // ✅ ใช้ context แทน useState

    const fetchUser = async () => {
        try {
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/profile`, { headers });
            setUserId(res.data.id);
            setRole(res.data.role);
        } catch (err) {
            console.error('fetchUser failed');
        }
    };

    useEffect(() => {
        fetchUser();
    }, []);

    useEffect(() => {
        if (userId && role) fetchTasks(userId, role); // 👈 ส่ง userId, role ให้ Context handle เอง
    }, [userId, role]);

    const handleStatusChange = async (taskId, newStatus) => {
        try {
            await axios.post(`${process.env.REACT_APP_API_URL}/api/tasksme/status`, {
                task_id: taskId,
                user_id: userId,
                status: newStatus
            }, { headers });
            Swal.fire('อัปเดตสำเร็จ', '', 'success');
            fetchTasks(userId, role); // ✅ ดึงใหม่จาก Context
            socket.emit('taskUpdated'); // ✅ เพิ่ม

        } catch {
            Swal.fire('ไม่สำเร็จ', '', 'error');
        }
    };

    return (
        <Container className="py-4">
            <h5>📋 อัปเดตสถานะงาน</h5>
            {tasks.length === 0 ? <Spinner animation="border" /> :
                tasks.map(task => (
                    <Card className="mb-3" key={task.id}>
                        <Card.Body>
                            <Row>
                                <Col md={8}>
                                    <strong>{task.text}</strong><br />
                                    <small>{task.note}</small><br />
                                    {task.assigned_users ? (
                                        <div><small>👤 ผู้รับผิดชอบ: {task.assigned_users}</small></div>
                                    ) : (
                                        <div><small className="text-muted">ยังไม่มีผู้รับผิดชอบ</small></div>
                                    )}

                                    <Badge bg="info" className="mt-1">
                                        ครบกำหนด: {new Date(task.due_date).toLocaleDateString('th-TH', {
                                            timeZone: 'Asia/Bangkok',
                                            year: 'numeric',
                                            month: 'short',
                                            day: 'numeric'
                                        })}
                                    </Badge>
                                </Col>
                                <Col md={4} className="text-end">
                                    <Form.Select
                                        value={task.status || 'pending'}
                                        onChange={(e) => handleStatusChange(task.id, e.target.value)}
                                    >
                                        <option value="pending">⏳ รอดำเนินการ</option>
                                        <option value="in_progress">🔧 กำลังทำ</option>
                                        <option value="done">✅ เสร็จแล้ว</option>
                                    </Form.Select>
                                </Col>
                            </Row>
                        </Card.Body>
                    </Card>
                ))
            }
        </Container>
    );
}

export default StatusUpdate;
