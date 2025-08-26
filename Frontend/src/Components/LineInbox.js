// components/InboxPanel.jsx
import React, { useState, useEffect, useCallback, useMemo } from "react";

export default function InboxPanel({
  token,
  backendBase,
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

  // Toasts: สวยกว่า alert และปิดเองอัตโนมัติ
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

  const api = useMemo(() => {
    if (!backendBase) return null;
    return {
      inbox: new URL("/api/inbox", backendBase).toString(),
      thread: (peerId) => {
        const u = new URL("/api/thread", backendBase);
        u.searchParams.set("peerId", peerId);
        return u.toString();
      },
      reply: new URL("/api/reply", backendBase).toString(),
    };
  }, [backendBase]);

  const fetchInbox = useCallback(async () => {
    if (!api || !token) return;
    setLoading(true);
    try {
      const r = await fetch(api.inbox, { headers: { "x-access-token": token } });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        throw new Error(j?.error || `HTTP ${r.status}`);
      }
      const j = await r.json();
      const items = Array.isArray(j.items) ? j.items : [];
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

      // auto-select รายการแรกถ้ายังไม่เลือก
      if (!active && items[0]?.peerId) setActive(items[0].peerId);
    } catch (e) {
      console.error("inbox error", e);
      pushToast("danger", e?.message || String(e), "โหลดกล่องข้อความไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [api, token, bigList, idType, setGroups, setUsers, setAvatarCache, avatarCache, active, pushToast]);

  const fetchThread = useCallback(
    async (peerId) => {
      if (!api || !token || !peerId) return;
      try {
        const r = await fetch(api.thread(peerId), {
          headers: { "x-access-token": token },
        });
        if (!r.ok) {
          const j = await r.json().catch(() => ({}));
          throw new Error(j?.error || `HTTP ${r.status}`);
        }
        const j = await r.json();
        const rows = Array.isArray(j.items) ? j.items : [];
        setThread(rows.sort((a, b) => (a.at || 0) - (b.at || 0)));
      } catch (e) {
        console.error("thread error", e);
        pushToast("danger", e?.message || String(e), "โหลดบทสนทนาไม่สำเร็จ");
      }
    },
    [api, token, pushToast]
  );

  // โหลดครั้งแรก + โพลลิ่ง
  useEffect(() => { fetchInbox(); }, [fetchInbox]);
  useEffect(() => {
    if (!poll) return;
    const t = setInterval(fetchInbox, 10000);
    return () => clearInterval(t);
  }, [poll, fetchInbox]);

  // โหลดเธรดเมื่อ active เปลี่ยน
  useEffect(() => {
    if (active) fetchThread(active);
  }, [active, fetchThread]);

  const sendReply = useCallback(async () => {
    const text = (reply || "").trim();
    if (!text || !active || !api || !token || sending) return;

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
      const r = await fetch(api.reply, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-access-token": token,
        },
        body: JSON.stringify({ peerId: active, text }),
      });
      const j = await r.json().catch(() => ({}));

      if (r.ok) {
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
        pushToast("danger", j?.error || `รหัสสถานะ: ${r.status}`, "ส่งไม่สำเร็จ");
      }
    } catch (e) {
      setThread((prev) =>
        prev.map((m) => (m.id === localId ? { ...m, status: "error" } : m))
      );
      pushToast("danger", e?.message || String(e), "ส่งไม่สำเร็จ");
    } finally {
      setSending(false);
    }
  }, [reply, active, api, token, fetchInbox, sending, pushToast]);

  // ลองส่งซ้ำกรณี bubble สถานะ error
  const retrySend = useCallback(
    async (msg) => {
      if (!msg?.text || !active || !api || !token) return;
      setThread((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: "sending" } : m))
      );
      try {
        const r = await fetch(api.reply, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-access-token": token,
          },
          body: JSON.stringify({ peerId: active, text: msg.text }),
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok) {
          setThread((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, status: "sent", at: Date.now() } : m))
          );
          fetchInbox();
          pushToast("success", "ส่งข้อความสำเร็จ");
        } else {
          setThread((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, status: "error" } : m))
          );
          pushToast("danger", j?.error || `รหัสสถานะ: ${r.status}`, "ส่งไม่สำเร็จ");
        }
      } catch (e) {
        setThread((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, status: "error" } : m))
        );
        pushToast("danger", e?.message || String(e), "ส่งไม่สำเร็จ");
      }
    },
    [active, api, token, fetchInbox, pushToast]
  );

  const fmt = (t) =>
    t
      ? new Intl.DateTimeFormat("th-TH", {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(t))
      : "—";

  const toastIcon = {
    success: "bi-check-circle-fill",
    danger: "bi-exclamation-octagon-fill",
    warning: "bi-exclamation-triangle-fill",
    info: "bi-info-circle-fill",
  };

  return (
    <>
      {/* Toast Stack (สวย ๆ มุมขวาบน) */}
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
          <div className="d-flex align-items-center gap-2">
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
                  const ava = avatarCache?.[it.peerId]?.url;
                  return (
                    <button
                      key={it.peerId}
                      className={`list-group-item list-group-item-action d-flex align-items-center gap-2 ${
                        selected ? "active" : ""
                      }`}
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
                          <i
                            className={`bi ${
                              it.type === "group" ? "bi-people" : "bi-person"
                            }`}
                          />
                        </div>
                      )}
                      <div className="text-start" style={{ flex: 1, minWidth: 0 }}>
                        <div className="fw-semibold text-truncate">
                          {it.label || "ไม่ระบุ"}
                        </div>
                        <div
                          className={`small ${selected ? "text-white-50" : "text-muted"}`}
                        >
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
                  <div
                    className="border rounded p-2"
                    style={{ height: 420, overflow: "auto", background: "#fafafa" }}
                  >
                    {thread.length === 0 && (
                      <div className="text-muted small">ยังไม่มีข้อความในบทสนทนานี้</div>
                    )}
                    {thread.map((m) => {
                      const isOut = m.dir === "out";
                      const bubbleBase =
                        "p-2 rounded " + (isOut ? "bg-success text-white" : "bg-white border");
                      const bubbleClass =
                        m.status === "error"
                          ? bubbleBase + " border border-danger"
                          : bubbleBase;
                      return (
                        <div
                          key={m.id}
                          className={`d-flex ${isOut ? "justify-content-end" : ""} mb-2`}
                        >
                          <div className={bubbleClass} style={{ maxWidth: "75%" }}>
                            <div className="small" style={{ whiteSpace: "pre-wrap" }}>
                              {m.text || "—"}
                            </div>

                            {/* สถานะเพิ่มเติมสำหรับข้อความที่ส่งออก */}
                            {isOut && (
                              <div className="d-flex align-items-center gap-2 mt-1">
                                <div
                                  className={`small ${
                                    isOut ? "text-white-50" : "text-muted"
                                  }`}
                                >
                                  {fmt(m.at)}
                                </div>
                                {m.status === "sending" && (
                                  <span className="small d-inline-flex align-items-center gap-1">
                                    <span
                                      className="spinner-border spinner-border-sm"
                                      role="status"
                                      aria-hidden="true"
                                    />
                                    <span className={isOut ? "text-white-75" : "text-muted"}>
                                      กำลังส่ง…
                                    </span>
                                  </span>
                                )}
                                {m.status === "error" && (
                                  <span className="small d-inline-flex align-items-center gap-2">
                                    <span className="badge text-bg-danger">
                                      ส่งไม่สำเร็จ
                                    </span>
                                    <button
                                      type="button"
                                      className={`btn btn-sm ${
                                        isOut ? "btn-light" : "btn-outline-danger"
                                      }`}
                                      onClick={() => retrySend(m)}
                                    >
                                      <i className="bi bi-arrow-repeat me-1" />
                                      ลองอีกครั้ง
                                    </button>
                                  </span>
                                )}
                              </div>
                            )}
                            {!isOut && (
                              <div className="small text-muted mt-1">{fmt(m.at)}</div>
                            )}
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
                          <span
                            className="spinner-border spinner-border-sm me-2"
                            role="status"
                            aria-hidden="true"
                          />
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
