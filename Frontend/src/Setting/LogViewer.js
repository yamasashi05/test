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
      title: 'System Logs',
      lastUpdated: 'Last updated',
      loading: 'Loading...',
      autoPause: '⏸️ Pause Auto-Refresh',
      autoStart: '▶️ Auto Refresh',
      refresh: '🔄 Refresh',
      download: '⬇️ Download',
      search: 'Search',
      searchPlaceholder: 'Type to filter...',
      clear: 'Clear',
      all: 'All',
      empty: 'No logs to display',
      copy: 'Copy',
      copyOkTitle: 'Copied',
      copyFailTitle: 'Error',
      copyFailText: 'Copy failed',
      errorTitle: 'Error',
      errorFetchLogs: 'Could not load logs',
    },
    th: {
      title: 'Logs ระบบ',
      lastUpdated: 'อัปเดตล่าสุด',
      loading: 'กำลังโหลด...',
      autoPause: '⏸️ หยุดอัปเดต',
      autoStart: '▶️ อัปเดตอัตโนมัติ',
      refresh: '🔄 โหลดใหม่',
      download: '⬇️ ดาวน์โหลด',
      search: 'ค้นหา',
      searchPlaceholder: 'พิมพ์คำค้นหา...',
      clear: 'ล้าง',
      all: 'ทั้งหมด',
      empty: 'ไม่มี log แสดง',
      copy: 'คัดลอก',
      copyOkTitle: 'คัดลอกแล้ว',
      copyFailTitle: 'เกิดข้อผิดพลาด',
      copyFailText: 'คัดลอกไม่สำเร็จ',
      errorTitle: 'เกิดข้อผิดพลาด',
      errorFetchLogs: 'ไม่สามารถโหลด log ได้',
    },
  }), []);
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
      Swal.fire(STR[language].errorTitle, STR[language].errorFetchLogs, 'error');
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
      Swal.fire({ icon: 'success', title: STR[language].copyOkTitle, timer: 1000, showConfirmButton: false });
    } catch (e) {
      Swal.fire(STR[language].copyFailTitle, STR[language].copyFailText, 'error');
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
                <h5 className="mb-1">📜 {STR[language].title}</h5>
                <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                  {lastUpdated ? `${STR[language].lastUpdated}: ${lastUpdated.toLocaleString()}` : STR[language].loading }
                </div>
              </Col>
              <Col sm="auto" className="d-flex gap-2">
                <Button variant="outline-secondary" size="sm" onClick={() => setAutoRefresh((v) => !v)}>
                  {autoRefresh ? STR[language].autoPause : STR[language].autoStart}
                </Button>
                <Button variant="outline-primary" size="sm" onClick={fetchLogs}>
                  {STR[language].refresh}
                </Button>
                <Button variant="outline-success" size="sm" onClick={handleExport}>
                  {STR[language].download}
                </Button>
              </Col>
            </Row>
            <Row className="mt-3 g-2">
              <Col md>
                <InputGroup>
                  <InputGroup.Text>{STR[language].search}</InputGroup.Text>
                  <Form.Control
                    placeholder={STR[language].searchPlaceholder}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <Button variant="outline-secondary" onClick={() => setSearch('')}>{STR[language].clear}</Button>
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
                    {STR[language].all}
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
              <Alert variant="info" className="mb-0">{STR[language].empty}</Alert>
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
                            <Button size="sm" variant="outline-secondary" onClick={() => handleCopy(log)}>{STR[language].copy}</Button>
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
