import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Container, Row, Col, Card, Button, Form, Modal, Badge, ListGroup, Alert
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import { useTasks } from './TasksContext';
import socket from '../socket'; // ✅ เพิ่ม

function TeamTasks() {
  const [teams, setTeams] = useState([]);
  const { tasks, fetchTasks, setTasks } = useTasks();
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ text: '', description: '', due_date: '', team_id: '' });
  const [editingId, setEditingId] = useState(null);
  const [assignUserId, setAssignUserId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchAll = async () => {
    try {
      const results = await Promise.allSettled([
        axios.get(`${process.env.REACT_APP_API_URL}/api/teams`, { headers }),
        axios.get(`${process.env.REACT_APP_API_URL}/api/users`, { headers }),
        axios.get(`${process.env.REACT_APP_API_URL}/api/tasksme/all`, { headers })
      ]);

      let hadError = false;

      if (results[0].status === 'fulfilled') {
        setTeams(Array.isArray(results[0].value.data) ? results[0].value.data : []);
      } else {
        console.error('Failed to fetch teams:', results[0].reason);
        setTeams([]);
        hadError = true;
      }

      if (results[1].status === 'fulfilled') {
        setUsers(Array.isArray(results[1].value.data) ? results[1].value.data : []);
      } else {
        console.error('Failed to fetch users:', results[1].reason);
        setUsers([]);
        hadError = true;
      }

      if (results[2].status === 'fulfilled') {
        setTasks(Array.isArray(results[2].value.data) ? results[2].value.data : []);
      } else {
        console.error('Failed to fetch tasks:', results[2].reason);
        // fallback to context fetchTasks which has its own error handling
        try {
          await fetchTasks();
        } catch (e) {
          setTasks([]);
        }
        hadError = true;
      }

      if (hadError) {
        Swal.fire('โหลดข้อมูลบางส่วนไม่สำเร็จ', 'มีบางรายการไม่สามารถโหลดได้ กรุณาลองรีเฟรชหน้าหรือดูคอนโซลสำหรับรายละเอียด', 'warning');
      }
    } catch (err) {
      console.error('Unexpected error fetching data:', err);
      Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่', 'error');
      setTeams([]);
      setUsers([]);
      setTasks([]);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleSave = async () => {
    try {
      const payload = {
        text: form.text,
        description: form.description,
        due_date: form.due_date,
        team_id: parseInt(form.team_id)
      };
      if (editingId) {
        await axios.put(`${process.env.REACT_APP_API_URL}/api/tasksme/${editingId}`, payload, { headers });
        Swal.fire('แก้ไขงานสำเร็จ', '', 'success');
      } else {
        await axios.post(`${process.env.REACT_APP_API_URL}/api/tasksme`, payload, { headers });
        Swal.fire('เพิ่มงานสำเร็จ', '', 'success');
      }
      setShowModal(false);
      setForm({ text: '', description: '', due_date: '', team_id: '' });
      setEditingId(null);
      fetchTasks();
      socket.emit('taskUpdated'); // ✅ เพิ่มหลังจาก update สำเร็จ

    } catch {
      Swal.fire('ไม่สำเร็จ', '', 'error');
    }
  };

  const handleEdit = (task) => {
    setForm({
      text: task.text,
      description: task.description,
      due_date: task.due_date,
      team_id: task.team_id
    });
    setEditingId(task.id);
    setShowModal(true);
  };

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: 'ยืนยันการลบงาน?',
      text: 'คุณแน่ใจหรือไม่ว่าต้องการลบงานนี้?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ใช่, ลบเลย!',
      cancelButtonText: 'ยกเลิก',
      reverseButtons: true
    });

    if (result.isConfirmed) {
      try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/tasksme/${id}`, { headers });
        await fetchTasks();
        socket.emit('taskUpdated'); // ✅ เพิ่มหลังจาก update สำเร็จ

        Swal.fire('ลบแล้ว!', 'งานถูกลบเรียบร้อยแล้ว', 'success');
      } catch (err) {
        Swal.fire('ผิดพลาด', 'ไม่สามารถลบงานได้', 'error');
      }
    }
  };


  const handleAssign = async () => {
    if (!assignUserId || !selectedTaskId) return;
    await axios.post(`${process.env.REACT_APP_API_URL}/api/tasksme/assign`, {
      task_id: selectedTaskId,
      user_id: assignUserId
    }, { headers });
    setAssignUserId('');
    setSelectedTaskId(null);
    fetchTasks();
    socket.emit('taskUpdated'); // ✅ เพิ่มหลังจาก update สำเร็จ

  };

  const grouped = teams.map(team => ({
    ...team,
    tasks: tasks.filter(t => t.team_id === team.id)
  }));

  return (
    <Container className="py-4">
      <h5>🛠 งานตามทีม</h5>
      <Button onClick={() => setShowModal(true)} className="mb-3">➕ เพิ่มงาน</Button>

      {grouped.map(team => (
        <Card key={team.id} className="mb-4">
          <Card.Header className="bg-dark text-white">{team.team_name}</Card.Header>
          <Card.Body>
            {team.tasks.length === 0 ? (
              <Alert variant="light">ไม่มีงาน</Alert>
            ) : (
              <ListGroup>
                {team.tasks.map(task => (
                  <ListGroup.Item key={task.id}>
                    <Row>
                      <Col md={6}>
                        <strong>{task.text}</strong><br />
                        <small>{task.description}</small><br />
                        {task.assigned_users && (
                          <div><small>👤 ผู้รับผิดชอบ: {task.assigned_users}</small></div>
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
                      <Col md={3}>
                        <Badge bg={
                          task.status === 'done' ? 'success' :
                            task.status === 'in_progress' ? 'warning' : 'secondary'
                        }>
                          {task.status || 'pending'}
                        </Badge>
                      </Col>
                      <Col md={3} className="text-end">
                        <Button size="sm" onClick={() => handleEdit(task)}>✏️</Button>{' '}
                        <Button size="sm" variant="danger" onClick={() => handleDelete(task.id)}>🗑</Button>{' '}
                        <Form.Select size="sm" value={selectedTaskId === task.id ? assignUserId : ''} onChange={(e) => {
                          setSelectedTaskId(task.id);
                          setAssignUserId(e.target.value);
                        }}>
                          <option value="">-- มอบหมายให้ --</option>
                          {users.map(u => (
                            <option key={u.id} value={u.id}>{u.username}</option>
                          ))}
                        </Form.Select>
                        {selectedTaskId === task.id && assignUserId && (
                          <Button size="sm" variant="success" className="mt-1" onClick={handleAssign}>✅ มอบหมาย</Button>
                        )}
                      </Col>
                    </Row>
                  </ListGroup.Item>
                ))}
              </ListGroup>
            )}
          </Card.Body>
        </Card>
      ))}

      <Modal show={showModal} onHide={() => setShowModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>{editingId ? '✏️ แก้ไขงาน' : '➕ เพิ่มงานใหม่'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>ชื่อทีม</Form.Label>
            <Form.Select value={form.team_id} onChange={(e) => setForm({ ...form, team_id: e.target.value })}>
              <option value="">-- เลือกทีม --</option>
              {teams.map(t => <option key={t.id} value={t.id}>{t.team_name}</option>)}
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>ชื่องาน</Form.Label>
            <Form.Control value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>รายละเอียด</Form.Label>
            <Form.Control value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>ครบกำหนด</Form.Label>
            <Form.Control type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>ยกเลิก</Button>
          <Button variant="primary" onClick={handleSave}>📎 บันทึก</Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}

export default TeamTasks;
