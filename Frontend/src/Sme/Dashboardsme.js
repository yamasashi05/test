import React, { useEffect, useState } from 'react';
import { Container, Card, Row, Col, Button, Modal, Form, Nav } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import CRUDSMECompany from './CRUDSMECompany';
import ChartOfAccounts from './ChartOfAccounts';
import NavbarWithSidebar from './NavbarWithSidebar'; // Assuming you have a NavbarWithSidebar component
import ChartOfAccountSub from './ChartOfAccountSub';
import CustomerCRUD from './CustomerCRUD';

function DashboardTeamManager() {
  const [teams, setTeams] = useState([]);
  const [users, setUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [teamData, setTeamData] = useState({ team_name: '', code_prefix: '' });

  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [selectedUserId, setSelectedUserId] = useState('');

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    fetchTeams();
    fetchUsers();
  }, []);

  const fetchTeams = async () => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/teams`, { headers });
      setTeams(res.data || []);
    } catch {
      Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถโหลดข้อมูลทีมได้', 'error');
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/usersdashboard`, { headers });
      setUsers(res.data || []);
    } catch {
      Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถโหลดผู้ใช้ได้', 'error');
    }
  };

  const handleSave = async () => {
    try {
      if (editingTeam) {
        await axios.put(`${process.env.REACT_APP_API_URL}/api/teams/${editingTeam.id}`, teamData, { headers });
        Swal.fire('สำเร็จ', 'อัปเดตทีมเรียบร้อย', 'success');
      } else {
        await axios.post(`${process.env.REACT_APP_API_URL}/api/teams`, teamData, { headers });
        Swal.fire('สำเร็จ', 'สร้างทีมใหม่เรียบร้อย', 'success');
      }
      setShowModal(false);
      setEditingTeam(null);
      setTeamData({ team_name: '', code_prefix: '' });
      fetchTeams();
    } catch {
      Swal.fire('ผิดพลาด', 'ไม่สามารถบันทึกข้อมูลได้', 'error');
    }
  };

  const handleRemoveMember = async (userId) => {
    const confirm = await Swal.fire({
      title: 'ยืนยัน',
      text: 'ต้องการลบสมาชิกคนนี้ออกจากทีมใช่ไหม?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });

    if (confirm.isConfirmed) {
      try {
        await axios.put(`${process.env.REACT_APP_API_URL}/api/usersdashboard/${userId}`, {
          team_id: null
        }, { headers });
        Swal.fire('ลบแล้ว', 'สมาชิกถูกลบออกจากทีม', 'success');
        fetchUsers();
        fetchTeams();
      } catch {
        Swal.fire('ผิดพลาด', 'ไม่สามารถลบสมาชิกออกจากทีมได้', 'error');
      }
    }
  };

  const handleDelete = async (teamId) => {
    const confirm = await Swal.fire({
      title: 'ยืนยันการลบ',
      text: 'คุณแน่ใจหรือไม่ว่าต้องการลบทีมนี้?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });

    if (confirm.isConfirmed) {
      try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/teams/${teamId}`, { headers });
        Swal.fire('ลบแล้ว', 'ทีมถูกลบเรียบร้อย', 'success');
        fetchTeams();
      } catch {
        Swal.fire('ผิดพลาด', 'ไม่สามารถลบทีมได้', 'error');
      }
    }
  };

  return (
    <>
      <NavbarWithSidebar  />
    <Container className="py-4">
      <p></p>
      <Row className="mb-3">
        <Col><h4>🧑‍🤝‍🧑 จัดการทีม</h4></Col>
        <Col className="text-end">
          <Button onClick={() => {
            setShowModal(true);
            setEditingTeam(null);
            setTeamData({ team_name: '', code_prefix: '' });
          }}>
            ➕ เพิ่มทีม
          </Button>
        </Col>
      </Row>

      <Row>
        {teams.map(team => (
          <Col key={team.id} md={4}>
            <Card className="mb-3">
              <Card.Body>
                <Card.Title>{team.team_name}</Card.Title>
                <p className="text-muted">รหัส: {team.code_prefix}</p>

                <Card.Text>
                  👥 สมาชิก: {users.filter(u => u.team_id === team.id).length} คน
                </Card.Text>

                <ul className="list-group mb-3">
                  {users.filter(u => u.team_id === team.id).map(member => (
                    <li key={member.id} className="list-group-item d-flex justify-content-between align-items-center">
                      {member.username}
                      <Button variant="outline-danger" size="sm" onClick={() => handleRemoveMember(member.id)}>❌</Button>
                    </li>
                  ))}
                </ul>

                <Button
                  variant="outline-success"
                  size="sm"
                  onClick={() => {
                    setSelectedTeam(team);
                    setShowAddUserModal(true);
                  }}
                >
                  ➕ เพิ่มลูกทีม
                </Button>{' '}
                <Button
                  variant="outline-primary"
                  size="sm"
                  onClick={() => {
                    setEditingTeam(team);
                    setTeamData({
                      team_name: team.team_name || '',
                      code_prefix: team.code_prefix || ''
                    });
                    setShowModal(true);
                  }}
                >
                  ✏️ แก้ไข
                </Button>{' '}
                <Button
                  variant="outline-danger"
                  size="sm"
                  onClick={() => handleDelete(team.id)}
                >
                  🗑 ลบ
                </Button>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>

      {/* Modal: สร้าง/แก้ไขทีม */}
      <Modal show={showModal} onHide={() => setShowModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>{editingTeam ? '✏️ แก้ไขทีม' : '➕ สร้างทีมใหม่'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>ชื่อทีม</Form.Label>
            <Form.Control
              type="text"
              value={teamData.team_name}
              onChange={(e) => setTeamData({ ...teamData, team_name: e.target.value })}
            />
          </Form.Group>
          <Form.Group>
            <Form.Label>รหัสทีม (Code Prefix)</Form.Label>
            <Form.Control
              type="text"
              value={teamData.code_prefix}
              onChange={(e) => setTeamData({ ...teamData, code_prefix: e.target.value })}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>ยกเลิก</Button>
          <Button variant="primary" onClick={handleSave}>บันทึก</Button>
        </Modal.Footer>
      </Modal>

      {/* Modal: เพิ่มลูกทีม */}
      <Modal show={showAddUserModal} onHide={() => setShowAddUserModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>➕ เพิ่มลูกทีมเข้า {selectedTeam?.team_name}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group>
            <Form.Label>เลือกผู้ใช้</Form.Label>
            <Form.Select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)}>
              <option value="">-- เลือกผู้ใช้ --</option>
              {users.filter(u => !u.team_id).map(user => (
                <option key={user.id} value={user.id}>{user.username}</option>
              ))}
            </Form.Select>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowAddUserModal(false)}>ยกเลิก</Button>
          <Button
            variant="primary"
            disabled={!selectedUserId}
            onClick={async () => {
              try {
                await axios.put(`${process.env.REACT_APP_API_URL}/api/usersdashboard/${selectedUserId}`, {
                  team_id: selectedTeam.id
                }, { headers });
                Swal.fire('สำเร็จ', 'เพิ่มลูกทีมเรียบร้อย', 'success');
                setShowAddUserModal(false);
                setSelectedUserId('');
                setSelectedTeam(null);
                fetchUsers();
                fetchTeams();
              } catch {
                Swal.fire('ผิดพลาด', 'เพิ่มลูกทีมไม่สำเร็จ', 'error');
              }
            }}
          >
            บันทึก
          </Button>
        </Modal.Footer>
      </Modal>
      <CRUDSMECompany />
      <ChartOfAccounts />
      <ChartOfAccountSub />
      <CustomerCRUD />
    </Container></>
  );
}

export default DashboardTeamManager;
