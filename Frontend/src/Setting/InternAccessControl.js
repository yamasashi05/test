import React, { useEffect, useMemo, useState } from 'react';
import Select from 'react-select';
import axios from 'axios';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import { setInternAllowedPaths, setInternAllowedPathsForUser, getInternAllowedPathsForUser, getInternProfilePanelInclude, setInternProfilePanelInclude } from '../Components/accessControl';

const MySwal = withReactContent(Swal);

export default function InternAccessControl() {
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [searchIntern, setSearchIntern] = useState('');
  const [internPaths, setInternPaths] = useState([]);
  const [selectedInternUser, setSelectedInternUser] = useState('');
  const [selectedInternPaths, setSelectedInternPaths] = useState([]);
  const [profilePanelForIntern, setProfilePanelForIntern] = useState(false);

  const apiBase = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
  const usersUrl = apiBase ? `${apiBase}/api/users` : '/api/users';
  const usersDashboardUrl = apiBase ? `${apiBase}/api/usersdashboard` : '/api/usersdashboard';
  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchUsers = () => {
    setLoadingUsers(true);
    // Prefer richer dataset from usersdashboard (includes department), fallback to users
    axios.get(usersDashboardUrl, getAuthHeaders())
      .then(res => {
        const data = res?.data;
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.users)
            ? data.users
            : Array.isArray(data?.data)
              ? data.data
              : [];
        setUsers(list);
      })
      .catch(() => {
        return axios.get(usersUrl, getAuthHeaders())
          .then(res => {
            const data = res?.data;
            const list = Array.isArray(data)
              ? data
              : Array.isArray(data?.users)
                ? data.users
                : Array.isArray(data?.data)
                  ? data.data
                  : [];
            setUsers(list);
          });
      })
      .catch((err) => {
        setUsers([]);
        try { MySwal.fire('Error', err?.response?.data?.error || 'Could not fetch users', 'error'); } catch (_) {}
      })
      .finally(() => setLoadingUsers(false));
  };

  useEffect(() => {
    // Load users for per-user overrides
    fetchUsers();

    // Load global intern paths
    try {
      const raw = localStorage.getItem('intern_allowed_paths');
      const arr = raw ? JSON.parse(raw) : [];
      setInternPaths(Array.isArray(arr) ? arr.filter((v) => typeof v === 'string') : []);
    } catch (_) {
      setInternPaths([]);
    }

    // Load profile panel setting
    try {
      setProfilePanelForIntern(!!getInternProfilePanelInclude());
    } catch (_) { setProfilePanelForIntern(false); }
  }, []);

  const BASELINE = useMemo(() => ['/my-timesheet','/ai-assistant','/user-profile'], []);
  const INTERN_OPTIONS = useMemo(() => ([
    { label: 'Timesheet Admin', value: '/timesheet-dashboard' },
    { label: 'OCR', value: '/ocr' },
    { label: 'OCR Tax', value: '/ocr-results' },
    { label: 'OCR Document', value: '/ocr-results-doc' },
    { label: 'OCR Tax Certificates', value: '/ocr-results-taxcert' },
    { label: 'OCR Credit card statement', value: '/credit' },
    { label: 'OCR Bank Statement', value: '/bankstatement' },
    { label: 'Reconcile', value: '/reconcile' },
    { label: 'Line Group', value: '/linegroup' },
    { label: 'Registration', value: '/registration' },
    { label: 'Monthly Dashboard', value: '/dashboardformonth' },
    { label: 'Finance Year', value: '/dashboard/:year' },
    { label: 'Finance', value: '/:companyId/sme-dashboard' },
    { label: 'Service Contract', value: '/service-contract' },
    { label: 'Team Management', value: '/team-management' },
    { label: 'Company Management', value: '/CRUDSMECompany' },
    { label: 'Chart of Accounts', value: '/ChartOfAccounts' },
    { label: 'Chart of Account Sub', value: '/ChartOfAccountSub' },
    { label: 'Customer', value: '/CustomerCRUD' },
    { label: 'Logs Viewer', value: '/logsviewer' },
  ]), []);
  const allOptionValues = useMemo(() => INTERN_OPTIONS.map(o => o.value), [INTERN_OPTIONS]);
  const rsStyles = {
    control: (base) => ({ ...base, minHeight: 38 }),
    valueContainer: (base) => ({ ...base, paddingTop: 0, paddingBottom: 0 }),
    indicatorsContainer: (base) => ({ ...base, height: 38 }),
    menu: (base) => ({ ...base, zIndex: 9999 }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  };

  const internUsers = useMemo(() => {
    const list = Array.isArray(users) ? users : [];
    return list.filter((u) => {
      const role = (u.role || '').toLowerCase();
      const dept = (u.department || '').toLowerCase();
      // Treat as intern if role is literally 'intern' OR department mentions 'intern'
      return role === 'intern' || dept.includes('intern');
    });
  }, [users]);
  const filteredInternUsers = useMemo(() => {
    const q = (searchIntern || '').toLowerCase();
    if (!q) return internUsers;
    return internUsers.filter((u) =>
      (u.username && u.username.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q))
    );
  }, [internUsers, searchIntern]);

  // Global handlers
  const isChecked = (val) => (val ? internPaths.includes(val) : false);
  const togglePath = (val) => {
    if (!val) return;
    setInternPaths((prev) => (prev.includes(val) ? prev.filter((v) => v !== val) : [...prev, val]));
  };
  const handleSaveIntern = () => {
    try {
      setInternAllowedPaths(internPaths);
      MySwal.fire('Saved', 'Global Intern access updated.', 'success');
    } catch (e) {
      MySwal.fire('Error', 'Could not save global configuration.', 'error');
    }
  };
  const handleResetIntern = () => {
    try {
      localStorage.removeItem('intern_allowed_paths');
      setInternPaths([]);
      MySwal.fire('Reset', 'Global Intern access reset to member defaults.', 'success');
    } catch (_) {}
  };

  // Per-user handlers
  const handleSelectInternUser = (e) => {
    const username = e.target.value;
    setSelectedInternUser(username);
    try {
      const arr = getInternAllowedPathsForUser(username) || [];
      setSelectedInternPaths(Array.isArray(arr) ? arr : []);
    } catch (_) {
      setSelectedInternPaths([]);
    }
  };
  const handlePickInternUser = (opt) => {
    const username = opt?.value || '';
    setSelectedInternUser(username);
    try {
      const arr = getInternAllowedPathsForUser(username) || [];
      setSelectedInternPaths(Array.isArray(arr) ? arr : []);
    } catch (_) {
      setSelectedInternPaths([]);
    }
  };
  const isUserChecked = (val) => (val ? selectedInternPaths.includes(val) : false);
  const toggleUserPath = (val) => {
    if (!val) return;
    setSelectedInternPaths((prev) => (prev.includes(val) ? prev.filter((v) => v !== val) : [...prev, val]));
  };
  const handleSaveInternUser = () => {
    if (!selectedInternUser) return;
    try {
      setInternAllowedPathsForUser(selectedInternUser, selectedInternPaths);
      MySwal.fire('Saved', `Access updated for ${selectedInternUser}.`, 'success');
    } catch (_) {
      MySwal.fire('Error', 'Could not save user configuration.', 'error');
    }
  };
  const handleResetInternUser = () => {
    if (!selectedInternUser) return;
    try {
      const key = 'intern_allowed_paths_by_user';
      const raw = localStorage.getItem(key);
      const map = raw ? JSON.parse(raw) : {};
      if (map && typeof map === 'object') {
        delete map[selectedInternUser];
        localStorage.setItem(key, JSON.stringify(map));
      }
      setSelectedInternPaths([]);
      MySwal.fire('Reset', `Access reset for ${selectedInternUser}.`, 'success');
    } catch (_) {}
  };
  // Bulk actions
  const selectAllGlobal = () => setInternPaths(allOptionValues);
  const clearAllGlobal = () => setInternPaths([]);
  const selectAllUser = () => setSelectedInternPaths(allOptionValues);
  const clearAllUser = () => setSelectedInternPaths([]);

  const globalSelectedCount = internPaths.length;
  const userSelectedCount = selectedInternPaths.length;
  const internOptions = useMemo(() => {
    const opts = (filteredInternUsers || []).map((u) => ({ value: u.username, label: u.username }));
    return opts.sort((a, b) => a.label.localeCompare(b.label));
  }, [filteredInternUsers]);

  const handleToggleProfilePanel = () => {
    const next = !profilePanelForIntern;
    setProfilePanelForIntern(next);
    setInternProfilePanelInclude(next);
    try { MySwal.fire('Saved', next ? 'Interns will see User Profile in profile panel.' : 'Interns will not see User Profile in profile panel.', 'success'); } catch (_) {}
  };

  return (
    <div className="container py-4">
      <div className="mb-4">
        <h2 className="fw-semibold mb-1">Intern Access Control</h2>
        <div className="text-muted">Configure minimal access rules for interns.</div>
      </div>

      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <div className="card shadow-sm border-0">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div className="fw-semibold">Per-User Access</div>
                <span className="badge bg-light text-dark">{filteredInternUsers.length} interns</span>
              </div>
              <label className="form-label small text-uppercase text-muted mb-1">Intern</label>
              <div className="d-flex gap-2 mb-2">
                <div className="flex-grow-1">
                  <Select
                    options={internOptions}
                    value={selectedInternUser ? { value: selectedInternUser, label: selectedInternUser } : null}
                    onChange={handlePickInternUser}
                    isClearable
                    isLoading={loadingUsers}
                    placeholder="Select intern…"
                    styles={rsStyles}
                    menuPortalTarget={document.body}
                  />
                </div>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={fetchUsers} disabled={loadingUsers}>
                  {loadingUsers ? 'Loading…' : 'Reload'}
                </button>
              </div>
              {!loadingUsers && filteredInternUsers.length === 0 && (
                <>
                  <small className="text-muted d-block">ไม่พบนักศึกษาฝึกงาน (Intern) ในระบบ — ลองกด Reload หรือล้างคำค้น</small>
                  <small className="text-muted d-block"> หากต้องการให้รายชื่อปรากฏ โปรดเปลี่ยน Role ของผู้ใช้เป็น "intern" ที่หน้า Manage Users</small>
                  <small className="text-muted d-block"> To make interns selectable, please change the user role to "intern" on the Manage Users page</small>
                </>
              )}

              {/* Helper note (always visible) */}
              <div className="form-text">
                โปรดเปลี่ยน Role ของผู้ใช้เป็น "intern" ที่หน้า Manage Users เพื่อให้สามารถเลือกเป็น Intern ได้
                <br/>
                To select an intern, change the user's role to "intern" on the Manage Users page
              </div>

              <div className="d-flex gap-2 mt-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => { setSelectedInternUser(''); setSelectedInternPaths([]); }}
                >
                  Clear
                </button>
              </div>
            </div>
          </div>

          {selectedInternUser && (
            <div className="card shadow-sm border-0 mt-4">
              <div className="card-body">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <div className="fw-semibold">
                    Access for <span className="text-primary">{selectedInternUser}</span>
                  </div>
                  <span className="badge bg-primary-subtle text-primary">
                    {userSelectedCount}/{INTERN_OPTIONS.length} selected
                  </span>
                </div>
                <div className="d-flex gap-2 mb-3">
                  <button className="btn btn-light btn-sm" onClick={selectAllUser}>Select all</button>
                  <button className="btn btn-light btn-sm" onClick={clearAllUser}>Clear all</button>
                  <button className="btn btn-outline-primary btn-sm" onClick={() => setSelectedInternPaths(internPaths)}>Copy from Global</button>
                </div>
                <div className="row row-cols-1 row-cols-md-2 g-3">
                  {INTERN_OPTIONS.map((opt) => (
                    <div key={opt.value} className="col">
                      <div className="d-flex align-items-center justify-content-between p-2 rounded-3 border bg-white hover-shadow-sm" title={opt.label}>
                        <div>
                          <div className="fw-medium">{opt.label}</div>
                          {/* hidden path value intentionally omitted */}
                        </div>
                        <div className="form-check form-switch m-0">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id={`user-intern-${opt.value}`}
                            checked={isUserChecked(opt.value)}
                            onChange={() => toggleUserPath(opt.value)}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="d-flex gap-2 justify-content-end mt-3">
                  <button className="btn btn-success btn-sm" onClick={handleSaveInternUser}>Save Changes</button>
                  <button className="btn btn-outline-secondary btn-sm" onClick={handleResetInternUser}>Reset</button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="col-12 col-lg-6">
          <div className="card shadow-sm border-0 h-100">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <div className="fw-semibold">Global Intern Access</div>
                <span className="badge bg-primary-subtle text-primary">{globalSelectedCount}/{INTERN_OPTIONS.length} selected</span>
              </div>
              <div className="form-check form-switch mb-3">
                <input className="form-check-input" type="checkbox" id="toggle-profile-panel-intern" checked={profilePanelForIntern} onChange={handleToggleProfilePanel} />
                <label className="form-check-label" htmlFor="toggle-profile-panel-intern">
                  Show "User Profile" in profile panel for interns
                </label>
              </div>
              <div className="text-muted small mb-3">
                Baseline always included:
                {BASELINE.map((b) => (
                  <span key={b} className="badge rounded-pill bg-light text-dark ms-2">{b}</span>
                ))}
              </div>
              <div className="d-flex gap-2 mb-3">
                <button className="btn btn-light btn-sm" onClick={selectAllGlobal}>Select all</button>
                <button className="btn btn-light btn-sm" onClick={clearAllGlobal}>Clear all</button>
              </div>

              <div className="row row-cols-1 row-cols-md-2 g-3">
                {INTERN_OPTIONS.map((opt) => (
                  <div key={opt.value} className="col">
                    <div className="d-flex align-items-center justify-content-between p-2 rounded-3 border bg-white hover-shadow-sm" title={opt.label}>
                      <div>
                        <div className="fw-medium">{opt.label}</div>
                        {/* hidden path value intentionally omitted */}
                      </div>
                      <div className="form-check form-switch m-0">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          id={`global-intern-${opt.value}`}
                          checked={isChecked(opt.value)}
                          onChange={() => togglePath(opt.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="d-flex gap-2 justify-content-end mt-3">
                <button className="btn btn-success btn-sm" onClick={handleSaveIntern}>Save Changes</button>
                <button className="btn btn-outline-secondary btn-sm" onClick={handleResetIntern}>Reset to defaults</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Local styles to add subtle polish without global CSS changes */}
      <style>{`
        .fw-medium { font-weight: 500; }
        .bg-primary-subtle { background-color: rgba(13,110,253,.1); }
        .hover-shadow-sm { transition: box-shadow .15s ease; }
        .hover-shadow-sm:hover { box-shadow: 0 .25rem .75rem rgba(0,0,0,.05); }
      `}</style>
    </div>
  );
}
