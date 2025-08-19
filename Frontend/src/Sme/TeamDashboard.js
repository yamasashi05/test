// TeamDashboard.js
import React, { useEffect, useState } from 'react';
import { Card, Spinner, Dropdown, Button, Modal, Form, Row, Col, Container } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import NavbarWithSidebar from './NavbarWithSidebar';
import TeamTask from './TeamTask';
import 'bootstrap/dist/css/bootstrap.min.css';

// Custom styles optimized for responsiveness
const customStyles = `
@import url("//maxcdn.bootstrapcdn.com/font-awesome/4.3.0/css/font-awesome.min.css");
@import url("https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css");

body { background: #f8fafc !important; color: #333; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; }
.card { border: none; margin-bottom: 24px; box-shadow: 0 4px 12px rgba(0,0,0,0.06); border-radius: 12px; background: #fff; }
.btn { border-radius: 20px; padding: 0.6rem 1.5rem; font-weight: 500; }
.modal-content { border-radius: 12px; }

/* Folder-style Card Styles */
.project-folder {
  position: relative;
  padding: 20px;
  border-radius: 12px;
  color: white;
  transition: transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out;
}
.project-folder:hover {
  transform: translateY(-5px);
  box-shadow: 0 10px 20px rgba(0,0,0,0.1);
}
.project-folder::before {
  content: '';
  position: absolute;
  top: -6px;
  left: 25px;
  width: 80px;
  height: 20px;
  background-color: inherit;
  border-top-left-radius: 10px;
  border-top-right-radius: 10px;
  opacity: 0.8;
}
.project-folder-icon { font-size: 2.8rem; opacity: 0.7; }
.project-folder-title { font-weight: 600; font-size: 1.2rem; }
.project-folder-details { font-size: 1rem; opacity: 0.9; }

.folder-teal { background: linear-gradient(45deg, #20c997, #1db98a); }
.folder-purple { background: linear-gradient(45deg, #6f42c1, #6238ab); }
.folder-orange { background: linear-gradient(45deg, #fd7e14, #f57002); }
.folder-red { background: linear-gradient(45deg, #dc3545, #d02434); }

/* Responsive adjustments */
.team-header-actions {
  display: flex;
  flex-direction: row;
  gap: 0.5rem;
}
@media (max-width: 768px) {
  .team-header {
    flex-direction: column;
    align-items: flex-start !important;
    gap: 1rem;
  }
  .team-header-actions {
    width: 100%;
    flex-direction: column;
  }
  .team-header-actions .btn {
    width: 100%;
  }
}
`;

function TeamDashboard() {
  const [teams, setTeams] = useState([]);
  const [currentTeam, setCurrentTeam] = useState(null);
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

    fetchTeams();
  }, []);

  const fetchTeams = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${process.env.REACT_APP_API_URL}/api/teams/my`, { headers });
      setTeams(data || []);
      if (data && data.length > 0) {
        // Set first team as default, or keep existing if already set
        setCurrentTeam(current => current || data[0]);
      }
    } catch {
      setTeams([]);
      Swal.fire('Error', 'Could not fetch teams.', 'error');
    }
    setLoading(false);
  };
  
  const fetchTeamData = () => {
    if (!currentTeam) return;
    setTaskLoading(true);
    const membersPromise = axios.get(`${process.env.REACT_APP_API_URL}/api/teams/${currentTeam.team_id}/members`, { headers });
    const tasksPromise = axios.get(`${process.env.REACT_APP_API_URL}/api/sales-tasks?team_id=${currentTeam.team_id}`, { headers });

    Promise.all([membersPromise, tasksPromise])
      .then(([membersRes, tasksRes]) => {
        // Members are only used for role check, so not setting state
        const myRole = membersRes.data?.find(m => m.id === me?.id)?.role;
        setMe(currentMe => ({...currentMe, role: myRole}));
        setTasks(tasksRes.data || []);
      })
      .catch(() => {
        Swal.fire('Error', 'Failed to load team data.', 'error');
        setTasks([]);
      })
      .finally(() => setTaskLoading(false));
  };
  
  useEffect(() => {
    fetchTeamData();
  }, [currentTeam]);

  const fetchAvailableUsers = async () => {
    try {
      const [{ data: allUsers }, { data: membersInTeam }] = await Promise.all([
        axios.get(`${process.env.REACT_APP_API_URL}/api/usersdashboard`, { headers }),
        axios.get(`${process.env.REACT_APP_API_URL}/api/teams/${currentTeam.team_id}/members`, { headers })
      ]);
      const idsInTeam = membersInTeam.map(m => m.id);
      setAvailableUsers(allUsers.filter(u => !idsInTeam.includes(u.id)));
    } catch {
      setAvailableUsers([]);
      Swal.fire('Error', 'Could not fetch available users.', 'error');
    }
  };

  const handleAddMember = async () => {
    if (!selectedUserId) return;
    try {
      await axios.post(`${process.env.REACT_APP_API_URL}/api/teams/members`, 
        { team_id: currentTeam.team_id, user_id: selectedUserId }, { headers });
      Swal.fire('Success', 'Member added successfully!', 'success');
      setShowAddModal(false);
      setSelectedUserId('');
      fetchTeamData(); // Reload data
    } catch {
      Swal.fire('Error', 'Failed to add member.', 'error');
    }
  };

  const handleEditTeam = async () => {
    if (!editTeamName) return;
    try {
      await axios.put(`${process.env.REACT_APP_API_URL}/api/teams/${currentTeam.team_id}`, { team_name: editTeamName }, { headers });
      Swal.fire('Success', 'Team name updated!', 'success');
      setShowEditModal(false);
      await fetchTeams(); // Refetch all teams to update list
      setCurrentTeam(prev => ({ ...prev, team_name: editTeamName }));
    } catch {
      Swal.fire('Error', 'Failed to update team name.', 'error');
    }
  };

  const isHead = me?.role === "head";

  const taskCounts = {
    done: tasks.filter(t => t.status === 'done').length,
    doing: tasks.filter(t => t.status === 'doing').length,
    todo: tasks.filter(t => t.status === 'todo').length,
    blocked: tasks.filter(t => t.status === 'blocked').length,
  };

  const ProjectCard = ({ title, count, color, icon }) => (
    <Col xs={12} sm={6} lg={3} className="mb-4">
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

  if (loading || !me) {
    return (
      <>
        <style>{customStyles}</style>
        <NavbarWithSidebar />
        <div className="d-flex justify-content-center align-items-center" style={{ height: '80vh' }}>
          <Spinner animation="border" />
        </div>
      </>
    );
  }

  if (teams.length === 0) {
    return (
      <>
        <style>{customStyles}</style>
        <NavbarWithSidebar />
        <Container className="py-4 text-center">
          <Card><Card.Body><h5>You are not part of any team. Please contact an administrator.</h5></Card.Body></Card>
        </Container>
      </>
    );
  }
  
  if (!currentTeam) {
     return (
      <>
        <style>{customStyles}</style>
        <NavbarWithSidebar />
        <Container className="py-4">
          <Card>
            <Card.Body>
              <h5>Please select a team to view:</h5>
              <Dropdown onSelect={(key) => setCurrentTeam(teams.find(t => String(t.team_id) === String(key)))}>
                <Dropdown.Toggle>Select Team</Dropdown.Toggle>
                <Dropdown.Menu>
                  {teams.map(team => (
                    <Dropdown.Item key={team.team_id} eventKey={team.team_id}>{team.team_name}</Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown>
            </Card.Body>
          </Card>
        </Container>
      </>
    );
  }

  return (
    <>
      <style>{customStyles}</style>
      <NavbarWithSidebar />
      <Container fluid className="p-md-4">
          {/* Team Header */}
          <Card className="shadow-sm mb-4">
            <Card.Body className="d-flex justify-content-between align-items-center team-header">
              <div className="d-flex align-items-center flex-wrap">
                <h4>
                  Team: <strong>{currentTeam?.team_name}</strong>
                </h4>
                {teams.length > 1 && (
                  <Dropdown onSelect={(key) => setCurrentTeam(teams.find(t => String(t.team_id) === String(key)))} className="ms-3">
                    <Dropdown.Toggle variant="outline-secondary" size="sm">Switch Team</Dropdown.Toggle>
                    <Dropdown.Menu>
                      {teams.map(team => (
                        <Dropdown.Item key={team.team_id} eventKey={team.team_id} active={team.team_id === currentTeam?.team_id}>
                          {team.team_name}
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Menu>
                  </Dropdown>
                )}
              </div>
              {isHead && (
                <div className="team-header-actions">
                  <Button variant="outline-primary" size="sm" onClick={() => { setEditTeamName(currentTeam.team_name); setShowEditModal(true); }}>
                    <i className="bi bi-pencil-square me-1"></i> Edit Name
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => { fetchAvailableUsers(); setShowAddModal(true); }}>
                    <i className="bi bi-person-plus-fill me-1"></i> Add Member
                  </Button>
                </div>
              )}
            </Card.Body>
          </Card>

          {/* Summary Dashboard */}
          <Row className="mb-3">
            <ProjectCard title="Done" count={taskCounts.done} color="teal" icon="bi-check2-circle" />
            <ProjectCard title="Doing" count={taskCounts.doing} color="purple" icon="bi-arrow-repeat" />
            <ProjectCard title="To Do" count={taskCounts.todo} color="orange" icon="bi-list-task" />
            <ProjectCard title="Blocked" count={taskCounts.blocked} color="red" icon="bi-slash-circle" />
          </Row>

          {/* TaskBoard */}
          <Card>
            <Card.Body>
              <h5 className="mb-3">Sales Task Board</h5>
              <TeamTask
                  teamId={currentTeam.team_id}
                  tasks={tasks}
                  loading={taskLoading}
                  reload={fetchTeamData}
                  setTasks={setTasks}
              />
            </Card.Body>
          </Card>

        {/* Modals */}
        <Modal show={showAddModal} onHide={() => setShowAddModal(false)} centered>
          <Modal.Header closeButton><Modal.Title>➕ Add Team Member</Modal.Title></Modal.Header>
          <Modal.Body>
            <Form.Group>
              <Form.Label>Select User to Add</Form.Label>
              <Form.Select value={selectedUserId} onChange={e => setSelectedUserId(e.target.value)}>
                <option value="">-- Select User --</option>
                {availableUsers.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
              </Form.Select>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowAddModal(false)}>Cancel</Button>
            <Button variant="primary" disabled={!selectedUserId} onClick={handleAddMember}>Add</Button>
          </Modal.Footer>
        </Modal>

        <Modal show={showEditModal} onHide={() => setShowEditModal(false)} centered>
          <Modal.Header closeButton><Modal.Title>✏️ Edit Team Name</Modal.Title></Modal.Header>
          <Modal.Body>
            <Form.Group>
              <Form.Label>New Team Name</Form.Label>
              <Form.Control value={editTeamName} onChange={e => setEditTeamName(e.target.value)} />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowEditModal(false)}>Cancel</Button>
            <Button variant="primary" disabled={!editTeamName} onClick={handleEditTeam}>Save</Button>
          </Modal.Footer>
        </Modal>
      </Container>
    </>
  );
}

export default TeamDashboard;