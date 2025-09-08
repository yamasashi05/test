import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import Sidebar from '../Components/Sidebar';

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
    en: { title: 'User Profile', username: 'Username', email: 'Email', verified: 'Verified', notVerified: 'Not verified', currentPassword: 'Current Password', newPassword: 'New Password', confirm: 'Confirm Password', save: 'Save Changes', avatar: 'Profile Photo', upload: 'Upload Photo', remove: 'Remove', mismatch: 'Passwords do not match', needCurrent: 'Please enter your current password to set a new one', saved: 'Profile saved', failed: 'Failed to save profile', avatarSaved: 'Photo updated', avatarFailed: 'Failed to upload photo', invalidCurrent: 'Current password is incorrect' },
    th: { title: 'โปรไฟล์ผู้ใช้', username: 'ชื่อผู้ใช้', email: 'อีเมล', verified: 'ยืนยันแล้ว', notVerified: 'ยังไม่ยืนยัน', currentPassword: 'รหัสผ่านปัจจุบัน', newPassword: 'รหัสผ่านใหม่', confirm: 'ยืนยันรหัสผ่าน', save: 'บันทึกการเปลี่ยนแปลง', avatar: 'รูปโปรไฟล์', upload: 'อัปโหลดรูป', remove: 'ลบรูป', mismatch: 'รหัสผ่านไม่ตรงกัน', needCurrent: 'กรุณากรอกรหัสผ่านปัจจุบันเพื่อเปลี่ยนรหัสใหม่', saved: 'บันทึกโปรไฟล์แล้ว', failed: 'บันทึกโปรไฟล์ไม่สำเร็จ', avatarSaved: 'อัปโหลดรูปสำเร็จ', avatarFailed: 'อัปโหลดรูปไม่สำเร็จ', invalidCurrent: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' },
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

        // Fallback: if email missing, fetch from Admin users endpoint (same as /adminpage)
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
      const res = await axios.post(`${API}/api/me/avatar`, fd, { headers: { ...headers, 'Content-Type': 'multipart/form-data' } });
      if (res.data?.avatar_url) setUser((u) => ({ ...u, avatar_url: res.data.avatar_url }));
      alert(L.avatarSaved);
    } catch (e2) {
      alert(L.avatarFailed);
    }
  };

  return (
    <div className="container py-4" style={{ maxWidth: 900, marginTop: 80 }}>
      <Sidebar />
      <h4 className="mb-3">{L.title}</h4>
      {loading ? (
        <div>Loading...</div>
      ) : (
        <div className="card shadow-sm">
          <div className="card-body">
            <div className="row g-3">
              <div className="col-12 col-md-8">
                <label className="form-label">{L.username}</label>
                <input className="form-control" value={form.username} onChange={(e) => onChange('username', e.target.value)} />

                <div className="mt-2">
                  <label className="form-label d-flex align-items-center gap-2">
                    <span>{L.email}</span>
                    {user.email_verified !== undefined && (
                      <span className={`badge ${user.email_verified ? 'text-bg-success' : 'text-bg-warning'}`}>{user.email_verified ? L.verified : L.notVerified}</span>
                    )}
                  </label>
                  <input className="form-control" type="email" value={user.email || ''} onChange={(e) => setUser((u) => ({ ...u, email: e.target.value }))} />
                  <div className="form-text">{L.emailUsed}</div>
                </div>

                <div className="mt-3">
                  <div className="fw-semibold mb-2">Edit Password</div>
                  <div className="mb-2">
                    <label className="form-label">{L.currentPassword}</label>
                    <input type="password" className="form-control" value={form.current} onChange={(e) => onChange('current', e.target.value)} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label">{L.newPassword}</label>
                    <input type="password" className="form-control" value={form.new} onChange={(e) => onChange('new', e.target.value)} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label">{L.confirm}</label>
                    <input type="password" className="form-control" value={form.confirm} onChange={(e) => onChange('confirm', e.target.value)} />
                  </div>
                </div>

                <div className="mt-3">
                  <button disabled={saving} className="btn btn-primary" onClick={onSave}>{saving ? '...' : L.save}</button>
                </div>
              </div>

              <div className="col-12 col-md-4">
                <label className="form-label">{L.avatar}</label>
                <div className="d-flex flex-column align-items-start gap-2">
                  {(avatarPreview || user.avatar_url) ? (
                    <img alt="avatar" src={avatarPreview || user.avatar_url} style={{ width: 120, height: 120, borderRadius: '50%', objectFit: 'cover', border: '1px solid #ddd' }} />
                  ) : (
                    <div style={{ width: 120, height: 120, borderRadius: '50%', background: '#eee', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#888' }}>No Photo</div>
                  )}
                  <input type="file" accept="image/*" onChange={(e) => onAvatarChange(e.target.files?.[0])} />
                  <div className="d-flex gap-2">
                    <button className="btn btn-outline-secondary btn-sm" onClick={onUploadAvatar}>{L.upload}</button>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => { setAvatarFile(null); setAvatarPreview(''); }}>{L.remove}</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
