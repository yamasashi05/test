import React, { useEffect, useMemo, useRef, useState } from "react";

/**
 * LINE Group Sender — New UI (same working principles)
 * ---------------------------------------------------
 * - Persist to localStorage under STORAGE_KEY
 * - Fields: token, message, groupIds, apiBase
 * - Send button POSTs to `${apiBase}/api/push` with body { accessToken, groupIds, messageText }
 * - Normalizes results from backend shape {results:[{to|id,status,ok,body|data}]}
 * - Beautiful, accessible UI with Tailwind. No external UI libs.
 */

// ===== Storage key (kept the same to preserve user's data) =====
const STORAGE_KEY = "line-group-sender-v2";

// ===== Helpers =====
const cls = (...a) => a.filter(Boolean).join(" ");
const pretty = (v) => (typeof v === "string" ? v : JSON.stringify(v, null, 2));
const isValidGroupId = (s) => /^C[0-9a-f]{10,}$/i.test(s?.trim?.() || "");

export default function LineGroupSenderPro() {
  // ===== State =====
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("สวัสดีทุกกลุ่ม! 😀");
  const [groupIds, setGroupIds] = useState([]);
  const [newGroupId, setNewGroupId] = useState("");
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState([]);
  const [showToken, setShowToken] = useState(false);
  const [apiBase, setApiBase] = useState(
    import.meta?.env?.VITE_API_BASE || "http://localhost:5174"
  );
  const [tab, setTab] = useState("compose"); // compose | groups | settings | results
  const fileInputRef = useRef(null);

  // ===== Load saved state =====
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      setToken(parsed.token || "");
      setMessage(parsed.message || "สวัสดีทุกกลุ่ม! 😀");
      setGroupIds(Array.isArray(parsed.groupIds) ? parsed.groupIds : []);
      if (parsed.apiBase) setApiBase(parsed.apiBase);
    } catch (_) {}
  }, []);

  // ===== Persist state =====
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ token, message, groupIds, apiBase })
      );
    } catch (_) {}
  }, [token, message, groupIds, apiBase]);

  const canSend = useMemo(() => {
    return !sending && token.trim() && groupIds.length > 0 && message.trim();
  }, [sending, token, groupIds, message]);

  // ===== Group IDs ops =====
  function addGroupId() {
    const id = newGroupId.trim();
    if (!id) return;
    if (!isValidGroupId(id)) {
      alert("รูปแบบ Group ID ไม่ถูกต้อง (ต้องขึ้นต้นด้วย C และเป็น hex ยาวกว่า 10 ตัว)");
      return;
    }
    if (groupIds.includes(id)) {
      setNewGroupId("");
      return;
    }
    setGroupIds((prev) => [...prev, id]);
    setNewGroupId("");
  }

  function removeGroupId(id) {
    setGroupIds((prev) => prev.filter((x) => x !== id));
  }

  function clearAll() {
    if (!window.confirm("ล้าง Group ID ทั้งหมดและผลลัพธ์?")) return;
    setGroupIds([]);
    setResults([]);
  }

  function importIdsFromText(text) {
    // accept CSV, newline, spaces; keep only tokens starting with C and length>10
    const toks = text
      .split(/\s|,|\n|\r/)
      .map((s) => s.trim())
      .filter((s) => s && isValidGroupId(s));
    const merged = Array.from(new Set([...groupIds, ...toks]));
    setGroupIds(merged);
  }

  function exportIds(format = "txt") {
    const content =
      format === "json" ? JSON.stringify({ groupIds }, null, 2) : groupIds.join("\n");
    const blob = new Blob([content], {
      type: format === "json" ? "application/json" : "text/plain",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = format === "json" ? "group-ids.json" : "group-ids.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function importFromFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      try {
        if (file.name.endsWith(".json")) {
          const parsed = JSON.parse(text);
          const list = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed?.groupIds)
            ? parsed.groupIds
            : [];
          importIdsFromText(list.join("\n"));
        } else {
          importIdsFromText(text);
        }
      } catch (_e) {
        alert("ไฟล์ไม่ถูกต้อง โปรดลองใหม่ค่ะ");
      }
    };
    reader.readAsText(file);
  }

  // ===== Send =====
  async function sendAll() {
    if (!canSend) return;
    setSending(true);
    setResults([]);
    try {
      const resp = await fetch(`${apiBase.replace(/\/$/, "")}/api/push`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accessToken: token, groupIds, messageText: message }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setResults([{ id: "ALL", status: resp.status, ok: false, body: data }]);
      } else {
        const normalized = Array.isArray(data.results)
          ? data.results.map((r) => ({
              id: r.id || r.to,
              status: r.status ?? 200,
              ok: r.ok !== undefined ? r.ok : r.status ? r.status < 400 : true,
              body: r.body ?? r.data ?? null,
            }))
          : [];
        setResults(normalized);
        setTab("results");
      }
    } catch (e) {
      setResults([{ id: "ALL", status: 0, ok: false, body: String(e) }]);
      setTab("results");
    } finally {
      setSending(false);
    }
  }

  // ===== UI =====
  const chars = message.length;
  const validCount = groupIds.filter(isValidGroupId).length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white text-gray-900">
      {/* Header */}
      <header className="sticky top-0 z-20 backdrop-blur border-b bg-white/80">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-black text-white text-sm font-semibold">LN</span>
            <div>
              <h1 className="text-sm font-semibold leading-tight">LINE Group Sender</h1>
              <p className="text-[11px] text-gray-500 leading-tight">ส่งข้อความเข้า LINE หลายกลุ่มผ่านแบ็กเอนด์</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={cls(
                "rounded-lg px-3 py-2 text-sm border transition",
                canSend ? "bg-black text-white hover:opacity-90" : "bg-gray-100 text-gray-400 cursor-not-allowed"
              )}
              onClick={sendAll}
              disabled={!canSend}
            >
              {sending ? "กำลังส่ง…" : "ส่งไปทุกกลุ่ม"}
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-6xl mx-auto px-4">
          <nav className="flex gap-2 pb-3 overflow-x-auto">
            {[
              { k: "compose", label: "ข้อความ" },
              { k: "groups", label: `กลุ่ม (${groupIds.length})` },
              { k: "settings", label: "ตั้งค่า" },
              { k: "results", label: `ผลลัพธ์ (${results.length})` },
            ].map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k)}
                className={cls(
                  "text-sm px-3 py-2 rounded-lg border",
                  tab === t.k ? "bg-black text-white border-black" : "bg-white hover:bg-gray-50"
                )}
              >
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Main panels */}
        <section className="lg:col-span-3 space-y-6">
          {tab === "compose" && (
            <Panel title="ข้อความ" subtitle={`${chars} ตัวอักษร`}>
              <textarea
                className="w-full min-h-[160px] rounded-xl border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black/10"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="พิมพ์ข้อความที่จะส่งถึงทุกกลุ่ม…"
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") sendAll();
                }}
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="text-gray-500">จะถูกส่งเป็นชนิด <code className="font-mono">text</code>. ใช้ Ctrl/⌘+Enter เพื่อส่งเร็ว</p>
                <div className="flex items-center gap-2">
                  <button className="rounded-lg border px-3 py-2 hover:bg-gray-50" onClick={() => setMessage("")}>ล้างข้อความ</button>
                  <button
                    className={cls(
                      "rounded-lg px-4 py-2 text-white",
                      canSend ? "bg-black hover:opacity-90" : "bg-gray-400 cursor-not-allowed"
                    )}
                    onClick={sendAll}
                    disabled={!canSend}
                  >
                    {sending ? "กำลังส่ง…" : "ส่งไปทุกกลุ่ม"}
                  </button>
                </div>
              </div>
            </Panel>
          )}

          {tab === "groups" && (
            <Panel title="Group IDs" subtitle={`${groupIds.length} กลุ่ม · ถูกต้อง ${validCount}`}>
              <div className="flex gap-2 mb-3">
                <input
                  className="flex-1 rounded-xl border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black/10"
                  placeholder="เช่น Cxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  value={newGroupId}
                  onChange={(e) => setNewGroupId(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addGroupId();
                    if (e.key === " ") {
                      // smart paste on space
                      const t = e.currentTarget.value.trim();
                      if (isValidGroupId(t)) addGroupId();
                    }
                  }}
                />
                <button type="button" onClick={addGroupId} className="rounded-xl border px-4 py-2 hover:bg-gray-50">เพิ่ม</button>
                <button type="button" onClick={clearAll} className="rounded-xl border px-4 py-2 hover:bg-gray-50">ล้างทั้งหมด</button>
              </div>

              <details className="mb-3">
                <summary className="cursor-pointer text-sm text-gray-600">นำเข้าแบบวางรายการ (CSV / บรรทัดละ 1 รายการ)</summary>
                <textarea
                  className="mt-2 w-full min-h-[90px] rounded-xl border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black/10"
                  placeholder="วางรายการ Group ID ที่นี่…"
                  onBlur={(e) => importIdsFromText(e.target.value)}
                />
                <p className="mt-1 text-xs text-gray-500">บันทึกเมื่อออกจากช่อง</p>
              </details>

              <div className="flex items-center gap-2 mb-3">
                <input
                  type="file"
                  accept=".txt,.csv,.json"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={(e) => importFromFile(e.target.files?.[0])}
                />
                <button
                  type="button"
                  className="rounded-xl border px-3 py-2 hover:bg-gray-50"
                  onClick={() => fileInputRef.current?.click()}
                >
                  นำเข้าจากไฟล์
                </button>
                <button type="button" className="rounded-xl border px-3 py-2 hover:bg-gray-50" onClick={() => exportIds("txt")}>
                  ส่งออกเป็น .txt
                </button>
                <button type="button" className="rounded-xl border px-3 py-2 hover:bg-gray-50" onClick={() => exportIds("json")}>
                  ส่งออกเป็น .json
                </button>
              </div>

              {groupIds.length === 0 ? (
                <p className="text-sm text-gray-500">ยังไม่มี Group ID</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {groupIds.map((id) => (
                    <li key={id} className="flex items-center gap-2 bg-gray-100 rounded-full pl-3 pr-1 py-1 text-sm">
                      <span className="font-mono truncate max-w-[260px]" title={id}>{id}</span>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(id)}
                        className="rounded-full px-2 py-0.5 border hover:bg-white"
                        title="คัดลอก"
                      >
                        ⧉
                      </button>
                      <button
                        type="button"
                        onClick={() => removeGroupId(id)}
                        className="rounded-full px-2 py-0.5 border hover:bg-white"
                        aria-label={`remove ${id}`}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}

          {tab === "settings" && (
            <Panel title="ตั้งค่า" subtitle="โทเคน & แบ็กเอนด์">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-medium">Channel Access Token</h3>
                  <p className="text-xs text-amber-600 mt-1">* ใช้เพื่อทดสอบเท่านั้น ห้ามใส่ token จริงใน production ฝั่งเว็บ</p>
                </div>
                <button type="button" className="text-xs px-3 py-1.5 rounded-full border hover:bg-gray-50" onClick={() => setShowToken((s) => !s)}>
                  {showToken ? "Hide" : "Show"}
                </button>
              </div>
              <input
                className="w-full rounded-xl border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black/10"
                placeholder="ใส่ Channel access token"
                type={showToken ? "text" : "password"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoComplete="off"
              />
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-600">Backend URL</label>
                  <input
                    className="mt-1 w-full rounded-xl border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-black/10"
                    placeholder="http://localhost:5174"
                    value={apiBase}
                    onChange={(e) => setApiBase(e.target.value)}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button type="button" onClick={() => navigator.clipboard.writeText(apiBase)} className="w-full rounded-xl border px-3 py-2 hover:bg-gray-50">คัดลอก URL</button>
                </div>
              </div>
            </Panel>
          )}
        </section>

        {/* Right: Preview & Results */}
        <aside className="lg:col-span-2 space-y-6">
          {/* Live preview */}
          <Panel title="พรีวิว" subtitle="ดูสรุปก่อนส่ง">
            <div className="border rounded-xl p-3">
              <div className="text-xs text-gray-500 mb-1">ข้อความที่จะส่ง</div>
              <div className="whitespace-pre-wrap leading-relaxed min-h-[72px]">{message || <span className="text-gray-400">(ว่าง)</span>}</div>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-3 text-sm">
              <Stat label="จำนวนกลุ่ม" value={groupIds.length} />
              <Stat label="พร้อมส่ง" value={<span className={cls("font-semibold", canSend ? "text-emerald-600" : "text-rose-600")}>{canSend ? "Yes" : "No"}</span>} />
            </div>
          </Panel>

          {/* Results */}
          <Panel title="ผลลัพธ์" subtitle={results.length ? `${results.length} รายการ` : "ยังไม่มีผลลัพธ์"}>
            {results.length > 0 && (
              <div className="mb-2 flex items-center justify-between">
                <button type="button" className="text-xs px-3 py-1.5 rounded-full border hover:bg-gray-50" onClick={() => setResults([])}>เคลียร์ผลลัพธ์</button>
                <button
                  type="button"
                  className="text-xs px-3 py-1.5 rounded-full border hover:bg-gray-50"
                  onClick={() => setTab("results")}
                >
                  โฟกัสแท็บผลลัพธ์
                </button>
              </div>
            )}

            {results.length === 0 ? (
              <p className="text-sm text-gray-500">—</p>
            ) : (
              <ul className="space-y-3">
                {results.map((r, idx) => (
                  <li key={idx} className="border rounded-xl p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-mono text-sm truncate" title={r.id}>to: {r.id}</div>
                      <StatusPill ok={r.ok} status={r.status} />
                    </div>
                    {r.body ? (
                      <pre className="mt-2 text-xs overflow-auto bg-gray-50 rounded p-2 max-h-64">{pretty(r.body)}</pre>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}

            <p className="text-[11px] text-gray-500 mt-3">หมายเหตุ: ต้องให้บอทเป็นสมาชิกในแต่ละกลุ่ม และ Group ID ต้องได้จาก webhook event จริง</p>
          </Panel>
        </aside>
      </main>

      {/* Footer */}
      <footer className="border-t bg-white/70 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-3 text-xs text-gray-500 flex flex-wrap gap-3 items-center justify-between">
          <div>
            ใช้เพื่อการทดสอบ • เก็บค่าทั้งหมดในเครื่องคุณ (localStorage: <code className="font-mono">{STORAGE_KEY}</code>)
          </div>
          <div className="flex items-center gap-2">
            <kbd className="border rounded px-1.5 py-0.5 bg-gray-50">Ctrl/⌘</kbd> + <kbd className="border rounded px-1.5 py-0.5 bg-gray-50">Enter</kbd> ส่งข้อความ
          </div>
        </div>
      </footer>
    </div>
  );
}

// ===== Small reusable UI pieces =====
function Panel({ title, subtitle, children }) {
  return (
    <section className="bg-white rounded-2xl shadow-sm ring-1 ring-black/5 p-5">
      <div className="mb-3">
        <h2 className="font-semibold">{title}</h2>
        {subtitle ? <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Stat({ label, value }) {
  return (
    <div className="border rounded-xl p-3">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

function StatusPill({ ok, status }) {
  return (
    <div className={cls(
      "text-xs font-medium px-2.5 py-1 rounded-full border",
      ok ? "text-emerald-700 border-emerald-300 bg-emerald-50" : "text-rose-700 border-rose-300 bg-rose-50"
    )}>
      {ok ? "OK" : "FAIL"} · {status}
    </div>
  );
}
