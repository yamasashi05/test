import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Container, Row, Col, Card, Button, Form, Alert, Badge, Spinner
} from 'react-bootstrap';
import Swal from 'sweetalert2';
import TeamTasks from '../Sme/TeamTasks'
import StatusUpdate from '../Sme/StatusUpdate'
import { TasksProvider } from '../Sme/TasksContext';
import SummaryChart from '../Sme/SummaryChart';
import { useTasks } from '../Sme/TasksContext';
import Sidebar from '../Components/Sidebar';

function TeamUsers() {
  const [teams, setTeams] = useState([]);
  const [users, setUsers] = useState([]);
  const [teamUsers, setTeamUsers] = useState([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [teamRes, userRes, teamUserRes] = await Promise.all([
        axios.get(`${process.env.REACT_APP_API_URL}/api/teams`, { headers }),
        axios.get(`${process.env.REACT_APP_API_URL}/api/users`, { headers }),
        axios.get(`${process.env.REACT_APP_API_URL}/api/team-users`, { headers })
      ]);
      setTeams(teamRes.data || []);
      setUsers(userRes.data || []);
      setTeamUsers(teamUserRes.data || []);
    } catch (err) {
      Swal.fire('โหลดข้อมูลไม่สำเร็จ', 'An error occurred while fetching data. Please try again.', 'error');
    }
    setLoading(false);
  };

  const handleAddUser = async () => {
    if (!selectedTeamId || !selectedUserId) return;
    if (teamUsers.find(tu => tu.team_id === parseInt(selectedTeamId) && tu.user_id === parseInt(selectedUserId))) {
      return Swal.fire('สมาชิกนี้อยู่ในทีมแล้ว', '', 'warning');
    }
    try {
      await axios.post(`${process.env.REACT_APP_API_URL}/api/team-users`, {
        team_id: selectedTeamId,
        user_id: selectedUserId
      }, { headers });
      Swal.fire('เพิ่มสมาชิกสำเร็จ', '', 'success');
      fetchAll();
    } catch {
      Swal.fire('เพิ่มไม่สำเร็จ', '', 'error');
    }
  };

  const handleRemoveUser = async (team_id, user_id) => {
    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/team-users`, {
        headers,
        data: { team_id, user_id }
      });
      fetchAll();
    } catch {
      Swal.fire('ลบไม่สำเร็จ', '', 'error');
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const grouped = teams.map(team => ({
    ...team,
    members: teamUsers.filter(tu => tu.team_id === team.id)
  }));

  return (
    <>
      <Sidebar />
      <Container>

      <h4>👥 จัดการสมาชิกในทีม (Team Members)</h4>

      <Row className="mb-3">
        <Col md={5}>
          <Form.Select value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value)}>
            <option value="">-- เลือกทีม --</option>
            {teams.map(t => <option key={t.id} value={t.id}>{t.team_name}</option>)}
          </Form.Select>
        </Col>
        <Col md={5}>
          <Form.Select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}>
            <option value="">-- เลือกผู้ใช้ --</option>
            {users.map(u => <option key={u.id} value={u.id}>{u.username} ({u.role})</option>)}
          </Form.Select>
        </Col>
        <Col md={2}>
          <Button variant="primary" onClick={handleAddUser} disabled={!selectedTeamId || !selectedUserId}>
            ➕ เพิ่ม
          </Button>
        </Col>
      </Row>

      {loading ? <Spinner animation="border" variant="primary" /> : (
        <Row>
          {grouped.length === 0 ? (
            <Alert variant="info">ยังไม่มีทีม</Alert>
          ) : (
            grouped.map(team => (
              <Col md={6} key={team.id} className="mb-4">
                <Card>
                  <Card.Header className="bg-secondary text-white">
                    🧑‍🤝‍🧑 {team.team_name} ({team.code_prefix}) - {team.members.length} คน
                  </Card.Header>
                  <Card.Body>
                    {team.members.length === 0 ? (
                      <Alert variant="light">ยังไม่มีสมาชิก</Alert>
                    ) : (
                      <ul className="list-unstyled mb-0">
                        {team.members.map((m, idx) => (
                          <li key={idx} className="d-flex justify-content-between align-items-center border-bottom py-1">
                            <span>
                              <strong>{m.username}</strong> <Badge bg="info">{m.role}</Badge>
                            </span>
                            <Button variant="outline-danger" size="sm" onClick={() => handleRemoveUser(m.team_id, m.user_id)}>
                              ลบ
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card.Body>
                </Card>
              </Col>
            ))
          )}
        </Row>
      )}

      <TasksProvider>
        <TeamTasks />
        <hr />
        <SummaryChart />
        <StatusUpdate />
      </TasksProvider>
    </Container>
    </>
  );
}

export default TeamUsers;