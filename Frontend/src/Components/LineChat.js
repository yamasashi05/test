import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import 'animate.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Select from 'react-select';

const socket = io(`${process.env.REACT_APP_API_URL}`);

export default function LineChat({ openCompanyId }) {
    const [isOpen, setIsOpen] = useState(false);
    const [users, setUsers] = useState([]);
    const [selectedUserId, setSelectedUserId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [text, setText] = useState('');
    const [file, setFile] = useState(null);
    const [showUploadPopup, setShowUploadPopup] = useState(false);
    const chatRef = useRef(null);
    const [isClosing, setIsClosing] = useState(false);
    const [showCompanyPopup, setShowCompanyPopup] = useState(false);
    const [companies, setCompanies] = useState([]);
    const [selectedCompanyId, setSelectedCompanyId] = useState('');
    const token = localStorage.getItem('token');
    const BASE_URL = `${process.env.REACT_APP_API_URL}`;
    const [searchTerm, setSearchTerm] = useState('');
    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const chatContainerRef = useRef(null);
    const [hasOpenedFromCompanyId, setHasOpenedFromCompanyId] = useState(false);
    const [isAiAssistantOpen, setIsAiAssistantOpen] = useState(false);


    function mergeSideBySide(leftArray, rightArray, chunkSize = 2) {
        const result = [];
        const max = Math.max(Math.ceil(leftArray.length / chunkSize), Math.ceil(rightArray.length / chunkSize));

        for (let i = 0; i < max; i++) {
            result.push({
                left: leftArray.slice(i * chunkSize, i * chunkSize + chunkSize),
                right: rightArray.slice(i * chunkSize, i * chunkSize + chunkSize),
            });
        }
        return result;
    }
    useEffect(() => {
        if (!openCompanyId || !users.length || hasOpenedFromCompanyId) return;

        const user = users.find(u => u.company_id === openCompanyId);
        if (user) {
            setIsOpen(true);
            setSelectedUserId(user.user_id);
            setHasOpenedFromCompanyId(true); // ✅ ทำครั้งเดียวเท่านั้น
        }
    }, [openCompanyId, users, hasOpenedFromCompanyId]);


    function renderFileIcon(filename) {
        if (isImage(filename)) return <i className="bi bi-image fs-1 text-primary" />;
        if (isPdf(filename)) return <i className="bi bi-file-earmark-pdf fs-1 text-danger" />;
        if (isExcel(filename)) return <i className="bi bi-file-earmark-excel fs-1 text-success" />;
        if (isWord(filename)) return <i className="bi bi-file-earmark-word fs-1 text-primary" />;
        return <i className="bi bi-file-earmark fs-1" />;
    }

    const fetchUsers = async () => {
        try {
            const res = await axios.get(`${BASE_URL}/api/linkuser/line-users`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setUsers(res.data);
        } catch (err) {
            console.error('❌ Failed to fetch users:', err);
        }
    };

    function formatTime(datetime) {
        if (!datetime) return '';
        const d = new Date(datetime);
        return d.toLocaleString([], {
            day: '2-digit',
            month: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    function renderFilePreview(filePath) {
        if (isImage(filePath)) {
            return <img src={`${BASE_URL}${filePath}`} alt="preview" className="img-thumbnail" style={{ maxWidth: '150px' }} />;
        } else if (isPdf(filePath)) {
            return <a href={`${BASE_URL}${filePath}`} target="_blank" rel="noreferrer"><i className="bi bi-file-earmark-pdf" /> เปิด PDF</a>;
        } else if (isExcel(filePath)) {
            return <a href={`${BASE_URL}${filePath}`} target="_blank" rel="noreferrer"><i className="bi bi-file-earmark-excel" /> เปิด Excel</a>;
        } else if (isWord(filePath)) {
            return <a href={`${BASE_URL}${filePath}`} target="_blank" rel="noreferrer"><i className="bi bi-file-earmark-word" /> เปิด Word</a>;
        } else {
            return <a href={`${BASE_URL}${filePath}`} target="_blank" rel="noreferrer"><i className="bi bi-paperclip" /> ไฟล์แนบ</a>;
        }
    }


    useEffect(() => {
        if (!isOpen) return;

        const el = chatContainerRef.current;
        if (!el) return;

        // console.log("📦 Scroll container:", el);

        const handleScroll = () => {
            const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
            setShowScrollToBottom(distanceFromBottom > 80);
        };

        el.addEventListener('scroll', handleScroll);
        return () => el.removeEventListener('scroll', handleScroll);
    }, [isOpen]); // ✅ ใช้ isOpen แทน []



    const fetchCompanies = async () => {
        try {
            const res = await axios.get(`${BASE_URL}/api/financials?year=2024`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCompanies(res.data);
        } catch (err) {
            console.error('❌ Failed to fetch companies:', err);
        }
    };

    useEffect(() => {
        fetchUsers();
        fetchCompanies();
    }, []);

    useEffect(() => {
        const handleAssistantVisibility = (event) => {
            setIsAiAssistantOpen(Boolean(event?.detail?.open));
        };

        window.addEventListener('ai-assistant-visibility', handleAssistantVisibility);
        return () => window.removeEventListener('ai-assistant-visibility', handleAssistantVisibility);
    }, []);

    useEffect(() => {
        const handleOpenLineChat = (event) => {
            const companyId = event.detail.companyId;
            if (!companyId || !users.length) return;

            const user = users.find(u => u.company_id === companyId);
            if (user) {
                setIsOpen(true);
                setSelectedUserId(user.user_id);
            } else {
                toast.warn('ไม่พบผู้ใช้ LINE ที่เชื่อมกับบริษัทนี้');
            }
        };

        window.addEventListener('open-line-chat', handleOpenLineChat);
        return () => window.removeEventListener('open-line-chat', handleOpenLineChat);
    }, [users]);


    // useEffect(() => {
    //     console.log("🕒 Messages:", messages);
    // }, [messages]);

    useEffect(() => {
        if (selectedUserId) {
            const loadMessages = async () => {
                await markMessagesAsRead(selectedUserId); // ✅ รอให้ mark เสร็จก่อน
                const res = await axios.get(`${BASE_URL}/api/line-messages`, {
                    params: { userId: selectedUserId },
                    headers: { Authorization: `Bearer ${token}` }
                });
                setMessages(res.data);
                fetchUsers(); // ✅ ดึง users ใหม่ (unread_count จะหาย)
            };
            loadMessages();
        }
    }, [selectedUserId]);


    const markMessagesAsRead = async (userId) => {
        try {
            await axios.patch(`${BASE_URL}/api/line-messages/mark-read`, {
                userId
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
        } catch (err) {
            console.error('❌ Failed to mark messages as read:', err);
        }
    };


    useEffect(() => {
        chatRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        const handleNewMessage = (msg) => {
            const isChatOpen = isOpen && selectedUserId === msg.user_id;
            if (isChatOpen) {
                setMessages(prev => {
                    const exists = prev.find(m => m.id === msg.id);
                    if (!exists) return [...prev, msg];
                    return prev;
                });
            } else {
                const sender = users.find(u => u.user_id === msg.user_id);
                const name = sender?.display_name || msg.user_id;
                const preview = msg.text ? msg.text.slice(0, 50) : `[${msg.message_type}]`;
                toast.info(`${name}: ${preview}`, {
                    onClick: () => {
                        setIsOpen(true);
                        setSelectedUserId(msg.user_id);
                    }
                });
            }
            fetchUsers();
        };

        socket.on('new_message', handleNewMessage);
        return () => socket.off('new_message', handleNewMessage);
    }, [selectedUserId, users, isOpen]);

    const sendMessage = async () => {
        if (!text.trim() && !file) return;
        const form = new FormData();
        form.append('userId', selectedUserId);
        if (text) form.append('text', text);
        if (file) form.append('file', file);

        await axios.post(`${BASE_URL}/api/line/push`, form, {
            headers: { Authorization: `Bearer ${token}` }
        });
        setText('');
        setFile(null);
    };

    const updateUserCompany = async () => {
        if (!selectedUserId) return; // ✅ ยอมให้ selectedCompanyId เป็น "" ได้
        try {
            await axios.patch(`${BASE_URL}/api/linkuser/line-users/${selectedUserId}`, { companyId: selectedCompanyId || null }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success('✅ เชื่อมบริษัทสำเร็จ');
            setShowCompanyPopup(false);
            fetchUsers();
        } catch (err) {
            console.error('❌ Failed to update company:', err);
            toast.error('❌ เกิดข้อผิดพลาด');
        }
    };

    const isImage = (filename) => /\.(jpg|jpeg|png|gif)$/i.test(filename);
    const isPdf = (filename) => /\.pdf$/i.test(filename);
    const isExcel = (filename) => /\.(xlsx|xls)$/i.test(filename);
    const isWord = (filename) => /\.(docx?|odt)$/i.test(filename);

    const handleClose = () => {
        setIsClosing(true);
        setTimeout(() => {
            setIsOpen(false);
            setIsClosing(false);
            setSelectedUserId(null);         // ✅ เคลียร์ user เดิม
            setMessages([]);                 // ✅ เคลียร์ข้อความ
            // setHasOpenedFromCompanyId(false); // ✅ รีเซ็ตให้เปิดใหม่ได้
        }, 300);
    };

    return (
        <>
            <ToastContainer position="top-right" autoClose={4000} hideProgressBar newestOnTop closeOnClick pauseOnFocusLoss draggable pauseOnHover />

            {showCompanyPopup && (
                <div className="position-fixed top-50 start-50 translate-middle bg-white border rounded shadow p-4"
                    style={{ zIndex: 2000, width: '90%', maxWidth: '400px' }}
                >
                    <h5 className="mb-3"><i className="bi bi-building-add me-2" />เชื่อมบริษัทกับผู้ใช้</h5>

                    <Select
                        className="mb-3"
                        options={[
                            { value: '', label: 'ไม่เชื่อมบริษัท' }, // ✅ ตัวเลือกพิเศษ
                            ...companies.map(c => ({ value: c.id, label: c.company_name }))
                        ]}
                        onChange={option => setSelectedCompanyId(option?.value || '')}
                        placeholder="ค้นหาหรือเลือกบริษัท..."
                        value={
                            [
                                { value: '', label: 'ไม่เชื่อมบริษัท' },
                                ...companies.map(c => ({ value: c.id, label: c.company_name }))
                            ].find(opt => opt.value === selectedCompanyId)
                        }
                        isClearable
                    />

                    <div className="d-flex justify-content-end gap-2">
                        <button className="btn btn-secondary" onClick={() => setShowCompanyPopup(false)}>ยกเลิก</button>
                        <button className="btn btn-success" onClick={updateUserCompany}>บันทึก</button>
                    </div>
                </div>
            )}

            {!isOpen && !isAiAssistantOpen && (
                <button
                    className="btn btn-success position-fixed bottom-0 end-0 m-4 rounded-circle shadow animate__animated animate__fadeIn position-relative"
                    style={{ width: 60, height: 60, zIndex: 1056 }}
                    onClick={() => setIsOpen(true)}
                >
                    <i className="bi bi-line fs-3" />

                    {/* 🔴 Badge จำนวน unread ทั้งหมด */}
                    {users.reduce((sum, u) => sum + (u.unread_count || 0), 0) > 0 && (
                        <span
                            className="position-absolute top-0 end-0 badge bg-danger animate__animated animate__pulse animate__infinite"
                            style={{ fontSize: '0.75rem', minWidth: '20px', height: '20px', lineHeight: '12px' }}
                        >
                            {users.reduce((sum, u) => sum + (u.unread_count || 0), 0)}
                        </span>
                    )}
                </button>
            )}



            {showUploadPopup && (
                <div
                    className="position-fixed top-50 start-50 translate-middle bg-white rounded shadow"
                    style={{
                        zIndex: 2000,
                        width: '90%',
                        maxWidth: '700px',
                        maxHeight: '90vh',
                        overflowY: 'auto',
                        padding: '1.5rem'
                    }}
                >
                    <div className="d-flex justify-content-between align-items-center mb-3 sticky-top bg-white" style={{ top: 0, zIndex: 10 }}>
                        <h5 className="mb-0"><i className="bi bi-folder2-open me-2"></i>ไฟล์ที่อัปโหลด</h5>
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => setShowUploadPopup(false)}>
                            <i className="bi bi-x-lg" />
                        </button>
                    </div>

                    <div className="row fw-bold text-center text-secondary mb-2">
                        <div className="col-6">จากผู้ใช้</div>
                        <div className="col-6">คุณส่ง</div>
                    </div>

                    {
                        // แยกไฟล์ละ 2 ฝั่ง
                        mergeSideBySide(
                            messages.filter(m => m.file_path && m.direction === 'in'),
                            messages.filter(m => m.file_path && m.direction === 'out'),
                            2 // จำนวนไฟล์ต่อฝั่งต่อแถว
                        ).map((pair, index) => (
                            <div className="row mb-3" key={index}>
                                <div className="col-6">
                                    {pair.left.map(msg => (
                                        <div className="card mb-2" key={msg.id}>
                                            <div className="card-body text-center">
                                                {renderFileIcon(msg.file_path)}
                                                <p className="small mt-2 text-truncate">{msg.file_path.split('/').pop()}</p>
                                                <a href={`${BASE_URL}${msg.file_path}`} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary">เปิดไฟล์</a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="col-6">
                                    {pair.right.map(msg => (
                                        <div className="card mb-2" key={msg.id}>
                                            <div className="card-body text-center">
                                                {renderFileIcon(msg.file_path)}
                                                <p className="small mt-2 text-truncate">{msg.file_path.split('/').pop()}</p>
                                                <a href={`${BASE_URL}${msg.file_path}`} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary">เปิดไฟล์</a>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))
                    }
                </div>
            )}






            {isOpen && (
                <div className={`position-fixed bottom-0 end-0 m-3 shadow border rounded bg-white d-flex animate__animated ${isClosing ? 'animate__fadeOutDown' : 'animate__fadeInUp'}`} style={{ width: '700px', height: '500px', zIndex: 1055 }}>
                    <div className="border-end bg-light p-2" style={{ width: '250px', overflowY: 'auto' }}>
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h6 className="text-success mb-0"><i className="bi bi-people" /> รายชื่อผู้ใช้</h6>
                            <button className="btn btn-sm btn-outline-success" onClick={() => setShowCompanyPopup(true)}>
                                <i className="bi bi-building-add"></i>
                            </button>
                        </div>
                        {users
                            .sort((a, b) => new Date(b.last_message_at) - new Date(a.last_message_at))
                            .map(user => (
                                <div
                                    key={user.user_id}
                                    onClick={() => setSelectedUserId(user.user_id)}
                                    className={`p-2 rounded mb-2 d-flex align-items-start gap-2 ${selectedUserId === user.user_id ? 'bg-success text-white' : 'bg-white'}`}
                                    style={{ cursor: 'pointer' }}
                                >
                                    <img
                                        src={user.picture_url || 'https://via.placeholder.com/40'}
                                        alt="avatar"
                                        className="rounded-circle"
                                        style={{ width: '40px', height: '40px', objectFit: 'cover' }}
                                    />
                                    <div className="flex-grow-1">
                                        <div className="fw-bold">{user.display_name}</div>
                                        <div className="small text-muted text-truncate">{user.last_message}</div>
                                        <div className="d-flex justify-content-between align-items-center">
                                            <small className="text-muted">
                                                {user.last_message_at
                                                    ? new Date(user.last_message_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                                                    : ''}
                                            </small>
                                            {user.unread_count > 0 && <span className="badge bg-danger">{user.unread_count}</span>}
                                        </div>
                                    </div>
                                </div>
                            ))}

                    </div>

                    {/* Main Chat */}
                    <div className="d-flex flex-column flex-grow-1">
                        <div className="bg-success text-white p-2 d-flex justify-content-between align-items-center">
                            <div>
                                <strong><i className="bi bi-chat-left-text me-2" /></strong>
                                {selectedUserId && (() => {
                                    const user = users.find(u => u.user_id === selectedUserId);
                                    return user && (
                                        <span className="ms-3">
                                            <i className="bi bi-person-fill" /> {user.display_name}
                                            {user.company_name && <span className="ms-2"><i className="bi bi-building" /> {user.company_name}</span>}
                                        </span>
                                    );
                                })()}
                            </div>
                            <div className="d-flex gap-2">
                                <button className="btn btn-light btn-sm" onClick={() => setShowUploadPopup(true)}>
                                    <i className="bi bi-folder-fill" />
                                </button>
                                <button className="btn btn-sm btn-light" onClick={handleClose}>
                                    <i className="bi bi-x-lg" />
                                </button>
                            </div>
                        </div>

                        {/* ✅ Container ข้อความ */}
                        <div
                            className="p-2 overflow-auto flex-grow-1 position-relative"
                            style={{ height: '400px' }}
                            ref={chatContainerRef}
                        >
                            {messages.map(msg => (
                                <div key={msg.id} className={`mb-2 ${msg.direction === 'out' ? 'text-end' : 'text-start'}`}>
                                    <div className={`d-inline-block p-2 rounded ${msg.direction === 'out' ? 'bg-success text-white' : 'bg-light'}`}>
                                        {msg.message_type === 'text' && <div>{msg.text}</div>}
                                        {msg.file_path && (
                                            <div className="mt-2 card shadow-sm" style={{ maxWidth: '100%' }}>
                                                <div className="card-body p-2">
                                                    {isImage(msg.file_path) ? (
                                                        <a
                                                            href={`${BASE_URL}${msg.file_path}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                        >
                                                            <img
                                                                src={`${BASE_URL}${msg.file_path}`}
                                                                alt="uploaded"
                                                                className="img-fluid rounded"
                                                                style={{ maxHeight: '300px', objectFit: 'contain' }}
                                                            />
                                                        </a>
                                                    ) : (
                                                        <div className="d-flex align-items-center gap-2">
                                                            {renderFileIcon(msg.file_path)}
                                                            <a
                                                                href={`${BASE_URL}${msg.file_path}`}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="text-decoration-none text-break small"
                                                            >
                                                                {msg.file_path.split('/').pop()}
                                                            </a>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                    </div>
                                    <div className="small mt-1" style={{ opacity: 0.8 }}>
                                        <span>{formatTime(msg.timestamp)}</span>
                                        {msg.direction === 'out' && (
                                            <span className="ms-2">
                                                {msg.is_read
                                                    ? '👀 อ่านแล้ว'
                                                    : msg.status === 'sending'
                                                        ? '🕓 กำลังส่ง'
                                                        : '✔️ ส่งแล้ว'}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                            <div ref={chatRef} />
                        </div>

                        {/* ✅ ปุ่ม scroll to bottom (ลอยอยู่ข้างนอก container) */}
                        {showScrollToBottom && (
                            <button
                                className="btn btn-sm btn-success position-absolute"
                                style={{ bottom: '80px', right: '24px', zIndex: 2000 }}
                                onClick={() => chatRef.current?.scrollIntoView({ behavior: 'smooth' })}
                            >
                                <i className="bi bi-arrow-down" />
                            </button>
                        )}

                        {selectedUserId && (
                            <div className="border-top bg-white p-3 position-sticky bottom-0 w-100">
                                <div className="d-flex align-items-end gap-2">
                                    <label className="btn btn-light border rounded-circle d-flex align-items-center justify-content-center" style={{ width: 38, height: 38 }}>
                                        <i className="bi bi-paperclip" />
                                        <input
                                            type="file"
                                            accept="image/*,application/pdf,audio/*"
                                            onChange={(e) => setFile(e.target.files[0])}
                                            style={{ display: 'none' }}
                                        />
                                    </label>

                                    <div className="flex-grow-1">
                                        <textarea
                                            className="form-control rounded-pill px-3 py-2 shadow-sm"
                                            placeholder="พิมพ์ข้อความ..."
                                            rows={1}
                                            style={{ resize: 'none', fontSize: '1rem' }}
                                            value={text}
                                            onChange={(e) => setText(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                    e.preventDefault();
                                                    sendMessage();
                                                }
                                            }}
                                        />
                                    </div>

                                    <button
                                        className="btn btn-success rounded-circle d-flex align-items-center justify-content-center"
                                        style={{ width: 42, height: 42 }}
                                        onClick={sendMessage}
                                    >
                                        <i className="bi bi-send" />
                                    </button>
                                </div>

                                {file && (
                                    <div className="mt-2 small text-muted d-flex align-items-center gap-2">
                                        <i className="bi bi-file-earmark" /> {file.name}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
