import React, { useEffect, useState } from 'react';
import { Card, Spinner, Dropdown, Button, Modal, Form } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import NavbarWithSidebar from './NavbarWithSidebar';
import TaskTeam from './TeamTask'; // <- เพิ่มที่ด้านบน

function TeamDashboard() {
    const [teams, setTeams] = useState([]);
    const [currentTeam, setCurrentTeam] = useState(null);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);

    const [me, setMe] = useState(null);           // ข้อมูล user login
    const [showAddModal, setShowAddModal] = useState(false);
    const [availableUsers, setAvailableUsers] = useState([]);
    const [selectedUserId, setSelectedUserId] = useState('');
    const [showEditModal, setShowEditModal] = useState(false);
    const [editTeamName, setEditTeamName] = useState('');

    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    // โหลด user login
    useEffect(() => {
        axios.get(`${process.env.REACT_APP_API_URL}/api/me`, { headers })
            .then(res => setMe(res.data))
            .catch(() => setMe(null));
        // eslint-disable-next-line
    }, []);

    // ดึงทีมที่ user สังกัด
    useEffect(() => {
        const fetchTeams = async () => {
            setLoading(true);
            try {
                const { data } = await axios.get(`${process.env.REACT_APP_API_URL}/api/teams/my`, { headers });
                setTeams(data || []);
                if (data.length === 1) setCurrentTeam(data[0]);
            } catch {
                setTeams([]);
            }
            setLoading(false);
        };
        fetchTeams();
    }, []);

    // เมื่อเลือกทีม โหลดสมาชิก
    useEffect(() => {
        if (!currentTeam) return;
        const fetchMembers = async () => {
            setLoading(true);
            try {
                const { data } = await axios.get(
                    `${process.env.REACT_APP_API_URL}/api/teams/${currentTeam.team_id}/members`, { headers }
                );
                setMembers(data || []);
            } catch {
                setMembers([]);
            }
            setLoading(false);
        };
        fetchMembers();
    }, [currentTeam]);

    // ดึง user ที่ยังไม่อยู่ในทีม (สำหรับ modal เพิ่มสมาชิก)
    const fetchAvailableUsers = async () => {
        try {
            const { data } = await axios.get(`${process.env.REACT_APP_API_URL}/api/usersdashboard`, { headers });
            // filter เฉพาะ user ที่ไม่อยู่ในทีมนี้แล้ว
            const idsInTeam = members.map(u => u.id);
            setAvailableUsers(data.filter(u => !idsInTeam.includes(u.id)));
        } catch {
            setAvailableUsers([]);
        }
    };

    // เช็คว่าเป็นหัวหน้าทีมของทีมนี้หรือไม่
    const isHead = () => {
        if (!me || !members || !currentTeam) return false;
        // ค้นหาตัวเองในสมาชิกทีมนี้แล้วเช็ค role
        const found = members.find(u => u.id === me.id);
        return found && found.role === "head";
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
            fetchAvailableUsers();
            // reload members
            const { data } = await axios.get(
                `${process.env.REACT_APP_API_URL}/api/teams/${currentTeam.team_id}/members`, { headers }
            );
            setMembers(data || []);
        } catch {
            Swal.fire('ผิดพลาด', 'เพิ่มสมาชิกไม่สำเร็จ', 'error');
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
        if (!confirm.isConfirmed) return;
        try {
            await axios.delete(`${process.env.REACT_APP_API_URL}/api/team-users`, {
                headers,
                data: { team_id: currentTeam.team_id, user_id: userId }
            });


            console.log('ลบสมาชิกสำเร็จ:', userId);
            Swal.fire('สำเร็จ', 'ลบสมาชิกเรียบร้อย', 'success');
            // reload members
            const { data } = await axios.get(
                `${process.env.REACT_APP_API_URL}/api/teams/${currentTeam.team_id}/members`, { headers }
            );
            setMembers(data || []);


        } catch {
            Swal.fire('ผิดพลาด', 'ลบสมาชิกไม่สำเร็จ', 'error');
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
            // reload teams list
            const { data } = await axios.get(`${process.env.REACT_APP_API_URL}/api/teams/my`, { headers });
            setTeams(data || []);
        } catch {
            Swal.fire('ผิดพลาด', 'แก้ไขชื่อทีมไม่สำเร็จ', 'error');
        }
    };

    if (loading || !me) {
        return (
            <>
                <NavbarWithSidebar />
                <div className="text-center py-5"><Spinner /></div>
            </>
        );
    }

    // ถ้ายังไม่เลือกทีม และมีหลายทีม
    if (!currentTeam && teams.length > 1) {
        return (
            <>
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

    // ถ้าไม่มีทีมเลย
    if (teams.length === 0) {
        return (
            <>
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

    // โชว์ dashboard ทีมปัจจุบัน
    return (
        <>
            <NavbarWithSidebar />
            <div className="container py-4">
                <Card className="shadow mb-4">
                    <Card.Body className="d-flex justify-content-between align-items-center">
                        <div>
                            <h4>
                                ทีม: <b>{currentTeam?.team_name}</b>
                                <span className="text-muted ms-3">team_id: {currentTeam?.team_id}</span>
                            </h4>
                        </div>
                        {isHead() && (
                            <div>
                                <Button variant="primary" className="me-2"
                                    onClick={() => { setEditTeamName(currentTeam.team_name); setShowEditModal(true); }}>
                                    ✏️ แก้ไขชื่อทีม
                                </Button>
                                <Button variant="success"
                                    onClick={() => { setShowAddModal(true); fetchAvailableUsers(); }}>
                                    ➕ เพิ่มสมาชิก
                                </Button>
                            </div>
                        )}
                    </Card.Body>
                </Card>

                <Card>
                    <Card.Body>
                        <h6>สมาชิกทีมนี้:</h6>
                        <ul>
                            {members.map(m => (
                                <li key={m.id}>
                                    {m.username} {m.role === 'head' && <b>(หัวหน้าทีม)</b>}
                                    {isHead() && m.id !== me.id && (
                                        <Button variant="danger" size="sm" className="ms-2"
                                            onClick={() => handleRemoveMember(m.id)}>ลบ</Button>
                                    )}
                                </li>
                            ))}
                        </ul>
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

            {/* Modal แก้ไขชื่อทีม */}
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

            {/* =========== เพิ่มบอร์ดงาน (TaskTeam) =========== */}
            <Card className="mt-4">
                <Card.Body>
                    <h5>บอร์ดงานฝ่ายขาย (Task Board)</h5>
                    {currentTeam?.team_id && (
                        <TaskTeam teamId={currentTeam.team_id} />
                    )}
                </Card.Body>
            </Card>
        {/* </div > */}
        </>
    );
}

export default TeamDashboard;
