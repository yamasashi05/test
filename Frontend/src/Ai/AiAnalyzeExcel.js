import React, { useEffect, useState } from 'react';
import axios from 'axios';

// ปรับให้ตรงกับ Express ของคุณ
const API_BASE_URL = 'http://localhost:3000/api';

const LeadGroupReviewPage = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState(''); // '', pending, edited, approved, rejected
  const [error, setError] = useState('');

  // state สำหรับ edit แถว
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    suggested_group_id: '',
    suggested_group_code: '',
    suggested_group_name: '',
  });

  // ดึงข้อมูลจาก lead_group_review_queue
  const fetchQueue = async () => {
    try {
      setLoading(true);
      setError('');

      const params = {};
      if (statusFilter) {
        params.status = statusFilter;
      }

      const res = await axios.get(`${API_BASE_URL}/lead-group-review-queue`, {
        params,
      });

      setRows(res.data || []);
    } catch (err) {
      console.error('fetchQueue error:', err);
      setError('โหลดข้อมูลไม่สำเร็จ');
    } finally {
      setLoading(false);
    }
  };

  // โหลดครั้งแรก + โหลดใหม่เมื่อเปลี่ยน filter
  useEffect(() => {
    fetchQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  // --- อัปโหลดไฟล์ Excel ไปที่ n8n ---
  const handleFileChange = (e) => {
    const f = e.target.files[0];
    setFile(f || null);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      alert('กรุณาเลือกไฟล์ Excel ก่อน');
      return;
    }

    try {
      setUploading(true);
      setError('');

      const formData = new FormData();
      formData.append('data', file); // ชื่อ field "file" ฝั่ง n8n รับตามนี้
      // ถ้าอยากส่ง data เพิ่ม:
      formData.append(
        'data',
        JSON.stringify({
          uploadedBy: 'admin',
          note: 'upload from React',
        })
      );

     const res = await axios.post("http://localhost:5678/webhook-test/A-excel", formData,{
    headers: { "Content-Type": "multipart/form-data" }
  });

  console.log("📌 Response จาก n8n:", res.data);
      

      alert('อัปโหลดสำเร็จ ส่งไป n8n แล้ว');
      // หลังอัปโหลดเสร็จ ถ้า n8n ไปเขียนลง DB แล้ว
      // เราก็สั่งโหลด queue ใหม่
      await fetchQueue();
    } catch (err) {
      console.error('upload error:', err);
      setError('อัปโหลดไฟล์ไม่สำเร็จ');
    } finally {
      setUploading(false);
    }
  };

  // --- จัดการ Edit แถว ---
  const startEdit = (row) => {
    setEditingId(row.id);
    setEditForm({
      suggested_group_id: row.suggested_group_id || '',
      suggested_group_code: row.suggested_group_code || '',
      suggested_group_name: row.suggested_group_name || '',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditForm({
      suggested_group_id: '',
      suggested_group_code: '',
      suggested_group_name: '',
    });
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const saveEdit = async (id) => {
    try {
      setError('');
      await axios.put(
        `${API_BASE_URL}/lead-group-review-queue/${id}/edit`,
        {
          suggested_group_id: editForm.suggested_group_id || null,
          suggested_group_code: editForm.suggested_group_code,
          suggested_group_name: editForm.suggested_group_name,
        }
      );

      await fetchQueue();
      cancelEdit();
    } catch (err) {
      console.error('saveEdit error:', err);
      setError('บันทึกการแก้ไขไม่สำเร็จ');
    }
  };

  // --- เปลี่ยน status (approved / rejected) ---
  const updateStatus = async (id, status) => {
    if (!window.confirm(`ยืนยันการเปลี่ยนสถานะเป็น ${status}?`)) return;

    try {
      setError('');
      await axios.put(
        `${API_BASE_URL}/lead-group-review-queue/${id}/status`,
        { status }
      );

      await fetchQueue();
    } catch (err) {
      console.error('updateStatus error:', err);
      setError('เปลี่ยนสถานะไม่สำเร็จ');
    }
  };

  return (
    <div style={{ padding: '24px', fontFamily: 'sans-serif' }}>
      <h1>Lead Group Review Queue</h1>

      {/* อัปโหลดไฟล์ Excel ไป n8n */}
      <section
        style={{
          border: '1px solid #ddd',
          padding: '16px',
          marginBottom: '24px',
          borderRadius: '8px',
        }}
      >
        <h2>อัปโหลดไฟล์ Excel → ส่งไป n8n</h2>
        <form onSubmit={handleUpload}>
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileChange}
          />
          <button
            type="submit"
            disabled={uploading}
            style={{ marginLeft: '8px' }}
          >
            {uploading ? 'กำลังอัปโหลด...' : 'อัปโหลด'}
          </button>
        </form>
        <p style={{ fontSize: '12px', color: '#666', marginTop: '8px' }}>
          Endpoint: <code>POST http://localhost:5678/webhook-test/A-excel</code>
        </p>
      </section>

      {/* Filter status */}
      <section
        style={{
          border: '1px solid #ddd',
          padding: '16px',
          marginBottom: '16px',
          borderRadius: '8px',
        }}
      >
        <div style={{ marginBottom: '8px' }}>
          <label>
            สถานะ:{' '}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">(ทั้งหมด)</option>
              <option value="pending">pending</option>
              <option value="edited">edited</option>
              <option value="approved">approved</option>
              <option value="rejected">rejected</option>
            </select>
          </label>
          <button
            type="button"
            onClick={fetchQueue}
            style={{ marginLeft: '8px' }}
          >
            รีเฟรช
          </button>
        </div>
        {loading && <div>กำลังโหลดข้อมูล...</div>}
        {error && <div style={{ color: 'red' }}>{error}</div>}
      </section>

      {/* ตารางแสดง lead_group_review_queue */}
      <section
        style={{
          border: '1px solid #ddd',
          padding: '16px',
          borderRadius: '8px',
        }}
      >
        <h2>รายการในคิว</h2>
        {rows.length === 0 && !loading && (
          <div>ยังไม่มีข้อมูลในคิว</div>
        )}

        {rows.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                borderCollapse: 'collapse',
                width: '100%',
                marginTop: '8px',
              }}
            >
              <thead>
                <tr>
                  <th style={thStyle}>ID</th>
                  <th style={thStyle}>Lead ID</th>
                  <th style={thStyle}>Current Group</th>
                  <th style={thStyle}>Suggested Group</th>
                  <th style={thStyle}>Final Group</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isEditing = editingId === row.id;
                  return (
                    <tr key={row.id}>
                      <td style={tdStyle}>{row.id}</td>
                      <td style={tdStyle}>{row.lead_id}</td>
                      <td style={tdStyle}>
                        <div>{row.current_group_code}</div>
                        <div style={{ fontSize: '12px', color: '#666' }}>
                          {row.current_group_name}
                        </div>
                      </td>
                      <td style={tdStyle}>
                        {isEditing ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            <input
                              type="text"
                              name="suggested_group_id"
                              placeholder="suggested_group_id"
                              value={editForm.suggested_group_id}
                              onChange={handleEditChange}
                            />
                            <input
                              type="text"
                              name="suggested_group_code"
                              placeholder="suggested_group_code"
                              value={editForm.suggested_group_code}
                              onChange={handleEditChange}
                            />
                            <input
                              type="text"
                              name="suggested_group_name"
                              placeholder="suggested_group_name"
                              value={editForm.suggested_group_name}
                              onChange={handleEditChange}
                            />
                          </div>
                        ) : (
                          <>
                            <div>{row.suggested_group_code}</div>
                            <div style={{ fontSize: '12px', color: '#666' }}>
                              {row.suggested_group_name}
                            </div>
                          </>
                        )}
                      </td>
                      <td style={tdStyle}>
                        <div>{row.final_group_code}</div>
                        <div style={{ fontSize: '12px', color: '#666' }}>
                          {row.final_group_name}
                        </div>
                      </td>
                      <td style={tdStyle}>{row.status}</td>
                      <td style={tdStyle}>
                        {/* ปุ่มแก้ไข */}
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => saveEdit(row.id)}
                              style={{ marginRight: '4px' }}
                            >
                              บันทึก
                            </button>
                            <button onClick={cancelEdit}>ยกเลิก</button>
                          </>
                        ) : (
                          <button
                            onClick={() => startEdit(row)}
                            style={{ marginRight: '4px' }}
                          >
                            แก้ไข
                          </button>
                        )}

                        {/* ปุ่ม Approve / Reject */}
                        <div style={{ marginTop: '4px' }}>
                          <button
                            onClick={() => updateStatus(row.id, 'approved')}
                            disabled={row.status === 'approved'}
                            style={{ marginRight: '4px' }}
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => updateStatus(row.id, 'rejected')}
                            disabled={row.status === 'rejected'}
                          >
                            Reject
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

const thStyle = {
  border: '1px solid #ddd',
  padding: '8px',
  background: '#f5f5f5',
  textAlign: 'left',
};

const tdStyle = {
  border: '1px solid #ddd',
  padding: '8px',
  verticalAlign: 'top',
};

export default LeadGroupReviewPage;
