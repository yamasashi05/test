// AdminUserPage.js
import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);

export default function AdminUserPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');

  useEffect(() => {
    const onLangEvt = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
    const onStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
    window.addEventListener('language-changed', onLangEvt);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('language-changed', onLangEvt);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const STR = useMemo(() => ({
    en: {
      title: '🛠️ Manage Users',
      searchPlaceholder: '🔍 Search Username, Email, or Role',
      thUsername: '👤 Username',
      thEmail: '📧 Email',
      thRole: '🎖 Role',
      thActions: '🛠 Actions',
      edit: '✏ Edit',
      delete: '🗑 Delete',
      noUsers: 'No users found.',
      cardUsername: 'Username:',
      cardEmail: 'Email:',
      cardRole: 'Role:',
      swalError: 'Error',
      swalFetchFail: 'Could not fetch user data.',
      swalEditTitle: 'Edit Username',
      swalSave: 'Save',
      swalCancel: 'Cancel',
      swalNeedUsername: 'Please enter a username!',
      swalSuccess: 'Success!',
      swalUsernameChanged: 'Username updated successfully',
      swalFail: 'Error!',
      swalUsernameChangeFail: 'Could not change username.',
      swalDeleteTitle: 'Delete this user?',
      swalDeleteText: 'Are you sure you want to delete?',
      swalDeleteConfirm: 'Yes, delete',
      swalDeleteCancel: 'Cancel',
      swalDeleteFail: 'Could not delete user.',
    },
    th: {
      title: '🛠️ จัดการผู้ใช้งาน',
      searchPlaceholder: '🔍 ค้นหา Username, Email หรือ บทบาท',
      thUsername: '👤 ชื่อผู้ใช้',
      thEmail: '📧 อีเมล',
      thRole: '🎖 บทบาท',
      thActions: '🛠 การจัดการ',
      edit: '✏ แก้ไข',
      delete: '🗑 ลบ',
      noUsers: 'ไม่พบผู้ใช้',
      cardUsername: 'ชื่อผู้ใช้:',
      cardEmail: 'อีเมล:',
      cardRole: 'บทบาท:',
      swalError: 'เกิดข้อผิดพลาด',
      swalFetchFail: 'ไม่สามารถดึงข้อมูลผู้ใช้ได้',
      swalEditTitle: 'แก้ไข Username',
      swalSave: 'บันทึก',
      swalCancel: 'ยกเลิก',
      swalNeedUsername: 'กรุณากรอก Username!',
      swalSuccess: 'สำเร็จ!',
      swalUsernameChanged: 'เปลี่ยน Username เรียบร้อยแล้ว',
      swalFail: 'ผิดพลาด!',
      swalUsernameChangeFail: 'ไม่สามารถเปลี่ยน Username ได้',
      swalDeleteTitle: 'ลบผู้ใช้นี้?',
      swalDeleteText: 'คุณแน่ใจหรือไม่ว่าต้องการลบ',
      swalDeleteConfirm: 'ใช่, ลบเลย',
      swalDeleteCancel: 'ยกเลิก',
      swalDeleteFail: 'ไม่สามารถลบผู้ใช้ได้',
    },
  }), []);

  useEffect(() => {
    fetchUsers();
  }, []);

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchUsers = () => {
    axios.get(`${process.env.REACT_APP_API_URL}/api/users`, getAuthHeaders())
      .then(res => setUsers(res.data))
      .catch(err => {
        console.error("Fetch Users Error:", err.response || err);
        MySwal.fire(STR[language].swalError, STR[language].swalFetchFail, 'error');
      });
  };

  const handleRoleChange = (id, newRole) => {
    axios.put(`${process.env.REACT_APP_API_URL}/api/users/${id}/role`, { role: newRole }, getAuthHeaders())
      .then(fetchUsers)
      .catch(err => {
        console.error("Change Role Error:", err.response || err);
        MySwal.fire(STR[language].swalError, err.response?.data?.error || STR[language].swalUsernameChangeFail, 'error');
      });
  };

  const handleUsernameChange = (id, currentUsername) => {
    MySwal.fire({
      title: STR[language].swalEditTitle,
      input: 'text',
      inputValue: currentUsername,
      showCancelButton: true,
      confirmButtonText: STR[language].swalSave,
      cancelButtonText: STR[language].swalCancel,
      inputValidator: (value) => {
        if (!value || value.trim() === '') {
          return STR[language].swalNeedUsername;
        }
      }
    }).then((result) => {
      if (result.isConfirmed) {
        axios.put(`${process.env.REACT_APP_API_URL}/api/users/${id}/username`, { username: result.value }, getAuthHeaders())
          .then(() => {
            MySwal.fire(STR[language].swalSuccess, STR[language].swalUsernameChanged, 'success');
            fetchUsers();
          })
          .catch(err => {
            console.error("Update Username Error:", err.response || err);
            MySwal.fire(STR[language].swalFail, err.response?.data?.error || STR[language].swalUsernameChangeFail, 'error');
          });
      }
    });
  };

  const handleDelete = (id) => {
    MySwal.fire({
      title: STR[language].swalDeleteTitle,
      text: STR[language].swalDeleteText,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: STR[language].swalDeleteConfirm,
      cancelButtonText: STR[language].swalDeleteCancel
    }).then((result) => {
      if (result.isConfirmed) {
        axios.delete(`${process.env.REACT_APP_API_URL}/api/users/${id}`, getAuthHeaders())
          .then(fetchUsers)
          .catch(err => {
            console.error("Delete User Error:", err.response || err);
            MySwal.fire(STR[language].swalError, err.response?.data?.error || STR[language].swalDeleteFail, 'error');
          });
      }
    });
  };

  const filteredUsers = users.filter(user =>
    (user.username && user.username.toLowerCase().includes(search.toLowerCase())) ||
    (user.email && user.email.toLowerCase().includes(search.toLowerCase())) ||
    (user.role && user.role.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="container mt-4">
      <h3>{STR[language].title}</h3>
      <input
        type="text"
        className="form-control mb-3"
        placeholder={STR[language].searchPlaceholder}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {/* -- TABLE VIEW: For Tablets and Desktops (hidden on mobile) -- */}
      <div className="table-responsive d-none d-md-block">
        <table className="table table-bordered table-hover align-middle">
          <thead className="table-dark">
            <tr>
              <th>{STR[language].thUsername}</th>
              <th>{STR[language].thEmail}</th>
              <th>{STR[language].thRole}</th>
              <th>{STR[language].thActions}</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map(user => (
              <tr key={user.id}>
                <td>{user.username}</td>
                <td>{user.email || '—'}</td>
                <td>
                  <select
                    className="form-select form-select-sm"
                    value={user.role}
                    onChange={(e) => handleRoleChange(user.id, e.target.value)}
                  >
                    <option value="intern">intern</option>
                    <option value="member">member</option>
                    <option value="employee">employee</option>
                    <option value="head">head</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td>
                  <button
                    className="btn btn-primary btn-sm me-2"
                    onClick={() => handleUsernameChange(user.id, user.username)}
                  >
                    {STR[language].edit}
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(user.id)}
                  >
                    {STR[language].delete}
                  </button>
                </td>
              </tr>
            ))}
            {filteredUsers.length === 0 && (
              <tr>
                <td colSpan="4" className="text-center">{STR[language].noUsers}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* -- CARD VIEW: For Mobile (hidden on tablet/desktop) -- */}
      <div className="d-md-none">
          {filteredUsers.length > 0 ? (
          filteredUsers.map(user => (
            <div className="card mb-3" key={user.id}>
              <div className="card-body">
                <p className="card-text"><strong>{STR[language].cardUsername}</strong> {user.username}</p>
                <p className="card-text"><strong>{STR[language].cardEmail}</strong> {user.email || '—'}</p>
                <div className="mb-3">
                  <label className="form-label fw-bold">{STR[language].cardRole}</label>
                  <select
                    className="form-select form-select-sm"
                    value={user.role}
                    onChange={(e) => handleRoleChange(user.id, e.target.value)}
                  >
                  <option value="intern">intern</option>
                  <option value="member">member</option>
                  <option value="employee">employee</option>
                  <option value="head">head</option>
                  <option value="admin">admin</option>
                  </select>
                </div>
                <button
                  className="btn btn-primary btn-sm me-2"
                  onClick={() => handleUsernameChange(user.id, user.username)}
                >
                  {STR[language].edit}
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDelete(user.id)}
                >
                  {STR[language].delete}
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center">{STR[language].noUsers}</div>
        )}
      </div>
    </div>
  );
}
