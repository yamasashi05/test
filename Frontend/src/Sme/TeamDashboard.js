// TeamDashboard.js
import React, { useEffect, useState } from 'react';
import {
  Card, Spinner, Dropdown, Button, Modal, Form, Row, Col, Badge
} from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import NavbarWithSidebar from './NavbarWithSidebar';
import TeamTask from './TeamTask';
import 'bootstrap/dist/css/bootstrap.min.css';

// Custom styles from your original file
const customStyles = `
@import url("//maxcdn.bootstrapcdn.com/font-awesome/4.3.0/css/font-awesome.min.css");
@import url("https://cdn.jsdelivr.net/npm/bootstrap-icons@1.10.0/font/bootstrap-icons.css");

body { background: #f8fafc !important; margin-top: 20px; color: #333; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
.card { border: none; margin-bottom: 24px; box-shadow: 0 4px 8px rgba(0,0,0,0.05); border-radius: 12px; background: #fff; }
.table { border-radius: 12px; overflow: hidden; box-shadow: 0 4px 8px rgba(0,0,0,0.05); }
.table th { background: #f4f5f7; color: #676879; font-weight: 600; text-transform: uppercase; font-size: 0.85rem; padding: 1rem; }
.table td { padding: 1rem; vertical-align: middle; }
.badge { padding: 0.5em 1em; font-size: 0.85rem; border-radius: 20px; }
.btn { border-radius: 20px; padding: 0.5rem 1.5rem; font-weight: 500; }
.modal-content { border-radius: 12px; }
.form-select, .form-control { border-radius: 8px; }
.project-table th { background-color: #f8f9fa; border-bottom: 2px solid #dee2e6; font-weight: 600; color: #495057; }
.project-table td { border-bottom: 1px solid #dee2e6; padding: 12px; }
.project-table tbody tr:hover { background-color: #f8f9fa; }

/* Modified Folder-style Card Styles */
.project-folder {
  position: relative;
  padding: 20px;
  border-radius: 12px;
  margin-bottom: 24px;
  color: white;
}
.project-folder::before {
  content: '';
  position: absolute;
  top: -4px;
  left: 20px;
  width: 70px;
  height: 20px;
  background-color: inherit;
  border-top-left-radius: 8px;
  border-top-right-radius: 8px;
}
.project-folder-icon {
  font-size: 2.5rem;
  opacity: 0.8;
}
.project-folder-title {
  font-weight: 600;
  margin-bottom: 5px;
}
.project-folder-details {
  font-size: 1rem;
  opacity: 0.9;
}
.folder-teal { background-color: #20c997; }
.folder-purple { background-color: #6f42c1; }
.folder-orange { background-color: #fd7e14; }
.folder-red { background-color: #dc3545; }
`;


function TeamDashboard() {
  const [teams, setTeams] = useState([]);
  const [currentTeam, setCurrentTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTeamName, setEditTeamName] = useState('');

  const [tasks, setTasks] = useState([]);
  const [taskLoading, setTaskLoading] = useState(true);

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    axios.get(`${process.env.REACT_APP_API_URL}/api/me`, { headers })
      .then(res => setMe(res.data))
      .catch(() => setMe(null));
  }, []);

  const fetchTeams = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${process.env.REACT_APP_API_URL}/api/teams/my`, { headers });
      setTeams(data || []);
      if (data && data.length === 1) {
          setCurrentTeam(data[0]);
      }
    } catch {
      setTeams([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTeams();
  }, []);

  const fetchMembers = async () => {
      if (!currentTeam) return;
      try {
        const { data } = await axios.get(
          `${process.env.REACT_APP_API_URL}/api/teams/${currentTeam.team_id}/members`, { headers }
        );
        setMembers(data || []);
      } catch {
        setMembers([]);
      }
  };

  const reloadTasks = () => {
    if (!currentTeam?.team_id) return;
    setTaskLoading(true);
    axios.get(`${process.env.REACT_APP_API_URL}/api/sales-tasks?team_id=${currentTeam.team_id}`, { headers })
      .then(res => setTasks(res.data || []))
      .catch(() => setTasks([]))
      .finally(() => setTaskLoading(false));
  };
  
  useEffect(() => {
    if (currentTeam) {
        setLoading(true);
        Promise.all([fetchMembers(), reloadTasks()]).finally(() => setLoading(false));
    }
  }, [currentTeam]);


  const fetchAvailableUsers = async () => {
    try {
      const { data } = await axios.get(`${process.env.REACT_APP_API_URL}/api/usersdashboard`, { headers });
      const idsInTeam = members.map(u => u.id);
      setAvailableUsers(data.filter(u => !idsInTeam.includes(u.id)));
    } catch {
      setAvailableUsers([]);
    }
  };

  const handleAddMember = async () => {
    if (!selectedUserId) return;
    try {
        await axios.post(`${process.env.REACT_APP_API_URL}/api/teams/members`, {
            team_id: currentTeam.team_id,
            user_id: selectedUserId
        }, { headers });
        Swal.fire('สำเร็จ', 'เพิ่มสมาชิกเรียบร้อย', 'success');
        setShowAddModal(false);
        setSelectedUserId('');
        fetchMembers(); // Reload members list
    } catch {
        Swal.fire('ผิดพลาด', 'เพิ่มสมาชิกไม่สำเร็จ', 'error');
    }
  };

  const handleEditTeam = async () => {
    if (!editTeamName) return;
    try {
        await axios.put(`${process.env.REACT_APP_API_URL}/api/teams/${currentTeam.team_id}`, {
            team_name: editTeamName
        }, { headers });
        Swal.fire('สำเร็จ', 'แก้ไขชื่อทีมแล้ว', 'success');
        setShowEditModal(false);
        setCurrentTeam({ ...currentTeam, team_name: editTeamName });
        fetchTeams();
    } catch {
        Swal.fire('ผิดพลาด', 'แก้ไขชื่อทีมไม่สำเร็จ', 'error');
    }
  };


  const isHead = () => {
    if (!me || !members || !currentTeam) return false;
    const found = members.find(u => u.id === me.id);
    return found && found.role === "head";
  };

  const doneCount = tasks.filter(t => t.status === 'done').length;
  const doingCount = tasks.filter(t => t.status === 'doing').length;
  const todoCount = tasks.filter(t => t.status === 'todo').length;
  const blockedCount = tasks.filter(t => t.status === 'blocked').length;
  
  // Helper component for the new simplified folder-style cards
  const ProjectCard = ({ title, count, color, icon }) => {
    return (
        <Col md={3}>
            <div className={`project-folder folder-${color} shadow-sm`}>
                <div className="d-flex align-items-center justify-content-between">
                    <div>
                        <h5 className="project-folder-title">{title}</h5>
                        <p className="project-folder-details mb-0">{count} Task{count !== 1 ? 's' : ''}</p>
                    </div>
                    <i className={`bi ${icon} project-folder-icon`}></i>
                </div>
            </div>
        </Col>
    );
  };

  if (loading || !me) {
    return (
      <>
        <style>{customStyles}</style>
        <NavbarWithSidebar />
        <div className="text-center py-5"><Spinner /></div>
      </>
    );
  }

  if (!currentTeam && teams.length > 1) {
    return (
      <>
        <style>{customStyles}</style>
        <NavbarWithSidebar />
        <div className="container py-4">
          <Card className="mb-3">
            <Card.Body>
              <h5>เลือกทีมที่ต้องการดูข้อมูล:</h5>
              <Dropdown onSelect={(key) => setCurrentTeam(teams.find(t => String(t.team_id) === String(key)))}>
                <Dropdown.Toggle>เลือกทีม</Dropdown.Toggle>
                <Dropdown.Menu>
                  {teams.map(team => (
                    <Dropdown.Item key={team.team_id} eventKey={team.team_id}>
                      {team.team_name}
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown>
            </Card.Body>
          </Card>
        </div>
      </>
    );
  }

  if (teams.length === 0) {
    return (
      <>
        <style>{customStyles}</style>
        <NavbarWithSidebar />
        <div className="container py-4 text-center text-danger">
          <Card>
            <Card.Body>
              <h5>คุณยังไม่ได้อยู่ในทีมใด กรุณาติดต่อผู้ดูแลระบบ</h5>
            </Card.Body>
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{customStyles}</style>
      <NavbarWithSidebar />
      <div className="maincontainer">
        <div className="container">
          {/* Team Header */}
          <Card className="shadow mb-5">
            <Card.Body className="d-flex justify-content-between align-items-center">
               <div className="d-flex align-items-center">
                <h4>
                  ทีม: <b>{currentTeam?.team_name}</b>
                  <span className="text-muted ms-3">team_id: {currentTeam?.team_id}</span>
                </h4>
                {teams.length > 1 && (
                  <Dropdown onSelect={(key) => setCurrentTeam(teams.find(t => String(t.team_id) === String(key)))} className="ms-3">
                    <Dropdown.Toggle variant="outline-primary" id="team-switcher-dropdown">
                      <i className="bi bi-arrow-down-up me-2"></i>เลือกทีม
                    </Dropdown.Toggle>
                    <Dropdown.Menu align="start">
                      {teams.map(team => (
                        <Dropdown.Item key={team.team_id} eventKey={team.team_id} active={team.team_id === currentTeam?.team_id}>
                          {team.team_name}
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Menu>
                  </Dropdown>
                )}
              </div>
              {isHead() && (
                <div>
                  <Button variant="primary" className="me-2"
                    onClick={() => { setEditTeamName(currentTeam.team_name); setShowEditModal(true); }}>
                    ✏️ แก้ไขชื่อทีม
                  </Button>
                  <Button variant="success"
                    onClick={() => { fetchAvailableUsers(); setShowAddModal(true); }}>
                    ➕ เพิ่มสมาชิก
                  </Button>
                </div>
              )}
            </Card.Body>
          </Card>

          {/* === MODIFIED Summary Dashboard START === */}
          <Row className="mb-3">
            <ProjectCard title="Done" count={doneCount} color="teal" icon="bi-check2-circle" />
            <ProjectCard title="Doing" count={doingCount} color="purple" icon="bi-arrow-repeat" />
            <ProjectCard title="To Do" count={todoCount} color="orange" icon="bi-list-ul" />
            <ProjectCard title="Blocked" count={blockedCount} color="red" icon="bi-slash-circle-fill" />
          </Row>
          {/* === MODIFIED Summary Dashboard END === */}


          {/* TaskBoard */}
          <Card className="mt-4">
            <Card.Body>
              <h5 className="mb-3">บอร์ดงานฝ่ายขาย (Task Board)</h5>
              {currentTeam?.team_id && (
                <TeamTask
                    teamId={currentTeam.team_id}
                    tasks={tasks}
                    loading={taskLoading}
                    reload={reloadTasks}
                    setTasks={setTasks}
                />
              )}
            </Card.Body>
          </Card>
        </div>

        {/* Modal เพิ่มสมาชิก */}
        <Modal show={showAddModal} onHide={() => setShowAddModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>➕ เพิ่มสมาชิกทีม</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form.Group>
              <Form.Label>เลือกสมาชิกที่จะเพิ่ม</Form.Label>
              <Form.Select value={selectedUserId} onChange={e => setSelectedUserId(e.target.value)}>
                <option value="">-- เลือกผู้ใช้ --</option>
                {availableUsers.map(u => (
                  <option key={u.id} value={u.id}>{u.username}</option>
                ))}
              </Form.Select>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowAddModal(false)}>ยกเลิก</Button>
            <Button variant="primary" disabled={!selectedUserId} onClick={handleAddMember}>เพิ่ม</Button>
          </Modal.Footer>
        </Modal>

        {/* Edit team name modal */}
        <Modal show={showEditModal} onHide={() => setShowEditModal(false)}>
          <Modal.Header closeButton>
            <Modal.Title>✏️ แก้ไขชื่อทีม</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Form.Group>
              <Form.Label>ชื่อทีมใหม่</Form.Label>
              <Form.Control value={editTeamName} onChange={e => setEditTeamName(e.target.value)} />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowEditModal(false)}>ยกเลิก</Button>
            <Button variant="primary" disabled={!editTeamName} onClick={handleEditTeam}>บันทึก</Button>
          </Modal.Footer>
        </Modal>
      </div>
    </>
  );
}

export default TeamDashboard;