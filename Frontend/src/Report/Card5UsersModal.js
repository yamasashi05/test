// src/components/modals/Card5UsersModal.jsx
import React, { useEffect, useMemo, useState } from 'react';
import api from '../api';

/* ---------- helpers ---------- */
function formatMinutesToHM(mins) {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h}h ${mm}m`;
}

function downloadCSV(rows, filename = 'users_summary.csv') {
  if (!rows?.length) return;
  const header = ['username', 'total_minutes', 'total_hm', 'ot_minutes', 'ot_hm', 'entry_count'];
  const lines = [header.join(',')].concat(
    rows.map((u) =>
      [
        u.username,
        u.total_minutes,
        formatMinutesToHM(u.total_minutes),
        u.ot_minutes,
        formatMinutesToHM(u.ot_minutes),
        u.entry_count,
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
export default function Card5UsersModal({ show, onClose, from, to }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!show) return;
    (async () => {
      try {
        setErr(''); setLoading(true);
        const { data } = await api.get('/ts/user-dashboard/card5/users', { params: { from, to } });
        setRows(data.rows || []);
      } catch (e) {
        setErr(e?.response?.data?.error || e?.message || 'Failed to load users summary');
      } finally {
        setLoading(false);
      }
    })();
  }, [show, from, to]);

  const totals = useMemo(() => {
    return (rows || []).reduce(
      (acc, r) => {
        acc.minutes += Number(r.total_minutes || 0);
        acc.ot += Number(r.ot_minutes || 0);
        acc.entries += Number(r.entry_count || 0);
        return acc;
      },
      { minutes: 0, ot: 0, entries: 0 }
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
        onClick={(e) => { if (e.target.classList.contains('modal')) onClose?.(); }}
      >
        <div className="modal-dialog modal-lg modal-dialog-scrollable">
          <div className="modal-content">
            <div className="modal-header">
              <div className="d-flex flex-column">
                <h5 className="modal-title">Users — Minutes / OT / Entries</h5>
                <div className="small text-muted">{from} → {to}</div>
              </div>
              <button className="btn-close" onClick={onClose} />
            </div>

            <div className="modal-body">
              {loading && 'Loading…'}
              {!loading && err && <div className="alert alert-danger">{err}</div>}

              {!loading && !err && rows.length > 0 && (
                <>
                  <div className="d-flex flex-wrap gap-3 mb-2">
                    <span className="badge bg-secondary">
                      Total: {formatMinutesToHM(totals.minutes)} ({totals.minutes} mins)
                    </span>
                    <span className="badge bg-dark">
                      OT: {formatMinutesToHM(totals.ot)} ({totals.ot} mins)
                    </span>
                    <span className="badge bg-info text-dark">
                      Entries: {totals.entries}
                    </span>
                  </div>

                  <div className="table-responsive">
                    <table className="table table-sm align-middle">
                      <thead>
                        <tr>
                          <th>User</th>
                          <th className="text-end">Minutes</th>
                          <th className="text-end">Minutes (H:M)</th>
                          <th className="text-end">OT</th>
                          <th className="text-end">OT (H:M)</th>
                          <th className="text-end">Entries</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((u) => (
                          <tr key={u.username}>
                            <td>{u.username}</td>
                            <td className="text-end">{u.total_minutes}</td>
                            <td className="text-end">{formatMinutesToHM(u.total_minutes)}</td>
                            <td className="text-end text-danger">{u.ot_minutes}</td>
                            <td className="text-end text-danger">{formatMinutesToHM(u.ot_minutes)}</td>
                            <td className="text-end">{u.entry_count}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="fw-semibold">
                          <td className="text-end">Total</td>
                          <td className="text-end">{totals.minutes}</td>
                          <td className="text-end">{formatMinutesToHM(totals.minutes)}</td>
                          <td className="text-end text-danger">{totals.ot}</td>
                          <td className="text-end text-danger">{formatMinutesToHM(totals.ot)}</td>
                          <td className="text-end">{totals.entries}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </>
              )}

              {!loading && !err && rows.length === 0 && <div className="text-muted">No data.</div>}
            </div>

            <div className="modal-footer d-flex justify-content-between">
              <button className="btn btn-outline-primary" onClick={() => downloadCSV(rows)}>Export CSV</button>
              <button className="btn btn-primary" onClick={onClose}>Close</button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show"></div>
    </>
  );
}
