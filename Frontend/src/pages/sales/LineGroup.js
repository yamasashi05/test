// App.jsx — LINE Group Sender (with profile avatars)
// React + Bootstrap + react-window + fuse.js

import React, {
  useMemo,
  useRef,
  useState,
  useEffect,
  useCallback,
} from "react";
import Fuse from "fuse.js";
import { FixedSizeList as VList } from "react-window";

const fmtBytes = (n) => {
  if (!n && n !== 0) return "";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0;
  let x = n;
  while (x >= 1024 && i < u.length - 1) {
    x /= 1024;
    i++;
  }
  return `${x.toFixed(i ? 1 : 0)} ${u[i]}`;
};


// === Variable insert helpers ===
const VAR_TOKENS = [
  { key: "group_label", label: "group_label", hint: "ชื่อที่แสดงของปลายทาง" },
  { key: "group_id", label: "group_id", hint: "ID ของปลายทาง" },
  { key: "date", label: "date", hint: "วันที่ย่อ" },
  { key: "time", label: "time", hint: "เวลา HH:MM" },
  { key: "today", label: "today", hint: "วันที่แบบยาว" },
  { key: "now", label: "now", hint: "วัน+เวลา" },
  { key: "ts", label: "ts", hint: "ISO timestamp" },
  { key: "n", label: "n", hint: "ขึ้นบรรทัดใหม่" },
];
const tokenToSnippet = (key) =>
  key === "newline" || key === "n" ? "{{" + key + "}}" : " {{" + key + "}} ";

// === Humanize LINE API result ===
const safeParseJSON = (s) => {
  if (typeof s !== "string") return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};
const pickFirstDetail = (obj) => {
  const arr = Array.isArray(obj?.details) ? obj.details : [];
  const d = arr[0] || null;
  if (!d) return null;
  const prop = d.property ? ` (${d.property})` : "";
  return `${d.message || "รายละเอียดย่อยไม่ระบุ"}${prop}`;
};
/** แปลงผลลัพธ์ให้เป็นประโยคที่คนทั่วไปเข้าใจ */
function humanizeResult(r, meta) {
  const label = meta?.label || "ปลายทางนี้";
  const st = r.status;
  const raw =
    typeof r.body === "string" ? r.body : JSON.stringify(r.body || {});
  const j = safeParseJSON(raw);
  const msg = j?.message || j?.error || null;
  const detail = pickFirstDetail(j);
  const tech = msg || detail ? [msg, detail].filter(Boolean).join(" — ") : null;

  if (st === "NET")
    return {
      summary: `เชื่อมต่อเครือข่ายล้มเหลว — ระบบติดต่อเซิร์ฟเวอร์ไม่ได้`,
      technical: raw,
    };

  const code = Number(st);
  if (r.ok && code >= 200 && code < 300)
    return { summary: `ส่งถึง “${label}” สำเร็จ`, technical: raw };

  let summary = "";
  switch (code) {
    case 400:
      summary = `รูปแบบข้อมูลหรือค่าใดค่าหนึ่งไม่ถูกต้อง`;
      break;
    case 401:
      summary = `Token ไม่ถูกต้อง/หมดอายุ - กรุณาตรวจสอบ Channel Access Token`;
      break;
    case 403:
      summary = `ไม่มีสิทธิ์ส่งถึง “${label}” - บอทอาจไม่ได้อยู่ในกลุ่มนี้หรือไม่มีสิทธิ์`;
      break;
    case 404:
      summary = `ไม่พบ “${label}” - ปลายทางอาจถูกลบ/ออกจากกลุ่ม`;
      break;
    case 409:
      summary = `คำขอชนกัน - มีการส่งซ้ำหรือขัดแย้งกัน`;
      break;
    case 413:
    case 414:
      summary = `ข้อความยาวเกินไปหรือคำขอใหญ่เกิน - กรุณาลดความยาวข้อความ/ไฟล์`;
      break;
    case 415:
      summary = `ชนิดข้อมูลไม่รองรับ - ตรวจชนิดคอนเทนต์`;
      break;
    case 429:
      summary = `ส่งถี่เกินไป - ระบบจำกัดอัตราการส่ง กรุณาลองใหม่ภายหลัง`;
      break;
    default:
      summary =
        code >= 500 && code <= 599
          ? `เซิร์ฟเวอร์ปลายทางมีปัญหา - กรุณาลองใหม่ภายหลัง`
          : `เกิดข้อผิดพลาด (${code})`;
  }
  return { summary, technical: tech ? raw : undefined };
}

// --- Small helpers ---
function useDebouncedValue(value, delay = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}
const rowHeight = 60; // px per item

function CopyIdButton({ id, disabled }) {
  const [ok, setOk] = React.useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(id || ""));
      setOk(true);
      setTimeout(() => setOk(false), 1000);
    } catch {}
  };
  return (
    <button
      className="btn btn-outline-secondary btn-sm"
      onClick={onCopy}
      disabled={disabled}
      title="คัดลอก ID (จะไม่แสดงให้เห็น)"
      aria-label="Copy ID"
    >
      <i className={`bi ${ok ? "bi-clipboard-check" : "bi-clipboard"}`} />
    </button>
  );
}
function TypeBadge({ type }) {
  return type === "group" ? (
    <span className="badge rounded-pill bg-primary">Group</span>
  ) : (
    <span className="badge rounded-pill bg-secondary">User</span>
  );
}

// เรียกเมื่อ token หรือ backendBase เปลี่ยน

// === Avatar cache helpers (localStorage) ===
const AVA_KEY = "line-group-sender-avatars"; // { [id]: { url, name, t } }
const loadAvatarCache = () => {
  try {
    return JSON.parse(localStorage.getItem(AVA_KEY) || "{}");
  } catch {
    return {};
  }
};
const saveAvatarCache = (map) => {
  try {
    localStorage.setItem(AVA_KEY, JSON.stringify(map));
  } catch {}
};

// === LINE profile endpoints ===
function profileEndpointOf(item) {
  if (!item?.id) return null;
  if (item.type === "user")
    return `https://api.line.me/v2/bot/profile/${item.id}`;
  if (item.type === "group")
    return `https://api.line.me/v2/bot/group/${item.id}/summary`;
  return null;
}

function AvatarIcon({ item, avatarUrl }) {
  const url = avatarUrl || "";
  const fallbackIcon = item.type === "group" ? "bi-people" : "bi-person";
  if (url) {
    return (
      <img
        src={url}
        alt="avatar"
        width={28}
        height={28}
        className="rounded-circle object-fit-cover"
        style={{ objectFit: "cover" }}
        onError={(e) => {
          e.currentTarget.style.display = "none";
        }}
      />
    );
  }
  return (
    <div
      className="d-inline-flex align-items-center justify-content-center rounded-circle"
      style={{
        width: 28,
        height: 28,
        background:
          item.type === "group"
            ? "rgba(13,110,253,.12)"
            : "rgba(108,117,125,.15)",
      }}
    >
      <i className={`bi ${fallbackIcon}`} />
    </div>
  );
}

// Virtualized row
function Row({ index, style, data }) {
  const item = data.items[index];
  const selected = data.selectedIds.has(item.id);
  const avatarUrl = data.avatarCache[item.id]?.url || "";
  const zebra = index % 2 === 1 ? "rgba(0,0,0,.025)" : "transparent";

  return (
    <div style={{ ...style, padding: "6px 10px", background: zebra }}>
      <div
        className="d-grid align-items-center pick-row"
        style={{
          gridTemplateColumns: "46px 1fr 116px 148px",
          gap: "0.5rem",
          minHeight: 46,
        }}
      >
        <div className="d-flex align-items-center justify-content-start">
          <input
            className="form-check-input"
            type="checkbox"
            id={`pick-${item.id}`}
            checked={selected}
            onChange={() => data.toggle(item)}
            disabled={data.sending}
          />
        </div>
        <label
          className="form-check-label text-truncate"
          htmlFor={`pick-${item.id}`}
          onDoubleClick={() => data.openRename(item)}
          title="ดับเบิลคลิกเพื่อเปลี่ยนชื่อ"
          style={{ cursor: "pointer", marginRight: "-2.5rem" }}
        >
          <div className="d-flex align-items-center gap-2">
            <AvatarIcon item={item} avatarUrl={avatarUrl} />
            <span className="fw-semibold text-truncate">
              {item.label || (
                <span className="text-muted fst-italic">ไม่ระบุ</span>
              )}
            </span>
          </div>
        </label>
        <div className="text-nowrap" style={{ marginLeft: "5rem" }}>
          <TypeBadge type={item.type} />
        </div>
        <div className="d-flex align-items-center justify-content-end gap-2">
          <button
            className="btn btn-outline-secondary btn-sm"
            onClick={() => data.openRename(item)}
            disabled={data.sending}
            title="เปลี่ยนชื่อ"
          >
            <i className="bi bi-pencil-square" />
          </button>
          <CopyIdButton id={item.id} disabled={data.sending} />
          <button
            className="btn btn-outline-danger btn-sm"
            onClick={() => data.remove(item)}
            disabled={data.sending}
            title="ลบ"
          >
            <i className="bi bi-trash" />
          </button>
        </div>
      </div>
    </div>
  );
}

function VirtualizedPicker({
  items,
  selectedIds,
  toggle,
  openRename,
  remove,
  sending,
  avatarCache,
}) {
  const height = Math.min(420, Math.max(rowHeight, items.length * rowHeight));
  const itemData = React.useMemo(
    () => ({
      items,
      selectedIds,
      toggle,
      openRename,
      remove,
      sending,
      avatarCache,
    }),
    [items, selectedIds, toggle, openRename, remove, sending, avatarCache]
  );
  return (
    <div className="overflow-hidden">
      <div
        className="px-3 py-2 small fw-semibold d-grid"
        style={{
          gridTemplateColumns: "46px 1fr 116px 148px",
          gap: "0.5rem",
          position: "sticky",
          top: 0,
          zIndex: 1,
          background: "rgba(0,0,0,.03)",
          backdropFilter: "blur(2px)",
        }}
      >
        <div className="text-muted">เลือก</div>
        <div className="text-muted">ชื่อ</div>
        <div className="text-muted"> </div>
        <div className="text-muted text-end">การทำงาน</div>
      </div>
      <VList
        height={height}
        itemSize={rowHeight}
        itemCount={items.length}
        width="100%"
        itemData={itemData}
      >
        {Row}
      </VList>
    </div>
  );
}

export default function App() {

  function InboxPanel({
  token,
  backendBase,
  avatarCache,
  setAvatarCache,
  idType,
  bigList,
  setGroups,
  setUsers,
}) {
  const [loading, setLoading] = React.useState(false);
  const [inbox, setInbox] = React.useState([]); // [{peerId, label, type, lastText, lastAt, unread}]
  const [active, setActive] = React.useState(null); // peerId
  const [thread, setThread] = React.useState([]);   // [{id, dir:'in'|'out', text, at}]
  const [reply, setReply] = React.useState('');
  const [poll, setPoll] = React.useState(true);

  const api = React.useMemo(() => {
    if (!backendBase) return null;
    return {
      inbox: new URL('/api/inbox', backendBase).toString(),
      thread: (peerId) => {
        const u = new URL('/api/thread', backendBase);
        u.searchParams.set('peerId', peerId);
        return u.toString();
      },
      reply: new URL('/api/reply', backendBase).toString(),
    };
  }, [backendBase]);

  const fetchInbox = React.useCallback(async () => {
    if (!api || !token) return;
    setLoading(true);
    try {
      const r = await fetch(api.inbox, { headers: { 'x-access-token': token } });
      const j = await r.json();
      const items = Array.isArray(j.items) ? j.items : [];
      setInbox(items);

      // เติมเข้า bigList ถ้ายังไม่มี (sync ชื่อ/รูป)
      const ids = new Set(bigList.map(x => x.id));
      const toAddGroups = [], toAddUsers = [];
      const newAvatar = {};
      for (const it of items) {
        if (!ids.has(it.peerId)) {
          const t = it.type || idType(it.peerId);
          const row = { id: it.peerId, label: it.label || 'ไม่ระบุ', selected: false };
          if (t === 'group') toAddGroups.push(row);
          else if (t === 'user') toAddUsers.push(row);
        }
        if (it.pictureUrl && !avatarCache[it.peerId]?.url) {
          newAvatar[it.peerId] = { url: it.pictureUrl, name: it.label || '', t: Date.now() };
        }
      }
      if (toAddGroups.length) setGroups(prev => [...toAddGroups, ...prev]);
      if (toAddUsers.length) setUsers(prev => [...toAddUsers, ...prev]);
      if (Object.keys(newAvatar).length) setAvatarCache(prev => ({ ...prev, ...newAvatar }));

      // auto-select รายการแรกถ้ายังไม่เลือก
      if (!active && items[0]?.peerId) setActive(items[0].peerId);
    } catch (e) {
      console.error('inbox error', e);
    } finally {
      setLoading(false);
    }
  }, [api, token, bigList, idType, setGroups, setUsers, setAvatarCache, avatarCache, active]);

  const fetchThread = React.useCallback(async (peerId) => {
    if (!api || !token || !peerId) return;
    try {
      const r = await fetch(api.thread(peerId), { headers: { 'x-access-token': token } });
      const j = await r.json();
      const rows = Array.isArray(j.items) ? j.items : [];
      setThread(rows.sort((a,b) => (a.at||0) - (b.at||0)));
    } catch (e) {
      console.error('thread error', e);
    }
  }, [api, token]);

  // โหลดครั้งแรก + โพลลิ่ง
  React.useEffect(() => {
    fetchInbox();
  }, [fetchInbox]);
  React.useEffect(() => {
    if (!poll) return;
    const t = setInterval(fetchInbox, 10000);
    return () => clearInterval(t);
  }, [poll, fetchInbox]);

  // โหลดเธรดเมื่อ active เปลี่ยน
  React.useEffect(() => { if (active) fetchThread(active); }, [active, fetchThread]);

  const sendReply = React.useCallback(async () => {
    const text = (reply || '').trim();
    if (!text || !active || !api || !token) return;
    try {
      const r = await fetch(api.reply, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-access-token': token },
        body: JSON.stringify({ peerId: active, text }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setReply('');
        // mirror ทันที เพื่อความลื่น
        setThread(prev => [...prev, { id: `local-${Date.now()}`, dir: 'out', text, at: Date.now() }]);
        fetchInbox(); // อัปเดต last+unread
      } else {
        window.alert('ส่งไม่สำเร็จ: ' + (j?.error || r.status));
      }
    } catch (e) {
      window.alert('ส่งไม่สำเร็จ: ' + e);
    }
  }, [reply, active, api, token, fetchInbox]);

  const fmt = (t) => t ? new Intl.DateTimeFormat('th-TH',{ dateStyle:'medium', timeStyle:'short'}).format(new Date(t)) : '—';

  return (
    <div className="card shadow-sm">
      <div className="card-header bg-white d-flex align-items-center justify-content-between">
        <div className="d-flex align-items-center gap-2">
          <i className="bi bi-inbox" />
          <span className="fw-semibold">กล่องข้อความ</span>
        </div>
        <div className="d-flex align-items-center gap-2">
          
          <button className="btn btn-sm btn-outline-secondary" onClick={fetchInbox} disabled={loading}>
            <i className="bi bi-arrow-repeat me-1" /> รีเฟรช
          </button>
        </div>
      </div>

      <div className="card-body">
        <div className="row g-3">
          {/* ซ้าย: รายชื่อบทสนทนา */}
          <div className="col-12 col-lg-4">
            <div className="list-group" style={{maxHeight: 480, overflow:'auto'}}>
              {inbox.length === 0 && <div className="text-muted small p-2">ยังไม่มีข้อความเข้า</div>}
              {inbox.map(it => {
                const selected = active === it.peerId;
                const ava = avatarCache[it.peerId]?.url;
                return (
                  <button key={it.peerId}
                          className={`list-group-item list-group-item-action d-flex align-items-center gap-2 ${selected ? 'active' : ''}`}
                          onClick={()=>setActive(it.peerId)}>
                    {ava ? <img src={ava} alt="" width={28} height={28} className="rounded-circle object-fit-cover"/> :
                      <div className="rounded-circle d-inline-flex align-items-center justify-content-center" style={{width:28,height:28, background:'rgba(0,0,0,.08)'}}>
                        <i className={`bi ${it.type==='group'?'bi-people':'bi-person'}`}/>
                      </div>}
                    <div className="text-start" style={{flex:1, minWidth:0}}>
                      <div className="fw-semibold text-truncate">{it.label || 'ไม่ระบุ'}</div>
                      <div className={`small ${selected ? 'text-white-50' : 'text-muted'}`}>{it.lastText || '—'}</div>
                    </div>
                    <div className={`small ${selected ? 'text-white-50' : 'text-muted'}`}>{fmt(it.lastAt)}</div>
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
                <div className="border rounded p-2" style={{height: 420, overflow:'auto', background:'#fafafa'}}>
                  {thread.length === 0 && <div className="text-muted small">ยังไม่มีข้อความในบทสนทนานี้</div>}
                  {thread.map(m => (
                    <div key={m.id} className={`d-flex ${m.dir==='out'?'justify-content-end':''} mb-2`}>
                      <div className={`p-2 rounded ${m.dir==='out'?'bg-success text-white':'bg-white border'}`} style={{maxWidth: '75%'}}>
                        <div className="small" style={{whiteSpace:'pre-wrap'}}>{m.text || '—'}</div>
                        <div className={`small mt-1 ${m.dir==='out'?'text-white-50':'text-muted'}`}>{fmt(m.at)}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-2 d-flex gap-2">
                  <input
                    className="form-control"
                    placeholder="พิมพ์ข้อความตอบกลับ…"
                    value={reply}
                    onChange={e=>setReply(e.target.value)}
                    onKeyDown={e=>{ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); sendReply(); } }}
                  />
                  <button className="btn btn-primary" onClick={sendReply}>
                    <i className="bi bi-cursor-fill me-1"/> ส่ง
                  </button>
                </div>
              </>
            ) : (
              <div className="text-muted small">เลือกบทสนทนาทางฝั่งซ้ายเพื่อดูข้อความค่ะ</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

  // ====== State (เดิม) ======
  const [connected, setConnected] = useState(true);
  const [token, setToken] = useState("");
  const [tab, setTab] = useState('send'); // 'send' | 'inbox'
  const [showToken, setShowToken] = useState(false);
  const [backendUrl, setBackendUrl] = useState(
    "http://localhost:5174/api/push"
  );

  const [message, setMessage] = useState("");
  const [avoidNotify, setAvoidNotify] = useState(true);
  const [attachTimestamp, setAttachTimestamp] = useState(false);

  // Avatars
  const [avatarCache, setAvatarCache] = useState(() => loadAvatarCache());
  useEffect(() => saveAvatarCache(avatarCache), [avatarCache]);

  // ref ของ textarea
  const msgRef = useRef(null);
  const insertAtCursor = useCallback(
    (snippet) => {
      const el = msgRef.current;
      if (!el) {
        setMessage((prev) => (prev || "") + snippet);
        return;
      }
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? el.value.length;
      const before = message.slice(0, start);
      const after = message.slice(end);
      const next = before + snippet + after;
      setMessage(next);
      requestAnimationFrame(() => {
        el.focus();
        const caret = start + snippet.length;
        el.setSelectionRange(caret, caret);
      });
    },
    [message]
  );

  // Lists
  const [groups, setGroups] = useState([
    {
      id: "C1234567890abcdef1234567890abcde",
      label: "ทีมพัฒนา",
      selected: false,
    },
    {
      id: "C0987654321fedcba0987654321fedcba",
      label: "ฝ่ายขาย",
      selected: false,
    },
  ]);
  const [users, setUsers] = useState([]);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newId, setNewId] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameLabel, setRenameLabel] = useState("");

  // ส่งข้อความ/ผลลัพธ์ + เพจจิเนชัน
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState([]);
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);

  const formatTHDateTime = (t) =>
    new Intl.DateTimeFormat("th-TH", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(t));
  const orderedResults = useMemo(
    () => [...results].sort((a, b) => (b.sentAt ?? 0) - (a.sentAt ?? 0)),
    [results]
  );
  const totalPages = Math.max(1, Math.ceil(orderedResults.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * pageSize;
  const pageRows = orderedResults.slice(startIdx, startIdx + pageSize);
  const displayFrom = orderedResults.length === 0 ? 0 : startIdx + 1;
  const displayTo = Math.min(startIdx + pageSize, orderedResults.length);
  useEffect(() => {
    setPage(1);
  }, [results.length, pageSize]);

  // Selected set
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const setSelectedFlagOnArray = useCallback(
    (arr, idsSet) => arr.map((x) => ({ ...x, selected: idsSet.has(x.id) })),
    []
  );
  useEffect(() => {
    setGroups((prev) => setSelectedFlagOnArray(prev, selectedIds));
    setUsers((prev) => setSelectedFlagOnArray(prev, selectedIds));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIds]);

  const toggle = useCallback((item) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(item.id) ? next.delete(item.id) : next.add(item.id);
      return next;
    });
  }, []);
  const clearAllSelected = useCallback(() => setSelectedIds(new Set()), []);
  const idType = (id = "") =>
    String(id).startsWith("C")
      ? "group"
      : String(id).startsWith("U")
      ? "user"
      : "unknown";

  // Persist settings & lists
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("line-group-sender-settings") || "{}"
      );
      if (typeof saved.token === "string") setToken(saved.token);
      if (typeof saved.backendUrl === "string") setBackendUrl(saved.backendUrl);
    } catch {}
    try {
      const savedGroups = JSON.parse(
        localStorage.getItem("line-group-sender-groups") || "[]"
      );
      if (Array.isArray(savedGroups) && savedGroups.length)
        setGroups(savedGroups);
    } catch {}
    try {
      const savedUsers = JSON.parse(
        localStorage.getItem("line-group-sender-users") || "[]"
      );
      if (Array.isArray(savedUsers) && savedUsers.length) setUsers(savedUsers);
    } catch {}
  }, []);
  useEffect(() => {
    localStorage.setItem(
      "line-group-sender-settings",
      JSON.stringify({ token, backendUrl })
    );
  }, [token, backendUrl]);
  useEffect(() => {
    localStorage.setItem("line-group-sender-groups", JSON.stringify(groups));
  }, [groups]);
  useEffect(() => {
    localStorage.setItem("line-group-sender-users", JSON.stringify(users));
  }, [users]);

  // Global search + filter
  const [q, setQ] = useState("");
  const dq = useDebouncedValue(q, 250);
  const [kind, setKind] = useState("all"); // all | group | user | selected

  const bigList = useMemo(() => {
    const a = groups.map((g) => ({ ...g, type: "group" }));
    const b = users.map((u) => ({ ...u, type: "user" }));
    return [...a, ...b];
  }, [groups, users]);

  const fuse = useMemo(
    () =>
      new Fuse(bigList, {
        keys: ["label", "id"],
        threshold: 0.35,
        ignoreLocation: true,
      }),
    [bigList]
  );

  const filteredAll = useMemo(() => {
    let arr = dq ? fuse.search(dq).map((r) => r.item) : bigList;
    if (kind === "group") arr = arr.filter((x) => x.type === "group");
    if (kind === "user") arr = arr.filter((x) => x.type === "user");
    if (kind === "selected") arr = arr.filter((x) => selectedIds.has(x.id));
    return arr;
  }, [dq, fuse, bigList, kind, selectedIds]);

  const openRename = useCallback((item) => {
    setRenameTarget({ id: item.id, type: item.type });
    setRenameLabel(item.label || "");
    setShowRenameModal(true);
  }, []);
  const doRename = useCallback(
    (e) => {
      e?.preventDefault?.();
      if (!renameTarget) return setShowRenameModal(false);
      const newName = (renameLabel || "").trim() || "ไม่ระบุ";
      if (renameTarget.type === "group") {
        setGroups((prev) =>
          prev.map((g) =>
            g.id === renameTarget.id ? { ...g, label: newName } : g
          )
        );
      } else {
        setUsers((prev) =>
          prev.map((u) =>
            u.id === renameTarget.id ? { ...u, label: newName } : u
          )
        );
      }
      setShowRenameModal(false);
    },
    [renameTarget, renameLabel]
  );
  const removeItem = useCallback((item) => {
    if (item.type === "group")
      setGroups((prev) => prev.filter((g) => g.id !== item.id));
    else setUsers((prev) => prev.filter((u) => u.id !== item.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(item.id);
      return next;
    });
  }, []);
  const selectAllFiltered = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredAll.forEach((x) => next.add(x.id));
      return next;
    });
  }, [filteredAll]);
  const clearAllFiltered = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredAll.forEach((x) => next.delete(x.id));
      return next;
    });
  }, [filteredAll]);

  // ===== Attachments (images) =====
  const [attachments, setAttachments] = useState([]); // {id, name, type, size, dataUrl}

  const MAX_FILES = 10;
  const MAX_SIZE = 10 * 1024 * 1024; // 10MB/รูป

  const addFiles = useCallback((fileList) => {
    const arr = Array.from(fileList || []);
    if (!arr.length) return;

    setAttachments((prev) => {
      let next = [...prev];
      for (const f of arr) {
        if (!f.type.startsWith("image/")) continue;
        if (f.size > MAX_SIZE) {
          window.alert(`"${f.name}" ใหญ่เกิน ${fmtBytes(MAX_SIZE)} ค่ะ`);
          continue;
        }
        if (next.length >= MAX_FILES) {
          window.alert(`แนบได้สูงสุด ${MAX_FILES} รูปต่อครั้งค่ะ`);
          break;
        }
        const id = crypto.randomUUID();
        const reader = new FileReader();
        reader.onload = () => {
          setAttachments((p) => {
            // กันซ้ำ id
            if (p.some((x) => x.id === id)) return p;
            return [
              ...p,
              {
                id,
                name: f.name,
                type: f.type,
                size: f.size,
                dataUrl: reader.result,
              },
            ];
          });
        };
        reader.readAsDataURL(f);
      }
      return next;
    });
  }, []);

  const removeAttachment = useCallback((id) => {
    setAttachments((prev) => prev.filter((x) => x.id !== id));
  }, []);
  const clearAttachments = useCallback(() => setAttachments([]), []);

  // Templates (ย่อ)
  const TPL_KEY = "line-group-sender-templates";
  const [templates, setTemplates] = useState([]);
  const [selectedTplId, setSelectedTplId] = useState("");
  const [showSaveTpl, setShowSaveTpl] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplBody, setTplBody] = useState("");
  const [showManageTpl, setShowManageTpl] = useState(false);
  const [tplToDelete, setTplToDelete] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleTplChange = (id) => {
    setSelectedTplId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl) setMessage(tpl.text);
  };
  useEffect(() => {
    try {
      const savedTpls = JSON.parse(localStorage.getItem(TPL_KEY) || "[]");
      if (Array.isArray(savedTpls) && savedTpls.length) {
        setTemplates(savedTpls);
        setSelectedTplId(savedTpls[0]?.id || "");
      } else {
        const seed = [
          {
            id: crypto.randomUUID(),
            name: "แจ้งงานสั้น",
            text: "สวัสดีค่ะ {{group_label}}\nอัปเดตงานประจำวันที่ {{date}} เวลา {{time}} ค่ะ\n{{newline}}- รายการ 1\n- รายการ 2\n— ส่งโดยระบบ",
          },
          {
            id: crypto.randomUUID(),
            name: "ประกาศทั่วไป",
            text: "[ประกาศ] {{today}} — เรียนสมาชิก {{group_label}}\nขอความร่วมมือ…",
          },
        ];
        setTemplates(seed);
        localStorage.setItem(TPL_KEY, JSON.stringify(seed));
        setSelectedTplId(seed[0].id);
      }
    } catch {}
  }, []);
  const applyTemplate = (id) => {
    const tpl = templates.find((t) => t.id === id);
    if (tpl) {
      setMessage(tpl.text);
      setSelectedTplId(id);
    }
  };
  const saveCurrentAsTemplate = (e) => {
    e?.preventDefault?.();
    const name = (tplName || "").trim();
    const body = (tplBody || "").trim();
    if (!name) return;
    if (!body) {
      window.alert("กรุณากรอกเนื้อหาเทมเพลต");
      return;
    }
    const t = { id: crypto.randomUUID(), name, text: body };
    const next = [t, ...templates];
    setTemplates(next);
    localStorage.setItem(TPL_KEY, JSON.stringify(next));
    setTplName("");
    setTplBody("");
    setShowSaveTpl(false);
    setSelectedTplId(t.id);
  };

  const deleteTemplate = (tpl) => {
    setTplToDelete(tpl);
    setShowConfirm(true);
  };
  const confirmDeleteTemplate = () => {
    if (!tplToDelete) return;
    const next = templates.filter((x) => x.id !== tplToDelete.id);
    setTemplates(next);
    localStorage.setItem(TPL_KEY, JSON.stringify(next));
    if (selectedTplId === tplToDelete.id) setSelectedTplId(next[0]?.id || "");
    setTplToDelete(null);
    setShowConfirm(false);
  };

  const limit = 5000;
  const formatTH = (d, opts) =>
    new Intl.DateTimeFormat("th-TH", opts).format(d);
  const nowParts = () => {
    const d = new Date();
    return {
      now: d.toLocaleString("th-TH"),
      today: formatTH(d, { dateStyle: "long" }),
      date: formatTH(d, { year: "numeric", month: "short", day: "2-digit" }),
      time: formatTH(d, { hour: "2-digit", minute: "2-digit", hour12: false }),
      ts: d.toISOString(),
    };
  };
  const expandVars = (tpl, ctx) => {
    if (!tpl) return "";
    const parts = nowParts();
    const vars = {
      ...parts,
      group_label: ctx?.label ?? "",
      group_id: ctx?.id ?? "",
      index: String((ctx?.index ?? 0) + 1),
      counter: String((ctx?.index ?? 0) + 1),
      newline: "\n",
      n: "\n",
    };
    return tpl.replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_, k) =>
      k in vars ? vars[k] : `{{${k}}}`
    );
  };
  const buildMessageFor = (base, ctx) => {
    let txt = expandVars(base, ctx).trim();
    if (attachTimestamp) {
      const ts = new Date().toLocaleString("th-TH");
      txt = `${txt}${txt ? "\n\n" : ""}— ${ts}`;
    }
    if (txt.length > limit) txt = txt.slice(0, limit);
    return txt;
  };
  // Ready checks
  const requireReady = (ids) => {
    if (!token.trim()) {
      window.alert("กรุณาใส่ Channel Access Token ในปุ่มตั้งค่าก่อนนะคะ");
      return false;
    }
    if (!/^https?:\/\//i.test(backendUrl || "")) {
      window.alert("Backend URL ไม่ถูกต้อง กรุณาตั้งค่าในปุ่มตั้งค่า");
      return false;
    }
    if (!ids.length) {
      window.alert("ยังไม่เลือกปลายทาง");
      return false;
    }
    if (!message.trim() && !attachTimestamp && attachments.length === 0) {
      window.alert(
        "กรุณากรอกข้อความ/แนบรูป หรือเปิด “แนบเวลาส่งข้อความ” อย่างน้อยหนึ่งอย่าง"
      );
      return false;
    }
    return true; // ✅ ต้องมี
  };

  // send helpers
  const lastHashRef = useRef({ hash: "", t: 0 });
  const makeHash = (ids, msg, quiet, tsFlag, attSig) =>
    JSON.stringify({ ids: [...ids].sort(), msg, quiet, tsFlag, attSig });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const postOne = async (id, msg) => {
    try {
      const r = await fetch(backendUrl.trim(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: token.trim(),
          groupIds: [id],
          messageText: msg,
          notificationDisabled: !!avoidNotify,
          attachments: attachments.map((a) => ({
            kind: "image",
            name: a.name,
            type: a.type,
            dataUrl: a.dataUrl,
          })),
        }),
      }); // ✅ ปิดให้ครบ
      const data = await r.json().catch(() => ({}));
      const row = (Array.isArray(data?.results) && data.results[0]) || {
        id,
        ok: r.ok,
        status: r.status,
        body: data?.message || data || {},
      };
      return {
        id,
        ok: !!row.ok,
        status: row.status ?? r.status,
        body:
          typeof row.body === "string"
            ? row.body
            : JSON.stringify(row.body || data || {}),
      };
    } catch (e) {
      return { id, ok: false, status: "NET", body: String(e) };
    }
  };

  const shouldRetry = (res) => {
    if (!res) return false;
    if (res.status === "NET") return true;
    const s = Number(res.status);
    return s === 429 || (s >= 500 && s <= 599);
  };
  const sendWithRetry = async (id, msg, onPartial) => {
    let attempt = 1;
    let backoff = 800;
    while (attempt <= 3) {
      const res = await postOne(id, msg);
      onPartial?.(res);
      if (!shouldRetry(res)) return res;
      attempt += 1;
      await sleep(backoff);
      backoff *= 2;
    }
    return null;
  };

  const selectedTargets = useMemo(() => {
    const map = new Map(bigList.map((x) => [x.id, x]));
    return [...selectedIds].map((id) => map.get(id)).filter(Boolean);
  }, [bigList, selectedIds]);

  const doSend = async (targets) => {
    const ids = targets.map((t) => t.id);
    if (!requireReady(ids)) return;

    const baseMsg = message;
    const attSig = attachments.map((a) => [a.name, a.type, a.size]).join("|");
    const hash = makeHash(
      ids,
      baseMsg.trim(),
      avoidNotify,
      attachTimestamp,
      attSig
    );

    const now = Date.now();
    if (
      lastHashRef.current.hash === hash &&
      now - lastHashRef.current.t < 10_000
    ) {
      window.alert("เหมือนจะส่งซ้ำอันเดิมภายใน 10 วินาที ขอเว้นระยะนิดนึง");
      return;
    }
    lastHashRef.current = { hash, t: now };

    setSending(true);
    try {
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        const msg = buildMessageFor(baseMsg, { ...t, index: i });
        await sendWithRetry(t.id, msg, (partial) => {
          if (!partial) return;
          const stamp = Date.now();
          setResults((prev) => [...prev, { ...partial, sentAt: stamp }]);
        });
      }
    } catch (e) {
      window.alert(`เกิดข้อผิดพลาด:\n${String(e)}`);
    } finally {
      setSending(false);
    }
  };

  const sendToSelected = () => doSend(selectedTargets);
  const sendToAll = () => doSend(bigList);

  const retryFailed = () => {
    const failed = results
      .filter((r) => !r.ok)
      .map((r) => {
        const g = groups.find((x) => x.id === r.id);
        if (g) return { ...g, type: "group" };
        const u = users.find((x) => x.id === r.id);
        return u ? { ...u, type: "user" } : null;
      })
      .filter(Boolean);
    if (!failed.length) {
      window.alert("ไม่มีรายการที่ล้มเหลวให้ส่งซ้ำ");
      return;
    }
    doSend(failed);
  };

  const previewExample = useMemo(() => {
    const sampleCtx = selectedTargets[0] || bigList[0] || { id: "", label: "" };
    return buildMessageFor(message, { ...sampleCtx, index: 0 });
  }, [message, attachTimestamp, bigList, selectedTargets]);

  const backendBase = useMemo(() => {
    try {
      const u = new URL(backendUrl);
      return `${u.protocol}//${u.host}`;
    } catch {
      return "";
    }
  }, [backendUrl]);

  const [botInfo, setBotInfo] = useState(null);
  const [botInfoErr, setBotInfoErr] = useState("");

  // === Sync destinations from backend (auto & manual) ===
  const mergeRemoteDestinations = useCallback(
    (items = []) => {
      if (!Array.isArray(items)) return;
      const remoteGroups = [],
        remoteUsers = [];
      for (const it of items) {
        const t = it.type || idType(it.id);
        if (t === "group") remoteGroups.push(it);
        else if (t === "user") remoteUsers.push(it);
      }
      const mergeList = (localList, remoteList) => {
        const map = new Map(localList.map((x) => [x.id, x]));
        for (const r of remoteList) {
          const old = map.get(r.id);
          if (!old) {
            map.set(r.id, {
              id: r.id,
              label: r.label || "ไม่ระบุ",
              selected: false,
            });
          } else {
            map.set(r.id, { ...old, label: old.label || r.label || "ไม่ระบุ" });
          }
        }
        return Array.from(map.values());
      };
      setGroups((prev) => mergeList(prev, remoteGroups));
      setUsers((prev) => mergeList(prev, remoteUsers));
      setAvatarCache((prev) => {
        const next = { ...prev };
        for (const it of items) {
          const url = it.pictureUrl || "";
          if (url && !next[it.id]?.url)
            next[it.id] = { url, name: it.label || "", t: Date.now() };
        }
        return next;
      });
    },
    [setGroups, setUsers, setAvatarCache]
  );

  const syncDestinations = useCallback(async () => {
    try {
      if (!backendBase) return;
      const url = new URL("/api/destinations", backendBase);
      const r = await fetch(url.toString());
      const j = await r.json();
      if (j?.ok && Array.isArray(j.items)) mergeRemoteDestinations(j.items);
    } catch {}
  }, [backendBase, mergeRemoteDestinations]);

  useEffect(() => {
    syncDestinations(); // ดึงทันทีตอนเปิดหน้า
    const t = setInterval(syncDestinations, 15000); // และทุก 15 วินาที
    return () => clearInterval(t);
  }, [syncDestinations]);

  // ====== Avatar fetching (Direct → fallback Proxy) ======

  const profileEndpointFetchDirect = async (endpoint) => {
    const r = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${token.trim()}` },
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  };
  const profileEndpointFetchViaProxy = async (item) => {
    if (!backendBase) throw new Error("No backendBase");
    const url = new URL("/api/profile", backendBase);
    url.searchParams.set("type", item.type);
    url.searchParams.set("id", item.id);
    const r = await fetch(url.toString(), {
      headers: { "x-access-token": token.trim() },
    });
    if (!r.ok) throw new Error(`Proxy ${r.status}`);
    return r.json();
  };

  const fetchAndApplyAvatar = async (item) => {
    if (!item?.id || !token.trim()) return;
    if (avatarCache[item.id]?.url) return;
    const endpoint = profileEndpointOf(item);
    if (!endpoint) return;
    try {
      let data;
      data = await profileEndpointFetchViaProxy(item);
      const url = data?.pictureUrl || "";
      const name = data?.displayName || data?.groupName || "";
      if (url)
        setAvatarCache((prev) => ({
          ...prev,
          [item.id]: { url, name, t: Date.now() },
        }));
      if (!item.label && name) {
        if (item.type === "group")
          setGroups((prev) =>
            prev.map((g) => (g.id === item.id ? { ...g, label: name } : g))
          );
        else
          setUsers((prev) =>
            prev.map((u) => (u.id === item.id ? { ...u, label: name } : u))
          );
      }
    } catch {}
  };

  // Batch pull avatars on lists/token changes
  useEffect(() => {
    if (!token.trim()) return;
    const all = [
      ...groups.map((g) => ({ ...g, type: "group" })),
      ...users.map((u) => ({ ...u, type: "user" })),
    ];
    const NEED = all.filter((x) => !avatarCache[x.id]?.url).slice(0, 30);
    let cancelled = false;
    (async () => {
      for (const item of NEED) {
        if (cancelled) break;
        await fetchAndApplyAvatar(item);
        await new Promise((r) => setTimeout(r, 100));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, groups, users]);

  // ✅ วางใน App() หลังประกาศ backendBase, botInfo, botInfoErr
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setBotInfo(null);
      setBotInfoErr("");
      if (!token.trim() || !backendBase) return;
      try {
        const url = new URL("/api/botinfo", backendBase);
        const r = await fetch(url.toString(), {
          headers: { "x-access-token": token.trim() },
        });
        const j = await r.json();
        if (cancelled) return;
        if (j?.ok) setBotInfo(j.data);
        else
          setBotInfoErr(j?.data?.error || j?.error || "ไม่สามารถดึงข้อมูล OA");
      } catch (e) {
        if (!cancelled) setBotInfoErr(String(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, backendBase]);

  // ====== UI ======
  return (
    <div className="bg-light min-vh-100">
      {/* Header */}
      <header
        className="border-bottom bg-white sticky-top"
        style={{ marginTop: "-56px" }}
      >
        <div className="container-fluid py-3 d-flex align-items-center justify-content-between">
          {/* ซ้าย: โลโก้/ชื่อแอป */}
          <div className="d-flex align-items-center gap-3">
            <div
              className="bg-success bg-gradient rounded-3 d-inline-flex align-items-center justify-content-center"
              style={{ width: 36, height: 36 }}
            >
              <i className="bi bi-chat-dots text-white" />
            </div>
            <div>
              <div className="fw-semibold">LINE Group Sender</div>
              <div className="text-muted small">
                ส่งข้อความไปยังหลายปลายทาง (Group/User) พร้อมกัน
              </div>
            </div>
          </div>

          {/* ขวา: OA info + Connected + Settings */}
          <div className="d-flex align-items-center gap-3">
            {botInfo ? (
              <div className="d-flex align-items-center gap-2 small">
                {botInfo.pictureUrl ? (
                  <img
                    src={botInfo.pictureUrl}
                    alt="OA"
                    width={28}
                    height={28}
                    className="rounded-circle object-fit-cover"
                    style={{ objectFit: "cover" }}
                  />
                ) : (
                  <div
                    className="rounded-circle d-inline-flex align-items-center justify-content-center"
                    style={{
                      width: 28,
                      height: 28,
                      background: "rgba(0,0,0,.08)",
                    }}
                  >
                    <i className="bi bi-person-badge" />
                  </div>
                )}
                <div className="d-flex flex-column">
                  <span
                    className="fw-semibold text-truncate"
                    style={{ maxWidth: 200 }}
                  >
                    {botInfo.displayName || "LINE OA"}
                  </span>
                  <span className="text-muted">{botInfo.basicId}</span>
                </div>
                {/* {typeof botInfo.expiresIn === "number" && (
            <span className="badge text-bg-light">exp {Math.max(0, Math.floor(botInfo.expiresIn/3600))}h</span>
          )} */}
              </div>
            ) : botInfoErr ? (
              <span className="text-danger small" title={botInfoErr}>
                OA ไม่พบ
              </span>
            ) : (
              <span className="text-muted small">ไม่ได้เชื่อม OA</span>
            )}

            {/* <div className="d-flex align-items-center gap-2 small">
              <span
                className={`badge rounded-pill ${
                  connected ? "bg-success" : "bg-secondary"
                }`}
                aria-label={connected ? "Connected" : "Disconnected"}
              >
                <span className="me-1">●</span>
                {connected ? "Connected" : "Offline"}
              </span>
              <button
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setConnected((v) => !v)}
              >
                <i className="bi bi-plug" />
              </button>
            </div> */}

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
<div className=" " style={{ marginTop: "30px", marginBottom: "-30px" }}>
  <div className="container-xxl py-2">
    <ul className="nav nav-pills gap-2">
      <li className="nav-item">
        <button className={`nav-link ${tab === 'send' ? 'active' : ''}`} onClick={() => setTab('send')}>
          <i className="bi bi-send me-1"/> ส่งข้อความ
        </button>
      </li>
      <li className="nav-item">
        <button className={`nav-link ${tab === 'inbox' ? 'active' : ''}`} onClick={() => setTab('inbox')}>
          <i className="bi bi-inbox me-1"/> กล่องข้อความ
        </button>
      </li>
    </ul>
  </div>
</div>

            {/* Body */}
      <main className="container-xxl py-5">
        {/* ===================== SEND TAB ===================== */}
        {tab === 'send' && (
          <>
            {/* === Top row: ส่งข้อความ + ปลายทาง === */}
            <div className="row g-3">
              {/* Left: ส่งข้อความ */}
              <section className="col-12 col-lg-7">
                <div className="card shadow-sm h-100">
                  <div className="card-header bg-white d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-2">
                      <i className="bi bi-send" />
                      <span className="fw-semibold">ส่งข้อความ</span>
                    </div>
                    <div className="text-muted small">
                      ที่เลือก: {selectedIds.size}
                      <span className="ms-2">
                        (Group{" "}
                        {
                          Array.from(selectedIds).filter((id) => id.startsWith("C"))
                            .length
                        }{" "}
                        • User{" "}
                        {
                          Array.from(selectedIds).filter((id) => id.startsWith("U"))
                            .length
                        }
                        )
                      </span>
                    </div>
                  </div>

                  <div className="card-body">
                    {/* Template toolbar */}
                    <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
                      <label className="form-label m-0 me-2">เทมเพลต</label>
                      <select
                        className="form-select form-select-sm"
                        style={{ maxWidth: 340 }}
                        value={selectedTplId}
                        onChange={(e) => handleTplChange(e.target.value)}
                        disabled={sending}
                      >
                        {templates.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <button
                        className="btn btn-sm btn-outline-success"
                        onClick={() => {
                          setTplName("");
                          setTplBody("");
                          setShowSaveTpl(true);
                        }}
                        disabled={sending}
                        title="บันทึกข้อความปัจจุบันเป็นเทมเพลต"
                      >
                        บันทึกเป็นเทมเพลต
                      </button>
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => setShowManageTpl(true)}
                        disabled={sending}
                      >
                        จัดการเทมเพลต
                      </button>
                    </div>

                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "copy";
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (e.dataTransfer?.files?.length)
                          addFiles(e.dataTransfer.files);
                      }}
                      className="position-relative"
                    >
                      <textarea
                        ref={msgRef}
                        className="form-control"
                        rows={9}
                        maxLength={limit}
                        placeholder="พิมพ์ข้อความที่ต้องการส่งไปยัง Group/User... (ลากรูปมาวางที่นี่ได้)"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        onPaste={(e) => {
                          const items = e.clipboardData?.items || [];
                          const files = [];
                          for (const it of items) {
                            if (it.kind === "file") {
                              const f = it.getAsFile?.();
                              if (f) files.push(f);
                            }
                          }
                          if (files.length) addFiles(files);
                        }}
                        disabled={sending}
                      />
                      <div className="text-end text-muted small">
                        {message.length}/{limit}
                      </div>
                    </div>

                    {attachments.length > 0 && (
                      <div className="mt-3">
                        <div className="d-flex align-items-center justify-content-between mb-2">
                          <span className="small text-muted">
                            รูปที่แนบ {attachments.length} ไฟล์ (สูงสุด {MAX_FILES})
                          </span>
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={clearAttachments}
                            disabled={sending}
                          >
                            ล้างรูปทั้งหมด
                          </button>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                          {attachments.map((a) => (
                            <div
                              key={a.id}
                              className="border rounded p-2 d-flex flex-column align-items-center"
                              style={{ width: 120 }}
                              title={`${a.name} — ${fmtBytes(a.size)}`}
                            >
                              <img
                                src={a.dataUrl}
                                alt={a.name}
                                className="rounded mb-2"
                                style={{
                                  width: 100,
                                  height: 80,
                                  objectFit: "cover",
                                }}
                              />
                              <div
                                className="small text-truncate"
                                style={{ maxWidth: 100 }}
                              >
                                {a.name}
                              </div>
                              <div className="small text-muted">
                                {fmtBytes(a.size)}
                              </div>
                              <button
                                className="btn btn-sm btn-link text-danger mt-1"
                                onClick={() => removeAttachment(a.id)}
                                disabled={sending}
                              >
                                ลบ
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mb-3">
                      <div className="d-flex align-items-center justify-content-between">
                        <label className="form-label mb-1 text-muted">
                          ตัวแปรที่รองรับ
                        </label>
                        <small className="text-muted">
                          คลิกปุ่มเพื่อแทรกลงในข้อความ
                        </small>
                      </div>
                      <div className="d-flex flex-wrap gap-2">
                        {VAR_TOKENS.map((t) => (
                          <button
                            key={t.key}
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            onClick={() => insertAtCursor(tokenToSnippet(t.key))}
                            title={t.hint}
                            disabled={sending}
                            style={{ borderStyle: "dashed" }}
                          >
                            <i className="bi bi-plus-circle me-1" />
                            {`${t.hint}`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="form-label">
                        ตัวอย่างข้อความ (จากปลายทางแรกที่เลือก)
                      </label>
                      <pre
                        className="form-control"
                        style={{ whiteSpace: "pre-wrap" }}
                      >
                        {previewExample || "—"}
                      </pre>
                      {attachments.length > 0 && (
                        <div className="small text-muted mt-1">
                          * จะส่งรูปแนบจำนวน {attachments.length} รูป
                        </div>
                      )}
                    </div>

                    <div className="d-flex gap-4 mb-3">
                      <div className="form-check">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          id="attachTimestamp"
                          checked={attachTimestamp}
                          onChange={(e) => setAttachTimestamp(e.target.checked)}
                          disabled={sending}
                        />
                        <label
                          className="form-check-label"
                          htmlFor="attachTimestamp"
                        >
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
                          disabled={sending}
                        />
                        <label className="form-check-label" htmlFor="avoidNotify">
                          ส่งข้อความแบบเงียบ
                        </label>
                      </div>
                    </div>

                    <div className="d-flex gap-3">
                      <button
                        className="btn btn-success"
                        onClick={sendToSelected}
                        disabled={sending}
                      >
                        {sending ? (
                          <span
                            className="spinner-border spinner-border-sm me-2"
                            role="status"
                            aria-hidden="true"
                          />
                        ) : (
                          <i className="bi bi-send me-2" />
                        )}
                        ส่งไปปลายทางที่เลือก
                      </button>
                      <button
                        className="btn btn-dark"
                        onClick={sendToAll}
                        disabled={sending}
                      >
                        <span className="me-2 fw-bold">"ทั้งหมด"</span>{" "}
                        ส่งไปทุกปลายทาง
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Right: ปลายทางรวม + ค้นหา/ฟิลเตอร์/Selected drawer */}
              <section className="col-12 col-lg-5">
                <div className="card shadow-sm mb-3">
                  <div className="card-header bg-white d-flex align-items-center justify-content-between">
                    <div className="fw-semibold">ปลายทาง Group/User</div>
                    <div className="d-flex gap-2">
                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => {
                          setNewLabel("");
                          setNewId("");
                          setShowAddModal(true);
                        }}
                        disabled={sending}
                      >
                        <i className="bi bi-plus-lg me-1" /> เพิ่ม
                      </button>
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        onClick={syncDestinations}
                        title="ดึงรายการจากเซิร์ฟเวอร์ตอนนี้"
                      >
                        <i className="bi bi-arrow-repeat me-1" /> ซิงก์ตอนนี้
                      </button>

                      <button
                        className="btn btn-sm btn-link text-decoration-none"
                        onClick={selectAllFiltered}
                        disabled={sending || filteredAll.length === 0}
                      >
                        เลือกทั้งหมด
                      </button>
                    </div>
                  </div>

                  <div className="card-body">
                    <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
                      <input
                        className="form-control"
                        style={{ maxWidth: 300 }}
                        placeholder="ค้นหา ชื่อหรือ ID…"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                      />
                      <select
                        className="form-select"
                        style={{ width: 150 }}
                        value={kind}
                        onChange={(e) => setKind(e.target.value)}
                      >
                        <option value="all">ทั้งหมด</option>
                        <option value="group">เฉพาะกลุ่ม</option>
                        <option value="user">เฉพาะผู้ใช้</option>
                        <option value="selected">เฉพาะที่เลือกแล้ว</option>
                      </select>
                    </div>

                    <details>
                      <summary
                        className="small text-muted"
                        style={{ cursor: "pointer" }}
                      >
                        เลือกแล้ว {selectedIds.size} รายการ — คลิกเพื่อดู/ลบทีละรายการ
                      </summary>
                      <div className="mt-2 d-flex flex-wrap gap-2">
                        {Array.from(selectedIds).map((id) => {
                          const item = bigList.find((x) => x.id === id);
                          if (!item) return null;
                          return (
                            <span
                              key={id}
                              className="badge rounded-pill text-bg-light d-flex align-items-center gap-1"
                              style={{ border: "1px solid #ddd" }}
                            >
                              <i
                                className={`bi ${
                                  item.type === "group" ? "bi-people" : "bi-person"
                                }`}
                              />
                              <span
                                className="text-truncate"
                                style={{ maxWidth: 140 }}
                              >
                                {item.label || "ไม่ระบุ"}
                              </span>
                              <button
                                className="btn btn-sm btn-link p-0 ms-1"
                                onClick={() => toggle(item)}
                                title="เอาออก"
                              >
                                ✕
                              </button>
                            </span>
                          );
                        })}
                      </div>
                      <div className="mt-2">
                        <button
                          className="btn btn-sm btn-outline-danger"
                          onClick={clearAllSelected}
                          disabled={selectedIds.size === 0}
                        >
                          ล้างที่เลือกทั้งหมด
                        </button>
                      </div>
                    </details>
                  </div>

                  <div className="card-body">
                   {filteredAll.length === 0 ? (
                      <div className="text-muted small">ไม่พบรายการ</div>
                    ) : (
                      <VirtualizedPicker
                        items={filteredAll}
                        selectedIds={selectedIds}
                        toggle={toggle}
                        openRename={openRename}
                        remove={removeItem}
                        sending={sending}
                        avatarCache={avatarCache}
                      />
                    )} 
                    <div className="d-flex gap-3 align-items-center mt-2">
                      <span className="text-muted small">
                        รวม {filteredAll.length} รายการ (ตามที่กรอง)
                      </span>
                      <div className="ms-auto d-flex gap-2">
                        <button
                          className="btn btn-sm btn-outline-secondary"
                          onClick={clearAllFiltered}
                          disabled={selectedIds.size === 0}
                        >
                          ยกเลิก (ตามที่กรอง)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* === Bottom row: ผลการส่ง === */}
            <div className="row g-3 mt-1">
              <section className="col-12">
                <div className="card shadow-sm">
                  <div className="card-header bg-white d-flex align-items-center justify-content-between">
                    <div className="d-flex align-items-center gap-2">
                      <i className="bi bi-clipboard-check" />
                      <span className="fw-semibold">ผลการส่ง</span>
                    </div>
                    <div className="d-flex flex-wrap gap-2 align-items-center">
                      <div className="d-flex align-items-center gap-2">
                        <label className="small text-muted">แสดงต่อหน้า</label>
                        <select
                          className="form-select form-select-sm"
                          style={{ width: 90 }}
                          value={pageSize}
                          onChange={(e) => setPageSize(Number(e.target.value))}
                          disabled={sending}
                        >
                          <option value={10}>10</option>
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                        </select>
                      </div>
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => {
                          setResults([]);
                          setPage(1);
                        }}
                        title="ล้างรายการ"
                        disabled={sending || results.length === 0}
                      >
                        ล้าง
                      </button>
                    </div>
                  </div>

                  <div className="card-body p-0">
                    {results.length === 0 ? (
                      <div className="p-3 text-muted small">ยังไม่มีผลการส่ง</div>
                    ) : (
                      <div
                        className="table-responsive"
                        style={{
                          maxHeight: 420,
                          overflow: "auto",
                          marginBottom: "2.5rem",
                        }}
                      >
                        <table className="table table-sm align-middle mb-0">
                          <thead className="sticky-top bg-white">
                            <tr>
                              <th style={{ minWidth: 120 }}>ชนิด</th>
                              <th style={{ minWidth: 160 }}>ชื่อ</th>
                              <th className="text-nowrap">ID</th>
                              <th style={{ width: 100 }}>สถานะ</th>
                              <th style={{ minWidth: 160 }}>เมื่อเวลา</th>
                              <th style={{ minWidth: 320 }}>รายละเอียด</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pageRows.map((r, i) => {
                              const meta = bigList.find((x) => x.id === r.id);
                              const label = meta?.label || "—";
                              const kindTxt = idType(r.id);
                              const kindBadge =
                                kindTxt === "group" ? (
                                  <span className="badge bg-primary">Group</span>
                                ) : kindTxt === "user" ? (
                                  <span className="badge bg-secondary">User</span>
                                ) : (
                                  <span className="badge bg-dark">Unknown</span>
                                );
                              const when = r.sentAt
                                ? formatTHDateTime(r.sentAt)
                                : "—";
                              const h = humanizeResult(r, meta);
                              return (
                                <tr
                                  key={`${r.id}-${r.sentAt ?? "x"}-${i}`}
                                  className={r.ok ? "" : "table-warning"}
                                >
                                  <td className="text-nowrap">{kindBadge}</td>
                                  <td
                                    className="fw-semibold text-truncate"
                                    title={label}
                                  >
                                    {label}
                                  </td>
                                  <td
                                    className="text-muted small text-truncate"
                                    title={r.id}
                                  >
                                    {r.id}
                                  </td>
                                  <td>
                                    {r.ok ? (
                                      <span className="badge bg-success">
                                        OK {r.status}
                                      </span>
                                    ) : (
                                      <span className="badge bg-danger">
                                        ERR {r.status}
                                      </span>
                                    )}
                                  </td>
                                  <td className="small text-nowrap" title={when}>
                                    {when}
                                  </td>
                                  <td className="small">
                                    <div className="d-flex align-items-start gap-2">
                                      <div
                                        className="text-wrap"
                                        style={{
                                          maxWidth: 560,
                                          whiteSpace: "normal",
                                        }}
                                      >
                                        {h.summary || "—"}
                                      </div>
                                      <details className="ms-1">
                                        <summary
                                          className="small text-muted"
                                          style={{ cursor: "pointer" }}
                                        >
                                          รายละเอียดเทคนิค
                                        </summary>
                                        <pre
                                          className="border rounded p-2 mt-1 small bg-light"
                                          style={{
                                            maxWidth: 560,
                                            maxHeight: 160,
                                            overflow: "auto",
                                            whiteSpace: "pre-wrap",
                                          }}
                                        >
                                          {h.technical}
                                        </pre>
                                      </details>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="card-footer bg-white d-flex flex-wrap gap-3 justify-content-between align-items-center">
                    <div className="text-muted small">
                      {results.length === 0
                        ? "จำนวน 0 รายการ"
                        : `กำลังแสดง ${displayFrom}–${displayTo} จาก ${orderedResults.length} รายการ`}
                    </div>

                    <div className="d-flex align-items-center gap-2">
                      <nav aria-label="ผลการส่ง pagination">
                        <ul className="pagination pagination-sm mb-0">
                          <li
                            className={`page-item ${
                              currentPage === 1 ? "disabled" : ""
                            }`}
                          >
                            <button
                              className="page-link"
                              onClick={() => setPage(1)}
                              aria-label="First"
                            >
                              «
                            </button>
                          </li>
                          <li
                            className={`page-item ${
                              currentPage === 1 ? "disabled" : ""
                            }`}
                          >
                            <button
                              className="page-link"
                              onClick={() => setPage((p) => Math.max(1, p - 1))}
                              aria-label="Previous"
                            >
                              ‹
                            </button>
                          </li>
                          <li
                            className={`page-item ${
                              currentPage === totalPages ? "disabled" : ""
                            }`}
                          >
                            <button
                              className="page-link"
                              onClick={() =>
                                setPage((p) => Math.min(totalPages, p + 1))
                              }
                              aria-label="Next"
                            >
                              ›
                            </button>
                          </li>
                          <li
                            className={`page-item ${
                              currentPage === totalPages ? "disabled" : ""
                            }`}
                          >
                            <button
                              className="page-link"
                              onClick={() => setPage(totalPages)}
                              aria-label="Last"
                            >
                              »
                            </button>
                          </li>
                        </ul>
                      </nav>

                      <div className="vr mx-2" />

                      <button
                        className="btn btn-sm btn-outline-warning"
                        onClick={retryFailed}
                        disabled={sending || results.every((r) => r.ok)}
                      >
                        ส่งซ้ำเฉพาะที่ล้มเหลว
                      </button>

                      <button
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => {
                          try {
                            const header = [
                              "sent_at_iso",
                              "type",
                              "label",
                              "id",
                              "status",
                              "ok",
                              "body",
                            ];
                            const rows = orderedResults.map((r) => {
                              const meta = bigList.find((x) => x.id === r.id);
                              const label = (meta?.label || "").replaceAll('"','""');
                              const body = String(r.body || "").replaceAll('"','""');
                              const iso = r.sentAt ? new Date(r.sentAt).toISOString() : "";
                              const type = String(r.id).startsWith("C")
                                ? "GROUP"
                                : String(r.id).startsWith("U")
                                ? "USER"
                                : "UNKNOWN";
                              return `"${iso}","${type}","${label}","${r.id}","${r.status}","${r.ok}","${body}"`;
                            });
                            const csv = [header.join(","), ...rows].join("\n");
                            const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `line-results-${Date.now()}.csv`;
                            a.click();
                            URL.revokeObjectURL(url);
                          } catch (e) {
                            window.alert("ไม่สามารถส่งออก CSV ได้: " + e);
                          }
                        }}
                      >
                        ส่งออก CSV
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </>
        )}

        {/* ===================== INBOX TAB ===================== */}
        {tab === 'inbox' && (
          <div className="row g-3">
            <section className="col-12">
              <InboxPanel
                token={token}
                backendBase={backendBase}
                avatarCache={avatarCache}
                setAvatarCache={setAvatarCache}
                idType={idType}
                bigList={bigList}
                setGroups={setGroups}
                setUsers={setUsers}
              />
            </section>
          </div>
        )}
      </main>


      {/* ===== Modal เพิ่ม (ID เดา type จากตัวแรก) ===== */}
      {showAddModal && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,0.5)" }}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form
                onSubmit={async (e) => {
                  e?.preventDefault?.();
                  const label = newLabel.trim() || "ไม่ระบุ";
                  const id = newId.trim();
                  if (!id) return window.alert("กรุณากรอก ID");
                  const kind = idType(id);
                  if (kind === "unknown")
                    return window.alert(
                      "ID ต้องขึ้นต้นด้วย C (Group) หรือ U (User) นะคะ"
                    );
                  const exists =
                    groups.some((g) => g.id === id) ||
                    users.some((u) => u.id === id);
                  if (exists) return window.alert("มี ID นี้อยู่แล้ว");
                  if (kind === "group")
                    setGroups((prev) => [
                      { id, label, selected: true },
                      ...prev,
                    ]);
                  else
                    setUsers((prev) => [
                      { id, label, selected: true },
                      ...prev,
                    ]);
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    next.add(id);
                    return next;
                  });
                  setShowAddModal(false);
                  // ดึง avatar ของรายการที่พึ่งเพิ่ม
                  fetchAndApplyAvatar({ id, type: kind });
                }}
              >
                <div className="modal-header">
                  <h5 className="modal-title">
                    <i className="bi bi-person-gear me-2" />
                    เพิ่มผู้ใช้หรือกลุ่ม
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    onClick={() => setShowAddModal(false)}
                  />
                </div>

                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">ชื่อ (แสดงผลในรายการ)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="เช่น ทีมซัพพอร์ต / คุณเอ"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                    />
                    <div className="form-text">
                      เว้นว่างได้ ระบบจะแสดงเป็น “ไม่ระบุ”
                    </div>
                  </div>
                  <div className="mb-1">
                    <label className="form-label">ID</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="เช่น C1234abcd... หรือ Uabcd1234..."
                      value={newId}
                      onChange={(e) => setNewId(e.target.value)}
                      required
                    />
                    <div className="text-muted small">
                      * ระบบจะจำแนกจากตัวอักษรแรกของ ID ให้อัตโนมัติ
                    </div>
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowAddModal(false)}
                  >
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

      {/* ===== Modal เปลี่ยนชื่อ ===== */}
      {showRenameModal && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,0.5)" }}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={doRename}>
                <div className="modal-header">
                  <h5 className="modal-title">
                    <i className="bi bi-pencil-square me-2" />
                    เปลี่ยนชื่อ
                    {renameTarget?.type === "user" ? "ผู้ใช้" : "กลุ่ม"}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    onClick={() => setShowRenameModal(false)}
                  />
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">ชื่อ (แสดงผลในรายการ)</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="เช่น ทีมซัพพอร์ต / คุณเอ"
                      value={renameLabel}
                      onChange={(e) => setRenameLabel(e.target.value)}
                      autoFocus
                    />
                    <div className="form-text">
                      * เปลี่ยนเฉพาะชื่อที่แสดงในแอปนี้ ไม่กระทบ LINE จริง
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowRenameModal(false)}
                  >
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

      {/* ===== Modal ตั้งค่า (ย่อ) ===== */}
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
                      <i
                        className={`bi ${
                          showToken ? "bi-eye-slash" : "bi-eye"
                        }`}
                      />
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
                    placeholder="http://localhost:5174/api/push"
                  />
                  <div className="form-text">
                    ใส่ปลายทาง Proxy API ของคุณ (เช่น{" "}
                    <code>http://localhost:5174/api/push</code>)
                  </div>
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

      {/* ===== Manage templates ===== */}
      {showManageTpl && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,0.5)" }}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 className="modal-title">
                  <i className="bi bi-collection me-2" />
                  จัดการเทมเพลต
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowManageTpl(false)}
                />
              </div>
              <div className="modal-body">
                {templates.length === 0 ? (
                  <div className="text-muted small">ยังไม่มีเทมเพลต</div>
                ) : (
                  <ul className="list-group">
                    {templates.map((t) => (
                      <li key={t.id} className="list-group-item">
                        <div className="d-flex justify-content-between align-items-start">
                          <div>
                            <div className="fw-semibold">{t.name}</div>
                            <pre
                              className="small text-muted mb-0"
                              style={{
                                whiteSpace: "pre-wrap",
                                maxHeight: 120,
                                overflow: "auto",
                              }}
                            >
                              {t.text}
                            </pre>
                          </div>
                          <div className="d-flex gap-2">
                            <button
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => {
                                setMessage(t.text);
                                setSelectedTplId(t.id);
                              }}
                            >
                              ใช้
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => {
                                const next = templates.filter(
                                  (x) => x.id !== t.id
                                );
                                setTemplates(next);
                                localStorage.setItem(
                                  TPL_KEY,
                                  JSON.stringify(next)
                                );
                                if (selectedTplId === t.id)
                                  setSelectedTplId(next[0]?.id || "");
                              }}
                            >
                              ลบ
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="modal-footer">
                <button
                  className="btn btn-outline-secondary"
                  onClick={() => setShowManageTpl(false)}
                >
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSaveTpl && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(0,0,0,0.5)" }}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <form onSubmit={saveCurrentAsTemplate}>
                <div className="modal-header">
                  <h5 className="modal-title">
                    <i className="bi bi-bookmark-plus me-2" />
                    บันทึกเป็นเทมเพลต
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setShowSaveTpl(false)}
                  />
                </div>

                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">ชื่อเทมเพลต</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="เช่น แจ้งงานเช้า"
                      value={tplName}
                      onChange={(e) => setTplName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-2">
                    <label className="form-label">ตัวอย่างเนื้อหา</label>
                    <textarea
                      className="form-control"
                      rows={8}
                      placeholder="พิมพ์ข้อความของเทมเพลตที่ต้องการบันทึก..."
                      value={tplBody}
                      onChange={(e) => setTplBody(e.target.value)}
                      required
                    />
                    <div className="form-text">
                      เคล็ดลับ:
                      คลิกปุ่มตัวแปรด้านบนช่องส่งข้อความเพื่อคัดลอกรูปแบบ
                      แล้วนำมาแทรกที่นี่ได้ค่ะ
                    </div>
                  </div>

                  <details className="mt-2">
                    <summary
                      className="small text-muted"
                      style={{ cursor: "pointer" }}
                    >
                      ดูตัวอย่างข้อความ (ขยายตัวแปรแบบคร่าว ๆ)
                    </summary>
                    <pre
                      className="form-control mt-2"
                      style={{ whiteSpace: "pre-wrap" }}
                    >
                      {tplBody || "—"}
                    </pre>
                  </details>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowSaveTpl(false)}
                  >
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
    </div>
  );
}
