// pages/LineGroup.js — LINE Group Sender (App + utils merged)
import React, { useMemo, useState, useEffect, useCallback } from "react";
import SendPanel from "./LineSend";
import InboxPanel from "./LineInbox";
import LineFlex from "./LineFlex"; // <<< เพิ่มแท็บ Flex
import FlexDailyReportPanel from "./FlexDailyReportPanel";
import LineFlexReminderManager from "./LineFlexReminderManager";
import ServiceContractInvoicePanel from "./ServiceContractInvoicePanel";
import './LineGroup.css';
import api from '../api'; // axios instance กลาง

// --------------------------------------------------------------
// Lightweight i18n for this page (EN/TH) synced with Sidebar.js
// Reads initial language from localStorage('language') and updates
// when Sidebar dispatches the 'language-changed' custom event.
// --------------------------------------------------------------
const I18N = {
  th: {
    pageTitle: 'LINE Group Sender',
    pageSubtitle: 'ส่งข้อความไปยังหลายปลายทาง (Group/User) พร้อมกัน',
    oaStatus_ok_title: 'เชื่อมต่อสำเร็จ',
    oaStatus_ng_title: 'ยังไม่เชื่อมต่อ',
    oaStatus_checking: 'ตรวจสอบ…',
    oaStatus_connected: 'เชื่อม OA แล้ว',
    oaStatus_failed: 'เชื่อม OA ไม่สำเร็จ',
    oaStatus_notConnected: 'ยังไม่เชื่อม',
    settings: 'ตั้งค่า',
    workMenu: 'เมนูการทำงาน',
    tab_send: 'ส่งข้อความ',
    tab_inbox: 'กล่องข้อความ',
    tab_flex: 'LINE Flex',
    subtab_holiday: 'แจ้งวันหยุด',
    subtab_daily: 'รายงานรายวัน',
    subtab_reminder: 'เตือนความจำ',
    subtab_service_contract: 'ใบแจ้งหนี้บริการ',
    modal_title: 'ตั้งค่าระบบ',
    modal_subtitle: 'ตรวจสอบและดูรายละเอียดการเชื่อมต่อ LINE OA',
    modal_connTitle: 'สถานะการเชื่อมต่อ LINE OA',
    modal_connDesc: 'ระบบจะใช้ค่า LINE_CHANNEL_ACCESS_TOKEN จากฝั่งเซิร์ฟเวอร์โดยอัตโนมัติ',
    modal_connOn: 'เชื่อมแล้ว',
    modal_connOff: 'ยังไม่เชื่อม',
    modal_oaName: 'ชื่อ OA',
    modal_basicId: 'Basic ID',
    modal_apiNote: '* ค่า API_BASE จะอ่านจาก REACT_APP_API_URL ผ่านไฟล์ src/api.js',
    modal_close: 'ปิดหน้าต่าง',
    modal_checking: 'กำลังตรวจสอบ…',
    modal_checkAgain: 'ตรวจสอบอีกครั้ง',

    // humanizeResult
    hr_defaultLabel: 'ปลายทางนี้',
    hr_detailMissing: 'รายละเอียดย่อยไม่ระบุ',
    hr_netFail: 'เชื่อมต่อเครือข่ายล้มเหลว — ระบบติดต่อเซิร์ฟเวอร์ไม่ได้',
    hr_successTo: (label) => `ส่งถึง “${label}” สำเร็จ`,
    hr_400: 'รูปแบบข้อมูลหรือค่าใดค่าหนึ่งไม่ถูกต้อง',
    hr_401: 'Token ไม่ถูกต้อง/หมดอายุ - กรุณาตรวจสอบ Channel Access Token',
    hr_403: (label) => `ไม่มีสิทธิ์ส่งถึง “${label}” - บอทอาจไม่ได้อยู่ในกลุ่มนี้หรือไม่มีสิทธิ์`,
    hr_404: (label) => `ไม่พบ “${label}” - ปลายทางอาจถูกลบ/ออกจากกลุ่ม`,
    hr_409: 'คำขอชนกัน - มีการส่งซ้ำหรือขัดแย้งกัน',
    hr_413_414: 'ข้อความยาวเกินไปหรือคำขอใหญ่เกิน - กรุณาลดความยาวข้อความ/ไฟล์',
    hr_415: 'ชนิดข้อมูลไม่รองรับ - ตรวจชนิดคอนเทนต์',
    hr_429: 'ส่งถี่เกินไป - ระบบจำกัดอัตราการส่ง กรุณาลองใหม่ภายหลัง',
    hr_5xx: 'เซิร์ฟเวอร์ปลายทางมีปัญหา - กรุณาลองใหม่ภายหลัง',
    hr_errWithCode: (code) => `เกิดข้อผิดพลาด (${code})`,
  },
  en: {
    pageTitle: 'LINE Group Sender',
    pageSubtitle: 'Send messages to multiple destinations (Group/User) at once',
    oaStatus_ok_title: 'Connected',
    oaStatus_ng_title: 'Not connected',
    oaStatus_checking: 'Checking…',
    oaStatus_connected: 'OA connected',
    oaStatus_failed: 'OA connect failed',
    oaStatus_notConnected: 'Not connected',
    settings: 'Settings',
    workMenu: 'Menu',
    tab_send: 'Send',
    tab_inbox: 'Inbox',
    tab_flex: 'LINE Flex',
    subtab_holiday: 'Holiday Notice',
    subtab_daily: 'Daily Report',
    subtab_reminder: 'Reminder',
    subtab_service_contract: 'Service Contract Invoice',
    modal_title: 'System Settings',
    modal_subtitle: 'Check and view LINE OA connection details',
    modal_connTitle: 'LINE OA Connection Status',
    modal_connDesc: 'Server uses LINE_CHANNEL_ACCESS_TOKEN automatically',
    modal_connOn: 'Connected',
    modal_connOff: 'Not connected',
    modal_oaName: 'OA Name',
    modal_basicId: 'Basic ID',
    modal_apiNote: '* API_BASE reads from REACT_APP_API_URL via src/api.js',
    modal_close: 'Close',
    modal_checking: 'Checking…',
    modal_checkAgain: 'Check again',

    // humanizeResult
    hr_defaultLabel: 'this destination',
    hr_detailMissing: 'Detail not provided',
    hr_netFail: 'Network connection failed — cannot reach server',
    hr_successTo: (label) => `Sent to “${label}” successfully`,
    hr_400: 'Invalid payload or parameter value',
    hr_401: 'Invalid/expired token — check Channel Access Token',
    hr_403: (label) => `No permission to send to “${label}” — bot may not be in the group or lacks permission`,
    hr_404: (label) => `“${label}” not found — destination may be removed/left`,
    hr_409: 'Conflict — duplicated or conflicting request',
    hr_413_414: 'Message too long or request too large — reduce text/file size',
    hr_415: 'Unsupported content type — check content type',
    hr_429: 'Too many requests — rate limited, try again later',
    hr_5xx: 'Destination server error — try again later',
    hr_errWithCode: (code) => `Error (${code})`,
  },
};

const getLang = () => {
  try { return localStorage.getItem('language') || 'th'; } catch { return 'th'; }
};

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
  try { localStorage.setItem(AVA_KEY, JSON.stringify(map)); } catch { }
};

// meaningful label?
const isMeaningfulLabel = (s) =>
  !!(s && String(s).trim() && String(s).trim() !== "ไม่ระบุ");

// best label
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
  const lang = getLang();
  const missing = I18N[lang]?.hr_detailMissing || I18N.th.hr_detailMissing;
  return `${d.message || missing}${prop}`;
};
function humanizeResult(r, meta) {
  const lang = getLang();
  const t = I18N[lang] || I18N.th;
  const label = meta?.label || t.hr_defaultLabel;
  const st = r.status;
  const raw = typeof r.body === "string" ? r.body : JSON.stringify(r.body || {});
  const j = safeParseJSON(raw);
  const msg = j?.message || j?.error || null;
  const detail = pickFirstDetail(j);
  const tech = msg || detail ? [msg, detail].filter(Boolean).join(" — ") : null;

  if (st === "NET") return { summary: t.hr_netFail, technical: raw };

  const code = Number(st);
  if (r.ok && code >= 200 && code < 300) return { summary: t.hr_successTo(label), technical: raw };

  let summary = "";
  switch (code) {
    case 400: summary = t.hr_400; break;
    case 401: summary = t.hr_401; break;
    case 403: summary = t.hr_403(label); break;
    case 404: summary = t.hr_404(label); break;
    case 409: summary = t.hr_409; break;
    case 413:
    case 414: summary = t.hr_413_414; break;
    case 415: summary = t.hr_415; break;
    case 429: summary = t.hr_429; break;
    default:
      summary = code >= 500 && code <= 599 ? t.hr_5xx : t.hr_errWithCode(code);
  }
  return { summary, technical: tech ? raw : undefined };
}

/* ----------------------------------------------------------------
   Page
-----------------------------------------------------------------*/
export default function LineGroupPage() {
  const [language, setLanguage] = useState(() => getLang());
  const t = (key) => (I18N[language] && I18N[language][key]) ?? (I18N.th && I18N.th[key]) ?? key;

  useEffect(() => {
    const onLangChanged = (e) => {
      const newLang = (e && e.detail) || getLang();
      setLanguage(newLang);
    };
    window.addEventListener('language-changed', onLangChanged);
    const onStorage = (e) => { if (e.key === 'language') setLanguage(e.newValue || 'th'); };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('language-changed', onLangChanged);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const [tab, setTab] = useState('send'); // 'send' | 'inbox' | 'flex'

  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const [avatarCache, setAvatarCache] = useState(() => loadAvatarCache());
  useEffect(() => saveAvatarCache(avatarCache), [avatarCache]);
  const token = localStorage.getItem("token");

  const bigList = useMemo(() => {
    const a = groups.map(g => ({ ...g, type: "group" }));
    const b = users.map(u => ({ ...u, type: "user" }));
    return [...a, ...b];
  }, [groups, users]);

  // OA info
  const [botInfo, setBotInfo] = useState(null);
  const [botInfoErr, setBotInfoErr] = useState("");
  const [checkingOA, setCheckingOA] = useState(false);

  const loadBotInfo = useCallback(async () => {
    setCheckingOA(true);
    setBotInfo(null);
    setBotInfoErr("");
    try {
      const { data } = await api.get("/linegroup/botinfo");
      if (data?.ok) setBotInfo(data.data);
      else setBotInfoErr(data?.data?.error || data?.error || "ไม่สามารถดึงข้อมูล OA");
    } catch (e) {
      setBotInfoErr(String(e?.message || e));
    } finally {
      setCheckingOA(false);
    }
  }, []);
  useEffect(() => { loadBotInfo(); }, [loadBotInfo]);

  // sync destinations
  const isMeaningfulLabelLocal = (s) => !!(s && String(s).trim() && String(s).trim() !== "ไม่ระบุ");
  const pickBestLabelLocal = (it = {}) =>
    it.label || it.displayName || it.groupName || it.name || it.title || "";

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
        const incomingLabel = pickBestLabelLocal(r);
        if (!old) {
          map.set(r.id, {
            id: r.id,
            label: isMeaningfulLabelLocal(incomingLabel) ? incomingLabel.trim() : "",
            selected: false,
          });
        } else {
          const nextLabel = isMeaningfulLabelLocal(old.label)
            ? old.label
            : (isMeaningfulLabelLocal(incomingLabel) ? incomingLabel.trim() : old.label);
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
        const name = pickBestLabelLocal(it);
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
    } catch { }
  }, [mergeRemoteDestinations]);

  // profile via backend
  const profileEndpointFetchViaProxy = async (item) => {
    const { data } = await api.get("/linegroup/profile", { params: { type: item.type, id: item.id } });
    return data;
  };

  const fetchAndApplyAvatar = async (item) => {
    if (!item?.id) return;
    if (avatarCache[item.id]?.url && isMeaningfulLabelLocal(item.label)) return;
    try {
      const data = await profileEndpointFetchViaProxy(item);
      const url = data?.pictureUrl || "";
      const name = data?.displayName || data?.groupName || "";
      if (url) setAvatarCache((prev) => ({ ...prev, [item.id]: { url, name, t: Date.now() } }));
      if (isMeaningfulLabelLocal(name) && (!isMeaningfulLabelLocal(item.label))) {
        if (item.type === "group")
          setGroups((prev) => prev.map((g) => (g.id === item.id ? { ...g, label: name } : g)));
        else
          setUsers((prev) => prev.map((u) => (u.id === item.id ? { ...u, label: name } : u)));
      }
    } catch { }
  };

  // auto backfill label/avatar
  useEffect(() => {
    const all = [
      ...groups.map((g) => ({ ...g, type: "group" })),
      ...users.map((u) => ({ ...u, type: "user" })),
    ];
    const NEED = all.filter((x) => !isMeaningfulLabelLocal(x.label) || !avatarCache[x.id]?.url).slice(0, 30);
    let cancelled = false;
    (async () => {
      for (const item of NEED) {
        if (cancelled) break;
        await fetchAndApplyAvatar(item);
        await new Promise((r) => setTimeout(r, 120));
      }
    })();
    return () => { cancelled = true; };
  }, [groups, users]); // intentionally omit avatarCache

  const [showSettings, setShowSettings] = useState(false);
  const oaConnected = !!botInfo && !botInfoErr;
  const [subTab, setSubTab] = useState('holiday'); // 'holiday' | 'daily' | 'reminder' | 'service-contract'

  return (
    <div
      className="min-vh-100"
      // style={{
      //   background: "linear-gradient(135deg, #eef2ff 0%, #f8fbff 48%, #f2fffb 100%)",
      // }}
    >
      <header
        className="py-4 position-sticky top-0"
        style={{
          marginTop: "-56px",
          zIndex: 1020,
          // background: "linear-gradient(135deg, rgba(238,242,255,0.92) 0%, rgba(248,251,255,0.9) 55%, rgba(242,255,251,0.92) 100%)",
          // backdropFilter: "blur(14px)",
        }}
      >
        <div className="container-xxl">
          <div
            className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-4 rounded-4 shadow-sm p-4 p-lg-5 bg-white bg-opacity-75 bh-header-card"
            style={{
              border: "1px solid rgba(255, 255, 255, 0.6)",
              boxShadow: "0 18px 40px rgba(79,70,229,0.08)",
              backdropFilter: "blur(16px)",
            }}
          >
            <div className="d-flex align-items-center gap-3">
              <div
                className="rounded-circle d-inline-flex align-items-center justify-content-center shadow-sm"
                style={{
                  width: 56,
                  height: 56,
                  background: "linear-gradient(135deg, #4f46e5, #22d3ee)",
                }}
              >
                <i className="bi bi-chat-text text-white fs-4" />
              </div>
              <div>
                <div className="fw-semibold fs-4 text-dark">{t('pageTitle')}</div>
                <div className="text-muted small">{t('pageSubtitle')}</div>
              </div>
            </div>

            <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center gap-3 ms-lg-auto">
              <div
                className="d-flex align-items-center gap-2 px-3 py-2 rounded-pill shadow-sm"
                style={{ background: "rgba(79,70,229,0.08)" }}
              >
                <span
                  className={`badge rounded-pill ${oaConnected ? 'text-bg-success' : (botInfoErr ? 'text-bg-danger' : 'text-bg-secondary')}`}
                  title={botInfoErr || (oaConnected ? t('oaStatus_ok_title') : t('oaStatus_ng_title'))}
                >
                  {checkingOA ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true" />
                      {t('oaStatus_checking')}
                    </>
                  ) : oaConnected ? t('oaStatus_connected') : (botInfoErr ? t('oaStatus_failed') : t('oaStatus_notConnected'))}
                </span>

                {oaConnected && (
                  <div className="d-flex align-items-center gap-2">
                    {botInfo.pictureUrl ? (
                      <img
                        src={botInfo.pictureUrl}
                        alt="OA"
                        width={32}
                        height={32}
                        className="rounded-circle object-fit-cover shadow-sm"
                        style={{ objectFit: "cover" }}
                      />
                    ) : (
                      <div
                        className="rounded-circle d-inline-flex align-items-center justify-content-center"
                        style={{ width: 32, height: 32, background: "rgba(0,0,0,.08)" }}
                      >
                        <i className="bi bi-person-badge" />
                      </div>
                    )}
                    <div className="d-flex flex-column">
                      <span className="fw-semibold text-truncate" style={{ maxWidth: 180 }}>
                        {botInfo.displayName || "LINE OA"}
                      </span>
                      <span className="text-muted small">{botInfo.basicId}</span>
                    </div>
                  </div>
                )}
              </div>

              <button
                className="btn btn-outline-primary btn-sm d-flex align-items-center justify-content-center gap-2 shadow-sm"
                aria-label="Settings"
                onClick={() => setShowSettings(true)}
              >
                <i className="bi bi-gear" />
                <span className="fw-semibold">{t('settings')}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="container-xxl mt-5">
        <div
          className="rounded-4 shadow-sm bg-white bg-opacity-75 p-3 p-lg-4 "
          style={{
            border: "1px solid rgba(255, 255, 255, 0.65)",
            backdropFilter: "blur(18px)",
          }}
        >
          <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
            <div className="text-muted small fw-semibold text-uppercase" style={{ letterSpacing: "0.08em" }}>
              {t('workMenu')}
            </div>
            <div className="d-flex flex-wrap gap-2 justify-content-center">
              <button
                className={`btn btn-sm px-3 py-2 rounded-pill fw-semibold ${tab === 'send' ? 'btn-primary shadow-sm text-white' : 'btn-light text-primary border-0'}`}
                onClick={() => setTab('send')}
              >
                <i className="bi bi-send me-1" /> {t('tab_send')}
              </button>
              <button
                className={`btn btn-sm px-3 py-2 rounded-pill fw-semibold ${tab === 'inbox' ? 'btn-primary shadow-sm text-white' : 'btn-light text-primary border-0'}`}
                onClick={() => setTab('inbox')}
              >
                <i className="bi bi-inbox me-1" /> {t('tab_inbox')}
              </button>
              <button
                className={`btn btn-sm px-3 py-2 rounded-pill fw-semibold ${tab === 'flex' ? 'btn-primary shadow-sm text-white' : 'btn-light text-primary border-0'}`}
                onClick={() => setTab('flex')}
              >
                <i className="bi bi-ui-checks-grid me-1" /> {t('tab_flex')}
              </button>
            </div>
          </div>
        </div>
      </div>

      <main className="container-xxl py-5">
        <div
          className="rounded-4 shadow-sm bg-white bg-opacity-75 p-4 p-lg-5 "
          style={{
            border: "1px solid rgba(255, 255, 255, 0.65)",
            backdropFilter: "blur(18px)",
          }}
        >
          {tab === 'send' ? (
            <SendPanel
              token=""
              groups={groups} setGroups={setGroups}
              users={users} setUsers={setUsers}
              avatarCache={avatarCache} setAvatarCache={setAvatarCache}
              idType={idType}
              syncDestinations={syncDestinations}
              fetchAndApplyAvatar={fetchAndApplyAvatar}
              utils={{ fmtBytes, useDebouncedValue, idType, humanizeResult }}
            />
          ) : tab === 'inbox' ? (
            <div className="row g-4">
              <section className="col-12">
                <InboxPanel
                  token={token}
                  avatarCache={avatarCache}
                  setAvatarCache={setAvatarCache}
                  idType={idType}
                  bigList={bigList}
                  setGroups={setGroups}
                  setUsers={setUsers}
                />
              </section>
            </div>
          ) : (
            <div className="d-flex flex-column gap-4">
              <div className="d-flex flex-wrap gap-2">
                <button
                  className={`btn btn-sm px-3 py-2 rounded-pill fw-semibold ${subTab === 'holiday' ? 'btn-primary shadow-sm text-white' : 'btn-outline-primary border-0 bg-white text-primary'}`}
                  onClick={() => setSubTab('holiday')}
                >
                  {t('subtab_holiday')}
                </button>
                <button
                  className={`btn btn-sm px-3 py-2 rounded-pill fw-semibold ${subTab === 'daily' ? 'btn-primary shadow-sm text-white' : 'btn-outline-primary border-0 bg-white text-primary'}`}
                  onClick={() => setSubTab('daily')}
                >
                  {t('subtab_daily')}
                </button>
                <button
                  className={`btn btn-sm px-3 py-2 rounded-pill fw-semibold ${subTab === 'reminder' ? 'btn-primary shadow-sm text-white' : 'btn-outline-primary border-0 bg-white text-primary'}`}
                  onClick={() => setSubTab('reminder')}
                >
                  {t('subtab_reminder')}
                </button>
                <button
                  className={`btn btn-sm px-3 py-2 rounded-pill fw-semibold ${subTab === 'service-contract' ? 'btn-primary shadow-sm text-white' : 'btn-outline-primary border-0 bg-white text-primary'}`}
                  onClick={() => setSubTab('service-contract')}
                >
                  {t('subtab_service_contract')}
                </button>
              </div>
              <div className="border-top pt-3">
                {subTab === 'holiday'
                  ? <LineFlex />
                  : subTab === 'daily'
                    ? <FlexDailyReportPanel />
                    : subTab === 'reminder'
                      ? <LineFlexReminderManager />
                      : <ServiceContractInvoicePanel />}
              </div>
            </div>
          )}
        </div>
      </main>

      {showSettings && (
        <div
          className="modal fade show"
          style={{ display: "block", background: "rgba(15,23,42,0.45)" }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0 pb-0">
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="rounded-circle d-inline-flex align-items-center justify-content-center"
                    style={{ width: 44, height: 44, background: "linear-gradient(135deg,#4f46e5,#22d3ee)", color: "#fff" }}
                  >
                    <i className="bi bi-gear" />
                  </div>
                  <div>
                    <h5 id="settings-title" className="modal-title mb-0">{t('modal_title')}</h5>
                    <div className="text-muted small">{t('modal_subtitle')}</div>
                  </div>
                </div>
                <button type="button" className="btn-close" onClick={() => setShowSettings(false)} />
              </div>
              <div className="modal-body pt-4">
                <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 border rounded-4 p-3 p-md-4 mb-4 bg-light bg-opacity-50">
                  <div className="d-flex align-items-center gap-3">
                    <div className="rounded-circle d-inline-flex align-items-center justify-content-center bg-white shadow-sm" style={{ width: 48, height: 48 }}>
                      <i className="bi bi-plug fs-5 text-primary"></i>
                    </div>
                    <div>
                      <div className="fw-semibold">{t('modal_connTitle')}</div>
                      <div className="text-muted small">
                        {t('modal_connDesc')}
                      </div>
                    </div>
                  </div>
                  <div className="form-check form-switch m-0">
                    <input className="form-check-input" type="checkbox" role="switch" id="oaConnected" checked={!!oaConnected} readOnly />
                    <label className="form-check-label small ms-2" htmlFor="oaConnected">
                      {oaConnected ? t('modal_connOn') : t('modal_connOff')}
                    </label>
                  </div>
                </div>

                <div className="row g-3">
                  <div className="col-12 col-md-6">
                    <label className="form-label text-muted small text-uppercase" style={{ letterSpacing: "0.08em" }}>{t('modal_oaName')}</label>
                    <input className="form-control" value={botInfo?.displayName || ''} placeholder="—" readOnly />
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label text-muted small text-uppercase" style={{ letterSpacing: "0.08em" }}>{t('modal_basicId')}</label>
                    <input className="form-control" value={botInfo?.basicId || ''} placeholder="—" readOnly />
                  </div>
                </div>
                <div className="form-text mt-3">
                  {t('modal_apiNote')}
                </div>
              </div>
              <div className="modal-footer border-0 pt-0">
                <button type="button" className="btn btn-light" onClick={() => setShowSettings(false)}>
                  {t('modal_close')}
                </button>
                <button type="button" className="btn btn-primary shadow-sm" onClick={loadBotInfo} disabled={checkingOA}>
                  {checkingOA ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      {t('modal_checking')}
                    </>
                  ) : (
                    <>
                      <i className="bi bi-arrow-repeat me-1" /> {t('modal_checkAgain')}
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
