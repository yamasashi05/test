// TeamDashboard.js
import React, { useEffect, useState } from 'react';
import { Card, Spinner, Dropdown, Row, Col, Container } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import Sidebar from '../Components/Sidebar';
import TeamTask from './TeamTask';
import 'bootstrap/dist/css/bootstrap.min.css';
import "./TeamDashboard.css";

function TeamDashboard() {
  const [teams, setTeams] = useState([]);
  const [currentTeam, setCurrentTeam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState(null);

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
        <Sidebar />
         <div className="d-flex justify-content-center align-items-center" style={{ height: '80vh' }}>
           <Spinner animation="border" />
         </div>
       </>
    );
  }

  if (teams.length === 0) {
    return (
      <>
        <Sidebar />
         <Container className="py-4 text-center">
           <Card><Card.Body><h5>You are not part of any team. Please contact an administrator.</h5></Card.Body></Card>
         </Container>
       </>
    );
  }
  
  if (!currentTeam) {
     return (
      <>
        <Sidebar />
         <Container className="py-4">
           <Card>
             <Card.Body>
               <h5>No team selected. A default team will be used when available.</h5>
               <p className="mb-0 text-muted">You can switch teams using the "Switch Team" control in the header once a default team is present.</p>
             </Card.Body>
           </Card>
         </Container>
      </>
    );
  }
  
  return (
    <>
     <Sidebar />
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
                    <Dropdown.Toggle variant="outline-secondary" size="sm">สลับทีม</Dropdown.Toggle>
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
       </Container>
     </>
   );
 }
 
 export default TeamDashboard;