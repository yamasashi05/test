import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import { Modal, Button, ListGroup, InputGroup, FormControl } from 'react-bootstrap';
import { io } from 'socket.io-client';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import CardTask from './CardTask';

const MySwal = withReactContent(Swal);



const socket = io(`${process.env.REACT_APP_API_URL}`); // ให้ตรงกับ backend

axios.defaults.baseURL = `${process.env.REACT_APP_API_URL}`;

export default function Calendar({ companies, fetchCompanies }) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [tasks, setTasks] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [taskText, setTaskText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [showModal, setShowModal] = useState(false);
  // const [companies, setCompanies] = useState([]);
  const [companyTasks, setCompanyTasks] = useState({}); // จาก [] → {}
  const [loadingId, setLoadingId] = useState(null); // ดัก loading ของปุ่ม
  const [editedStatuses, setEditedStatuses] = useState({});
  const [taskNote, setTaskNote] = useState('');
  const [dailyNotes, setDailyNotes] = useState({});
  const [noteText, setNoteText] = useState('');



  const fetchNotes = async () => {
    const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
    const dates = Array.from({ length: daysInMonth }).map((_, i) =>
      new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i + 1)
        .toLocaleDateString('sv-SE')
    );

    const allNotes = {};
    for (const date of dates) {
      const res = await axios.get(`/api/notes/${date}`);
      if (res.data?.note_text) {
        allNotes[date] = res.data.note_text;
      }
    }
    setDailyNotes(allNotes);
  };

  function getTokenOrWarn() {
    const token = localStorage.getItem('token');
    if (!token) {
      MySwal.fire('Session หมดอายุ', 'กรุณาเข้าสู่ระบบอีกครั้ง', 'warning');
      return null;
    }
    return token;
  }

  const todayKey = useMemo(() => {
    const bangkok = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Bangkok' }));
    return bangkok.toLocaleDateString('sv-SE');
  }, []);

  const fetchTasks = useCallback(async () => {
    const token = getTokenOrWarn();
    if (!token) return;

    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth() + 1;

    try {
      const res = await axios.get(`/api/tasks?year=${year}&month=${month}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const taskList = res.data.map(r => ({
        id: r.id,
        date: new Date(r.task_date).toLocaleDateString('sv-SE'),
        text: r.text
      }));
      setTasks(taskList);

      // ⛏ ดึง companyTasks ของทุก task ในเดือนนี้
      const allCompanyTasks = {};
      for (const task of res.data) {
        const taskRes = await axios.get(`/api/company-tasks/by-task/${task.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        allCompanyTasks[task.id] = taskRes.data;
      }
      setCompanyTasks(allCompanyTasks);


    } catch (err) {
      console.error('❌ โหลด tasks หรือ companyTasks ล้มเหลว:', err);
    }
  }, [currentMonth]);


  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const tasksForSelected = tasks.filter(t => t.date === selectedDate);
  const tasksForToday = tasks.filter(t => t.date === todayKey);

  const changeMonth = offset => {
    const m = new Date(currentMonth);
    m.setMonth(m.getMonth() + offset);
    setCurrentMonth(m);
  };

  const generateCalendar = () => {
    const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    const startIndex = start.getDay();
    const totalCells = Math.ceil((startIndex + end.getDate()) / 7) * 7;
    return Array.from({ length: totalCells }).map((_, i) => {
      const dayNum = i - startIndex + 1;
      return dayNum > 0 && dayNum <= end.getDate() ? dayNum : null;
    });
  };
  const saveEditedStatuses = async () => {
    const token = getTokenOrWarn();
    if (!token) return;

    const updates = Object.entries(editedStatuses);

    try {
      await Promise.all(updates.map(([entryId, newStatus]) =>
        axios.put(`/api/company-tasks/${entryId}/complete`, {
          is_completed: newStatus
        }, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ));

      setEditedStatuses({});
      fetchTasks(); // โหลดใหม่หลังบันทึก
      MySwal.fire({
        icon: 'success',
        title: '✅ บันทึกสำเร็จ',
        showConfirmButton: false,
        timer: 1000,
        timerProgressBar: true
      });
    } catch (err) {
      console.error('❌ บันทึกล้มเหลว:', err);
      MySwal.fire('❌ บันทึกล้มเหลว', err.message, 'error');
    }
  };
  const saveNote = async () => {
    const token = getTokenOrWarn();
    if (!token || !selectedDate) return;
    try {
      await axios.post('/api/notes', {
        note_date: selectedDate,
        note_text: noteText
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchNotes(); // รีโหลดให้ขึ้นใน calendar
      MySwal.fire({
        title: '✅ บันทึกโน๊ตแล้ว',
        timer: 2000,
        toast: true,
        position: 'top-end',
        showConfirmButton: false
      });
      setDailyNotes(prev => ({ ...prev, [selectedDate]: noteText }));
    } catch (err) {
      console.error('❌ Save note failed', err);
    }
  };


  const handleDateClick = async (day) => {
    const token = getTokenOrWarn();
    if (!token) return;
    if (!day) return;
    const dateObj = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    const key = dateObj.toLocaleDateString('sv-SE');
    setEditedStatuses({}); // 🔁 รีเซตการแก้ไขสถานะทุกครั้งที่เปิด Modal
    setSelectedDate(key);
    setTaskText('');
    setEditingId(null);
    setShowModal(true);
    fetchTasks(); // ✅ เพิ่มตรงนี้ เพื่อโหลด Task ใหม่ก่อน (รวมถึง CardTask ด้านล่าง)

    // ✅ ดึง taskId ของวันนั้น แล้วโหลด companyTasks ให้เลย
    const task = tasks.find(t => t.date === key);
    const res = await axios.get(`/api/notes/${key}`);
    setNoteText(res.data?.note_text || '');

    if (task) {
      try {
        const res = await axios.get(`/api/company-tasks/by-task/${task.id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCompanyTasks(prev => ({
          ...prev,
          [task.id]: res.data
        }));

      } catch (err) {
        console.error('Failed to fetch company tasks by taskId', err);
      }
    } else {
      setCompanyTasks([]); // ไม่มี task ในวันนี้
    }
  };
  useEffect(() => {
    if (!fetchCompanies) return;

    const handleSocketUpdate = () => {
      fetchCompanies(); // 🚀 รีโหลดข้อมูลบริษัทเมื่อมี update
    };

    socket.on('company-updated', handleSocketUpdate);

    return () => {
      socket.off('company-updated', handleSocketUpdate);
    };
  }, [fetchCompanies]);

  useEffect(() => {
    const token = getTokenOrWarn();
    if (!token) return;
    socket.on('task_updated', () => {
      fetchTasks();
      if (selectedDate && tasksForSelected.length > 0) {
        const taskId = tasksForSelected[0].id;
        axios.get(`/api/company-tasks/by-task/${taskId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then(res => setCompanyTasks(res.data));
      }
    });

    return () => {
      socket.off('task_updated');
    };
  }, [fetchTasks, selectedDate, tasksForSelected]);

  useEffect(() => {
    fetchNotes();
  },
    [currentMonth]);



  const saveTask = () => {
    const token = getTokenOrWarn();
    if (!token) return;
    if (!taskText.trim() || !selectedDate) return;
    const payload = { task_date: selectedDate, text: taskText };

    const action = editingId
      ? axios.put(`/api/tasks/${editingId}`, { text: taskText }, {
        headers: { Authorization: `Bearer ${token}` },
      })
      : axios.post('/api/tasks', payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

    action.then(() => {
      fetchTasks();
      setEditingId(null);
      setShowModal(false);
    }).catch(err => console.error('Save failed', err));
  };

  const editTask = task => {
    setEditingId(task.id);
    setTaskText(task.text);
  };

  const deleteTask = async (id) => {
    const result = await MySwal.fire({
      title: '⚠️ ยืนยันการลบงาน?',
      text: 'คุณต้องการลบงานนี้หรือไม่ (ไม่สามารถย้อนกลับได้)',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ลบ',
      cancelButtonText: 'ยกเลิก'
    });

    if (result.isConfirmed) {
      const token = getTokenOrWarn();
      if (!token) return;
      try {
        await axios.delete(`/api/tasks/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        MySwal.fire('✅ ลบสำเร็จ', '', 'success');
        fetchTasks();
      } catch (err) {
        MySwal.fire('❌ ลบไม่สำเร็จ', err.message, 'error');
      }
    }
  };
  const toggleCompanyTaskStatusLocal = (entry) => {
    setEditedStatuses(prev => {
      const current = prev[entry.id] !== undefined ? prev[entry.id] : entry.is_completed;
      return {
        ...prev,
        [entry.id]: !current
      };
    });
  };


  // const toggleCompanyTaskStatus = async (entry) => {
  //   const token = getTokenOrWarn();
  //   if (!token) return;

  //   setCompanyTasks(prev => {
  //     const updated = { ...prev };
  //     const taskArray = [...(updated[entry.task_id] || [])];
  //     const index = taskArray.findIndex(e => e.id === entry.id);
  //     if (index !== -1) {
  //       taskArray[index] = {
  //         ...taskArray[index],
  //         is_completed: !taskArray[index].is_completed,
  //       };
  //       updated[entry.task_id] = taskArray;
  //     }
  //     return updated;
  //   });

  //   try {
  //     await axios.put(`/api/company-tasks/${entry.id}/complete`, {
  //       headers: { Authorization: `Bearer ${token}` },
  //     });
  //   } catch (err) {
  //     console.error('❌ Update failed, consider reverting state', err);
  //     // ถ้าล้มเหลว อาจ revert กลับก็ได้
  //   }
  // };



  const linkAllCompaniesToTask = async () => {
    const token = getTokenOrWarn();
    if (!token) return;
    const taskId = tasksForSelected?.[0]?.id;
    const currentCompanyTasks = companyTasks[taskId] || [];

    const unlinkedCompanies = companies.filter(c =>
      !currentCompanyTasks.some(ct => ct.company_id === c.id)
    );


    if (!unlinkedCompanies.length || !tasksForSelected.length) return;

    try {
      await Promise.all(
        unlinkedCompanies.map(c =>
          axios.post('/api/company-tasks', {
            company_id: c.id,
            task_id: taskId,
          }, {
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      );
      axios.get(`/api/company-tasks/by-task/${taskId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(res => setCompanyTasks(res.data));
    } catch (err) {
      console.error('❌ Failed to link all companies:', err);
    }
  };

  //ลบการลิ้งออก
  const unlinkCompanyFromTask = async (entryId) => {
    const token = getTokenOrWarn();
    if (!token) return;
    try {
      await axios.delete(`/api/company-tasks/${entryId}/unlink`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (tasksForSelected.length > 0) {
        const taskId = tasksForSelected[0].id;
        const res = await axios.get(`/api/company-tasks/by-task/${taskId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setCompanyTasks(res.data);
      }
    } catch (err) {
      console.error('❌ Failed to unlink company from task:', err);
    }
  };


  return (
    <div className="bg-white rounded shadow p-3">
      <div className="mb-3">
        <strong>วันนี้: {todayKey}</strong>
        {tasksForToday.length ? (
          <ListGroup className="mt-2">
            {tasksForToday.map(t => (
              <ListGroup.Item key={t.id}>{t.text}</ListGroup.Item>
            ))}
          </ListGroup>
        ) : <div className="text-muted">ไม่มีงานสำหรับวันนี้</div>}
      </div>

      <div className="d-flex justify-content-between align-items-center mb-3">
        <Button variant="light" onClick={() => changeMonth(-1)}>‹</Button>
        <h5 className="mb-0">{currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}</h5>
        <Button variant="light" onClick={() => changeMonth(1)}>›</Button>
      </div>

      {/* ✅ ปฏิทินแบบแนวนอน (มือถือ) */}
      <div className="d-md-none overflow-auto mb-2">
        <div style={{ width: '700px' }}>
          <div className="d-flex text-center fw-bold bg-light py-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="flex-fill p-1">{d}</div>
            ))}
          </div>
          {Array.from({ length: generateCalendar().length / 7 }).map((_, weekIdx) => (
            <div key={weekIdx} className="d-flex">
              {generateCalendar().slice(weekIdx * 7, weekIdx * 7 + 7).map((day, i) => {
                const dateObj = day ? new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day) : null;
                const key = dateObj ? dateObj.toLocaleDateString('sv-SE') : null;
                const hasTask = tasks.some(t => t.date === key);
                const isToday = key === todayKey;
                return (
                  <div
                    key={i}
                    className={`border position-relative p-2 flex-fill ${!day ? 'bg-light' : ''} ${isToday ? 'bg-warning' : ''}`}
                    style={{ minHeight: '80px', width: '100px', cursor: day ? 'pointer' : 'default' }}
                    onClick={() => handleDateClick(day)}
                  >
                    {day && <div className="fw-bold">{day}</div>}
                    {day && tasks.filter(t => t.date === key).map(t => (
                      <div key={t.id} className="small text-truncate">• {t.text}</div>
                    ))}
                    {hasTask && <span className="position-absolute bottom-0 end-0 me-1 mb-1">📝</span>}
                    {dailyNotes[key] && (
                      <div
                        className="small fw-bold text-danger text-truncate"
                        title={dailyNotes[key]}
                        style={{ maxWidth: '100%', overflow: 'hidden', whiteSpace: 'nowrap' }}
                      >
                        🗒 {dailyNotes[key]}
                      </div>

                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>


      {/* ✅ ปฏิทินแบบตาราง (desktop) */}
      <div className="d-none d-md-block">
        <div className="row text-center fw-bold bg-light py-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
            <div key={d} className="col p-1">{d}</div>
          ))}
        </div>

        {Array.from({ length: generateCalendar().length / 7 }).map((_, weekIdx) => (
          <div key={weekIdx} className="row">
            {generateCalendar().slice(weekIdx * 7, weekIdx * 7 + 7).map((day, i) => {
              const dateObj = day ? new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day) : null;
              const key = dateObj ? dateObj.toLocaleDateString('sv-SE') : null;
              const hasTask = tasks.some(t => t.date === key);
              const isToday = key === todayKey;
              return (
                <div
                  key={i}
                  className={`col border position-relative p-2 ${!day ? 'bg-light' : ''} ${isToday ? 'bg-warning' : ''}`}
                  style={{ minHeight: '80px', cursor: day ? 'pointer' : 'default' }}
                  onClick={() => handleDateClick(day)}
                >
                  {day && <div className="fw-bold">{day}</div>}
                  {day && tasks.filter(t => t.date === key).map(t => (
                    <div key={t.id} className="small text-truncate">• {t.text}</div>
                  ))}
                  {hasTask && <span className="position-absolute bottom-0 end-0 me-1 mb-1">📝</span>}
                  {dailyNotes[key] && (
                    <div
                      className="small fw-bold text-danger text-truncate"
                      title={dailyNotes[key]}
                      style={{ maxWidth: '100%', overflow: 'hidden', whiteSpace: 'nowrap' }}
                    >
                      🗒 {dailyNotes[key]}
                    </div>

                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>


      {/* ✅ Modal scrollable สำหรับมือถือ */}
      <Modal show={showModal} onHide={() => setShowModal(false)} scrollable>
        <Modal.Header closeButton>
          <Modal.Title>Tasks on {selectedDate}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {tasksForSelected.length === 0 ? (
            <div className="text-muted text-center my-3">
              ⛔ ยังไม่มีงานในวันนี้ กรุณาเพิ่มงานก่อนเพื่อจัดการสถานะบริษัท
            </div>
          ) : (
            <>
              <Button
                variant="outline-primary"
                size="sm"
                className="mb-2"
                onClick={linkAllCompaniesToTask}
              >
                ผูกบริษัททั้งหมดกับงานนี้
              </Button>

              <div className="mb-3">
                <ListGroup className="mb-3">
                  {tasksForSelected.length ? tasksForSelected.map(task => (
                    <ListGroup.Item key={task.id} className="d-flex justify-content-between align-items-center">
                      <span onClick={() => editTask(task)} style={{ cursor: 'pointer' }}>{task.text}</span>
                      <Button variant="outline-danger" size="sm" onClick={() => deleteTask(task.id)}>Delete</Button>
                    </ListGroup.Item>
                  )) : <div className="text-muted">No tasks for this date.</div>}
                </ListGroup>
                <h6>สถานะบริษัท</h6>
                {companies.map(c => {
                  const taskId = tasksForSelected?.[0]?.id;
                  const taskCompanies = companyTasks?.[taskId] || [];
                  const taskEntry = taskCompanies.find(ct => ct.company_id === c.id);
                  const overriddenStatus = taskEntry ? editedStatuses[taskEntry.id] : undefined;
                  const completed = overriddenStatus !== undefined ? overriddenStatus : taskEntry?.is_completed;

                  return (
                    <div key={c.id} className="d-flex justify-content-between align-items-center border-bottom py-1">
                      <span>{c.company_name}</span>
                      {taskEntry ? (
                        <div>
                          <Button
                            variant={completed ? 'success' : 'outline-secondary'}
                            size="sm"
                            onClick={() => toggleCompanyTaskStatusLocal(taskEntry)}
                          >
                            <i className={`bi ${completed ? 'bi-check-circle-fill' : 'bi-circle'}`} />
                            {' '}{completed ? 'เสร็จแล้ว' : 'ยังไม่เสร็จ'}
                          </Button>

                          <Button
                            variant="outline-danger"
                            size="sm"
                            onClick={() => unlinkCompanyFromTask(taskEntry.id)}
                          >
                            <i className="bi bi-dash-circle" />
                          </Button>
                        </div>
                      ) : (
                        <span className="text-muted small">ยังไม่ได้ผูก</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}


          <InputGroup>
            <FormControl
              placeholder="New task..."
              value={taskText}
              onChange={e => setTaskText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && saveTask()}
            />
            <Button variant="primary" onClick={saveTask}>{editingId ? 'Update' : 'Add'}</Button>
          </InputGroup>
          <hr />
          <FormControl
            as="textarea"
            rows={2}
            placeholder="เพิ่มโน๊ตสำหรับวันนี้..."
            value={noteText}
            onChange={e => setNoteText(e.target.value)}
            className="mb-2"
          />
          <Button variant="outline-success" size="sm" onClick={saveNote}>💾 Save Note</Button>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowModal(false)}>Close</Button>
          <Button
            variant="primary"
            onClick={saveEditedStatuses}
            disabled={Object.keys(editedStatuses).length === 0}
          >
            💾 Save
          </Button>
        </Modal.Footer>
      </Modal>

      {/* ✅ CardTask – responsive layout */}
      <h5 className="mt-4">📌 รายการงานในเดือนนี้</h5>
      <div className="row">
        {tasks.map(task => (
          <div key={task.id} className="col-12 col-sm-6 col-md-3 mb-3">
            <CardTask
              task={task}
              companies={companyTasks}
              currentMonth={currentMonth}
              note={dailyNotes[task.date]} // เพิ่มบรรทัดนี้

            />
          </div>
        ))}
      </div>
    </div>
  );

}
