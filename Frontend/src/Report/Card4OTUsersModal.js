// src/components/modals/Card4OTUsersModal.jsx
import React, { useEffect, useState, useMemo } from 'react';
import api from '../api';

function formatMinutesToHM(mins) {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}h ${mm}m`;
}

export default function Card4OTUsersModal({ show, onClose, from, to, username }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!show) return;
    (async () => {
      try {
        setErr(''); setLoading(true);
        const params = { from, to };
        if (username && username.trim()) params.username = username.trim();
        const { data } = await api.get('/ts/user-dashboard/card4/ot-users', { params });
        setRows(data.rows || []);
      } catch (e) {
        setErr(e?.response?.data?.error || e?.message || 'Failed to load OT users');
      } finally {
        setLoading(false);
      }
    })();
  }, [show, from, to, username]);

  const totals = useMemo(() => {
    return (rows || []).reduce(
      (acc, r) => {
        acc.total += Number(r.duration_minutes || 0);
        acc.ot += Number(r.ot_minutes || 0);
        return acc;
      },
      { total: 0, ot: 0 }
    );
  }, [rows]);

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
        <div className="modal-dialog modal-lg modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <div className="d-flex flex-column">
                <h5 className="modal-title">OT (over 8h/day)</h5>
                <div className="small text-muted">{from} → {to}{username ? ` — ${username}` : ''}</div>
              </div>
              <button className="btn-close" onClick={onClose} />
            </div>
            <div className="modal-body">
              {loading && 'Loading…'}
              {!loading && err && <div className="alert alert-danger">{err}</div>}
              {!loading && !err && rows.length === 0 && <div className="text-muted">No OT records.</div>}
              {!loading && !err && rows.length > 0 && (
                <>
                  <div className="d-flex flex-wrap gap-3 mb-2">
                    <span className="badge bg-secondary">
                      Total: {formatMinutesToHM(totals.total)} ({totals.total} mins)
                    </span>
                    <span className="badge bg-dark">
                      OT: {formatMinutesToHM(totals.ot)} ({totals.ot} mins)
                    </span>
                  </div>
                  <div className="table-responsive">
                    <table className="table table-sm align-middle">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>User</th>
                          <th className="text-end">Total (mins)</th>
                          <th className="text-end">Total (H:M)</th>
                          <th className="text-end text-danger">OT (mins)</th>
                          <th className="text-end text-danger">OT (H:M)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r, idx)=>(
                          <tr key={idx}>
                            <td>{r.work_date}</td>
                            <td>{r.username}</td>
                            <td className="text-end">{r.duration_minutes}</td>
                            <td className="text-end">{formatMinutesToHM(r.duration_minutes)}</td>
                            <td className="text-end text-danger">{r.ot_minutes}</td>
                            <td className="text-end text-danger">{formatMinutesToHM(r.ot_minutes)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="fw-semibold">
                          <td className="text-end" colSpan={2}>Total</td>
                          <td className="text-end">{totals.total}</td>
                          <td className="text-end">{formatMinutesToHM(totals.total)}</td>
                          <td className="text-end text-danger">{totals.ot}</td>
                          <td className="text-end text-danger">{formatMinutesToHM(totals.ot)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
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
