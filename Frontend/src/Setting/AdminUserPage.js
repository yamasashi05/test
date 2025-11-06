// AdminUserPage.js
import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';

const MySwal = withReactContent(Swal);

export default function AdminUserPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');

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
        MySwal.fire('Error', 'Could not fetch user data.', 'error');
      });
  };

  const handleRoleChange = (id, newRole) => {
    axios.put(`${process.env.REACT_APP_API_URL}/api/users/${id}/role`, { role: newRole }, getAuthHeaders())
      .then(fetchUsers)
      .catch(err => {
        console.error("Change Role Error:", err.response || err);
        MySwal.fire('Error', err.response?.data?.error || 'Could not change role.', 'error');
      });
  };

  const handleUsernameChange = (id, currentUsername) => {
    MySwal.fire({
      title: 'แก้ไข Username',
      input: 'text',
      inputValue: currentUsername,
      showCancelButton: true,
      confirmButtonText: 'บันทึก',
      cancelButtonText: 'ยกเลิก',
      inputValidator: (value) => {
        if (!value || value.trim() === '') {
          return 'กรุณากรอก Username!';
        }
      }
    }).then((result) => {
      if (result.isConfirmed) {
        axios.put(`${process.env.REACT_APP_API_URL}/api/users/${id}/username`, { username: result.value }, getAuthHeaders())
          .then(() => {
            MySwal.fire('สำเร็จ!', 'Username ถูกเปลี่ยนเรียบร้อยแล้ว', 'success');
            fetchUsers();
          })
          .catch(err => {
            console.error("Update Username Error:", err.response || err);
            MySwal.fire('ผิดพลาด!', err.response?.data?.error || 'ไม่สามารถเปลี่ยน Username ได้', 'error');
          });
      }
    });
  };

  const handleDelete = (id) => {
    MySwal.fire({
      title: 'ลบผู้ใช้นี้?',
      text: 'คุณแน่ใจหรือไม่ว่าต้องการลบ',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'ใช่, ลบเลย',
      cancelButtonText: 'ยกเลิก'
    }).then((result) => {
      if (result.isConfirmed) {
        axios.delete(`${process.env.REACT_APP_API_URL}/api/users/${id}`, getAuthHeaders())
          .then(fetchUsers)
          .catch(err => {
            console.error("Delete User Error:", err.response || err);
            MySwal.fire('Error', err.response?.data?.error || 'Could not delete user.', 'error');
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
      <h3>🛠️ จัดการผู้ใช้งาน</h3>
      <input
        type="text"
        className="form-control mb-3"
        placeholder="🔍 ค้นหา Username, Email หรือ บทบาท"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {/* -- TABLE VIEW: For Tablets and Desktops (hidden on mobile) -- */}
      <div className="table-responsive d-none d-md-block">
        <table className="table table-bordered table-hover align-middle">
          <thead className="table-dark">
            <tr>
              <th>👤 Username</th>
              <th>📧 Email</th>
              <th>🎖 Role</th>
              <th>🛠 Actions</th>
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
                    ✏ Edit
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDelete(user.id)}
                  >
                    🗑 Delete
                  </button>
                </td>
              </tr>
            ))}
            {filteredUsers.length === 0 && (
              <tr>
                <td colSpan="4" className="text-center">No users found.</td>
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
                <p className="card-text"><strong>Username:</strong> {user.username}</p>
                <p className="card-text"><strong>Email:</strong> {user.email || '—'}</p>
                <div className="mb-3">
                  <label className="form-label fw-bold">Role:</label>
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
                  ✏ Edit
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDelete(user.id)}
                >
                  🗑 Delete
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center">No users found.</div>
        )}
      </div>
    </div>
  );
}
