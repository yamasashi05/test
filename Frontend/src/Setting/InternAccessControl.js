import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Select from 'react-select';
import axios from 'axios';
import Swal from 'sweetalert2';
import withReactContent from 'sweetalert2-react-content';
import { setInternAllowedPaths, setInternAllowedPathsForUser, getInternAllowedPathsForUser } from '../Components/accessControl';

const MySwal = withReactContent(Swal);

const getOptionPaths = (opt) => {
  if (!opt) return [];
  if (Array.isArray(opt.paths) && opt.paths.length > 0) {
    return opt.paths.filter((p) => typeof p === 'string' && p.trim());
  }
  if (typeof opt.value === 'string' && opt.value.trim()) {
    return [opt.value];
  }
  return [];
};

export default function InternAccessControl() {
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [searchIntern, setSearchIntern] = useState('');
  const [internPaths, setInternPaths] = useState([]);
  const [selectedInternUser, setSelectedInternUser] = useState('');
  const [selectedInternPaths, setSelectedInternPaths] = useState([]);
  const [perUserOverrides, setPerUserOverrides] = useState({});
  const [loadingAccess, setLoadingAccess] = useState(false);

  const apiBase = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
  const usersUrl = apiBase ? `${apiBase}/api/users` : '/api/users';
  const usersDashboardUrl = apiBase ? `${apiBase}/api/usersdashboard` : '/api/usersdashboard';
  const internAccessUrl = apiBase ? `${apiBase}/api/intern-access` : '/api/intern-access';
  const getAuthHeaders = useCallback(() => ({
    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
  }), []);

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
        try { MySwal.fire(STR[language].swalErrorTitle, err?.response?.data?.error || STR[language].swalFetchUsersError, 'error'); } catch (_) {}
      })
      .finally(() => setLoadingUsers(false));
  };

  const BASELINE = useMemo(() => ['/my-timesheet','/ai-assistant','/user-profile','/ocr','/settings'], []);

  // Localized strings (sync with Sidebar language toggle)
  const STR = useMemo(() => ({
    en: {
      title: 'Intern Access Control',
      subtitle: 'Configure minimal access rules for interns.',
      syncing: 'Syncing latest assignments…',
      perUser: 'Per-User Access',
      internsBadge: 'interns',
      internLabel: 'Intern',
      selectInternPlaceholder: 'Select intern…',
      reload: 'Reload',
      loading: 'Loading…',
      noInternsHint1: 'No interns found — try Reload or clear the search.',
      noInternsHint2: 'To make interns selectable, change the user role to "intern" on the Manage Users page',
      helper1: 'To select an intern, change the user\'s role to "intern" on the Manage Users page',
      clear: 'Clear',
      accessFor: 'Access for',
      selected: 'selected',
      selectAll: 'Select all',
      clearAll: 'Clear all',
      copyFromGlobal: 'Copy from Global',
      saveChanges: 'Save Changes',
      reset: 'Reset',
      globalTitle: 'Global Intern Access',
      resetToDefaults: 'Reset to defaults',
      swalSavedTitle: 'Saved',
      swalResetTitle: 'Reset',
      swalErrorTitle: 'Error',
      swalSavedGlobal: 'Global Intern access updated.',
      swalResetGlobal: 'Global Intern access reset to member defaults.',
      swalSavedUser: (u) => `Access updated for ${u}.`,
      swalResetUser: (u) => `Access reset for ${u}.`,
      swalFetchUsersError: 'Could not fetch users',
      swalFetchConfigError: 'Could not fetch intern access configuration.',
      swalSaveConfigError: 'Could not save global configuration.',
      swalSaveUserError: 'Could not save user configuration.',
      internsUnit: 'interns',
    },
    th: {
      title: 'การกำหนดสิทธิ์นักศึกษาฝึกงาน',
      subtitle: 'ตั้งค่าสิทธิ์การเข้าถึงขั้นต่ำสำหรับนักศึกษาฝึกงาน',
      syncing: 'กำลังซิงค์การกำหนดสิทธิ์ล่าสุด…',
      perUser: 'กำหนดสิทธิ์รายบุคคล',
      internsBadge: 'คน',
      internLabel: 'นักศึกษาฝึกงาน',
      selectInternPlaceholder: 'เลือกนักศึกษาฝึกงาน…',
      reload: 'รีโหลด',
      loading: 'กำลังโหลด…',
      noInternsHint1: 'ไม่พบนักศึกษาฝึกงานในระบบ — ลองกดรีโหลด หรือล้างคำค้น',
      noInternsHint2: 'หากต้องการให้รายชื่อปรากฏ โปรดเปลี่ยนบทบาทผู้ใช้เป็น "intern" ที่หน้า Manage Users',
      helper1: 'เพื่อเลือกนักศึกษาฝึกงาน โปรดเปลี่ยนบทบาทผู้ใช้เป็น "intern" ที่หน้า Manage Users',
      clear: 'ล้าง',
      accessFor: 'สิทธิ์ของ',
      selected: 'ที่เลือก',
      selectAll: 'เลือกทั้งหมด',
      clearAll: 'ล้างทั้งหมด',
      copyFromGlobal: 'คัดลอกจาก Global',
      saveChanges: 'บันทึกการเปลี่ยนแปลง',
      reset: 'รีเซ็ต',
      globalTitle: 'สิทธิ์รวมสำหรับนักศึกษาฝึกงาน',
      resetToDefaults: 'รีเซ็ตเป็นค่าเริ่มต้น',
      swalSavedTitle: 'บันทึกแล้ว',
      swalResetTitle: 'รีเซ็ตแล้ว',
      swalErrorTitle: 'ข้อผิดพลาด',
      swalSavedGlobal: 'อัปเดตสิทธิ์รวมของนักศึกษาฝึกงานแล้ว',
      swalResetGlobal: 'รีเซ็ตสิทธิ์รวมกลับสู่ค่าเริ่มต้นของสมาชิกแล้ว',
      swalSavedUser: (u) => `อัปเดตสิทธิ์ของ ${u} แล้ว`,
      swalResetUser: (u) => `รีเซ็ตสิทธิ์ของ ${u} แล้ว`,
      swalFetchUsersError: 'ไม่สามารถดึงข้อมูลผู้ใช้',
      swalFetchConfigError: 'ไม่สามารถดึงการตั้งค่าสิทธิ์ของนักศึกษาฝึกงาน',
      swalSaveConfigError: 'ไม่สามารถบันทึกการตั้งค่าระดับรวม',
      swalSaveUserError: 'ไม่สามารถบันทึกการตั้งค่าของผู้ใช้',
      internsUnit: 'คน',
    },
  }), []);

  // Listen to global language changes (from Sidebar profile panel)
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
  const INTERN_OPTIONS = useMemo(() => ([
    { label: 'Timesheet Admin', value: '/timesheet-dashboard' },
    { label: 'OCR Tax', value: '/ocr-results' },
    { label: 'OCR Document', value: '/ocr-results-doc' },
    { label: 'OCR Tax Certificates', value: '/ocr-results-taxcert' },
    { label: 'OCR Credit card statement', value: '/credit' },
    { label: 'OCR Bank Statement', value: '/bankstatement', paths: ['/bankstatement', '/history/:bankType'] },
    { label: 'Reconcile', value: '/reconcile' },
    { label: 'Line Group', value: '/linegroup' },
    { label: 'Registration', value: '/registration' },
    { label: 'Monthly Dashboard', value: '/dashboardformonth' },
    { label: 'Finance', value: '/:companyId/sme-dashboard' },
    { label: 'Service Contract', value: '/service-contract' },
    { label: 'Team Management', value: '/team-management' },
    { label: 'Company Management', value: '/CRUDSMECompany' },
    { label: 'Chart of Accounts', value: '/ChartOfAccounts' },
    { label: 'Chart of Account Sub', value: '/ChartOfAccountSub' },
    { label: 'Customer', value: '/CustomerCRUD' },
    { label: 'Logs Viewer', value: '/logsviewer' },
  ]), []);
  const allOptionPaths = useMemo(() => {
    const unique = new Set();
    INTERN_OPTIONS.forEach((opt) => {
      getOptionPaths(opt).forEach((path) => unique.add(path));
    });
    return Array.from(unique);
  }, [INTERN_OPTIONS]);
  const rsStyles = {
    control: (base) => ({ ...base, minHeight: 38 }),
    valueContainer: (base) => ({ ...base, paddingTop: 0, paddingBottom: 0 }),
    indicatorsContainer: (base) => ({ ...base, height: 38 }),
    menu: (base) => ({ ...base, zIndex: 9999 }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  };
  const toPathArray = useCallback((value) => {
    if (!Array.isArray(value)) return [];
    return value.filter((v) => typeof v === 'string');
  }, []);
  const fetchInternAccessState = useCallback(() => {
    setLoadingAccess(true);
    axios.get(`${internAccessUrl}/state`, getAuthHeaders())
      .then((res) => {
        const safeGlobal = toPathArray(res?.data?.global);
        const serverMap = res?.data?.perUser;
        const cleanedMap = {};
        if (serverMap && typeof serverMap === 'object') {
          Object.entries(serverMap).forEach(([key, value]) => {
            cleanedMap[key] = toPathArray(value);
          });
        }
        setInternPaths(safeGlobal);
        setPerUserOverrides(cleanedMap);
        setInternAllowedPaths(safeGlobal);
        try {
          localStorage.setItem('intern_allowed_paths_by_user', JSON.stringify(cleanedMap));
        } catch (_) {}
        if (selectedInternUser) {
          setSelectedInternPaths(cleanedMap[selectedInternUser] || []);
        }
      })
      .catch((err) => {
        console.error('Failed to load intern access state', err);
        MySwal.fire(STR[language].swalErrorTitle, err?.response?.data?.error || STR[language].swalFetchConfigError, 'error');
      })
      .finally(() => setLoadingAccess(false));
  }, [getAuthHeaders, internAccessUrl, selectedInternUser, toPathArray]);
  const loadUserPaths = useCallback((username) => {
    if (!username) return [];
    if (perUserOverrides[username]) {
      return perUserOverrides[username];
    }
    try {
      return getInternAllowedPathsForUser(username) || [];
    } catch (_) {
      return [];
    }
  }, [perUserOverrides]);

  useEffect(() => {
    // Load users for per-user overrides
    fetchUsers();

    // Optimistically load cached global intern paths
    try {
      const raw = localStorage.getItem('intern_allowed_paths');
      const arr = raw ? JSON.parse(raw) : [];
      setInternPaths(Array.isArray(arr) ? arr.filter((v) => typeof v === 'string') : []);
    } catch (_) {
      setInternPaths([]);
    }
    // Then fetch the authoritative state from the API
    fetchInternAccessState();
  }, [fetchInternAccessState]);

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
  const isChecked = (opt) => {
    const paths = getOptionPaths(opt);
    if (!paths.length) return false;
    return paths.every((path) => internPaths.includes(path));
  };
  const togglePath = (opt) => {
    const paths = getOptionPaths(opt);
    if (!paths.length) return;
    setInternPaths((prev) => {
      const hasAll = paths.every((path) => prev.includes(path));
      if (hasAll) {
        return prev.filter((path) => !paths.includes(path));
      }
      const next = [...prev];
      paths.forEach((path) => {
        if (!next.includes(path)) {
          next.push(path);
        }
      });
      return next;
    });
  };
  const handleSaveIntern = () => {
    axios.put(`${internAccessUrl}/global`, { paths: internPaths }, getAuthHeaders())
      .then(() => {
        setInternAllowedPaths(internPaths);
        MySwal.fire(STR[language].swalSavedTitle, STR[language].swalSavedGlobal, 'success');
        fetchInternAccessState();
      })
      .catch((err) => {
        console.error('Failed to save global intern access', err);
        MySwal.fire(STR[language].swalErrorTitle, err?.response?.data?.error || STR[language].swalSaveConfigError, 'error');
      });
  };
  const handleResetIntern = () => {
    axios.put(`${internAccessUrl}/global`, { paths: [] }, getAuthHeaders())
      .then(() => {
        setInternPaths([]);
        setInternAllowedPaths([]);
        MySwal.fire(STR[language].swalResetTitle, STR[language].swalResetGlobal, 'success');
        fetchInternAccessState();
      })
      .catch((err) => {
        console.error('Failed to reset global intern access', err);
        MySwal.fire(STR[language].swalErrorTitle, err?.response?.data?.error || STR[language].swalSaveConfigError, 'error');
      });
  };

  // Per-user handlers
  const handleSelectInternUser = (e) => {
    const username = e.target.value;
    setSelectedInternUser(username);
    const arr = loadUserPaths(username);
    setSelectedInternPaths(Array.isArray(arr) ? arr : []);
  };
  const handlePickInternUser = (opt) => {
    const username = opt?.value || '';
    setSelectedInternUser(username);
    const arr = loadUserPaths(username);
    setSelectedInternPaths(Array.isArray(arr) ? arr : []);
  };
  const isUserChecked = (opt) => {
    const paths = getOptionPaths(opt);
    if (!paths.length) return false;
    return paths.every((path) => selectedInternPaths.includes(path));
  };
  const toggleUserPath = (opt) => {
    const paths = getOptionPaths(opt);
    if (!paths.length) return;
    setSelectedInternPaths((prev) => {
      const hasAll = paths.every((path) => prev.includes(path));
      if (hasAll) {
        return prev.filter((path) => !paths.includes(path));
      }
      const next = [...prev];
      paths.forEach((path) => {
        if (!next.includes(path)) {
          next.push(path);
        }
      });
      return next;
    });
  };
  const handleSaveInternUser = () => {
    if (!selectedInternUser) return;
    axios.put(`${internAccessUrl}/users/${encodeURIComponent(selectedInternUser)}`, { paths: selectedInternPaths }, getAuthHeaders())
      .then(() => {
        setInternAllowedPathsForUser(selectedInternUser, selectedInternPaths);
        MySwal.fire(STR[language].swalSavedTitle, STR[language].swalSavedUser(selectedInternUser), 'success');
        fetchInternAccessState();
      })
      .catch((err) => {
        console.error('Failed to save intern access for user', err);
        MySwal.fire(STR[language].swalErrorTitle, err?.response?.data?.error || STR[language].swalSaveUserError, 'error');
      });
  };
  const handleResetInternUser = () => {
    if (!selectedInternUser) return;
    axios.delete(`${internAccessUrl}/users/${encodeURIComponent(selectedInternUser)}`, getAuthHeaders())
      .then(() => {
        const key = 'intern_allowed_paths_by_user';
        try {
          const raw = localStorage.getItem(key);
          const map = raw ? JSON.parse(raw) : {};
          if (map && typeof map === 'object') {
            delete map[selectedInternUser];
            localStorage.setItem(key, JSON.stringify(map));
          }
        } catch (_) {}
        setSelectedInternPaths([]);
        MySwal.fire(STR[language].swalResetTitle, STR[language].swalResetUser(selectedInternUser), 'success');
        fetchInternAccessState();
      })
      .catch((err) => {
        console.error('Failed to reset intern access for user', err);
        MySwal.fire(STR[language].swalErrorTitle, err?.response?.data?.error || STR[language].swalSaveUserError, 'error');
      });
  };
  // Bulk actions
  const selectAllGlobal = () => setInternPaths([...allOptionPaths]);
  const clearAllGlobal = () => setInternPaths([]);
  const selectAllUser = () => setSelectedInternPaths([...allOptionPaths]);
  const clearAllUser = () => setSelectedInternPaths([]);

  const globalSelectedCount = internPaths.length;
  const userSelectedCount = selectedInternPaths.length;
  const internOptions = useMemo(() => {
    const opts = (filteredInternUsers || []).map((u) => ({ value: u.username, label: u.username }));
    return opts.sort((a, b) => a.label.localeCompare(b.label));
  }, [filteredInternUsers]);

  return (
    <div className="container py-4">
      <div className="mb-4">
        <h2 className="fw-semibold mb-1">{STR[language].title}</h2>
        <div className="text-muted">{STR[language].subtitle}</div>
        {loadingAccess && (
          <div className="text-primary small">{STR[language].syncing}</div>
        )}
      </div>

      <div className="row g-4">
        <div className="col-12 col-lg-6">
          <div className="card shadow-sm border-0">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div className="fw-semibold">{STR[language].perUser}</div>
                <span className="badge bg-light text-dark">{filteredInternUsers.length} {STR[language].internsUnit}</span>
              </div>
              <label className="form-label small text-uppercase text-muted mb-1">{STR[language].internLabel}</label>
              <div className="d-flex gap-2 mb-2">
                <div className="flex-grow-1">
                  <Select
                    options={internOptions}
                    value={selectedInternUser ? { value: selectedInternUser, label: selectedInternUser } : null}
                    onChange={handlePickInternUser}
                    isClearable
                    isLoading={loadingUsers}
                    placeholder={STR[language].selectInternPlaceholder}
                    styles={rsStyles}
                    menuPortalTarget={document.body}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => { fetchUsers(); fetchInternAccessState(); }}
                  disabled={loadingUsers}
                >
                  {loadingUsers ? STR[language].loading : STR[language].reload}
                </button>
              </div>
              {!loadingUsers && filteredInternUsers.length === 0 && (
                <>
                  <small className="text-muted d-block">{STR[language].noInternsHint1}</small>
                  <small className="text-muted d-block">{STR[language].noInternsHint2}</small>
                </>
              )}

              {/* Helper note (always visible) */}
              <div className="form-text">
                {STR[language].helper1}
              </div>

              <div className="d-flex gap-2 mt-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => { setSelectedInternUser(''); setSelectedInternPaths([]); }}
                >
                  {STR[language].clear}
                </button>
              </div>
            </div>
          </div>

          {selectedInternUser && (
            <div className="card shadow-sm border-0 mt-4">
              <div className="card-body">
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <div className="fw-semibold">
                    {STR[language].accessFor} <span className="text-primary">{selectedInternUser}</span>
                  </div>
                  <span className="badge bg-primary-subtle text-primary">
                    {userSelectedCount}/{INTERN_OPTIONS.length} {STR[language].selected}
                  </span>
                </div>
                <div className="d-flex gap-2 mb-3">
                  <button className="btn btn-light btn-sm" onClick={selectAllUser}>{STR[language].selectAll}</button>
                  <button className="btn btn-light btn-sm" onClick={clearAllUser}>{STR[language].clearAll}</button>
                  <button className="btn btn-outline-primary btn-sm" onClick={() => setSelectedInternPaths([...internPaths])}>{STR[language].copyFromGlobal}</button>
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
                            checked={isUserChecked(opt)}
                            onChange={() => toggleUserPath(opt)}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="d-flex gap-2 justify-content-end mt-3">
                  <button className="btn btn-success btn-sm" onClick={handleSaveInternUser}>{STR[language].saveChanges}</button>
                  <button className="btn btn-outline-secondary btn-sm" onClick={handleResetInternUser}>{STR[language].reset}</button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="col-12 col-lg-6">
          <div className="card shadow-sm border-0 h-100">
            <div className="card-body">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <div className="fw-semibold">{STR[language].globalTitle}</div>
                <span className="badge bg-primary-subtle text-primary">{globalSelectedCount}/{INTERN_OPTIONS.length} {STR[language].selected}</span>
              </div>
              
              <div className="d-flex gap-2 mb-3">
                <button className="btn btn-light btn-sm" onClick={selectAllGlobal}>{STR[language].selectAll}</button>
                <button className="btn btn-light btn-sm" onClick={clearAllGlobal}>{STR[language].clearAll}</button>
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
                          checked={isChecked(opt)}
                          onChange={() => togglePath(opt)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="d-flex gap-2 justify-content-end mt-3">
                <button className="btn btn-success btn-sm" onClick={handleSaveIntern}>{STR[language].saveChanges}</button>
                <button className="btn btn-outline-secondary btn-sm" onClick={handleResetIntern}>{STR[language].resetToDefaults}</button>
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
