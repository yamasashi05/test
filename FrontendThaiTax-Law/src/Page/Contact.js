// ContactPage.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";

/* ========= THEME ========= */
const THEME = {
  fontFamily:
    "'Prompt', system-ui, -apple-system, Segoe UI, Roboto, 'Helvetica Neue', Arial, 'Noto Sans Thai', sans-serif",
  pageBg: "#0b1220",
  textOnDark: "rgba(255,255,255,.92)",
  glass: "rgba(255,255,255,.08)",
  glassStroke: "rgba(255,255,255,.18)",
  p1: "#60a5fa",
  p2: "#22d3ee",
  p3: "#34d399",
};

/* ========= CONTENT CONFIG (แก้ให้ตรงบริษัทคุณ) ========= */
const COMPANY = {
  name: "Thai Tax & Law",
  address:
    "677/5 ซอย ลาดพร้าว 48 แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร 10310",
  phone: "02-276-9968",
  phoneHref: "02-276-9968",
  email: "oaoffice@ornthai.com",
  hours: [
    { label: "จันทร์–ศุกร์", value: "09:00–18:00" },
    { label: "เสาร์", value: "10:00–16:00" },
    { label: "อาทิตย์/นักขัตฤกษ์", value: "ปิด" },
  ],
  lineId: "@443namoj", // เปลี่ยนเป็น LINE OA ของคุณ
  // พิกัดสำนักงาน (ปรับเองได้)
  map: { lat: 13.826, lng: 100.560, zoom: 15 },
};

// วิดีโอ/ภาพ hero (เปลี่ยนเป็นไฟล์ของคุณได้)
const HERO_MEDIA = {
  video:
    "https://cdn.coverr.co/videos/coverr-reading-a-book-1261/1080p.mp4",
  image:
    "https://images.unsplash.com/photo-1423666639041-f56000c27a9a?q=80&w=1174&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
};

export default function ContactPage() {
  const heroRef = useRef(null);
  const [toast, setToast] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    topic: "ต้องการปรึกษาทวงหนี้",
    message: "",
  });
  const [errors, setErrors] = useState({});

  // Parallax hero + reveal
  useEffect(() => {
    const onScroll = () => {
      const h = heroRef.current;
      if (!h) return;
      const y = window.scrollY;
      h.style.setProperty("--parallax", Math.min(y * 0.22, 120) + "px");
      h.style.setProperty("--blur", Math.min(y / 70, 8) + "px");
      h.style.setProperty("--fade", Math.min(y / 420, 0.5));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => e.isIntersecting && e.target.classList.add("reveal-in")),
      { threshold: 0.15 }
    );
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // เปิด/ปิดตอนนี้?
  const openNow = useMemo(() => {
    try {
      const now = new Date();
      const day = now.getDay(); // 0=Sun, 1=Mon ...
      const hh = now.getHours();
      const mm = now.getMinutes();
      const t = (h, m) => h * 60 + m;
      if (day >= 1 && day <= 5) {
        return t(hh, mm) >= t(9, 0) && t(hh, mm) <= t(18, 0);
      }
      if (day === 6) {
        return t(hh, mm) >= t(10, 0) && t(hh, mm) <= t(16, 0);
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast("คัดลอกแล้ว");
      setTimeout(() => setToast(""), 1200);
    } catch {
      setToast("คัดลอกไม่สำเร็จ");
      setTimeout(() => setToast(""), 1200);
    }
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "กรอกชื่อ";
    if (!/\S+@\S+\.\S+/.test(form.email)) e.email = "อีเมลไม่ถูกต้อง";
    if (!/^[0-9+\-\s]{6,}$/.test(form.phone)) e.phone = "เบอร์โทรไม่ถูกต้อง";
    if (form.message.trim().length < 10) e.message = "บอกเราเพิ่มเติมอย่างน้อย 10 ตัวอักษร";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSending(true);
    // TODO: เปลี่ยนเป็น fetch("/api/contact", {method:"POST", body: JSON.stringify(form)})
    setTimeout(() => {
      setSending(false);
      setSent(true);
    }, 900);
  };

  const mapSrc = `https://www.google.com/maps?q=${COMPANY.map.lat},${COMPANY.map.lng}&z=${COMPANY.map.zoom}&output=embed`;

  return (
    <div className="contact-page" style={{ fontFamily: THEME.fontFamily }}>
      <Style />
      {/* HERO */}
      <header className="hero" ref={heroRef}>
        {HERO_MEDIA.video ? (
          <video
            className="hero-media"
            autoPlay
            muted
            loop
            playsInline
            poster={HERO_MEDIA.image}
          >
            <source src={HERO_MEDIA.video} type="video/mp4" />
          </video>
        ) : (
          <img className="hero-media" src={HERO_MEDIA.image} alt="" />
        )}
        <div className="hero-overlay" />
        <div className="hero-content">
          <nav className="breadcrumbs">
            <a href="/">หน้าแรก</a> <span>•</span> <span aria-current="page">ติดต่อเรา</span>
          </nav>
          <h1 className="hero-title">ติดต่อทีมทนาย &amp; CPA</h1>
          <p className="hero-sub">
            นัดคุยเบื้องต้น <b>ฟรี 15 นาที</b> ผ่านโทรศัพท์/วิดีโอคอล — เราช่วยแปลงปัญหาเป็นแผนปฏิบัติได้
          </p>
          <div className="hero-quick reveal">
            <a className="pill" href={`tel:${COMPANY.phoneHref}`}>โทร {COMPANY.phone}</a>
            <a className="pill" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
            <a
              className="pill"
              href={`https://line.me/R/ti/p/${encodeURIComponent(COMPANY.lineId)}`}
              target="_blank"
              rel="noreferrer"
            >
              LINE {COMPANY.lineId}
            </a>
          </div>
        </div>
        <div className="hero-bottom-fade" />
      </header>
<div className="container-fluid px-0 mt-4">
        <div className="map-responsive">
          <iframe
            src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2987.8303049194446!2d100.58491317828334!3d13.794740826538185!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x30e29d23e23da677%3A0x14a7d4d171d5a50c!2z4Liq4Liz4LiZ4Lix4LiB4LiH4Liy4LiZ4Lit4Lij4Lit4LiZ4LiH4LiE4LmM4LiB4Liy4Lij4Lia4Lix4LiN4LiK4Li14LmB4Lil4Liw4Liq4Lit4Lia4Lia4Lix4LiN4LiK4Li1!5e0!3m2!1sth!2sth!4v1753150019956!5m2!1sth!2sth"
            width="100%"
            height="450"
            style={{ border: 0 }}
            allowFullScreen=""
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title="Google Map"
          ></iframe>
        </div>
      </div>
    </div>
  );
}



/* ========= STYLES ========= */
function Style() {
  return (
    <style>{`
:root{
  --bg:${THEME.pageBg};
  --text:${THEME.textOnDark};
  --glass:${THEME.glass};
  --glass-stroke:${THEME.glassStroke};
  --p1:${THEME.p1}; --p2:${THEME.p2}; --p3:${THEME.p3};
}
*{box-sizing:border-box}
.contact-page{
  color:var(--text);
  background:
    radial-gradient(1200px 600px at 10% -10%, rgba(14,165,233,.12), transparent 60%),
    radial-gradient(1200px 600px at 90% 10%, rgba(99,102,241,.12), transparent 60%),
    var(--bg);
  min-height:100vh;
}

/* HERO */
.hero{position:relative;height:58vh;overflow:hidden;isolation:isolate;--parallax:0px;--blur:0px;--fade:0}
.hero-media{position:absolute;inset:-10% -10% -10% -10%;width:120%;height:120%;object-fit:cover;
  transform:translateY(var(--parallax));filter:blur(var(--blur)) brightness(.85) saturate(.95)}
.hero-overlay{position:absolute;inset:0;background:
  radial-gradient(700px 380px at 18% 32%, rgba(0,0,0,.45), rgba(0,0,0,.7)),
  linear-gradient(90deg, rgba(0,0,0,.6), rgba(0,0,0,.25), rgba(0,0,0,.6));
  opacity:calc(1 - var(--fade)*.35)}
.hero-bottom-fade{position:absolute;left:0;right:0;bottom:-1px;height:120px;background:linear-gradient(to bottom, transparent, var(--bg));z-index:2}
.hero-content{position:relative;z-index:3;height:100%;display:grid;align-content:center;gap:14px;padding: clamp(20px,5vw,64px);max-width:1100px;margin:0 auto}
.breadcrumbs{opacity:.9;font-size:.95rem}
.breadcrumbs a{color:rgba(255,255,255,.9);text-decoration:none}
.breadcrumbs span{opacity:.6;margin:0 6px}
.hero-title{font-size: clamp(2rem, 4.2vw, 3.6rem);line-height:1.1;margin:0;font-weight:800}
.hero-sub{max-width:60ch;opacity:.98}
.hero-quick{display:flex;gap:10px;flex-wrap:wrap}
.pill{padding:10px 14px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);backdrop-filter: blur(8px);color:#fff;text-decoration:none}
.pill.ghost{background:rgba(255,255,255,.06)}

/* TOAST */
.toast{position:fixed;top:14px;right:14px;background:rgba(3,7,18,.8);border:1px solid rgba(255,255,255,.2);
  color:#fff;padding:10px 14px;border-radius:12px;z-index:50;backdrop-filter:blur(8px)}

/* WRAP */
.wrap{max-width:1200px;margin:18px auto 0;padding: 0 clamp(16px,4vw,24px);display:grid;grid-template-columns: 1fr 1.1fr;gap:18px}

/* GLASS CARD */
.glass{background: var(--glass); border:1px solid var(--glass-stroke); backdrop-filter: blur(10px); border-radius:18px}
.info .card, .form .glass{padding:16px}
.card-head{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.ic{width:36px;height:36px;display:grid;place-items:center;border-radius:12px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2)}
.ic svg{width:20px;height:20px}
.card-body{line-height:1.7}
.card-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:10px}
.card-actions a,.card-actions button{padding:8px 12px;border-radius:12px;border:1px solid var(--glass-stroke);background:rgba(255,255,255,.06);color:var(--text);text-decoration:none;cursor:pointer}
.card-actions a:hover,.card-actions button:hover{background:rgba(255,255,255,.12)}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.muted{opacity:.85}
.mono{font-variant-numeric: tabular-nums}

/* HOURS */
.hours{list-style:none;padding:0;margin:0;display:grid;gap:6px}
.hours li{display:flex;justify-content:space-between;border-bottom:1px dashed rgba(255,255,255,.12);padding-bottom:6px}

/* FORM */
.form .glass h2{margin:0 0 4px;font-size:1.4rem}
.form .muted{margin-bottom:12px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.field{position:relative}
.field input,.field textarea,.field select{
  width:100%; padding:14px 12px; border-radius:14px; border:1px solid var(--glass-stroke);
  background:rgba(255,255,255,.06); color:var(--text); outline:none; transition: border .15s, box-shadow .15s;
}
.field textarea{resize:vertical}
.field select{appearance:none}
.field input:focus,.field textarea:focus,.field select:focus{
  border-color: rgba(255,255,255,.35);
  box-shadow: 0 0 0 3px rgba(96,165,250,.2);
}
.field label{
  position:absolute; left:12px; top:50%; transform:translateY(-50%);
  background:transparent; padding:0 6px; opacity:.8; pointer-events:none; transition: all .15s ease;
}
.field input:not(:placeholder-shown) + label,
.field textarea:not(:placeholder-shown) + label,
.field select:valid + label,
.field input:focus + label,
.field textarea:focus + label{
  top:-8px; font-size:.8rem; background:rgba(11,18,32,.9)
}
.field.error input,.field.error textarea{border-color:#ef4444}
.err{color:#fecaca;font-size:.85rem;margin-top:6px}

.actions{display:flex;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap}
.small{opacity:.85}
.btn{
  display:inline-flex;align-items:center;gap:10px;padding:12px 16px;border-radius:999px;color:#fff;text-decoration:none;cursor:pointer;
  background:linear-gradient(90deg,var(--p1),var(--p2),var(--p3)); border:1px solid rgba(255,255,255,.25);
  transition: transform .18s ease, filter .18s ease;
}
.btn:hover{transform: translateY(-1px); filter: brightness(1.05)}
.btn.big{padding:14px 20px;font-size:1.05rem}
.btn.ghost{background:rgba(255,255,255,.08)}

/* SUCCESS MODAL */
.success{position:fixed;inset:0;background:rgba(2,6,23,.6);backdrop-filter: blur(6px);display:grid;place-items:center;z-index:60}
.success .card{background:linear-gradient(180deg, rgba(96,165,250,.18), rgba(255,255,255,.06));border:1px solid var(--glass-stroke);border-radius:18px;padding:18px;max-width:520px}
.success .icon{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:rgba(34,197,94,.25);border:1px solid rgba(255,255,255,.25);font-size:1.4rem;margin-bottom:8px}
.s-actions{display:flex;gap:10px;margin-top:10px}

/* MAP */
.map{padding: 12px clamp(16px,4vw,24px) 40px}
.map-wrap{position:relative;overflow:hidden;border-radius:18px;border:1px solid rgba(255,255,255,.12)}
.map-wrap iframe{width:100%;height:44vh;border:0;display:block;filter: grayscale(.2) contrast(1.05) brightness(.95)}
.map-overlay{position:absolute;inset:0;pointer-events:none;background: radial-gradient(900px 400px at 20% 20%, rgba(0,0,0,.25), transparent 60%)}
.map-meta{position:absolute;left:12px;right:12px;bottom:12px;display:flex;justify-content:space-between;gap:10px;align-items:flex-end}
.row-actions{display:flex;gap:10px;flex-wrap:wrap}

/* FINAL CTA */
.final-cta{max-width:1000px;margin:0 auto 60px;padding:0 clamp(16px,4vw,24px);text-align:center}
.final-cta h2{font-size:1.6rem;margin:8px 0}
.cta-row{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}

/* REVEAL */
.reveal{opacity:0;transform: translateY(14px) scale(.98)}
.reveal-in{animation: rise .6s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes rise{to{opacity:1;transform: translateY(0) scale(1)}}

/* RESPONSIVE */
@media (max-width: 1024px){
  .wrap{grid-template-columns:1fr}
  .cols{grid-template-columns:1fr}
}
@media (max-width:640px){
  .hero{height:52vh}
  .grid{grid-template-columns:1fr}
  .map-wrap iframe{height:52vh}
}
    `}</style>
  );
}
