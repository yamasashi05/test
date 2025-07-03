import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { toast, ToastContainer } from 'react-toastify';
import AssignCompanyModal from './AssignCompanyModal';


const socket = io(process.env.REACT_APP_API_URL);

export default function AdminChat() {
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const chatEndRef = useRef(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedUserForAssign, setSelectedUserForAssign] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [activeUserId, setActiveUserId] = useState(null);
  const token = localStorage.getItem('token');
  useEffect(() => {
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/line-users`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    setUsers(res.data);
  };

  useEffect(() => {
    const fetchMessages = async () => {
      if (!selectedUserId) return;
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/line-messages`, {
        params: { userId: selectedUserId }, headers: { Authorization: `Bearer ${token}` }

      });
      setMessages(res.data);
      await axios.patch(`${process.env.REACT_APP_API_URL}/api/line-messages/mark-read`, {
        userId: selectedUserId, headers: { Authorization: `Bearer ${token}` }

      });
    };
    fetchMessages();
  }, [selectedUserId]);

  useEffect(() => {
    const handleNewMessage = async (msg) => {
      if (msg.user_id === selectedUserId) {
        setMessages(prev => [...prev, msg]);
        await axios.patch(`${process.env.REACT_APP_API_URL}/api/line-messages/mark-read`, {
          messageIds: [msg.id], headers: { Authorization: `Bearer ${token}` }

        });
      }
      await fetchUsers();
      const sender = users.find(u => u.user_id === msg.user_id);
      toast.info(
        <div
          onClick={() => {
            setSelectedUserId(msg.user_id); // เลือกผู้ใช้
            setTimeout(() => {
              if (chatEndRef.current) {
                chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
              }
            }, 500);
          }}
          style={{ cursor: 'pointer' }}
        >
          <strong>💬 {sender?.display_name || msg.user_id}</strong><br />
          <div>{msg.text || `[${msg.message_type}]`}</div>
        </div>,
        {
          position: 'top-right',
          autoClose: 5000,
          closeOnClick: false, // ป้องกันการปิด toast อัตโนมัติเมื่อคลิก
          pauseOnHover: true,
        }
      );


    };
    socket.on('new_message', handleNewMessage);
    return () => socket.off('new_message', handleNewMessage);
  }, [selectedUserId, users]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (isSending || (!newMessage.trim() && !selectedFile)) return;
    setIsSending(true);
    const formData = new FormData();
    formData.append('userId', selectedUserId);
    if (newMessage) formData.append('text', newMessage);
    if (selectedFile) formData.append('file', selectedFile);
    try {
      await axios.post(`${process.env.REACT_APP_API_URL}/api/line/push`, formData, {
        headers: { Authorization: `Bearer ${token}` }

      });
      setNewMessage('');
      setSelectedFile(null);
    } catch (err) {
      toast.error('❌ ส่งไม่สำเร็จ: ' + err.message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="container-fluid h-100" style={{ fontFamily: 'Arial, sans-serif' }}>
      <div className="row h-100">

        {/* Sidebar Desktop */}
        <div className="col-md-4 col-lg-3 border-end d-none d-md-block overflow-auto bg-white">
          <h5 className="p-3 border-bottom">📋 ผู้ใช้ LINE</h5>
          {users.map(user => (
            <div
              key={user.user_id}
              className={`d-flex align-items-center p-3 border-bottom ${user.user_id === selectedUserId ? 'bg-light' : ''}`}
              style={{ cursor: 'pointer' }}
            >
              <img
                src={user.picture_url || 'https://via.placeholder.com/40'}
                alt="avatar"
                className="rounded-circle me-3"
                width="40"
                height="40"
                onClick={() => setSelectedUserId(user.user_id)}
              />

              <div
                className="flex-grow-1"
                onClick={() => setSelectedUserId(user.user_id)}
              >
                <strong>{user.display_name || user.user_id}</strong><br />
                <small className="text-muted">{user.last_message_at || '-'}</small>
              </div>

              <button
                className="btn btn-outline-secondary btn-sm ms-2"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveUserId(user.user_id);
                  setShowModal(true);
                }}
              >
                ⚙️ ตั้งค่าบริษัท
              </button>

              {user.unread_count > 0 && (
                <span className="badge bg-danger ms-2">{user.unread_count}</span>
              )}
            </div>
          ))}
        </div>

        {/* Sidebar Mobile (Offcanvas) */}
        <div className={`offcanvas offcanvas-start ${showSidebar ? 'show' : ''}`}
          style={{ visibility: showSidebar ? 'visible' : 'hidden' }}
          tabIndex="-1">
          <div className="offcanvas-header">
            <h5 className="offcanvas-title">📋 ผู้ใช้ LINE</h5>
            <button type="button" className="btn-close" onClick={() => setShowSidebar(false)} />
          </div>
          <div className="offcanvas-body overflow-auto">
            {users.map(user => (
              <div
                key={user.user_id}
                className={`d-flex align-items-center p-3 border-bottom ${user.user_id === selectedUserId ? 'bg-light' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={() => {
                  setSelectedUserId(user.user_id);
                  setShowSidebar(false);
                }}
              >
                <img
                  src={user.picture_url || 'https://via.placeholder.com/40'}
                  alt="avatar"
                  className="rounded-circle me-3"
                  width="40"
                  height="40"
                />

                <div className="flex-grow-1">
                  <strong>{user.display_name || user.user_id}</strong><br />
                  <small className="text-muted">{user.last_message_at || '-'}</small>
                </div>

                {user.unread_count > 0 && (
                  <span className="badge bg-danger ms-2">{user.unread_count}</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Chat Area */}
        <div className="col-12 col-md-8 col-lg-9 d-flex flex-column h-100">

          {/* Header for Mobile */}
          <div className="d-md-none p-2 border-bottom bg-white d-flex justify-content-between align-items-center">
            <strong>📋 แชทผู้ใช้ LINE</strong>
            <button className="btn btn-outline-primary btn-sm" onClick={() => setShowSidebar(true)}>
              ☰ รายชื่อ
            </button>
          </div>
          {selectedUserId && (
            <div className="p-2 border-bottom bg-white d-flex justify-content-between align-items-center">
              <div>
                <strong>🧑‍💬 {users.find(u => u.user_id === selectedUserId)?.display_name || selectedUserId}</strong>
              </div>
              <button
                className="btn btn-sm btn-outline-danger"
                onClick={() => {
                  setSelectedUserId(null);
                  setMessages([]); // เคลียร์ข้อความทันที
                  setNewMessage('');
                  setSelectedFile(null);
                }}
              >
                ❌ ปิดแชท
              </button>

            </div>
          )}

          {/* Chat Messages */}
          <div className="flex-grow-1 overflow-auto p-3 bg-light" style={{ maxHeight: 'calc(100vh - 160px)', minHeight: 0 }}>
            {messages.map(msg => (
              <div key={msg.id} className={`mb-3 ${msg.direction === 'out' ? 'text-end' : 'text-start'}`}>
                <div className={`bubble ${msg.direction === 'out' ? 'bubble-out' : 'bubble-incoming'} shadow-sm`}>
                  {msg.message_type === 'text' && msg.text}
                  {msg.file_path && (
                    <div className="mt-2">
                      {msg.message_type.startsWith('image') ? (
                        <img
                          src={`${process.env.REACT_APP_API_URL}${msg.file_path}`}
                          alt="แนบจากผู้ใช้"
                          className="img-fluid rounded shadow-sm"
                          style={{ maxWidth: '250px', maxHeight: '250px' }}
                        />
                      ) : (
                        <a
                          href={`${process.env.REACT_APP_API_URL}${msg.file_path}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          📎 เปิดไฟล์แนบ ({msg.message_type})
                        </a>
                      )}
                    </div>
                  )}

                  <div className="text-end text-muted small mt-1">{msg.timestamp}</div>
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Message Input */}
          {selectedUserId && (
            <div className="border-top bg-white p-3 position-sticky bottom-0 w-100">
              <div className="d-flex align-items-end gap-2">

                <label className="btn btn-light border rounded-circle d-flex align-items-center justify-content-center" style={{ width: 38, height: 38 }}>
                  <i className="bi bi-paperclip" />
                  <input
                    type="file"
                    accept="image/*,application/pdf,audio/*"
                    onChange={(e) => setSelectedFile(e.target.files[0])}
                    style={{ display: 'none' }}
                  />
                </label>

                <div className="flex-grow-1">
                  <textarea
                    className="form-control rounded-pill px-3 py-2 shadow-sm"
                    placeholder="พิมพ์ข้อความ..."
                    rows={1}
                    style={{ resize: 'none', fontSize: '1rem' }}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                  />
                </div>

                <button
                  className="btn btn-primary rounded-circle d-flex align-items-center justify-content-center"
                  style={{ width: 42, height: 42 }}
                  onClick={handleSend}
                  disabled={isSending}
                >
                  <i className="bi bi-send" />
                </button>
              </div>

              {selectedFile && (
                <div className="mt-2 small text-muted d-flex align-items-center gap-2">
                  <i className="bi bi-file-earmark" /> {selectedFile.name}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Toast + Modal */}
      <ToastContainer />
      <AssignCompanyModal
        show={showModal}
        onHide={() => setShowModal(false)}
        userId={activeUserId}
      />
    </div>
  );

}
