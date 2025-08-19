import React, { useEffect, useState } from 'react';
import { Container, Spinner, Alert, Button } from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';
import Sidebar from '../Components/Sidebar';

function LogViewer() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const token = localStorage.getItem('token');
  const headers = { Authorization: `Bearer ${token}` };

  const fetchLogs = async () => {
    try {
      const res = await axios.get(`${process.env.REACT_APP_API_URL}/api/logs`, { headers });
      setLogs(res.data);
    } catch (err) {
      Swal.fire('เกิดข้อผิดพลาด', 'ไม่สามารถโหลด log ได้', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const getAlertVariant = (log) => {
    const statusMatch = log.match(/"\s(\d{3})\s/); // ค้นหา status code
    const status = statusMatch ? parseInt(statusMatch[1]) : null;

    if (!status) return 'secondary';
    if (status >= 200 && status < 300) return 'success';
    if (status >= 300 && status < 400) return 'warning';
    return 'danger';
  };

  return (
    <>
      <Sidebar />
      <Container className="py-4">
        <h4>📜 Logs ระบบ</h4>

        <Button variant="outline-primary" size="sm" onClick={fetchLogs} className="mb-3">
          🔄 โหลดใหม่
        </Button>

        {loading ? (
          <Spinner animation="border" />
        ) : logs.length === 0 ? (
          <Alert variant="info">ไม่มี log แสดง</Alert>
        ) : (
          <div style={{ maxHeight: '75vh', overflowY: 'auto' }}>
            {logs.map((log, index) => (
              <Alert
                key={index}
                variant={getAlertVariant(log)}
                className="py-2 px-3 mb-2"
                style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}
              >
                {log}
              </Alert>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}

export default LogViewer;