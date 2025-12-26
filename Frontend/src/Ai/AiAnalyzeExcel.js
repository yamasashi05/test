import React, { useEffect, useState } from 'react';
import axios from 'axios';

// ปรับให้ตรงกับ Express ของคุณ
const API_BASE_URL = 'http://localhost:3000/api';
const token = localStorage.getItem('token');

// เซ็ต default header ให้ axios ทุก request
axios.defaults.baseURL = API_BASE_URL;
axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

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

      const res = await axios.get('/lead-group-review-queue', {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      setRows(res.data || []);
      console.log('Fetched queue data:', res.data);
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
      // แนะนำให้ใช้คนละ key กัน เช่น "file" กับ "meta"
      formData.append('file', file);
      formData.append(
        'meta',
        JSON.stringify({
          uploadedBy: 'admin',
          note: 'upload from React',
        })
      );

      const res = await axios.post(
        'http://localhost:5678/webhook-test/A-excel',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
        }
      );

      console.log('📌 Response จาก n8n:', res.data);

      alert('อัปโหลดสำเร็จ ส่งไป n8n แล้ว');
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
    // ใช้ queue_id เป็นตัวอ้างอิง
    setEditingId(row.queue_id);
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

  const saveEdit = async (queueId) => {
    try {
      setError('');
      await axios.put(
        `/lead-group-review-queue/${queueId}/edit`,
        {
          suggested_group_id: editForm.suggested_group_id || null,
          suggested_group_code: editForm.suggested_group_code || null,
          suggested_group_name: editForm.suggested_group_name || null,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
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
  const updateStatus = async (queueId, status) => {
    if (!window.confirm(`ยืนยันการเปลี่ยนสถานะเป็น ${status}?`)) return;

    try {
      setError('');
      await axios.put(
        `/lead-group-review-queue/${queueId}/status`,
        { status },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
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
          Endpoint:{' '}
          <code>POST http://localhost:5678/webhook-test/A-excel</code>
        </p>
      </section>

      {/* Filter status */}
     <section
        style={{
          border: '1px solid #ddd',
          padding: '16px',
          borderRadius: '8px',
        }}
      >
        <h2>รายการในคิว</h2>
        {rows.length === 0 && !loading && <div>ยังไม่มีข้อมูลในคิว</div>}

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
                  <th style={thStyle}>Queue ID</th>
                  <th style={thStyle}>Account Code</th>
                  <th style={thStyle}>Account Name</th>
                  <th style={thStyle}>Reason</th>
                  <th style={thStyle}>Suggested Group</th>
                  <th style={thStyle}>Final Group</th>
                  <th style={thStyle}>Status</th>
                  <th style={thStyle}>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isEditing = editingId === row.queue_id;
                  return (
                    <tr key={row.queue_id}>
                      {/* Queue ID */}
                      <td style={tdStyle}>{row.queue_id}</td>

                      {/* Log จากที่ให้มา */}
                      <td style={tdStyle}>{row.account_code}</td>
                      <td style={tdStyle}>{row.account_name}</td>
                      <td style={tdStyle}>{row.reason}</td>

                      {/* Suggested Group */}
                      <td style={tdStyle}>
                        {isEditing ? (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                            }}
                          >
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
                            <div
                              style={{ fontSize: '12px', color: '#666' }}
                            >
                              {row.suggested_group_name}
                            </div>
                          </>
                        )}
                      </td>

                      {/* Final Group */}
                      <td style={tdStyle}>
                        <div>{row.final_group_code}</div>
                        <div
                          style={{ fontSize: '12px', color: '#666' }}
                        >
                          {row.final_group_name}
                        </div>
                      </td>

                      {/* Status */}
                      <td style={tdStyle}>{row.status}</td>

                      {/* Action */}
                      <td style={tdStyle}>
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => saveEdit(row.queue_id)}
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

                        <div style={{ marginTop: '4px' }}>
                          <button
                            onClick={() =>
                              updateStatus(row.queue_id, 'approved')
                            }
                            disabled={row.status === 'approved'}
                            style={{ marginRight: '4px' }}
                          >
                            Approve
                          </button>
                          <button
                            onClick={() =>
                              updateStatus(row.queue_id, 'rejected')
                            }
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
