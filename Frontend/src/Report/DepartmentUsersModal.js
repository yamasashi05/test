// src/components/DepartmentUsersModal.jsx
import React, { useEffect, useMemo, useState } from 'react';
import api from '../api';

function hmSpaced(mins) {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h} h ${mm} m`;
}
function numberWithCommas(x) {
  const n = Number(x || 0);
  return n.toLocaleString();
}
function pad2(n) { return String(n).padStart(2, '0'); }
function fmtDT(dt) {
  if (!dt) return '-';
  const d = new Date(dt);
  if (isNaN(d)) return String(dt);
  const y = d.getFullYear();
  const m = pad2(d.getMonth() + 1);
  const da = pad2(d.getDate());
  const hh = pad2(d.getHours());
  const mm = pad2(d.getMinutes());
  return `${y}-${m}-${da} ${hh}:${mm}`;
}

// ใช้นาทีที่ “มีผลจริง”: confirmed_minutes ถ้ามีค่า > 0 ไม่งั้นใช้ duration_minutes
function effectiveMinutes(entry) {
  const c = Number(entry?.confirmed_minutes || 0);
  const d = Number(entry?.duration_minutes || 0);
  return c > 0 ? c : d;
}

/* ===== Debug helper ===== */
function isDebugOn() {
  try {
    if (typeof window !== 'undefined' && window.__DEBUG_TS) return true;
    return localStorage.getItem('DEBUG_TS') === '1';
  } catch { return false; }
}
function dbg(...args) {
  if (isDebugOn()) console.log('[DeptUsersModal]', ...args);
}

/**
 * เพิ่ม prop ใหม่: categoryId (optional)
 * ถ้าถูกส่งมาจะส่งต่อให้ BE เพื่อแมตช์ด้วย ID (แม่นกว่าชื่อ)
 */
export default function DepartmentUsersModal({ show, onClose, from, to, department, username, categoryId }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  // expanded state per user
  const [expanded, setExpanded] = useState({}); // { [username]: true/false }
  const [userEntries, setUserEntries] = useState({}); // { [username]: { loading, items, page, hasMore, error, everLoaded } }
  const PAGE_SIZE = 25;

  const title = useMemo(() => `Department — ${department || 'N/A'}`, [department]);

  // load user summary rows
  useEffect(() => {
    if (!show || !department) {
      dbg('skip load summary: show/department invalid', { show, department });
      return;
    }
    (async () => {
      try {
        setErr('');
        setLoading(true);
        setExpanded({});
        setUserEntries({});
        const params = { from, to, department };
        if (username && username.trim()) params.username = username.trim();

        dbg('LOAD SUMMARY: params', params);
        const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const { data } = await api.get('/ts/user-dashboard/departments/users', { params });
        const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        const list = Array.isArray(data?.rows) ? data.rows : [];
        dbg(`LOAD SUMMARY: result count ${list.length} in ${(t1 - t0).toFixed(0)} ms`);
        if (isDebugOn()) {
          try { console.table(list.map(r => ({ username: r.username, minutes: r.minutes, entry_count: r.entry_count }))); }
          catch { /* noop */ }
        }
        setRows(list);
      } catch (e) {
        const msg = e?.response?.data?.error || e?.message || 'Failed to load department users';
        dbg('LOAD SUMMARY: ERROR', msg, e?.response?.data || e);
        setErr(msg);
      } finally {
        setLoading(false);
      }
    })();
  }, [show, from, to, department, username]);

  async function ensureLoadEntries(u, page = 0) {
    // set loading immediately (pre-state) to avoid "No entries." flicker
    setUserEntries(prev => ({
      ...prev,
      [u]: { ...(prev[u] || {}), loading: true, error: '', page, everLoaded: true }
    }));
    try {
      const dep = (department || '').toString().trim();
      const params = {
        from, to,
        department: dep,
        username: u,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE
      };
      // ส่ง category_id ถ้ามี (แม่นสุด)
      if (typeof categoryId !== 'undefined' && categoryId !== null && categoryId !== '') {
        params.category_id = Number(categoryId);
      }

      dbg('LOAD ENTRIES: params', params);
      const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const { data } = await api.get('/ts/user-dashboard/departments/user-entries', { params });
      const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const got = Array.isArray(data?.rows) ? data.rows : [];
      dbg(`LOAD ENTRIES: got ${got.length} rows in ${(t1 - t0).toFixed(0)} ms`, { user: u, page });

      if (isDebugOn()) {
        try {
          if (got.length) {
            const head = got.slice(0, 10).map(e => ({
              id: e.id, date: String(e.work_date).slice(0, 10),
              start: e.start_time, end: e.end_time,
              dur: e.duration_minutes, conf: e.confirmed_minutes,
              dept: e.department, assign: e.assignment_name || e.assignment_id
            }));
            console.table(head);
          } else {
            console.warn('[DeptUsersModal] LOAD ENTRIES: EMPTY rows for', { user: u, dep, categoryId, page });
          }
        } catch { /* noop */ }
      }

      setUserEntries(prev => {
        const existed = prev[u]?.items || [];
        const merged = page > 0 ? existed.concat(got) : got;
        return {
          ...prev,
          [u]: {
            ...prev[u],
            loading: false,
            items: merged,
            page,
            hasMore: got.length === PAGE_SIZE,
            error: '',
            everLoaded: true
          }
        };
      });
    } catch (e) {
      const msg = e?.response?.data?.error || e?.message || 'Failed to load entries';
      dbg('LOAD ENTRIES: ERROR', { user: u, page, msg }, e?.response?.data || e);
      setUserEntries(prev => ({
        ...prev,
        [u]: { ...(prev[u] || {}), loading: false, error: msg, everLoaded: true }
      }));
    }
  }

  function toggleUser(u) {
    setExpanded(prev => {
      const willOpen = !prev[u];
      const next = { ...prev, [u]: willOpen };
      dbg('TOGGLE USER', { user: u, willOpen });
      if (willOpen) {
        // create an immediate loading bucket to prevent empty state flash
        setUserEntries(p => ({
          ...p,
          [u]: { ...(p[u] || {}), loading: true, items: [], page: 0, hasMore: false, error: '', everLoaded: false }
        }));
        ensureLoadEntries(u, 0);
      }
      return next;
    });
  }

  if (!show) return null;

  return (
    <>
      <div
        className="modal fade show d-block"
        tabIndex="-1"
        role="dialog"
        aria-modal="true"
        onClick={(e) => { if (e.target.classList.contains('modal')) onClose?.(); }}
        style={{ background: 'rgba(15, 23, 42, 0.08)' }}
      >
        <div className="modal-dialog modal-xl modal-dialog-scrollable">
          <div className="modal-content" style={{ borderRadius: 16, borderColor: '#e2e8f0' }}>
            <div className="modal-header" style={{ background: '#fbfdff' }}>
              <div className="d-flex flex-column">
                <h5 className="modal-title">{title}</h5>
                <div className="small text-muted">
                  {from} → {to}{username ? ` — ${username}` : ''}
                  {typeof categoryId !== 'undefined' && categoryId !== null && categoryId !== '' ? ` (cat#${categoryId})` : ''}
                </div>
              </div>
              <button className="btn-close" onClick={() => { dbg('CLOSE MODAL'); onClose?.(); }} />
            </div>

            <div className="modal-body" style={{ background: '#ffffff' }}>
              {loading && <div>Loading…</div>}
              {!loading && err && <div className="alert alert-danger">{err}</div>}
              {!loading && !err && rows.length === 0 && (
                <div className="text-muted">No data.</div>
              )}

              {!loading && !err && rows.length > 0 && (
                <div className="table-responsive">
                  <table className="table table-sm align-middle">
                    <thead>
                      <tr>
                        <th style={{ width: '38%' }}>User</th>
                        <th className="text-end" style={{ width: '26%' }}>Minutes (H h m)</th>
                        <th className="text-end" style={{ width: '18%' }}>Entries</th>
                        <th className="text-end" style={{ width: '18%' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, idx) => {
                        const u = r.username;
                        const exp = !!expanded[u];
                        // default ent => loading true to avoid "No entries." flicker
                        const ent = userEntries[u] || { items: [], loading: true, page: 0, hasMore: false, error: '', everLoaded: false };
                        return (
                          <React.Fragment key={u || idx}>
                            {/* summary row */}
                            <tr>
                              <td>
                                <div className="fw-semibold">{u}</div>
                              </td>
                              <td className="text-end">
                                <div className="fw-semibold">{hmSpaced(r.minutes)}</div>
                                <div className="text-muted small">{numberWithCommas(r.minutes)} min</div>
                              </td>
                              <td className="text-end">
                                <div className="fw-semibold">{numberWithCommas(r.entry_count)}</div>
                              </td>
                              <td className="text-end">
                                <button
                                  className={`btn btn-sm ${exp ? 'btn-outline-secondary' : 'btn-primary'}`}
                                  onClick={() => toggleUser(u)}
                                >
                                  {exp ? 'Hide details' : 'Details'}
                                </button>
                              </td>
                            </tr>

                            {/* detail row */}
                            {exp && (
                              <tr>
                                <td colSpan={4} style={{ background: '#fbfdff' }}>
                                  {ent.loading && ent.page === 0 && <div>Loading entries…</div>}
                                  {!ent.loading && ent.error && (
                                    <div className="alert alert-danger mb-2">{ent.error}</div>
                                  )}
                                  {!ent.loading && !ent.error && ent.everLoaded && (ent.items || []).length === 0 && (
                                    <div className="text-muted">No entries.</div>
                                  )}
                                  {!ent.loading && !ent.error && (ent.items || []).length > 0 && (
                                    <div className="table-responsive">
                                      <table className="table table-sm">
                                        <thead>
                                          <tr className="small text-muted">
                                            <th style={{ width: '11rem' }}>Date</th>
                                            <th style={{ width: '10rem' }}>Start</th>
                                            <th style={{ width: '10rem' }}>End</th>
                                            <th className="text-end" style={{ width: '10rem' }}>Duration</th>
                                            <th>Assignment</th>
                                            <th>Description</th>
                                            <th style={{ width: '7rem' }}>Source</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {ent.items.map((e) => {
                                            const eff = effectiveMinutes(e);
                                            const isConfirmed = Number(e?.confirmed_minutes || 0) > 0;
                                            return (
                                              <tr key={e.id}>
                                                <td>{String(e.work_date).slice(0, 10)}</td>
                                                <td>{fmtDT(e.start_time)}</td>
                                                <td>{e.end_time ? fmtDT(e.end_time) : '-'}</td>
                                                <td className="text-end">
                                                  {hmSpaced(eff)}
                                                  {isConfirmed && (
                                                    <span className="ms-1 badge bg-success-subtle text-success border">
                                                      confirmed
                                                    </span>
                                                  )}
                                                </td>
                                                <td>{e.assignment_name ?? (e.assignment_id ? `#${e.assignment_id}` : '-')}</td>
                                                <td>{e.description || '-'}</td>
                                                <td>{e.source || '-'}</td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  )}
                                  <div className="d-flex justify-content-end gap-2">
                                    {ent.page > 0 && (
                                      <button
                                        className="btn btn-outline-secondary btn-sm"
                                        disabled={ent.loading}
                                        onClick={() => {
                                          dbg('PAGINATION prev', { user: u, fromPage: ent.page, toPage: ent.page - 1 });
                                          ensureLoadEntries(u, ent.page - 1);
                                        }}
                                      >
                                        Prev
                                      </button>
                                    )}
                                    {ent.hasMore && (
                                      <button
                                        className="btn btn-outline-secondary btn-sm"
                                        disabled={ent.loading}
                                        onClick={() => {
                                          dbg('PAGINATION next', { user: u, fromPage: ent.page, toPage: ent.page + 1 });
                                          ensureLoadEntries(u, ent.page + 1);
                                        }}
                                      >
                                        Load more
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ background: '#fbfdff' }}>
              <button className="btn btn-primary" onClick={() => { dbg('CLOSE BUTTON'); onClose(); }}>Close</button>
            </div>
          </div>
        </div>
      </div>
      <div className="modal-backdrop fade show"></div>
    </>
  );
}
