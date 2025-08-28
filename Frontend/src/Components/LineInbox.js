// Components/LineInbox.jsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { io } from "socket.io-client";
import api from "../api"; // ปรับ path ตามโครงสร้างจริงของโปรเจกต์

export default function InboxPanel({
  token,                 // คง prop ไว้เพื่อความเข้ากันได้ (ไม่ได้ใช้งานแล้ว ถ้า backend อ่าน token จาก .env)
  avatarCache,
  setAvatarCache,
  idType,
  bigList,
  setGroups,
  setUsers,
}) {
  // ===== Base URLs =====
  // api.defaults.baseURL = `${API_BASE}/api` -> ดึงรากเซิร์ฟเวอร์ไว้เรียกไฟล์/Socket
  const API_ROOT = useMemo(() => {
    const b = api?.defaults?.baseURL || "";
    return b.replace(/\/api\/?$/i, "");
  }, []);
  const SOCKET_URL = API_ROOT; // ใช้ host เดียวกับ backend

  // ===== States =====
  const [loading, setLoading] = useState(false);
  const [inbox, setInbox] = useState([]);     // [{peerId, label, type, lastText, lastAt, unread, pictureUrl}]
  const [active, setActive] = useState(null); // peerId
  const [thread, setThread] = useState([]);   // [{id, dir:'in'|'out', text, at, status?, attachments?}]
  const [reply, setReply] = useState("");
  const [replyFiles, setReplyFiles] = useState([]); // [{id,name,type,size,dataUrl,kind}]
  const [poll, setPoll] = useState(true);
  const [sending, setSending] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);

  // Image viewer (lightbox)
  const [viewerUrl, setViewerUrl] = useState("");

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

  // ===== Helpers =====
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

  const threadBoxRef = useRef(null);
  const scrollToBottom = useCallback(() => {
    const el = threadBoxRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => { scrollToBottom(); }, [thread, scrollToBottom]);

  const bigMap = useMemo(() => new Map(bigList.map((x) => [x.id, x])), [bigList]);

  // ===== API: inbox =====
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

  // ดึงเธรด + map ไฟล์แนบจาก message_type/file_path
  const fetchThread = useCallback(
    async (peerId) => {
      if (!peerId) return;
      try {
        const { data } = await api.get("/linegroup/thread", { params: { peerId } });
        const rows = Array.isArray(data?.items) ? data.items : [];
        const mapped = rows
          .map((r) => {
            const base = {
              id: r.id ?? `${r.direction || r.dir}-${r.timestamp || r.at || Math.random()}`,
              dir: r.direction || r.dir || "in",
              text: r.text || "",
              at: r.timestamp ? new Date(r.timestamp).getTime() : (r.at || Date.now()),
            };
            // แนบไฟล์จาก file_path
            const atts = [];
            const filePath = r.file_path || r.filePath;
            const mtype = r.message_type || r.messageType;
            if (filePath) {
              const url = `${API_ROOT}${filePath}`;
              if (mtype === "image") atts.push({ kind: "image", url, name: filePath.split("/").pop() });
              else if (mtype === "audio") atts.push({ kind: "audio", url, name: filePath.split("/").pop() });
              else atts.push({ kind: "file", url, name: filePath.split("/").pop() });
            }
            return { ...base, attachments: atts };
          })
          .sort((a, b) => (a.at || 0) - (b.at || 0));
        setThread(mapped);
        // เลื่อนล่าง
        setTimeout(scrollToBottom, 0);
      } catch (e) {
        console.error("thread error", e);
        pushToast("danger", e?.message || String(e), "โหลดบทสนทนาไม่สำเร็จ");
      }
    },
    [API_ROOT, scrollToBottom, pushToast]
  );

  // โหลดครั้งแรก + โพลลิ่งเสริม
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

  // ===== Realtime via Socket.IO =====
  useEffect(() => {
    const s = io(SOCKET_URL, {
      transports: ["websocket"],
      withCredentials: true,
    });

    s.on("connect", () => {
      pushToast("info", "เชื่อมต่อเรียลไทม์แล้ว");
    });
    s.on("connect_error", (err) => {
      pushToast("warning", "เชื่อมต่อเรียลไทม์ไม่สำเร็จ จะใช้โพลลิ่งแทน");
      console.warn("socket connect_error:", err?.message || err);
    });

    // รูปแบบ payload (จากตัวอย่าง backend): {
    //   id, user_id, text, file_path, message_type, direction, timestamp
    // }
    s.on("new_message", (ev) => {
      try {
        const peerId = ev.user_id || ev.group_id || ev.room_id;
        if (!peerId) return;

        // อัปเดต inbox: lastText, lastAt, unread++
        setInbox((prev) => {
          const list = [...prev];
          const idx = list.findIndex((x) => x.peerId === peerId);
          const lastAt = ev.timestamp ? new Date(ev.timestamp).getTime() : Date.now();
          const lastText =
            ev.message_type === "image"
              ? "[รูปภาพ]"
              : ev.message_type === "audio"
              ? "[เสียง]"
              : ev.message_type && ev.message_type !== "text"
              ? `[${ev.message_type}]`
              : ev.text || "";

          if (idx >= 0) {
            const cur = list[idx];
            list[idx] = {
              ...cur,
              lastText,
              lastAt,
              unread: active === peerId ? 0 : (Number(cur.unread) || 0) + 1,
            };
          } else {
            list.unshift({
              peerId,
              label: bigMap.get(peerId)?.label || "ไม่ระบุ",
              type: idType(peerId),
              lastText,
              lastAt,
              unread: active === peerId ? 0 : 1,
              pictureUrl: avatarCache?.[peerId]?.url || "",
            });
          }
          // เรียงใหม่: ล่าสุดไว้บน
          return list.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
        });

        // ถ้าหน้ากำลังเปิดบทสนทนานี้อยู่ → เติมเข้า thread
        if (active && peerId === active) {
          const at = ev.timestamp ? new Date(ev.timestamp).getTime() : Date.now();
          const atts = [];
          if (ev.file_path) {
            const url = `${API_ROOT}${ev.file_path}`;
            if (ev.message_type === "image") atts.push({ kind: "image", url, name: ev.file_path.split("/").pop() });
            else if (ev.message_type === "audio") atts.push({ kind: "audio", url, name: ev.file_path.split("/").pop() });
            else atts.push({ kind: "file", url, name: ev.file_path.split("/").pop() });
          }
          setThread((prev) => [
            ...prev,
            {
              id: ev.id || `rt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              dir: ev.direction || "in",
              text: ev.text || "",
              at,
              attachments: atts,
            },
          ]);
          // mark-read ให้ทันที
          api.patch("/linegroup/mark-read", { peerId: active }).catch(() => {});
          setTimeout(scrollToBottom, 0);
        }
      } catch (e) {
        console.warn("new_message handler error:", e);
      }
    });

    return () => {
      try { s.close(); } catch {}
    };
  }, [SOCKET_URL, active, API_ROOT, avatarCache, bigMap, idType, scrollToBottom, pushToast]);

  // ====== Reply with attachments ======
  const fileInputRef = useRef(null);
  const MAX_FILES = 10;
  const MAX_SIZE = 20 * 1024 * 1024; // 20MB/ไฟล์

  const kindOf = (type = "") =>
    type.startsWith("image/") ? "image" : type.startsWith("audio/") ? "audio" : "file";

  const addFiles = useCallback((fileList) => {
    const arr = Array.from(fileList || []);
    if (!arr.length) return;
    setReplyFiles((prev) => {
      let next = [...prev];
      for (const f of arr) {
        if (next.length >= MAX_FILES) {
          pushToast("warning", `แนบได้สูงสุด ${MAX_FILES} ไฟล์ต่อครั้ง`);
          break;
        }
        if (f.size > MAX_SIZE) {
          pushToast("warning", `"${f.name}" ใหญ่เกิน ${Math.round(MAX_SIZE / (1024 * 1024))}MB`);
          continue;
        }
        const id = Math.random().toString(36).slice(2);
        const reader = new FileReader();
        reader.onload = () => {
          setReplyFiles((p) => {
            if (p.some((x) => x.id === id)) return p;
            return [
              ...p,
              {
                id,
                name: f.name,
                type: f.type,
                size: f.size,
                dataUrl: reader.result,
                kind: kindOf(f.type),
              },
            ];
          });
        };
        reader.readAsDataURL(f);
      }
      return next;
    });
  }, [pushToast]);

  const removeReplyFile = useCallback((id) => {
    setReplyFiles((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const clearReplyArea = useCallback(() => {
    setReply("");
    setReplyFiles([]);
  }, []);

  // ส่งข้อความ/ไฟล์ (ใช้ /linegroup/reply และรองรับ attachments; ถ้า backend ยังไม่รองรับให้ดัดแปลงเป็น /linegroup/push ตามต้องการ)
  const sendReply = useCallback(async () => {
    const text = (reply || "").trim();
    const hasFiles = replyFiles.length > 0;
    if ((!text && !hasFiles) || !active || sending) return;

    // เพิ่ม bubble สถานะ "กำลังส่ง" + แนบไฟล์แบบ preview
    const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const localAttachments = replyFiles.map((f) => ({
      kind: f.kind,
      url: f.kind === "image" ? f.dataUrl : undefined, // แสดงรูปจาก dataUrl ระหว่างรออัปโหลด
      name: f.name,
      preview: true,
    }));

    setThread((prev) => [
      ...prev,
      { id: localId, dir: "out", text, at: now, status: "sending", attachments: localAttachments },
    ]);
    setReply("");
    setReplyFiles([]);
    setSending(true);

    try {
      const payload = {
        peerId: active,
        text,
        attachments: replyFiles.map((f) => ({
          kind: f.kind,
          name: f.name,
          type: f.type,
          dataUrl: f.dataUrl, // base64 dataURL
        })),
      };

      const { data } = await api.post("/linegroup/reply", payload /*, { headers: { "x-access-token": (token || "").trim() } }*/);

      if (data?.ok) {
        // อัปเดต bubble เป็น "sent"
        setThread((prev) =>
          prev.map((m) =>
            m.id === localId ? { ...m, status: "sent", at: Date.now() } : m
          )
        );
        fetchInbox(); // อัปเดต last+unread
        pushToast("success", "ส่งข้อความสำเร็จ");
      } else {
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
  }, [reply, replyFiles, active, /*token,*/ fetchInbox, sending, pushToast]);

  // ลองส่งซ้ำกรณี bubble สถานะ error
  const retrySend = useCallback(
    async (msg) => {
      if (!msg || !active) return;
      setThread((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: "sending" } : m))
      );
      try {
        const payload = {
          peerId: active,
          text: msg.text || "",
          attachments: (msg.attachments || []).map((a) => ({
            kind: a.kind,
            name: a.name || "file",
            // ถ้ามี url preview (dataUrl) ก็ส่งได้ แต่ถ้าเป็นลิงก์ไฟล์จริงจาก server อาจไม่จำเป็น
            dataUrl: a.preview ? a.url : undefined,
          })),
        };
        const { data } = await api.post("/linegroup/reply", payload /*, { headers: { "x-access-token": (token || "").trim() } }*/);
        if (data?.ok) {
          setThread((prev) =>
            prev.map((m) =>
              m.id === msg.id ? { ...m, status: "sent", at: Date.now() } : m
            )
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
    [active, /*token,*/ fetchInbox, pushToast]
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

  // ===== UI =====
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
                onChange={(e) => {
                  setUnreadOnly(e.target.checked);
                  // รีเฟรชรายการทันทีเมื่อเปลี่ยน filter
                  setTimeout(fetchInbox, 0);
                }}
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
                if (active) fetchThread(active);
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
                      กำลังสนทนากับ:{" "}
                      <span className="fw-semibold">
                        {inbox.find((x) => x.peerId === active)?.label || active}
                      </span>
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
                    ref={threadBoxRef}
                    className="border rounded p-2"
                    style={{ height: 420, overflow: "auto", background: "#fafafa" }}
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
                    }}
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
                            {/* ข้อความ */}
                            {m.text ? (
                              <div className="small" style={{ whiteSpace: "pre-wrap" }}>
                                {m.text}
                              </div>
                            ) : null}

                            {/* ไฟล์แนบ */}
                            {Array.isArray(m.attachments) && m.attachments.length > 0 && (
                              <div className="mt-2 d-flex flex-wrap gap-2">
                                {m.attachments.map((a, idx) => {
                                  if (a.kind === "image") {
                                    return (
                                      <button
                                        key={idx}
                                        type="button"
                                        className="p-0 border-0 bg-transparent"
                                        title={a.name || "image"}
                                        onClick={() => setViewerUrl(a.url)}
                                      >
                                        <img
                                          src={a.url}
                                          alt={a.name || "img"}
                                          style={{
                                            width: 160,
                                            height: 110,
                                            objectFit: "cover",
                                            borderRadius: 6,
                                            border: "1px solid rgba(0,0,0,.1)",
                                          }}
                                        />
                                      </button>
                                    );
                                  } else if (a.kind === "audio") {
                                    return (
                                      <div key={idx} style={{ maxWidth: 240 }}>
                                        <div className="small mb-1">{a.name || "audio.m4a"}</div>
                                        <audio controls src={a.url} style={{ width: 240 }} />
                                      </div>
                                    );
                                  }
                                  // file
                                  return (
                                    <a
                                      key={idx}
                                      href={a.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="btn btn-sm btn-outline-light text-start"
                                      style={{ border: "1px dashed rgba(255,255,255,.6)" }}
                                    >
                                      <i className="bi bi-paperclip me-1" />
                                      <span className="text-truncate" style={{ maxWidth: 220 }}>
                                        {a.name || "ไฟล์แนบ"}
                                      </span>
                                    </a>
                                  );
                                })}
                              </div>
                            )}

                            {/* เวลา & สถานะ */}
                            <div className="d-flex align-items-center gap-2 mt-1">
                              <div className={`small ${isOut ? "text-white-50" : "text-muted"}`}>
                                {fmt(m.at)}
                              </div>
                              {isOut && m.status === "sending" && (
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
                              {isOut && m.status === "error" && (
                                <span className="small d-inline-flex align-items-center gap-2">
                                  <span className="badge text-bg-danger">ส่งไม่สำเร็จ</span>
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
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* ตอบกลับ + แนบไฟล์ */}
                  <div className="mt-2">
                    {/* ไฟล์ที่จะแนบ */}
                    {replyFiles.length > 0 && (
                      <div className="mb-2 d-flex flex-wrap gap-2">
                        {replyFiles.map((f) => (
                          <div
                            key={f.id}
                            className="border rounded p-2 d-flex align-items-center gap-2 bg-white"
                          >
                            {f.kind === "image" ? (
                              <img
                                src={f.dataUrl}
                                alt={f.name}
                                style={{ width: 68, height: 48, objectFit: "cover", borderRadius: 4 }}
                              />
                            ) : (
                              <i className={`bi ${f.kind === "audio" ? "bi-soundwave" : "bi-file-earmark"}`} />
                            )}
                            <div className="small">
                              <div className="text-truncate" style={{ maxWidth: 180 }}>
                                {f.name}
                              </div>
                              <div className="text-muted">
                                {Math.round(f.size / 1024)} KB
                              </div>
                            </div>
                            <button
                              className="btn btn-sm btn-outline-danger ms-1"
                              onClick={() => removeReplyFile(f.id)}
                              title="เอาไฟล์นี้ออก"
                            >
                              ลบ
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="d-flex gap-2">
                      <input
                        className="form-control"
                        placeholder="พิมพ์ข้อความตอบกลับ… (ลากไฟล์มาวางได้)"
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
                      <input
                        ref={fileInputRef}
                        type="file"
                        className="d-none"
                        multiple
                        onChange={(e) => {
                          if (e.target.files?.length) addFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                      <button
                        className="btn btn-outline-secondary"
                        onClick={() => fileInputRef.current?.click()}
                        title="แนบไฟล์"
                        disabled={sending}
                      >
                        <i className="bi bi-paperclip" />
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        onClick={clearReplyArea}
                        title="ล้างช่องพิมพ์และไฟล์ที่จะแนบ"
                        disabled={sending || (!reply && replyFiles.length === 0)}
                      >
                        <i className="bi bi-x-circle" />
                      </button>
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

      {/* Lightbox: Image viewer */}
      {viewerUrl && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,.7)" }}
          role="dialog"
          aria-modal="true"
          onClick={() => setViewerUrl("")}
        >
          <div className="modal-dialog modal-dialog-centered modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content bg-dark border-0">
              <div className="modal-body d-flex justify-content-center">
                <img
                  src={viewerUrl}
                  alt="viewer"
                  style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain" }}
                />
              </div>
              <div className="modal-footer border-0">
                <a className="btn btn-outline-light" href={viewerUrl} download>
                  <i className="bi bi-download me-1" />
                  ดาวน์โหลด
                </a>
                <button className="btn btn-light" onClick={() => setViewerUrl("")}>
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
