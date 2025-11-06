import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import { setInternAllowedPaths, setInternAllowedPathsForUser, getInternAllowedPathsForUser } from '../Components/accessControl';

const MySwal = withReactContent(Swal);

export default function InternAccessControl() {
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [searchIntern, setSearchIntern] = useState('');
  const [internPaths, setInternPaths] = useState([]);
  const [selectedInternUser, setSelectedInternUser] = useState('');
  const [selectedInternPaths, setSelectedInternPaths] = useState([]);

  const apiBase = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
  const usersUrl = apiBase ? `${apiBase}/api/users` : '/api/users';
  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  });

  const fetchUsers = () => {
    setLoadingUsers(true);
    axios.get(usersUrl, getAuthHeaders())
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
  }, []);

  const BASELINE = useMemo(() => ['/my-timesheet','/ai-assistant','/user-profile'], []);
  const INTERN_OPTIONS = useMemo(() => ([
    { label: 'Timesheet Admin', value: '/timesheet-dashboard' },
    { label: 'OCR', value: '/ocr' },
    { label: 'Reconcile', value: '/reconcile' },
    { label: 'Line Group', value: '/linegroup' },
    { label: 'Registration', value: '/registration' },
    { label: 'Monthly Dashboard', value: '/dashboardformonth' },
    { label: 'Yearly Dashboard', value: '/dashboard/:year' },
    { label: 'SME Dashboard', value: '/:companyId/sme-dashboard' },
    { label: 'Sales - Quotations', value: '/:companyId/sales/quotations' },
    { label: 'Sales - Invoices', value: '/:companyId/sales/invoices' },
    { label: 'Sales - Receipts', value: '/:companyId/sales/receipts' },
    { label: 'Sales - Credit Notes', value: '/:companyId/sales/credit-notes' },
    { label: 'Sales - Customers', value: '/:companyId/sales/customers' },
    { label: 'Service Contract', value: '/service-contract' },
    { label: 'Team Management', value: '/team-management' },
    { label: 'Company Management', value: '/CRUDSMECompany' },
    { label: 'Chart of Accounts', value: '/ChartOfAccounts' },
    { label: 'Chart of Account Sub', value: '/ChartOfAccountSub' },
    { label: 'Customer (Settings)', value: '/CustomerCRUD' },
    { label: 'Logs Viewer', value: '/logsviewer' },
  ]), []);

  const internUsers = useMemo(() => {
    return (users || []).filter((u) => (u.role || '').toLowerCase() === 'intern');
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
  const isChecked = (val) => internPaths.includes(val);
  const togglePath = (val) => {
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
  const isUserChecked = (val) => selectedInternPaths.includes(val);
  const toggleUserPath = (val) => {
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

  return (
    <div className="container mt-4">
      <h3>🔧 Intern Access Control</h3>
      <div className="card mb-4">
        <div className="card-header"><strong>Per-User Intern Access</strong></div>
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-6">
              <label className="form-label">Choose Intern Username</label>
              <div className="d-flex gap-2 mb-2">
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Search username or email"
                  value={searchIntern}
                  onChange={(e) => setSearchIntern(e.target.value)}
                />
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={fetchUsers} disabled={loadingUsers}>
                  {loadingUsers ? 'Loading...' : 'Reload'}
                </button>
              </div>
              <select
                className="form-select form-select-sm"
                value={selectedInternUser}
                onChange={handleSelectInternUser}
                >
                <option value="">{loadingUsers ? 'Loading users...' : '-- Select Intern --'}</option>
                {filteredInternUsers.map((u) => (
                  <option key={u.id} value={u.username}>{u.username}{u.email ? ` (${u.email})` : ''}</option>
                ))}
              </select>
              {!loadingUsers && filteredInternUsers.length === 0 && (
                <small className="text-muted d-block mt-1">No interns found. Try Reload, clear search, or assign users the "intern" role in Manage Users.</small>
              )}
            </div>
            <div className="col-auto">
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
      </div>

      {selectedInternUser && (
        <div className="card mb-5">
          <div className="card-header d-flex justify-content-between align-items-center">
            <strong>Intern Access for: {selectedInternUser}</strong>
            <button className="btn btn-sm btn-outline-secondary" onClick={() => { setSelectedInternUser(''); setSelectedInternPaths([]); }}>Close</button>
          </div>
          <div className="card-body">
            <div className="row">
              {INTERN_OPTIONS.map((opt) => (
                <div key={opt.value} className="col-12 col-md-6 mb-2">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id={`user-intern-${opt.value}`}
                      checked={isUserChecked(opt.value)}
                      onChange={() => toggleUserPath(opt.value)}
                    />
                    <label className="form-check-label" htmlFor={`user-intern-${opt.value}`}>
                      {opt.label}
                      <small className="text-muted ms-2">{opt.value}</small>
                    </label>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 d-flex gap-2">
              <button className="btn btn-success btn-sm" onClick={handleSaveInternUser}>Save</button>
              <button className="btn btn-outline-secondary btn-sm" onClick={handleResetInternUser}>Reset</button>
              <button className="btn btn-outline-primary btn-sm" onClick={() => setSelectedInternPaths(internPaths)}>Copy from Global</button>
            </div>
          </div>
        </div>
      )}

      <div className="card mb-4">
        <div className="card-header"><strong>Global Intern Access</strong></div>
        <div className="card-body">
          <p className="text-muted mb-2">
            Baseline pages always included: {BASELINE.join(', ')}
          </p>
          <div className="row">
            {INTERN_OPTIONS.map((opt) => (
              <div key={opt.value} className="col-12 col-md-6 mb-2">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id={`global-intern-${opt.value}`}
                    checked={isChecked(opt.value)}
                    onChange={() => togglePath(opt.value)}
                  />
                  <label className="form-check-label" htmlFor={`global-intern-${opt.value}`}>
                    {opt.label}
                    <small className="text-muted ms-2">{opt.value}</small>
                  </label>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-success btn-sm" onClick={handleSaveIntern}>Save</button>
            <button className="btn btn-outline-secondary btn-sm" onClick={handleResetIntern}>Reset to defaults</button>
          </div>
        </div>
      </div>

      
    </div>
  );
}
