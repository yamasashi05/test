// Components/LineFlex.js — Flex Center (Main) + Holiday Notice (ตามดีไซน์ JSON ล่าสุด)
import React, { useCallback, useEffect, useMemo, useState } from "react";
import api from "../api";

/* ---------------- Utilities ---------------- */
const thFmt = (d, opts) => new Intl.DateTimeFormat("th-TH", opts).format(d);
const toDate = (v) => {
  if (!v) return null;
  const t = new Date(v);
  return Number.isNaN(+t) ? null : t;
};
const shortTH = (d) => thFmt(d, { day: "numeric", month: "short" }); // 1 ก.ย.
const shortTHY = (d) => thFmt(d, { day: "numeric", month: "short", year: "numeric" }); // 1 ก.ย. 2568
const weekdayTH = (d) => thFmt(d, { weekday: "long" });

const mkRangeShortTHY = (fromD, toD) => {
  if (!fromD && !toD) return "—";
  if (fromD && !toD) return shortTHY(fromD);
  if (!fromD && toD) return shortTHY(toD);
  const sameMonth =
    fromD.getFullYear() === toD.getFullYear() &&
    fromD.getMonth() === toD.getMonth();
  if (sameMonth) {
    // 1–3 ก.ย. 2568
    return `${fromD.getDate()}–${toD.getDate()} ${thFmt(fromD, {
      month: "short",
      year: "numeric",
    })}`;
  }
  // 30 ก.ย. 2568 – 2 ต.ค. 2568
  return `${shortTHY(fromD)} – ${shortTHY(toD)}`;
};

const VARS_HELP = [
  { key: "group_label", hint: "ชื่อปลายทาง (กลุ่ม/ผู้ใช้)" },
  { key: "group_id", hint: "ID ปลายทาง" },
  { key: "today", hint: "วันที่แบบยาว" },
  { key: "date", hint: "วันที่ย่อ" },
  { key: "time", hint: "เวลา HH:MM" },
  { key: "now", hint: "วัน+เวลา" },
];

const computeVars = (ctx) => {
  const d = new Date();
  return {
    group_label: ctx?.label ?? "",
    group_id: ctx?.id ?? "",
    today: thFmt(d, { dateStyle: "long" }),
    date: thFmt(d, { year: "numeric", month: "short", day: "2-digit" }),
    time: thFmt(d, { hour: "2-digit", minute: "2-digit", hour12: false }),
    now: new Date().toLocaleString("th-TH"),
    ts: d.toISOString(),
  };
};

const replaceVarsInText = (s, ctx) =>
  String(s || "").replace(/{{\s*([a-zA-Z0-9_]+)\s*}}/g, (_, k) => {
    const v = computeVars(ctx)[k];
    return typeof v === "string" ? v : `{{${k}}}`;
  });

const deepReplaceVars = (obj, ctx) => {
  if (obj == null) return obj;
  if (Array.isArray(obj)) return obj.map((x) => deepReplaceVars(x, ctx));
  if (typeof obj === "object") {
    const next = {};
    for (const k of Object.keys(obj)) next[k] = deepReplaceVars(obj[k], ctx);
    return next;
  }
  if (typeof obj === "string") return replaceVarsInText(obj, ctx);
  return obj;
};

const ToastStack = ({ toasts, onClose }) => {
  const icon = {
    success: "bi-check-circle-fill",
    danger: "bi-exclamation-octagon-fill",
    warning: "bi-exclamation-triangle-fill",
    info: "bi-info-circle-fill",
  };
  return (
    <div className="toast-container position-fixed top-0 end-0 p-3" style={{ zIndex: 1080 }}>
      {toasts.map((t) => (
        <div key={t.id} className={`toast show text-bg-${t.type} shadow`}>
          <div className="d-flex align-items-start">
            <div className="toast-body">
              <div className="d-flex align-items-center gap-2">
                <i className={`bi ${icon[t.type] || "bi-bell-fill"}`} />
                <div>
                  {t.title ? <div className="fw-semibold">{t.title}</div> : null}
                  <div className="small">{t.body}</div>
                </div>
              </div>
            </div>
            <button type="button" className="btn-close btn-close-white me-2 m-auto" onClick={() => onClose(t.id)} />
          </div>
        </div>
      ))}
    </div>
  );
};

/* -------------- Destination picker (simple) -------------- */
function useSelectDestinations(groups, users) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(() => new Set());
  const list = useMemo(() => {
    const a = groups.map((g) => ({ ...g, type: "group" }));
    const b = users.map((u) => ({ ...u, type: "user" }));
    return [...a, ...b];
  }, [groups, users]);

  const filtered = useMemo(() => {
    const k = q.trim().toLowerCase();
    if (!k) return list;
    return list.filter(
      (x) =>
        (x.label || "").toLowerCase().includes(k) ||
        (x.id || "").toLowerCase().includes(k)
    );
  }, [list, q]);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const clear = () => setSelected(new Set());

  const selectedTargets = useMemo(
    () => [...selected].map((id) => list.find((x) => x.id === id)).filter(Boolean),
    [selected, list]
  );

  return { q, setQ, filtered, selected, toggle, clear, selectedTargets, all: list };
}

/* ---------------- Flex Builder (ดีไซน์ตาม JSON ล่าสุด) ---------------- */
/**
 * Header:
 *  - รูปพื้นหลังเต็ม + กล่องดำโปร่งทับ + กล่องข้อความ CLOSED/RESUME
 * Body:
 *  - รูปวอเตอร์มาร์กเต็ม (จาก logoUrl) + กล่องขาวโปร่งทับ + เนื้อหาและไทม์ไลน์
 * Timeline:
 *  - แสดง "วันเริ่มหยุด" → แถบ "หยุดต่อเนื่องถึง" → "วันสุดท้ายหยุด" → "วันกลับมาทำงาน"
 */
function buildHolidayBubbleV2({ fromD, toD, resumeD, headerImageUrl, logoUrl }) {
  const closedRange = mkRangeShortTHY(fromD, toD);
  const resumeLabel = resumeD ? shortTHY(resumeD) : "-";

  // แถว "วันหยุด (Closed)"
  const dayRow = (labelText, isResume = false) => ({
    type: "box",
    layout: "horizontal",
    spacing: "lg",
    cornerRadius: "30px",
    contents: [
      { type: "text", text: labelText, size: "sm", gravity: "center", color: "#000000" },
      {
        type: "box",
        layout: "vertical",
        flex: 0,
        contents: [
          { type: "filler" },
          {
            type: "box",
            layout: "vertical",
            width: "12px",
            height: "12px",
            cornerRadius: "30px",
            borderWidth: "2px",
            borderColor: isResume ? "#10B981" : "#EF4444",
            contents: []
          },
          { type: "filler" }
        ]
      },
      {
        type: "text",
        text: isResume ? "✅ เปิดทำการปกติ (Resume)" : "⛔️ หยุดทำการ (Closed)",
        size: "sm",
        gravity: "center",
        flex: 4,
        wrap: true,
        color: "#000000"
      }
    ]
  });

  // แถวคั่น "หยุดต่อเนื่องถึง"
  const continueRow = {
    type: "box",
    layout: "horizontal",
    spacing: "lg",
    height: "50px",
    contents: [
      { type: "box", layout: "baseline", flex: 1, contents: [{ type: "filler" }] },
      {
        type: "box",
        layout: "vertical",
        width: "12px",
        contents: [
          {
            type: "box",
            layout: "horizontal",
            flex: 1,
            contents: [
              { type: "filler" },
              { type: "box", layout: "vertical", width: "2px", backgroundColor: "#B7B7B7", contents: [] },
              { type: "filler" }
            ]
          }
        ]
      },
      {
        type: "text",
        size: "xs",
        color: "#000000",
        gravity: "center",
        flex: 4,
        wrap: true,
        text: " หยุดต่อเนื่องถึง",
        style: "normal"
      }
    ]
  };

  // ตัดสินใจแสดง timeline แบบ 2 ปลาย
  const timeline = [];
  const hasFrom = !!fromD;
  const hasTo = !!toD;
  if (hasFrom) timeline.push(dayRow(shortTH(fromD), false));
  if (hasFrom && hasTo && toD > fromD) timeline.push(continueRow);
  // ถ้าระบุ toD: แสดงวันสุดท้ายของช่วงหยุด (ถ้าไม่มี from ก็แสดงวันเดียว)
  if (hasTo) {
    const label = hasFrom && toD > fromD ? ` ${shortTH(toD)}` : shortTH(toD);
    timeline.push(dayRow(label, false));
  } else if (!hasFrom && !hasTo) {
    // ไม่มีข้อมูลช่วงหยุดเลย
    timeline.push(dayRow("-", false));
  }
  if (resumeD) timeline.push(dayRow(` ${shortTH(resumeD)}`, true));

  return {
    type: "bubble",
    size: "mega",
    header: {
      type: "box",
      layout: "vertical",
      paddingAll: "20px",
      paddingTop: "22px",
      height: "154px",
      spacing: "md",
      backgroundColor: "#9EC6F3",
      contents: [
        // ภาพพื้นหลังหัว
        {
          type: "image",
          url: headerImageUrl || "https://cdn.wallpapersafari.com/17/73/0UfKOg.jpg",
          size: "full",
          offsetTop: "-70px",
          offsetStart: "0px",
          offsetEnd: "0px",
          offsetBottom: "0px",
          aspectMode: "cover",
          position: "absolute"
        },
        // แผ่นดำโปร่ง
        {
          type: "box",
          layout: "vertical",
          position: "absolute",
          offsetTop: "0px",
          offsetBottom: "0px",
          offsetStart: "0px",
          offsetEnd: "0px",
          contents: [],
          backgroundColor: "#00000066"
        },
        // CLOSED (ช่วง)
        {
          type: "box",
          layout: "vertical",
          contents: [
            { type: "text", text: "⛔️ CLOSED", color: "#FFFFFF", size: "xl", weight: "bold" },
            { type: "text", text: closedRange + " ⋆ 🐚🏖️", color: "#FFFFFF", size: "lg", weight: "bold", wrap: true }
          ]
        },
        // RESUME (วันกลับมา)
        {
          type: "box",
          layout: "vertical",
          margin: "md",
          contents: [
            { type: "text", text: "✅ RESUME", color: "#FFFFFF", size: "sm", weight: "bold" },
            { type: "text", text: (resumeLabel || "-") + " ✨🫧", color: "#FFFFFF", size: "lg", weight: "bold", wrap: true }
          ]
        }
      ]
    },
    body: {
      type: "box",
      layout: "vertical",
      backgroundColor: "#FFFFFF55",
      contents: [
        // วอเตอร์มาร์กเต็มพื้น
        ...(logoUrl
          ? [
              {
                type: "image",
                url: logoUrl,
                position: "absolute",
                offsetTop: "20px",
                offsetEnd: "10px",
                size: "full",
                backgroundColor: "#FFFFFF11",
                offsetBottom: "10px",
                offsetStart: "0px"
              },
              // แผ่นขาวโปร่งทับ
              {
                type: "box",
                layout: "vertical",
                position: "absolute",
                offsetTop: "0px",
                offsetBottom: "0px",
                offsetStart: "0px",
                offsetEnd: "0px",
                contents: [],
                backgroundColor: "#FFFFFFCC"
              }
            ]
          : []),
        // { type: "text", text: "👥 สำหรับ: {{group_label}}", color: "#6B7280", size: "xs", wrap: true },
        { type: "text", text: "🔔📆 ประกาศวันหยุด / Holiday Notice 🌊", weight: "bold", size: "sm", margin: "sm", wrap: true },
        // timeline
        ...timeline,
        { type: "separator", margin: "md" },
        {
          type: "box",
          layout: "vertical",
          spacing: "xs",
          margin: "md",
          contents: [
            { type: "text", text: `📌 บริษัทหยุดทำการ ${closedRange}`, size: "sm", wrap: true, color: "#000000" },
            {
              type: "text",
              text: resumeD ? `🗓️ กลับมาทำงานตามปกติ วัน${weekdayTH(resumeD)}ที่ ${shortTHY(resumeD)}` : "🗓️ วันกลับมา —",
              size: "sm",
              color: "#000000",
              wrap: true
            },
            {
              type: "text",
              text: `🌐 Company holiday: ${closedRange.replace("ก.ย.", "Sep").replace("ส.ค.", "Aug")} • Business resumes on ${resumeLabel || "-"}`,
              size: "xs",
              color: "#000000",
              wrap: true,
              margin: "sm"
            }
          ]
        }
      ]
    },
    styles: { body: { backgroundColor: "#ffffff" } }
  };
}

/* ---------------- Mini Flex Preview (visual render) ---------------- */
function FlexHolidayPreview({ fromD, toD, resumeD, headerImageUrl, logoUrl }) {
  const closedRange = mkRangeShortTHY(fromD, toD);
  const resumeLabel = resumeD ? shortTHY(resumeD) : "-";

  return (
    <div className="flex-preview">
      {/* Header preview (approximate) */}
      <div
        className="flex-header position-relative"
        style={{
          backgroundImage: `linear-gradient(rgba(0,0,0,.4), rgba(0,0,0,.4)), url('${headerImageUrl || "https://cdn.wallpapersafari.com/17/73/0UfKOg.jpg"}')`,
          backgroundSize: "cover",
          backgroundPosition: "center -70px",
          color: "#fff",
          padding: 20,
          borderTopLeftRadius: 16,
          borderTopRightRadius: 16,
          minHeight: 154,
          display: "flex",
          flexDirection: "column",
          gap: 10
        }}
      >
        <div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>⛔️ CLOSED</div>
          <div style={{ fontWeight: 700, fontSize: 18 }}>{closedRange} ⋆ 🐚🏖️</div>
        </div>
        <div>
          <div style={{ fontSize: 12, opacity: 0.85 }}>✅ RESUME</div>
          <div style={{ fontWeight: 700, fontSize: 18 }}>{resumeLabel} ✨🫧</div>
        </div>
      </div>

      {/* Body preview */}
      <div
        className="flex-body"
        style={{
          position: "relative",
          background: "#fff",
          padding: 16,
          borderBottomLeftRadius: 16,
          borderBottomRightRadius: 16,
          border: "1px solid #eee",
          borderTop: "none",
          overflow: "hidden"
        }}
      >
        {/* watermark */}
        {logoUrl ? (
          <>
            <img
              alt="wm"
              src={logoUrl}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "contain",
                opacity: 0.08,
                pointerEvents: "none"
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(255,255,255,0.8)"
              }}
            />
          </>
        ) : null}

        <div style={{ position: "relative" }}>
          <div style={{ color: "#6B7280", fontSize: 12 }}>👥 สำหรับ: {"{{group_label}}"}</div>
          <div style={{ fontWeight: 600, fontSize: 14, marginTop: 4 }}>🔔📆 ประกาศวันหยุด / Holiday Notice 🌊</div>

          {/* timeline (edges only) */}
          <div style={{ marginTop: 10 }}>
            {fromD && (
              <TimelineRow dateLabel={shortTH(fromD)} color="#EF4444" text="⛔️ หยุดทำการ (Closed)" />
            )}
            {fromD && toD && toD > fromD ? (
              <TimelineContinue />
            ) : null}
            {toD && (
              <TimelineRow dateLabel={toD > (fromD || toD) ? ` ${shortTH(toD)}` : shortTH(toD)} color="#EF4444" text="⛔️ หยุดทำการ (Closed)" />
            )}
            {resumeD && (
              <TimelineRow dateLabel={` ${shortTH(resumeD)}`} color="#10B981" text="✅ เปิดทำการปกติ (Resume)" />
            )}
          </div>

          <hr style={{ margin: "10px 0" }} />

          <div style={{ fontSize: 13, color: "#000" }}>
            <div>📌 บริษัทหยุดทำการ {closedRange}</div>
            <div style={{ color: "#000" }}>
              {resumeD ? `🗓️ กลับมาทำงานตามปกติ วัน${weekdayTH(resumeD)}ที่ ${shortTHY(resumeD)}` : "🗓️ วันกลับมา —"}
            </div>
            <div style={{ color: "#000", fontSize: 12, marginTop: 6 }}>
              🌐 Company holiday: {closedRange} • Business resumes on {resumeLabel}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TimelineRow({ dateLabel, color, text }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "64px 20px 1fr", gap: 12, alignItems: "center", padding: "8px 0" }}>
      <div style={{ fontSize: 13, textAlign: "center" }}>{dateLabel}</div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <span style={{ display: "inline-block", width: 12, height: 12, border: `2px solid ${color}`, borderRadius: 999 }} />
      </div>
      <div style={{ fontSize: 13 }}>{text}</div>
    </div>
  );
}
function TimelineContinue() {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "64px 20px 1fr", gap: 12, alignItems: "center", padding: "4px 0 8px 0" }}>
      <div />
      <div style={{ display: "flex", justifyContent: "center" }}>
        <span style={{ width: 2, height: 32, background: "#B7B7B7", display: "inline-block" }} />
      </div>
      <div style={{ fontSize: 12, color: "#000" }}> หยุดต่อเนื่องถึง</div>
    </div>
  );
}

/* ---------------- Main Component ---------------- */
export default function LineFlex() {
  // toasts
  const [toasts, setToasts] = useState([]);
  const pushToast = useCallback((type, body, title = null, timeout = 5200) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((p) => [...p, { id, type, title, body }]);
    if (timeout) setTimeout(() => setToasts((pp) => pp.filter((t) => t.id !== id)), timeout);
  }, []);

  // OA (for defaults)
  const [oa, setOA] = useState(null);
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/linegroup/botinfo");
        if (data?.ok) setOA(data.data);
      } catch {}
    })();
  }, []);

  // form
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [resume, setResume] = useState("");
  const [headerImage, setHeaderImage] = useState("https://cdn.wallpapersafari.com/17/73/0UfKOg.jpg");
  const [logo, setLogo] = useState("https://ornthai.com/favicon.jpg"); // ใช้เป็นวอเตอร์มาร์กใน body
  const [altText, setAltText] = useState("ประกาศวันหยุด");
  const [avoidNotify, setAvoidNotify] = useState(true);

  useEffect(() => {
    if (!logo && oa?.pictureUrl) setLogo(oa.pictureUrl);
  }, [oa, logo]);

  // recipients
  const [groups, setGroups] = useState([]);
  const [users, setUsers] = useState([]);
  const syncDestinations = useCallback(async () => {
    try {
      const { data } = await api.get("/linegroup/destinations");
      if (data?.ok && Array.isArray(data.items)) {
        const gs = data.items
          .filter((x) => (x.type || "").includes("group"))
          .map((x) => ({ id: x.id, label: x.label || x.id }));
        const us = data.items
          .filter((x) => (x.type || "").includes("user"))
          .map((x) => ({ id: x.id, label: x.label || x.id }));
        setGroups(gs);
        setUsers(us);
        pushToast("info", "ซิงก์ปลายทางล่าสุดแล้ว", "ซิงก์ปลายทาง");
      }
    } catch (e) {
      pushToast("danger", String(e?.message || e), "ซิงก์ปลายทางไม่สำเร็จ");
    }
  }, [pushToast]);
  useEffect(() => { syncDestinations(); }, [syncDestinations]);

  const pick = useSelectDestinations(groups, users);

  // dates
  const fromD = toDate(from);
  const toD = toDate(to);
  const resumeD = toDate(resume);

  // preview JSON
  const sampleCtx = { id: "Cxxxxx", label: "ตัวอย่างกลุ่ม" };
  const previewJSON = useMemo(() => {
    const bubble = buildHolidayBubbleV2({ fromD, toD, resumeD, headerImageUrl: headerImage, logoUrl: logo });
    return JSON.stringify(deepReplaceVars(bubble, sampleCtx), null, 2);
  }, [fromD, toD, resumeD, headerImage, logo]);

  // altText preview
  const previewAlt = useMemo(() => replaceVarsInText(altText, sampleCtx), [altText]);

  // send
  const [sending, setSending] = useState(false);
  const sendFlex = async (targets) => {
    if (!targets.length) {
      pushToast("warning", "กรุณาเลือกปลายทางอย่างน้อย 1 รายการ");
      return;
    }
    const bubble = buildHolidayBubbleV2({ fromD, toD, resumeD, headerImageUrl: headerImage, logoUrl: logo });
    setSending(true);
    try {
      let ok = 0, fail = 0;
      for (const t of targets) {
        const filled = deepReplaceVars(bubble, t);
        const payload = {
          groupIds: [t.id],
          messageText: "",
          notificationDisabled: !!avoidNotify,
          flex: { altText: replaceVarsInText(altText, t), contents: filled },
        };
        try {
          const { data } = await api.post("/linegroup/push", payload);
          const row = (data?.results && data.results[0]) || {};
          row?.ok ? ok++ : fail++;
          if (!row?.ok) {
            pushToast("danger", `ส่งถึง “${t.label || t.id}” ไม่สำเร็จ (${row?.status || "ERR"})`);
          }
        } catch (e) {
          fail++;
          pushToast("danger", `ส่งถึง “${t.label || t.id}” ไม่สำเร็จ — ${e?.message || e}`);
        }
      }
      if (fail === 0) pushToast("success", `ส่งสำเร็จ ${ok}/${targets.length} รายการ`, "สำเร็จ");
      else pushToast("warning", `สำเร็จ ${ok}, ล้มเหลว ${fail} จาก ${targets.length}`, "ส่งเสร็จ (บางรายการล้มเหลว)");
    } finally {
      setSending(false);
    }
  };

  // copy/download json
  const copyJSON = async () => {
    try {
      await navigator.clipboard.writeText(previewJSON);
      pushToast("success", "คัดลอก JSON แล้ว");
    } catch (e) {
      pushToast("danger", "คัดลอกไม่สำเร็จ: " + e);
    }
  };
  const downloadJSON = () => {
    const blob = new Blob([previewJSON], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `flex-holiday-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <ToastStack toasts={toasts} onClose={(id) => setToasts((p) => p.filter((t) => t.id !== id))} />

      <div className="row g-3">
        {/* LEFT: Form */}
        <section className="col-12 col-lg-6">
          <div className="card shadow-sm h-100">
            <div className="card-header bg-white d-flex align-items-center justify-content-between">
              <div className="d-flex align-items-center gap-2">
                <i className="bi bi-ui-checks-grid" />
                <span className="fw-semibold">แจ้งวันหยุดบริษัท (ดีไซน์ตาม JSON ล่าสุด)</span>
              </div>
              <button
                className="btn btn-sm btn-outline-secondary"
                onClick={() => {
                  setFrom("");
                  setTo("");
                  setResume("");
                  setHeaderImage("https://cdn.wallpapersafari.com/17/73/0UfKOg.jpg");
                  setLogo(oa?.pictureUrl || "https://ornthai.com/favicon.jpg");
                  setAltText("ประกาศวันหยุดสำหรับ {{group_label}}");
                  setAvoidNotify(true);
                }}
              >
                คืนค่าเริ่มต้น
              </button>
            </div>

            <div className="card-body">
              <div className="row g-3">
                <div className="col-12 col-md-4">
                  <label className="form-label">วันเริ่มหยุด</label>
                  <input type="date" className="form-control" value={from} onChange={(e) => setFrom(e.target.value)} />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label">วันสิ้นสุดหยุด</label>
                  <input type="date" className="form-control" value={to} onChange={(e) => setTo(e.target.value)} />
                </div>
                <div className="col-12 col-md-4">
                  <label className="form-label">วันกลับมา</label>
                  <input type="date" className="form-control" value={resume} onChange={(e) => setResume(e.target.value)} />
                </div>

                <div className="col-12">
                  <small className="text-muted">
                    * ตัวอย่างช่วง: {fromD ? shortTHY(fromD) : "—"} ถึง {toD ? shortTHY(toD) : "—"} • กลับมา {resumeD ? shortTHY(resumeD) : "—"}
                  </small>
                </div>

                <div className="col-12">
                  <label className="form-label">Header Image (URL)</label>
                  <input className="form-control" placeholder="วาง URL ภาพหัว" value={headerImage} onChange={(e) => setHeaderImage(e.target.value)} />
                </div>

                <div className="col-12">
                  <label className="form-label">Logo URL (ใช้เป็นวอเตอร์มาร์กด้านล่าง)</label>
                  <input className="form-control" placeholder="วาง URL โลโก้ หรือเว้นว่าง" value={logo} onChange={(e) => setLogo(e.target.value)} />
                  <div className="form-text">ถ้าเว้นว่าง ระบบจะไม่วางวอเตอร์มาร์ก</div>
                </div>

                <div className="col-12">
                  <label className="form-label">Alt text (ข้อความแจ้งเตือน)</label>
                  <input className="form-control" value={altText} onChange={(e) => setAltText(e.target.value)} />
                  <div className="form-text">
                    รองรับตัวแปร:&nbsp;
                    {VARS_HELP.map((v) => (
                      <code key={v.key} className="me-2">{`{{${v.key}}}`}</code>
                    ))}
                  </div>
                </div>

                <div className="col-12 d-flex gap-2">
                  <div className="form-check">
                    <input className="form-check-input" type="checkbox" id="avoidNotify" checked={avoidNotify} onChange={(e) => setAvoidNotify(e.target.checked)} />
                    <label className="form-check-label" htmlFor="avoidNotify">ส่งแบบเงียบ</label>
                  </div>
                </div>
              </div>
            </div>

            <div className="card-footer bg-white d-flex gap-2">
              <button className="btn btn-outline-secondary" onClick={copyJSON}>
                <i className="bi bi-clipboard me-1" /> คัดลอก JSON
              </button>
              <button className="btn btn-outline-secondary" onClick={downloadJSON}>
                <i className="bi bi-download me-1" /> ดาวน์โหลด JSON
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT: Visual Preview + Destinations */}
        <section className="col-12 col-lg-6">
          <div className="card shadow-sm mb-3">
            <div className="card-header bg-white d-flex align-items-center justify-content-between">
              <div className="fw-semibold d-flex align-items-center gap-2">
                <i className="bi bi-eye" /> ตัวอย่าง Flex (รูปร่าง) & ข้อความแจ้งเตือนที่จะส่ง
              </div>
              <small className="text-muted">* แสดงด้วยปลายทางตัวอย่าง: “ตัวอย่างกลุ่ม”</small>
            </div>
            <div className="card-body">
              {/* Flex visual preview */}
              <div className="d-flex justify-content-center mb-3">
                <div style={{ width: 360, maxWidth: "100%" }}>
                  <FlexHolidayPreview fromD={fromD} toD={toD} resumeD={resumeD} headerImageUrl={headerImage} logoUrl={logo} />
                </div>
              </div>

              {/* Alt text preview */}
              <div className="border rounded p-3 bg-light">
                <div className="text-muted small mb-1">ข้อความแจ้งเตือน (altText หลังแทนตัวแปร)</div>
                <div className="fw-semibold">{previewAlt || "—"}</div>
              </div>

              {/* JSON (collapsible minimal) */}
              <details className="mt-3">
                <summary className="small text-muted" style={{ cursor: "pointer" }}>
                  แสดง JSON ที่จะส่ง (สำหรับนักพัฒนา)
                </summary>
                <pre className="form-control mt-2" style={{ whiteSpace: "pre-wrap", maxHeight: 360, overflow: "auto" }}>
                  {previewJSON}
                </pre>
              </details>
            </div>
          </div>

          <div className="card shadow-sm">
            <div className="card-header bg-white d-flex align-items-center justify-content-between">
              <div className="fw-semibold d-flex align-items-center gap-2">
                <i className="bi bi-people" /> เลือกปลายทาง
              </div>
              <button className="btn btn-sm btn-outline-secondary" onClick={syncDestinations}>
                <i className="bi bi-arrow-repeat me-1" /> ซิงก์ใหม่
              </button>
            </div>
            <div className="card-body">
              <div className="d-flex gap-2 mb-2">
                <input
                  className="form-control"
                  placeholder="ค้นหา ชื่อหรือ ID…"
                  value={pick.q}
                  onChange={(e) => pick.setQ(e.target.value)}
                />
                <button className="btn btn-outline-danger" onClick={pick.clear} disabled={pick.selected.size === 0}>
                  ล้างที่เลือก
                </button>
              </div>

              {pick.filtered.length === 0 ? (
                <div className="text-muted small">ไม่พบรายการ</div>
              ) : (
                <div className="list-group" style={{ maxHeight: 360, overflow: "auto" }}>
                  {pick.filtered.map((it) => {
                    const sel = pick.selected.has(it.id);
                    const badge =
                      String(it.id).startsWith("C") ? (
                        <span className="badge bg-primary">Group</span>
                      ) : String(it.id).startsWith("U") ? (
                        <span className="badge bg-secondary">User</span>
                      ) : (
                        <span className="badge bg-dark">?</span>
                      );
                    return (
                      <label
                        key={it.id}
                        className={`list-group-item list-group-item-action d-flex align-items-center gap-2 ${sel ? "active" : ""}`}
                        style={{ cursor: "pointer" }}
                      >
                        <input
                          type="checkbox"
                          className="form-check-input me-2"
                          checked={sel}
                          onChange={() => pick.toggle(it.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div className="text-truncate" style={{ flex: 1 }}>
                          <div className="fw-semibold text-truncate">{it.label || "ไม่ระบุ"}</div>
                          <div className={`${sel ? "text-white-50" : "text-muted"} small`}>{it.id}</div>
                        </div>
                        {badge}
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="d-flex align-items-center justify-content-between mt-2">
                <div className="text-muted small">เลือกแล้ว {pick.selected.size} รายการ</div>
                <button
                  className="btn btn-success"
                  onClick={() => sendFlex(pick.selectedTargets)}
                  disabled={sending || pick.selected.size === 0}
                >
                  {sending ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      กำลังส่ง…
                    </>
                  ) : (
                    <>
                      <i className="bi bi-send-check me-1" />
                      ส่ง Flex ไปปลายทางที่เลือก
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
