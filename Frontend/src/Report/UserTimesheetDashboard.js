// src/components/UserTimerSheetDashboard.jsx
import React, { useEffect, useMemo, useState } from 'react';
import api from '../api';
import Card2EntriesModal from './Card2EntriesModal';
import Card4OTUsersModal from './Card4OTUsersModal';
import Card5UsersModal from './Card5UsersModal';
import Card7AssignmentsModal from './Card7AssignmentsModal';
import DepartmentUsersModal from './DepartmentUsersModal';
import Card6DonutPie from './Card6DonutPie';
import DepartmentsBar from './DepartmentsBar';
import './UserTimerSheetDashboard.css';

function pad2(n) { return String(n).padStart(2, '0'); }
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function firstOfMonthStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`;
}

export default function UserTimerSheetDashboard({ defaultUsername = '' }) {
  const [from, setFrom] = useState(firstOfMonthStr());
  const [to, setTo] = useState(todayStr());
  const [username, setUsername] = useState(defaultUsername);

  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  // Modal states
  const [showCard2, setShowCard2] = useState(false);
  const [showCard4, setShowCard4] = useState(false);
  const [showCard5, setShowCard5] = useState(false);
  const [showCard7, setShowCard7] = useState(false);
  const [showDepModal, setShowDepModal] = useState(false);
  const [depSelected, setDepSelected] = useState('');

  const load = async () => {
    try {
      setErr(''); setLoading(true);
      const params = { from, to };
      if (username && username.trim()) params.username = username.trim();
      const { data } = await api.get('/ts/user-dashboard', { params });
      setData(data);
    } catch (e) {
      setErr(e?.response?.data?.error || e?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [from, to, username]);

  const validPercent = useMemo(() => data?.card8_entries_quality?.valid_percent ?? 0, [data]);

  const handleBarClick = (dep) => {
    setDepSelected(dep);
    setShowDepModal(true);
  };

  /* ---------- skeleton while loading ---------- */
  const SkeletonCard = ({ lines = 1, clickable = false }) => (
    <div className="col-md-3">
      <div className={`card h-100 utsd-card utsd-skeleton ${clickable ? 'utsd-clickable' : ''}`}>
        <div className="card-body">
          {[...Array(lines)].map((_, i) => (
            <div key={i} className="utsd-skel-line" style={{ width: `${80 - i * 10}%` }} />
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="container-fluid utsd p-3">
      {/* Filters */}
      <div className="utsd-filters card shadow-sm sticky-top">
        <div className="card-body">
          <div className="row g-3 align-items-end">
            <div className="col-sm-3">
              <label className="form-label utsd-label">From</label>
              <input type="date" className="form-control utsd-input" value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="col-sm-3">
              <label className="form-label utsd-label">To</label>
              <input type="date" className="form-control utsd-input" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <div className="col-sm-3">
              <label className="form-label utsd-label">Username (optional)</label>
              <input type="text" className="form-control utsd-input" placeholder="fight" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="col-sm-3 d-flex gap-2">
              <button className="btn btn-primary utsd-btn-primary mt-4" onClick={load} disabled={loading}>
                {loading ? 'Loading…' : 'Refresh'}
              </button>
              <button
                className="btn btn-outline-secondary utsd-btn-outline mt-4"
                onClick={() => { setFrom(firstOfMonthStr()); setTo(todayStr()); }}
                disabled={loading}
              >
                This Month
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Error / Loading */}
      {err && <div className="alert alert-danger utsd-alert mb-3">{err}</div>}

      {/* Skeleton UI */}
      {loading && !data && (
        <>
          <div className="row g-3 mt-2">
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} clickable />
            <SkeletonCard lines={3} />
            <SkeletonCard lines={3} />
          </div>
          <div className="row g-3 mt-1">
            <div className="col-md-4"><div className="card h-100 utsd-card utsd-skeleton"><div className="card-body"><div className="utsd-skel-line" /><div className="utsd-skel-line" style={{width:'60%'}}/></div></div></div>
            <div className="col-md-8"><div className="card h-100 utsd-card utsd-skeleton"><div className="card-body"><div className="utsd-skel-line"/><div className="utsd-skel-table" /></div></div></div>
          </div>
          <div className="row g-3 mt-1">
            <div className="col-md-4"><div className="card h-100 utsd-card utsd-skeleton"><div className="card-body"><div className="utsd-skel-line"/><div className="utsd-skel-line" style={{width:'70%'}}/></div></div></div>
            <div className="col-md-8"><div className="card h-100 utsd-card utsd-skeleton"><div className="card-body"><div className="utsd-skel-line"/><div className="utsd-skel-bar" /></div></div></div>
          </div>
        </>
      )}

      {/* Cards */}
      {data && !loading && (
        <>
          <div className="row g-3 mt-2">
            {/* Card 1 */}
            <div className="col-md-3">
              <div className="card h-100 utsd-card">
                <div className="card-body">
                  <div className="utsd-metric-label">⏱️ Total Time (duration)</div>
                  <div className="utsd-metric-value">
                    {(Number(data.card1_total_duration_minutes || 0) / 60).toFixed(2)} h
                  </div>
                  <div className="utsd-metric-sub">Period: {data.filters?.from} → {data.filters?.to}</div>
                </div>
              </div>
            </div>

            {/* Card 2 */}
            <div className="col-md-3">
              <div className="card h-100 utsd-card utsd-clickable" role="button" onClick={() => setShowCard2(true)}>
                <div className="card-body">
                  <div className="utsd-metric-label">📝 Entries</div>
                  <div className="utsd-metric-value">{data.card2?.entry_count ?? 0}</div>
                  <div className="utsd-metric-sub">Click to view list</div>
                </div>
              </div>
            </div>

            {/* Card 3 */}
            <div className="col-md-3">
              <div className="card h-100 utsd-card">
                <div className="card-body">
                  <div className="utsd-metric-label">📌 Assigned Entries</div>
                  <div className="utsd-inline">
                    <div className="utsd-metric-chip">{data.card3?.assigned_entry_count ?? 0}</div>
                    <div className="utsd-metric-sub ms-2">
                      {(Number(data.card3?.assigned_duration_minutes || 0) / 60).toFixed(2)} h
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 8 (quality) */}
            <div className="col-md-3">
              <div className="card h-100 utsd-card">
                <div className="card-body">
                  <div className="utsd-metric-label">✅ Entry Quality</div>
                  <div className="d-flex align-items-center justify-content-between">
                    <div className="utsd-metric-value-sm">{validPercent}% valid</div>
                    <span className="badge utsd-badge-info">
                      missing {data.card8_entries_quality?.missing_duration_entries ?? 0}
                    </span>
                  </div>
                  <div className="progress utsd-progress" aria-label="valid-percentage">
                    <div className="progress-bar utsd-progress-bar" role="progressbar" style={{ width: `${validPercent}%` }} aria-valuenow={validPercent} aria-valuemin="0" aria-valuemax="100" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Row: OT + Users snapshot */}
          <div className="row g-3 mt-1">
            {/* Card 4 */}
            <div className="col-md-4">
              <div className="card h-100 utsd-card utsd-clickable" role="button" onClick={() => setShowCard4(true)}>
                <div className="card-body">
                  <div className="utsd-metric-label">🔥 OT (over 8h/day)</div>
                  <div className="utsd-metric-value-sm">
                    {(Number(data.card4?.total_ot_minutes || 0) / 60).toFixed(2)} h
                  </div>
                  <div className="utsd-metric-sub">Users OT: {data.card4?.users_ot_count ?? 0} · Click for detail</div>
                </div>
              </div>
            </div>

            {/* Card 5 snapshot table (top 6) */}
            <div className="col-md-8">
              <div className="card h-100 utsd-card utsd-clickable" role="button" onClick={() => setShowCard5(true)}>
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center">
                    <div className="utsd-metric-label">👥 Users — Minutes, OT, Entries</div>
                    <div className="small text-muted">Top 6</div>
                  </div>
                  <div className="table-responsive mt-2 utsd-table-wrap" style={{ maxHeight: 240 }}>
                    <table className="table table-sm align-middle utsd-table">
                      <thead>
                        <tr>
                          <th>User</th>
                          <th className="text-end">Minutes</th>
                          <th className="text-end">OT</th>
                          <th className="text-end">Entries</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(data.card5_users || []).slice(0, 6).map((u) => (
                          <tr key={u.username}>
                            <td>{u.username}</td>
                            <td className="text-end">{u.total_minutes}</td>
                            <td className="text-end text-danger">{u.ot_minutes}</td>
                            <td className="text-end">{u.entry_count}</td>
                          </tr>
                        ))}
                        {!data.card5_users?.length && (
                          <tr>
                            <td colSpan={4} className="text-muted">No data</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="utsd-metric-sub">Click card to see all users</div>
                </div>
              </div>
            </div>
          </div>

          {/* Row: Card 6 (Charts) */}
          <div className="row g-3 mt-1">
            <div className="col-12">
              <div className="card utsd-card">
                <div className="card-body">
                  <div className="utsd-metric-label mb-2">🧁 Distribution</div>
                  <Card6DonutPie basis={data.card6_chart_basis} />
                </div>
              </div>
            </div>
          </div>

          {/* Row: Card 7 + Departments */}
          <div className="row g-3 mt-1">
            {/* Card 7 */}
            <div className="col-md-4">
              <div className="card h-100 utsd-card utsd-clickable" role="button" onClick={() => setShowCard7(true)}>
                <div className="card-body">
                  <div className="utsd-metric-label">📂 Assignments</div>
                  <div className="utsd-metric-sub">Done / In Progress / %Completion</div>
                  <div className="utsd-metric-sub mt-1">Click to view</div>
                </div>
              </div>
            </div>

            {/* Departments Bar */}
            <div className="col-md-8">
              <div className="card h-100 utsd-card">
                <div className="card-body">
                  <div className="utsd-metric-label mb-2">🏢 Top Performing Departments</div>
                  <DepartmentsBar items={data.departments_top || []} onBarClick={handleBarClick} />
                  <div className="utsd-metric-sub mt-2">Click a bar to drill down</div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modals */}
      <Card2EntriesModal show={showCard2} onClose={() => setShowCard2(false)} from={from} to={to} username={username} />
      <Card4OTUsersModal show={showCard4} onClose={() => setShowCard4(false)} from={from} to={to} username={username} />
      <Card5UsersModal show={showCard5} onClose={() => setShowCard5(false)} from={from} to={to} />
      <Card7AssignmentsModal show={showCard7} onClose={() => setShowCard7(false)} from={from} to={to} username={username} />
      <DepartmentUsersModal show={showDepModal} onClose={() => setShowDepModal(false)} from={from} to={to} department={depSelected} />
    </div>
  );
}
