import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import getSocket from '../socket';
import 'animate.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Select from 'react-select';
import './LineChat.css';

const socket = getSocket();

export default function LineChat({ openCompanyId }) {
    // Language support synchronized with Sidebar.js
    const lang = {
        th: {
            openPdf: 'เปิด PDF',
            openExcel: 'เปิด Excel',
            openWord: 'เปิด Word',
            attachment: 'ไฟล์แนบ',
            lineUserNotFound: 'ไม่พบผู้ใช้ LINE ที่เชื่อมกับบริษัทนี้',
            image: '📷 รูปภาพ',
            pdf: '📄 PDF',
            excel: '📊 Excel',
            document: '📄 เอกสาร',
            file: '📎 ไฟล์',
            sendFailedToast: '❌ ส่งข้อความไม่สำเร็จ',
            linkCompanySuccess: '✅ เชื่อมบริษัทสำเร็จ',
            genericError: '❌ เกิดข้อผิดพลาด',
            linkCompanyTitle: 'เชื่อมบริษัทกับผู้ใช้',
            noCompanyLink: 'ไม่เชื่อมบริษัท',
            searchOrSelectCompany: 'ค้นหาหรือเลือกบริษัท...',
            cancel: 'ยกเลิก',
            save: 'บันทึก',
            uploadedFiles: 'ไฟล์ที่อัปโหลด',
            fromUser: 'จากผู้ใช้',
            youSent: 'คุณส่ง',
            openFile: 'เปิดไฟล์',
            usersHeader: 'รายชื่อผู้ใช้',
            searchUsersPlaceholder: 'ค้นหาผู้ใช้...',
            noMessagesYet: 'ยังไม่มีข้อความ',
            nameNotFound: 'ไม่พบชื่อ',
            noCompanyLinked: 'ยังไม่เชื่อมบริษัท',
            close: 'ปิด',
            selectUserHint: 'เลือกผู้ใช้จากด้านซ้ายเพื่อเริ่มสนทนา',
            statusFailed: 'ส่งไม่สำเร็จ',
            statusSending: 'กำลังส่ง',
            statusSent: 'ส่งแล้ว',
            statusRead: 'อ่านแล้ว',
            typeMessagePlaceholder: 'พิมพ์ข้อความ...',
            emptyChatHint: 'เริ่มต้นพูดคุยกับลูกค้าของคุณได้เลย'
        },
        en: {
            openPdf: 'Open PDF',
            openExcel: 'Open Excel',
            openWord: 'Open Word',
            attachment: 'Attachment',
            lineUserNotFound: 'No LINE user linked to this company',
            image: '📷 Image',
            pdf: '📄 PDF',
            excel: '📊 Excel',
            document: '📄 Document',
            file: '📎 File',
            sendFailedToast: '❌ Failed to send message',
            linkCompanySuccess: '✅ Company linked successfully',
            genericError: '❌ An error occurred',
            linkCompanyTitle: 'Link company to user',
            noCompanyLink: 'No company link',
            searchOrSelectCompany: 'Search or select a company...',
            cancel: 'Cancel',
            save: 'Save',
            uploadedFiles: 'Uploaded Files',
            fromUser: 'From user',
            youSent: 'You sent',
            openFile: 'Open file',
            usersHeader: 'Users',
            searchUsersPlaceholder: 'Search users...',
            noMessagesYet: 'No messages yet',
            nameNotFound: 'Name not found',
            noCompanyLinked: 'No company linked',
            close: 'Close',
            selectUserHint: 'Select a user on the left to start chatting',
            statusFailed: 'Failed to send',
            statusSending: 'Sending...',
            statusSent: 'Sent',
            statusRead: 'Read',
            typeMessagePlaceholder: 'Type a message...',
            emptyChatHint: 'Start chatting with your customer now'
        }
    };
    const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
    const t = lang[language] || lang.th;
    useEffect(() => {
        const handleLanguageChange = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
        const handleStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
        window.addEventListener('language-changed', handleLanguageChange);
        window.addEventListener('storage', handleStorage);
        return () => {
            window.removeEventListener('language-changed', handleLanguageChange);
            window.removeEventListener('storage', handleStorage);
        };
    }, []);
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
    const selectedUser = users.find(u => u.user_id === selectedUserId);
    const totalUnread = users.reduce((sum, u) => sum + (u.unread_count || 0), 0);
    const sortedUsers = [...users].sort((a, b) => new Date(b.last_message_at) - new Date(a.last_message_at));
    const filteredUsers = sortedUsers.filter(user => {
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        return (
            user.display_name?.toLowerCase().includes(term) ||
            user.last_message?.toLowerCase().includes(term)
        );
    });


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
        if (isNaN(d)) return '';
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yy = String(d.getFullYear()).slice(-2);
        const HH = String(d.getHours()).padStart(2, '0');
        const MM = String(d.getMinutes()).padStart(2, '0');
        return `${dd}/${mm}/${yy} ${HH}:${MM}`;
    }
    function renderFilePreview(filePath) {
        if (isImage(filePath)) {
            return <img src={`${BASE_URL}${filePath}`} alt="preview" className="img-thumbnail" style={{ maxWidth: '150px' }} />;
        } else if (isPdf(filePath)) {
            return <a href={`${BASE_URL}${filePath}`} target="_blank" rel="noreferrer"><i className="bi bi-file-earmark-pdf" /> {t.openPdf}</a>;
        } else if (isExcel(filePath)) {
            return <a href={`${BASE_URL}${filePath}`} target="_blank" rel="noreferrer"><i className="bi bi-file-earmark-excel" /> {t.openExcel}</a>;
        } else if (isWord(filePath)) {
            return <a href={`${BASE_URL}${filePath}`} target="_blank" rel="noreferrer"><i className="bi bi-file-earmark-word" /> {t.openWord}</a>;
        } else {
            return <a href={`${BASE_URL}${filePath}`} target="_blank" rel="noreferrer"><i className="bi bi-paperclip" /> {t.attachment}</a>;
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
                toast.warn(t.lineUserNotFound);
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
                    let next = prev;
                    // Remove the earliest optimistic outgoing message when real one arrives
                    if (msg.direction === 'out') {
                        const idx = next.findIndex(m => m.status === 'sending' && m.direction === 'out');
                        if (idx !== -1) {
                            next = [...next.slice(0, idx), ...next.slice(idx + 1)];
                        }
                    }
                    const exists = next.find(m => m.id === msg.id);
                    if (!exists) return [...next, msg];
                    return next;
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
            // Optimistically update users list latest preview/time
            setUsers(prev => prev.map(u => {
                if (u.user_id !== msg.user_id) return u;
                let pv = msg.text;
                if (!pv && msg.file_path) {
                    if (isImage(msg.file_path)) pv = t.image;
                    else if (isPdf(msg.file_path)) pv = t.pdf;
                    else if (isExcel(msg.file_path)) pv = t.excel;
                    else if (isWord(msg.file_path)) pv = t.document;
                    else pv = t.file;
                }
                return { ...u, last_message: pv || u.last_message, last_message_at: msg.timestamp || new Date().toISOString() };
            }));
            fetchUsers();
        };

        socket.on('new_message', handleNewMessage);
        return () => socket.off('new_message', handleNewMessage);
    }, [selectedUserId, users, isOpen]);

    const sendMessage = async () => {
        if (!selectedUserId) return;
        if (!text.trim() && !file) return;

        // Optimistic message so the chat shows instantly
        const tempId = `temp-${Date.now()}`;
        let previewUrl = null;
        if (file && isImage(file.name)) {
            try {
                previewUrl = URL.createObjectURL(file);
            } catch (e) {
                previewUrl = null;
            }
        }
        const optimistic = {
            id: tempId,
            user_id: selectedUserId,
            direction: 'out',
            message_type: file ? 'file' : 'text',
            text: file ? (text || file.name) : text,
            file_path: null,
            preview_url: previewUrl,
            timestamp: new Date().toISOString(),
            is_read: false,
            status: 'sending'
        };
        setMessages(prev => [...prev, optimistic]);

        // Also update sidebar latest preview/time immediately
        setUsers(prev => prev.map(u => {
            if (u.user_id !== selectedUserId) return u;
            let pv = text?.trim();
            if (!pv && file) {
                if (isImage(file.name)) pv = t.image;
                else if (isPdf(file.name)) pv = t.pdf;
                else if (isExcel(file.name)) pv = t.excel;
                else if (isWord(file.name)) pv = t.document;
                else pv = t.file;
            }
            return { ...u, last_message: pv || u.last_message, last_message_at: optimistic.timestamp };
        }));

        const form = new FormData();
        form.append('userId', selectedUserId);
        if (text) form.append('text', text);
        if (file) form.append('file', file);

        try {
            await axios.post(`${BASE_URL}/api/line/push`, form, {
                headers: { Authorization: `Bearer ${token}` }
            });
            // Real message will arrive via socket and replace optimistic
        } catch (err) {
            setMessages(prev => prev.map(m => m.id === tempId ? { ...m, status: 'failed' } : m));
            toast.error(t.sendFailedToast);
        } finally {
            setText('');
            setFile(null);
        }
    };

    const updateUserCompany = async () => {
        if (!selectedUserId) return; // allow selectedCompanyId to be "" 
        try {
            await axios.patch(`${BASE_URL}/api/linkuser/line-users/${selectedUserId}`, { companyId: selectedCompanyId || null }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            toast.success(t.linkCompanySuccess);
            setShowCompanyPopup(false);
            fetchUsers();
        } catch (err) {
            console.error('❌ Failed to update company:', err);
            toast.error(t.genericError);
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
                    <h5 className="mb-3"><i className="bi bi-building-add me-2" />{t.linkCompanyTitle}</h5>

                    <Select
                        className="mb-3"
                        options={[
                            { value: '', label: t.noCompanyLink },
                            ...companies.map(c => ({ value: c.id, label: c.company_name }))
                        ]}
                        onChange={option => setSelectedCompanyId(option?.value || '')}
                        placeholder={t.searchOrSelectCompany}
                        value={
                            [
                                { value: '', label: t.noCompanyLink },
                                ...companies.map(c => ({ value: c.id, label: c.company_name }))
                            ].find(opt => opt.value === selectedCompanyId)
                        }
                        isClearable
                    />

                    <div className="d-flex justify-content-end gap-2">
                        <button className="btn btn-secondary" onClick={() => setShowCompanyPopup(false)}>{t.cancel}</button>
                        <button className="btn btn-success" onClick={updateUserCompany}>{t.save}</button>
                    </div>
                </div>
            )}

            {!isOpen && !isAiAssistantOpen && (
                <button
                    type="button"
                    className="line-chat-floating-btn animate__animated animate__fadeIn position-fixed bottom-0 end-0 m-4 position-relative"
                    onClick={() => setIsOpen(true)}
                    style={{ zIndex: 1056 }}
                >
                    <i className="bi bi-line fs-3" />
                    {totalUnread > 0 && (
                        <span className="line-chat-floating-badge">
                            {totalUnread}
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
                        <h5 className="mb-0"><i className="bi bi-folder2-open me-2"></i>{t.uploadedFiles}</h5>
                        <button className="btn btn-sm btn-outline-secondary" onClick={() => setShowUploadPopup(false)}>
                            <i className="bi bi-x-lg" />
                        </button>
                    </div>

                    <div className="row fw-bold text-center text-secondary mb-2">
                        <div className="col-6">{t.fromUser}</div>
                        <div className="col-6">{t.youSent}</div>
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
                                                <a href={`${BASE_URL}${msg.file_path}`} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary">{t.openFile}</a>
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
                                                <a href={`${BASE_URL}${msg.file_path}`} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary">{t.openFile}</a>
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
                <div
                    className={`line-chat-shell position-fixed bottom-0 end-0 m-3 animate__animated ${isClosing ? 'animate__fadeOutDown' : 'animate__fadeInUp'}`}
                    style={{ zIndex: 1055 }}
                >
                    <div className="line-chat-container shadow-lg">
                        <div className="line-chat-sidebar">
                            <div className="line-chat-sidebar-header">
                                <div className="d-flex align-items-center justify-content-between">
                                    <h6 className="mb-0"><i className="bi bi-people-fill me-2" />{t.usersHeader}</h6>
                                    <button className="btn btn-sm btn-outline" onClick={() => setShowCompanyPopup(true)}>
                                        <i className="bi bi-building-add"></i>
                                    </button>
                                </div>
                                <div className="line-chat-search mt-3">
                                    <i className="bi bi-search" />
                                    <input
                                        type="text"
                                        style={{
                                            height: 20,
                                            paddingTop: 0,
                                            paddingBottom: 0,
                                            boxShadow: "none",
                                            outline: "none",
                                            caretColor: "#fff",
                                            marginBottom: 5,
                                        }}
                                        placeholder={t.searchUsersPlaceholder}
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="line-chat-user-list">
                                {filteredUsers.map(user => (
                                        <button
                                            type="button"
                                            key={user.user_id}
                                            onClick={() => setSelectedUserId(user.user_id)}
                                            className={`line-chat-user ${selectedUserId === user.user_id ? 'active' : ''}`}
                                        >
                                            <div className="line-chat-avatar">
                                                <img
                                                    src={user.picture_url || 'https://via.placeholder.com/40'}
                                                    alt="avatar"
                                                />
                                                {user.unread_count > 0 && (
                                                    <span className="badge">{user.unread_count}</span>
                                                )}
                                            </div>
                                            <div className="line-chat-user-info">
                                                <div className="line-chat-user-top">
                                                    <span className="name">{user.display_name}</span>
                                                    <span className="time">{user.last_message_at ? formatTime(user.last_message_at) : ''}</span>
                                                </div>
                                                <div className="line-chat-user-bottom">
                                                    <span className="preview">{user.last_message || t.noMessagesYet}</span>
                                                </div>
                                            </div>
                                        </button>
                                    ))}
                            </div>
                        </div>

                        <div className="line-chat-main">
                            <div className="line-chat-main-header">
                                {selectedUserId ? (
                                    <>
                                        <div className="d-flex align-items-center gap-3">
                                            <img
                                                src={selectedUser?.picture_url || 'https://via.placeholder.com/48'}
                                                alt="selected user"
                                            />
                                            <div>
                                                <h5 className="mb-0">{selectedUser?.display_name || t.nameNotFound}</h5>
                                                <small className="text-muted">{selectedUser?.company_name || t.noCompanyLinked}</small>
                                            </div>
                                        </div>
                                        <div className="d-flex align-items-center gap-2">
                                            <button className="btn btn-light btn-sm" onClick={() => setShowUploadPopup(true)}>
                                                <i className="bi bi-folder2-open" />
                                            </button>
                                            <button className="btn btn-outline-danger btn-sm" onClick={handleClose}>
                                                <i className="bi bi-x-lg" /> {t.close}
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div className="w-100 text-center text-muted">
                                            <p className="mb-0">{t.selectUserHint}</p>
                                        </div>
                                        <button className="btn btn-outline-danger btn-sm" onClick={handleClose}>
                                            <i className="bi bi-x-lg" /> {t.close}
                                        </button>
                                    </>
                                )}
                            </div>

                            <div className="line-chat-messages" ref={chatContainerRef}>
                                {messages.length === 0 && selectedUserId ? (
                                    <div className="line-chat-empty">
                                        <i className="bi bi-chat-square-text" />
                                        <p>{t.emptyChatHint}</p>
                                    </div>
                                ) : (
                                    messages.map(msg => (
                                        <div key={msg.id} className={`message-row ${msg.direction === 'out' ? 'outgoing' : 'incoming'}`}>
                                            <div className={`message-bubble ${msg.direction === 'out' ? 'outgoing' : 'incoming'}`}>
                                                {msg.message_type === 'text' && <div className="message-text">{msg.text}</div>}
                                                {(msg.preview_url || msg.file_path || (msg.status === 'sending' && msg.message_type === 'file')) && (
                                                    <div className="message-attachment">
                                                        {msg.preview_url ? (
                                                            <img
                                                                src={msg.preview_url}
                                                                alt="preview"
                                                            />
                                                        ) : msg.file_path ? (
                                                            isImage(msg.file_path) ? (
                                                                <a
                                                                    href={`${BASE_URL}${msg.file_path}`}
                                                                    target="_blank"
                                                                    rel="noreferrer"
                                                                >
                                                                    <img
                                                                        src={`${BASE_URL}${msg.file_path}`}
                                                                        alt="uploaded"
                                                                    />
                                                                </a>
                                                            ) : (
                                                                <div className="file-link">
                                                                    {renderFileIcon(msg.file_path)}
                                                                    <a
                                                                        href={`${BASE_URL}${msg.file_path}`}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                    >
                                                                        {msg.file_path.split('/').pop()}
                                                                    </a>
                                                                </div>
                                                            )
                                                        ) : (
                                                            <div className="file-link">
                                                                {renderFileIcon(msg.text || '')}
                                                                <span>{msg.text || t.attachment}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="message-meta">
                                                {msg.direction === 'out' ? (
                                                    <span>
                                                        {msg.status === 'failed'
                                                            ? t.statusFailed
                                                            : msg.is_read
                                                                ? t.statusRead
                                                                : msg.status === 'sending'
                                                                    ? t.statusSending
                                                                    : t.statusSent}
                                                        {' '}•{' '}{formatTime(msg.timestamp)}
                                                    </span>
                                                ) : (
                                                    <span>{formatTime(msg.timestamp)}</span>
                                                )}
                                            </div>
                                        </div>
                                    ))
                                )}
                                <div ref={chatRef} />
                            </div>

                            {showScrollToBottom && (
                                <button
                                    type="button"
                                    className="line-chat-scroll"
                                    onClick={() => chatRef.current?.scrollIntoView({ behavior: 'smooth' })}
                                >
                                    <i className="bi bi-arrow-down" />
                                </button>
                            )}

                            {selectedUserId && (
                                <div className="line-chat-input">
                                    <label className="line-chat-attachment">
                                        <i className="bi bi-paperclip" />
                                        <input
                                            type="file"
                                            accept="image/*,application/pdf,audio/*"
                                            onChange={(e) => setFile(e.target.files[0])}
                                            style={{ display: 'none' }}
                                        />
                                    </label>

                                    <textarea
                                        className="line-chat-textarea"
                                        placeholder={t.typeMessagePlaceholder}
                                        rows={1}
                                        value={text}
                                        onChange={(e) => setText(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                sendMessage();
                                            }
                                        }}
                                    />

                                    <button type="button" className="line-chat-send" onClick={sendMessage}>
                                        <i className="bi bi-send" />
                                    </button>
                                </div>
                            )}

                            {file && (
                                <div className="line-chat-file-preview">
                                    <i className="bi bi-file-earmark" /> {file.name}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}