import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import Sidebar from '../Components/Sidebar';


const MySwal = withReactContent(Swal);

export default function AdminUserPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');

  useEffect(() => { fetchUsers(); }, []);

  const fetchUsers = () => {
    axios.get(`${process.env.REACT_APP_API_URL}/api/users`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    })
      .then(res => setUsers(res.data))
      .catch(err => console.error(err));
  };

  const handleRoleChange = (id, newRole) => {
    axios.put(`${process.env.REACT_APP_API_URL}/api/users/${id}/role`, { role: newRole }, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    }).then(fetchUsers).catch(err => console.error(err));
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
        axios.delete(`${process.env.REACT_APP_API_URL}/api/users/${id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        }).then(fetchUsers).catch(err => console.error(err));
      }
    });
  };

  const filtered = users.filter(u =>
    u.username.toLowerCase().includes(search.toLowerCase()) ||
    u.role.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="container mt-4">
      <Sidebar />
      <h3>🛠️ จัดการผู้ใช้งาน</h3>
      <input
        type="text"
        className="form-control mb-3"
        placeholder="🔍 ค้นหาชื่อหรือบทบาท"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <table className="table table-striped table-hover">
        <thead>
          <tr>
            <th>👤 Username</th>
            <th>🎖 Role</th>
            <th>🛠 จัดการ</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map(user => (
            <tr key={user.id}>
              <td>{user.username}</td>
              <td>
                <select
                  className="form-select form-select-sm"
                  value={user.role}
                  onChange={(e) => handleRoleChange(user.id, e.target.value)}
                >
                  <option value="employee">employee</option>
                  <option value="admin">admin</option>
                </select>
              </td>
              <td>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(user.id)}>
                  ลบ
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
