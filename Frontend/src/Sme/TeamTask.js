import React, { useEffect, useState, useRef } from "react";
import {
    Card, Button, Modal, Form, Spinner, Badge, OverlayTrigger, Tooltip, Row, Col, InputGroup
} from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { io } from "socket.io-client";
dayjs.extend(utc);
dayjs.extend(timezone);

const STATUS_LIST = [
    { key: "todo", label: "To do", color: "secondary" },
    { key: "doing", label: "Doing", color: "info" },
    { key: "done", label: "Done", color: "success" },
    { key: "blocked", label: "Blocked", color: "danger" },
];

function TaskTeam({ teamId: teamIdProp }) {
    const [teamId] = useState(teamIdProp || "");
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [modalType, setModalType] = useState("create");
    const [taskForm, setTaskForm] = useState({
        name_task: "",
        status: "todo",
        due_date: "",
        timetracking: "",
        notes: "",
        assignees: [],
        checklists: []
    });
    const [currentTaskId, setCurrentTaskId] = useState(null);
    const [showChecklistModal, setShowChecklistModal] = useState(false);
    const [newChecklist, setNewChecklist] = useState("");
    const [quickChecklist, setQuickChecklist] = useState({});
    const [users, setUsers] = useState([]);
    const [filterStatus, setFilterStatus] = useState("");
    const [filterAssignee, setFilterAssignee] = useState("");
    const [filterDue, setFilterDue] = useState("");
    const socketRef = useRef(null);

    const token = localStorage.getItem("token");
    const headers = { Authorization: `Bearer ${token}` };

    function formatThaiDate(dateString) {
        if (!dateString) return '-';
        return dayjs.utc(dateString).tz('Asia/Bangkok').format('DD/MM/YYYY');
    }
    function formatDateForInput(dateString) {
        if (!dateString) return '';
        return dayjs.utc(dateString).tz('Asia/Bangkok').format('YYYY-MM-DD');
    }
    function daysLeft(dateString) {
        if (!dateString) return null;
        const today = dayjs().tz('Asia/Bangkok').startOf('day');
        const due = dayjs.utc(dateString).tz('Asia/Bangkok').startOf('day');
        return due.diff(today, 'day');
    }

    // === Socket.io Setup ===
    useEffect(() => {
        if (!socketRef.current) {
            socketRef.current = io(process.env.REACT_APP_API_URL, {
                transports: ['websocket'],
                auth: { token }
            });
        }
        if (teamId) {
            socketRef.current.emit("join-team", teamId);
        }
        socketRef.current.on("tasks:update", (data) => {
            if (data.teamId === teamId) reload(true); // <<<< no spinner
        });
        return () => {
            if (teamId && socketRef.current) {
                socketRef.current.emit("leave-team", teamId);
            }
            socketRef.current.off("tasks:update");
        };
        // eslint-disable-next-line
    }, [teamId]);

    // === Load users, tasks ===
    useEffect(() => {
        axios.get(`${process.env.REACT_APP_API_URL}/api/usersdashboard`, { headers })
            .then(res => setUsers(res.data || []))
            .catch(() => setUsers([]));
    }, []);

    useEffect(() => { reload(); }, [teamId]);

    const reload = async (quiet = false) => {
        if (!teamId) return;
        if (!quiet) setLoading(true);
        try {
            const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/sales-tasks?team_id=${teamId}`, { headers });
            setTasks(res.data);
        } catch {
            setTasks([]);
        } finally {
            if (!quiet) setLoading(false);
        }
    };


    // ... (code modal/taskForm/CRUD ด้านล่างเหมือนเดิม)

    const openModal = (type, task) => {
        setModalType(type);
        setShowModal(true);
        if (type === "edit" && task) {
            setCurrentTaskId(task.id);
            setTaskForm({
                ...task,
                assignees: task.assignees?.map(a => a.user_id) || [],
                checklists: task.checklists || [],
                due_date: formatDateForInput(task.due_date)
            });
        } else {
            setCurrentTaskId(null);
            setTaskForm({
                name_task: "",
                status: "todo",
                due_date: "",
                timetracking: "",
                notes: "",
                assignees: [],
                checklists: []
            });
        }
    };
    const refreshModalChecklist = async (taskId) => {
        try {
            const { data } = await axios.get(`${process.env.REACT_APP_API_URL}/api/sales-tasks/${taskId}`, { headers });
            setTaskForm(form => ({
                ...form,
                checklists: data.checklists || [],
            }));
        } catch { }
    };

    const emitUpdate = () => {
        // ให้ backend emit 'tasks:update' ทันทีหลัง action (หรือจะ emit ที่นี่ก็ได้ ถ้าทำ socket.io ตรง frontend+backend)
        if (socketRef.current && teamId) {
            socketRef.current.emit("tasks:update", { teamId });
        }
    };

    // ==== CRUD Task + Checklist (emit update หลัง success) ====
    const handleSaveTask = async () => {
        if (!taskForm.name_task) {
            Swal.fire("กรอกชื่องานก่อน", "", "warning");
            return;
        }
        try {
            if (modalType === "create") {
                await axios.post(
                    `${process.env.REACT_APP_API_URL}/api/sales-tasks`,
                    { ...taskForm, team_id: teamId, assignees: taskForm.assignees },
                    { headers }
                );
                Swal.fire("สำเร็จ", "สร้างงานแล้ว", "success");
            } else if (modalType === "edit" && currentTaskId) {
                await axios.put(
                    `${process.env.REACT_APP_API_URL}/api/sales-tasks/${currentTaskId}`,
                    {
                        name_task: taskForm.name_task,
                        status: taskForm.status,
                        due_date: taskForm.due_date,
                        timetracking: taskForm.timetracking,
                        notes: taskForm.notes
                    },
                    { headers }
                );
                await axios.delete(
                    `${process.env.REACT_APP_API_URL}/api/sales-tasks/${currentTaskId}/assignees/all`, { headers }
                );
                if (taskForm.assignees.length > 0) {
                    await Promise.all(
                        taskForm.assignees.map(uid =>
                            axios.post(
                                `${process.env.REACT_APP_API_URL}/api/sales-tasks/${currentTaskId}/assignees`,
                                { user_id: uid },
                                { headers }
                            )
                        )
                    );
                }
                Swal.fire("สำเร็จ", "อัปเดตงานแล้ว", "success");
            }
            setShowModal(false);
            // **ไม่ต้อง reload() ตรงนี้**
            // emitUpdate(); // ไม่จำเป็น ถ้า backend broadcast อยู่แล้ว
        } catch {
            Swal.fire("ผิดพลาด", "บันทึกไม่สำเร็จ", "error");
        }
    };


    const handleDeleteTask = async (taskId) => {
        const confirm = await Swal.fire({
            title: "ยืนยันลบงาน?",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "ลบ",
            cancelButtonText: "ยกเลิก",
        });
        if (!confirm.isConfirmed) return;
        try {
            await axios.delete(`${process.env.REACT_APP_API_URL}/api/sales-tasks/${taskId}`, { headers });
            emitUpdate();
            reload();
        } catch {
            Swal.fire("ผิดพลาด", "ลบงานไม่สำเร็จ", "error");
        }
    };

    // ======== Checklist ==========
    const handleAddChecklist = async () => {
        if (!newChecklist.trim()) return;
        try {
            await axios.post(
                `${process.env.REACT_APP_API_URL}/api/sales-tasks/${currentTaskId}/checklists`,
                { title: newChecklist },
                { headers }
            );
            setNewChecklist("");
            setShowChecklistModal(false);
            refreshModalChecklist(currentTaskId);
            emitUpdate();
            reload();
        } catch {
            Swal.fire("ผิดพลาด", "เพิ่ม checklist ไม่สำเร็จ", "error");
        }
    };

    const handleToggleChecklist = async (taskId, checklist) => {
        try {
            await axios.patch(
                `${process.env.REACT_APP_API_URL}/api/sales-tasks/checklists/${checklist.id}`,
                { is_done: !checklist.is_done },
                { headers }
            );
            refreshModalChecklist(taskId);
            emitUpdate();
            reload();
        } catch {
            Swal.fire("ผิดพลาด", "เปลี่ยนสถานะไม่สำเร็จ", "error");
        }
    };

    const handleDeleteChecklist = async (checklistId) => {
        try {
            await axios.delete(
                `${process.env.REACT_APP_API_URL}/api/sales-tasks/checklists/${checklistId}`,
                { headers }
            );
            refreshModalChecklist(currentTaskId);
            emitUpdate();
            reload();
        } catch {
            Swal.fire("ผิดพลาด", "ลบ checklist ไม่สำเร็จ", "error");
        }
    };

    // ===== Mark all checklist (Modal) =====
    const handleMarkAllChecklist = async (isDone) => {
        if (!taskForm.checklists.length) return;
        await Promise.all(
            taskForm.checklists
                .filter(c => !!c.is_done !== isDone)
                .map(c => axios.patch(
                    `${process.env.REACT_APP_API_URL}/api/sales-tasks/checklists/${c.id}`,
                    { is_done: isDone },
                    { headers }
                ))
        );
        refreshModalChecklist(currentTaskId);
        emitUpdate();
        reload();
    };

    // ===== Quick Add Checklist ใน Card =====
    const handleQuickChecklistInput = (taskId, value) => {
        setQuickChecklist((prev) => ({ ...prev, [taskId]: value }));
    };
    const handleQuickChecklistAdd = async (taskId) => {
        const val = quickChecklist[taskId];
        if (!val || !val.trim()) return;
        try {
            await axios.post(
                `${process.env.REACT_APP_API_URL}/api/sales-tasks/${taskId}/checklists`,
                { title: val },
                { headers }
            );
            setQuickChecklist(prev => ({ ...prev, [taskId]: "" }));
            emitUpdate();
            reload();
        } catch {
            Swal.fire("ผิดพลาด", "เพิ่ม checklist ไม่สำเร็จ", "error");
        }
    };

    // ===== Remove assignee =====
    const handleRemoveAssignee = async (taskId, userId) => {
        try {
            await axios.delete(
                `${process.env.REACT_APP_API_URL}/api/sales-tasks/${taskId}/assignees/${userId}`,
                { headers }
            );
            emitUpdate();
            reload();
        } catch {
            Swal.fire("ผิดพลาด", "ลบผู้รับงานไม่สำเร็จ", "error");
        }
    };

    // ====== Filtered Tasks ======
    const filteredTasks = tasks.filter(t => {
        let match = true;
        if (filterStatus && t.status !== filterStatus) match = false;
        if (filterAssignee && !(t.assignees || []).some(a => a.user_id == filterAssignee)) match = false;
        if (filterDue) {
            const due = t.due_date ? dayjs.utc(t.due_date).tz('Asia/Bangkok') : null;
            const today = dayjs().tz('Asia/Bangkok').startOf('day');
            if (filterDue === "overdue" && (!due || due.isAfter(today))) match = false;
            if (filterDue === "today" && (!due || !due.isSame(today, 'day'))) match = false;
            if (filterDue === "future" && (!due || due.isBefore(today))) match = false;
        }
        return match;
    });

    // ====== Kanban Group by Status ======
    const tasksByStatus = STATUS_LIST.reduce((acc, s) => {
        acc[s.key] = filteredTasks.filter(t => t.status === s.key);
        return acc;
    }, {});

    // ===== Move Task to another status =====
    const moveTaskStatus = async (taskId, newStatus) => {
        await axios.put(
            `${process.env.REACT_APP_API_URL}/api/sales-tasks/${taskId}`,
            { status: newStatus },
            { headers }
        );
        emitUpdate();
        reload();
    };

    // ===== UI =====
    if (!teamId) {
        return <div className="text-danger text-center py-3">กรุณาระบุ teamId</div>;
    }
    if (loading) {
        return (
            <div className="text-center py-5">
                <Spinner />
            </div>
        );
    }
    return (
        <div className="container py-4" style={{ background: "#f8fafc", borderRadius: 16, minHeight: "100vh" }}>
            {/* === Filter/Search bar === */}
            <Card className="mb-4 shadow-sm border-0" style={{ borderRadius: 14 }}>
                <Card.Body>
                    <Row className="g-2 align-items-center">
                        <Col xs={12} md="auto">
                            <Form.Select
                                value={filterStatus}
                                onChange={e => setFilterStatus(e.target.value)}
                                className="rounded-pill"
                                style={{ minWidth: 120 }}
                            >
                                <option value="">ทุกสถานะ</option>
                                {STATUS_LIST.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                            </Form.Select>
                        </Col>
                        <Col xs={12} md="auto">
                            <Form.Select
                                value={filterAssignee}
                                onChange={e => setFilterAssignee(e.target.value)}
                                className="rounded-pill"
                                style={{ minWidth: 140 }}
                            >
                                <option value="">ผู้รับงานทุกคน</option>
                                {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                            </Form.Select>
                        </Col>
                        <Col xs={12} md="auto">
                            <Form.Select
                                value={filterDue}
                                onChange={e => setFilterDue(e.target.value)}
                                className="rounded-pill"
                                style={{ minWidth: 120 }}
                            >
                                <option value="">ทุกกำหนด</option>
                                <option value="overdue">เลยกำหนด</option>
                                <option value="today">ครบวันนี้</option>
                                <option value="future">อนาคต</option>
                            </Form.Select>
                        </Col>
                        <Col xs={12} md="auto">
                            <Button
                                variant="outline-secondary"
                                size="sm"
                                className="rounded-pill px-3"
                                onClick={() => { setFilterStatus(""); setFilterAssignee(""); setFilterDue(""); }}
                            >
                                <i className="bi bi-x-circle me-1"></i> ล้างตัวกรอง
                            </Button>
                        </Col>
                        <Col className="d-flex justify-content-end">
                            <Button
                                size="lg"
                                className="rounded-pill px-4 shadow"
                                style={{ fontWeight: 600, letterSpacing: 1 }}
                                onClick={() => openModal("create")}
                            >
                                <i className="bi bi-plus-circle me-2"></i> เพิ่มงานใหม่
                            </Button>
                        </Col>
                    </Row>
                </Card.Body>
            </Card>

            {/* ===== Card List ===== */}
            <Row className="g-4">
                {filteredTasks.length === 0 && (
                    <Col xs={12}>
                        <div className="text-muted text-center mt-5">
                            <i className="bi bi-clipboard-x fs-2"></i>
                            <div>ไม่มีงาน</div>
                        </div>
                    </Col>
                )}
                {filteredTasks.map((t) => {
                    const status = STATUS_LIST.find(s => s.key === t.status);
                    return (
                        <Col key={t.id} xs={12} md={6} lg={4}>
                            <Card className="mb-3 border-0 shadow-sm" style={{ borderRadius: 14, background: "#fff" }}>
                                <Card.Body>
                                    <div className="d-flex justify-content-between align-items-center mb-2">
                                        <Badge
                                            bg={status?.color || "secondary"}
                                            className="text-uppercase"
                                            style={{ fontSize: 12, borderRadius: 6 }}
                                        >
                                            {status?.label || t.status}
                                        </Badge>
                                        <OverlayTrigger
                                            overlay={
                                                <Tooltip>
                                                    {t.due_date
                                                        ? `ครบกำหนด ${formatThaiDate(t.due_date)} (${daysLeft(t.due_date)} วัน)`
                                                        : "ไม่กำหนดวัน"}
                                                </Tooltip>
                                            }
                                        >
                                            <small className="text-muted">
                                                <i className="bi bi-calendar-event me-1"></i>
                                                {formatThaiDate(t.due_date)}
                                            </small>
                                        </OverlayTrigger>
                                    </div>
                                    <Card.Title className="mb-2 fs-5" style={{ fontWeight: 600 }}>
                                        {t.name_task}
                                    </Card.Title>
                                    <div className="mb-2">
                                        <span className="fw-bold">ผู้รับงาน: </span>
                                        {t.assignees && t.assignees.length > 0 ? (
                                            t.assignees.map((a) => (
                                                <Badge
                                                    key={a.user_id}
                                                    bg="light"
                                                    text="dark"
                                                    className="me-1 mb-1 border"
                                                    style={{ borderRadius: 8, fontSize: 13, padding: "4px 10px" }}
                                                >
                                                    <i className="bi bi-person-circle me-1"></i>
                                                    {a.username}
                                                    <Button
                                                        size="sm"
                                                        variant="link"
                                                        className="p-0 ms-1 text-danger"
                                                        onClick={() => handleRemoveAssignee(t.id, a.user_id)}
                                                        title="ลบ"
                                                        style={{ fontSize: "0.9em" }}
                                                    >
                                                        <i className="bi bi-x-circle"></i>
                                                    </Button>
                                                </Badge>
                                            ))
                                        ) : (
                                            <span className="text-muted">-</span>
                                        )}
                                    </div>
                                    <div className="mb-2">
                                        <span className="fw-bold">Checklist: </span>
                                        <span>
                                            {t.checklists?.filter((c) => c.is_done).length || 0}/
                                            {t.checklists?.length || 0}
                                        </span>
                                    </div>
                                    <div className="mb-2">
                                        <span className="fw-bold">เวลา: </span>
                                        {t.timetracking || "-"} <span className="text-muted">ชม.</span>
                                    </div>
                                    <div className="mb-2">
                                        <span className="fw-bold">โน้ต: </span>
                                        <span className="text-muted">{t.notes || "-"}</span>
                                    </div>
                                    {/* Checklist preview */}
                                    {t.checklists && t.checklists.length > 0 && (
                                        <div className="bg-light rounded p-2 mb-2 border" style={{ fontSize: 13 }}>
                                            <ul className="list-unstyled mb-0 small">
                                                {t.checklists.slice(0, 3).map((c) => (
                                                    <li key={c.id} className="d-flex align-items-center">
                                                        <Form.Check
                                                            type="checkbox"
                                                            checked={!!c.is_done}
                                                            onChange={() => handleToggleChecklist(t.id, c)}
                                                            label={
                                                                <span className={c.is_done ? "text-success text-decoration-line-through" : ""}>
                                                                    {c.title}
                                                                </span>
                                                            }
                                                            className="me-2"
                                                        />
                                                        <Button
                                                            size="sm"
                                                            variant="link"
                                                            className="p-0 text-danger"
                                                            onClick={() => handleDeleteChecklist(c.id)}
                                                            title="ลบ"
                                                            style={{ fontSize: "0.9em" }}
                                                        >
                                                            <i className="bi bi-x-circle"></i>
                                                        </Button>
                                                    </li>
                                                ))}
                                                {t.checklists.length > 3 && (
                                                    <li className="text-muted small">...ดูเพิ่มเติมใน "แก้ไข"</li>
                                                )}
                                            </ul>
                                        </div>
                                    )}
                                    <InputGroup size="sm" className="mb-2">
                                        <Form.Control
                                            placeholder="เพิ่ม checklist"
                                            value={quickChecklist[t.id] || ""}
                                            onChange={e => handleQuickChecklistInput(t.id, e.target.value)}
                                            onKeyDown={e => {
                                                if (e.key === 'Enter') handleQuickChecklistAdd(t.id);
                                            }}
                                            style={{ borderRadius: 8 }}
                                        />
                                        <Button
                                            size="sm"
                                            variant="outline-success"
                                            onClick={() => handleQuickChecklistAdd(t.id)}
                                            style={{ borderRadius: 8 }}
                                        >
                                            <i className="bi bi-plus-circle"></i>
                                        </Button>
                                    </InputGroup>
                                    {/* ปุ่มแก้ไข/ลบ */}
                                    <div className="d-flex justify-content-end mt-2">
                                        <Button
                                            variant="outline-primary"
                                            size="sm"
                                            className="me-1 rounded-pill"
                                            onClick={() => openModal("edit", t)}
                                        >
                                            <i className="bi bi-pencil-square"></i> แก้ไข
                                        </Button>
                                        <Button
                                            variant="outline-danger"
                                            size="sm"
                                            className="rounded-pill"
                                            onClick={() => handleDeleteTask(t.id)}
                                        >
                                            <i className="bi bi-trash"></i> ลบ
                                        </Button>
                                    </div>
                                </Card.Body>
                            </Card>
                        </Col>
                    );
                })}
            </Row>

            {/* Modal Create/Edit Task */}
            <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
                <Modal.Header closeButton>
                    <Modal.Title>
                        {modalType === "create" ? "สร้างงานใหม่" : "แก้ไขงาน"}
                    </Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Row>
                        {/* ฝั่งซ้าย: ฟอร์มหลัก */}
                        <Col md={7}>
                            <Form.Group className="mb-3">
                                <Form.Label>ชื่องาน</Form.Label>
                                <Form.Control
                                    value={taskForm.name_task}
                                    onChange={e =>
                                        setTaskForm(f => ({ ...f, name_task: e.target.value }))
                                    }
                                    className="rounded-pill"
                                />
                            </Form.Group>
                            <Form.Group className="mb-3">
                                <Form.Label>สถานะ</Form.Label>
                                <Form.Select
                                    value={taskForm.status}
                                    onChange={e =>
                                        setTaskForm(f => ({ ...f, status: e.target.value }))
                                    }
                                    className="rounded-pill"
                                >
                                    {STATUS_LIST.map(s => (
                                        <option key={s.key} value={s.key}>{s.label}</option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                            <Form.Group className="mb-3">
                                <Form.Label>ครบกำหนด</Form.Label>
                                <Form.Control
                                    type="date"
                                    value={taskForm.due_date || ""}
                                    onChange={e =>
                                        setTaskForm(f => ({ ...f, due_date: e.target.value }))
                                    }
                                    className="rounded-pill"
                                />
                            </Form.Group>
                            <Form.Group className="mb-3">
                                <Form.Label>เวลา (ชม.)</Form.Label>
                                <Form.Control
                                    type="number"
                                    value={taskForm.timetracking || ""}
                                    onChange={e =>
                                        setTaskForm(f => ({ ...f, timetracking: e.target.value }))
                                    }
                                    className="rounded-pill"
                                />
                            </Form.Group>
                            <Form.Group className="mb-3">
                                <Form.Label>โน้ต</Form.Label>
                                <Form.Control
                                    as="textarea"
                                    value={taskForm.notes || ""}
                                    onChange={e =>
                                        setTaskForm(f => ({ ...f, notes: e.target.value }))
                                    }
                                    rows={3}
                                    style={{ borderRadius: 12 }}
                                />
                            </Form.Group>
                            <Form.Group className="mb-3">
                                <Form.Label>ผู้รับผิดชอบ (เลือกหลายคนได้)</Form.Label>
                                <Form.Select
                                    multiple
                                    value={taskForm.assignees}
                                    onChange={e => {
                                        const options = e.target.options;
                                        const selected = [];
                                        for (let i = 0; i < options.length; i++) {
                                            if (options[i].selected) selected.push(Number(options[i].value));
                                        }
                                        setTaskForm(f => ({ ...f, assignees: selected }));
                                    }}
                                    style={{ borderRadius: 12, minHeight: 90 }}
                                >
                                    {users.map(u => (
                                        <option key={u.id} value={u.id}>{u.username}</option>
                                    ))}
                                </Form.Select>
                            </Form.Group>
                        </Col>
                        {/* ฝั่งขวา: Checklist */}
                        <Col md={5} className="border-start ps-4">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                                <b>Checklist</b>
                                {modalType === "edit" && (
                                    <span>
                                        <Button
                                            size="sm"
                                            variant="outline-success"
                                            className="rounded-pill"
                                            onClick={() => setShowChecklistModal(true)}
                                        >
                                            <i className="bi bi-plus-lg"></i> เพิ่ม
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline-secondary"
                                            className="ms-2 rounded-pill"
                                            onClick={() => handleMarkAllChecklist(true)}
                                            title="ติ๊กครบ"
                                        >
                                            <i className="bi bi-check2-square"></i>
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline-secondary"
                                            className="ms-1 rounded-pill"
                                            onClick={() => handleMarkAllChecklist(false)}
                                            title="เคลียร์ติ๊ก"
                                        >
                                            <i className="bi bi-x-square"></i>
                                        </Button>
                                    </span>
                                )}
                            </div>
                            {modalType === "edit" && taskForm.checklists && (
                                <ul className="list-unstyled">
                                    {taskForm.checklists.map((c) => (
                                        <li key={c.id} className="d-flex align-items-center mb-1">
                                            <Form.Check
                                                type="checkbox"
                                                checked={!!c.is_done}
                                                onChange={async () => {
                                                    await handleToggleChecklist(currentTaskId, c);
                                                    refreshModalChecklist(currentTaskId);
                                                }}
                                                label={
                                                    <span className={c.is_done ? "text-success text-decoration-line-through" : ""}>
                                                        {c.title}
                                                    </span>
                                                }
                                                className="me-2 flex-grow-1"
                                            />
                                            <Button
                                                size="sm"
                                                variant="link"
                                                className="p-0 text-danger"
                                                onClick={async () => {
                                                    await handleDeleteChecklist(c.id);
                                                    refreshModalChecklist(currentTaskId);
                                                }}
                                                title="ลบ"
                                                style={{ fontSize: "1.1em" }}
                                            >
                                                <i className="bi bi-x-circle"></i>
                                            </Button>
                                        </li>
                                    ))}
                                    {taskForm.checklists.length === 0 && (
                                        <li className="text-muted">- ไม่มี checklist -</li>
                                    )}
                                </ul>
                            )}
                        </Col>
                    </Row>
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" className="rounded-pill px-4" onClick={() => setShowModal(false)}>
                        ยกเลิก
                    </Button>
                    <Button variant="primary" className="rounded-pill px-4" onClick={handleSaveTask}>
                        {modalType === "create" ? "สร้าง" : "บันทึก"}
                    </Button>
                </Modal.Footer>
            </Modal>

            {/* Modal Add Checklist */}
            <Modal show={showChecklistModal} onHide={() => setShowChecklistModal(false)} centered>
                <Modal.Header closeButton>
                    <Modal.Title>เพิ่ม Checklist</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <Form.Control
                        value={newChecklist}
                        onChange={e => setNewChecklist(e.target.value)}
                        placeholder="รายละเอียด checklist"
                        onKeyDown={e => { if (e.key === "Enter") handleAddChecklist(); }}
                        className="rounded-pill"
                    />
                </Modal.Body>
                <Modal.Footer>
                    <Button variant="secondary" className="rounded-pill px-4" onClick={() => setShowChecklistModal(false)}>
                        ยกเลิก
                    </Button>
                    <Button variant="primary" className="rounded-pill px-4" onClick={handleAddChecklist}>
                        เพิ่ม
                    </Button>
                </Modal.Footer>
            </Modal>
        </div>
    );
}

export default TaskTeam;
