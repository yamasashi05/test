import React, { useEffect, useMemo, useState } from 'react';
import {
  Container,
  Spinner,
  Alert,
  Button,
  Card,
  Form,
  InputGroup,
  Badge,
  ButtonGroup,
  ListGroup,
  Row,
  Col,
} from 'react-bootstrap';
import axios from 'axios';
import Swal from 'sweetalert2';

function LogViewer() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | '2' | '3' | '4' | '5'
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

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
      setLastUpdated(new Date());
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  // Auto refresh interval
  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(() => {
      fetchLogs();
    }, 30000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh]);

  const extractStatus = (log) => {
    const statusMatch = log.match(/"\s(\d{3})\b/);
    return statusMatch ? parseInt(statusMatch[1], 10) : null;
  };

  const extractMethod = (log) => {
    const methodMatch = log.match(/\b(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/);
    return methodMatch ? methodMatch[1] : null;
  };

  const getStatusVariant = (status) => {
    if (!status) return 'secondary';
    if (status >= 200 && status < 300) return 'success';
    if (status >= 300 && status < 400) return 'warning';
    if (status >= 400 && status < 500) return 'danger';
    return 'danger';
  };

  const getMethodVariant = (method) => {
    switch (method) {
      case 'GET':
        return 'primary';
      case 'POST':
        return 'success';
      case 'PUT':
      case 'PATCH':
        return 'warning';
      case 'DELETE':
        return 'danger';
      default:
        return 'secondary';
    }
  };

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (search && !log.toLowerCase().includes(search.toLowerCase())) return false;
      if (statusFilter === 'all') return true;
      const status = extractStatus(log);
      if (!status) return statusFilter === 'all';
      return String(status).startsWith(statusFilter);
    });
  }, [logs, search, statusFilter]);

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      Swal.fire({ icon: 'success', title: 'คัดลอกแล้ว', timer: 1000, showConfirmButton: false });
    } catch (e) {
      Swal.fire('เกิดข้อผิดพลาด', 'คัดลอกไม่สำเร็จ', 'error');
    }
  };

  const handleExport = () => {
    const content = filteredLogs.join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `logs_${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <Container className="py-4">
        <Card className="shadow-sm border-0">
          <Card.Header className="bg-white border-0 pb-0">
            <Row className="align-items-center g-2">
              <Col sm>
                <h5 className="mb-1">📜 Logs ระบบ</h5>
                <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                  {lastUpdated ? `อัปเดตล่าสุด: ${lastUpdated.toLocaleString()}` : 'กำลังโหลด...' }
                </div>
              </Col>
              <Col sm="auto" className="d-flex gap-2">
                <Button variant="outline-secondary" size="sm" onClick={() => setAutoRefresh((v) => !v)}>
                  {autoRefresh ? '⏸️ หยุดอัปเดต' : '▶️ อัปเดตอัตโนมัติ'}
                </Button>
                <Button variant="outline-primary" size="sm" onClick={fetchLogs}>
                  🔄 โหลดใหม่
                </Button>
                <Button variant="outline-success" size="sm" onClick={handleExport}>
                  ⬇️ ดาวน์โหลด
                </Button>
              </Col>
            </Row>
            <Row className="mt-3 g-2">
              <Col md>
                <InputGroup>
                  <InputGroup.Text>ค้นหา</InputGroup.Text>
                  <Form.Control
                    placeholder="พิมพ์คำค้นหา..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <Button variant="outline-secondary" onClick={() => setSearch('')}>ล้าง</Button>
                  )}
                </InputGroup>
              </Col>
              <Col md="auto">
                <ButtonGroup>
                  <Button
                    size="sm"
                    variant={statusFilter === 'all' ? 'dark' : 'outline-dark'}
                    onClick={() => setStatusFilter('all')}
                  >
                    ทั้งหมด
                  </Button>
                  {['2','3','4','5'].map((grp) => (
                    <Button
                      key={grp}
                      size="sm"
                      variant={statusFilter === grp ? 'primary' : 'outline-primary'}
                      onClick={() => setStatusFilter(grp)}
                    >
                      {grp}xx
                    </Button>
                  ))}
                </ButtonGroup>
              </Col>
            </Row>
          </Card.Header>
          <Card.Body className="pt-3">
            {loading ? (
              <div className="d-flex justify-content-center py-5"><Spinner animation="border" /></div>
            ) : logs.length === 0 ? (
              <Alert variant="info" className="mb-0">ไม่มี log แสดง</Alert>
            ) : (
              <div style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                <ListGroup variant="flush">
                  {filteredLogs.map((log, index) => {
                    const status = extractStatus(log);
                    const method = extractMethod(log);
                    return (
                      <ListGroup.Item key={index} className="px-0">
                        <div className="d-flex align-items-start justify-content-between gap-3">
                          <div className="d-flex align-items-start gap-2" style={{ minWidth: 0 }}>
                            <Badge bg={getStatusVariant(status)}>{status ?? '—'}</Badge>
                            {method && <Badge bg={getMethodVariant(method)}>{method}</Badge>}
                            <pre className="mb-0" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: '0.85rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                              {log}
                            </pre>
                          </div>
                          <div className="flex-shrink-0">
                            <Button size="sm" variant="outline-secondary" onClick={() => handleCopy(log)}>คัดลอก</Button>
                          </div>
                        </div>
                      </ListGroup.Item>
                    );
                  })}
                </ListGroup>
              </div>
            )}
          </Card.Body>
        </Card>
      </Container>
    </>
  );
}

export default LogViewer;
