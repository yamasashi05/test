import React, { useEffect, useMemo, useState, useCallback } from "react";
import axios from "axios";
import {
  clearSignatureStorage,
  getStoredSignature,
  saveSignatureToStorage,
} from "../Components/signatureStorage";

export default function UserProfilePage() {
  const API = process.env.REACT_APP_API_URL;
  const token = localStorage.getItem("token");
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token]
  );

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUser] = useState({
    id: null,
    username: "",
    name: "",
    email: "",
    avatar_url: "",
    profile_picture_url: "",
    email_verified: undefined,
  });
  const [form, setForm] = useState({
    name: "",
    username: "",
    current: "",
    new: "",
    confirm: "",
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [signatureData, setSignatureData] = useState(() =>
    getStoredSignature()
  );
  const [signatureInputKey, setSignatureInputKey] = useState(0);

  const [language, setLanguage] = useState(
    () => localStorage.getItem("language") || "th"
  );
  useEffect(() => {
    const onLangEvt = (e) =>
      setLanguage(e.detail || localStorage.getItem("language") || "th");
    const onStorage = (e) => {
      if (e.key === "language") setLanguage(e.newValue || "th");
    };
    window.addEventListener("language-changed", onLangEvt);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("language-changed", onLangEvt);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const STR = useMemo(
    () => ({
      en: {
        title: "User Profile",
        subtitle:
          "Personalize your workspace information and keep it up to date.",
        name: "Name",
        username: "Username",
        email: "Email",
        emailUsed: "We'll use this email for important account notifications.",
        verified: "Verified",
        notVerified: "Not verified",
        currentPassword: "Current Password",
        newPassword: "New Password",
        confirm: "Confirm Password",
        passwordTitle: "Security",
        passwordDescription:
          "Update your password regularly to keep your account secure.",
        avatar: "Profile Photo",
        avatarDescription:
          "Add a friendly face so your team recognises you in conversations.",
        upload: "Upload Photo",
        remove: "Remove",
        save: "Save Changes",
        mismatch: "Passwords do not match",
        needCurrent: "Please enter your current password to set a new one",
        saved: "Profile saved",
        failed: "Failed to save profile",
        avatarSaved: "Photo updated",
        avatarFailed: "Failed to upload photo",
        invalidCurrent: "Current password is incorrect",
        signatureTitle: "Signature",
        signatureDescription:
          "Upload a signature image to reuse in quotation, invoice, and receipt documents.",
        signatureUploadLabel: "Upload Signature Image",
        signaturePreview: "Saved Signature",
        signatureRemove: "Remove Saved Signature",
        signatureEmpty: "No signature stored yet",
        signatureSaved: "Signature saved",
        signatureInvalidFile: "Please select an image file",
        signatureTips: "PNG or JPG (≤1MB) works best for crisp printing.",
      },
      th: {
        title: "โปรไฟล์ผู้ใช้",
        subtitle: "จัดการข้อมูลส่วนตัวของคุณและอัปเดตให้ทันสมัยอยู่เสมอ",
        name: "ชื่อ",
        username: "ชื่อผู้ใช้",
        email: "อีเมล",
        emailUsed: "เราจะใช้อีเมลนี้สำหรับการแจ้งเตือนที่สำคัญเกี่ยวกับบัญชี",
        verified: "ยืนยันแล้ว",
        notVerified: "ยังไม่ยืนยัน",
        currentPassword: "รหัสผ่านปัจจุบัน",
        newPassword: "รหัสผ่านใหม่",
        confirm: "ยืนยันรหัสผ่าน",
        passwordTitle: "ความปลอดภัย",
        passwordDescription:
          "ควรเปลี่ยนรหัสผ่านอย่างสม่ำเสมอเพื่อความปลอดภัยของบัญชี",
        avatar: "รูปโปรไฟล์",
        avatarDescription: "เพิ่มรูปภาพเพื่อให้ทีมของคุณจดจำคุณได้ง่ายขึ้น",
        upload: "อัปโหลดรูป",
        remove: "ลบรูป",
        save: "บันทึกการเปลี่ยนแปลง",
        mismatch: "รหัสผ่านไม่ตรงกัน",
        needCurrent: "กรุณากรอกรหัสผ่านปัจจุบันเพื่อเปลี่ยนรหัสใหม่",
        saved: "บันทึกโปรไฟล์แล้ว",
        failed: "บันทึกโปรไฟล์ไม่สำเร็จ",
        avatarSaved: "อัปโหลดรูปสำเร็จ",
        avatarFailed: "อัปโหลดรูปไม่สำเร็จ",
        invalidCurrent: "รหัสผ่านปัจจุบันไม่ถูกต้อง",
        signatureTitle: "ลายเซ็น",
        signatureDescription:
          "อัปโหลดภาพลายเซ็นเพื่อนำไปใช้ในใบเสนอราคา ใบแจ้งหนี้ และใบเสร็จ",
        signatureUploadLabel: "อัปโหลดภาพลายเซ็น",
        signaturePreview: "ลายเซ็นที่บันทึกไว้",
        signatureRemove: "ลบลายเซ็น",
        signatureEmpty: "ยังไม่มีลายเซ็นที่บันทึก",
        signatureSaved: "บันทึกลายเซ็นแล้ว",
        signatureInvalidFile: "กรุณาเลือกไฟล์รูปภาพ",
        signatureTips:
          "ควรใช้ไฟล์ PNG หรือ JPG ขนาดไม่เกิน 1MB เพื่อให้พิมพ์ได้คมชัด",
      },
    }),
    []
  );
  const L = STR[language] || STR.en;

  useEffect(() => {
    const run = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${API}/api/me`, { headers });
        const u = res.data || {};
        const avatarUrl =
          u.profile_picture_url || u.avatar_url || u.picture_url || "";
        setUser({
          id: u.id || null,
          username: u.username || "",
          name: u.name || "",
          email: u.email || "",
          avatar_url: avatarUrl,
          profile_picture_url: avatarUrl,
          email_verified: !!u.email_verified,
        });
        setForm((f) => ({
          ...f,
          name: u.name || "",
          username: u.username || u.name || "",
        }));

        // Fallback: if email missing, fetch from Admin users endpoint (same as Sidebar)
        if (!u.email) {
          try {
            const list = await axios.get(`${API}/api/users`, { headers });
            const found = Array.isArray(list.data)
              ? list.data.find((x) =>
                  u.id ? x.id === u.id : x.username === (u.username || u.name)
                )
              : null;
            if (found?.email)
              setUser((prev) => ({ ...prev, email: found.email }));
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

  const resolveAvatarUrl = useCallback(
    (value) => {
      if (!value) return "";
      if (value.startsWith("data:") || /^https?:\/\//i.test(value))
        return value;
      return API ? `${API}${value}` : value;
    },
    [API]
  );

  const displayAvatar = avatarPreview || resolveAvatarUrl(user.avatar_url);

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
      const payload = {
        name: form.name,
        username: form.username,
        email: user.email,
      };
      if (form.new) {
        payload.current_password = form.current;
        payload.new_password = form.new;
      }
      await axios.put(`${API}/api/me`, payload, { headers });
      alert(L.saved);
      try {
        localStorage.setItem("name", form.name || "");
      } catch (_) {}
      // clear password fields after success
      setForm((f) => ({ ...f, current: "", new: "", confirm: "" }));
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
      setAvatarPreview("");
    }
  };

  const onUploadAvatar = async () => {
    if (!avatarFile) return;
    const fd = new FormData();
    fd.append("picture", avatarFile);
    if (avatarFile?.name) fd.append("filename", avatarFile.name);
    if (avatarPreview?.startsWith("data:image/")) {
      fd.append("picture_base64", avatarPreview);
    }
    try {
      const res = await axios.post(`${API}/api/me/picture`, fd, { headers });
      const newUrl =
        res.data?.profile_picture_url ||
        res.data?.avatar_url ||
        res.data?.picture_url ||
        "";
      if (newUrl) {
        setUser((u) => ({
          ...u,
          avatar_url: newUrl,
          profile_picture_url: newUrl,
        }));
        setAvatarPreview("");
        setAvatarFile(null);
      }
      alert(L.avatarSaved);
    } catch (e2) {
      const msg = e2?.response?.data?.error
        ? `: ${e2.response.data.error}`
        : "";
      alert(`${L.avatarFailed}${msg}`);
    }
  };
  const handleSignatureUpload = (file) => {
    if (!file) return;
    if (file.type && !file.type.startsWith("image/")) {
      alert(L.signatureInvalidFile);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === "string") {
        setSignatureData(result);
        saveSignatureToStorage(result);
        alert(L.signatureSaved);
      }
    };
    reader.readAsDataURL(file);
    setSignatureInputKey((k) => k + 1);
  };

  const removeSignature = () => {
    clearSignatureStorage();
    setSignatureData("");
  };

  return (
    <div className="bg-body-tertiary min-vh-100 py-3">
      <div className="container" style={{ maxWidth: 720 }}>
        <div className="rounded-4 shadow-lg overflow-hidden bg-white border-0">
          <div
            className="p-3 p-md-4"
            style={{
              background:
                "linear-gradient(135deg, #6366f1 0%, #3b82f6 45%, #14b8a6 100%)",
              color: "var(--bs-body-bg)",
            }}
          >
            <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-4">
              <div>
                <div
                  className="text-uppercase fw-semibold mb-2"
                  style={{ letterSpacing: 2, opacity: 0.7 }}
                >
                  Account
                </div>
                <h2 className="fw-bold mb-2 fs-4">{L.title}</h2>
                <p className="mb-0" style={{ maxWidth: 420 }}>
                  {L.subtitle}
                </p>
              </div>
              <div
                className="d-flex align-items-center rounded-pill"
                style={{
                  background: "var(--app-surface-subtle)",
                  color: "var(--bs-body-color)",
                  padding: "6px 12px",
                  gap: 10,
                  border: "1px solid rgba(2,6,23,0.06)",
                  boxShadow: "0 6px 18px rgba(2,6,23,0.08)",
                }}
              >
                {displayAvatar ? (
                  <img
                    src={displayAvatar}
                    alt="avatar"
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: "50%",
                      objectFit: "cover",
                      border: "2px solid #fff",
                      boxShadow: "0 4px 10px rgba(2,6,23,0.10)",
                    }}
                  />
                ) : (
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center"
                    style={{
                      width: 42,
                      height: 42,
                      background: "linear-gradient(135deg,#eef2ff,#e0e7ff)",
                      color: "#4338ca",
                      fontWeight: 700,
                      fontSize: 16,
                      border: "1px solid #c7d2fe",
                    }}
                  >
                    {(form.name || form.username || "U")
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}
                <div style={{ lineHeight: 1.1 }}>
                  <div style={{ fontWeight: 600 }}>
                    {form.name || form.username || "User"}
                  </div>
                  <div
                    className="text-secondary"
                    style={{
                      fontSize: 12,
                      maxWidth: 220,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={user.email || ""}
                  >
                    {user.email || "—"}
                  </div>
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
            <div className="p-3 p-md-4">
              <div className="row g-4 align-items-start">
                <div className="col-12 col-lg-7">
                  <div className="bg-body-secondary rounded-4 p-3 mb-3">
                    <div className="text-secondary text-uppercase small fw-semibold mb-3">
                      <p style={{ color: "var(--app-input-text)" }}>{L.name}</p>
                    </div>
                    <input
                      className="form-control form-control-sm border-0 shadow-sm"
                      style={{
                        backgroundColor: "#fff",
                        color: "#5f5f5fff",
                        padding: "0.375rem 0.75rem",
                      }}
                      value={form.name}
                      onChange={(e) => onChange("name", e.target.value)}
                    />
                  </div>
                  <div className="bg-body-secondary rounded-4 p-3 mb-3">
                    <div className="text-secondary text-uppercase small fw-semibold mb-3">
                      <p style={{ color: "var(--app-input-text)" }}>
                        {L.username}
                      </p>
                    </div>
                    <input
                      className="form-control form-control-sm border-0 shadow-sm "
                      style={{
                        backgroundColor: "#fff",
                        color: "#5f5f5fff",
                        padding: "0.375rem 0.75rem",
                      }}
                      value={form.username}
                      onChange={(e) => onChange("username", e.target.value)}
                    />
                  </div>

                  <div className="bg-body-secondary rounded-4 p-3 mb-3">
                    <div className="d-flex align-items-center justify-content-between mb-2">
                      <div className="text-secondary text-uppercase small fw-semibold">
                        <p style={{ color: "var(--app-input-text)" }}>
                          {L.email}
                        </p>
                      </div>
                      {user.email_verified !== undefined && (
                        <span
                          className={`badge rounded-pill ${
                            user.email_verified
                              ? "text-bg-success"
                              : "text-bg-warning"
                          }`}
                          style={{ fontSize: "0.75rem" }}
                        >
                          {user.email_verified ? L.verified : L.notVerified}
                        </span>
                      )}
                    </div>
                    <input
                      className="form-control form-control-sm border-0 shadow-sm"
                      style={{
                        backgroundColor: "#fff",
                        color: "#5f5f5fff",
                        padding: "0.375rem 0.75rem",
                      }}
                      type="email"
                      value={user.email || ""}
                      onChange={(e) =>
                        setUser((u) => ({ ...u, email: e.target.value }))
                      }
                    />
                    <div className="form-text mt-2">{L.emailUsed}</div>
                  </div>

                  <div className="bg-body-secondary rounded-4 p-3">
                    <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center mb-3">
                      <div>
                        <div className="text-secondary text-uppercase small fw-semibold">
                          <p style={{ color: "var(--app-input-text)" }}>
                            {L.passwordTitle}
                          </p>
                        </div>
                        <div className="text-muted small">
                          <p style={{ color: "var(--app-input-text)" }}>
                            {L.passwordDescription}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-12">
                        <label className="form-label text-secondary fw-semibold mb-1">
                          <p style={{ color: "var(--app-input-text)" }}>
                            {L.currentPassword}
                          </p>
                        </label>
                        <input
                          type="password"
                          className="form-control form-control-sm border-0 shadow-sm"
                          style={{
                            backgroundColor: "#fff",
                            color: "#5f5f5fff",
                            padding: "0.375rem 0.75rem",
                          }}
                          value={form.current}
                          onChange={(e) => onChange("current", e.target.value)}
                        />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label text-secondary fw-semibold mb-1">
                          <p style={{ color: "var(--app-input-text)" }}>
                            {L.newPassword}
                          </p>
                        </label>
                        <input
                          type="password"
                          className="form-control form-control-sm border-0 shadow-sm"
                          style={{
                            backgroundColor: "#fff",
                            color: "#5f5f5fff",
                            padding: "0.375rem 0.75rem",
                          }}
                          value={form.new}
                          onChange={(e) => onChange("new", e.target.value)}
                        />
                      </div>
                      <div className="col-12 col-md-6">
                        <label className="form-label text-secondary fw-semibold mb-1">
                          <p style={{ color: "var(--app-input-text)" }}>
                            {L.confirm}
                          </p>
                        </label>
                        <input
                          type="password"
                          className="form-control form-control-sm border-0 shadow-sm"
                          style={{
                            backgroundColor: "#fff",
                            color: "#5f5f5fff",
                            padding: "0.375rem 0.75rem",
                          }}
                          value={form.confirm}
                          onChange={(e) => onChange("confirm", e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="d-flex justify-content-end mt-4">
                    <button
                      disabled={saving}
                      className="btn btn-sm btn-primary px-3 shadow-sm"
                      onClick={onSave}
                    >
                      {saving ? "..." : L.save}
                    </button>
                  </div>
                </div>

                <div className="col-12 col-lg-5">
                  <div className="d-flex flex-column gap-3">
                    <div className="bg-white rounded-4 p-3 shadow-sm border border-light-subtle">
                      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                        <div>
                          <div className="text-secondary text-uppercase small fw-semibold">
                            {L.avatar}
                          </div>
                          <p className="text-muted small mb-0">
                            {L.avatarDescription}
                          </p>
                        </div>
                        <span className="badge text-bg-light text-secondary-emphasis">
                          Profile
                        </span>
                      </div>
                      <div className="d-flex flex-column align-items-center gap-3 mt-3">
                        {displayAvatar ? (
                          <img
                            alt="avatar"
                            src={displayAvatar}
                            className="shadow-sm"
                            style={{
                              width: 100,
                              height: 100,
                              borderRadius: "50%",
                              objectFit: "cover",
                              border: "3px solid #fff",
                              boxShadow: "0 20px 30px rgba(15, 23, 42, 0.15)",
                            }}
                          />
                        ) : (
                          <div
                            className="d-flex flex-column align-items-center justify-content-center text-muted"
                            style={{
                              width: 100,
                              height: 100,
                              borderRadius: "50%",
                              background:
                                "linear-gradient(135deg, #e0e7ff, #f1f5f9)",
                              border: "2px dashed #c7d2fe",
                            }}
                          >
                            <span className="fw-semibold">{L.avatar}</span>
                            <small className="small">{L.upload}</small>
                          </div>
                        )}
                        <div className="d-flex w-100 flex-column flex-sm-row gap-2">
                          <button
                            className="btn btn-sm btn-primary flex-fill shadow-sm"
                            disabled={!avatarFile}
                            onClick={onUploadAvatar}
                          >
                            {L.upload}
                          </button>
                          <button
                            className="btn btn-sm btn-outline-danger flex-fill shadow-sm"
                            onClick={() => {
                              setAvatarFile(null);
                              setAvatarPreview("");
                            }}
                          >
                            {L.remove}
                          </button>
                        </div>
                        <div className="w-100">
                          <label className="form-label text-secondary fw-semibold small mb-1">
                            {L.upload}
                          </label>
                          <input
                            type="file"
                            className="form-control form-control-sm"
                            accept="image/*"
                            onChange={(e) =>
                              onAvatarChange(e.target.files?.[0])
                            }
                          />
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-4 p-3 shadow-sm border border-light-subtle">
                      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                        <div>
                          <div className="text-secondary text-uppercase small fw-semibold">
                            {L.signatureTitle}
                          </div>
                          <p className="text-muted small mb-0">
                            {L.signatureDescription}
                          </p>
                        </div>
                        <span className="badge text-bg-primary-subtle text-primary">
                          Signature
                        </span>
                      </div>
                      <div
                        className="border rounded-4 bg-white p-3 mt-3 text-center"
                        style={{ borderStyle: "dashed", minHeight: 140 }}
                      >
                        {signatureData ? (
                          <img
                            src={signatureData}
                            alt="signature preview"
                            style={{
                              maxWidth: "100%",
                              maxHeight: 110,
                              objectFit: "contain",
                            }}
                          />
                        ) : (
                          <div className="text-muted small">
                            {L.signatureEmpty}
                          </div>
                        )}
                      </div>
                      <div className="text-muted small mt-2">
                        {L.signatureTips}
                      </div>
                      <div className="mt-3">
                        <label className="form-label text-secondary fw-semibold small">
                          {L.signatureUploadLabel}
                        </label>
                        <input
                          key={signatureInputKey}
                          type="file"
                          className="form-control form-control-sm"
                          accept="image/*"
                          onChange={(e) =>
                            handleSignatureUpload(e.target.files?.[0])
                          }
                        />
                      </div>
                      {signatureData && (
                        <div className="mt-3">
                          <div className="text-secondary small mb-2">
                            {L.signaturePreview}
                          </div>
                          <button
                            type="button"
                            className="btn btn-link text-danger p-0"
                            onClick={removeSignature}
                          >
                            {L.signatureRemove}
                          </button>
                        </div>
                      )}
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
