// src/components/modals/Card7AssignmentsModal.jsx
import React, { useEffect, useState } from 'react';
import api from '../api';

function fmtPct(n) {
  if (n == null) return '-';
  return `${Math.round(Number(n) * 100)}%`;
}
function formatMinutesToHM(mins) {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}h ${mm}m`;
}

export default function Card7AssignmentsModal({ show, onClose, from, to, username }) {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState(''); // filter optional
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!show) return;
    (async () => {
      try {
        setErr(''); setLoading(true);
        const params = { from, to };
        if (username && username.trim()) params.username = username.trim();
        if (status) params.status = status;
        const { data } = await api.get('/ts/user-dashboard/card7/assignments', { params });
        setRows(data.rows || []);
      } catch (e) {
        setErr(e?.response?.data?.error || e?.message || 'Failed to load assignments');
      } finally {
        setLoading(false);
      }
    })();
  }, [show, from, to, username, status]);

  if (!show) return null;

  return (
    <>
      <div
        className="modal fade show d-block"
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        onClick={(e)=>{ if(e.target.classList.contains('modal')) onClose?.(); }}
      >
        <div className="modal-dialog modal-xl modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <div className="d-flex flex-column">
                <h5 className="modal-title">Assignments — Minutes & %Completion</h5>
                <div className="small text-muted">{from} → {to}{username ? ` — ${username}` : ''}</div>
              </div>
              <button className="btn-close" onClick={onClose} />
            </div>
            <div className="modal-body">
              <div className="d-flex align-items-end gap-2 mb-2">
                <div>
                  <label className="form-label small">Status</label>
                  <select className="form-select form-select-sm" value={status} onChange={(e)=>setStatus(e.target.value)}>
                    <option value="">All</option>
                    <option value="open">open</option>
                    <option value="in_progress">in_progress</option>
                    <option value="blocked">blocked</option>
                    <option value="ready_for_review">ready_for_review</option>
                    <option value="done">done</option>
                    <option value="cancelled">cancelled</option>
                  </select>
                </div>
              </div>

              {loading && 'Loading…'}
              {!loading && err && <div className="alert alert-danger">{err}</div>}
              {!loading && !err && rows.length === 0 && <div className="text-muted">No data.</div>}
              {!loading && !err && rows.length > 0 && (
                <div className="table-responsive">
                  <table className="table table-sm align-middle">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Assignment</th>
                        <th>Status</th>
                        <th className="text-end">Minutes</th>
                        <th className="text-end">Minutes (H:M)</th>
                        <th className="text-end">Estimated</th>
                        <th className="text-end">Estimated (H:M)</th>
                        <th className="text-end">%Completion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, idx)=>(
                        <tr key={idx}>
                          <td>{r.username}</td>
                          <td>{r.assignment_name ?? `#${r.assignment_id}`}</td>
                          <td>{r.status ?? '-'}</td>
                          <td className="text-end">{r.minutes}</td>
                          <td className="text-end">{formatMinutesToHM(r.minutes)}</td>
                          <td className="text-end">{r.estimated_minutes ?? '-'}</td>
                          <td className="text-end">{r.estimated_minutes != null ? formatMinutesToHM(r.estimated_minutes) : '-'}</td>
                          <td className="text-end">{fmtPct(r.completion)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={onClose}>Close</button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show"></div>
    </>
  );
}
