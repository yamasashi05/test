// App.jsx — React + Bootstrap mockup for "LINE Group Sender"
import React, { useMemo, useState, useEffect } from "react";

export default function App() {
  // ====== State ======
  const [connected, setConnected] = useState(true);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [backendUrl, setBackendUrl] = useState("https://api.linebot.com/v2/bot");
  const [message, setMessage] = useState("");
  const [avoidNotify, setAvoidNotify] = useState(true);
  const [attachTimestamp, setAttachTimestamp] = useState(false);

  const [groups, setGroups] = useState([
    { id: "C1234567890abcdef1234567890abcde", label: "ทีมพัฒนา", selected: false },
    { id: "C0987654321fedcba0987654321fedcba", label: "ฝ่ายขาย", selected: false },
  ]);

  // Modal: เพิ่มกลุ่ม
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newId, setNewId] = useState("");

  // Modal: ตั้งค่า (เฟือง)
  const [showSettings, setShowSettings] = useState(false);

  // (ไม่บังคับ) — จำค่าตั้งค่าไว้ใน localStorage เบา ๆ
  useEffect(() => {
    const saved = localStorage.getItem("line-group-sender-settings");
    if (saved) {
      try {
        const s = JSON.parse(saved);
        if (typeof s.token === "string") setToken(s.token);
        if (typeof s.backendUrl === "string") setBackendUrl(s.backendUrl);
      } catch {}
    }
  }, []);
  useEffect(() => {
    localStorage.setItem("line-group-sender-settings", JSON.stringify({ token, backendUrl }));
  }, [token, backendUrl]);

  const limit = 5000;
  const selectedCount = useMemo(() => groups.filter((g) => g.selected).length, [groups]);

  // ====== Handlers ======
  const toggleSelect = (idx) =>
    setGroups((prev) => prev.map((g, i) => (i === idx ? { ...g, selected: !g.selected } : g)));

  const removeGroup = (idx) => setGroups((prev) => prev.filter((_, i) => i !== idx));

  const selectAll = () => setGroups((prev) => prev.map((g) => ({ ...g, selected: true })));
  const clearAll = () => setGroups((prev) => prev.map((g) => ({ ...g, selected: false })));

  const sendToSelected = () => {
    if (!message.trim()) return window.alert("กรุณากรอกข้อความก่อน");
    if (!selectedCount) return window.alert("ยังไม่เลือกกลุ่ม");
    // Mock only
    window.alert(
      `ส่งไปยัง ${selectedCount} กลุ่ม\n(หลีกเลี่ยงแจ้งเตือน: ${avoidNotify ? "เปิด" : "ปิด"}, แนบเวลา: ${attachTimestamp ? "เปิด" : "ปิด"})`
    );
  };

  const sendToAll = () => {
    if (!message.trim()) return window.alert("กรุณากรอกข้อความก่อน");
    window.alert(`ส่งไปทุกกลุ่มทั้งหมด ${groups.length} กลุ่ม`);
  };

  // ====== Modal: Add Group ======
  const openAddModal = () => {
    setNewLabel("");
    setNewId("");
    setShowAddModal(true);
  };
  const closeAddModal = () => setShowAddModal(false);

  const confirmAddGroup = (e) => {
    e?.preventDefault?.();
    const label = newLabel.trim() || "ไม่ระบุ";
    const id = newId.trim();

    if (!id) return window.alert("กรุณากรอก Group ID");
    const dup = groups.some((g) => g.id === id);
    if (dup) return window.alert("มี Group ID นี้อยู่แล้ว");

    setGroups((prev) => [{ id, label, selected: true }, ...prev]);
    setShowAddModal(false);
  };

  // ====== UI ======
  return (
    <div className="bg-light min-vh-100">
      {/* Header */}
      <header className="border-bottom bg-white sticky-top" style={{ marginTop: "-56px" }}>
        <div className="container-fluid py-3 d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-3">
            <div
              className="bg-success bg-gradient rounded-3 d-inline-flex align-items-center justify-content-center"
              style={{ width: 36, height: 36 }}
            >
              <i className="bi bi-chat-dots text-white" />
            </div>
            <div>
              <div className="fw-semibold">LINE Group Sender</div>
              <div className="text-muted small">ส่งข้อความไปยังหลายกลุ่ม LINE พร้อมกัน</div>
            </div>
          </div>

          <div className="d-flex align-items-center gap-3">
            <div className="d-flex align-items-center gap-2 small">
              <span
                className={`badge rounded-pill ${connected ? "bg-success" : "bg-secondary"}`}
                aria-label={connected ? "Connected" : "Disconnected"}
              >
                <span className="me-1">●</span>
                {connected ? "Connected" : "Offline"}
              </span>
              <button className="btn btn-outline-secondary btn-sm" onClick={() => setConnected((v) => !v)}>
                <i className="bi bi-plug" />
              </button>
            </div>
            {/* ปุ่มเฟือง → เปิดโมดัลตั้งค่า */}
            <button
              className="btn btn-outline-secondary btn-sm"
              aria-label="Settings"
              onClick={() => setShowSettings(true)}
            >
              <i className="bi bi-gear" />
            </button>
          </div>
        </div>
      </header>

      {/* Body */}
      <main className="container-xxl py-5">
        <div className="row g-3">
          {/* Left: ส่งข้อความ */}
          <section className="col-12 col-lg-7">
            <div className="card shadow-sm h-100">
              <div className="card-header bg-white d-flex align-items-center justify-content-between">
                <div className="d-flex align-items-center gap-2">
                  <i className="bi bi-send" />
                  <span className="fw-semibold">ส่งข้อความ</span>
                </div>
                <div className="text-muted small">กลุ่มที่เลือก: {selectedCount}</div>
              </div>

              <div className="card-body">
                <div className="mb-2">
                  <label className="form-label">ข้อความที่ต้องการส่ง</label>
                  <textarea
                    className="form-control"
                    rows={9}
                    maxLength={limit}
                    placeholder="พิมพ์ข้อความที่ต้องการส่งไปยังกลุ่ม LINE..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                  <div className="text-end text-muted small">
                    {message.length}/{limit}
                  </div>
                </div>

                <div className="d-flex gap-4 mb-3">
                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="attachTimestamp"
                      checked={attachTimestamp}
                      onChange={(e) => setAttachTimestamp(e.target.checked)}
                    />
                    <label className="form-check-label" htmlFor="attachTimestamp">
                      แนบเวลาส่งข้อความ
                    </label>
                  </div>

                  <div className="form-check">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="avoidNotify"
                      checked={avoidNotify}
                      onChange={(e) => setAvoidNotify(e.target.checked)}
                    />
                    <label className="form-check-label" htmlFor="avoidNotify">
                      เลี่ยงแจ้งเตือน
                    </label>
                  </div>
                </div>

                <div className="d-flex gap-3">
                  <button className="btn btn-success" onClick={sendToSelected}>
                    <i className="bi bi-send me-2" /> ส่งไปกลุ่มที่เลือก
                  </button>
                  <button className="btn btn-dark" onClick={sendToAll}>
                    <span className="me-2 fw-bold">"ทุกกลุ่ม"</span> ส่งไปทุกกลุ่ม
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Right: ตั้งค่า + รายชื่อกลุ่ม */}
          <section className="col-12 col-lg-5">
            <div className="card shadow-sm">
              <div className="card-header bg-white d-flex align-items-center justify-content-between mb-2" style={{marginTop: "-0.3rem"}}>
                  <div className="fw-semibold">กลุ่ม LINE</div>
                  <div className="d-flex gap-2">
                    <button className="btn btn-sm btn-outline-primary" onClick={openAddModal}>
                      <i className="bi bi-plus-lg me-1" />
                      เพิ่มกลุ่ม
                    </button>
                    <button className="btn btn-sm btn-link text-decoration-none" onClick={selectAll}>
                      เลือกทั้งหมด
                    </button>
                  </div>
                </div>
              <div className="card-body">

                {/* รายการกลุ่ม */}
                <ul className="list-group mb-2">
                  {groups.map((g, idx) => (
                    <li
                      key={g.id}
                      className="list-group-item d-flex align-items-start justify-content-between"
                    >
                      <div className="form-check">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={g.selected}
                          onChange={() => toggleSelect(idx)}
                          id={`g-${idx}`}
                        />
                        <label className="form-check-label" htmlFor={`g-${idx}`}>
                          <div className="small text-break fw-semibold">{g.label}</div>
                          <div className="text-muted small">{g.id}</div>
                        </label>
                      </div>
                      <button
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => removeGroup(idx)}
                        title="ลบกลุ่มนี้"
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="d-flex gap-3 align-items-center">
                  <button className="btn btn-sm btn-outline-secondary" onClick={clearAll}>
                    ยกเลิกทั้งหมด
                  </button>
                  <span className="text-muted small">รวมทั้งหมด {groups.length} กลุ่ม</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* ===== Modal เพิ่มกลุ่ม ===== */}
      {showAddModal && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,0.5)" }}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={confirmAddGroup}>
                <div className="modal-header">
                  <h5 className="modal-title">
                    <i className="bi bi-people me-2" />
                    เพิ่มกลุ่ม LINE
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    onClick={closeAddModal}
                  />
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">ชื่อกลุ่ม (แสดงผลในรายการ)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="เช่น ทีมซัพพอร์ต"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                    />
                    <div className="form-text">เว้นว่างได้ ระบบจะแสดงเป็น “ไม่ระบุ”</div>
                  </div>
                  <div className="mb-1">
                    <label className="form-label">Group ID</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="เช่น C1234abcd..."
                      value={newId}
                      onChange={(e) => setNewId(e.target.value)}
                      required
                    />
                  </div>
                  <div className="text-muted small">
                    * ต้องเป็น Group ID ที่ได้จาก webhook / log ของคุณ
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={closeAddModal}>
                    ยกเลิก
                  </button>
                  <button type="submit" className="btn btn-primary">
                    <i className="bi bi-check2 me-1" />
                    บันทึก
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ===== Modal ตั้งค่า (เฟือง) — แก้ Token + Backend URL ===== */}
      {showSettings && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,0.5)" }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 id="settings-title" className="modal-title">
                  <i className="bi bi-gear me-2" />
                  ตั้งค่าระบบ
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setShowSettings(false)}
                />
              </div>

              <div className="modal-body">
                <div className="mb-3">
                  <label className="form-label">Channel Access Token</label>
                  <div className="input-group">
                    <input
                      type={showToken ? "text" : "password"}
                      className="form-control"
                      placeholder="ใส่ Channel Access Token"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                    />
                    <button
                      className="btn btn-outline-secondary"
                      onClick={() => setShowToken((v) => !v)}
                      title={showToken ? "ซ่อน" : "แสดง"}
                    >
                      <i className={`bi ${showToken ? "bi-eye-slash" : "bi-eye"}`} />
                    </button>
                  </div>
                </div>

                <div className="mb-1">
                  <label className="form-label">Backend URL</label>
                  <input
                    type="url"
                    className="form-control"
                    value={backendUrl}
                    onChange={(e) => setBackendUrl(e.target.value)}
                    placeholder="https://api.linebot.com/v2/bot"
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowSettings(false)}
                >
                  ปิด
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowSettings(false)}
                  title="ค่าถูกบันทึกอัตโนมัติ"
                >
                  <i className="bi bi-check2 me-1" />
                  เสร็จสิ้น
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
