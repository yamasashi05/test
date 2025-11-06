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
  // ===== Language (sync with Sidebar) =====
  const lang = {
    th: {
      headerTitle: "กล่องข้อความ",
      headerSubtitle: "จัดการบทสนทนาได้อย่างราบรื่นและตอบกลับได้ทันที",
      topSearchPlaceholder: "ค้นหา… (กด Enter)",
      showResultsTitle: "แสดงผลลัพธ์การค้นหา",
      results: "ผลลัพธ์",
      searchThisPeerOnlyTitle: "ค้นหาเฉพาะบทสนทนาที่เลือก",
      searchThisPeerOnly: "เฉพาะห้องนี้",
      openAllFilesTitle: "เปิดดูไฟล์ทั้งหมดของบทสนทนานี้",
      conversations: "บทสนทนา",
      conversationsHelp: "เลือกบทสนทนาที่ต้องการเพื่อตรวจสอบรายละเอียดและตอบกลับ",
      searchUsersGroups: "ค้นหาผู้ใช้/กลุ่ม...",
      noInbox: "ยังไม่มีข้อความเข้า",
      noSearchResults: "ไม่พบผลการค้นหา",
      filesAll: "ไฟล์ทั้งหมด",
      markAsRead: "ทำเครื่องหมายว่าอ่านแล้ว",
      deleteConversation: "ลบคู่สนทนา",
      groupChat: "ห้องแชทกลุ่ม",
      privateChat: "การสนทนาส่วนตัว",
      updatedAt: "อัปเดตล่าสุด",
      polling: "โพลลิ่ง",
      unreadOnly: "เฉพาะที่ยังไม่ได้อ่าน",
      refresh: "รีเฟรช",
      refreshedToastTitle: "รีเฟรช",
      refreshedToastBody: "อัปเดตรายการล่าสุดแล้ว",
      replyPlaceholder: "พิมพ์ข้อความตอบกลับ… (Shift+Enter ขึ้นบรรทัดใหม่)",
      attachFile: "แนบไฟล์",
      clear: "ล้างช่องพิมพ์และไฟล์ที่จะแนบ",
      send: "ส่ง",
      sending: "กำลังส่ง…",
      toastCopyOk: "คัดลอกข้อความแล้ว",
      toastCopyFail: "คัดลอกไม่สำเร็จ",
      toastRealtimeOk: "เชื่อมต่อเรียลไทม์แล้ว",
      toastRealtimeWarn: "เชื่อมต่อเรียลไทม์ไม่สำเร็จ จะใช้โพลลิ่งแทน",
      toastRealtimeNoToken: "ไม่ได้ส่งโทเค็นมาให้ Socket — จะใช้โพลลิ่งแทน",
      statusSending: "กำลังส่ง…",
      statusFailed: "ส่งไม่สำเร็จ",
      retry: "ลองอีกครั้ง",
      remove: "ลบ",
      removeFileTitle: "เอาไฟล์นี้ออก",
      pickLeftToStart: "เลือกบทสนทนาด้านซ้ายเพื่อเริ่มต้น",
      sortedAll: "เราได้จัดเรียงบทสนทนาทั้งหมดไว้ให้แล้ว",
      tagImage: "[รูปภาพ]",
      tagAudio: "[เสียง]",
      tagVideo: "[วิดีโอ]",
      tagOther: (t) => `[${t}]`,
      copyTextTitle: "คัดลอกข้อความ",
      searching: "กำลังค้นหา…",
      noResults: "ไม่พบผลลัพธ์",
      usLabel: "เรา",
      customerLabel: "ลูกค้า",
      openInConversation: "เปิดในบทสนทนา",
      noTextHasAttachments: "(ไม่มีข้อความ — มีไฟล์แนบ)",
      filesTabs: { all: "ทั้งหมด", image: "รูปภาพ", video: "วิดีโอ", audio: "เสียง", file: "เอกสาร" },
      searchFilesPlaceholder: "ค้นหาชื่อไฟล์…",
      clearText: "ล้าง",
      noFilesMatch: "ยังไม่มีไฟล์ตรงตามเงื่อนไข",
      view: "ดู",
      open: "เปิด",
      download: "โหลด",
      close: "ปิด",
      maxFiles: (n) => `แนบได้สูงสุด ${n} ไฟล์ต่อครั้ง`,
      fileTooLarge: (name, mb) => `"${name}" ใหญ่เกิน ${mb}MB`,
    },
    en: {
      headerTitle: "Inbox",
      headerSubtitle: "Manage conversations smoothly and reply instantly",
      topSearchPlaceholder: "Search… (press Enter)",
      showResultsTitle: "Show search results",
      results: "Results",
      searchThisPeerOnlyTitle: "Search only the selected conversation",
      searchThisPeerOnly: "This chat only",
      openAllFilesTitle: "Open all files in this conversation",
      conversations: "Conversations",
      conversationsHelp: "Pick a conversation to review details and reply",
      searchUsersGroups: "Search users/groups...",
      noInbox: "No messages",
      noSearchResults: "No results",
      filesAll: "All files",
      markAsRead: "Mark as read",
      deleteConversation: "Delete conversation",
      groupChat: "Group chat",
      privateChat: "Direct chat",
      updatedAt: "Updated",
      polling: "Polling",
      unreadOnly: "Unread only",
      refresh: "Refresh",
      refreshedToastTitle: "Refresh",
      refreshedToastBody: "Updated to latest",
      replyPlaceholder: "Type a reply… (Shift+Enter for newline)",
      attachFile: "Attach file",
      clear: "Clear input and attachments",
      send: "Send",
      sending: "Sending…",
      toastCopyOk: "Copied",
      toastCopyFail: "Copy failed",
      toastRealtimeOk: "Realtime connected",
      toastRealtimeWarn: "Realtime failed; using polling",
      toastRealtimeNoToken: "No token provided for Socket — using polling",
      statusSending: "Sending…",
      statusFailed: "Failed to send",
      retry: "Retry",
      remove: "Remove",
      removeFileTitle: "Remove this file",
      pickLeftToStart: "Select a conversation on the left to start",
      sortedAll: "We’ve sorted all conversations for you",
      tagImage: "[Image]",
      tagAudio: "[Audio]",
      tagVideo: "[Video]",
      tagOther: (t) => `[${t}]`,
      copyTextTitle: "Copy text",
      searching: "Searching…",
      noResults: "No results",
      usLabel: "You",
      customerLabel: "Customer",
      openInConversation: "Open in conversation",
      noTextHasAttachments: "(No text — has attachments)",
      filesTabs: { all: "All", image: "Images", video: "Videos", audio: "Audio", file: "Files" },
      searchFilesPlaceholder: "Search filenames…",
      clearText: "Clear",
      noFilesMatch: "No files match the filters",
      view: "View",
      open: "Open",
      download: "Download",
      close: "Close",
      maxFiles: (n) => `You can attach up to ${n} files per send`,
      fileTooLarge: (name, mb) => `"${name}" exceeds ${mb}MB`,
    },
  };
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'th');
  const t = lang[language] || lang.th;
  useEffect(() => {
    const handleLanguageChange = (e) => setLanguage(e.detail || localStorage.getItem('language') || 'th');
    const handleStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
    window.addEventListener('language-changed', handleLanguageChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('language-changed', handleLanguageChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);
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
  // Search users/groups in inbox list
  const [listSearch, setListSearch] = useState("");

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

  const filteredInbox = useMemo(() => {
    const q = (listSearch || "").toLowerCase().trim();
    if (!q) return inbox;
    return inbox.filter((it) => {
      const label = (it.label || "").toLowerCase();
      const pid = (it.peerId || "").toLowerCase();
      const typ = (it.type || "").toLowerCase();
      return (
        label.includes(q) ||
        pid.includes(q) ||
        typ.includes(q)
      );
    });
  }, [inbox, listSearch]);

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
      api.patch("/linegroup/mark-read", { peerId: active }).then(fetchInbox).catch(() => { });
    }
  }, [active, fetchThread, fetchInbox]);

  // ===== Realtime via Socket.IO (JWT-aware) =====
  const MERGE_TOL_MS = 15000; // จับคู่ bubble ภายใน 15s
  // helper: รวมไฟล์โดยกันซ้ำตาม kind+url/name
  const mergeAttachments = React.useCallback((oldArr = [], newArr = []) => {
    const key = (a) => `${a.kind}:${a.url || a.name}`;
    const map = new Map();
    [...oldArr, ...newArr].forEach((a) => map.set(key(a), a));
    return Array.from(map.values());
  }, []);

  useEffect(() => {
    if (!token) {
      pushToast("warning", t.toastRealtimeNoToken, "Realtime");
      return;
    }

    const s = io(SOCKET_URL, {
      transports: ["websocket"],
      withCredentials: true,
      auth: { token },
      extraHeaders: { Authorization: `Bearer ${token}` },
    });

    s.on("connect", () => {
      pushToast("info", t.toastRealtimeOk);
    });
    s.on("connect_error", (err) => {
      pushToast("warning", t.toastRealtimeWarn);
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
          ev.message_type === "image" ? t.tagImage :
            ev.message_type === "audio" ? t.tagAudio :
              ev.message_type === "video" ? t.tagVideo :
                ev.message_type && ev.message_type !== "text" ? (typeof t.tagOther === 'function' ? t.tagOther(ev.message_type) : `[${ev.message_type}]`) :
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
        let atts = [];
        if (ev.file_path) {
          const url = `${API_ROOT}${ev.file_path}`;
          const rawName = String(ev.file_path).split("/").pop() || "";
          // เดาชื่อจากข้อความ [file] xxx.pdf เฉพาะเคสที่ชื่อเป็น system/bin
          const guess = inferFilenameFromText(ev.message_type, ev.text);
          const finalName =
            (guess && (looksLikeSystemBin(rawName) || rawName.toLowerCase().endsWith(".bin")))
              ? guess
              : rawName;
          if (ev.message_type === "image") atts.push({ kind: "image", url, name: rawName, downloadName: finalName });
          else if (ev.message_type === "audio") atts.push({ kind: "audio", url, name: rawName, downloadName: finalName });
          else if (ev.message_type === "video") atts.push({ kind: "video", url, name: rawName, downloadName: finalName });
          else atts.push({ kind: "file", url, name: rawName, downloadName: finalName });
        }
      } catch (e) {
        console.warn("new_message handler error:", e);
      }
    });

    return () => { try { s.close(); } catch { } };
  }, [SOCKET_URL, token, active, API_ROOT, avatarCache, bigMap, idType, scrollToBottom, pushToast, t.toastRealtimeOk, t.toastRealtimeWarn]);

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
          pushToast("warning", (typeof t.maxFiles === 'function' ? t.maxFiles(MAX_FILES) : String(t.maxFiles)));
          break;
        }
        if (f.size > MAX_SIZE) {
          const mb = Math.round(MAX_SIZE / (1024 * 1024));
          pushToast("warning", (typeof t.fileTooLarge === 'function' ? t.fileTooLarge(f.name, mb) : String(t.fileTooLarge)));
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
      pushToast("success", t.toastCopyOk);
    } catch {
      pushToast("warning", t.toastCopyFail);
    }
  }, [pushToast, t.toastCopyOk, t.toastCopyFail]);

  const theme = useMemo(
    () => ({
      background: "#f4f7fb",
      surface: "#ffffff",
      subtleSurface: "#f1f5f9",
      highlight: "#dbeafe",
      gradient: "linear-gradient(135deg, #2563eb 0%, #7c3aed 100%)",
      gradientSoft: "linear-gradient(180deg, rgba(37,99,235,0.08) 0%, rgba(124,58,237,0.08) 100%)",
      accent: "#2563eb",
      textMuted: "#64748b",
    }),
    []
  );

  const cardShadow = "0 22px 45px rgba(15, 23, 42, 0.08)";

  const activeInfo = useMemo(() => inbox.find((x) => x.peerId === active), [inbox, active]);
  const activeAvatar = active ? avatarCache?.[active]?.url || activeInfo?.pictureUrl : null;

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

      <div
        className="card border-0 overflow-hidden"
        style={{ borderRadius: 24, background: theme.surface, boxShadow: cardShadow }}
      >
        <div
          className="card-header border-0"
          style={{ background: theme.gradient, color: "#fff", padding: "1.5rem" }}
        >
          <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-circle bg-white bg-opacity-25"
                style={{ width: 48, height: 48 }}
              >
                <i className="bi bi-inbox-fill fs-4" />
              </div>
              <div>
                <div className="fw-semibold fs-5">{t.headerTitle}</div>
                <div className="small text-white-50">{t.headerSubtitle}</div>
              </div>
            </div>

            <div className="d-flex flex-wrap align-items-center gap-2 justify-content-lg-end">
              {/* Search input */}
              <div
                className="input-group input-group-sm shadow-sm rounded-pill"
                style={{
                  width: 280,
                  height: 40,
                  overflow: "hidden",
                  background: "rgba(255,255,255,0.18)",
                  backdropFilter: "blur(8px)",
                }}
              >
                <span
                  className="input-group-text border-0 bg-transparent px-3"
                  style={{ color: "rgba(255,255,255,0.8)", height: 40, display: "flex", alignItems: "center" }}
                >
                  <i className="bi bi-search" />
                </span>
                <input
                  type="text"
                  className="form-control border-0 bg-transparent text-white"
                  style={{
                    height: 40,
                    paddingTop: 0,
                    paddingBottom: 0,
                    boxShadow: "none",
                    outline: "none",
                    caretColor: "#fff",
                  }}
                  placeholder={t.topSearchPlaceholder}
                  value={searchQ}
                  onChange={onSearchInput}
                  onKeyDown={(e) => { if (e.key === "Enter") runSearch(searchQ, searchPeerOnly); }}
                />
                <button
                  type="button"
                  className="btn btn-sm text-white px-3"
                  style={{ background: "rgba(255,255,255,0.24)", border: 0, height: 40, display: "flex", alignItems: "center" }}
                  onClick={openSearch}
                  title={t.showResultsTitle}
                >
                  {t.results}
                </button>
              </div>
              <div className="form-check form-check-inline m-0 d-flex align-items-center" style={{ color: "rgba(255,255,255,0.75)" }}>
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="searchPeerOnly"
                  checked={searchPeerOnly}
                  onChange={(e) => {
                    setSearchPeerOnly(e.target.checked);
                    if (searchQ) runSearch(searchQ, e.target.checked);
                  }}
                  title={t.searchThisPeerOnlyTitle}
                />
                <label className="form-check-label small" htmlFor="searchPeerOnly">{t.searchThisPeerOnly}</label>
              </div>

              {/* Files button */}
              <button
                className="btn btn-sm btn-light text-primary"
                style={{ borderRadius: 999 }}
                onClick={openFilesModal}
                disabled={!active}
                title={t.openAllFilesTitle}
              >
                <i className="bi bi-folder2-open me-1" />
                {t.filesAll}
              </button>

              {/* Poll & Unread */}
              <div className="d-flex align-items-center gap-2" style={{ color: "rgba(255,255,255,0.75)" }}>
                <div className="form-check form-switch m-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="pollingToggle"
                    checked={poll}
                    onChange={(e) => setPoll(e.target.checked)}
                    title="เปิด/ปิดรีเฟรชอัตโนมัติทุก 10 วินาที"
                  />
                  <label className="form-check-label small" htmlFor="pollingToggle">
                    {t.polling}
                  </label>
                </div>

                <div className="form-check m-0">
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
                    {t.unreadOnly}
                  </label>
                </div>
              </div>

              <button
                className="btn btn-sm btn-outline-light text-white"
                style={{ borderRadius: 999 }}
                onClick={() => {
                  fetchInbox();
                  if (active) fetchThread(active);
                  pushToast("info", t.refreshedToastBody, t.refreshedToastTitle);
                }}
                disabled={loading}
              >
                <i className="bi bi-arrow-repeat me-1" /> {t.refresh}
              </button>
            </div>
          </div>
        </div>

        <div className="card-body" style={{ background: theme.gradientSoft }}>
          <div className="row g-4">
            {/* ซ้าย: รายชื่อบทสนทนา */}
            <div className="col-12 col-lg-4">
              <div
                className="h-100 d-flex flex-column gap-3"
                style={{
                  background: theme.surface,
                  borderRadius: 20,
                  padding: "1.25rem",
                  boxShadow: "0 18px 40px rgba(15,23,42,0.06)",
                  minHeight: 480,
                }}
              >
                <div className="d-flex align-items-center justify-content-between">
                  <div className="fw-semibold text-secondary">{t.conversations}</div>
                  <span className="badge rounded-pill text-bg-light text-primary border border-light">
                    {inbox.length}
                  </span>
                </div>
                <div className="small" style={{ color: theme.textMuted }}>{t.conversationsHelp}</div>
                {/* Search users/groups in inbox list (pill design) */}
                <div
                  className="d-flex align-items-center w-100"
                  style={{
                    maxWidth: 360,
                    height: 40,
                    borderRadius: 999,
                    paddingInline: 12,
                    background: "rgba(74, 90, 143, 0.14)", // soft teal like the sample
                    boxShadow: "inset 0 0 0 1px rgba(17, 132, 247, 0.07)",
                  }}
                >
                  <i className="bi bi-search" style={{ color: "rgba(255,255,255,0.85)" }} />
                  <input
                    type="text"
                    className="form-control border-0 bg-transparent"
                    placeholder={t.searchUsersGroups}
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    style={{
                      height: 38,
                      paddingTop: 0,
                      paddingBottom: 0,
                      marginBottom: 0,
                      marginLeft: 10,
                      boxShadow: "none",
                      outline: "none",
                      color: "#0f172a",
                    }}
                  />
                </div>
                <div
                  style={{ maxHeight: 420, overflow: "auto", paddingRight: 4 }}
                  className="d-flex flex-column gap-2"
                >
                  {filteredInbox.length === 0 && (
                    <div
                      className="text-muted small text-center py-4 rounded"
                      style={{ background: theme.subtleSurface }}
                    >
                      {listSearch ? t.noSearchResults : t.noInbox}
                    </div>
                  )}
                  {filteredInbox.map((it) => {
                    const selected = active === it.peerId;
                    const ava = avatarCache?.[it.peerId]?.url || it.pictureUrl;
                    return (
                      <button
                        key={it.peerId}
                        className="w-100 border-0 text-start p-3 d-flex align-items-center gap-3"
                        onClick={() => setActive(it.peerId)}
                        style={{
                          borderRadius: 18,
                          background: selected
                            ? "linear-gradient(135deg, rgba(37,99,235,0.16), rgba(124,58,237,0.18))"
                            : "rgba(241,245,249,0.85)",
                          boxShadow: selected
                            ? "0 12px 30px rgba(37,99,235,0.25)"
                            : "0 8px 22px rgba(15,23,42,0.08)",
                          color: "#0f172a",
                          transition: "transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease",
                          transform: selected ? "translateY(-2px)" : "translateY(0)",
                        }}
                      >
                        {ava ? (
                          <img
                            src={ava}
                            alt=""
                            width={44}
                            height={44}
                            className="rounded-circle object-fit-cover"
                            style={{ boxShadow: "0 6px 18px rgba(15,23,42,0.18)" }}
                          />
                        ) : (
                          <div
                            className="rounded-circle d-inline-flex align-items-center justify-content-center"
                            style={{
                              width: 44,
                              height: 44,
                              background: selected ? "rgba(255,255,255,0.4)" : "rgba(148,163,184,0.25)",
                              color: selected ? "#1d4ed8" : "#475569",
                              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.3)",
                            }}
                          >
                            <i className={`bi ${it.type === "group" ? "bi-people" : "bi-person"}`} />
                          </div>
                        )}
                        <div className="text-start" style={{ flex: 1, minWidth: 0 }}>
                          <div className="fw-semibold text-truncate">{it.label || "ไม่ระบุ"}</div>
                          <div
                            className="small text-truncate"
                            style={{ color: selected ? "rgba(15,23,42,0.7)" : theme.textMuted }}
                          >
                            {it.lastText || "—"}
                          </div>
                        </div>
                        <div className="text-end">
                          <div className="small" style={{ color: selected ? "rgba(15,23,42,0.65)" : theme.textMuted }}>
                            {fmt(it.lastAt)}
                          </div>
                          {it.unread ? (
                            <span
                              className="badge rounded-pill"
                              style={{
                                background: "linear-gradient(135deg, #ef4444, #f97316)",
                                color: "#fff",
                                boxShadow: "0 10px 25px rgba(239,68,68,0.35)",
                              }}
                            >
                              {it.unread}
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ขวา: ไทม์ไลน์ + กล่องตอบ */}
            <div className="col-12 col-lg-8">
              {active ? (
                <>
                  <div
                    className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3 mb-3"
                    style={{
                      background: theme.surface,
                      borderRadius: 18,
                      padding: "1rem 1.25rem",
                      boxShadow: "0 16px 32px rgba(15,23,42,0.08)",
                    }}
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-circle d-inline-flex align-items-center justify-content-center"
                        style={{
                          width: 58,
                          height: 58,
                          background: "linear-gradient(135deg, rgba(37,99,235,0.2), rgba(124,58,237,0.2))",
                          boxShadow: "0 10px 25px rgba(37,99,235,0.25)",
                          overflow: "hidden",
                        }}
                      >
                        {activeAvatar ? (
                          <img
                            src={activeAvatar}
                            alt=""
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : (
                          <i className={`bi ${activeInfo?.type === "group" ? "bi-people" : "bi-person"} fs-4 text-primary`} />
                        )}
                      </div>
                      <div>
                        <div className="fw-semibold fs-5">{activeInfo?.label || active}</div>
                        <div className="small" style={{ color: theme.textMuted }}>
                          {activeInfo?.type === "group" ? t.groupChat : t.privateChat}
                          {activeInfo?.lastAt ? (
                            <span> · {t.updatedAt} {fmt(activeInfo.lastAt)}</span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        className="btn btn-sm btn-outline-primary"
                        style={{ borderRadius: 999, boxShadow: "0 6px 18px rgba(37,99,235,0.18)", background: "#fff" }}
                        onClick={markActiveAsRead}
                      >
                        <i className="bi bi-envelope-open me-1" /> {t.markAsRead}
                      </button>
                      <button
                        className="btn btn-sm btn-outline-danger"
                        style={{ borderRadius: 999 }}
                        onClick={deleteActivePeer}
                      >
                        <i className="bi bi-trash me-1" /> {t.deleteConversation}
                      </button>
                    </div>
                  </div>

                  <div
                    ref={threadBoxRef}
                    style={{
                      height: 420,
                      overflow: "auto",
                      borderRadius: 24,
                      padding: "1.5rem",
                      background: "linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(226,232,240,0.75) 100%)",
                      border: "1px solid rgba(148,163,184,0.16)",
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6)",
                    }}
                    onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
                    }}
                  >
                    {thread.length === 0 && (
                      <div className="text-center text-muted py-5">
                        <i className="bi bi-chat-square-dots display-6 d-block mb-2" />
                      <div className="fw-semibold">{language === 'th' ? 'ยังไม่มีข้อความในบทสนทนานี้' : 'No messages in this conversation yet'}</div>
                      <div className="small">{language === 'th' ? 'เริ่มต้นการสนทนาโดยพิมพ์ข้อความด้านล่าง' : 'Start the conversation by typing below'}</div>
                      </div>
                    )}
                    {thread.map((m) => {
                      const isOut = m.dir === "out";
                      const isHighlighted = highlightId === m.id;
                      const bubbleStyle = {
                        maxWidth: "70%",
                        background: isOut
                          ? "linear-gradient(135deg, rgba(37,99,235,0.85), rgba(14,116,144,0.85))"
                          : "rgba(255,255,255,0.92)",
                        color: isOut ? "#fff" : "#0f172a",
                        padding: "12px 16px",
                        borderRadius: isOut ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                        boxShadow: isOut
                          ? "0 18px 35px rgba(37,99,235,0.25)"
                          : "0 12px 24px rgba(15,23,42,0.08)",
                        border: m.status === "error"
                          ? "1px solid rgba(239,68,68,0.7)"
                          : "1px solid rgba(148,163,184,0.18)",
                        backdropFilter: "blur(6px)",
                        outline: isHighlighted ? "2px solid rgba(250,204,21,0.65)" : "none",
                        transition: "transform 0.25s ease, box-shadow 0.25s ease, outline 0.25s ease",
                        transform: isHighlighted ? "translateY(-2px)" : "translateY(0)",
                      };

                      return (
                        <div
                          key={m.id}
                          data-mid={m.id}
                          className={`d-flex ${isOut ? "justify-content-end" : ""} mb-2`}
                        >
                          <div style={bubbleStyle} className="position-relative">
                            {/* action bar */}
                            <div className="d-flex align-items-center gap-2 mb-2" style={{ opacity: isOut ? 0.85 : 0.65 }}>
                              <span
                                className="badge rounded-pill"
                                style={{
                                  background: isOut ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.2)",
                                  color: isOut ? "#fff" : "#475569",
                                  border: "none",
                                }}
                              >
                                {m.messageType === "image" ? (t.filesTabs.image || "Image") :
                                  m.messageType === "audio" ? (t.filesTabs.audio || "Audio") :
                                    m.messageType === "video" ? (t.filesTabs.video || "Video") :
                                      m.messageType === "flex" ? "Flex" : (language === 'th' ? "ข้อความ" : "Text")}
                              </span>
                              {!!m.text && (
                                <button
                                  className="btn btn-sm py-0 px-2"
                                  style={{
                                    background: isOut ? "rgba(255,255,255,0.22)" : "rgba(148,163,184,0.15)",
                                    color: isOut ? "#fff" : "#475569",
                                    border: "none",
                                    borderRadius: 999,
                                  }}
                                  title={t.copyTextTitle}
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
                                            loading="lazy"
                                            alt={a.downloadName || a.name || "img"}
                                            style={{
                                              width: 160,
                                              height: 110,
                                              objectFit: "cover",
                                              borderRadius: 12,
                                              border: "1px solid rgba(148,163,184,0.25)",
                                              boxShadow: "0 8px 20px rgba(15,23,42,0.12)",
                                            }}
                                          />
                                        </button>
                                        <a
                                          href={a.url}
                                          download={a.downloadName || a.name}
                                          className="btn btn-sm mt-1"
                                          style={{
                                            borderRadius: 999,
                                            background: isOut ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.15)",
                                            color: isOut ? "#fff" : "#334155",
                                            border: "none",
                                          }}
                                        >
                                          <i className="bi bi-download me-1" /> {t.download}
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
                                            className="btn btn-sm"
                                            style={{
                                              borderRadius: 999,
                                              background: isOut ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.15)",
                                              color: isOut ? "#fff" : "#334155",
                                              border: "none",
                                            }}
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
                                            className="btn btn-sm"
                                            style={{
                                              borderRadius: 999,
                                              background: isOut ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.15)",
                                              color: isOut ? "#fff" : "#334155",
                                              border: "none",
                                            }}
                                            onClick={() => setVideoMeta({ url: a.url, name: a.downloadName || a.name })}
                                          >
                                            <i className="bi bi-play-circle me-1" /> {t.view}
                                          </button>
                                          <a
                                            className="btn btn-sm"
                                            style={{
                                              borderRadius: 999,
                                              background: isOut ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.15)",
                                              color: isOut ? "#fff" : "#334155",
                                              border: "none",
                                            }}
                                            href={a.url}
                                            download={a.downloadName || a.name}
                                            >
                                            <i className="bi bi-download me-1" /> {t.download}
                                          </a>
                                        </div>
                                      </div>
                                    );
                                  }
                                  // file (pdf/อื่นๆ)
                                  const isPdf = (a.downloadName || a.name || "").toLowerCase().endsWith(".pdf");
                                  return (
                                    <div key={idx} className="d-flex align-items-center gap-2 flex-wrap">
                                      <a
                                        href={a.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="btn btn-sm"
                                        style={{
                                          borderRadius: 999,
                                          background: isOut ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.15)",
                                          color: isOut ? "#fff" : "#334155",
                                          border: "none",
                                        }}
                                        title={t.open}
                                      >
                                        <i className="bi bi-paperclip me-1" />
                                        <span className="text-truncate" style={{ maxWidth: 220 }}>
                                          {a.downloadName || a.name || "ไฟล์แนบ"}
                                        </span>
                                      </a>
                                      {isPdf && (
                                        <button
                                          className="btn btn-sm"
                                          style={{
                                            borderRadius: 999,
                                            background: isOut ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.15)",
                                            color: isOut ? "#fff" : "#334155",
                                            border: "none",
                                          }}
                                          onClick={() => setViewerMeta({ url: a.url, name: a.downloadName || a.name })}
                                        >
                                          <i className="bi bi-eye me-1" /> {t.view}
                                        </button>
                                      )}
                                      <a
                                        href={a.url}
                                        download={a.downloadName || a.name}
                                        className="btn btn-sm"
                                        style={{
                                          borderRadius: 999,
                                          background: isOut ? "rgba(255,255,255,0.25)" : "rgba(148,163,184,0.15)",
                                          color: isOut ? "#fff" : "#334155",
                                          border: "none",
                                        }}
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
                              <div className="small" style={{ color: isOut ? "rgba(255,255,255,0.75)" : theme.textMuted }}>
                                {fmt(m.at)}
                              </div>
                              {isOut && m.status === "sending" && (
                                <span className="small d-inline-flex align-items-center gap-1">
                                  <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true" />
                                  <span style={{ color: isOut ? "rgba(255,255,255,0.75)" : theme.textMuted }}>{t.statusSending}</span>
                                </span>
                              )}
                              {isOut && m.status === "error" && (
                                <span className="small d-inline-flex align-items-center gap-2">
                                  <span className="badge text-bg-danger">{t.statusFailed}</span>
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    style={{
                                      borderRadius: 999,
                                      background: "rgba(248,113,113,0.2)",
                                      color: "#b91c1c",
                                      border: "none",
                                    }}
                                    onClick={() => retrySend(m)}
                                  >
                                    <i className="bi bi-arrow-repeat me-1" />
                                    {t.retry}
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
                  <div className="mt-3">
                    {/* ไฟล์ที่จะแนบ */}
                    {replyFiles.length > 0 && (
                      <div className="mb-3 d-flex flex-wrap gap-2">
                        {replyFiles.map((f) => (
                          <div
                            key={f.id}
                            className="rounded-4 p-2 d-flex align-items-center gap-2"
                            style={{
                              background: "rgba(15,23,42,0.04)",
                              border: "1px solid rgba(148,163,184,0.2)",
                              minWidth: 220,
                            }}
                          >
                            {f.kind === "image" ? (
                              <img
                                src={f.dataUrl}
                                alt={f.name}
                                style={{ width: 68, height: 48, objectFit: "cover", borderRadius: 8 }}
                              />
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
                            <button
                              className="btn btn-sm btn-outline-danger ms-1"
                              style={{ borderRadius: 999 }}
                              onClick={() => removeReplyFile(f.id)}
                              title={t.removeFileTitle}
                            >
                              {t.remove}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div
                      className="d-flex flex-wrap gap-2 align-items-end"
                      style={{
                        background: theme.surface,
                        borderRadius: 18,
                        padding: "1rem",
                        boxShadow: "0 16px 34px rgba(15,23,42,0.08)",
                      }}
                    >
                      <textarea
                        className="form-control border-0"
                        placeholder={t.replyPlaceholder}
                        value={reply}
                        onChange={(e) => setReply(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            sendReply();
                          }
                          // If Shift+Enter, allow default behavior to insert newline
                        }}
                        disabled={sending}
                        rows={2}
                        style={{ resize: "vertical" }}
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
                        style={{ borderRadius: 999 }}
                        onClick={() => fileInputRef.current?.click()}
                        title={t.attachFile}
                        disabled={sending}
                      >
                        <i className="bi bi-paperclip" />
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        style={{ borderRadius: 999 }}
                        onClick={clearReplyArea}
                        title={t.clear}
                        disabled={sending || (!reply && replyFiles.length === 0)}
                      >
                        <i className="bi bi-x-circle" />
                      </button>
                      <button
                        className="btn btn-primary"
                        style={{ borderRadius: 999, boxShadow: "0 12px 24px rgba(37,99,235,0.35)" }}
                        onClick={sendReply}
                        disabled={sending}
                      >
                        {sending ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />{t.sending}
                          </>
                        ) : (
                          <>
                            <i className="bi bi-cursor-fill me-1" /> {t.send}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div
                  className="text-center text-muted"
                  style={{
                    background: theme.surface,
                    borderRadius: 20,
                    padding: "3rem 1.5rem",
                    boxShadow: "0 18px 40px rgba(15,23,42,0.08)",
                  }}
                >
                  <i className="bi bi-chat-left-text display-6 d-block mb-3 text-primary" />
                  <div className="fw-semibold">{t.pickLeftToStart}</div>
                  <div className="small">{t.sortedAll}</div>
                </div>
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
                  {t.results}
                </h6>
                <button className="btn-close" onClick={closeSearch} />
              </div>
              <div className="modal-body" style={{ maxHeight: "70vh", overflow: "auto" }}>
                {searchLoading && (
                  <div className="text-center text-muted my-3">
                    <span className="spinner-border spinner-border-sm me-2" /> {t.searching}
                  </div>
                )}
                {!searchLoading && searchResults.length === 0 && (
                  <div className="text-muted small">{t.noResults}</div>
                )}
                {searchResults.map((r) => (
                  <div key={`${r.peerId}-${r.id}`} className="border rounded p-2 mb-2">
                    <div className="d-flex justify-content-between align-items-center">
                      <div className="small">
                        <span className="badge text-bg-secondary me-2">{r.dir === "out" ? t.usLabel : t.customerLabel}</span>
                        <span className="text-muted">{fmt(r.at)}</span>
                      </div>
                      <button className="btn btn-sm btn-outline-primary" onClick={() => jumpToMessage(r)} title={t.openInConversation}>
                        {t.open}
                      </button>
                    </div>
                    <div className="mt-1">
                      {r.text ? (
                        <div className="small" style={{ whiteSpace: "pre-wrap" }}>{r.text}</div>
                      ) : (
                        <span className="small text-muted">{t.noTextHasAttachments}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="modal-footer">
                <button className="btn btn-light" onClick={closeSearch}>{t.close}</button>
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
                  <i className="bi bi-folder2-open" /> {t.filesAll}
                  <span className="badge text-bg-secondary ms-2">{filteredFiles.length}</span>
                </h6>
                <button className="btn-close" onClick={closeFilesModal} />
              </div>
              <div className="modal-body" style={{ maxHeight: "72vh", overflow: "auto" }}>
                <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                  <div className="btn-group btn-group-sm" role="group" aria-label="tabs">
                    {["all", "image", "video", "audio", "file"].map(tab => (
                      <button
                        key={tab}
                        className={`btn btn-${filesTab === tab ? "primary" : "outline-secondary"}`}
                        onClick={() => setFilesTab(tab)}
                      >
                        {tab === "all" ? t.filesTabs.all : tab === "image" ? t.filesTabs.image : tab === "video" ? t.filesTabs.video : tab === "audio" ? t.filesTabs.audio : t.filesTabs.file}
                      </button>
                    ))}
                  </div>
                  <div className="input-group input-group-sm" style={{ width: 300 }}>
                    <span className="input-group-text"><i className="bi bi-search" /></span>
                    <input
                      className="form-control"
                      placeholder={t.searchFilesPlaceholder}
                      value={filesQ}
                      onChange={(e) => setFilesQ(e.target.value)}
                    />
                    {filesQ && (
                      <button className="btn btn-outline-secondary" onClick={() => setFilesQ("")}>
                        {t.clearText}
                      </button>
                    )}
                  </div>
                </div>

                {filteredFiles.length === 0 && (
                  <div className="text-muted small">{t.noFilesMatch}</div>
                )}

                <div className="row g-3">
                  {filteredFiles.map((f) => {
                    const ext = (f.downloadName || f.name || "").toLowerCase();
                    const isPdf = ext.endsWith(".pdf");
                    if (f.kind === "image") {
                      return (
                        <div key={f.id} className="col-12 col-sm-6 col-md-4 col-lg-3">
                          <div className="card h-100">
                            <img src={f.url} loading="lazy" alt={f.downloadName || f.name} className="card-img-top" style={{ height: 160, objectFit: "cover" }} />
                            <div className="card-body p-2 d-flex flex-column">
                              <div className="small text-truncate" title={f.downloadName || f.name}><i className="bi bi-image me-1" />{f.downloadName || f.name}</div>
                              <div className="text-muted small">{fmt(f.at)}</div>
                              <div className="mt-2 d-flex flex-wrap gap-2">
                                <button className="btn btn-sm btn-outline-primary" onClick={() => setViewerMeta({ url: f.url, name: f.downloadName || f.name })}>
                                  <i className="bi bi-eye me-1" /> {t.view}
                                </button>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} target="_blank" rel="noreferrer">
                                  <i className="bi bi-box-arrow-up-right me-1" /> {t.open}
                                </a>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} download={f.downloadName || f.name}>
                                  <i className="bi bi-download me-1" /> {t.download}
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
                                  <i className="bi bi-play-circle me-1" /> {t.view}
                                </button>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} target="_blank" rel="noreferrer">
                                  <i className="bi bi-box-arrow-up-right me-1" /> {t.open}
                                </a>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} download={f.downloadName || f.name}>
                                  <i className="bi bi-download me-1" /> {t.download}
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
                                  <i className="bi bi-box-arrow-up-right me-1" /> {t.open}
                                </a>
                                <a className="btn btn-sm btn-outline-secondary" href={f.url} download={f.downloadName || f.name}>
                                  <i className="bi bi-download me-1" /> {t.download}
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
                                  <i className="bi bi-eye me-1" /> {t.view}
                                </button>
                              )}
                              <a className="btn btn-sm btn-outline-secondary" href={f.url} target="_blank" rel="noreferrer">
                                <i className="bi bi-box-arrow-up-right me-1" /> {t.open}
                              </a>
                              <a className="btn btn-sm btn-outline-secondary" href={f.url} download={f.downloadName || f.name}>
                                <i className="bi bi-download me-1" /> {t.download}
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
                <button className="btn btn-light" onClick={closeFilesModal}>{t.close}</button>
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
                  <i className="bi bi-download me-1" /> {t.download}
                </a>
                <button className="btn btn-light" onClick={() => setViewerMeta(null)}>{t.close}</button>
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
                  <i className="bi bi-download me-1" /> {t.download}
                </a>
                <button className="btn btn-light" onClick={() => setVideoMeta(null)}>{t.close}</button>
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
                  <i className="bi bi-download me-1" /> {t.download}
                </a>
                <button className="btn btn-light" onClick={() => setAudioMeta(null)}>{t.close}</button>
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
