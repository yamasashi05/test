import React, { useEffect, useState } from 'react';
import { Container, Card, Row, Col, Button, Modal, Form, Badge } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import CRUDSMECompany from './CRUDSMECompany';
import ChartOfAccounts from './ChartOfAccounts';
import NavbarWithSidebar from './NavbarWithSidebar';
import ChartOfAccountSub from './ChartOfAccountSub';
import CustomerCRUD from './CustomerCRUD';

function DashboardTeamManager() {
  const [teams, setTeams] = useState([]);
  const [teamMembers, setTeamMembers] = useState({}); // { [teamId]: [members] }
  const [allUsers, setAllUsers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [teamData, setTeamData] = useState({ team_name: '', code_prefix: '' });

  // เพิ่ม state สำหรับการเลือก role
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState('member'); // default เป็น member

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    fetchTeams();
    fetchAllUsers();
  }, []);

  useEffect(() => {
    teams.forEach(team => {
      fetchTeamMembers(team.id);
    });
  }, [teams]);

  const fetchTeams = async () => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/teams`, { headers });
      setTeams(res.data || []);
    } catch {
      Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถโหลดข้อมูลทีมได้', 'error');
    }
  };

  const fetchAllUsers = async () => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/usersdashboard`, { headers });
      setAllUsers(res.data || []);
    } catch {
      Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถโหลดผู้ใช้ได้', 'error');
    }
  };

  const fetchTeamMembers = async (teamId) => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/teams/${teamId}/members`, { headers });
      setTeamMembers(prev => ({ ...prev, [teamId]: res.data || [] }));
    } catch { }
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

const handleRemoveMember = async (teamId, userId) => {
  const confirm = await Swal.fire({
    title: 'ยืนยัน',
    text: 'ต้องการลบสมาชิกคนนี้ออกจากทีมใช่ไหม?',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'ลบ',
    cancelButtonText: 'ยกเลิก'
  });

  if (confirm.isConfirmed) {
    // --- log ทุกค่าก่อนยิง request ---
    // console.log('⛔ [handleRemoveMember] teamId:', teamId);
    // console.log('⛔ [handleRemoveMember] userId:', userId);
    // console.log('⛔ [handleRemoveMember] API_URL:', process.env.REACT_APP_API_URL);
    const url = `${process.env.REACT_APP_API_URL}/api/teams/members?team_id=${teamId}&user_id=${userId}`;
    // console.log('⛔ [handleRemoveMember] DELETE URL:', url);
    // console.log('⛔ [handleRemoveMember] Headers:', headers);

    try {
      // ----- log ว่าเริ่มยิง request -----
      // console.log('[axios.delete] ส่ง DELETE request...');
      const response = await axios.delete(url, { headers });

      // ----- log response -----
      // console.log('[axios.delete] Success:', response);
      Swal.fire('ลบแล้ว', 'สมาชิกถูกลบออกจากทีม', 'success');
      fetchTeamMembers(teamId);
    } catch (error) {
      // ----- log error อย่างละเอียด -----
      if (error.response) {
        // Response กลับมาจาก backend แต่เป็น error
        // console.log('[axios.delete] error.response:', error.response);
        // console.log('[axios.delete] error.response.data:', error.response.data);
        Swal.fire('ผิดพลาด', error.response.data?.error || 'ไม่สามารถลบสมาชิกออกจากทีมได้', 'error');
      } else if (error.request) {
        // ยิง request ออกไปแต่ไม่ได้รับ response
        // console.log('[axios.delete] error.request:', error.request);
        Swal.fire('ผิดพลาด', 'เชื่อมต่อ backend ไม่ได้', 'error');
      } else {
        // ผิดพลาดอื่น ๆ
        console.log('[axios.delete] error:', error.message);
        Swal.fire('ผิดพลาด', error.message, 'error');
      }
    }
  }
};



  const handleChangeRole = async (teamId, userId, currentRole) => {
    // ถ้าจะ promote เป็น head ให้ confirm
    const newRole = currentRole === 'head' ? 'member' : 'head';
    let confirm = { isConfirmed: true };
    if (newRole === 'head') {
      confirm = await Swal.fire({
        title: 'ยืนยัน',
        text: 'ต้องการแต่งตั้งสมาชิกนี้เป็นหัวหน้าทีมหรือไม่? (หัวหน้าทีมมีได้คนเดียว)',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'แต่งตั้ง',
        cancelButtonText: 'ยกเลิก'
      });
    }
    if (confirm.isConfirmed) {
      try {
        await axios.put(`${process.env.REACT_APP_API_URL}/api/teams/members`, {
          team_id: teamId,
          user_id: userId,
          role: newRole
        }, { headers });
        Swal.fire('สำเร็จ', 'เปลี่ยนบทบาทสมาชิกเรียบร้อย', 'success');
        fetchTeamMembers(teamId);
      } catch (err) {
        Swal.fire('ผิดพลาด', err.response?.data?.error || 'เปลี่ยนบทบาทไม่สำเร็จ', 'error');
      }
    }
  };

  // เพิ่มผู้ใช้ใหม่ + role (เลือกหัวหน้า/สมาชิก)
  const handleAddMember = async () => {
    try {
      await axios.post(`${process.env.REACT_APP_API_URL}/api/teams/members`, {
        team_id: selectedTeam.id,
        user_id: selectedUserId,
        role: selectedRole
      }, { headers });
      Swal.fire('สำเร็จ', 'เพิ่มลูกทีมเรียบร้อย', 'success');
      setShowAddUserModal(false);
      setSelectedUserId('');
      setSelectedRole('member');
      setSelectedTeam(null);
      fetchTeamMembers(selectedTeam.id);
    } catch (err) {
      Swal.fire('ผิดพลาด', err.response?.data?.error || 'เพิ่มลูกทีมไม่สำเร็จ', 'error');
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

  const usersNotInTeam = (teamId) => {
    const teamUserIds = (teamMembers[teamId] || []).map(u => u.id);
    return allUsers.filter(u => !teamUserIds.includes(u.id));
  };

  return (
    <>
      <NavbarWithSidebar />
      <Container className="py-4">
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
                    👥 สมาชิก: {(teamMembers[team.id] || []).length} คน
                  </Card.Text>
                  <ul className="list-group mb-3">
                    {(teamMembers[team.id] || []).map(member => (
                      <li key={member.id} className="list-group-item d-flex justify-content-between align-items-center">
                        <span>
                          {member.username}
                          {' '}
                          <Badge bg={member.role === 'head' ? 'primary' : 'secondary'}>
                            {member.role === 'head' ? 'หัวหน้า' : 'สมาชิก'}
                          </Badge>
                        </span>
                        <span>
                          <Button
                            variant={member.role === 'head' ? "outline-warning" : "outline-primary"}
                            size="sm"
                            className="me-1"
                            onClick={() => handleChangeRole(team.id, member.id, member.role)}
                          >
                            {member.role === 'head' ? 'เปลี่ยนเป็นสมาชิก' : 'ตั้งหัวหน้า'}
                          </Button>
                          <Button
                            variant="outline-danger"
                            size="sm"
                            onClick={() => handleRemoveMember(team.id, member.id)}
                          >
                            ❌
                          </Button>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant="outline-success"
                    size="sm"
                    onClick={() => {
                      setSelectedTeam(team);
                      setShowAddUserModal(true);
                      setSelectedUserId('');
                      setSelectedRole('member');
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
              <Form.Select value={selectedUserId} onChange={e => setSelectedUserId(e.target.value)}>
                <option value="">-- เลือกผู้ใช้ --</option>
                {selectedTeam && usersNotInTeam(selectedTeam.id).map(user => (
                  <option key={user.id} value={user.id}>{user.username}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mt-3">
              <Form.Label>บทบาทในทีม</Form.Label>
              <Form.Select value={selectedRole} onChange={e => setSelectedRole(e.target.value)}>
                <option value="member">สมาชิก</option>
                <option value="head">หัวหน้าทีม</option>
              </Form.Select>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowAddUserModal(false)}>ยกเลิก</Button>
            <Button
              variant="primary"
              disabled={!selectedUserId}
              onClick={handleAddMember}
            >
              บันทึก
            </Button>
          </Modal.Footer>
        </Modal>

        {/* Other components */}
        <CRUDSMECompany />
        <ChartOfAccounts />
        <ChartOfAccountSub />
        <CustomerCRUD />
      </Container>
    </>
  );
}

export default DashboardTeamManager;
