import { useState, useRef, useEffect, useCallback } from "react";

/* ═══════════════════════════════════════════════════════════════
   HELPERS
═══════════════════════════════════════════════════════════════ */
const fmt = (n) =>
  n == null || n === 0
    ? "–"
    : Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const pct = (cur, prev) => {
  if (!prev || prev === 0) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
};

const PctBadge = ({ cur, prev }) => {
  const v = pct(cur, prev);
  if (v == null) return <span style={{ color: "#94a3b8", fontSize: 11 }}>–</span>;
  const up = v >= 0;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 2,
      fontSize: 11, fontWeight: 700,
      color: up ? "#10b981" : "#f43f5e",
      background: up ? "rgba(16,185,129,0.1)" : "rgba(244,63,94,0.1)",
      padding: "2px 7px", borderRadius: 20,
    }}>
      {up ? "↑" : "↓"} {Math.abs(v).toFixed(1)}%
    </span>
  );
};

/* ═══════════════════════════════════════════════════════════════
   MOCK DATA
═══════════════════════════════════════════════════════════════ */
const DETAIL = {
  "เงินสด": { group: "เงินสดและรายการเทียบเท่าเงินสด", accounts: [{ code: "1111-00", name: "เงินสด", dr: 41273.43, cr: 0 }, { code: "1111-50", name: "เงินสดย่อย", dr: 0, cr: 0 }] },
  "เงินฝากกระแสรายวัน": { group: "เงินสดฯ", accounts: [{ code: "1112-01", name: "เงินฝากกระแสรายวัน", dr: 56321.15, cr: 0 }, { code: "1112-02", name: "เงินฝากกระแสรายวัน #2", dr: 30075.82, cr: 0 }] },
  "เงินฝากออมทรัพย์": { group: "เงินสดฯ", accounts: [{ code: "1113-01", name: "เงินฝากออมทรัพย์ ธ.กสิกรไทย", dr: 45210345.50, cr: 0 }, { code: "1113-02", name: "เงินฝากออมทรัพย์ ธ.ไทยพาณิชย์", dr: 32187654.27, cr: 0 }, { code: "1113-03", name: "เงินฝากออมทรัพย์ ธ.กรุงไทย", dr: 12341003.00, cr: 0 }] },
  "ลูกหนี้การค้า": { group: "ลูกหนี้การค้าและลูกหนี้อื่น", accounts: [{ code: "1211-01", name: "ลูกหนี้การค้า - บริษัท A", dr: 35120450.00, cr: 0 }, { code: "1211-02", name: "ลูกหนี้การค้า - บริษัท B", dr: 28900000.00, cr: 0 }, { code: "1211-03", name: "ลูกหนี้การค้า - บริษัท C", dr: 22430662.61, cr: 0 }, { code: "1211-04", name: "ลูกหนี้การค้า - รายย่อย", dr: 22990000.00, cr: 0 }] },
  "สินค้าคงเหลือ": { group: "สินค้าคงเหลือ", accounts: [{ code: "1411-01", name: "สินค้าสำเร็จรูป", dr: 52000000.00, cr: 0 }, { code: "1411-02", name: "วัตถุดิบ", dr: 18500000.00, cr: 0 }, { code: "1411-03", name: "งานระหว่างทำ", dr: 11565721.48, cr: 0 }] },
  "ที่ดิน อาคาร และอุปกรณ์": { group: "สินทรัพย์ไม่หมุนเวียน", accounts: [{ code: "1611-00", name: "ที่ดิน", dr: 5000000.00, cr: 0 }, { code: "1621-00", name: "อาคาร (ราคาทุน)", dr: 15000000.00, cr: 0 }, { code: "1621-10", name: "ค่าเสื่อมราคาสะสม - อาคาร", dr: 0, cr: 2500000.00 }] },
  "รายได้จากการขาย": { group: "รายได้", accounts: [{ code: "4111-01", name: "รายได้จากการขายสินค้า", dr: 0, cr: 320000000.00 }, { code: "4111-02", name: "รายได้จากการให้บริการ", dr: 0, cr: 56493608.71 }] },
  "ต้นทุนขาย": { group: "ต้นทุนขาย", accounts: [{ code: "5111-01", name: "ต้นทุนสินค้าขาย", dr: 95000000.00, cr: 0 }, { code: "5111-02", name: "ต้นทุนการให้บริการ", dr: 38605684.18, cr: 0 }] },
};

const FILES_INIT = [
  { id: 1, name: "TB_C_2567.xlsx", sheet: "TB 2567", count: 39, date: "24/3/2569", year: "2567", size: "184 KB" },
  { id: 2, name: "TB_C_2566.xlsx", sheet: "Input", count: 39, date: "24/3/2569", year: "2566", size: "176 KB" },
];

const BS = {
  currentAssets: [
    { name: "เงินสด", cur: 41273.43, prev: 33047.62 },
    { name: "เงินฝากกระแสรายวัน", cur: 86396.97, prev: 70584.26 },
    { name: "เงินฝากออมทรัพย์", cur: 89739002.77, prev: 75790063.86 },
    { name: "ลูกหนี้การค้า", cur: 109441112.61, prev: 86861983.10 },
    { name: "สินค้าคงเหลือ", cur: 82065721.48, prev: 68834262.21 },
    { name: "สินทรัพย์หมุนเวียนอื่น", cur: 17797311.89, prev: 14198100.51 },
  ],
  nonCurrentAssets: [
    { name: "ที่ดิน อาคาร และอุปกรณ์", cur: 25666363.19, prev: 23412000.00 },
    { name: "สินทรัพย์ไม่มีตัวตน", cur: 662054.89, prev: 720000.00 },
    { name: "สินทรัพย์ไม่หมุนเวียนอื่น", cur: 1240522.50, prev: 1100000.00 },
  ],
  currentLiabilities: [
    { name: "เจ้าหนี้การค้า", cur: 45231876.54, prev: 38921000.00 },
    { name: "เจ้าหนี้อื่น", cur: 8912345.67, prev: 7654321.00 },
    { name: "ภาษีเงินได้ค้างจ่าย", cur: 3456789.01, prev: 2987654.00 },
    { name: "หนี้สินหมุนเวียนอื่น", cur: 5123456.78, prev: 4321098.00 },
  ],
  nonCurrentLiabilities: [
    { name: "เงินกู้ยืมระยะยาว", cur: 15000000.00, prev: 20000000.00 },
    { name: "หนี้สินไม่หมุนเวียนอื่น", cur: 2345678.90, prev: 2100000.00 },
  ],
  equity: [
    { name: "ทุนที่ออกและชำระแล้ว", cur: 27794286.66, prev: 22417675.26 },
    { name: "กำไร(ขาดทุน)สะสม", cur: 212351232.71, prev: 185643076.92 },
  ],
};

const IS = {
  revenue: [{ name: "รายได้จากการขาย", cur: 376493608.71, prev: 306907239.07 }],
  cogs: [{ name: "ต้นทุนขาย", cur: 133605684.18, prev: 106300970.98 }],
  opex: [
    { name: "ค่าใช้จ่ายในการขาย", cur: 135260897.41, prev: 114008665.52 },
    { name: "ค่าใช้จ่ายในการบริหาร", cur: 74067647.70, prev: 61988246.29 },
  ],
  other: [
    { name: "รายได้อื่น", cur: 1254321.00, prev: 987654.00 },
    { name: "ค่าใช้จ่ายทางการเงิน", cur: 876543.00, prev: 765432.00 },
  ],
};

const EQUITY_DATA = {
  opening: { paid: 22417675.26, retained: 185643076.92 },
  netProfit: 26708155.79,
  dividends: 0,
  capitalIncrease: 5376611.40,
};

const NOTES_DATA = [
  { id: 1, name: "เงินสดและรายการเทียบเท่าเงินสด", total: 104582486.58, accounts: [{ name: "เงินสด", cur: 41273.43, prev: 33047.62 }, { name: "เงินฝากกระแสรายวัน", cur: 86396.97, prev: 70584.26 }, { name: "เงินฝากออมทรัพย์", cur: 89739002.77, prev: 75790063.86 }, { name: "เงินฝากธนาคารที่มีภาระผูกพัน", cur: 14715813.41, prev: 12331981.16 }] },
  { id: 2, name: "ลูกหนี้การค้าและลูกหนี้อื่น", total: 133355410.00, accounts: [{ name: "ลูกหนี้การค้า", cur: 109441112.61, prev: 86861983.10 }, { name: "ลูกหนี้อื่น", cur: 6789670.86, prev: 5445318.59 }, { name: "เงินมัดจำ", cur: 17124626.53, prev: 13617779.92 }] },
  { id: 3, name: "สินค้าคงเหลือ", total: 82065721.48, accounts: [{ name: "สินค้าสำเร็จรูป", cur: 52000000.00, prev: 43500000.00 }, { name: "วัตถุดิบ", cur: 18500000.00, prev: 15900000.00 }, { name: "งานระหว่างทำ", cur: 11565721.48, prev: 9434262.21 }] },
  { id: 4, name: "ที่ดิน อาคาร และอุปกรณ์", total: 25666363.19, accounts: [{ name: "อาคารและส่วนปรับปรุง", cur: 18420156.44, prev: 16987432.10 }, { name: "เครื่องจักรและอุปกรณ์", cur: 7246206.75, prev: 6312891.33 }] },
  { id: 5, name: "เจ้าหนี้การค้าและเจ้าหนี้อื่น", total: 54144222.21, accounts: [{ name: "เจ้าหนี้การค้า", cur: 45231876.54, prev: 38921000.00 }, { name: "เจ้าหนี้อื่น", cur: 8912345.67, prev: 7654321.00 }] },
];

/* ═══════════════════════════════════════════════════════════════
   DESIGN TOKENS
═══════════════════════════════════════════════════════════════ */
const T = {
  navy: "#0d1b2a",
  navyLight: "#1a2d42",
  navyBorder: "rgba(255,255,255,0.07)",
  gold: "#e8a838",
  goldLight: "rgba(232,168,56,0.15)",
  blue: "#2563eb",
  blueLight: "#eff6ff",
  green: "#059669",
  greenLight: "#ecfdf5",
  red: "#e11d48",
  redLight: "#fff1f2",
  amber: "#d97706",
  amberLight: "#fffbeb",
  purple: "#7c3aed",
  purpleLight: "#f5f3ff",
  bg: "#f0f2f5",
  surface: "#ffffff",
  border: "#e2e8f0",
  text: "#0f172a",
  textSub: "#64748b",
  textMuted: "#94a3b8",
  fontBase: "'Sarabun', 'Prompt', sans-serif",
  fontMono: "'JetBrains Mono', 'Fira Code', monospace",
  shadow: "0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.05)",
  shadowMd: "0 4px 16px rgba(0,0,0,0.08), 0 2px 6px rgba(0,0,0,0.04)",
  shadowLg: "0 12px 40px rgba(0,0,0,0.12), 0 4px 10px rgba(0,0,0,0.06)",
  r: "10px",
  rLg: "14px",
  rXl: "20px",
};

/* ═══════════════════════════════════════════════════════════════
   DETAIL MODAL
═══════════════════════════════════════════════════════════════ */
function DetailModal({ item, onClose }) {
  if (!item) return null;
  const detail = DETAIL[item.name];
  const totalDr = detail?.accounts.reduce((s, a) => s + a.dr, 0) ?? 0;
  const totalCr = detail?.accounts.reduce((s, a) => s + a.cr, 0) ?? 0;

  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.6)", backdropFilter: "blur(8px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: 20 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: T.surface, borderRadius: T.rXl, width: "100%", maxWidth: 680, maxHeight: "88vh", overflow: "hidden", display: "flex", flexDirection: "column", boxShadow: T.shadowLg }}>
        <div style={{ background: `linear-gradient(135deg, ${T.navy} 0%, ${T.navyLight} 100%)`, padding: "20px 24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ color: T.gold, fontSize: 11, fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 6 }}>รายละเอียดบัญชี</div>
              <div style={{ color: "#fff", fontWeight: 800, fontSize: 20 }}>{item.name}</div>
              {detail && <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 4 }}>{detail.group}</div>}
            </div>
            <button onClick={onClose} style={{ background: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.15)", color: "#fff", width: 34, height: 34, borderRadius: "50%", cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginTop: 16 }}>
            {[
              { label: "ยอดปีปัจจุบัน", val: fmt(item.cur), color: T.gold },
              { label: "ยอดปีก่อน", val: fmt(item.prev), color: "rgba(255,255,255,0.6)" },
              { label: "จำนวนบัญชีย่อย", val: `${detail?.accounts.length ?? 0} รหัส`, color: "#86efac" },
            ].map((s) => (
              <div key={s.label} style={{ background: "rgba(255,255,255,0.07)", borderRadius: T.r, padding: "10px 14px" }}>
                <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", fontWeight: 600, marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>{s.label}</div>
                <div style={{ fontSize: 14, fontWeight: 800, color: s.color, fontFamily: T.fontMono }}>{s.val}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ overflowY: "auto", flex: 1 }}>
          {!detail ? (
            <div style={{ padding: 40, textAlign: "center", color: T.textMuted }}>ไม่พบข้อมูลรหัสบัญชีย่อย</div>
          ) : (
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  {["รหัสบัญชี", "ชื่อบัญชี", "เดบิต (บาท)", "เครดิต (บาท)"].map((h, i) => (
                    <th key={h} style={{ padding: "10px 16px", background: T.bg, color: T.textSub, fontWeight: 700, fontSize: 11, textAlign: i >= 2 ? "right" : "left", borderBottom: `1px solid ${T.border}`, letterSpacing: 0.3 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {detail.accounts.map((acc, i) => (
                  <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}>
                    <td style={{ padding: "10px 16px", fontSize: 12, color: T.blue, fontWeight: 700, fontFamily: T.fontMono, borderBottom: `1px solid ${T.border}` }}>{acc.code}</td>
                    <td style={{ padding: "10px 16px", fontSize: 13, color: T.text, borderBottom: `1px solid ${T.border}` }}>{acc.name}</td>
                    <td style={{ padding: "10px 16px", fontSize: 13, textAlign: "right", fontFamily: T.fontMono, color: acc.dr > 0 ? T.text : T.textMuted, borderBottom: `1px solid ${T.border}` }}>{acc.dr > 0 ? fmt(acc.dr) : "–"}</td>
                    <td style={{ padding: "10px 16px", fontSize: 13, textAlign: "right", fontFamily: T.fontMono, color: acc.cr > 0 ? T.text : T.textMuted, borderBottom: `1px solid ${T.border}` }}>{acc.cr > 0 ? fmt(acc.cr) : "–"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: T.blueLight }}>
                  <td colSpan={2} style={{ padding: "10px 16px", fontWeight: 800, fontSize: 13, color: T.blue, borderTop: `2px solid ${T.border}` }}>รวม</td>
                  <td style={{ padding: "10px 16px", textAlign: "right", fontWeight: 800, fontSize: 13, color: T.blue, fontFamily: T.fontMono, borderTop: `2px solid ${T.border}` }}>{totalDr > 0 ? fmt(totalDr) : "–"}</td>
                  <td style={{ padding: "10px 16px", textAlign: "right", fontWeight: 800, fontSize: 13, color: T.blue, fontFamily: T.fontMono, borderTop: `2px solid ${T.border}` }}>{totalCr > 0 ? fmt(totalCr) : "–"}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>

        <div style={{ padding: "12px 24px", borderTop: `1px solid ${T.border}`, background: T.bg, display: "flex", justifyContent: "flex-end" }}>
          <button onClick={onClose} style={{ padding: "8px 22px", background: T.blue, color: "#fff", border: "none", borderRadius: T.r, cursor: "pointer", fontWeight: 700, fontSize: 13, fontFamily: T.fontBase }}>ปิด</button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   AI CHAT PANEL
═══════════════════════════════════════════════════════════════ */
function AIChatPanel({ open, setOpen }) {
  const [msgs, setMsgs] = useState([
    { from: "bot", text: "สวัสดีครับ! ผมคือ OA Assistant พร้อมช่วยวิเคราะห์งบการเงิน ตอบคำถามด้านบัญชี และให้คำแนะนำครับ 😊" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs]);

  const send = useCallback(async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");
    setMsgs((m) => [...m, { from: "user", text: userMsg }]);
    setLoading(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: "คุณเป็นผู้ช่วย AI ด้านบัญชีและการเงิน ชื่อ OA Assistant ของระบบ Office Accounting ตอบเป็นภาษาไทย กระชับ ชัดเจน เป็นมิตร ช่วยวิเคราะห์งบการเงิน ตอบคำถามมาตรฐานบัญชี TFRS/GAAP และให้คำแนะนำด้านการบัญชีไทย",
          messages: [{ role: "user", content: userMsg }],
        }),
      });
      const data = await res.json();
      const reply = data.content?.find((c) => c.type === "text")?.text || "ขออภัย ไม่สามารถตอบได้ในขณะนี้";
      setMsgs((m) => [...m, { from: "bot", text: reply }]);
    } catch {
      setMsgs((m) => [...m, { from: "bot", text: "ขออภัย เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้งครับ" }]);
    }
    setLoading(false);
  }, [input, loading]);

  const quickQuestions = ["วิเคราะห์สภาพคล่อง", "คำนวณ Current Ratio", "อัตรากำไรขั้นต้น"];

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} style={{
          position: "fixed", bottom: 28, right: 28, width: 54, height: 54,
          borderRadius: "50%", background: `linear-gradient(135deg, ${T.blue}, #7c3aed)`,
          border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 22, boxShadow: "0 6px 24px rgba(37,99,235,0.45)", zIndex: 1000,
          transition: "transform 0.2s",
        }}
          onMouseEnter={(e) => e.currentTarget.style.transform = "scale(1.1)"}
          onMouseLeave={(e) => e.currentTarget.style.transform = "scale(1)"}
        >🤖</button>
      )}

      {open && (
        <div style={{
          position: "fixed", bottom: 28, right: 28, width: 360, height: 520,
          background: T.surface, borderRadius: T.rXl,
          boxShadow: T.shadowLg, display: "flex", flexDirection: "column",
          zIndex: 1000, overflow: "hidden", border: `1px solid ${T.border}`,
        }}>
          <div style={{ background: `linear-gradient(135deg, ${T.navy}, ${T.navyLight})`, padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{ width: 34, height: 34, borderRadius: "50%", background: T.goldLight, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🤖</div>
              <div>
                <div style={{ color: "#fff", fontWeight: 700, fontSize: 13 }}>OA Assistant</div>
                <div style={{ color: T.gold, fontSize: 10, fontWeight: 600 }}>● ออนไลน์</div>
              </div>
            </div>
            <button onClick={() => setOpen(false)} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", width: 30, height: 30, borderRadius: "50%", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10, background: "#f8fafc" }}>
            {msgs.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.from === "user" ? "flex-end" : "flex-start", gap: 8 }}>
                {m.from === "bot" && (
                  <div style={{ width: 28, height: 28, borderRadius: "50%", background: T.navy, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, flexShrink: 0, marginTop: 2 }}>🤖</div>
                )}
                <div style={{
                  maxWidth: "80%", padding: "9px 13px",
                  borderRadius: m.from === "user" ? "16px 16px 4px 16px" : "4px 16px 16px 16px",
                  background: m.from === "user" ? `linear-gradient(135deg, ${T.blue}, #4f46e5)` : "#fff",
                  color: m.from === "user" ? "#fff" : T.text,
                  fontSize: 13, lineHeight: 1.6, whiteSpace: "pre-wrap",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
                  border: m.from === "bot" ? `1px solid ${T.border}` : "none",
                }}>
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                <div style={{ width: 28, height: 28, borderRadius: "50%", background: T.navy, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13 }}>🤖</div>
                <div style={{ background: "#fff", borderRadius: "4px 16px 16px 16px", padding: "12px 16px", border: `1px solid ${T.border}`, display: "flex", gap: 4 }}>
                  {[0, 1, 2].map((i) => (
                    <span key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: T.blue, display: "block", animation: `chatDot 1.2s ${i * 0.2}s infinite` }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {msgs.length === 1 && (
            <div style={{ padding: "8px 16px", display: "flex", gap: 6, flexWrap: "wrap", borderTop: `1px solid ${T.border}` }}>
              {quickQuestions.map((q) => (
                <button key={q} onClick={() => setInput(q)} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 20, border: `1px solid ${T.blue}`, background: T.blueLight, color: T.blue, cursor: "pointer", fontFamily: T.fontBase, fontWeight: 600 }}>{q}</button>
              ))}
            </div>
          )}

          <div style={{ padding: "10px 12px", borderTop: `1px solid ${T.border}`, background: "#fff", display: "flex", gap: 8 }}>
            <input
              value={input} onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
              placeholder="ถามเกี่ยวกับงบการเงิน..."
              style={{ flex: 1, border: `1.5px solid ${T.border}`, borderRadius: 10, padding: "8px 12px", fontSize: 13, outline: "none", fontFamily: T.fontBase, transition: "border 0.2s" }}
              onFocus={(e) => e.target.style.border = `1.5px solid ${T.blue}`}
              onBlur={(e) => e.target.style.border = `1.5px solid ${T.border}`}
            />
            <button onClick={send} disabled={loading} style={{ width: 38, height: 38, borderRadius: 10, background: T.blue, border: "none", cursor: "pointer", color: "#fff", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", opacity: loading ? 0.6 : 1 }}>➤</button>
          </div>
        </div>
      )}
      <style>{`
        @keyframes chatDot { 0%,100%{transform:translateY(0);opacity:.4} 50%{transform:translateY(-4px);opacity:1} }
      `}</style>
    </>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SIDEBAR
═══════════════════════════════════════════════════════════════ */
const MENU = [
  { key: "dashboard", icon: "⊞", label: "แดชบอร์ด" },
  { key: "excel", icon: "📋", label: "จัดการไฟล์ Excel" },
  { key: "balance", icon: "⚖", label: "งบฐานะการเงิน" },
  { key: "income", icon: "₿", label: "งบกำไรขาดทุน" },
  { key: "equity", icon: "◈", label: "งบเปลี่ยนแปลงทุน" },
  { key: "notes", icon: "📝", label: "หมายเหตุประกอบงบ" },
  { key: "settings", icon: "⚙", label: "ตั้งค่า" },
];

function Sidebar({ page, setPage, collapsed, setCollapsed }) {
  return (
    <div style={{
      width: collapsed ? 62 : 228, minWidth: collapsed ? 62 : 228,
      background: T.navy, display: "flex", flexDirection: "column",
      height: "100vh", position: "sticky", top: 0,
      transition: "width 0.25s ease, min-width 0.25s ease",
      overflow: "hidden", borderRight: `1px solid ${T.navyBorder}`,
    }}>
      <div style={{ padding: collapsed ? "18px 13px" : "18px 20px", borderBottom: `1px solid ${T.navyBorder}`, display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 36, height: 36, background: T.gold, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: T.navy, fontSize: 14, flexShrink: 0, letterSpacing: -0.5 }}>OA</div>
        {!collapsed && (
          <div>
            <div style={{ color: "#fff", fontWeight: 800, fontSize: 13, whiteSpace: "nowrap", letterSpacing: -0.3 }}>Office Accounting</div>
            <div style={{ color: T.gold, fontSize: 9, fontWeight: 600, letterSpacing: 1.5, textTransform: "uppercase", marginTop: 1 }}>Financial Suite</div>
          </div>
        )}
      </div>

      <nav style={{ flex: 1, paddingTop: 10, paddingBottom: 10 }}>
        {MENU.map((m) => {
          const active = page === m.key;
          return (
            <button key={m.key} onClick={() => setPage(m.key)} title={collapsed ? m.label : ""}
              style={{
                width: "100%", padding: collapsed ? "11px 0" : "10px 18px",
                display: "flex", alignItems: "center", gap: 12, cursor: "pointer",
                background: active ? "rgba(232,168,56,0.12)" : "transparent",
                border: "none", borderLeft: active ? `3px solid ${T.gold}` : "3px solid transparent",
                color: active ? "#fff" : "rgba(255,255,255,0.45)",
                fontWeight: active ? 700 : 400, fontSize: 13,
                fontFamily: T.fontBase, transition: "all 0.15s", textAlign: "left",
                justifyContent: collapsed ? "center" : "flex-start",
              }}
              onMouseEnter={(e) => { if (!active) e.currentTarget.style.color = "rgba(255,255,255,0.75)"; }}
              onMouseLeave={(e) => { if (!active) e.currentTarget.style.color = "rgba(255,255,255,0.45)"; }}
            >
              <span style={{ fontSize: 17, flexShrink: 0 }}>{m.icon}</span>
              {!collapsed && <span style={{ whiteSpace: "nowrap" }}>{m.label}</span>}
            </button>
          );
        })}
      </nav>

      <button onClick={() => setCollapsed(!collapsed)} style={{
        padding: "12px 20px", borderTop: `1px solid ${T.navyBorder}`, background: "transparent",
        border: "none", cursor: "pointer", color: "rgba(255,255,255,0.3)", fontSize: 12,
        display: "flex", alignItems: "center", gap: 8, fontFamily: T.fontBase, width: "100%",
        justifyContent: collapsed ? "center" : "flex-start",
      }}>
        <span style={{ fontSize: 14 }}>{collapsed ? "▶" : "◀"}</span>
        {!collapsed && "ย่อเมนู"}
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SHARED COMPONENTS
═══════════════════════════════════════════════════════════════ */
function Card({ children, style = {} }) {
  return (
    <div style={{ background: T.surface, borderRadius: T.rLg, border: `1px solid ${T.border}`, boxShadow: T.shadow, ...style }}>
      {children}
    </div>
  );
}

function PageHeader({ title, subtitle, badge, actions }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 900, color: T.text, letterSpacing: -0.5 }}>{title}</h1>
          {badge && <span style={{ fontSize: 11, fontWeight: 700, background: T.blueLight, color: T.blue, padding: "2px 10px", borderRadius: 20 }}>{badge}</span>}
        </div>
        <p style={{ margin: "3px 0 0", color: T.textSub, fontSize: 13 }}>{subtitle}</p>
      </div>
      <div style={{ display: "flex", gap: 8 }}>{actions}</div>
    </div>
  );
}

function Btn({ children, variant = "default", onClick, disabled, style = {} }) {
  const styles = {
    default: { bg: T.surface, color: T.text, border: `1px solid ${T.border}` },
    primary: { bg: T.blue, color: "#fff", border: "none" },
    ghost: { bg: "transparent", color: T.blue, border: `1px solid ${T.blue}` },
  };
  const s = styles[variant];
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: "8px 18px", borderRadius: T.r, fontSize: 13, cursor: disabled ? "not-allowed" : "pointer",
      border: s.border, fontFamily: T.fontBase, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6,
      background: s.bg, color: s.color, opacity: disabled ? 0.6 : 1, transition: "all 0.15s",
      boxShadow: variant === "primary" ? "0 2px 8px rgba(37,99,235,0.3)" : "none",
      ...style,
    }}
      onMouseEnter={(e) => { if (!disabled && variant === "primary") e.currentTarget.style.background = "#1d4ed8"; }}
      onMouseLeave={(e) => { if (!disabled && variant === "primary") e.currentTarget.style.background = T.blue; }}
    >
      {children}
    </button>
  );
}

function FileSelector({ label, value, onChange, files, accent }) {
  return (
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 11, color: T.textSub, marginBottom: 5, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>{label}</div>
      <select value={value} onChange={(e) => onChange(e.target.value)} style={{
        width: "100%", border: `1.5px solid ${accent && value ? T.blue : T.border}`, borderRadius: T.r,
        padding: "8px 12px", fontSize: 13, color: T.text, background: accent && value ? T.blueLight : "#fff",
        cursor: "pointer", outline: "none", fontFamily: T.fontBase, transition: "border 0.2s",
      }}>
        <option value="">— เลือกไฟล์ —</option>
        {files.map((f) => <option key={f.id} value={f.name}>{f.name} ({f.year})</option>)}
      </select>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TABLE HELPERS
═══════════════════════════════════════════════════════════════ */
function Th({ children, right }) {
  return (
    <th style={{
      padding: "9px 14px", background: T.bg, color: T.textSub, fontWeight: 700, fontSize: 11,
      textAlign: right ? "right" : "left", borderBottom: `1.5px solid ${T.border}`,
      whiteSpace: "nowrap", letterSpacing: 0.3,
    }}>{children}</th>
  );
}

function Td({ children, right, bold, mono, muted, color, rowIdx }) {
  return (
    <td style={{
      padding: "9px 14px", fontSize: 13, textAlign: right ? "right" : "left",
      fontWeight: bold ? 700 : 400, fontFamily: mono ? T.fontMono : T.fontBase,
      color: muted ? T.textMuted : color || T.text,
      borderBottom: `1px solid ${T.border}`,
      background: rowIdx != null ? (rowIdx % 2 === 0 ? "#fff" : "#fafbfc") : undefined,
    }}>{children}</td>
  );
}

/* ═══════════════════════════════════════════════════════════════
   FINANCIAL TABLE SECTION
═══════════════════════════════════════════════════════════════ */
function FSSection({ title, accentColor, items, subtotalLabel, showPrev, onDetail }) {
  const sumCur = items.reduce((s, a) => s + a.cur, 0);
  const sumPrev = items.reduce((s, a) => s + a.prev, 0);
  return (
    <>
      <tr>
        <td colSpan={showPrev ? 4 : 2} style={{
          padding: "10px 14px 5px", fontWeight: 800, fontSize: 12,
          color: accentColor, background: accentColor + "12",
          letterSpacing: 0.5, textTransform: "uppercase",
        }}>{title}</td>
      </tr>
      {items.map((row, i) => (
        <tr key={i} onClick={() => onDetail && DETAIL[row.name] && onDetail(row)}
          style={{ cursor: DETAIL[row.name] ? "pointer" : "default", transition: "background 0.1s" }}
          onMouseEnter={(e) => { if (DETAIL[row.name]) e.currentTarget.style.background = T.blueLight; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = ""; }}
        >
          <td style={{ padding: "8px 14px 8px 28px", fontSize: 13, color: T.text, borderBottom: `1px solid ${T.border}` }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
              {row.name}
              {DETAIL[row.name] && <span style={{ fontSize: 9, color: T.blue, background: T.blueLight, padding: "1px 6px", borderRadius: 10, fontWeight: 700 }}>ดูรายละเอียด</span>}
            </span>
          </td>
          <td style={{ padding: "8px 14px", textAlign: "right", fontSize: 13, fontFamily: T.fontMono, color: T.text, borderBottom: `1px solid ${T.border}` }}>{fmt(row.cur)}</td>
          {showPrev && <td style={{ padding: "8px 14px", textAlign: "right", fontSize: 13, fontFamily: T.fontMono, color: T.textSub, borderBottom: `1px solid ${T.border}` }}>{fmt(row.prev)}</td>}
          {showPrev && <td style={{ padding: "8px 14px", textAlign: "right", borderBottom: `1px solid ${T.border}` }}><PctBadge cur={row.cur} prev={row.prev} /></td>}
        </tr>
      ))}
      {subtotalLabel && (
        <tr style={{ background: accentColor + "08" }}>
          <td style={{ padding: "9px 14px 9px 28px", fontWeight: 700, fontSize: 13, color: accentColor, borderTop: `1.5px solid ${accentColor + "40"}` }}>{subtotalLabel}</td>
          <td style={{ padding: "9px 14px", textAlign: "right", fontWeight: 700, fontSize: 13, fontFamily: T.fontMono, color: accentColor, borderTop: `1.5px solid ${accentColor + "40"}` }}>{fmt(sumCur)}</td>
          {showPrev && <td style={{ padding: "9px 14px", textAlign: "right", fontWeight: 700, fontSize: 13, fontFamily: T.fontMono, color: T.textSub, borderTop: `1.5px solid ${accentColor + "40"}` }}>{fmt(sumPrev)}</td>}
          {showPrev && <td style={{ padding: "9px 14px", textAlign: "right", borderTop: `1.5px solid ${accentColor + "40"}` }}><PctBadge cur={sumCur} prev={sumPrev} /></td>}
        </tr>
      )}
    </>
  );
}

function GrandTotal({ label, cur, prev, showPrev, color }) {
  return (
    <tr style={{ background: color + "15" }}>
      <td style={{ padding: "11px 14px", fontWeight: 800, fontSize: 14, color, borderTop: `2px solid ${color}` }}>{label}</td>
      <td style={{ padding: "11px 14px", textAlign: "right", fontWeight: 800, fontSize: 14, fontFamily: T.fontMono, color, borderTop: `2px solid ${color}` }}>{fmt(cur)}</td>
      {showPrev && <td style={{ padding: "11px 14px", textAlign: "right", fontWeight: 800, fontFamily: T.fontMono, color: T.textSub, borderTop: `2px solid ${color}` }}>{fmt(prev)}</td>}
      {showPrev && <td style={{ padding: "11px 14px", textAlign: "right", borderTop: `2px solid ${color}` }}><PctBadge cur={cur} prev={prev} /></td>}
    </tr>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE: DASHBOARD
═══════════════════════════════════════════════════════════════ */
function Dashboard({ setPage, files }) {
  const totalRevenue = 376493608.71;
  const totalAssets = BS.currentAssets.reduce((s, a) => s + a.cur, 0) + BS.nonCurrentAssets.reduce((s, a) => s + a.cur, 0);
  const netProfit = 26708155.79;
  const grossMargin = ((totalRevenue - 133605684.18) / totalRevenue * 100).toFixed(1);

  const kpis = [
    { label: "รายได้รวม", value: "376.5 ล้าน", sub: "+22.7% จากปีก่อน", color: T.blue, bg: T.blueLight, icon: "💰" },
    { label: "สินทรัพย์รวม", value: `${(totalAssets / 1e6).toFixed(1)} ล้าน`, sub: "ปีปัจจุบัน 2567", color: T.green, bg: T.greenLight, icon: "🏦" },
    { label: "กำไรสุทธิ", value: "26.7 ล้าน", sub: `อัตรากำไร ${grossMargin}%`, color: T.amber, bg: T.amberLight, icon: "📈" },
    { label: "ไฟล์งบทดลอง", value: `${files.length} ไฟล์`, sub: "พร้อมใช้งาน", color: T.purple, bg: T.purpleLight, icon: "📋" },
  ];

  const quickNav = [
    { key: "balance", icon: "⚖", label: "งบฐานะการเงิน", sub: "Balance Sheet", color: "#dbeafe" },
    { key: "income", icon: "₿", label: "งบกำไรขาดทุน", sub: "Income Statement", color: "#d1fae5" },
    { key: "equity", icon: "◈", label: "งบเปลี่ยนแปลงทุน", sub: "Changes in Equity", color: "#fef3c7" },
    { key: "notes", icon: "📝", label: "หมายเหตุประกอบงบ", sub: "Notes to FS", color: "#fce7f3" },
  ];

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="แดชบอร์ด" subtitle="ภาพรวมระบบบัญชี Office Accounting" badge="ปีบัญชี 2567" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 16, marginBottom: 28 }}>
        {kpis.map((k, i) => (
          <Card key={i} style={{ padding: "18px 20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
              <div style={{ width: 42, height: 42, background: k.bg, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>{k.icon}</div>
              <span style={{ fontSize: 10, color: k.color, background: k.bg, padding: "3px 8px", borderRadius: 20, fontWeight: 700 }}>ปี 2567</span>
            </div>
            <div style={{ fontSize: 22, fontWeight: 900, color: T.text, fontFamily: T.fontMono, letterSpacing: -0.5 }}>{k.value}</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: T.text, marginTop: 2 }}>{k.label}</div>
            <div style={{ fontSize: 11, color: k.color, marginTop: 4, fontWeight: 600 }}>{k.sub}</div>
          </Card>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 20, marginBottom: 28 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: T.text, marginBottom: 14 }}>เมนูหลัก</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {quickNav.map((m) => (
              <Card key={m.key} style={{ padding: "18px 20px", cursor: "pointer", transition: "transform 0.15s, box-shadow 0.15s" }}
                onClick={() => setPage(m.key)}
                onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = T.shadowMd; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = T.shadow; }}
              >
                <div style={{ width: 46, height: 46, background: m.color, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, marginBottom: 12 }}>{m.icon}</div>
                <div style={{ fontWeight: 700, fontSize: 13, color: T.text, marginBottom: 2 }}>{m.label}</div>
                <div style={{ fontSize: 11, color: T.textMuted }}>{m.sub}</div>
              </Card>
            ))}
          </div>
        </div>

        <Card style={{ padding: "20px 22px" }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: T.text, marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 18 }}>📌</span> วิธีใช้งาน
          </div>
          {[
            "อัปโหลดไฟล์งบทดลอง .xlsx ที่หน้า Excel",
            "ระบบแมปรหัสบัญชีอัตโนมัติ",
            "เลือกไฟล์เพื่อดูงบการเงินแต่ละหน้า",
            "เปรียบเทียบ 2 ปีโดยเลือกไฟล์ปีก่อน",
            "ส่งออก PDF ได้จากทุกหน้างบ",
          ].map((t, i) => (
            <div key={i} style={{ display: "flex", gap: 10, marginBottom: 10, alignItems: "flex-start" }}>
              <div style={{ width: 22, height: 22, background: T.navy, color: T.gold, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, flexShrink: 0 }}>{i + 1}</div>
              <div style={{ fontSize: 12, color: T.textSub, lineHeight: 1.6 }}>{t}</div>
            </div>
          ))}
        </Card>
      </div>

      <Card>
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: T.text }}>ไฟล์ล่าสุด</div>
          <Btn onClick={() => setPage("excel")} style={{ fontSize: 12, padding: "5px 14px" }}>ดูทั้งหมด →</Btn>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <Th>ชื่อไฟล์</Th><Th>Sheet</Th><Th right>รายการ</Th><Th right>ปีบัญชี</Th><Th right>วันที่อัปโหลด</Th>
            </tr>
          </thead>
          <tbody>
            {files.map((f, i) => (
              <tr key={f.id}>
                <Td rowIdx={i}><span style={{ color: T.blue, fontWeight: 700 }}>📄 {f.name}</span></Td>
                <Td rowIdx={i}>{f.sheet}</Td>
                <Td right mono rowIdx={i}>{f.count} รายการ</Td>
                <Td right rowIdx={i}><span style={{ background: T.goldLight, color: T.amber, padding: "2px 10px", borderRadius: 20, fontWeight: 700, fontSize: 11 }}>ปี {f.year}</span></Td>
                <Td right muted rowIdx={i}>{f.date}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE: EXCEL FILES
═══════════════════════════════════════════════════════════════ */
function ExcelPage({ files, setFiles }) {
  const [viewing, setViewing] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const handleFile = (file) => {
    if (!file) return;
    const now = new Date();
    const dateStr = `${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear() + 543}`;
    const yearMatch = file.name.match(/\d{4}/);
    const year = yearMatch ? yearMatch[0] : "256x";
    const size = file.size ? `${Math.round(file.size / 1024)} KB` : "—";
    setFiles((prev) => [...prev, { id: Date.now(), name: file.name, sheet: "Input", count: Math.floor(Math.random() * 20) + 30, date: dateStr, year, size }]);
  };

  const sampleData = [
    ["1101", "เงินสด", "41,273.43", "0.00"],
    ["1102", "เงินฝากกระแสรายวัน", "86,396.97", "0.00"],
    ["1103", "เงินฝากออมทรัพย์", "89,739,002.77", "0.00"],
    ["1201", "ลูกหนี้การค้า", "109,441,112.61", "0.00"],
    ["1301", "สินค้าคงเหลือ", "82,065,721.48", "0.00"],
    ["4101", "รายได้จากการขาย", "0.00", "376,493,608.71"],
    ["5101", "ต้นทุนขาย", "133,605,684.18", "0.00"],
  ];

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="จัดการไฟล์ Excel" subtitle="อัปโหลดและจัดการไฟล์งบทดลอง (Trial Balance)"
        actions={<>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={(e) => { handleFile(e.target.files[0]); e.target.value = ""; }} style={{ display: "none" }} />
          <Btn variant="primary" onClick={() => fileRef.current?.click()}>⬆ อัปโหลดไฟล์</Btn>
        </>}
      />

      <div onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
        style={{
          border: `2px dashed ${dragOver ? T.blue : T.border}`, borderRadius: T.rLg,
          padding: "28px", textAlign: "center", marginBottom: 24,
          background: dragOver ? T.blueLight : "#fafbfc", transition: "all 0.2s", cursor: "pointer",
        }}
        onClick={() => fileRef.current?.click()}
      >
        <div style={{ fontSize: 36, marginBottom: 8 }}>📁</div>
        <div style={{ fontWeight: 700, fontSize: 14, color: T.text, marginBottom: 4 }}>ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือก</div>
        <div style={{ fontSize: 12, color: T.textMuted }}>รองรับ .xlsx, .xls (งบทดลอง Trial Balance)</div>
      </div>

      <Card>
        <div style={{ padding: "16px 20px", borderBottom: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: T.text }}>รายการไฟล์ทั้งหมด ({files.length})</div>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr><Th>#</Th><Th>ชื่อไฟล์</Th><Th>Sheet</Th><Th right>รายการ</Th><Th right>ขนาด</Th><Th right>วันที่</Th><Th>จัดการ</Th></tr>
          </thead>
          <tbody>
            {files.length === 0 && (
              <tr><td colSpan={7} style={{ textAlign: "center", padding: "48px 0", color: T.textMuted }}>ยังไม่มีไฟล์ — อัปโหลดไฟล์ .xlsx เพื่อเริ่มต้น</td></tr>
            )}
            {files.map((f, i) => (
              <tr key={f.id}>
                <Td rowIdx={i} muted>{i + 1}</Td>
                <Td rowIdx={i}><span style={{ color: T.blue, fontWeight: 700 }}>📄 {f.name}</span></Td>
                <Td rowIdx={i}>{f.sheet}</Td>
                <Td right mono rowIdx={i}><span style={{ background: T.blueLight, color: T.blue, padding: "2px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{f.count}</span></Td>
                <Td right muted mono rowIdx={i}>{f.size || "—"}</Td>
                <Td right muted rowIdx={i}>{f.date}</Td>
                <Td rowIdx={i}>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button onClick={() => setViewing(f)} style={{ background: T.blueLight, border: "none", color: T.blue, padding: "5px 12px", borderRadius: 8, cursor: "pointer", fontSize: 12, fontWeight: 600 }}>👁 ดู</button>
                    <button onClick={() => setFiles((p) => p.filter((x) => x.id !== f.id))} style={{ background: T.redLight, border: "none", color: T.red, padding: "5px 10px", borderRadius: 8, cursor: "pointer", fontSize: 12 }}>🗑</button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {viewing && (
        <div onClick={() => setViewing(null)} style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.6)", backdropFilter: "blur(8px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }}>
          <div onClick={(e) => e.stopPropagation()} style={{ background: T.surface, borderRadius: T.rXl, width: 680, maxHeight: "80vh", overflow: "hidden", display: "flex", flexDirection: "column", boxShadow: T.shadowLg }}>
            <div style={{ padding: "20px 24px", borderBottom: `1px solid ${T.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 16, color: T.text }}>📄 {viewing.name}</div>
                <div style={{ color: T.textSub, fontSize: 12, marginTop: 2 }}>Sheet: {viewing.sheet} · {viewing.count} รายการ · ปี {viewing.year}</div>
              </div>
              <button onClick={() => setViewing(null)} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: T.textMuted }}>✕</button>
            </div>
            <div style={{ overflowY: "auto", flex: 1 }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead><tr><Th>รหัสบัญชี</Th><Th>ชื่อบัญชี</Th><Th right>เดบิต (บาท)</Th><Th right>เครดิต (บาท)</Th></tr></thead>
                <tbody>
                  {sampleData.map((row, i) => (
                    <tr key={i}>
                      <Td mono color={T.blue} rowIdx={i}>{row[0]}</Td>
                      <Td rowIdx={i}>{row[1]}</Td>
                      <Td right mono rowIdx={i}>{row[2]}</Td>
                      <Td right mono muted={row[3] === "0.00"} rowIdx={i}>{row[3]}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ padding: "10px 20px", borderTop: `1px solid ${T.border}`, background: T.bg, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: T.textMuted }}>แสดง {sampleData.length} รายการจาก {viewing.count} รายการ (ตัวอย่าง)</span>
              <Btn onClick={() => setViewing(null)}>ปิด</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE: BALANCE SHEET
═══════════════════════════════════════════════════════════════ */
function BalancePage({ files }) {
  const [curFile, setCurFile] = useState(files[0]?.name || "");
  const [prevFile, setPrevFile] = useState("");
  const [detailItem, setDetailItem] = useState(null);
  const showPrev = !!prevFile && prevFile !== curFile;

  const sum = (arr) => arr.reduce((s, a) => s + a.cur, 0);
  const sumP = (arr) => arr.reduce((s, a) => s + a.prev, 0);
  const tCA = sum(BS.currentAssets), tNCA = sum(BS.nonCurrentAssets), tA = tCA + tNCA;
  const tCL = sum(BS.currentLiabilities), tNCL = sum(BS.nonCurrentLiabilities), tL = tCL + tNCL;
  const tE = sum(BS.equity);

  const colHeader = (
    <tr>
      <Th>รายการ</Th>
      <Th right>ปี 2567 (บาท)</Th>
      {showPrev && <Th right>ปี 2566 (บาท)</Th>}
      {showPrev && <Th right>เปลี่ยนแปลง</Th>}
    </tr>
  );

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="งบแสดงฐานะการเงิน" subtitle="Balance Sheet — ณ วันที่ 31 ธันวาคม 2567"
        actions={<Btn>📄 ส่งออก PDF</Btn>}
      />
      <div style={{ display: "flex", gap: 14, marginBottom: 24 }}>
        <FileSelector label="ปีปัจจุบัน" value={curFile} onChange={setCurFile} files={files} />
        <FileSelector label="ปีเปรียบเทียบ (เปิด 2 ปี)" value={prevFile} onChange={setPrevFile} files={files} accent />
      </div>

      {!curFile ? (
        <Card style={{ padding: "60px", textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>⚖</div>
          <div style={{ fontWeight: 700, color: T.textSub, fontSize: 15 }}>กรุณาเลือกไฟล์งบทดลองก่อน</div>
        </Card>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <Card>
            <div style={{ padding: "14px 20px", borderBottom: `1px solid ${T.border}`, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 18 }}>🏦</span>
              <span style={{ fontWeight: 800, fontSize: 14, color: T.text }}>สินทรัพย์</span>
              <span style={{ marginLeft: "auto", fontFamily: T.fontMono, fontWeight: 800, fontSize: 14, color: T.blue }}>{fmt(tA)}</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>{colHeader}</thead>
              <tbody>
                <FSSection title="สินทรัพย์หมุนเวียน" accentColor={T.blue} items={BS.currentAssets} subtotalLabel="รวมสินทรัพย์หมุนเวียน" showPrev={showPrev} onDetail={setDetailItem} />
                <FSSection title="สินทรัพย์ไม่หมุนเวียน" accentColor="#0284c7" items={BS.nonCurrentAssets} subtotalLabel="รวมสินทรัพย์ไม่หมุนเวียน" showPrev={showPrev} onDetail={setDetailItem} />
                <GrandTotal label="รวมสินทรัพย์" cur={tA} prev={sumP(BS.currentAssets) + sumP(BS.nonCurrentAssets)} showPrev={showPrev} color={T.blue} />
              </tbody>
            </table>
          </Card>

          <Card>
            <div style={{ padding: "14px 20px", borderBottom: `1px solid ${T.border}`, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 18 }}>⚖</span>
              <span style={{ fontWeight: 800, fontSize: 14, color: T.text }}>หนี้สินและส่วนของผู้ถือหุ้น</span>
              <span style={{ marginLeft: "auto", fontFamily: T.fontMono, fontWeight: 800, fontSize: 14, color: T.red }}>{fmt(tL + tE)}</span>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>{colHeader}</thead>
              <tbody>
                <FSSection title="หนี้สินหมุนเวียน" accentColor={T.red} items={BS.currentLiabilities} subtotalLabel="รวมหนี้สินหมุนเวียน" showPrev={showPrev} onDetail={setDetailItem} />
                <FSSection title="หนี้สินไม่หมุนเวียน" accentColor="#be123c" items={BS.nonCurrentLiabilities} subtotalLabel="รวมหนี้สินไม่หมุนเวียน" showPrev={showPrev} onDetail={setDetailItem} />
                <GrandTotal label="รวมหนี้สิน" cur={tL} prev={sumP(BS.currentLiabilities) + sumP(BS.nonCurrentLiabilities)} showPrev={showPrev} color={T.red} />
                <tr><td colSpan={showPrev ? 4 : 2} style={{ height: 6 }} /></tr>
                <FSSection title="ส่วนของผู้ถือหุ้น" accentColor={T.green} items={BS.equity} subtotalLabel="รวมส่วนของผู้ถือหุ้น" showPrev={showPrev} onDetail={setDetailItem} />
                <GrandTotal label="รวมหนี้สินและส่วนของผู้ถือหุ้น" cur={tL + tE} prev={sumP(BS.currentLiabilities) + sumP(BS.nonCurrentLiabilities) + sumP(BS.equity)} showPrev={showPrev} color={T.green} />
              </tbody>
            </table>
          </Card>
        </div>
      )}

      <DetailModal item={detailItem} onClose={() => setDetailItem(null)} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE: INCOME STATEMENT
═══════════════════════════════════════════════════════════════ */
function IncomePage({ files }) {
  const [curFile, setCurFile] = useState(files[0]?.name || "");
  const [prevFile, setPrevFile] = useState(files[1]?.name || "");
  const [detailItem, setDetailItem] = useState(null);
  const showPrev = !!prevFile && prevFile !== curFile;

  const sum = (arr) => arr.reduce((s, a) => s + a.cur, 0);
  const sumP = (arr) => arr.reduce((s, a) => s + a.prev, 0);
  const tRev = sum(IS.revenue), tCOGS = sum(IS.cogs), gp = tRev - tCOGS;
  const tOpex = sum(IS.opex), netOther = IS.other[0].cur - IS.other[1].cur;
  const netProfit = gp - tOpex + netOther;
  const gpMargin = (gp / tRev * 100).toFixed(1);
  const npMargin = (netProfit / tRev * 100).toFixed(1);

  const colHeader = (
    <tr>
      <Th>รายการ</Th>
      <Th right>ปี 2567 (บาท)</Th>
      {showPrev && <Th right>ปี 2566 (บาท)</Th>}
      {showPrev && <Th right>เปลี่ยนแปลง</Th>}
    </tr>
  );

  const SumRow = ({ label, cur, prev, color }) => (
    <tr style={{ background: color + "12" }}>
      <td style={{ padding: "9px 14px", fontWeight: 800, fontSize: 13, color, borderTop: `1.5px solid ${color + "40"}`, borderBottom: `1px solid ${T.border}` }}>{label}</td>
      <td style={{ padding: "9px 14px", textAlign: "right", fontWeight: 800, fontSize: 13, fontFamily: T.fontMono, color, borderTop: `1.5px solid ${color + "40"}`, borderBottom: `1px solid ${T.border}` }}>{fmt(cur)}</td>
      {showPrev && <td style={{ padding: "9px 14px", textAlign: "right", fontWeight: 800, fontFamily: T.fontMono, color: T.textSub, borderTop: `1.5px solid ${color + "40"}`, borderBottom: `1px solid ${T.border}` }}>{fmt(prev)}</td>}
      {showPrev && <td style={{ padding: "9px 14px", textAlign: "right", borderTop: `1.5px solid ${color + "40"}`, borderBottom: `1px solid ${T.border}` }}><PctBadge cur={cur} prev={prev} /></td>}
    </tr>
  );

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="งบกำไรขาดทุน" subtitle="Income Statement — สำหรับปีสิ้นสุด 31 ธันวาคม 2567"
        actions={<Btn>📄 ส่งออก PDF</Btn>}
      />
      <div style={{ display: "flex", gap: 14, marginBottom: 24 }}>
        <FileSelector label="ปีปัจจุบัน" value={curFile} onChange={setCurFile} files={files} />
        <FileSelector label="ปีเปรียบเทียบ" value={prevFile} onChange={setPrevFile} files={files} accent />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16, marginBottom: 24 }}>
        {[
          { label: "รายได้รวม", val: fmt(tRev), color: T.green, bg: T.greenLight },
          { label: "กำไรขั้นต้น", val: fmt(gp), sub: `GP Margin ${gpMargin}%`, color: T.blue, bg: T.blueLight },
          { label: "กำไรสุทธิ", val: fmt(netProfit), sub: `NP Margin ${npMargin}%`, color: netProfit >= 0 ? T.green : T.red, bg: netProfit >= 0 ? T.greenLight : T.redLight },
        ].map((k, i) => (
          <Card key={i} style={{ padding: "16px 20px" }}>
            <div style={{ fontSize: 11, color: T.textSub, fontWeight: 700, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>{k.label}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: k.color, fontFamily: T.fontMono }}>{k.val}</div>
            {k.sub && <div style={{ fontSize: 11, color: k.color, background: k.bg, padding: "2px 8px", borderRadius: 20, display: "inline-block", marginTop: 6, fontWeight: 700 }}>{k.sub}</div>}
          </Card>
        ))}
      </div>

      <Card>
        <div style={{ padding: "14px 20px", borderBottom: `1px solid ${T.border}` }}>
          <span style={{ fontWeight: 800, fontSize: 14, color: T.text }}>💲 งบกำไรขาดทุนเบ็ดเสร็จ</span>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>{colHeader}</thead>
          <tbody>
            <FSSection title="รายได้" accentColor={T.green} items={IS.revenue} showPrev={showPrev} onDetail={setDetailItem} />
            <SumRow label="รวมรายได้" cur={tRev} prev={sumP(IS.revenue)} color={T.green} />
            <FSSection title="ต้นทุนขาย" accentColor={T.amber} items={IS.cogs} showPrev={showPrev} onDetail={setDetailItem} />
            <SumRow label="กำไรขั้นต้น" cur={gp} prev={sumP(IS.revenue) - sumP(IS.cogs)} color={T.blue} />
            <FSSection title="ค่าใช้จ่ายในการดำเนินงาน" accentColor={T.red} items={IS.opex} showPrev={showPrev} onDetail={setDetailItem} />
            <SumRow label="กำไรก่อนดอกเบี้ยและภาษี" cur={gp - tOpex} prev={sumP(IS.revenue) - sumP(IS.cogs) - sumP(IS.opex)} color={T.purple} />
            <FSSection title="รายได้/ค่าใช้จ่ายอื่น" accentColor="#6d28d9" items={IS.other} showPrev={showPrev} onDetail={setDetailItem} />
            <GrandTotal label="กำไร(ขาดทุน)สุทธิ" cur={netProfit} prev={sumP(IS.revenue) - sumP(IS.cogs) - sumP(IS.opex) + IS.other[0].prev - IS.other[1].prev} showPrev={showPrev} color={netProfit >= 0 ? T.green : T.red} />
          </tbody>
        </table>
      </Card>
      <DetailModal item={detailItem} onClose={() => setDetailItem(null)} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE: EQUITY CHANGES
═══════════════════════════════════════════════════════════════ */
function EquityPage({ files }) {
  const [curFile, setCurFile] = useState(files[0]?.name || "");
  const { opening, netProfit, dividends, capitalIncrease } = EQUITY_DATA;
  const openTotal = opening.paid + opening.retained;
  const closePaid = opening.paid + capitalIncrease;
  const closeRetained = opening.retained + netProfit - dividends;
  const closeTotal = closePaid + closeRetained;

  const rows = [
    { label: "ยอดคงเหลือ ณ ต้นงวด (1 ม.ค. 2567)", paid: opening.paid, retained: opening.retained, total: openTotal, type: "open" },
    { label: "กำไร(ขาดทุน)สุทธิสำหรับงวด", paid: null, retained: netProfit, total: netProfit, type: "normal" },
    { label: "รายการเพิ่มทุน", paid: capitalIncrease, retained: null, total: capitalIncrease, type: "normal" },
    { label: "เงินปันผลจ่าย", paid: null, retained: dividends ? -dividends : null, total: dividends ? -dividends : null, type: "normal" },
    { label: "ยอดคงเหลือ ณ สิ้นงวด (31 ธ.ค. 2567)", paid: closePaid, retained: closeRetained, total: closeTotal, type: "close" },
  ];

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="งบแสดงการเปลี่ยนแปลงส่วนของผู้ถือหุ้น" subtitle="Statement of Changes in Equity — สำหรับปีสิ้นสุด 31 ธันวาคม 2567"
        actions={<Btn>📄 ส่งออก PDF</Btn>}
      />
      <div style={{ display: "flex", gap: 14, marginBottom: 24 }}>
        <FileSelector label="ปีปัจจุบัน" value={curFile} onChange={setCurFile} files={files} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 16, marginBottom: 24 }}>
        {[
          { label: "ส่วนของผู้ถือหุ้น (เปิดงวด)", val: fmt(openTotal), color: T.textSub },
          { label: "กำไรสุทธิงวดนี้", val: fmt(netProfit), color: T.green },
          { label: "ส่วนของผู้ถือหุ้น (ปิดงวด)", val: fmt(closeTotal), color: T.blue },
        ].map((k, i) => (
          <Card key={i} style={{ padding: "16px 20px" }}>
            <div style={{ fontSize: 11, color: T.textSub, fontWeight: 700, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>{k.label}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: k.color, fontFamily: T.fontMono }}>{k.val}</div>
          </Card>
        ))}
      </div>

      <Card>
        <div style={{ padding: "14px 20px", borderBottom: `1px solid ${T.border}` }}>
          <span style={{ fontWeight: 800, fontSize: 14, color: T.text }}>◈ งบเปลี่ยนแปลงส่วนของผู้ถือหุ้น</span>
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <Th>รายการ</Th>
              <Th right>ทุนที่ออกและชำระแล้ว</Th>
              <Th right>กำไร(ขาดทุน)สะสม</Th>
              <Th right>รวมส่วนของผู้ถือหุ้น</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const isClose = r.type === "close";
              const isOpen = r.type === "open";
              return (
                <tr key={i} style={{ background: isClose ? T.navy : isOpen ? T.bg : "#fff" }}>
                  {(["label", "paid", "retained", "total"]).map((k, j) => (
                    <td key={j} style={{
                      padding: "11px 14px", fontSize: 13, textAlign: j === 0 ? "left" : "right",
                      fontWeight: isClose || isOpen ? 700 : 400,
                      fontFamily: j > 0 ? T.fontMono : T.fontBase,
                      color: isClose ? "#fff" : T.text,
                      borderBottom: `1px solid ${isClose ? "rgba(255,255,255,0.1)" : T.border}`,
                      borderTop: isClose ? `2px solid ${T.blue}` : "none",
                    }}>
                      {k === "label" ? r[k] : r[k] == null ? <span style={{ color: T.textMuted }}>–</span> : fmt(r[k])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE: NOTES TO FINANCIAL STATEMENTS
═══════════════════════════════════════════════════════════════ */
function NotesPage({ files }) {
  const [curFile, setCurFile] = useState(files[0]?.name || "");
  const [prevFile, setPrevFile] = useState(files[1]?.name || "");
  const [selected, setSelected] = useState(new Set(NOTES_DATA.map((g) => g.id)));
  const [expanded, setExpanded] = useState(new Set([1]));
  const [generating, setGenerating] = useState(false);
  const [aiText, setAiText] = useState(null);

  const toggleSel = (id) => setSelected((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const toggleExp = (id) => setExpanded((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const visible = NOTES_DATA.filter((g) => selected.has(g.id));

  const generateAI = async () => {
    setGenerating(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: "คุณเป็นผู้เชี่ยวชาญด้านบัญชีและการเงิน เขียนหมายเหตุประกอบงบการเงินภาษาไทยแบบมืออาชีพตามมาตรฐาน TFRS สั้น กระชับ ได้ใจความ",
          messages: [{
            role: "user",
            content: `เขียนนโยบายบัญชีและคำอธิบายสำหรับหมายเหตุประกอบงบการเงินของแต่ละหมวดต่อไปนี้ (อธิบายหมวดละ 2-3 ประโยค): ${visible.map((g) => g.name).join(", ")}`,
          }],
        }),
      });
      const data = await res.json();
      setAiText(data.content?.find((c) => c.type === "text")?.text || "");
    } catch { setAiText("ขออภัย ไม่สามารถสร้างได้ในขณะนี้"); }
    setGenerating(false);
  };

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="หมายเหตุประกอบงบการเงิน" subtitle="Notes to Financial Statements — ปีบัญชี 2567"
        actions={<><Btn>📄 Word</Btn><Btn>📊 Excel</Btn></>}
      />
      <div style={{ display: "flex", gap: 14, marginBottom: 24 }}>
        <FileSelector label="ปีปัจจุบัน" value={curFile} onChange={setCurFile} files={files} />
        <FileSelector label="ปีเปรียบเทียบ" value={prevFile} onChange={setPrevFile} files={files} accent />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: 20 }}>
        <Card style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", maxHeight: "calc(100vh - 260px)" }}>
          <div style={{ padding: "14px 16px", borderBottom: `1px solid ${T.border}`, background: T.bg }}>
            <div style={{ fontWeight: 800, fontSize: 13, color: T.text, marginBottom: 8 }}>เลือกหมวดบัญชี</div>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={() => setSelected(new Set(NOTES_DATA.map((g) => g.id)))} style={{ fontSize: 11, color: T.blue, background: "none", border: "none", cursor: "pointer", fontWeight: 700, fontFamily: T.fontBase }}>เลือกทั้งหมด</button>
              <button onClick={() => setSelected(new Set())} style={{ fontSize: 11, color: T.textMuted, background: "none", border: "none", cursor: "pointer", fontFamily: T.fontBase }}>ยกเลิก</button>
            </div>
          </div>
          <div style={{ overflowY: "auto", padding: "10px 12px", flex: 1 }}>
            {NOTES_DATA.map((g) => {
              const isSel = selected.has(g.id);
              const isExp = expanded.has(g.id);
              const noteNum = visible.findIndex((v) => v.id === g.id) + 1;
              return (
                <div key={g.id} style={{ marginBottom: 8, borderRadius: T.r, border: `1.5px solid ${isSel ? T.gold : T.border}`, overflow: "hidden", transition: "border 0.15s" }}>
                  <div style={{ background: isSel ? T.goldLight : T.bg, padding: "10px 12px", display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                    <div onClick={() => toggleSel(g.id)} style={{ width: 18, height: 18, borderRadius: 5, background: isSel ? T.blue : "#fff", border: `2px solid ${isSel ? T.blue : T.border}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, color: "#fff", fontSize: 10, fontWeight: 700, transition: "all 0.15s" }}>{isSel ? "✓" : ""}</div>
                    <div style={{ flex: 1 }} onClick={() => toggleExp(g.id)}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: T.text }}>{isSel ? `${noteNum}. ` : ""}{g.name}</div>
                      <div style={{ fontSize: 10, color: T.textMuted, marginTop: 2, fontFamily: T.fontMono }}>{fmt(g.total)} บาท</div>
                    </div>
                    <span onClick={() => toggleExp(g.id)} style={{ color: T.textMuted, fontSize: 10, display: "block", transform: isExp ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }}>▼</span>
                  </div>
                  {isExp && (
                    <div style={{ background: "#fff", borderTop: `1px solid ${T.border}`, padding: "8px 12px" }}>
                      {g.accounts.map((acc, i) => (
                        <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0", fontSize: 11, color: T.textSub }}>
                          <span>{acc.name}</span>
                          <span style={{ fontFamily: T.fontMono, color: T.text, fontWeight: 600 }}>{fmt(acc.cur)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>

        <Card style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column", maxHeight: "calc(100vh - 260px)" }}>
          <div style={{ padding: "14px 20px", borderBottom: `1px solid ${T.border}`, background: T.bg, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontWeight: 800, fontSize: 14, color: T.text }}>ตัวอย่างหมายเหตุประกอบงบการเงิน</span>
            <Btn variant="primary" onClick={generateAI} disabled={generating}>
              {generating ? "⏳ กำลังสร้าง..." : "✨ สร้างด้วย AI"}
            </Btn>
          </div>
          <div style={{ overflowY: "auto", flex: 1, padding: "20px 24px" }}>
            {aiText && (
              <div style={{ background: "linear-gradient(135deg, #eff6ff, #f0fdf4)", border: `1px solid #bfdbfe`, borderRadius: T.rLg, padding: "16px 20px", marginBottom: 24 }}>
                <div style={{ fontWeight: 800, fontSize: 13, color: T.blue, marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>🤖 คำอธิบายจาก AI</div>
                <div style={{ fontSize: 13, color: T.text, lineHeight: 1.8, whiteSpace: "pre-wrap" }}>{aiText}</div>
              </div>
            )}

            {visible.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 0", color: T.textMuted }}>กรุณาเลือกหมวดบัญชีอย่างน้อย 1 หมวด</div>
            ) : (
              visible.map((g, idx) => (
                <div key={g.id} style={{ marginBottom: 28 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: T.text, marginBottom: 10, paddingBottom: 8, borderBottom: `2px solid ${T.navy}`, display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 26, height: 26, background: T.navy, color: T.gold, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 900 }}>{idx + 1}</span>
                    {g.name}
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr><Th>รายการ</Th><Th right>ปี 2567 (บาท)</Th><Th right>ปี 2566 (บาท)</Th></tr>
                    </thead>
                    <tbody>
                      {g.accounts.map((acc, i) => (
                        <tr key={i} style={{ background: i % 2 === 0 ? "#fff" : "#fafbfc" }}>
                          <td style={{ padding: "8px 14px", fontSize: 13, borderBottom: `1px solid ${T.border}` }}>{acc.name}</td>
                          <td style={{ padding: "8px 14px", textAlign: "right", fontSize: 13, fontFamily: T.fontMono, borderBottom: `1px solid ${T.border}` }}>{fmt(acc.cur)}</td>
                          <td style={{ padding: "8px 14px", textAlign: "right", fontSize: 13, fontFamily: T.fontMono, color: T.textSub, borderBottom: `1px solid ${T.border}` }}>{fmt(acc.prev)}</td>
                        </tr>
                      ))}
                      <tr style={{ background: T.blueLight }}>
                        <td style={{ padding: "9px 14px", fontWeight: 800, color: T.blue, fontSize: 13 }}>รวม</td>
                        <td style={{ padding: "9px 14px", textAlign: "right", fontWeight: 800, color: T.blue, fontFamily: T.fontMono, fontSize: 13 }}>{fmt(g.accounts.reduce((s, a) => s + a.cur, 0))}</td>
                        <td style={{ padding: "9px 14px", textAlign: "right", fontWeight: 800, color: T.blue, fontFamily: T.fontMono, fontSize: 13 }}>{fmt(g.accounts.reduce((s, a) => s + a.prev, 0))}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE: SETTINGS
═══════════════════════════════════════════════════════════════ */
function SettingsPage() {
  const [form, setForm] = useState({
    companyName: "บริษัท ออฟฟิศ อคเคาน์ติ้ง จำกัด",
    taxId: "0105565012345",
    address: "123 ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพฯ 10110",
    fiscalYear: "มกราคม - ธันวาคม",
    currency: "THB - บาทไทย",
    numFormat: "1,234,567.89",
    dateFormat: "DD/MM/YYYY",
    language: "ภาษาไทย",
    auditorName: "",
    auditorLicense: "",
  });
  const [saved, setSaved] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const Field = ({ label, k, type = "text", options }) => (
    <div style={{ marginBottom: 16 }}>
      <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: T.textSub, marginBottom: 5, textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</label>
      {options ? (
        <select value={form[k]} onChange={(e) => set(k, e.target.value)} style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontSize: 13, color: T.text, background: "#fff", outline: "none", fontFamily: T.fontBase, cursor: "pointer" }}>
          {options.map((o) => <option key={o}>{o}</option>)}
        </select>
      ) : (
        <input value={form[k]} onChange={(e) => set(k, e.target.value)} type={type}
          style={{ width: "100%", border: `1.5px solid ${T.border}`, borderRadius: T.r, padding: "9px 12px", fontSize: 13, outline: "none", fontFamily: T.fontBase, boxSizing: "border-box", transition: "border 0.2s" }}
          onFocus={(e) => e.target.style.border = `1.5px solid ${T.blue}`}
          onBlur={(e) => e.target.style.border = `1.5px solid ${T.border}`}
        />
      )}
    </div>
  );

  return (
    <div style={{ padding: "32px 36px", flex: 1, overflowY: "auto" }}>
      <PageHeader title="ตั้งค่า" subtitle="Settings — กำหนดค่าระบบและข้อมูลบริษัท" />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
        <Card style={{ padding: "20px 24px" }}>
          <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 18, display: "flex", alignItems: "center", gap: 8 }}>🏢 ข้อมูลบริษัท</div>
          <Field label="ชื่อบริษัท" k="companyName" />
          <Field label="เลขประจำตัวผู้เสียภาษี" k="taxId" />
          <Field label="ที่อยู่" k="address" />
          <Field label="รอบปีบัญชี" k="fiscalYear" options={["มกราคม - ธันวาคม", "เมษายน - มีนาคม", "กรกฎาคม - มิถุนายน", "ตุลาคม - กันยายน"]} />
          <Field label="สกุลเงิน" k="currency" options={["THB - บาทไทย", "USD - ดอลลาร์สหรัฐ", "EUR - ยูโร"]} />
        </Card>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Card style={{ padding: "20px 24px" }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 18, display: "flex", alignItems: "center", gap: 8 }}>🔍 ข้อมูลผู้สอบบัญชี</div>
            <Field label="ชื่อผู้สอบบัญชีรับอนุญาต" k="auditorName" />
            <Field label="เลขทะเบียน CPA" k="auditorLicense" />
          </Card>

          <Card style={{ padding: "20px 24px" }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 18, display: "flex", alignItems: "center", gap: 8 }}>⚙ การแสดงผล</div>
            <Field label="รูปแบบตัวเลข" k="numFormat" options={["1,234,567.89", "1.234.567,89"]} />
            <Field label="รูปแบบวันที่" k="dateFormat" options={["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]} />
            <Field label="ภาษา" k="language" options={["ภาษาไทย", "English"]} />
          </Card>
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <Btn variant="primary" onClick={() => { setSaved(true); setTimeout(() => setSaved(false), 2500); }}>💾 บันทึกการตั้งค่า</Btn>
        {saved && (
          <span style={{ color: T.green, fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 20, height: 20, background: T.greenLight, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11 }}>✓</span>
            บันทึกสำเร็จ!
          </span>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   APP ROOT
═══════════════════════════════════════════════════════════════ */
export default function App() {
  const [page, setPage] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [files, setFiles] = useState(FILES_INIT);

  const pageProps = { files, setFiles };

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: T.fontBase, background: T.bg, overflow: "hidden" }}>
      <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet" />
      <Sidebar page={page} setPage={setPage} collapsed={collapsed} setCollapsed={setCollapsed} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ flex: 1, overflowY: "auto" }}>
          {page === "dashboard" && <Dashboard setPage={setPage} {...pageProps} />}
          {page === "excel"     && <ExcelPage {...pageProps} />}
          {page === "balance"   && <BalancePage {...pageProps} />}
          {page === "income"    && <IncomePage {...pageProps} />}
          {page === "equity"    && <EquityPage {...pageProps} />}
          {page === "notes"     && <NotesPage {...pageProps} />}
          {page === "settings"  && <SettingsPage />}
        </div>
      </div>
      <AIChatPanel open={chatOpen} setOpen={setChatOpen} />
    </div>
  );
}
