// App.jsx — LINE Group Sender (App + utils merged)
// React + Bootstrap + react-window + fuse.js
import Sidebar from '../../Components/Sidebar';
import React, {
  useMemo, useState, useEffect, useCallback
} from "react";
import SendPanel from "../../Components/LineSend";
import InboxPanel from "../../Components/LineInbox";
import api from '../../api'; // << ใช้ axios instance กลาง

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

// meaningful label?
const isMeaningfulLabel = (s) =>
  !!(s && String(s).trim() && String(s).trim() !== "ไม่ระบุ");

// best label from object
const pickBestLabel = (it = {}) =>
  it.label || it.displayName || it.groupName || it.name || it.title || "";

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
  const [tab, setTab] = useState('send'); // 'send' | 'inbox'

  // Destinations + Avatars (shared across tabs)
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [avatarCache, setAvatarCache] = useState(() => loadAvatarCache());
  useEffect(() => saveAvatarCache(avatarCache), [avatarCache]);

  // รวมรายการปลายทางทั้งหมด (เมโมไลซ์)
  const bigList = useMemo(() => {
    const a = groups.map(g => ({ ...g, type: "group" }));
    const b = users.map(u => ({ ...u, type: "user" }));
    return [...a, ...b];
  }, [groups, users]);

  // OA info (header) — ไม่มีการกรอก token ฝั่ง FE แล้ว
  const [botInfo, setBotInfo] = useState(null);
  const [botInfoErr, setBotInfoErr] = useState("");
  const [checkingOA, setCheckingOA] = useState(false);

  const loadBotInfo = useCallback(async () => {
    setCheckingOA(true);
    setBotInfo(null);
    setBotInfoErr("");
    try {
      // backend จะ fallback ใช้ LINE_CHANNEL_ACCESS_TOKEN จาก .env เอง
      const { data } = await api.get("/linegroup/botinfo");
      if (data?.ok) setBotInfo(data.data);
      else setBotInfoErr(data?.data?.error || data?.error || "ไม่สามารถดึงข้อมูล OA");
    } catch (e) {
      setBotInfoErr(String(e?.message || e));
    } finally {
      setCheckingOA(false);
    }
  }, []);

  useEffect(() => {
    // โหลดสถานะ OA ทันทีที่เปิดหน้า
    loadBotInfo();
  }, [loadBotInfo]);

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
            label: isMeaningfulLabel(incomingLabel) ? incomingLabel.trim() : "",
            selected: false,
          });
        } else {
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
      const { data } = await api.get("/linegroup/destinations");
      if (data?.ok && Array.isArray(data.items)) mergeRemoteDestinations(data.items);
    } catch {}
  }, [mergeRemoteDestinations]);

  // ===== Avatar/Profile helpers (via backend proxy) =====
  const profileEndpointFetchViaProxy = async (item) => {
    // ไม่ต้องส่ง x-access-token แล้ว
    const { data } = await api.get("/linegroup/profile", {
      params: { type: item.type, id: item.id },
    });
    return data; // { ok:true, ...profile fields }
  };

  const fetchAndApplyAvatar = async (item) => {
    if (!item?.id) return;
    if (avatarCache[item.id]?.url && isMeaningfulLabel(item.label)) return;
    try {
      const data = await profileEndpointFetchViaProxy(item);
      const url = data?.pictureUrl || "";
      const name = data?.displayName || data?.groupName || "";
      if (url) setAvatarCache((prev) => ({ ...prev, [item.id]: { url, name, t: Date.now() } }));
      if (isMeaningfulLabel(name) && (!isMeaningfulLabel(item.label))) {
        if (item.type === "group")
          setGroups((prev) => prev.map((g) => (g.id === item.id ? { ...g, label: name } : g)));
        else
          setUsers((prev) => prev.map((u) => (u.id === item.id ? { ...u, label: name } : u)));
      }
    } catch {}
  };

  // ===== Batch เติมชื่อ/รูปจากโปรไฟล์อัตโนมัติ (ไม่พึ่ง token ฝั่ง FE แล้ว) =====
  useEffect(() => {
    const all = [
      ...groups.map((g) => ({ ...g, type: "group" })),
      ...users.map((u) => ({ ...u, type: "user" })),
    ];
    const NEED = all.filter((x) => !isMeaningfulLabel(x.label) || !avatarCache[x.id]?.url).slice(0, 30);
    let cancelled = false;
    (async () => {
      for (const item of NEED) {
        if (cancelled) break;
        await fetchAndApplyAvatar(item);
        await new Promise((r) => setTimeout(r, 120));
      }
    })();
    return () => { cancelled = true; };
  }, [groups, users]); // ไม่ต้องใส่ avatarCache ใน deps จะได้ไม่วนถี่

  // ===== Settings modal =====
  const [showSettings, setShowSettings] = useState(false);

  // ===== Render =====
  const oaConnected = !!botInfo && !botInfoErr;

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

          {/* Right: OA status + Settings */}
          <div className="d-flex align-items-center gap-3">
            {/* สถานะ OA */}
            <div className="d-flex align-items-center gap-2 small">
              <span
                className={`badge rounded-pill ${oaConnected ? 'text-bg-success' : (botInfoErr ? 'text-bg-danger' : 'text-bg-secondary')}`}
                title={botInfoErr || (oaConnected ? 'เชื่อมต่อสำเร็จ' : 'ยังไม่เชื่อมต่อ')}
              >
                {checkingOA ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
                    ตรวจสอบ…
                  </>
                ) : oaConnected ? 'เชื่อม OA แล้ว' : (botInfoErr ? 'เชื่อม OA ไม่สำเร็จ' : 'ยังไม่เชื่อม')}
              </span>

              {/* ชื่อ OA (ถ้ามี) */}
              {oaConnected && (
                <div className="d-flex align-items-center gap-2">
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
                      style={{ width: 28, height: 28, background: "rgba(0,0,0,.08)" }}
                    >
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
              )}
            </div>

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
            // ไม่ต้องส่ง token แล้ว แต่คง prop ไว้เพื่อไม่ให้ component เดิมพัง (จะว่างไว้)
            token=""
            groups={groups} setGroups={setGroups}
            users={users} setUsers={setUsers}
            avatarCache={avatarCache} setAvatarCache={setAvatarCache}
            idType={idType}
            syncDestinations={syncDestinations}
            fetchAndApplyAvatar={fetchAndApplyAvatar}
            utils={{ fmtBytes, useDebouncedValue, idType, humanizeResult }}
          />
        ) : (
          <div className="row g-3">
            <section className="col-12">
              <InboxPanel
                // คง prop token ไว้เพื่อเข้ากันได้กับโค้ดเดิม (backend จะ fallback .env)
                token=""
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
                {/* สถานะ OA แบบเช็ค (อ่านจากเซิร์ฟเวอร์) */}
                <div className="d-flex align-items-center justify-content-between border rounded p-3 mb-3">
                  <div className="d-flex align-items-center gap-2">
                    <i className="bi bi-plug"></i>
                    <div>
                      <div className="fw-semibold">สถานะการเชื่อมต่อ LINE OA</div>
                      <div className="text-muted small">
                        ระบบจะใช้ค่า <code>LINE_CHANNEL_ACCESS_TOKEN</code> จากฝั่งเซิร์ฟเวอร์โดยอัตโนมัติ
                      </div>
                    </div>
                  </div>
                  <div className="form-check form-switch m-0">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      role="switch"
                      id="oaConnected"
                      checked={oaConnected}
                      readOnly
                    />
                    <label className="form-check-label small ms-2" htmlFor="oaConnected">
                      {oaConnected ? 'เชื่อมแล้ว' : 'ยังไม่เชื่อม'}
                    </label>
                  </div>
                </div>

                {/* แสดงชื่อ OA เดิม (อ่านอย่างเดียว) */}
                <div className="mb-2">
                  <label className="form-label">ชื่อ OA</label>
                  <input
                    className="form-control"
                    value={botInfo?.displayName || ''}
                    placeholder="—"
                    readOnly
                  />
                </div>
                <div className="mb-2">
                  <label className="form-label">Basic ID</label>
                  <input
                    className="form-control"
                    value={botInfo?.basicId || ''}
                    placeholder="—"
                    readOnly
                  />
                </div>
                <div className="form-text">
                  * ค่า API_BASE จะอ่านจาก <code>REACT_APP_API_URL</code> ผ่านไฟล์ <code>src/api.js</code>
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
                  onClick={loadBotInfo}
                  disabled={checkingOA}
                >
                  {checkingOA ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      กำลังตรวจสอบ…
                    </>
                  ) : (
                    <>
                      <i className="bi bi-arrow-repeat me-1" /> ตรวจสอบอีกครั้ง
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
