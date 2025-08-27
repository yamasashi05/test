// App.jsx — LINE Group Sender (App + utils merged into single file)
// React + Bootstrap + react-window + fuse.js
import Sidebar from '../../Components/Sidebar';
import React, {
  useMemo, useState, useEffect, useCallback
} from "react";
import SendPanel from "../../Components/LineSend";
import InboxPanel from "../../Components/LineInbox";

/* ----------------------------------------------------------------
   utils.js (merged here)
-----------------------------------------------------------------*/
const fmtBytes = (n) => {
  if (!n && n !== 0) return "";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0, x = n;
  while (x >= 1024 && i < u.length - 1) { x /= 1024; i++; }
  return `${x.toFixed(i ? 1 : 0)} ${u[i]}`;
};

function useDebouncedValue(value, delay = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

const idType = (id = "") =>
  String(id).startsWith("C") ? "group"
  : String(id).startsWith("U") ? "user"
  : "unknown";

const AVA_KEY = "line-group-sender-avatars";
const loadAvatarCache = () => {
  try { return JSON.parse(localStorage.getItem(AVA_KEY) || "{}"); }
  catch { return {}; }
};
const saveAvatarCache = (map) => {
  try { localStorage.setItem(AVA_KEY, JSON.stringify(map)); } catch {}
};

// ช่วยตัดสินว่าชื่อที่มี "มีความหมาย" ไหม (ไม่ใช่ค่าว่าง/ไม่ระบุ)
const isMeaningfulLabel = (s) =>
  !!(s && String(s).trim() && String(s).trim() !== "ไม่ระบุ");

// ดึงชื่อที่ดีที่สุดจากอ็อบเจ็กต์ปลายทาง (ลองหลายคีย์เผื่อโครงสร้าง API ต่างกัน)
const pickBestLabel = (it = {}) =>
  it.label || it.displayName || it.groupName || it.name || it.title || "";

// LINE profile endpoints (สำหรับตรงยิง ไม่ได้ใช้ตรง ๆ เพราะเราไปผ่าน proxy)
function profileEndpointOf(item) {
  if (!item?.id) return null;
  if (item.type === "user")  return `https://api.line.me/v2/bot/profile/${item.id}`;
  if (item.type === "group") return `https://api.line.me/v2/bot/group/${item.id}/summary`;
  return null;
}

// === Humanize LINE API result ===
const safeParseJSON = (s) => {
  if (typeof s !== "string") return null;
  try { return JSON.parse(s); } catch { return null; }
};
const pickFirstDetail = (obj) => {
  const arr = Array.isArray(obj?.details) ? obj.details : [];
  const d = arr[0] || null;
  if (!d) return null;
  const prop = d.property ? ` (${d.property})` : "";
  return `${d.message || "รายละเอียดย่อยไม่ระบุ"}${prop}`;
};
/** แปลงผลลัพธ์ให้เป็นข้อความสรุป */
function humanizeResult(r, meta) {
  const label = meta?.label || "ปลายทางนี้";
  const st = r.status;
  const raw = typeof r.body === "string" ? r.body : JSON.stringify(r.body || {});
  const j = safeParseJSON(raw);
  const msg = j?.message || j?.error || null;
  const detail = pickFirstDetail(j);
  const tech = msg || detail ? [msg, detail].filter(Boolean).join(" — ") : null;

  if (st === "NET") return {
    summary: `เชื่อมต่อเครือข่ายล้มเหลว — ระบบติดต่อเซิร์ฟเวอร์ไม่ได้`,
    technical: raw,
  };

  const code = Number(st);
  if (r.ok && code >= 200 && code < 300) return { summary: `ส่งถึง “${label}” สำเร็จ`, technical: raw };

  let summary = "";
  switch (code) {
    case 400: summary = `รูปแบบข้อมูลหรือค่าใดค่าหนึ่งไม่ถูกต้อง`; break;
    case 401: summary = `Token ไม่ถูกต้อง/หมดอายุ - กรุณาตรวจสอบ Channel Access Token`; break;
    case 403: summary = `ไม่มีสิทธิ์ส่งถึง “${label}” - บอทอาจไม่ได้อยู่ในกลุ่มนี้หรือไม่มีสิทธิ์`; break;
    case 404: summary = `ไม่พบ “${label}” - ปลายทางอาจถูกลบ/ออกจากกลุ่ม`; break;
    case 409: summary = `คำขอชนกัน - มีการส่งซ้ำหรือขัดแย้งกัน`; break;
    case 413:
    case 414: summary = `ข้อความยาวเกินไปหรือคำขอใหญ่เกิน - กรุณาลดความยาวข้อความ/ไฟล์`; break;
    case 415: summary = `ชนิดข้อมูลไม่รองรับ - ตรวจชนิดคอนเทนต์`; break;
    case 429: summary = `ส่งถี่เกินไป - ระบบจำกัดอัตราการส่ง กรุณาลองใหม่ภายหลัง`; break;
    default:
      summary = code >= 500 && code <= 599
        ? `เซิร์ฟเวอร์ปลายทางมีปัญหา - กรุณาลองใหม่ภายหลัง`
        : `เกิดข้อผิดพลาด (${code})`;
  }
  return { summary, technical: tech ? raw : undefined };
}

/* ----------------------------------------------------------------
   App.jsx (uses the merged utils above)
-----------------------------------------------------------------*/
export default function App() {
  // ===== Global states =====
  const [tab, setTab] = useState('send');               // 'send' | 'inbox'
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [backendUrl, setBackendUrl] = useState("http://localhost:5174/api/push");

  // Destinations + Avatars (shared across tabs)
  const [groups, setGroups] = useState([
    { id: "C1234567890abcdef1234567890abcde", label: "ทีมพัฒนา", selected: false },
    { id: "C0987654321fedcba0987654321fedcba", label: "ฝ่ายขาย", selected: false },
  ]);
  const [users, setUsers] = useState([]);
  const [avatarCache, setAvatarCache] = useState(() => loadAvatarCache());
  useEffect(() => saveAvatarCache(avatarCache), [avatarCache]);

  // รวมรายการปลายทางทั้งหมด (เมโมไลซ์)
  const bigList = useMemo(() => {
    const a = groups.map(g => ({ ...g, type: "group" }));
    const b = users.map(u => ({ ...u, type: "user" }));
    return [...a, ...b];
  }, [groups, users]);

  // OA info (header)
  const backendBase = useMemo(() => {
    try {
      const u = new URL(backendUrl);
      return `${u.protocol}//${u.host}`;
    } catch { return ""; }
  }, [backendUrl]);
  const [botInfo, setBotInfo] = useState(null);
  const [botInfoErr, setBotInfoErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setBotInfo(null);
      setBotInfoErr("");
      if (!token.trim() || !backendBase) return;
      try {
        const url = new URL("/api/botinfo", backendBase);
        const r = await fetch(url.toString(), { headers: { "x-access-token": token.trim() } });
        const j = await r.json();
        if (cancelled) return;
        if (j?.ok) setBotInfo(j.data);
        else setBotInfoErr(j?.data?.error || j?.error || "ไม่สามารถดึงข้อมูล OA");
      } catch (e) {
        if (!cancelled) setBotInfoErr(String(e));
      }
    })();
    return () => { cancelled = true; };
  }, [token, backendBase]);

  // ===== Sync destinations from backend (used in SendPanel toolbar) =====
  const mergeRemoteDestinations = useCallback((items = []) => {
    if (!Array.isArray(items)) return;
    const remoteGroups = [], remoteUsers = [];
    for (const it of items) {
      const t = it.type || idType(it.id);
      if (t === "group") remoteGroups.push(it);
      else if (t === "user") remoteUsers.push(it);
    }
    const mergeList = (localList, remoteList) => {
      const map = new Map(localList.map((x) => [x.id, x]));
      for (const r of remoteList) {
        const old = map.get(r.id);
        const incomingLabel = pickBestLabel(r);
        if (!old) {
          map.set(r.id, {
            id: r.id,
            // ถ้ายังไม่มีชื่อที่มีความหมาย ให้เว้น "" ไว้รอเติมจาก profile/inbox
            label: isMeaningfulLabel(incomingLabel) ? incomingLabel.trim() : "",
            selected: false,
          });
        } else {
          // อัปเดตเฉพาะเมื่อของเดิมยังไม่ meaningful
          const nextLabel = isMeaningfulLabel(old.label)
            ? old.label
            : (isMeaningfulLabel(incomingLabel) ? incomingLabel.trim() : old.label);
          map.set(r.id, { ...old, label: nextLabel });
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
        const name = pickBestLabel(it);
        if (url && !next[it.id]?.url)
          next[it.id] = { url, name, t: Date.now() };
      }
      return next;
    });
  }, []);

  const syncDestinations = useCallback(async () => {
    try {
      if (!backendBase) return;
      const url = new URL("/api/destinations", backendBase);
      const r = await fetch(url.toString());
      const j = await r.json();
      if (j?.ok && Array.isArray(j.items)) mergeRemoteDestinations(j.items);
    } catch {}
  }, [backendBase, mergeRemoteDestinations]);

  // ===== Avatar/Profile helpers (via backend proxy) =====
  const profileEndpointFetchViaProxy = async (item) => {
    if (!backendBase) throw new Error("No backendBase");
    const url = new URL("/api/profile", backendBase);
    url.searchParams.set("type", item.type);
    url.searchParams.set("id", item.id);
    const r = await fetch(url.toString(), { headers: { "x-access-token": token.trim() } });
    if (!r.ok) throw new Error(`Proxy ${r.status}`);
    return r.json();
  };

  const fetchAndApplyAvatar = async (item) => {
    if (!item?.id || !token.trim()) return;
    // ถ้ามี avatar อยู่แล้ว "และ" label มีความหมายแล้ว ค่อยข้าม
    if (avatarCache[item.id]?.url && isMeaningfulLabel(item.label)) return;

    const endpoint = profileEndpointOf(item);
    if (!endpoint) return;
    try {
      const data = await profileEndpointFetchViaProxy(item);
      const url = data?.pictureUrl || "";
      const name = data?.displayName || data?.groupName || "";

      if (url) setAvatarCache((prev) => ({ ...prev, [item.id]: { url, name, t: Date.now() } }));

      // อัปเดตชื่อถ้าเดิมยังว่าง/หรือเป็น "ไม่ระบุ"
      if (isMeaningfulLabel(name) && (!isMeaningfulLabel(item.label))) {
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

  // ===== Batch เติมชื่อ/รูปจากโปรไฟล์อัตโนมัติเมื่อมี token =====
  useEffect(() => {
    if (!token.trim()) return;
    const all = [
      ...groups.map((g) => ({ ...g, type: "group" })),
      ...users.map((u) => ({ ...u, type: "user" })),
    ];
    // เลือกเฉพาะรายการที่ "ยังไม่มีชื่อ meaningful" หรือ "ยังไม่มี avatar"
    const NEED = all.filter((x) => !isMeaningfulLabel(x.label) || !avatarCache[x.id]?.url).slice(0, 30);
    let cancelled = false;
    (async () => {
      for (const item of NEED) {
        if (cancelled) break;
        await fetchAndApplyAvatar(item);
        await new Promise((r) => setTimeout(r, 120)); // ผ่อนภาระ
      }
    })();
    return () => { cancelled = true; };
  }, [token, groups, users]); // ไม่ต้องใส่ avatarCache ใน deps จะได้ไม่วนถี่

  // ===== Settings modal =====
  const [showSettings, setShowSettings] = useState(false);

  // ===== Render =====
  return (
    <div className="bg-light min-vh-100">
      {/* Header */}
      <header className="border-bottom bg-white sticky-top" style={{ marginTop: "-56px" }}>
        <div className="container-fluid py-3 d-flex align-items-center justify-content-between">
          {/* Left: App brand */}
          <div className="d-flex align-items-center gap-3">
            <div className="bg-success bg-gradient rounded-3 d-inline-flex align-items-center justify-content-center" style={{ width: 36, height: 36 }}>
              <div style={{opacity:0}}><Sidebar /></div>
              <i className="bi bi-chat-dots text-white" />
            </div>
            <div>
              <div className="fw-semibold">LINE Group Sender</div>
              <div className="text-muted small">ส่งข้อความไปยังหลายปลายทาง (Group/User) พร้อมกัน</div>
            </div>
          </div>

          {/* Right: OA info + Settings */}
          <div className="d-flex align-items-center gap-3">
            {botInfo ? (
              <div className="d-flex align-items-center gap-2 small">
                {botInfo.pictureUrl ? (
                  <img src={botInfo.pictureUrl} alt="OA" width={28} height={28}
                       className="rounded-circle object-fit-cover" style={{ objectFit: "cover" }}/>
                ) : (
                  <div className="rounded-circle d-inline-flex align-items-center justify-content-center"
                       style={{ width: 28, height: 28, background: "rgba(0,0,0,.08)" }}>
                    <i className="bi bi-person-badge" />
                  </div>
                )}
                <div className="d-flex flex-column">
                  <span className="fw-semibold text-truncate" style={{ maxWidth: 200 }}>
                    {botInfo.displayName || "LINE OA"}
                  </span>
                  <span className="text-muted">{botInfo.basicId}</span>
                </div>
              </div>
            ) : botInfoErr ? (
              <span className="text-danger small" title={botInfoErr}>OA ไม่พบ</span>
            ) : (
              <span className="text-muted small">ไม่ได้เชื่อม OA</span>
            )}

            <button className="btn btn-outline-secondary btn-sm" aria-label="Settings" onClick={() => setShowSettings(true)}>
              <i className="bi bi-gear" />
            </button>
          </div>
        </div>
      </header>

      {/* Tabs */}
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
        {tab === 'send' ? (
          <SendPanel
            token={token}
            backendUrl={backendUrl}
            backendBase={backendBase}
            groups={groups} setGroups={setGroups}
            users={users} setUsers={setUsers}
            avatarCache={avatarCache} setAvatarCache={setAvatarCache}
            idType={idType}
            syncDestinations={syncDestinations}
            fetchAndApplyAvatar={fetchAndApplyAvatar}
            // ← ส่ง utils ลงไปแทน utils.js
            utils={{ fmtBytes, useDebouncedValue, idType, humanizeResult }}
          />
        ) : (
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

      {/* Settings Modal */}
      {showSettings && (
        <div className="modal fade show" style={{ display: "block", background: "rgba(0,0,0,0.5)" }} role="dialog" aria-modal="true" aria-labelledby="settings-title">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content shadow">
              <div className="modal-header">
                <h5 id="settings-title" className="modal-title"><i className="bi bi-gear me-2" />ตั้งค่าระบบ</h5>
                <button type="button" className="btn-close" onClick={() => setShowSettings(false)} />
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
                    <button className="btn btn-outline-secondary" onClick={() => setShowToken(v => !v)}>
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
                    placeholder="http://localhost:5174/api/push"
                  />
                  <div className="form-text">
                    ใส่ปลายทาง Proxy API ของคุณ (เช่น <code>http://localhost:5174/api/push</code>)
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setShowSettings(false)}>ปิด</button>
                <button type="button" className="btn btn-primary" onClick={() => setShowSettings(false)} title="ค่าถูกบันทึกอัตโนมัติ">
                  <i className="bi bi-check2 me-1" />เสร็จสิ้น
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
