import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

export default function UserProfilePage() {
  const API = process.env.REACT_APP_API_URL;
  const token = localStorage.getItem('token');
  const headers = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState({ id: null, username: '', email: '', avatar_url: '', email_verified: undefined });
  const [form, setForm] = useState({ username: '', current: '', new: '', confirm: '' });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState('');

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
      title: 'User Profile',
      subtitle: 'Personalize your workspace information and keep it up to date.',
      username: 'Username',
      email: 'Email',
      emailUsed: "We'll use this email for important account notifications.",
      verified: 'Verified',
      notVerified: 'Not verified',
      currentPassword: 'Current Password',
      newPassword: 'New Password',
      confirm: 'Confirm Password',
      passwordTitle: 'Security',
      passwordDescription: 'Update your password regularly to keep your account secure.',
      avatar: 'Profile Photo',
      avatarDescription: 'Add a friendly face so your team recognises you in conversations.',
      upload: 'Upload Photo',
      remove: 'Remove',
      save: 'Save Changes',
      mismatch: 'Passwords do not match',
      needCurrent: 'Please enter your current password to set a new one',
      saved: 'Profile saved',
      failed: 'Failed to save profile',
      avatarSaved: 'Photo updated',
      avatarFailed: 'Failed to upload photo',
      invalidCurrent: 'Current password is incorrect',
    },
    th: {
      title: 'โปรไฟล์ผู้ใช้',
      subtitle: 'จัดการข้อมูลส่วนตัวของคุณและอัปเดตให้ทันสมัยอยู่เสมอ',
      username: 'ชื่อผู้ใช้',
      email: 'อีเมล',
      emailUsed: 'เราจะใช้อีเมลนี้สำหรับการแจ้งเตือนที่สำคัญเกี่ยวกับบัญชี',
      verified: 'ยืนยันแล้ว',
      notVerified: 'ยังไม่ยืนยัน',
      currentPassword: 'รหัสผ่านปัจจุบัน',
      newPassword: 'รหัสผ่านใหม่',
      confirm: 'ยืนยันรหัสผ่าน',
      passwordTitle: 'ความปลอดภัย',
      passwordDescription: 'ควรเปลี่ยนรหัสผ่านอย่างสม่ำเสมอเพื่อความปลอดภัยของบัญชี',
      avatar: 'รูปโปรไฟล์',
      avatarDescription: 'เพิ่มรูปภาพเพื่อให้ทีมของคุณจดจำคุณได้ง่ายขึ้น',
      upload: 'อัปโหลดรูป',
      remove: 'ลบรูป',
      save: 'บันทึกการเปลี่ยนแปลง',
      mismatch: 'รหัสผ่านไม่ตรงกัน',
      needCurrent: 'กรุณากรอกรหัสผ่านปัจจุบันเพื่อเปลี่ยนรหัสใหม่',
      saved: 'บันทึกโปรไฟล์แล้ว',
      failed: 'บันทึกโปรไฟล์ไม่สำเร็จ',
      avatarSaved: 'อัปโหลดรูปสำเร็จ',
      avatarFailed: 'อัปโหลดรูปไม่สำเร็จ',
      invalidCurrent: 'รหัสผ่านปัจจุบันไม่ถูกต้อง',
    },
  }), []);
  const L = STR[language] || STR.en;

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${API}/api/me`, { headers });
        const u = res.data || {};
        setUser({ id: u.id || null, username: u.username || u.name || '', email: u.email || '', avatar_url: u.avatar_url || '', email_verified: !!u.email_verified });
        setForm((f) => ({ ...f, username: u.username || u.name || '' }));

        // Fallback: if email missing, fetch from Admin users endpoint (same as Sidebar)
        if (!u.email) {
          try {
            const list = await axios.get(`${API}/api/users`, { headers });
            const found = Array.isArray(list.data)
              ? list.data.find((x) => (u.id ? x.id === u.id : (x.username === (u.username || u.name))))
              : null;
            if (found?.email) setUser((prev) => ({ ...prev, email: found.email }));
          } catch (e) {
            // ignore fallback failures
          }
        }
      } catch (e) {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [API, headers]);

  const onChange = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const onSave = async () => {
    // If changing password, require current and confirm == new
    if (form.new || form.confirm || form.current) {
      if (!form.current) {
        alert(L.needCurrent);
        return;
      }
      if (!form.new || form.new !== form.confirm) {
        alert(L.mismatch);
        return;
      }
    }
    setSaving(true);
    try {
      const payload = { username: form.username, email: user.email };
      if (form.new) {
        payload.current_password = form.current;
        payload.new_password = form.new;
      }
      await axios.put(`${API}/api/me`, payload, { headers });
      alert(L.saved);
      // clear password fields after success
      setForm((f) => ({ ...f, current: '', new: '', confirm: '' }));
    } catch (e) {
      if (e?.response?.status === 401) alert(L.invalidCurrent);
      else alert(L.failed);
    } finally {
      setSaving(false);
    }
  };

  const onAvatarChange = (file) => {
    setAvatarFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => setAvatarPreview(e.target.result);
      reader.readAsDataURL(file);
    } else {
      setAvatarPreview('');
    }
  };

const onUploadAvatar = async () => {
  if (!avatarFile) return;
  const fd = new FormData();
  fd.append('avatar', avatarFile);
  try {
    const res = await axios.post(`${API}/api/me/avatar`, fd, { headers });
    if (res.data?.avatar_url) setUser((u) => ({ ...u, avatar_url: res.data.avatar_url }));
    alert(L.avatarSaved);
  } catch (e2) {
    alert(L.avatarFailed);
  }
};


  return (
    <div className="bg-body-tertiary min-vh-100 py-5">
      <div className="container" style={{ maxWidth: 960 }}>
        <div className="rounded-4 shadow-lg overflow-hidden bg-white border-0">
          <div
            className="p-4 p-md-5"
            style={{
              background: 'linear-gradient(135deg, #6366f1 0%, #3b82f6 45%, #14b8a6 100%)',
              color: '#f8fafc',
            }}
          >
            <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-4">
              <div>
                <div className="text-uppercase fw-semibold mb-2" style={{ letterSpacing: 2, opacity: 0.7 }}>Account</div>
                <h2 className="fw-bold mb-2">{L.title}</h2>
                <p className="mb-0" style={{ maxWidth: 420 }}>{L.subtitle}</p>
              </div>
              <div className="d-flex align-items-center gap-3 bg-white text-dark rounded-pill px-3 py-2 shadow-sm">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center"
                  style={{
                    width: 56,
                    height: 56,
                    background: '#e0e7ff',
                    color: '#4338ca',
                    fontWeight: 700,
                    fontSize: 20,
                  }}
                >
                  {(form.username || 'U').charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="fw-semibold">{form.username || 'User'}</div>
                  <div className="small text-secondary">{user.email || '—'}</div>
                </div>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="d-flex justify-content-center align-items-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : (
            <div className="p-4 p-md-5">
              <div className="row g-4">
                <div className="col-12 col-lg-7">
                  <div className="bg-body-secondary rounded-4 p-4 mb-4">
                    <div className="text-secondary text-uppercase small fw-semibold mb-3">{L.username}</div>
                    <input
                      className="form-control form-control-lg border-0 shadow-sm"
                      style={{ backgroundColor: '#fff' }}
                      value={form.username}
                      onChange={(e) => onChange('username', e.target.value)}
                    />
                  </div>

                  <div className="bg-body-secondary rounded-4 p-4 mb-4">
                    <div className="d-flex align-items-center justify-content-between mb-2">
                      <div className="text-secondary text-uppercase small fw-semibold">{L.email}</div>
                      {user.email_verified !== undefined && (
                        <span
                          className={`badge rounded-pill ${user.email_verified ? 'text-bg-success' : 'text-bg-warning'}`}
                          style={{ fontSize: '0.75rem' }}
                        >
                          {user.email_verified ? L.verified : L.notVerified}
                        </span>
                      )}
                    </div>
                    <input
                      className="form-control form-control-lg border-0 shadow-sm"
                      style={{ backgroundColor: '#fff' }}
                      type="email"
                      value={user.email || ''}
                      onChange={(e) => setUser((u) => ({ ...u, email: e.target.value }))}
                    />
                    <div className="form-text mt-2">{L.emailUsed}</div>
                  </div>

                  <div className="bg-body-secondary rounded-4 p-4">
                    <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-3">
                      <div>
                        <div className="text-secondary text-uppercase small fw-semibold">{L.passwordTitle}</div>
                        <div className="text-muted small">{L.passwordDescription}</div>
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-12">
                        <label className="form-label text-secondary fw-semibold mb-1">{L.currentPassword}</label>
                        <input
                          type="password"
                          className="form-control border-0 shadow-sm"
                          style={{ backgroundColor: '#fff' }}
                          value={form.current}
                          onChange={(e) => onChange('current', e.target.value)}
                        />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label text-secondary fw-semibold mb-1">{L.newPassword}</label>
                        <input
                          type="password"
                          className="form-control border-0 shadow-sm"
                          style={{ backgroundColor: '#fff' }}
                          value={form.new}
                          onChange={(e) => onChange('new', e.target.value)}
                        />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label text-secondary fw-semibold mb-1">{L.confirm}</label>
                        <input
                          type="password"
                          className="form-control border-0 shadow-sm"
                          style={{ backgroundColor: '#fff' }}
                          value={form.confirm}
                          onChange={(e) => onChange('confirm', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="d-flex justify-content-end mt-4">
                    <button
                      disabled={saving}
                      className="btn btn-lg btn-primary px-4 shadow-sm"
                      onClick={onSave}
                    >
                      {saving ? '...' : L.save}
                    </button>
                  </div>
                </div>

                <div className="col-12 col-lg-5">
                  <div className="bg-body-secondary rounded-4 p-4 h-100 d-flex flex-column justify-content-between">
                    <div>
                      <div className="text-secondary text-uppercase small fw-semibold mb-3">{L.avatar}</div>
                      <p className="text-muted small mb-4">{L.avatarDescription}</p>
                      <div className="d-flex flex-column align-items-center gap-3">
                        {(avatarPreview || user.avatar_url) ? (
                          <img
                            alt="avatar"
                            src={avatarPreview || user.avatar_url}
                            className="shadow-sm"
                            style={{
                              width: 140,
                              height: 140,
                              borderRadius: '50%',
                              objectFit: 'cover',
                              border: '4px solid #fff',
                              boxShadow: '0 15px 25px rgba(15, 23, 42, 0.15)',
                            }}
                          />
                        ) : (
                          <div
                            className="d-flex flex-column align-items-center justify-content-center text-muted"
                            style={{
                              width: 140,
                              height: 140,
                              borderRadius: '50%',
                              background: 'linear-gradient(135deg, #e0e7ff, #f1f5f9)',
                              border: '2px dashed #c7d2fe',
                            }}
                          >
                            <span className="fw-semibold">{L.avatar}</span>
                            <small>{L.upload}</small>
                          </div>
                        )}
                        <div className="w-100">
                          <label className="form-label text-secondary fw-semibold small">{L.upload}</label>
                          <input
                            type="file"
                            className="form-control"
                            accept="image/*"
                            onChange={(e) => onAvatarChange(e.target.files?.[0])}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="d-flex flex-column flex-md-row gap-2 mt-4">
                      <button
                        className="btn btn-primary flex-fill shadow-sm"
                        disabled={!avatarFile}
                        onClick={onUploadAvatar}
                      >
                        {L.upload}
                      </button>
                      <button
                        className="btn btn-outline-danger flex-fill shadow-sm"
                        onClick={() => {
                          setAvatarFile(null);
                          setAvatarPreview('');
                        }}
                      >
                        {L.remove}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
