// Components/LineSend.jsx
import React, { useMemo, useRef, useState, useEffect, useCallback } from "react";
import Fuse from "fuse.js";
import { FixedSizeList as VList } from "react-window";
import api from "../api"; // << ปรับ path ตามโครงสร้างจริง

// ===== Persistence keys =====
const TPL_KEY = "line-group-sender-templates";
const RESULTS_KEY = "line-group-sender-results-v2"; // เก็บผลการส่ง (คงอยู่แม้รีเฟรช)

// ====== Variable insert helpers ======
const VAR_TOKENS = [
  { key: "group_label", label: "group_label", hint: "ชื่อที่แสดงของปลายทาง" },
  { key: "group_id",    label: "group_id",    hint: "ID ของปลายทาง" },
  { key: "date",        label: "date",        hint: "วันที่ย่อ" },
  { key: "time",        label: "time",        hint: "เวลา HH:MM" },
  { key: "today",       label: "today",       hint: "วันที่แบบยาว" },
  { key: "now",         label: "now",         hint: "วัน+เวลา" },
  { key: "ts",          label: "ts",          hint: "ISO timestamp" },
  { key: "n",           label: "n",           hint: "ขึ้นบรรทัดใหม่" },
];
const tokenToSnippet = (key) =>
  key === "newline" || key === "n" ? "{{" + key + "}}" : " {{" + key + "}} ";

// Small UI helpers
const rowHeight = 60;
const uuid = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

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
          item.type === "group" ? "rgba(13,110,253,.12)" : "rgba(108,117,125,.15)",
      }}
    >
      <i className={`bi ${fallbackIcon}`} />
    </div>
  );
}

// Virtualized row for picker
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
              {item.label || <span className="text-muted fst-italic">ไม่ระบุ</span>}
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
    () => ({ items, selectedIds, toggle, openRename, remove, sending, avatarCache }),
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

// ===== FE helper: แปลงผลลัพธ์เป็นภาษาคน =====
const safeParseJSON = (s) => {
  if (typeof s !== "string") return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};
function audienceDetail(result) {
  // รับ {ok, status, body} แล้วคืนข้อความ “ที่คนอ่านเข้าใจได้”
  const raw = typeof result.body === "string" ? result.body : JSON.stringify(result.body || {});
  const j = safeParseJSON(raw);
  const msg = j?.message || j?.error || "";
  const detail = Array.isArray(j?.details) && j.details[0]?.message ? j.details[0].message : "";

  const code = result.status === "NET" ? "NET" : Number(result.status);
  let advice = "";
  switch (code) {
    case "NET":
      advice = "เครือข่ายไม่เสถียร / ติดต่อเซิร์ฟเวอร์ไม่ได้ ให้ลองใหม่"; break;
    case 400:
      advice = "รูปแบบข้อมูลไม่ถูกต้อง (เช่น ข้อความยาวเกิน/พารามิเตอร์ผิด)"; break;
    case 401:
      advice = "ฝั่งเซิร์ฟเวอร์ยังไม่ได้ตั้งค่า Channel Access Token ให้ถูกต้อง"; break;
    case 403:
      advice = "บอทไม่มีสิทธิ์ส่งถึงปลายทางนี้ (อาจยังไม่ได้เชิญบอทเข้ากลุ่ม)"; break;
    case 404:
      advice = "ไม่พบปลายทาง (อาจลบกลุ่ม/ผู้ใช้เลิกเป็นเพื่อน)"; break;
    case 409:
      advice = "คำขอชนกัน (ส่งซ้ำ/กระบวนการชนกัน) ลองใหม่อีกครั้ง"; break;
    case 413:
    case 414:
      advice = "ข้อความ/ไฟล์ใหญ่เกินไป กรุณาลดขนาด"; break;
    case 415:
      advice = "ชนิดข้อมูลไม่รองรับ"; break;
    case 429:
      advice = "ส่งถี่เกินไป ระบบจำกัดอัตราการส่ง กรุณารอสักครู่"; break;
    default:
      if (typeof code === "number" && code >= 500 && code <= 599) {
        advice = "เซิร์ฟเวอร์ปลายทางมีปัญหา ชั่วคราว กรุณาลองใหม่ภายหลัง";
      }
  }
  return [msg || detail, advice].filter(Boolean).join(" — ");
}

export default function SendPanel({
  utils,
  // token ไม่ใช้แล้ว (backend อ่านจาก .env เอง) — คง prop ไว้เพื่อความเข้ากันได้ แต่ไม่อ้างอิง
  token,
  groups,
  setGroups,
  users,
  setUsers,
  avatarCache,
  setAvatarCache,
  idType: _idType,
  syncDestinations,
  fetchAndApplyAvatar,
}) {
  const { fmtBytes, useDebouncedValue, idType, humanizeResult } = utils;

  // ===== Local states =====
  const [message, setMessage] = useState("");
  const [avoidNotify, setAvoidNotify] = useState(true);
  const [attachTimestamp, setAttachTimestamp] = useState(false);

  // ===== Toasts =====
  const [toasts, setToasts] = useState([]);
  const removeToast = useCallback(
    (id) => setToasts((prev) => prev.filter((t) => t.id !== id)),
    []
  );
  const pushToast = useCallback(
    (type, body, title = null, timeout = 5200) => {
      const id = Math.random().toString(36).slice(2);
      setToasts((prev) => [...prev, { id, type, title, body }]);
      if (timeout) setTimeout(() => removeToast(id), timeout);
    },
    [removeToast]
  );
  const toastIcon = {
    success: "bi-check-circle-fill",
    danger: "bi-exclamation-octagon-fill",
    warning: "bi-exclamation-triangle-fill",
    info: "bi-info-circle-fill",
  };

  // ===== Selections =====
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

  // ===== Destinations computed =====
  const bigList = useMemo(() => {
    const a = groups.map((g) => ({ ...g, type: "group" }));
    const b = users.map((u) => ({ ...u, type: "user" }));
    return [...a, ...b];
  }, [groups, users]);

  // ===== Search/filter =====
  const [q, setQ] = useState("");
  const dq = useDebouncedValue(q, 250);
  const [kind, setKind] = useState("all"); // all | group | user | selected
  const fuse = useMemo(
    () => new Fuse(bigList, { keys: ["label", "id"], threshold: 0.35, ignoreLocation: true }),
    [bigList]
  );
  const filteredAll = useMemo(() => {
    let arr = dq ? fuse.search(dq).map((r) => r.item) : bigList;
    if (kind === "group") arr = arr.filter((x) => x.type === "group");
    if (kind === "user") arr = arr.filter((x) => x.type === "user");
    if (kind === "selected") arr = arr.filter((x) => selectedIds.has(x.id));
    return arr;
  }, [dq, fuse, bigList, kind, selectedIds]);

  // ===== Rename modal =====
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameLabel, setRenameLabel] = useState("");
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
          prev.map((g) => (g.id === renameTarget.id ? { ...g, label: newName } : g))
        );
      } else {
        setUsers((prev) =>
          prev.map((u) => (u.id === renameTarget.id ? { ...u, label: newName } : u))
        );
      }
      setShowRenameModal(false);
      pushToast("success", "อัปเดตชื่อเรียบร้อย");
    },
    [renameTarget, renameLabel, setGroups, setUsers, pushToast]
  );

  const removeItem = useCallback(
    (item) => {
      if (item.type === "group") setGroups((prev) => prev.filter((g) => g.id !== item.id));
      else setUsers((prev) => prev.filter((u) => u.id !== item.id));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
      pushToast("info", `ลบ “${item.label || "ไม่ระบุ"}” ออกจากรายการแล้ว`);
    },
    [setGroups, setUsers, pushToast]
  );

  const selectAllFiltered = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredAll.forEach((x) => next.add(x.id));
      return next;
    });
    pushToast("info", `เลือกเพิ่มอีก ${filteredAll.length} รายการจากที่กรอง`);
  }, [filteredAll, pushToast]);
  const clearAllFiltered = useCallback(() => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredAll.forEach((x) => next.delete(x.id));
      return next;
    });
    pushToast("info", "ยกเลิกการเลือก (เฉพาะที่กำลังกรอง)");
  }, [filteredAll, pushToast]);

  // ===== Attachments (images) =====
  const [attachments, setAttachments] = useState([]); // {id, name, type, size, dataUrl}
  const MAX_FILES = 10;
  const MAX_SIZE = 10 * 1024 * 1024; // 10MB/รูป

  const addFiles = useCallback(
    (fileList) => {
      const arr = Array.from(fileList || []);
      if (!arr.length) return;
      setAttachments((prev) => {
        let next = [...prev];
        for (const f of arr) {
          if (!f.type.startsWith("image/")) continue;
          if (f.size > MAX_SIZE) {
            pushToast(
              "warning",
              `"${f.name}" ใหญ่เกิน ${fmtBytes(MAX_SIZE)} ค่ะ`,
              "ไฟล์ใหญ่เกินกำหนด"
            );
            continue;
          }
          if (next.length >= MAX_FILES) {
            pushToast("warning", `แนบได้สูงสุด ${MAX_FILES} รูปต่อครั้งค่ะ`, "แนบรูปเกินจำนวน");
            break;
          }
          const id = uuid();
          const reader = new FileReader();
          reader.onload = () => {
            setAttachments((p) => {
              if (p.some((x) => x.id === id)) return p;
              return [
                ...p,
                { id, name: f.name, type: f.type, size: f.size, dataUrl: reader.result },
              ];
            });
          };
          reader.readAsDataURL(f);
        }
        return next;
      });
    },
    [fmtBytes, pushToast]
  );
  const removeAttachment = useCallback(
    (id) => setAttachments((prev) => prev.filter((x) => x.id !== id)),
    []
  );
  const clearAttachments = useCallback(() => {
    setAttachments([]);
    pushToast("info", "ล้างรูปแนบทั้งหมดแล้ว");
  }, [pushToast]);

  // ===== Templates =====
  const [templates, setTemplates] = useState([]);
  const [selectedTplId, setSelectedTplId] = useState("");
  const [showSaveTpl, setShowSaveTpl] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplBody, setTplBody] = useState("");
  const [showManageTpl, setShowManageTpl] = useState(false);

  useEffect(() => {
    try {
      const savedTpls = JSON.parse(localStorage.getItem(TPL_KEY) || "[]");
      if (Array.isArray(savedTpls) && savedTpls.length) {
        setTemplates(savedTpls);
        setSelectedTplId(savedTpls[0]?.id || "");
      } else {
        const seed = [
          {
            id: uuid(),
            name: "แจ้งงานสั้น",
            text:
              "สวัสดีค่ะ {{group_label}}\nอัปเดตงานประจำวันที่ {{date}} เวลา {{time}} ค่ะ\n{{newline}}- รายการ 1\n- รายการ 2\n— ส่งโดยระบบ",
          },
          {
            id: uuid(),
            name: "ประกาศทั่วไป",
            text:
              "[ประกาศ] {{today}} — เรียนสมาชิก {{group_label}}\nขอความร่วมมือ…",
          },
        ];
        setTemplates(seed);
        localStorage.setItem(TPL_KEY, JSON.stringify(seed));
        setSelectedTplId(seed[0].id);
      }
    } catch {}
  }, []);

  const handleTplChange = (id) => {
    setSelectedTplId(id);
    const tpl = templates.find((t) => t.id === id);
    if (tpl) setMessage(tpl.text);
  };
  const saveCurrentAsTemplate = (e) => {
    e?.preventDefault?.();
    const name = (tplName || "").trim();
    const body = (tplBody || "").trim();
    if (!name) {
      pushToast("warning", "กรุณาตั้งชื่อเทมเพลต", "บันทึกเทมเพลต");
      return;
    }
    if (!body) {
      pushToast("warning", "กรุณากรอกเนื้อหาเทมเพลต", "บันทึกเทมเพลต");
      return;
    }
    const t = { id: uuid(), name, text: body };
    const next = [t, ...templates];
    setTemplates(next);
    localStorage.setItem(TPL_KEY, JSON.stringify(next));
    setTplName("");
    setTplBody("");
    setShowSaveTpl(false);
    setSelectedTplId(t.id);
    pushToast("success", `บันทึก “${name}” แล้ว`, "เทมเพลต");
  };
  const deleteTemplate = (tpl) => {
    const next = templates.filter((x) => x.id !== tpl.id);
    setTemplates(next);
    localStorage.setItem(TPL_KEY, JSON.stringify(next));
    if (selectedTplId === tpl.id) setSelectedTplId(next[0]?.id || "");
    pushToast("success", `ลบเทมเพลต “${tpl.name}” แล้ว`);
  };

  // ===== Compose & Send =====
  const limit = 5000;
  const formatTH = (d, opts) => new Intl.DateTimeFormat("th-TH", opts).format(d);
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

  const bigMap = useMemo(() => new Map(bigList.map((x) => [x.id, x])), [bigList]);
  const selectedTargets = useMemo(
    () => [...selectedIds].map((id) => bigMap.get(id)).filter(Boolean),
    [bigMap, selectedIds]
  );
  const previewExample = useMemo(() => {
    const sampleCtx = selectedTargets[0] || bigList[0] || { id: "", label: "" };
    return buildMessageFor(message, { ...sampleCtx, index: 0 });
  }, [message, attachTimestamp, bigList, selectedTargets]);

  // ===== Sending state + results (persisted) =====
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RESULTS_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });
  // persist whenever results change (จำกัดสูงสุด 1000 รายการ)
  useEffect(() => {
    try {
      const capped = results.slice(-1000);
      localStorage.setItem(RESULTS_KEY, JSON.stringify(capped));
    } catch {}
  }, [results]);

  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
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

  // textarea helpers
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

  // Ready checks — ไม่ต้องตรวจ token แล้ว
  const requireReady = (ids) => {
    if (!ids.length) {
      pushToast("warning", "ยังไม่เลือกปลายทาง", "ยังไม่พร้อมส่ง");
      return false;
    }
    if (!message.trim() && !attachTimestamp && attachments.length === 0) {
      pushToast(
        "warning",
        "กรุณากรอกข้อความ/แนบรูป หรือเปิด “แนบเวลาส่งข้อความ” อย่างน้อยหนึ่งอย่าง",
        "ยังไม่พร้อมส่ง"
      );
      return false;
    }
    return true;
  };

  // send helpers
  const lastHashRef = useRef({ hash: "", t: 0 });
  const makeHash = (ids, msg, quiet, tsFlag, attSig) =>
    JSON.stringify({ ids: [...ids].sort(), msg, quiet, tsFlag, attSig });
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const postOne = async (id, msg) => {
    try {
      const { data } = await api.post("/linegroup/push", {
        groupIds: [id],
        messageText: msg,
        notificationDisabled: !!avoidNotify,
        attachments: attachments.map((a) => ({
          kind: "image",
          name: a.name,
          type: a.type,
          dataUrl: a.dataUrl,
        })),
      });
      const row =
        (Array.isArray(data?.results) && data.results[0]) || {
          id,
          ok: false,
          status: 500,
          body: { message: "No results" },
        };
      return {
        id,
        ok: !!row.ok,
        status: row.status ?? 200,
        body:
          typeof row.body === "string" ? row.body : JSON.stringify(row.body || {}),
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
    let attempt = 1,
      backoff = 800;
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

  const doSend = async (targets) => {
    const ids = targets.map((t) => t.id);
    if (!requireReady(ids)) return;

    const baseMsg = message;
    const attSig = attachments.map((a) => [a.name, a.type, a.size]).join("|");
    const hash = makeHash(ids, baseMsg.trim(), avoidNotify, attachTimestamp, attSig);

    const now = Date.now();
    if (lastHashRef.current.hash === hash && now - lastHashRef.current.t < 10_000) {
      pushToast(
        "warning",
        "เหมือนจะส่งซ้ำอันเดิมภายใน 10 วินาที ขอเว้นระยะนิดนึง",
        "ป้องกันการส่งซ้ำ"
      );
      return;
    }
    lastHashRef.current = { hash, t: now };

    pushToast(
      "info",
      `เริ่มส่งไป ${targets.length} ปลายทาง${avoidNotify ? " (โหมดเงียบ)" : ""}…`,
      "กำลังส่ง"
    );
    let succ = 0,
      fail = 0;

    setSending(true);
    try {
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        const msg = buildMessageFor(baseMsg, { ...t, index: i });
        await sendWithRetry(t.id, msg, (partial) => {
          if (!partial) return;
          const stamp = Date.now();

          // บันทึกผลลง state + localStorage (ผ่าน useEffect ด้านบน)
          setResults((prev) => [...prev, { ...partial, sentAt: stamp }]);

          if (partial.ok) {
            succ += 1;
          } else {
            fail += 1;
            const meta = bigMap.get(partial.id);
            const label = meta?.label || partial.id;
            pushToast(
              "danger",
              `ส่งไปยัง “${label}” ล้มเหลว (สถานะ: ${partial.status})`
            );
          }
        });
      }
      if (fail === 0)
        pushToast("success", `สำเร็จ ${succ}/${targets.length} รายการ`, "ส่งเสร็จ");
      else
        pushToast(
          "warning",
          `สำเร็จ ${succ}, ล้มเหลว ${fail} จากทั้งหมด ${targets.length}`,
          "ส่งเสร็จ (มีบางรายการล้มเหลว)"
        );
    } catch (e) {
      pushToast("danger", String(e), "เกิดข้อผิดพลาดระหว่างส่ง");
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
      pushToast("info", "ไม่มีรายการที่ล้มเหลวให้ส่งซ้ำ", "ส่งซ้ำ");
      return;
    }
    doSend(failed);
  };

  // ===== Add destination modal =====
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newId, setNewId] = useState("");

  // ===== Render =====
  const selectedGroupCount = Array.from(selectedIds).filter((id) =>
    id.startsWith("C")
  ).length;
  const selectedUserCount = Array.from(selectedIds).filter((id) =>
    id.startsWith("U")
  ).length;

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
                  (Group {selectedGroupCount} • User {selectedUserCount})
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
                  if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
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
                          style={{ width: 100, height: 80, objectFit: "cover" }}
                        />
                        <div className="small text-truncate" style={{ maxWidth: 100 }}>
                          {a.name}
                        </div>
                        <div className="small text-muted">{fmtBytes(a.size)}</div>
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
                  <label className="form-label mb-1 text-muted">ตัวแปรที่รองรับ</label>
                  <small className="text-muted">คลิกปุ่มเพื่อแทรกลงในข้อความ</small>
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
                <pre className="form-control" style={{ whiteSpace: "pre-wrap" }}>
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
                    disabled={sending}
                  />
                  <label className="form-check-label" htmlFor="avoidNotify">
                    ส่งข้อความแบบเงียบ
                  </label>
                </div>
              </div>

              <div className="d-flex gap-3">
                <button className="btn btn-success" onClick={sendToSelected} disabled={sending}>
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
                <button className="btn btn-dark" onClick={sendToAll} disabled={sending}>
                  <span className="me-2 fw-bold">"ทั้งหมด"</span> ส่งไปทุกปลายทาง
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
                  onClick={() => {
                    syncDestinations?.();
                    pushToast("info", "เริ่มซิงก์รายการจากเซิร์ฟเวอร์…", "ซิงก์ตอนนี้");
                  }}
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
                <summary className="small text-muted" style={{ cursor: "pointer" }}>
                  เลือกแล้ว {selectedIds.size} รายการ — คลิกเพื่อดู/ลบทีละรายการ
                </summary>
                <div className="mt-2 d-flex flex-wrap gap-2">
                  {Array.from(selectedIds).map((id) => {
                    const item = bigMap.get(id);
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
                        <span className="text-truncate" style={{ maxWidth: 140 }}>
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

      {/* === Bottom row: ผลการส่ง (persisted) === */}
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
                    try {
                      localStorage.setItem(RESULTS_KEY, "[]");
                    } catch {}
                    pushToast("info", "ล้างผลการส่งแล้ว");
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
                  style={{ maxHeight: 420, overflow: "auto", marginBottom: "2.5rem" }}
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
                        const meta = bigMap.get(r.id);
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
                          ? new Intl.DateTimeFormat("th-TH", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(new Date(r.sentAt))
                          : "—";
                        const h = humanizeResult(r, meta);
                        const readable = audienceDetail(r);

                        return (
                          <tr
                            key={`${r.id}-${r.sentAt ?? "x"}-${i}`}
                            className={r.ok ? "" : "table-warning"}
                          >
                            <td className="text-nowrap">{kindBadge}</td>
                            <td className="fw-semibold text-truncate" title={label}>
                              {label}
                            </td>
                            <td className="text-muted small text-truncate" title={r.id}>
                              {r.id}
                            </td>
                            <td>
                              {r.ok ? (
                                <span className="badge bg-success">OK {r.status}</span>
                              ) : (
                                <span className="badge bg-danger">ERR {r.status}</span>
                              )}
                            </td>
                            <td className="small text-nowrap" title={when}>
                              {when}
                            </td>
                            <td className="small">
                              <div className="d-flex align-items-start gap-2">
                                <div
                                  className="text-wrap"
                                  style={{ maxWidth: 560, whiteSpace: "normal" }}
                                >
                                  {/* สรุปสั้น */}
                                  {h.summary || "—"}
                                  {/* รายละเอียดที่คนอ่านเข้าใจ */}
                                  {readable ? (
                                    <div className="text-muted mt-1">{readable}</div>
                                  ) : null}
                                </div>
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
                    <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
                      <button className="page-link" onClick={() => setPage(1)} aria-label="First">
                        «
                      </button>
                    </li>
                    <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
                      <button
                        className="page-link"
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous"
                      >
                        ‹
                      </button>
                    </li>
                    <li className={`page-item ${currentPage === totalPages ? "disabled" : ""}`}>
                      <button
                        className="page-link"
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        aria-label="Next"
                      >
                        ›
                      </button>
                    </li>
                    <li className={`page-item ${currentPage === totalPages ? "disabled" : ""}`}>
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
                        "message",
                      ];
                      const rows = orderedResults.map((r) => {
                        const meta = bigMap.get(r.id);
                        const label = (meta?.label || "").replaceAll('"', '""');
                        const iso = r.sentAt ? new Date(r.sentAt).toISOString() : "";
                        const type = String(r.id).startsWith("C")
                          ? "GROUP"
                          : String(r.id).startsWith("U")
                          ? "USER"
                          : "UNKNOWN";
                        const readable = (audienceDetail(r) || "").replaceAll('"', '""');
                        return `"${iso}","${type}","${label}","${r.id}","${r.status}","${r.ok}","${readable}"`;
                      });
                      const csv = [header.join(","), ...rows].join("\n");
                      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `line-results-${Date.now()}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                      pushToast("success", "ส่งออก CSV เรียบร้อย");
                    } catch (e) {
                      pushToast("danger", "ไม่สามารถส่งออก CSV ได้: " + e, "ส่งออกล้มเหลว");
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

      {/* ===== Modals ===== */}
      {/* Rename */}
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
                    เปลี่ยนชื่อ{renameTarget?.type === "user" ? "ผู้ใช้" : "กลุ่ม"}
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

      {/* Add destination */}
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
                  if (!id) {
                    pushToast("warning", "กรุณากรอก ID", "เพิ่มปลายทาง");
                    return;
                  }
                  const kind = idType(id);
                  if (kind === "unknown") {
                    pushToast(
                      "warning",
                      "ID ต้องขึ้นต้นด้วย C (Group) หรือ U (User) นะคะ",
                      "เพิ่มปลายทาง"
                    );
                    return;
                  }
                  const exists =
                    groups.some((g) => g.id === id) || users.some((u) => u.id === id);
                  if (exists) {
                    pushToast("warning", "มี ID นี้อยู่แล้ว", "เพิ่มปลายทาง");
                    return;
                  }
                  if (kind === "group")
                    setGroups((prev) => [{ id, label, selected: true }, ...prev]);
                  else setUsers((prev) => [{ id, label, selected: true }, ...prev]);
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    next.add(id);
                    return next;
                  });
                  setShowAddModal(false);
                  fetchAndApplyAvatar?.({ id, type: kind });
                  pushToast("success", `เพิ่ม “${label}” แล้ว`, "ปลายทางใหม่");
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
                    <div className="form-text">เว้นว่างได้ ระบบจะแสดงเป็น “ไม่ระบุ”</div>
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

      {/* Manage templates */}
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
                <button className="btn btn-close" onClick={() => setShowManageTpl(false)} />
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
                              style={{ whiteSpace: "pre-wrap", maxHeight: 120, overflow: "auto" }}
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
                                pushToast("info", `ใช้เทมเพลต “${t.name}”`);
                              }}
                            >
                              ใช้
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => deleteTemplate(t)}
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

      {/* Save template */}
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
                  <button className="btn btn-close" onClick={() => setShowSaveTpl(false)} />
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
                      เคล็ดลับ: ใช้ปุ่มตัวแปรเพื่อคัดลอกและแทรกลงที่นี่ได้ค่ะ
                    </div>
                  </div>
                  <details className="mt-2">
                    <summary className="small text-muted" style={{ cursor: "pointer" }}>
                      ดูตัวอย่างข้อความ (ขยายตัวแปรแบบคร่าว ๆ)
                    </summary>
                    <pre className="form-control mt-2" style={{ whiteSpace: "pre-wrap" }}>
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
    </>
  );
}
