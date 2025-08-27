// src/components/modals/Card2EntriesModal.jsx
import React, { useEffect, useState, useCallback } from 'react';
import api from '../api';

/* ---------- helpers ---------- */
function formatMinutesToHM(mins) {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}h ${mm}m`;
}

// รับได้ทั้ง ISO (…Z) และ "YYYY-MM-DD HH:mm:ss"
function parseDateFlexible(v) {
  if (!v) return null;
  // ถ้าเป็น Date แล้ว
  if (v instanceof Date) return isNaN(v) ? null : v;

  const s = String(v);
  // ISO / RFC
  const dISO = new Date(s);
  if (!isNaN(dISO)) return dISO;

  // รูปแบบ 2025-08-25 10:42:00 (ไม่มี timezone)
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
  if (m) {
    // ให้ตีความเป็นเวลาท้องถิ่นของเครื่องผู้ใช้
    return new Date(
      Number(m[1]),
      Number(m[2]) - 1,
      Number(m[3]),
      Number(m[4]),
      Number(m[5]),
      Number(m[6])
    );
  }
  return null;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatAsBangkokYYYYMMDD_HHMMSS(v) {
  const d = parseDateFlexible(v);
  if (!d) return '—';
  // ใช้ timezone Asia/Bangkok ให้ถูกต้อง
  const dtf = new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  // dtf ให้เป็น "DD/MM/YY, HH:MM:SS" สำหรับ locale th-TH
  // เราแปลงเป็น YYYY-MM-DD HH:mm:ss เองเพื่อความสม่ำเสมอ
  const parts = dtf.formatToParts(d).reduce((acc, p) => {
    acc[p.type] = p.value;
    return acc;
  }, {});
  // parts.day, parts.month, parts.year, parts.hour, parts.minute, parts.second
  const yyyy = parts.year?.padStart(4, '0');
  const mm = pad2(parts.month);
  const dd = pad2(parts.day);
  const hh = pad2(parts.hour);
  const mi = pad2(parts.minute);
  const ss = pad2(parts.second);
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

function downloadCSV(rows, filename = 'entries.csv') {
  if (!rows?.length) return;
  const header = ['id', 'username', 'description', 'source', 'duration_hm', 'start_local', 'end_local'];
  const lines = [header.join(',')].concat(
    rows.map((r) =>
      [
        r.id,
        r.username,
        JSON.stringify(r.description ?? ''),
        r.source,
        formatMinutesToHM(r.duration_minutes),
        formatAsBangkokYYYYMMDD_HHMMSS(r.start_time),
        r.end_time ? formatAsBangkokYYYYMMDD_HHMMSS(r.end_time) : 'running'
      ].join(',')
    )
  );
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- component ---------- */
export default function Card2EntriesModal({ show, onClose, from, to, username }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(0);
  const [err, setErr] = useState('');
  const limit = 50;

  const fetchPage = useCallback(async () => {
    if (!show) return;
    try {
      setErr('');
      setLoading(true);
      const params = { from, to, limit, offset: page * limit };
      if (username && username.trim()) params.username = username.trim();
      const { data } = await api.get('/ts/user-dashboard/card2/entries', { params });
      setRows(data.rows || []);
    } catch (e) {
      setErr(e?.response?.data?.error || e?.message || 'Failed to load entries');
    } finally {
      setLoading(false);
    }
  }, [show, from, to, username, page]);

  useEffect(() => { if (show) fetchPage(); }, [show, fetchPage]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, onClose]);

  const onBackdropClick = (e) => { if (e.target.classList.contains('modal')) onClose?.(); };

  if (!show) return null;

  return (
    <>
      <div className="modal fade show d-block" tabIndex="-1" role="dialog" aria-modal="true" onClick={onBackdropClick}>
        <div className="modal-dialog modal-xl modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title">
                Entries ({from} → {to}){username ? ` — ${username}` : ''}
              </h5>
              <button className="btn-close" onClick={onClose} aria-label="Close" />
            </div>
            <div className="modal-body">
              {loading && <div>Loading…</div>}
              {!loading && err && <div className="alert alert-danger">{err}</div>}
              {!loading && !err && rows.length === 0 && <div className="text-muted">No data for this filter.</div>}
              {!loading && !err && rows.length > 0 && (
                <div className="table-responsive">
                  <table className="table table-sm align-middle">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>User</th>
                        <th>Description</th>
                        <th>Source</th>
                        <th className="text-end">Duration</th>
                        <th>Start</th>
                        <th>End</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => {
                        const startLocal = formatAsBangkokYYYYMMDD_HHMMSS(r.start_time);
                        const endLocal = r.end_time ? formatAsBangkokYYYYMMDD_HHMMSS(r.end_time) : null;
                        return (
                          <tr key={r.id}>
                            <td>{r.id}</td>
                            <td>{r.username}</td>
                            <td className="text-truncate" style={{ maxWidth: 420 }} title={r.description || ''}>
                              {r.description}
                            </td>
                            <td>{r.source}</td>
                            <td className="text-end">{formatMinutesToHM(r.duration_minutes)}</td>
                            <td>{startLocal}</td>
                            <td>
                              {endLocal ? (
                                endLocal
                              ) : (
                                <span className="badge bg-warning text-dark">running</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-footer d-flex justify-content-between">
              <div className="d-flex gap-2">
                <button
                  className="btn btn-outline-secondary"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={loading || page === 0}
                >
                  Prev
                </button>
                <button
                  className="btn btn-outline-secondary"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={loading}
                >
                  Next
                </button>
              </div>
              <div className="d-flex gap-2">
                <button className="btn btn-outline-primary" onClick={() => downloadCSV(rows)}>
                  Export CSV
                </button>
                <button className="btn btn-primary" onClick={onClose}>Close</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show"></div>
    </>
  );
}
