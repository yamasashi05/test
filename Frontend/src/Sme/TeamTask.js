<<<<<<< HEAD
import React, { useEffect, useState, useRef } from "react";
=======
// TeamTask.js
import React, { useEffect, useState } from "react";
>>>>>>> origin/feature/taxmonthselected
import {
  Card, Button, Modal, Form, Spinner, Badge, OverlayTrigger, Tooltip,
  Row, Col, InputGroup, Table, ProgressBar
} from "react-bootstrap";
import axios from "axios";
import Swal from "sweetalert2";
<<<<<<< HEAD
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { io } from "socket.io-client";
=======
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
>>>>>>> origin/feature/taxmonthselected
dayjs.extend(utc);
dayjs.extend(timezone);

const STATUS_LIST = [
  { key: "todo", label: "To do", color: "secondary" },
  { key: "doing", label: "Doing", color: "info" },
  { key: "done", label: "Done", color: "success" },
  { key: "blocked", label: "Blocked", color: "danger" },
];

function TeamTask({ teamId, tasks, loading, reload, setTasks }) {
  const [searchTerm, setSearchTerm] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState("create");
  const [taskForm, setTaskForm] = useState({
    name_task: "",
    status: "todo",
    due_date: "",
    notes: "",
    assignees: [],
    checklists: []
  });
  const [currentTaskId, setCurrentTaskId] = useState(null);

  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [newChecklist, setNewChecklist] = useState("");

  const [users, setUsers] = useState([]);
  const [filterStatus, setFilterStatus] = useState("");
  const [filterAssignee, setFilterAssignee] = useState("");
  const [filterDue, setFilterDue] = useState("");

  const token = localStorage.getItem("token");
  const headers = { Authorization: `Bearer ${token}` };

  function formatThaiDate(dateString) {
    if (!dateString) return "-";
    return dayjs.utc(dateString).tz("Asia/Bangkok").format("DD/MM/YYYY");
  }
  function formatDateForInput(dateString) {
    if (!dateString) return "";
    return dayjs.utc(dateString).tz("Asia/Bangkok").format("YYYY-MM-DD");
  }
  function daysLeft(dateString) {
    if (!dateString) return null;
    const today = dayjs().tz("Asia/Bangkok").startOf("day");
    const due = dayjs.utc(dateString).tz("Asia/Bangkok").startOf("day");
    return due.diff(today, "day");
  }

  useEffect(() => {
    let mounted = true;
    axios.get(`${process.env.REACT_APP_API_URL}/api/usersdashboard`, { headers })
      .then(res => {
        if (!mounted) return;
        setUsers(res.data || []);
      })
      .catch(() => { if (mounted) setUsers([]); });
    return () => { mounted = false; };
  }, []);
  
  const openModal = (type = "create", task = null) => {
    setModalType(type);
    if (type === "edit" && task) {
      setCurrentTaskId(task.id);
      setTaskForm({
        name_task: task.name_task || task.name || "",
        status: task.status || "todo",
        due_date: formatDateForInput(task.due_date),
        notes: task.notes || "",
        assignees: (task.assignees || []).map(a => a.user_id),
        checklists: task.checklists || []
      });
    } else {
      setCurrentTaskId(null);
      setTaskForm({
        name_task: "",
        status: "todo",
        due_date: "",
        notes: "",
        assignees: [],
        checklists: []
      });
    }
    setShowModal(true);
  };

  const handleSaveTask = async () => {
    if (!taskForm.name_task || taskForm.name_task.trim() === "") {
      Swal.fire("กรอกชื่องานก่อน", "", "warning");
      return;
    }

    try {
      if (modalType === "create") {
        // **FIX**: Combine task and checklist creation into a single API call.
        // This makes the operation atomic and more reliable.
        const payload = {
          team_id: teamId,
          name_task: taskForm.name_task,
          status: taskForm.status,
          due_date: taskForm.due_date || null,
          notes: taskForm.notes,
          assignees: taskForm.assignees,
          // Embed checklist data directly. The backend is expected to handle this.
          checklists: taskForm.checklists.map(c => ({ title: c.title, is_done: c.is_done }))
        };

        console.log("DEV-LOG: Creating task with embedded checklists. Payload:", payload);
        
        await axios.post(
          `${process.env.REACT_APP_API_URL}/api/sales-tasks`,
          payload,
          { headers }
        );
        
        Swal.fire("สำเร็จ", "สร้างงานแล้ว", "success");

      } else if (modalType === "edit" && currentTaskId) {
        // Edit logic remains the same as it needs to handle new and existing items separately.
        const payload = {
            name_task: taskForm.name_task,
            status: taskForm.status,
            due_date: taskForm.due_date || null,
            notes: taskForm.notes,
            assignees: taskForm.assignees
        };
        
        await axios.put(
          `${process.env.REACT_APP_API_URL}/api/sales-tasks/${currentTaskId}`,
          payload,
          { headers }
        );
        
        try {
          await axios.delete(`${process.env.REACT_APP_API_URL}/api/sales-tasks/${currentTaskId}/assignees/all`, { headers });
        } catch {}
        if (taskForm.assignees && taskForm.assignees.length > 0) {
          await Promise.all(taskForm.assignees.map(uid =>
            axios.post(`${process.env.REACT_APP_API_URL}/api/sales-tasks/${currentTaskId}/assignees`, { user_id: uid }, { headers })
          ));
        }
        
        const newChecklists = taskForm.checklists.filter(c => String(c.id).startsWith('temp-'));
        if (newChecklists.length > 0) {
            await Promise.all(newChecklists.map(c => 
                axios.post(`${process.env.REACT_APP_API_URL}/api/sales-tasks/${currentTaskId}/checklists`, 
                    { title: c.title, is_done: c.is_done }, { headers })
            ));
        }
        
        Swal.fire("สำเร็จ", "อัปเดตงานแล้ว", "success");
      }

      setShowModal(false);
      reload(); // Reload to fetch the latest data from the server
    } catch (err) {
      console.error("DEV-LOG: Save task failed:", err.response ? err.response.data : err);
      Swal.fire("ผิดพลาด", "บันทึกไม่สำเร็จ", "error");
    }
  };

  const handleDeleteTask = async (taskId) => {
    console.log("DEV-LOG: Attempting to delete task with ID:", taskId);
    const confirm = await Swal.fire({
      title: "ยืนยันลบงาน?", icon: "warning", showCancelButton: true,
      confirmButtonText: "ลบ", cancelButtonText: "ยกเลิก",
    });
<<<<<<< HEAD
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
=======
    if (!confirm.isConfirmed) return;
    try {
      await axios.delete(`${process.env.REACT_APP_API_URL}/api/sales-tasks/${taskId}`, { headers });
      console.log("DEV-LOG: Task deleted on server. Updating local state.");
      setTasks(prev => prev.filter(t => t.id !== taskId));
    } catch(err) {
      console.error("DEV-LOG: Failed to delete task:", err);
      Swal.fire("ผิดพลาด", "ลบงานไม่สำเร็จ", "error");
>>>>>>> origin/feature/taxmonthselected
    }
  };

<<<<<<< HEAD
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
=======
  const handleAddChecklist = () => {
    if (!newChecklist.trim()) return;

    const tempChecklistItem = {
        id: `temp-${Date.now()}`,
        title: newChecklist,
        is_done: false,
>>>>>>> origin/feature/taxmonthselected
    };
    setTaskForm(f => ({ ...f, checklists: [...f.checklists, tempChecklistItem] }));
    
    setNewChecklist("");
    setShowChecklistModal(false);
  };

<<<<<<< HEAD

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
=======
  const handleToggleChecklist = async (checklist) => {
    const updatedChecklist = { ...checklist, is_done: !checklist.is_done };
    const updatedChecklists = taskForm.checklists.map(c => c.id === checklist.id ? updatedChecklist : c);
    
    setTaskForm(f => ({ ...f, checklists: updatedChecklists }));

    if (!String(checklist.id).startsWith('temp-')) {
>>>>>>> origin/feature/taxmonthselected
        try {
            await axios.patch(
                `${process.env.REACT_APP_API_URL}/api/sales-tasks/checklists/${checklist.id}`,
                { is_done: updatedChecklist.is_done },
                { headers }
            );
<<<<<<< HEAD
            refreshModalChecklist(taskId);
            emitUpdate();
=======
>>>>>>> origin/feature/taxmonthselected
            reload();
        } catch (err) {
            Swal.fire("ผิดพลาด", "เปลี่ยนสถานะไม่สำเร็จ", "error");
            setTaskForm(f => ({ ...f, checklists: f.checklists.map(c => c.id === checklist.id ? checklist : c) }));
        }
    }
  };

<<<<<<< HEAD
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
=======
  const handleDeleteChecklist = async (checklistId) => {
    if (String(checklistId).startsWith('temp-')) {
        setTaskForm(f => ({...f, checklists: f.checklists.filter(c => c.id !== checklistId)}));
        return;
    }
    
    try {
        await axios.delete(`${process.env.REACT_APP_API_URL}/api/sales-tasks/checklists/${checklistId}`, { headers });
        setTaskForm(f => ({...f, checklists: f.checklists.filter(c => c.id !== checklistId)}));
    } catch {
        Swal.fire("ผิดพลาด", "ลบ checklist ไม่สำเร็จ", "error");
    }
  };

  const handleMarkAllChecklist = async (isDone) => {
    if (!taskForm.checklists || taskForm.checklists.length === 0) return;
    
    if(modalType === 'create' || taskForm.checklists.every(c => String(c.id).startsWith('temp-'))){
      const updatedChecklists = taskForm.checklists.map(c => ({...c, is_done: isDone}));
      setTaskForm(f => ({...f, checklists: updatedChecklists}));
      return;
    }

    try {
      await Promise.all(
        taskForm.checklists
          .filter(c => !!c.is_done !== isDone && !String(c.id).startsWith('temp-'))
          .map(c => axios.patch(`${process.env.REACT_APP_API_URL}/api/sales-tasks/checklists/${c.id}`, { is_done: isDone }, { headers }))
      );
      const updatedChecklists = taskForm.checklists.map(c => ({...c, is_done: isDone}));
      setTaskForm(f => ({...f, checklists: updatedChecklists}));
    } catch {
      Swal.fire("ผิดพลาด", "เปลี่ยนสถานะ checklist ไม่สำเร็จ", "error");
    }
  };

  const handleAssigneeChange = (userId) => {
    setTaskForm(f => {
      const currentAssignees = f.assignees || [];
      const newAssignees = currentAssignees.includes(userId)
        ? currentAssignees.filter(id => id !== userId)
        : [...currentAssignees, userId];
      return { ...f, assignees: newAssignees };
>>>>>>> origin/feature/taxmonthselected
    });
  };

<<<<<<< HEAD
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
=======
  const filteredTasks = tasks.filter(t => {
    const searchMatch = (t.name_task || '').toLowerCase().includes(searchTerm.toLowerCase());
    const statusMatch = filterStatus ? t.status === filterStatus : true;
    const assigneeMatch = filterAssignee ? (t.assignees || []).some(a => String(a.user_id) === String(filterAssignee)) : true;
    
    let dueMatch = true;
    if (filterDue) {
      const due = t.due_date ? dayjs.utc(t.due_date).tz('Asia/Bangkok') : null;
      const today = dayjs().tz('Asia/Bangkok').startOf('day');
      if (filterDue === "overdue" && (!due || due.isAfter(today, 'day'))) dueMatch = false;
      if (filterDue === "today" && (!due || !due.isSame(today, 'day'))) dueMatch = false;
      if (filterDue === "future" && (!due || due.isBefore(today, 'day') || due.isSame(today, 'day'))) dueMatch = false;
>>>>>>> origin/feature/taxmonthselected
    }
    return searchMatch && statusMatch && assigneeMatch && dueMatch;
  });

  if (!teamId) {
    return <div className="text-danger text-center py-3">กรุณาระบุ teamId</div>;
  }

  if (loading) {
    return <div className="text-center py-5"><Spinner /></div>;
  }

  return (
    <div className="container py-4" style={{ background: "#f8fafc", borderRadius: 12, minHeight: "300px" }}>
      {/* ... The rest of the JSX remains the same ... */}
        <Card className="mb-4 shadow-sm border-0" style={{ borderRadius: 12 }}>
        <Card.Body>
          <Row className="g-3 align-items-center">
            <Col xl={4} lg={12}>
                <InputGroup className="shadow-sm">
                    <InputGroup.Text className="bg-white border-end-0"><i className="bi bi-search"></i></InputGroup.Text>
                    <Form.Control
                        placeholder="Search tasks by name..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="border-start-0 rounded-end"
                    />
                </InputGroup>
            </Col>
            <Col xl={6} lg={12}>
              <Row className="g-2">
                <Col>
                  <Form.Select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="rounded-pill">
                    <option value="">All Statuses</option>
                    {STATUS_LIST.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </Form.Select>
                </Col>
                <Col>
                  <Form.Select value={filterAssignee} onChange={e => setFilterAssignee(e.target.value)} className="rounded-pill">
                    <option value="">All Assignees</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
                  </Form.Select>
                </Col>
                <Col>
                  <Form.Select value={filterDue} onChange={e => setFilterDue(e.target.value)} className="rounded-pill">
                    <option value="">All Due Dates</option>
                    <option value="overdue">Overdue</option>
                    <option value="today">Due Today</option>
                    <option value="future">Upcoming</option>
                  </Form.Select>
                </Col>
              </Row>
            </Col>
            <Col xl={2} lg={12} className="d-flex justify-content-end">
              <Button size="lg" className="rounded-pill px-2 shadow w-80" style={{ fontWeight: 600 }} onClick={() => openModal("create")}>
                <i className="bi bi-plus-circle me-2"></i> New Task
              </Button>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <div className="table-responsive">
        <Table className="table table-hover table-striped align-middle" style={{ borderRadius: 12, overflow: "hidden", background: "#fff" }}>
          <thead className="table-light" style={{ position: "sticky", top: 0, zIndex: 1 }}>
            <tr>
              <th style={{ width: "4%", fontWeight: 700 }}>#</th>
              <th style={{ width: "20%", fontWeight: 700 }}>Task Name</th>
              <th style={{ width: "10%", fontWeight: 700 }}>Status</th>
              <th style={{ width: "14%", fontWeight: 700 }}>Assignees</th>
              <th style={{ width: "10%", fontWeight: 700 }}>Due Date</th>
              <th style={{ width: "10%", fontWeight: 700 }}>Checklist</th>
              <th style={{ width: "7%", fontWeight: 700 }}>Timeline</th>
              <th style={{ width: "15%", fontWeight: 700 }}>Notes</th>
              <th style={{ width: "10%", fontWeight: 700 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredTasks.length === 0 ? (
              <tr>
                <td colSpan="9" className="text-center text-muted py-5">
                  <i className="bi bi-clipboard-x fs-1"></i>
                  <h5 className="mt-2">No tasks found</h5>
                  <p>Try adjusting your search or filters.</p>
                </td>
              </tr>
            ) : (
              filteredTasks.map((t, index) => {
                const status = STATUS_LIST.find(s => s.key === t.status) || { label: t.status, color: "secondary" };
                const checklistDone = (t.checklists || []).filter(c => c.is_done).length;
                const checklistTotal = (t.checklists || []).length;
                const checklistProgress = checklistTotal > 0 ? (checklistDone / checklistTotal) * 100 : 0;
                const dueDays = daysLeft(t.due_date);
                let dueBadge = null;
                if (dueDays !== null) {
                  if (dueDays < 0) dueBadge = <Badge bg="danger" className="ms-1">Overdue</Badge>;
                  else if (dueDays === 0) dueBadge = <Badge bg="warning" className="ms-1">Today</Badge>;
                  else dueBadge = <Badge bg="info" className="ms-1">{dueDays} days</Badge>;
                }

                return (
                  <tr key={t.id}>
                    <td className="align-middle" onClick={() => openModal("edit", t)} style={{ cursor: "pointer" }}>{index + 1}</td>
                    <td className="align-middle" onClick={() => openModal("edit", t)} style={{ cursor: "pointer", fontWeight: 600 }}>{t.name_task}</td>
                    <td className="align-middle">
                      <Badge bg={status.color} className="text-uppercase px-3 py-2" style={{ borderRadius: 20, fontSize: 12 }}>
                        {status.label}
                      </Badge>
                    </td>
                    <td className="align-middle">
                      {(t.assignees || []).length > 0 ? (
                        t.assignees.map(a => (
                          <Badge key={a.user_id} bg="light" text="dark" className="me-1 mb-1 border px-2 py-1" style={{ borderRadius: 20, fontSize: 12 }}>
                            <i className="bi bi-person-circle me-1"></i>
                            {a.username}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td className="align-middle">
                      {t.status === 'done' ? (
                        <Badge bg="success" className="px-3 py-2" style={{ borderRadius: 20, fontSize: 12 }}>Complete</Badge>
                      ) : (
                        <OverlayTrigger overlay={<Tooltip>{t.due_date ? `ครบกำหนด ${formatThaiDate(t.due_date)}` : "ไม่กำหนดวัน"}</Tooltip>}>
                          <span>
                            {formatThaiDate(t.due_date)} {dueBadge}
                          </span>
                        </OverlayTrigger>
                      )}
                    </td>
                    <td className="align-middle">
                      <div className="d-flex align-items-center">
                        <ProgressBar now={checklistProgress} variant="success" style={{ height: 8, width: 100, borderRadius: 10 }} className="me-2" />
                        <span>{checklistDone}/{checklistTotal}</span>
                      </div>
                    </td>
                    <td className="align-middle">
                        {t.created_at && t.due_date
                            ? <small>{`${formatThaiDate(t.created_at)} - ${formatThaiDate(t.due_date)}`}</small>
                            : <small>{formatThaiDate(t.created_at) || formatThaiDate(t.due_date) || '-'}</small>
                        }
                    </td>
                    <td className="align-middle">
                      {t.notes ? (
                        <small style={{ whiteSpace: 'pre-wrap', display: 'block', maxWidth: '250px' }}>{t.notes}</small>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                    <td className="align-middle">
                      <Button variant="outline-primary" size="sm" className="me-1 rounded-pill" onClick={(e) => { e.stopPropagation(); openModal("edit", t); }}>
                        <i className="bi bi-pencil-square"></i>
                      </Button>
                      <Button variant="outline-danger" size="sm" className="rounded-pill" onClick={(e) => { e.stopPropagation(); handleDeleteTask(t.id); }}>
                        <i className="bi bi-trash"></i>
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </Table>
      </div>

      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>{modalType === "create" ? "สร้างงานใหม่" : "แก้ไขงาน"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row>
            <Col md={7}>
              <Form.Group className="mb-3">
                <Form.Label>ชื่องาน</Form.Label>
                <Form.Control value={taskForm.name_task} onChange={e => setTaskForm(f => ({ ...f, name_task: e.target.value }))} className="rounded-pill" />
              </Form.Group>
              <Row>
                  <Col>
                    <Form.Group className="mb-3">
                        <Form.Label>สถานะ</Form.Label>
                        <Form.Select value={taskForm.status} onChange={e => setTaskForm(f => ({ ...f, status: e.target.value }))} className="rounded-pill">
                          {STATUS_LIST.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </Form.Select>
                    </Form.Group>
                  </Col>
                  <Col>
                    <Form.Group className="mb-3">
                        <Form.Label>ครบกำหนด</Form.Label>
                        <Form.Control type="date" value={taskForm.due_date || ""} onChange={e => setTaskForm(f => ({ ...f, due_date: e.target.value }))} className="rounded-pill" />
                    </Form.Group>
                  </Col>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>โน้ต</Form.Label>
                <Form.Control as="textarea" value={taskForm.notes || ""} onChange={e => setTaskForm(f => ({ ...f, notes: e.target.value }))} rows={3} style={{ borderRadius: 12 }} />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>ผู้รับผิดชอบ</Form.Label>
                <div className="border rounded p-2" style={{ maxHeight: '150px', overflowY: 'auto' }}>
                  {users.map(u => (
                    <Form.Check 
                      key={u.id}
                      type="checkbox"
                      id={`assignee-${u.id}`}
                      label={u.username}
                      checked={(taskForm.assignees || []).includes(u.id)}
                      onChange={() => handleAssigneeChange(u.id)}
                    />
                  ))}
                  {users.length === 0 && <span className="text-muted">No users available</span>}
                </div>
              </Form.Group>
            </Col>
            <Col md={5} className="border-start ps-4">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <b>Checklist</b>
                <span>
                  <Button size="sm" variant="outline-success" className="rounded-pill" onClick={() => setShowChecklistModal(true)}><i className="bi bi-plus-lg"></i> เพิ่ม</Button>
                  <Button size="sm" variant="outline-secondary" className="ms-2 rounded-pill" onClick={() => handleMarkAllChecklist(true)} title="ติ๊กครบ"><i className="bi bi-check2-square"></i></Button>
                  <Button size="sm" variant="outline-secondary" className="ms-1 rounded-pill" onClick={() => handleMarkAllChecklist(false)} title="เคลียร์ติ๊ก"><i className="bi bi-x-square"></i></Button>
                </span>
              </div>
              {taskForm.checklists && (
                <ul className="list-unstyled">
                  {taskForm.checklists.map(c => (
                    <li key={c.id} className="d-flex align-items-center mb-1">
                      <Form.Check type="checkbox" checked={!!c.is_done} onChange={() => handleToggleChecklist(c)} label={<span className={c.is_done ? "text-success text-decoration-line-through" : ""}>{c.title}</span>} className="me-2 flex-grow-1" />
                      <Button size="sm" variant="link" className="p-0 text-danger" onClick={() => handleDeleteChecklist(c.id)} title="ลบ" style={{ fontSize: "1.1em" }}><i className="bi bi-x-circle"></i></Button>
                    </li>
                  ))}
                  {taskForm.checklists.length === 0 && <li className="text-muted">- ไม่มี checklist -</li>}
                </ul>
              )}
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" className="rounded-pill px-4" onClick={() => setShowModal(false)}>ยกเลิก</Button>
          <Button variant="primary" className="rounded-pill px-4" onClick={handleSaveTask}>{modalType === "create" ? "สร้าง" : "บันทึก"}</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showChecklistModal} onHide={() => setShowChecklistModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>เพิ่ม Checklist</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Control value={newChecklist} onChange={e => setNewChecklist(e.target.value)} placeholder="รายละเอียด checklist" onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); handleAddChecklist(); } }} className="rounded-pill" />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" className="rounded-pill px-4" onClick={() => setShowChecklistModal(false)}>ยกเลิก</Button>
          <Button variant="primary" className="rounded-pill px-4" onClick={handleAddChecklist}>เพิ่ม</Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}

export default TeamTask;