// Components/LineInbox.jsx
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { io } from "socket.io-client";
import api from "../api"; // ปรับ path ให้ตรงโปรเจกต์

export default function InboxPanel({
  token,                 // ใช้ต่อกับ Socket.IO (JWT-aware). ถ้าไม่มีจะ fallback โพลลิ่ง
  avatarCache,
  setAvatarCache,
  idType,
  bigList,
  setGroups,
  setUsers,
}) {
  // ===== Base URLs =====
  const API_ROOT = useMemo(() => {
    const b = api?.defaults?.baseURL || "";
    return b.replace(/\/api\/?$/i, "");
  }, []);
  const SOCKET_URL = API_ROOT;

  // ===== States =====
  const [loading, setLoading] = useState(false);
  const [inbox, setInbox] = useState([]);     // [{peerId, label, type, lastText, lastAt, unread, pictureUrl}]
  const [active, setActive] = useState(null); // peerId
  const [thread, setThread] = useState([]);   // [{id, dir, text, at, status?, attachments?}]
  const [reply, setReply] = useState("");
  const [replyFiles, setReplyFiles] = useState([]); // [{id,name,type,size,dataUrl,kind}]
  const [poll, setPoll] = useState(true);
  const [sending, setSending] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);

  // Search UI
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [searchPeerOnly, setSearchPeerOnly] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState([]); // [{id, peerId, dir, text, at, messageType, filePath}]

  // Jump-to-message highlight
  const [highlightId, setHighlightId] = useState(null);
  const [highlightKey, setHighlightKey] = useState(0); // trigger re-highlight

  // Viewers (ใช้ meta เพื่อส่งชื่อไฟล์ไปปุ่มดาวน์โหลด)
  const [viewerMeta, setViewerMeta] = useState(null); // { url, name } -> image/pdf
  const [videoMeta, setVideoMeta] = useState(null);   // { url, name }
  const [audioMeta, setAudioMeta] = useState(null);   // { url, name }

  // ===== Files Modal (ไฟล์ทั้งหมดของ peer ที่เปิดอยู่) =====
  const [filesOpen, setFilesOpen] = useState(false);
  const [files, setFiles] = useState([]); // [{id, at, kind, url, name, downloadName}]
  const [filesTab, setFilesTab] = useState("all"); // all|image|video|audio|file
  const [filesQ, setFilesQ] = useState("");

  // Toasts
  const [toasts, setToasts] = useState([]); // [{id, type, title?, body}]
  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const pushToast = useCallback(
    (type, body, title = null, timeout = 5500) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, type, title, body }]);
      if (timeout) setTimeout(() => removeToast(id), timeout);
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

      // sync groups/users + avatar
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

      // auto-select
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

  // ===== filename helpers =====
  function inferFilenameFromText(messageType, text) {
    const s = String(text || "");
    const re = /^\s*\[(image|audio|video|file)\]\s+(.+?)\s*$/i;
    const m = re.exec(s);
    if (m && m[2] && (!messageType || messageType.toLowerCase() === m[1].toLowerCase())) {
      return m[2].trim();
    }
    const lines = s.split(/\r?\n/);
    for (const line of lines) {
      const mm = /\[(?:ไฟล์|เสียง)?\]\s*(.+?)(?:\s+https?:\/\/\S+)?$/i.exec(line.trim());
      if (mm && mm[1]) return mm[1].trim();
    }
    return null;
  }
  function looksLikeSystemBin(name = "") {
    return /^\d{10,}-[a-f0-9]{6,}(?: \(\d+\))?\.bin$/i.test(name);
  }

  // ===== ดึงเธรด + map ไฟล์แนบ (ใส่ downloadName แก้ .bin) =====
  const fetchThread = useCallback(
    async (peerId) => {
      if (!peerId) return;
      try {
        const { data } = await api.get("/linegroup/thread", { params: { peerId } });
        const rows = Array.isArray(data?.items) ? data.items : [];
        const mapped = rows
          .map((r) => {
            const msgType = r.message_type || r.messageType || "text";
            const base = {
              id: r.id ?? `${r.direction || r.dir}-${r.timestamp || r.at || Math.random()}`,
              dir: r.direction || r.dir || "in",
              text: r.text || "",
              at: r.timestamp ? new Date(r.timestamp).getTime() : (r.at || Date.now()),
              messageType: msgType,
            };

            const guessName = inferFilenameFromText(msgType, base.text);

            const atts = [];
            const filePath = r.file_path || r.filePath;
            if (filePath) {
              const url = `${API_ROOT}${filePath}`;
              const rawName = filePath.split("/").pop() || "";
              const finalName =
                (guessName && (looksLikeSystemBin(rawName) || rawName.toLowerCase().endsWith(".bin")))
                  ? guessName
                  : rawName;

              if (msgType === "image") atts.push({ kind: "image", url, name: rawName, downloadName: finalName });
              else if (msgType === "audio") atts.push({ kind: "audio", url, name: rawName, downloadName: finalName });
              else if (msgType === "video") atts.push({ kind: "video", url, name: rawName, downloadName: finalName });
              else atts.push({ kind: "file", url, name: rawName, downloadName: finalName });
            }
            return { ...base, attachments: atts };
          })
          .sort((a, b) => (a.at || 0) - (b.at || 0));
        setThread(mapped);

        setTimeout(() => {
          if (highlightId) {
            const el = document.querySelector(`[data-mid="${highlightId}"]`);
            if (el) {
              el.scrollIntoView({ block: "center" });
              setHighlightKey((k) => k + 1);
            }
          } else {
            scrollToBottom();
          }
        }, 0);
      } catch (e) {
        console.error("thread error", e);
        pushToast("danger", e?.message || String(e), "โหลดบทสนทนาไม่สำเร็จ");
      }
    },
    [API_ROOT, scrollToBottom, highlightId, pushToast]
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
      api.patch("/linegroup/mark-read", { peerId: active }).then(fetchInbox).catch(() => {});
    }
  }, [active, fetchThread, fetchInbox]);

  // ===== Realtime via Socket.IO (JWT-aware) =====
  const MERGE_TOL_MS = 15000; // จับคู่ bubble ภายใน 15s
  useEffect(() => {
    if (!token) {
      pushToast("warning", "ไม่ได้ส่งโทเค็นมาให้ Socket — จะใช้โพลลิ่งแทน", "Realtime");
      return;
    }

    const s = io(SOCKET_URL, {
      transports: ["websocket"],
      withCredentials: true,
      auth: { token },
      extraHeaders: { Authorization: `Bearer ${token}` },
    });

    s.on("connect", () => {
      pushToast("info", "เชื่อมต่อเรียลไทม์แล้ว");
    });
    s.on("connect_error", (err) => {
      pushToast("warning", "เชื่อมต่อเรียลไทม์ไม่สำเร็จ จะใช้โพลลิ่งแทน");
      console.warn("socket connect_error:", err?.message || err);
    });

    // payload: { id, user_id, text, file_path, message_type, direction, timestamp }
    s.on("new_message", (ev) => {
      try {
        const peerId = ev.user_id || ev.group_id || ev.room_id;
        if (!peerId) return;

        const isOutEvent = (ev.direction || ev.dir) === "out";
        const at = ev.timestamp ? new Date(ev.timestamp).getTime() : Date.now();
        const lastText =
          ev.message_type === "image" ? "[รูปภาพ]" :
          ev.message_type === "audio" ? "[เสียง]" :
          ev.message_type === "video" ? "[วิดีโอ]" :
          ev.message_type && ev.message_type !== "text" ? `[${ev.message_type}]` :
          ev.text || "";

        // --- อัปเดต inbox (ไม่เพิ่ม unread ถ้าเป็น out) ---
        setInbox((prev) => {
          const list = [...prev];
          const idx = list.findIndex((x) => x.peerId === peerId);
          if (idx >= 0) {
            const cur = list[idx];
            list[idx] = {
              ...cur,
              lastText,
              lastAt: at,
              unread: isOutEvent
                ? cur.unread // เราส่งเอง ไม่ควรนับ unread
                : (active === peerId ? 0 : (Number(cur.unread) || 0) + 1),
            };
          } else {
            list.unshift({
              peerId,
              label: bigMap.get(peerId)?.label || "ไม่ระบุ",
              type: idType(peerId),
              lastText,
              lastAt: at,
              unread: isOutEvent ? 0 : (active === peerId ? 0 : 1),
              pictureUrl: avatarCache?.[peerId]?.url || "",
            });
          }
          return list.sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
        });

        // --- อัปเดต thread ---
        if (active && peerId === active) {
          const atts = [];
          if (ev.file_path) {
            const url = `${API_ROOT}${ev.file_path}`;
            const rawName = String(ev.file_path).split("/").pop() || "";
            const finalName = rawName;
            if (ev.message_type === "image") atts.push({ kind: "image", url, name: rawName, downloadName: finalName });
            else if (ev.message_type === "audio") atts.push({ kind: "audio", url, name: rawName, downloadName: finalName });
            else if (ev.message_type === "video") atts.push({ kind: "video", url, name: rawName, downloadName: finalName });
            else atts.push({ kind: "file", url, name: rawName, downloadName: finalName });
          }

          if (isOutEvent) {
            // ===== merge: out message จาก socket กับ bubble sending =====
            setThread((prev) => {
              // กันซ้ำตาม id จาก BE
              if (ev.id && prev.some((m) => m.id === ev.id)) return prev;

              const evText = ev.text || "";
              // หา bubble ล่าสุดที่เป็นของเรา กำลังส่งอยู่ และข้อความเดียวกัน/เวลาใกล้กัน
              const idxFromEnd = [...prev].reverse().findIndex(m =>
                m.dir === "out" &&
                m.status === "sending" &&
                (m.text || "") === evText &&
                Math.abs((m.at || 0) - at) < MERGE_TOL_MS
              );

              if (idxFromEnd >= 0) {
                const idx = prev.length - 1 - idxFromEnd;
                const merged = [...prev];
                const old = merged[idx];
                merged[idx] = {
                  ...old,
                  id: ev.id || old.id,
                  status: "sent",
                  at,
                  messageType: ev.message_type || old.messageType || "text",
                  attachments: atts.length ? atts : old.attachments,
                };
                return merged;
              }

              // ไม่เจอบับเบิลที่จับคู่ → เพิ่มใหม่ (แต่กันซ้ำด้วย id แล้วด้านบน)
              return [
                ...prev,
                {
                  id: ev.id || `rt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  dir: "out",
                  text: evText,
                  at,
                  messageType: ev.message_type || "text",
                  attachments: atts,
                  status: "sent",
                },
              ];
            });
          } else {
            // ===== inbound: กันซ้ำด้วย id แล้วค่อย append
            setThread((prev) => {
              if (ev.id && prev.some((m) => m.id === ev.id)) return prev;
              return [
                ...prev,
                {
                  id: ev.id || `rt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  dir: "in",
                  text: ev.text || "",
                  at,
                  messageType: ev.message_type || "text",
                  attachments: atts,
                },
              ];
            });

            // mark read เฉพาะเมื่อเป็น inbound
            api.patch("/linegroup/mark-read", { peerId: active }).catch(() => {});
          }

          setTimeout(scrollToBottom, 0);
        }
      } catch (e) {
        console.warn("new_message handler error:", e);
      }
    });

    return () => { try { s.close(); } catch {} };
  }, [SOCKET_URL, token, active, API_ROOT, avatarCache, bigMap, idType, scrollToBottom, pushToast]);

  // ====== Reply with attachments ======
  const fileInputRef = useRef(null);
  const MAX_FILES = 10;
  const MAX_SIZE = 20 * 1024 * 1024; // 20MB/ไฟล์

  const kindOf = (type = "") =>
    type.startsWith("image/") ? "image" :
    type.startsWith("audio/") ? "audio" :
    type.startsWith("video/") ? "video" : "file";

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
              { id, name: f.name, type: f.type, size: f.size, dataUrl: reader.result, kind: kindOf(f.type) },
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

  const sendReply = useCallback(async () => {
    const text = (reply || "").trim();
    const hasFiles = replyFiles.length > 0;
    if ((!text && !hasFiles) || !active || sending) return;

    const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = Date.now();
    const localAttachments = replyFiles.map((f) => ({
      kind: f.kind,
      url: f.kind === "image" ? f.dataUrl : undefined, // preview image
      name: f.name,
      preview: true,
      downloadName: f.name,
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
          dataUrl: f.dataUrl,
        })),
      };

      const { data } = await api.post("/linegroup/reply", payload);

      if (data?.ok) {
        setThread((prev) => prev.map((m) => (m.id === localId ? { ...m, status: "sent", at: Date.now() } : m)));
        fetchInbox();
        pushToast("success", "ส่งข้อความสำเร็จ");
      } else {
        setThread((prev) => prev.map((m) => (m.id === localId ? { ...m, status: "error" } : m)));
        pushToast("danger", data?.error || `ส่งไม่สำเร็จ`, "ส่งไม่สำเร็จ");
      }
    } catch (e) {
      setThread((prev) => prev.map((m) => (m.id === localId ? { ...m, status: "error" } : m)));
      pushToast("danger", e?.message || String(e), "ส่งไม่สำเร็จ");
    } finally {
      setSending(false);
    }
  }, [reply, replyFiles, active, fetchInbox, sending, pushToast]);

  const retrySend = useCallback(
    async (msg) => {
      if (!msg || !active) return;
      setThread((prev) => prev.map((m) => (m.id === msg.id ? { ...m, status: "sending" } : m)));
      try {
        const payload = {
          peerId: active,
          text: msg.text || "",
          attachments: (msg.attachments || []).map((a) => ({
            kind: a.kind,
            name: a.name || "file",
            dataUrl: a.preview ? a.url : undefined,
          })),
        };
        const { data } = await api.post("/linegroup/reply", payload);
        if (data?.ok) {
          setThread((prev) => prev.map((m) => (m.id === msg.id ? { ...m, status: "sent", at: Date.now() } : m)));
          fetchInbox();
          pushToast("success", "ส่งข้อความสำเร็จ");
        } else {
          setThread((prev) => prev.map((m) => (m.id === msg.id ? { ...m, status: "error" } : m)));
          pushToast("danger", data?.error || `ส่งไม่สำเร็จ`, "ส่งไม่สำเร็จ");
        }
      } catch (e) {
        setThread((prev) => prev.map((m) => (m.id === msg.id ? { ...m, status: "error" } : m)));
        pushToast("danger", e?.message || String(e), "ส่งไม่สำเร็จ");
      }
    },
    [active, fetchInbox, pushToast]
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

  // ===== Search =====
  const searchDebounceRef = useRef(null);
  const runSearch = useCallback(async (q, peerOnly) => {
    const query = (q || "").trim();
    if (!query) { setSearchResults([]); return; }
    setSearchLoading(true);
    try {
      const params = { q: query, limit: 500 };
      if (peerOnly && active) params.peerId = active;
      const { data } = await api.get("/linegroup/search", { params });
      const items = Array.isArray(data?.items) ? data.items : [];
      setSearchResults(items);
    } catch (e) {
      pushToast("danger", e?.message || String(e), "ค้นหาไม่สำเร็จ");
    } finally {
      setSearchLoading(false);
    }
  }, [active, pushToast]);

  const onSearchInput = useCallback((e) => {
    const v = e.target.value;
    setSearchQ(v);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      runSearch(v, searchPeerOnly);
    }, 350);
  }, [runSearch, searchPeerOnly]);

  const openSearch = useCallback(() => {
    setSearchOpen(true);
    if (searchQ) runSearch(searchQ, searchPeerOnly);
  }, [runSearch, searchQ, searchPeerOnly]);

  const closeSearch = useCallback(() => setSearchOpen(false), []);

  const jumpToMessage = useCallback(async (msg) => {
    if (!msg) return;
    if (msg.peerId !== active) {
      setActive(msg.peerId);
      setHighlightId(msg.id);
    } else {
      setHighlightId(msg.id);
      setTimeout(() => {
        const el = document.querySelector(`[data-mid="${msg.id}"]`);
        if (el) {
          el.scrollIntoView({ block: "center" });
          setHighlightKey((k) => k + 1);
        }
      }, 0);
    }
    setSearchOpen(false);
  }, [active]);

  // ===== Files Modal: build list from current thread =====
  const openFilesModal = useCallback(() => {
    if (!active) return;
    const items = [];
    for (const m of thread) {
      if (Array.isArray(m.attachments)) {
        for (const a of m.attachments) {
          items.push({
            id: `${m.id}-${a.name}-${a.url}`,
            at: m.at,
            kind: a.kind,
            url: a.url,
            name: a.name,
            downloadName: a.downloadName || a.name,
          });
        }
      }
    }
    items.sort((x, y) => (y.at || 0) - (x.at || 0));
    setFiles(items);
    setFilesOpen(true);
  }, [active, thread]);

  const closeFilesModal = useCallback(() => {
    setFilesOpen(false);
    setFilesQ("");
    setFilesTab("all");
  }, []);

  const filteredFiles = useMemo(() => {
    const q = (filesQ || "").toLowerCase().trim();
    return files.filter((f) => {
      const byTab = filesTab === "all" ? true : f.kind === filesTab;
      const byQ = !q || (f.downloadName || f.name || "").toLowerCase().includes(q);
      return byTab && byQ;
    });
  }, [files, filesQ, filesTab]);

  // copy text helper
  // theCopy:
  const copyText = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text || "");
      pushToast("success", "คัดลอกข้อความแล้ว");
    } catch {
      pushToast("warning", "คัดลอกไม่สำเร็จ");
    }
  }, [pushToast]);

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
            {/* Search input */}
            <div className="input-group input-group-sm" style={{ width: 280 }}>
              <span className="input-group-text"><i className="bi bi-search" /></span>
              <input
                type="text"
                className="form-control"
                placeholder="ค้นหา… (กด Enter)"
                value={searchQ}
                onChange={onSearchInput}
                onKeyDown={(e) => { if (e.key === "Enter") runSearch(searchQ, searchPeerOnly); }}
              />
              <button className="btn btn-outline-secondary" onClick={openSearch}>ผลลัพธ์</button>
            </div>
            <div className="form-check form-check-inline">
              <input
                className="form-check-input"
                type="checkbox"
                id="searchPeerOnly"
                checked={searchPeerOnly}
                onChange={(e) => {
                  setSearchPeerOnly(e.target.checked);
                  if (searchQ) runSearch(searchQ, e.target.checked);
                }}
                title="ค้นหาเฉพาะบทสนทนาที่เลือก"
              />
              <label className="form-check-label small" htmlFor="searchPeerOnly">เฉพาะห้องนี้</label>
            </div>

            {/* Files button */}
            <button
              className="btn btn-sm btn-outline-primary"
              onClick={openFilesModal}
              disabled={!active}
              title="เปิดดูไฟล์ทั้งหมดของบทสนทนานี้"
            >
              <i className="bi bi-folder2-open me-1" />
              ไฟล์ทั้งหมด
            </button>

            {/* Poll & Unread */}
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
                        <img src={ava} alt="" width={28} height={28} className="rounded-circle object-fit-cover" />
                      ) : (
                        <div
                          className="rounded-circle d-inline-flex align-items-center justify-content-center"
                          style={{ width: 28, height: 28, background: "rgba(0,0,0,.08)" }}
                        >
                          <i className={`bi ${it.type === "group" ? "bi-people" : "bi-person"}`} />
                        </div>
                      )}
                      <div className="text-start" style={{ flex: 1, minWidth: 0 }}>
                        <div className="fw-semibold text-truncate">{it.label || "ไม่ระบุ"}</div>
                        <div className={`small ${selected ? "text-white-50" : "text-muted"}`}>{it.lastText || "—"}</div>
                      </div>
                      <div className={`small ${selected ? "text-white-50" : "text-muted"}`}>{fmt(it.lastAt)}</div>
                      {it.unread ? <span className="badge rounded-pill bg-danger ms-2">{it.unread}</span> : null}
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
                        "p-2 rounded position-relative " + (isOut ? "bg-success text-white" : "bg-white border");
                      const bubbleClass =
                        m.status === "error"
                          ? bubbleBase + " border border-danger"
                          : bubbleBase;
                      const isHighlighted = highlightId === m.id;

                      return (
                        <div
                          key={m.id}
                          data-mid={m.id}
                          className={`d-flex ${isOut ? "justify-content-end" : ""} mb-2`}
                        >
                          <div
                            className={bubbleClass + (isHighlighted ? " shadow" : "")}
                            style={{
                              maxWidth: "75%",
                              outline: isHighlighted ? "2px solid #ffcd39" : "none",
                              transition: "outline 0.2s ease",
                            }}
                          >
                            {/* action bar */}
                            <div className="d-flex align-items-center gap-2 mb-1" style={{ opacity: 0.7 }}>
                              <span className="badge bg-light text-dark">
                                {m.messageType === "image" ? "รูป" :
                                 m.messageType === "audio" ? "เสียง" :
                                 m.messageType === "video" ? "วิดีโอ" :
                                 m.messageType === "flex" ? "Flex" : "ข้อความ"}
                              </span>
                              {!!m.text && (
                                <button
                                  className={`btn btn-xs btn-${isOut ? "light" : "outline-secondary"} py-0 px-1`}
                                  title="คัดลอกข้อความ"
                                  onClick={() => copyText(m.text)}
                                >
                                  <i className="bi bi-clipboard" />
                                </button>
                              )}
                            </div>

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
                                      <div key={idx} className="d-flex flex-column align-items-start">
                                        <button
                                          type="button"
                                          className="p-0 border-0 bg-transparent"
                                          title={a.downloadName || a.name || "image"}
                                          onClick={() => setViewerMeta({ url: a.url, name: a.downloadName || a.name })}
                                        >
                                          <img
                                            src={a.url}
                                            alt={a.downloadName || a.name || "img"}
                                            style={{
                                              width: 160,
                                              height: 110,
                                              objectFit: "cover",
                                              borderRadius: 6,
                                              border: "1px solid rgba(0,0,0,.1)",
                                            }}
                                          />
                                        </button>
                                        <a
                                          href={a.url}
                                          download={a.downloadName || a.name}
                                          className={`btn btn-sm mt-1 ${isOut ? "btn-light" : "btn-outline-secondary"}`}
                                        >
                                          <i className="bi bi-download me-1" /> ดาวน์โหลด
                                        </a>
                                      </div>
                                    );
                                  } else if (a.kind === "audio") {
                                    return (
                                      <div key={idx} style={{ maxWidth: 260 }}>
                                        <div className="small mb-1">{a.downloadName || a.name || "audio.m4a"}</div>
                                        <audio controls src={a.url} style={{ width: 260 }} />
                                        <div className="mt-1 d-flex gap-1">
                                          <a
                                            className={`btn btn-sm ${isOut ? "btn-light" : "btn-outline-secondary"}`}
                                            href={a.url}
                                            download={a.downloadName || a.name}
                                          >
                                            <i className="bi bi-download me-1" /> ดาวน์โหลด
                                          </a>
                                        </div>
                                      </div>
                                    );
                                  } else if (a.kind === "video") {
                                    return (
                                      <div key={idx} style={{ maxWidth: 260 }}>
                                        <div className="small mb-1">{a.downloadName || a.name || "video.mp4"}</div>
                                        <div className="d-flex gap-1">
                                          <button
                                            className={`btn btn-sm ${isOut ? "btn-light" : "btn-outline-secondary"}`}
                                            onClick={() => setVideoMeta({ url: a.url, name: a.downloadName || a.name })}
                                          >
                                            <i className="bi bi-play-circle me-1" /> เล่น
                                          </button>
                                          <a
                                            className={`btn btn-sm ${isOut ? "btn-light" : "btn-outline-secondary"}`}
                                            href={a.url}
                                            download={a.downloadName || a.name}
                                          >
                                            <i className="bi bi-download me-1" /> ดาวน์โหลด
                                          </a>
                                        </div>
                                      </div>
                                    );
                                  }
                                  // file (pdf/อื่นๆ)
                                  const isPdf = (a.downloadName || a.name || "").toLowerCase().endsWith(".pdf");
                                  return (
                                    <div key={idx} className="d-flex align-items-center gap-2">
                                      <a
                                        href={a.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className={`btn btn-sm ${isOut ? "btn-light" : "btn-outline-secondary"}`}
                                        title="เปิดไฟล์"
                                      >
                                        <i className="bi bi-paperclip me-1" />
                                        <span className="text-truncate" style={{ maxWidth: 220 }}>
                                          {a.downloadName || a.name || "ไฟล์แนบ"}
                                        </span>
                                      </a>
                                      {isPdf && (
                                        <button
                                          className={`btn btn-sm ${isOut ? "btn-light" : "btn-outline-secondary"}`}
                                          onClick={() => setViewerMeta({ url: a.url, name: a.downloadName || a.name })}
                                        >
                                          <i className="bi bi-eye me-1" /> ดูในหน้า
                                        </button>
                                      )}
                                      <a
                                        href={a.url}
                                        download={a.downloadName || a.name}
                                        className={`btn btn-sm ${isOut ? "btn-light" : "btn-outline-secondary"}`}
                                      >
                                        <i className="bi bi-download" />
                                      </a>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* เวลา & สถานะ */}
                            <div className="d-flex align-items-center gap-2 mt-1">
                              <div className={`small ${isOut ? "text-white-50" : "text-muted"}`}>{fmt(m.at)}</div>
                              {isOut && m.status === "sending" && (
                                <span className="small d-inline-flex align-items-center gap-1">
                                  <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                                  <span className={isOut ? "text-white-75" : "text-muted"}>กำลังส่ง…</span>
                                </span>
                              )}
                              {isOut && m.status === "error" && (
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
                          <div key={f.id} className="border rounded p-2 d-flex align-items-center gap-2 bg-white">
                            {f.kind === "image" ? (
                              <img src={f.dataUrl} alt={f.name} style={{ width: 68, height: 48, objectFit: "cover", borderRadius: 4 }} />
                            ) : f.kind === "video" ? (
                              <i className="bi bi-camera-video" />
                            ) : f.kind === "audio" ? (
                              <i className="bi bi-soundwave" />
                            ) : (
                              <i className="bi bi-file-earmark" />
                            )}
                            <div className="small">
                              <div className="text-truncate" style={{ maxWidth: 180 }}>{f.name}</div>
                              <div className="text-muted">{Math.round(f.size / 1024)} KB</div>
                            </div>
                            <button className="btn btn-sm btn-outline-danger ms-1" onClick={() => removeReplyFile(f.id)} title="เอาไฟล์นี้ออก">ลบ</button>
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
                        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendReply(); } }}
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
                      <button className="btn btn-outline-secondary" onClick={() => fileInputRef.current?.click()} title="แนบไฟล์" disabled={sending}>
                        <i className="bi bi-paperclip" />
                      </button>
                      <button className="btn btn-outline-secondary" onClick={clearReplyArea} title="ล้างช่องพิมพ์และไฟล์ที่จะแนบ" disabled={sending || (!reply && replyFiles.length === 0)}>
                        <i className="bi bi-x-circle" />
                      </button>
                      <button className="btn btn-primary" onClick={sendReply} disabled={sending}>
                        {sending ? (<><span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />กำลังส่ง…</>) : (<><i className="bi bi-cursor-fill me-1" /> ส่ง</>)}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-muted small">เลือกบทสนทนาทางฝั่งซ้ายเพื่อดูข้อความค่ะ</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Search Modal */}
      {searchOpen && (
        <div className="modal fade show" style={{ display: "block", background: "rgba(0,0,0,.5)" }} role="dialog" aria-modal="true" onClick={closeSearch}>
          <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title d-flex align-items-center gap-2">
                  <i className="bi bi-search" />
                  ผลการค้นหา
                </h6>
                <button className="btn-close" onClick={closeSearch} />
              </div>
              <div className="modal-body" style={{ maxHeight: "70vh", overflow: "auto" }}>
                {searchLoading && (
                  <div className="text-center text-muted my-3">
                    <span className="spinner-border spinner-border-sm me-2" /> กำลังค้นหา…
                  </div>
                )}
                {!searchLoading && searchResults.length === 0 && (
                  <div className="text-muted small">ไม่พบผลลัพธ์</div>
                )}
                {searchResults.map((r) => (
                  <div key={`${r.peerId}-${r.id}`} className="border rounded p-2 mb-2">
                    <div className="d-flex justify-content-between align-items-center">
                      <div className="small">
                        <span className="badge text-bg-secondary me-2">{r.dir === "out" ? "เรา" : "ลูกค้า"}</span>
                        <span className="text-muted">{fmt(r.at)}</span>
                      </div>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => jumpToMessage(r)} title="เปิดในบทสนทนา">
                        เปิด
                      </button>
                    </div>
                    <div className="mt-1">
                      {r.text ? (
                        <div className="small" style={{ whiteSpace: "pre-wrap" }}>{r.text}</div>
                      ) : (
                        <span className="small text-muted">(ไม่มีข้อความ — มีไฟล์แนบ)</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="modal-footer">
                <button className="btn btn-light" onClick={closeSearch}>ปิด</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Files Modal: ไฟล์ทั้งหมดของห้อง/ผู้ใช้ */}
      {filesOpen && (
        <div className="modal fade show" style={{ display: "block", background: "rgba(0,0,0,.5)" }} role="dialog" aria-modal="true" onClick={closeFilesModal}>
          <div className="modal-dialog modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h6 className="modal-title d-flex align-items-center gap-2">
                  <i className="bi bi-folder2-open" /> ไฟล์ทั้งหมด
                  <span className="badge text-bg-secondary ms-2">{filteredFiles.length}</span>
                </h6>
                <button className="btn-close" onClick={closeFilesModal} />
              </div>
              <div className="modal-body" style={{ maxHeight: "72vh", overflow: "auto" }}>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                  <div className="btn-group btn-group-sm" role="group" aria-label="tabs">
                    {["all","image","video","audio","file"].map(tab => (
                      <button
                        key={tab}
                        className={`btn btn-${filesTab===tab ? "primary" : "outline-secondary"}`}
                        onClick={() => setFilesTab(tab)}
                      >
                        {tab==="all"?"ทั้งหมด":tab==="image"?"รูปภาพ":tab==="video"?"วิดีโอ":tab==="audio"?"เสียง":"เอกสาร"}
                      </button>
                    ))}
                  </div>
                  <div className="input-group input-group-sm" style={{ width: 300 }}>
                    <span className="input-group-text"><i className="bi bi-search" /></span>
                    <input
                      className="form-control"
                      placeholder="ค้นหาชื่อไฟล์…"
                      value={filesQ}
                      onChange={(e) => setFilesQ(e.target.value)}
                    />
                    {filesQ && (
                      <button className="btn btn-outline-secondary" onClick={() => setFilesQ("")}>
                        ล้าง
                      </button>
                    )}
                  </div>
                </div>

                {filteredFiles.length === 0 && (
                  <div className="text-muted small">ยังไม่มีไฟล์ตรงตามเงื่อนไข</div>
                )}

                <div className="row g-3">
                  {filteredFiles.map((f) => {
                    const ext = (f.downloadName || f.name || "").toLowerCase();
                    const isPdf = ext.endsWith(".pdf");
                    if (f.kind === "image") {
                      return (
                        <div key={f.id} className="col-12 col-sm-6 col-md-4 col-lg-3">
                          <div className="card h-100">
                            <img src={f.url} alt={f.downloadName || f.name} className="card-img-top" style={{ height: 160, objectFit: "cover" }} />
                            <div className="card-body p-2 d-flex flex-column">
                              <div className="small text-truncate" title={f.downloadName || f.name}><i className="bi bi-image me-1" />{f.downloadName || f.name}</div>
                              <div className="text-muted small">{fmt(f.at)}</div>
                              <div className="mt-2 d-flex flex-wrap gap-2">
                                <button className="btn btn-sm btn-outline-primary" onClick={() => setViewerMeta({ url: f.url, name: f.downloadName || f.name })}>
                                  <i className="bi bi-eye me-1" /> ดู
                                </button>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} target="_blank" rel="noreferrer">
                                  <i className="bi bi-box-arrow-up-right me-1" /> เปิด
                                </a>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} download={f.downloadName || f.name}>
                                  <i className="bi bi-download me-1" /> โหลด
                                </a>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    if (f.kind === "video") {
                      return (
                        <div key={f.id} className="col-12 col-sm-6 col-md-4 col-lg-3">
                          <div className="card h-100">
                            <div className="card-body p-2 d-flex flex-column">
                              <div className="small text-truncate" title={f.downloadName || f.name}><i className="bi bi-camera-video me-1" />{f.downloadName || f.name}</div>
                              <div className="text-muted small">{fmt(f.at)}</div>
                              <div className="mt-2 d-flex flex-wrap gap-2">
                                <button className="btn btn-sm btn-outline-primary" onClick={() => setVideoMeta({ url: f.url, name: f.downloadName || f.name })}>
                                  <i className="bi bi-play-circle me-1" /> เล่น
                                </button>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} target="_blank" rel="noreferrer">
                                  <i className="bi bi-box-arrow-up-right me-1" /> เปิด
                                </a>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} download={f.downloadName || f.name}>
                                  <i className="bi bi-download me-1" /> โหลด
                                </a>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    if (f.kind === "audio") {
                      return (
                        <div key={f.id} className="col-12 col-sm-6 col-md-4 col-lg-3">
                          <div className="card h-100">
                            <div className="card-body p-2 d-flex flex-column">
                              <div className="small text-truncate" title={f.downloadName || f.name}><i className="bi bi-soundwave me-1" />{f.downloadName || f.name}</div>
                              <div className="text-muted small">{fmt(f.at)}</div>
                              <audio controls src={f.url} className="mt-2" style={{ width: "100%" }} />
                              <div className="mt-2 d-flex flex-wrap gap-2">
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} target="_blank" rel="noreferrer">
                                  <i className="bi bi-box-arrow-up-right me-1" /> เปิด
                                </a>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} download={f.downloadName || f.name}>
                                  <i className="bi bi-download me-1" /> โหลด
                                </a>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    // file (pdf/อื่นๆ)
                    return (
                      <div key={f.id} className="col-12 col-sm-6 col-md-4 col-lg-3">
                        <div className="card h-100">
                          <div className="card-body p-2 d-flex flex-column">
                            <div className="small text-truncate" title={f.downloadName || f.name}><i className="bi bi-paperclip me-1" />{f.downloadName || f.name}</div>
                            <div className="text-muted small">{fmt(f.at)}</div>
                            <div className="mt-2 d-flex flex-wrap gap-2">
                              {isPdf && (
                                <button className="btn btn-sm btn-outline-primary" onClick={() => setViewerMeta({ url: f.url, name: f.downloadName || f.name })}>
                                  <i className="bi bi-eye me-1" /> ดู
                                </button>
                              )}
                              <a className="btn btn-sm btn-outline-secondary" href={f.url} target="_blank" rel="noreferrer">
                                <i className="bi bi-box-arrow-up-right me-1" /> เปิด
                              </a>
                              <a className="btn btn-sm btn-outline-secondary" href={f.url} download={f.downloadName || f.name}>
                                <i className="bi bi-download me-1" /> โหลด
                              </a>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="modal-footer">
                <button className="btn btn-light" onClick={closeFilesModal}>ปิด</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Image/PDF viewer (ใช้ viewerMeta) */}
      {viewerMeta && (
        <div className="modal fade show" style={{ display: "block", background: "rgba(0,0,0,.7)" }} role="dialog" aria-modal="true" onClick={() => setViewerMeta(null)}>
          <div className="modal-dialog modal-dialog-centered modal-xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content bg-dark border-0">
              <div className="modal-body d-flex justify-content-center">
                {String(viewerMeta.name || "").toLowerCase().endsWith(".pdf") ? (
                  <iframe title="pdf" src={viewerMeta.url} style={{ width: "100%", height: "80vh", border: 0 }} />
                ) : (
                  <img src={viewerMeta.url} alt={viewerMeta.name || "viewer"} style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain" }} />
                )}
              </div>
              <div className="modal-footer border-0">
                <a className="btn btn-outline-light" href={viewerMeta.url} download={viewerMeta.name}>
                  <i className="bi bi-download me-1" /> ดาวน์โหลด
                </a>
                <button className="btn btn-light" onClick={() => setViewerMeta(null)}>ปิด</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Video Player */}
      {videoMeta && (
        <div className="modal fade show" style={{ display: "block", background: "rgba(0,0,0,.7)" }} role="dialog" aria-modal="true" onClick={() => setVideoMeta(null)}>
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content bg-dark border-0">
              <div className="modal-body">
                <video src={videoMeta.url} controls style={{ width: "100%" }} />
              </div>
              <div className="modal-footer border-0">
                <a className="btn btn-outline-light" href={videoMeta.url} download={videoMeta.name}>
                  <i className="bi bi-download me-1" /> ดาวน์โหลด
                </a>
                <button className="btn btn-light" onClick={() => setVideoMeta(null)}>ปิด</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* (Optional) Audio Modal (ถ้าต้องการแยก) */}
      {audioMeta && (
        <div className="modal fade show" style={{ display: "block", background: "rgba(0,0,0,.7)" }} role="dialog" aria-modal="true" onClick={() => setAudioMeta(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content bg-dark border-0">
              <div className="modal-body">
                <audio src={audioMeta.url} controls style={{ width: "100%" }} />
              </div>
              <div className="modal-footer border-0">
                <a className="btn btn-outline-light" href={audioMeta.url} download={audioMeta.name}>
                  <i className="bi bi-download me-1" /> ดาวน์โหลด
                </a>
                <button className="btn btn-light" onClick={() => setAudioMeta(null)}>ปิด</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Re-run highlight animation on key change */}
      <style>{`
        [data-mid="${highlightId}"] .shadow {
          animation: flash 1.2s ease ${highlightKey};
        }
        @keyframes flash {
          0% { box-shadow: 0 0 0 0 rgba(255,205,57,.9); }
          50% { box-shadow: 0 0 0 6px rgba(255,205,57,.3); }
          100% { box-shadow: 0 0 0 0 rgba(255,205,57,0); }
        }
      `}</style>
    </>
  );
}
