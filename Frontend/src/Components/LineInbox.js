// Components/LineInbox.jsx
import React, { useState, useEffect, useCallback } from "react";
import api from "../api"; // ปรับ path ตามโครงสร้างจริงของโปรเจกต์

export default function InboxPanel({
  token,
  avatarCache,
  setAvatarCache,
  idType,
  bigList,
  setGroups,
  setUsers,
}) {
  const [loading, setLoading] = useState(false);
  const [inbox, setInbox] = useState([]);     // [{peerId, label, type, lastText, lastAt, unread, pictureUrl}]
  const [active, setActive] = useState(null); // peerId
  const [thread, setThread] = useState([]);   // [{id, dir:'in'|'out', text, at, status?:'sending'|'error'|'sent'}]
  const [reply, setReply] = useState("");
  const [poll, setPoll] = useState(true);
  const [sending, setSending] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState([]); // [{id, type, title?, body}]
  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const pushToast = useCallback(
    (type, body, title = null, timeout = 5500) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, type, title, body }]);
      if (timeout) {
        setTimeout(() => removeToast(id), timeout);
      }
    },
    [removeToast]
  );

  // --- API: inbox ---
  const fetchInbox = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/linegroup/inbox", {
        params: unreadOnly ? { unreadOnly: 1 } : {},
      });
      const items = Array.isArray(data?.items) ? data.items : [];
      setInbox(items);

      // เติมเข้า bigList ถ้ายังไม่มี (sync ชื่อ/รูป)
      const ids = new Set(bigList.map((x) => x.id));
      const toAddGroups = [], toAddUsers = [];
      const newAvatar = {};
      for (const it of items) {
        if (!ids.has(it.peerId)) {
          const t = it.type || idType(it.peerId);
          const row = { id: it.peerId, label: it.label || "ไม่ระบุ", selected: false };
          if (t === "group") toAddGroups.push(row);
          else if (t === "user") toAddUsers.push(row);
        }
        if (it.pictureUrl && !(avatarCache?.[it.peerId]?.url)) {
          newAvatar[it.peerId] = { url: it.pictureUrl, name: it.label || "", t: Date.now() };
        }
      }
      if (toAddGroups.length) setGroups((prev) => [...toAddGroups, ...prev]);
      if (toAddUsers.length) setUsers((prev) => [...toAddUsers, ...prev]);
      if (Object.keys(newAvatar).length) setAvatarCache((prev) => ({ ...prev, ...newAvatar }));

      // auto-select รายการแรกถ้ายังไม่เลือก หรือถ้ารายการปัจจุบันถูกกรองออก
      const stillExists = items.some((x) => x.peerId === active);
      if (!active && items[0]?.peerId) setActive(items[0].peerId);
      else if (active && !stillExists) setActive(items[0]?.peerId || null);
    } catch (e) {
      console.error("inbox error", e);
      pushToast("danger", e?.message || String(e), "โหลดกล่องข้อความไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [bigList, idType, setGroups, setUsers, setAvatarCache, avatarCache, active, unreadOnly, pushToast]);

  const fetchThread = useCallback(
    async (peerId) => {
      if (!peerId) return;
      try {
        const { data } = await api.get("/linegroup/thread", { params: { peerId } });
        const rows = Array.isArray(data?.items) ? data.items : [];
        setThread(rows.sort((a, b) => (a.at || 0) - (b.at || 0)));
      } catch (e) {
        console.error("thread error", e);
        pushToast("danger", e?.message || String(e), "โหลดบทสนทนาไม่สำเร็จ");
      }
    },
    [pushToast]
  );

  // โหลดครั้งแรก + โพลลิ่ง
  useEffect(() => { fetchInbox(); }, [fetchInbox]);
  useEffect(() => {
    if (!poll) return;
    const t = setInterval(fetchInbox, 10000);
    return () => clearInterval(t);
  }, [poll, fetchInbox]);

  // โหลดเธรดเมื่อ active เปลี่ยน + mark read
  useEffect(() => {
    if (active) {
      fetchThread(active);
      // mark read ทั้งหมดของ peer นี้
      api.patch("/linegroup/mark-read", { peerId: active }).then(fetchInbox).catch(() => {});
    }
  }, [active, fetchThread, fetchInbox]);

  const sendReply = useCallback(async () => {
    const text = (reply || "").trim();
    if (!text || !active || sending) return;

    // เพิ่ม bubble สถานะ "กำลังส่ง"
    const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    setThread((prev) => [
      ...prev,
      { id: localId, dir: "out", text, at: now, status: "sending" },
    ]);
    setReply("");
    setSending(true);

    try {
      const { data } = await api.post(
        "/linegroup/reply",
        { peerId: active, text },
        { headers: { "x-access-token": (token || "").trim() } }
      );

      if (data?.ok) {
        // อัปเดต bubble เป็น "sent"
        setThread((prev) =>
          prev.map((m) => (m.id === localId ? { ...m, status: "sent", at: Date.now() } : m))
        );
        fetchInbox(); // อัปเดต last+unread
        pushToast("success", "ส่งข้อความสำเร็จ");
      } else {
        // สถานะ error + แสดง toast สวย ๆ
        setThread((prev) =>
          prev.map((m) => (m.id === localId ? { ...m, status: "error" } : m))
        );
        pushToast("danger", data?.error || `ส่งไม่สำเร็จ`, "ส่งไม่สำเร็จ");
      }
    } catch (e) {
      setThread((prev) =>
        prev.map((m) => (m.id === localId ? { ...m, status: "error" } : m))
      );
      pushToast("danger", e?.message || String(e), "ส่งไม่สำเร็จ");
    } finally {
      setSending(false);
    }
  }, [reply, active, token, fetchInbox, sending, pushToast]);

  // ลองส่งซ้ำกรณี bubble สถานะ error
  const retrySend = useCallback(
    async (msg) => {
      if (!msg?.text || !active) return;
      setThread((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: "sending" } : m))
      );
      try {
        const { data } = await api.post(
          "/linegroup/reply",
          { peerId: active, text: msg.text },
          { headers: { "x-access-token": (token || "").trim() } }
        );
        if (data?.ok) {
          setThread((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, status: "sent", at: Date.now() } : m))
          );
          fetchInbox();
          pushToast("success", "ส่งข้อความสำเร็จ");
        } else {
          setThread((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, status: "error" } : m))
          );
          pushToast("danger", data?.error || `ส่งไม่สำเร็จ`, "ส่งไม่สำเร็จ");
        }
      } catch (e) {
        setThread((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, status: "error" } : m))
        );
        pushToast("danger", e?.message || String(e), "ส่งไม่สำเร็จ");
      }
    },
    [active, token, fetchInbox, pushToast]
  );

  const markActiveAsRead = useCallback(async () => {
    if (!active) return;
    try {
      await api.patch("/linegroup/mark-read", { peerId: active });
      await fetchInbox();
      pushToast("info", "ทำเครื่องหมายว่าอ่านแล้ว");
    } catch (e) {
      pushToast("danger", e?.message || String(e), "ทำเครื่องหมายว่าอ่านไม่สำเร็จ");
    }
  }, [active, fetchInbox, pushToast]);

  const deleteActivePeer = useCallback(async () => {
    if (!active) return;
    const peerId = active;
    const confirmMsg = `ยืนยันลบคู่สนทนา\n${peerId}\n(ข้อมูลข้อความทั้งหมดของคู่นี้จะถูกลบ)`;
    if (!window.confirm(confirmMsg)) return;

    try {
      await api.delete(`/linegroup/peers/${encodeURIComponent(peerId)}`);
      // ลบออกจาก state ต่าง ๆ
      setInbox((prev) => prev.filter((x) => x.peerId !== peerId));
      setGroups((prev) => prev.filter((g) => g.id !== peerId));
      setUsers((prev) => prev.filter((u) => u.id !== peerId));
      setAvatarCache((prev) => {
        const next = { ...prev };
        delete next[peerId];
        return next;
      });
      setThread([]);
      setActive(null);
      pushToast("success", "ลบคู่สนทนาแล้ว");
    } catch (e) {
      pushToast("danger", e?.message || String(e), "ลบคู่สนทนาไม่สำเร็จ");
    }
  }, [active, setGroups, setUsers, setAvatarCache, pushToast]);

  const fmt = (t) =>
    t
      ? new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short" }).format(new Date(t))
      : "—";

  const toastIcon = {
    success: "bi-check-circle-fill",
    danger: "bi-exclamation-octagon-fill",
    warning: "bi-exclamation-triangle-fill",
    info: "bi-info-circle-fill",
  };

  return (
    <>
      {/* Toast Stack */}
      <div
        className="toast-container position-fixed top-0 end-0 p-3"
        style={{ zIndex: 1080 }}
        aria-live="polite"
        aria-atomic="true"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast show text-bg-${t.type} shadow`}
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
          >
            <div className="d-flex align-items-start">
              <div className="toast-body">
                <div className="d-flex align-items-center gap-2">
                  <i className={`bi ${toastIcon[t.type] || "bi-bell-fill"}`} />
                  <div>
                    {t.title ? <div className="fw-semibold">{t.title}</div> : null}
                    <div className="small">{t.body}</div>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn-close btn-close-white me-2 m-auto"
                onClick={() => removeToast(t.id)}
                aria-label="Close"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="card shadow-sm">
        <div className="card-header bg-white d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-inbox" />
            <span className="fw-semibold">กล่องข้อความ</span>
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <div className="form-check form-switch me-2">
              <input
                className="form-check-input"
                type="checkbox"
                id="pollingToggle"
                checked={poll}
                onChange={(e) => setPoll(e.target.checked)}
                title="เปิด/ปิดรีเฟรชอัตโนมัติทุก 10 วินาที"
              />
              <label className="form-check-label small" htmlFor="pollingToggle">
                โพลลิ่ง
              </label>
            </div>

            <div className="form-check me-2">
              <input
                className="form-check-input"
                type="checkbox"
                id="unreadOnlyToggle"
                checked={unreadOnly}
                onChange={(e) => { setUnreadOnly(e.target.checked); }}
                title="แสดงเฉพาะบทสนทนาที่ยังไม่ได้อ่าน"
              />
              <label className="form-check-label small" htmlFor="unreadOnlyToggle">
                เฉพาะที่ยังไม่ได้อ่าน
              </label>
            </div>

            <button
              className="btn btn-sm btn-outline-secondary"
              onClick={() => {
                fetchInbox();
                pushToast("info", "อัปเดตรายการล่าสุดแล้ว", "รีเฟรช");
              }}
              disabled={loading}
            >
              <i className="bi bi-arrow-repeat me-1" /> รีเฟรช
            </button>
          </div>
        </div>

        <div className="card-body">
          <div className="row g-3">
            {/* ซ้าย: รายชื่อบทสนทนา */}
            <div className="col-12 col-lg-4">
              <div className="list-group" style={{ maxHeight: 480, overflow: "auto" }}>
                {inbox.length === 0 && (
                  <div className="text-muted small p-2">ยังไม่มีข้อความเข้า</div>
                )}
                {inbox.map((it) => {
                  const selected = active === it.peerId;
                  const ava = avatarCache?.[it.peerId]?.url || it.pictureUrl;
                  return (
                    <button
                      key={it.peerId}
                      className={`list-group-item list-group-item-action d-flex align-items-center gap-2 ${selected ? "active" : ""}`}
                      onClick={() => setActive(it.peerId)}
                    >
                      {ava ? (
                        <img
                          src={ava}
                          alt=""
                          width={28}
                          height={28}
                          className="rounded-circle object-fit-cover"
                        />
                      ) : (
                        <div
                          className="rounded-circle d-inline-flex align-items-center justify-content-center"
                          style={{ width: 28, height: 28, background: "rgba(0,0,0,.08)" }}
                        >
                          <i className={`bi ${it.type === "group" ? "bi-people" : "bi-person"}`} />
                        </div>
                      )}
                      <div className="text-start" style={{ flex: 1, minWidth: 0 }}>
                        <div className="fw-semibold text-truncate">
                          {it.label || "ไม่ระบุ"}
                        </div>
                        <div className={`small ${selected ? "text-white-50" : "text-muted"}`}>
                          {it.lastText || "—"}
                        </div>
                      </div>
                      <div className={`small ${selected ? "text-white-50" : "text-muted"}`}>
                        {fmt(it.lastAt)}
                      </div>
                      {it.unread ? (
                        <span className="badge rounded-pill bg-danger ms-2">
                          {it.unread}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ขวา: ไทม์ไลน์ + กล่องตอบ */}
            <div className="col-12 col-lg-8">
              {active ? (
                <>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <div className="small text-muted">
                      กำลังสนทนากับ: <span className="fw-semibold">{inbox.find(x => x.peerId === active)?.label || active}</span>
                    </div>
                    <div className="d-flex gap-2">
                      <button className="btn btn-sm btn-outline-secondary" onClick={markActiveAsRead}>
                        <i className="bi bi-envelope-open me-1" /> ทำเครื่องหมายว่าอ่านแล้ว
                      </button>
                      <button className="btn btn-sm btn-outline-danger" onClick={deleteActivePeer}>
                        <i className="bi bi-trash me-1" /> ลบคู่สนทนา
                      </button>
                    </div>
                  </div>

                  <div
                    className="border rounded p-2"
                    style={{ height: 420, overflow: "auto", background: "#fafafa" }}
                  >
                    {thread.length === 0 && (
                      <div className="text-muted small">ยังไม่มีข้อความในบทสนทนานี้</div>
                    )}
                    {thread.map((m) => {
                      const isOut = m.dir === "out";
                      const bubbleBase = "p-2 rounded " + (isOut ? "bg-success text-white" : "bg-white border");
                      const bubbleClass = m.status === "error" ? bubbleBase + " border border-danger" : bubbleBase;
                      return (
                        <div key={m.id} className={`d-flex ${isOut ? "justify-content-end" : ""} mb-2`}>
                          <div className={bubbleClass} style={{ maxWidth: "75%" }}>
                            <div className="small" style={{ whiteSpace: "pre-wrap" }}>
                              {m.text || "—"}
                            </div>

                            {/* สถานะเพิ่มเติมสำหรับข้อความที่ส่งออก */}
                            {isOut && (
                              <div className="d-flex align-items-center gap-2 mt-1">
                                <div className={`small ${isOut ? "text-white-50" : "text-muted"}`}>
                                  {fmt(m.at)}
                                </div>
                                {m.status === "sending" && (
                                  <span className="small d-inline-flex align-items-center gap-1">
                                    <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                                    <span className={isOut ? "text-white-75" : "text-muted"}>
                                      กำลังส่ง…
                                    </span>
                                  </span>
                                )}
                                {m.status === "error" && (
                                  <span className="small d-inline-flex align-items-center gap-2">
                                    <span className="badge text-bg-danger">ส่งไม่สำเร็จ</span>
                                    <button
                                      type="button"
                                      className={`btn btn-sm ${isOut ? "btn-light" : "btn-outline-danger"}`}
                                      onClick={() => retrySend(m)}
                                    >
                                      <i className="bi bi-arrow-repeat me-1" />
                                      ลองอีกครั้ง
                                    </button>
                                  </span>
                                )}
                              </div>
                            )}
                            {!isOut && <div className="small text-muted mt-1">{fmt(m.at)}</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-2 d-flex gap-2">
                    <input
                      className="form-control"
                      placeholder="พิมพ์ข้อความตอบกลับ…"
                      value={reply}
                      onChange={(e) => setReply(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          sendReply();
                        }
                      }}
                      disabled={sending}
                    />
                    <button className="btn btn-primary" onClick={sendReply} disabled={sending}>
                      {sending ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                          กำลังส่ง…
                        </>
                      ) : (
                        <>
                          <i className="bi bi-cursor-fill me-1" /> ส่ง
                        </>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-muted small">
                  เลือกบทสนทนาทางฝั่งซ้ายเพื่อดูข้อความค่ะ
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
