// ServicesPage.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";

/* ============ THEME ============ */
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

// วิดีโอ/ภาพ hero (ปรับเป็นไฟล์ของคุณได้)
const HERO_MEDIA = {
  video:
    "https://cdn.coverr.co/videos/coverr-reading-a-book-1261/1080p.mp4",
  image:
    "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
};

/* ============ SERVICES DATA (แก้ไขตามจริงได้เลย) ============ */
const SERVICES = [
  {
    id: "debt",
    title: "ทวงหนี้เชิงระบบ",
    intro:
      "ตั้งแต่ตรวจหลักฐาน → ทำหนังสือทวงถาม → เจรจาโครงสร้างหนี้ → ฟ้องคดี/บังคับคดี",
    bullets: [
      "กลยุทธ์ลดเวลาเก็บหนี้และลดต้นทุน",
      "เอกสารพร้อมสู้คดีตามกฎหมายทวงถามหนี้",
      "รายงานความคืบหน้ารายสัปดาห์",
    ],
    image:
      "https://images.unsplash.com/photo-1554224155-6726b3ff858f?q=80&w=1600&auto=format&fit=crop",
    packages: [
      {
        name: "Demand Letter",
        price: "8,900",
        unit: "ครั้ง",
        desc: "หนังสือทวงถาม + แนบหลักฐาน ตรวจยอดและสิทธิเรียกร้อง",
        features: ["ออกจดหมายทางการ", "แนบหลักฐานครบ", "ติดตามผล 14 วัน"],
      },
      {
        name: "เจรจาปิดบัญชี",
        price: "19,900",
        unit: "เคส",
        highlight: true,
        desc: "วางโครงสร้างหนี้/ผ่อนชำระ พร้อมทำบันทึกข้อตกลง",
        features: ["เจรจากับคู่กรณี", "เอกสารข้อตกลงใหม่", "รายงานความคืบหน้า"],
      },
      {
        name: "ฟ้องคดี/บังคับคดี",
        price: "โปรดสอบถาม",
        unit: "",
        desc: "ทีม Litigation ดูแลตั้งแต่ยื่นฟ้องจนถึงบังคับคดี",
        features: ["วิเคราะห์คดี", "ร่างฟ้อง/ยื่นศาล", "กลยุทธ์บังคับคดี"],
      },
    ],
  },
  {
    id: "family",
    title: "คดีครอบครัว: สมรส/หย่า",
    intro:
      "ไกล่เกลี่ย-จดหย่าอย่างเป็นธรรม หรือดำเนินคดีหย่า แบ่งทรัพย์และอำนาจปกครองบุตร",
    bullets: [
      "เน้นลดความขัดแย้งและเวลาคดี",
      "ประเมินความเสี่ยงและค่าใช้จ่ายล่วงหน้า",
      "รักษาความเป็นส่วนตัวสูงสุด",
    ],
    image:
      "https://images.unsplash.com/photo-1519741497674-611481863552?q=80&w=1600&auto=format&fit=crop",
    packages: [
      {
        name: "ที่ปรึกษา 1 ชั่วโมง",
        price: "2,500",
        unit: "ชั่วโมง",
        desc: "ตอบคำถามเฉพาะเคส วางแผนขั้นตอนต่อไป",
        features: ["รีวิวเอกสารเบื้องต้น", "วางแผนทางเลือก", "ไทม์ไลน์โดยประมาณ"],
      },
      {
        name: "จดหย่าฉันทามติ",
        price: "14,900",
        unit: "เคส",
        highlight: true,
        desc: "จัดทำข้อตกลงหย่าและพาไปดำเนินการที่อำเภอ",
        features: ["ข้อตกลงทรัพย์สิน/บุตร", "เตรียมเอกสารครบ", "ดูแลวันดำเนินการ"],
      },
      {
        name: "ฟ้องหย่า",
        price: "โปรดสอบถาม",
        unit: "",
        desc: "ทีมทนายความคดีครอบครัวแบบครบวงจร",
        features: ["ยื่นฟ้อง/ต่อสู้คดี", "เจรจาก่อนพิพากษา", "บังคับคดี"],
      },
    ],
  },
  {
    id: "tax",
    title: "ภาษี & บัญชี",
    intro:
      "ทีม CPA ให้คำปรึกษา ตรวจเอกสาร และวางแผนภาษีสำหรับธุรกิจ/บุคคล",
    bullets: [
      "ภาษีหนี้สูญ/ภาษีธุรกรรม",
      "ปิดงบ/ยื่นภาษี/จัดทำเอกสาร",
      "ตรวจความเสี่ยงก่อนถูกตรวจ",
    ],
    image:
      "https://images.unsplash.com/photo-1520607162513-77705c0f0d4a?q=80&w=1600&auto=format&fit=crop",
    packages: [
      {
        name: "ที่ปรึกษารายชั่วโมง",
        price: "2,200",
        unit: "ชั่วโมง",
        desc: "ถาม-ตอบประเด็นภาษีเฉพาะเรื่อง",
        features: ["คุยวิดีโอคอล", "เอกสารแนวทางสรุป", "อ้างอิงกฎหมาย/คำสั่ง"],
      },
      {
        name: "ปิดงบ & ยื่นภาษี",
        price: "เริ่ม 12,000",
        unit: "รอบบัญชี",
        highlight: true,
        desc: "สำหรับธุรกิจขนาดเล็ก-กลาง",
        features: ["ทำบัญชี/ภาษี", "ที่ปรึกษา on-call", "รายงานสรุปผู้บริหาร"],
      },
      {
        name: "Tax Review",
        price: "เริ่ม 25,000",
        unit: "โปรเจกต์",
        desc: "ตรวจความเสี่ยงภาษีและคำแนะนำแก้ไข",
        features: ["ตรวจเอกสารตัวอย่าง", "ประเมินความเสี่ยง", "Roadmap ปรับปรุง"],
      },
    ],
  },
  {
    id: "corp",
    title: "กฎหมายธุรกิจ & สัญญา",
    intro:
      "ตั้งบริษัท โครงสร้างผู้ถือหุ้น สัญญา และแรงงาน — ป้องกันปัญหาก่อนเกิด",
    bullets: [
      "ร่าง/ตรวจสัญญาเชิงรุก",
      "โครงสร้างถือหุ้นและข้อตกลงผู้ถือหุ้น",
      "แรงงาน/ข้อมูลส่วนบุคคล",
    ],
    image:
      "https://images.unsplash.com/photo-1523958203904-cdcb402031fd?q=80&w=1600&auto=format&fit=crop",
    packages: [
      {
        name: "ตรวจสัญญา",
        price: "4,900",
        unit: "ฉบับ",
        desc: "รีวิวสัญญาพร้อมคำแนะนำแก้ไขแบบ track change",
        features: ["ตรวจครบทุกประเด็น", "คุยชี้แจง 30 นาที", "สรุป Risk/Impact"],
      },
      {
        name: "ร่างสัญญา",
        price: "เริ่ม 9,900",
        unit: "ฉบับ",
        highlight: true,
        desc: "สัญญาที่ใช้ได้จริงในธุรกิจคุณ",
        features: ["รับ requirement", "ปรับแก้รอบละ 1 ครั้ง", "ส่งไฟล์ Word/ PDF"],
      },
      {
        name: "ที่ปรึกษารายเดือน (Retainer)",
        price: "เริ่ม 18,000",
        unit: "เดือน",
        desc: "ตอบคำถามด่วน + ตรวจเอกสาร + ประชุมรายเดือน",
        features: ["ชั่วโมงรวม 6–12 ชม.", "SLA ตอบกลับภายใน 24 ชม.", "รายงานรายเดือน"],
      },
    ],
  },
];

/* ============ PAGE ============ */
export default function ServicesPage() {
  const heroRef = useRef(null);
  const [active, setActive] = useState("debt");

  // Parallax + reveal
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
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("reveal-in");
            const id = e.target.getAttribute("id");
            if (id) setActive(id);
          }
        }),
      { threshold: 0.15 }
    );
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    SERVICES.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  return (
    <div className="services-page" style={{ fontFamily: THEME.fontFamily, marginBottom: "-60px" }}>
      <Style />

      {/* HERO */}
      <header className="hero" ref={heroRef}>
        {HERO_MEDIA.video ? (
          <video className="hero-media" autoPlay muted loop playsInline poster={HERO_MEDIA.image}>
            <source src={HERO_MEDIA.video} type="video/mp4" />
          </video>
        ) : (
          <img className="hero-media" src={HERO_MEDIA.image} alt="" />
        )}
        <div className="hero-overlay" />
        <div className="hero-content">
          <nav className="breadcrumbs">
            <a href="/">หน้าแรก</a> <span>•</span> <span aria-current="page">บริการของเรา</span>
          </nav>
          <h1 className="hero-title">บริการด้านกฎหมาย &amp; ภาษีแบบครบวงจร</h1>
          <p className="hero-sub">
            ทีม <b>ทนาย &amp; CPA</b> ทำงานร่วมกันเพื่อให้ได้ผลลัพธ์ที่จับต้องได้ — เน้นเอกสารครบ กระบวนการชัด และการสื่อสารโปร่งใส
          </p>
          <div className="hero-quick reveal">
            {SERVICES.map((s) => (
              <a
                key={s.id}
                className={`pill ${active === s.id ? "active" : ""}`}
                href={`#${s.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                {s.title}
              </a>
            ))}
          </div>
        </div>
        <div className="hero-bottom-fade" />
      </header>

      {/* SIDE MINI NAV */}
      <aside className="mini-nav">
        {SERVICES.map((s) => (
          <a
            key={s.id}
            className={active === s.id ? "active" : ""}
            href={`#${s.id}`}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth" });
            }}
            title={s.title}
          >
            <span className="dot" />
            {s.title}
          </a>
        ))}
        <a className="cta" href="/contact">ปรึกษาทนาย</a>
      </aside>

      {/* OVERVIEW STRIP */}
      <section className="overview reveal">
        <div className="strip">
          <Stat number="2,000+" label="เคสที่ให้คำปรึกษา" />
          <Stat number="95%" label="ปิดหนี้/ตกลงได้" />
          <Stat number="24 ชม." label="SLA ตอบกลับ" />
          <Stat number="A–Z" label="ครบวงจรกฎหมาย–ภาษี" />
        </div>
      </section>

      {/* SERVICES LOOP */}
      {SERVICES.map((s, idx) => (
        <ServiceSection key={s.id} service={s} flip={idx % 2 === 1} />
      ))}

      {/* PROCESS */}
      <Process />

      {/* QUICK ESTIMATE */}
      <QuickEstimate />

      {/* FAQ */}
      <FAQ />

      {/* CTA BOTTOM */}
      <section className="final-cta reveal">
        <h2>อยากให้เราวางแผนให้ทั้งกระบวนการ?</h2>
        <p>นัดคุยเบื้องต้นฟรี 15 นาที เพื่อประเมินทางเลือกและค่าใช้จ่ายที่เหมาะสม</p>
        <div className="cta-row">
          <a className="btn big" href="/contact">ติดต่อทีมงาน</a>
          <a className="btn ghost big" href="/events">ดูอีเวนต์/สัมมนา</a>
        </div>
      </section>
    </div>
  );
}

/* ============ SECTIONS ============ */
function ServiceSection({ service, flip }) {
  return (
    <section id={service.id} className={`service-sec ${flip ? "flip" : ""}`}>
      <div className="media reveal">
        <img src={service.image} alt="" />
        <div className="m-grad" />
      </div>

      <div className="content">
        <div className="kicker reveal">บริการ</div>
        <h2 className="title reveal">{service.title}</h2>
        <p className="intro reveal">{service.intro}</p>

        <ul className="bullets reveal">
          {service.bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>

        <div className="packs reveal">
          {service.packages.map((p) => (
            <PackageCard key={p.name} {...p} />
          ))}
        </div>

        <div className="actions reveal">
          <a className="btn" href="/contact">ปรึกษาทีมงาน</a>
          <a className="btn ghost" href="/articles">อ่านบทความที่เกี่ยวข้อง</a>
        </div>
      </div>
    </section>
  );
}

function PackageCard({ name, price, unit, desc, features, highlight }) {
  return (
    <div className={`pack ${highlight ? "highlight" : ""}`}>
      <div className="p-head">
        <div className="p-name">{name}</div>
        <div className="p-price">
          {price} {unit && <span className="unit">/ {unit}</span>}
        </div>
        <div className="p-desc">{desc}</div>
      </div>
      <ul className="p-feat">
        {features.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
      <a className="btn small" href="/contact">ขอใบเสนอราคา</a>
    </div>
  );
}

function Process() {
  return (
    <section className="process reveal">
      <h3>ขั้นตอนการทำงาน</h3>
      <ol className="steps">
        <li>
          <div className="dot">1</div>
          <div className="txt">
            <b>รับเรื่อง &amp; ประเมิน</b>
            <span>นัดคุย 15 นาทีฟรี + ส่งเช็กลิสต์เอกสาร</span>
          </div>
        </li>
        <li>
          <div className="dot">2</div>
          <div className="txt">
            <b>แผนปฏิบัติการ</b>
            <span>Timeline/ผู้รับผิดชอบ/ค่าใช้จ่ายชัดเจน</span>
          </div>
        </li>
        <li>
          <div className="dot">3</div>
          <div className="txt">
            <b>ดำเนินงาน</b>
            <span>อัปเดตรายสัปดาห์ พร้อมหลักฐาน/เอกสาร</span>
          </div>
        </li>
        <li>
          <div className="dot">4</div>
          <div className="txt">
            <b>สรุปผล &amp; ปรับปรุง</b>
            <span>รายงานบทเรียนและข้อเสนอแนะสำหรับอนาคต</span>
          </div>
        </li>
      </ol>
    </section>
  );
}

function QuickEstimate() {
  const [type, setType] = useState("debt");
  const [volume, setVolume] = useState(10);
  const [urgent, setUrgent] = useState(false);

  const price = useMemo(() => {
    let base = type === "debt" ? 9900 : type === "corp" ? 4900 : type === "tax" ? 2200 : 2500;
    let v = Math.ceil(volume);
    let total = base + (type === "debt" ? v * 300 : type === "corp" ? v * 200 : v * 150);
    if (urgent) total *= 1.15;
    return Math.round(total / 100) * 100;
  }, [type, volume, urgent]);

  return (
    <section className="estimate reveal">
      <div className="glass">
        <h3>คำนวณราคาเบื้องต้น</h3>
        <p className="muted">ตัวเลขเพื่อการประเมินเท่านั้น — ราคาจริงขึ้นกับความซับซ้อนของเคส</p>

        <div className="est-grid">
          <div className="field">
            <label>ประเภทงาน</label>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="debt">ทวงหนี้เชิงระบบ</option>
              <option value="corp">สัญญา/กฎหมายธุรกิจ</option>
              <option value="tax">ภาษี &amp; บัญชี</option>
              <option value="family">ครอบครัว (หย่า/สมรส)</option>
            </select>
          </div>
          <div className="field">
            <label>ปริมาณงาน (โดยประมาณ)</label>
            <input
              type="range"
              min="1"
              max="100"
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
            />
            <div className="muted">{volume} รายการ</div>
          </div>
          <div className="field row">
            <label className="chk">
              <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
              ต้องการเร่งด่วน
            </label>
          </div>
          <div className="price">
            ประเมิน <b>{price.toLocaleString("th-TH")} บาท</b>
            <div className="small">ยังไม่รวม VAT</div>
          </div>
        </div>

        <div className="actions">
          <a className="btn" href="/contact">ขอประเมินอย่างละเอียด</a>
          <a className="btn ghost" href="/events">ดูคอร์ส/สัมมนา</a>
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  return (
    <section className="faq reveal">
      <h3>คำถามที่พบบ่อย</h3>
      <details open>
        <summary>เริ่มงานได้เร็วแค่ไหน?</summary>
        <p>ส่วนใหญ่เริ่มงานได้ภายใน 1–3 วันทำการหลังยืนยันเอกสารและมัดจำ</p>
      </details>
      <details>
        <summary>คิดค่าบริการอย่างไร?</summary>
        <p>งานมาตรฐานคิดตามแพ็กเกจด้านบน งานเฉพาะทางจะประเมินตามขอบเขตงานและความซับซ้อน</p>
      </details>
      <details>
        <summary>รับงานต่างจังหวัด/ออนไลน์ไหม?</summary>
        <p>รับทั้งสองแบบ — ประชุมออนไลน์ได้ และมีทีมเครือข่ายสำหรับงานต่างจังหวัด</p>
      </details>
      <details>
        <summary>มีสัญญาว่าจ้าง/ใบเสนอราคาอย่างเป็นทางการหรือไม่?</summary>
        <p>ทุกงานมีเอกสารเสนอราคา ขอบเขตงาน ระยะเวลา และเงื่อนไขการชำระอย่างชัดเจน</p>
      </details>
    </section>
  );
}

function Stat({ number, label }) {
  return (
    <div className="stat">
      <div className="num">{number}</div>
      <div className="lab">{label}</div>
    </div>
  );
}

/* ============ STYLES ============ */
function Style() {
  return (
    <style>{`
:root{
  --bg:${THEME.pageBg}; --text:${THEME.textOnDark};
  --glass:${THEME.glass}; --glass-stroke:${THEME.glassStroke};
  --p1:${THEME.p1}; --p2:${THEME.p2}; --p3:${THEME.p3};
}
*{box-sizing:border-box}
.services-page{
  color:var(--text);
  background:
    radial-gradient(1200px 600px at 10% -10%, rgba(14,165,233,.12), transparent 60%),
    radial-gradient(1200px 600px at 90% 10%, rgba(99,102,241,.12), transparent 60%),
    var(--bg);
  min-height:100vh;
}

/* HERO (match หน้าหลัก) */
.hero{position:relative;height:58vh;overflow:hidden;isolation:isolate;--parallax:0px;--blur:0px;--fade:0}
.hero-media{position:absolute;inset:-10% -10% -10% -10%;width:120%;height:120%;object-fit:cover;transform:translateY(var(--parallax));filter:blur(var(--blur)) brightness(.85) saturate(.95)}
.hero-overlay{position:absolute;inset:0;background:
  radial-gradient(700px 380px at 18% 32%, rgba(0,0,0,.45), rgba(0,0,0,.7)),
  linear-gradient(90deg, rgba(0,0,0,.6), rgba(0,0,0,.25), rgba(0,0,0,.6));opacity:calc(1 - var(--fade)*.35)}
.hero-bottom-fade{position:absolute;left:0;right:0;bottom:-1px;height:120px;background:linear-gradient(to bottom, transparent, var(--bg));z-index:2}
.hero-content{position:relative;z-index:3;height:100%;display:grid;align-content:center;gap:14px;padding: clamp(20px,5vw,64px);max-width:1100px;margin:0 auto}
.breadcrumbs{opacity:.9;font-size:.95rem}
.breadcrumbs a{color:rgba(255,255,255,.9);text-decoration:none}
.breadcrumbs span{opacity:.6;margin:0 6px}
.hero-title{font-size: clamp(2rem, 4.2vw, 3.6rem);line-height:1.1;margin:0;font-weight:800}
.hero-sub{max-width:60ch;opacity:.98}
.hero-quick{display:flex;gap:10px;flex-wrap:wrap}
.pill{padding:10px 14px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);backdrop-filter: blur(8px);color:#fff;text-decoration:none}
.pill.active{background:linear-gradient(90deg, rgba(96,165,250,.35), rgba(34,211,238,.35))}

/* MINI NAV */
.mini-nav{position:fixed;right:16px;top:50%;transform:translateY(-50%);display:grid;gap:8px;z-index:5}
.mini-nav a{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);color:#fff;text-decoration:none;font-size:.9rem;opacity:.85}
.mini-nav a .dot{width:6px;height:6px;border-radius:999px;background:#9ca3af}
.mini-nav a.active{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.25)}
.mini-nav .cta{margin-top:4px;background:linear-gradient(90deg,var(--p1),var(--p2));border:1px solid rgba(255,255,255,.25);text-align:center}

/* OVERVIEW */
.overview{max-width:1200px;margin:14px auto 0;padding:0 clamp(16px,4vw,24px)}
.strip{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.stat{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:12px;text-align:center}
.stat .num{font-weight:900;font-size:1.4rem}
.stat .lab{opacity:.9}

/* SERVICE SECTION */
.service-sec{max-width:1200px;margin:18px auto 0;padding:0 clamp(16px,4vw,24px);display:grid;grid-template-columns: 1.1fr 1.3fr;gap:18px;align-items:stretch}
.service-sec.flip{grid-template-columns: 1.3fr 1.1fr}
.service-sec.flip .media{order:2}
.service-sec.flip .content{order:1}
.media{position:relative;overflow:hidden;border-radius:20px;border:1px solid rgba(255,255,255,.12)}
.media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.02)}
.m-grad{position:absolute;inset:0;background:linear-gradient(180deg, rgba(0,0,0,.0), rgba(0,0,0,.85) 80%)}
.content{display:grid;gap:10px;align-content:start}
.kicker{opacity:.9}
.title{margin:0;font-size: clamp(1.4rem, 2.6vw, 2rem);font-weight:900}
.intro{opacity:.98}
.bullets{display:grid;gap:8px;padding-left:18px}
.bullets li::marker{content:"✔  "}
.packs{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
.pack{display:grid;gap:8px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:12px;transition: transform .18s ease, box-shadow .18s ease}
.pack:hover{transform: translateY(-3px);box-shadow:0 10px 30px rgba(0,0,0,.35)}
.pack.highlight{background:linear-gradient(180deg, rgba(96,165,250,.22), rgba(255,255,255,.06))}
.p-head{display:grid;gap:6px}
.p-name{font-weight:800}
.p-price{font-weight:900;font-size:1.2rem}
.unit{opacity:.9;font-size:.95rem}
.p-desc{opacity:.9}
.p-feat{padding-left:18px;display:grid;gap:6px}
.p-feat li::marker{content:"•  "}
.actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:2px}
.btn{display:inline-flex;align-items:center;gap:10px;padding:12px 16px;border-radius:999px;color:#fff;text-decoration:none;cursor:pointer;background:linear-gradient(90deg,var(--p1),var(--p2),var(--p3));border:1px solid rgba(255,255,255,.25);transition: transform .18s ease, filter .18s ease}
.btn:hover{transform: translateY(-1px);filter: brightness(1.05)}
.btn.ghost{background:rgba(255,255,255,.08)}
.btn.small{padding:8px 12px;border-radius:14px}

/* PROCESS */
.process{max-width:1100px;margin:24px auto 0;padding:0 clamp(16px,4vw,24px)}
.process h3{margin:0 0 8px}
.steps{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.steps li{display:flex;gap:10px;align-items:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:12px}
.steps .dot{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22);font-weight:800}
.steps .txt span{display:block;opacity:.9}

/* ESTIMATE */
.estimate{max-width:1100px;margin:18px auto 0;padding:0 clamp(16px,4vw,24px)}
.glass{background: var(--glass); border:1px solid var(--glass-stroke); backdrop-filter: blur(10px); border-radius:18px;padding:16px}
.muted{opacity:.9}
.est-grid{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:12px;align-items:end}
.field label{display:block;margin-bottom:6px}
.field select,.field input[type="range"]{width:100%;background:rgba(255,255,255,.06);border:1px solid var(--glass-stroke);color:#fff;border-radius:12px;padding:10px}
.field.row{align-self:center}
.chk{display:flex;align-items:center;gap:8px}
.price{font-size:1.2rem;font-weight:900}
.small{font-size:.9rem;opacity:.85}
.estimate .actions{display:flex;gap:10px;margin-top:12px}

/* FAQ */
.faq{max-width:900px;margin:18px auto 40px;padding:0 clamp(16px,4vw,24px)}
.faq h3{margin:0 0 8px}
details{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:10px 12px;margin:8px 0}
summary{cursor:pointer;font-weight:800}

/* FINAL CTA */
.final-cta{max-width:1000px;margin:0 auto 60px;padding:0 clamp(16px,4vw,24px);text-align:center}
.final-cta h2{font-size:1.6rem;margin:8px 0}
.cta-row{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}

/* REVEAL */
.reveal{opacity:0;transform: translateY(14px) scale(.98)}
.reveal-in{animation: rise .6s cubic-bezier(.2,.7,.2,1) forwards}
@keyframes rise{to{opacity:1;transform: translateY(0) scale(1)}}

/* RESPONSIVE */
@media (max-width: 1100px){
  .service-sec,.service-sec.flip{grid-template-columns:1fr}
  .media{height:280px}
  .mini-nav{display:none}
  .packs{grid-template-columns:1fr 1fr}
  .est-grid{grid-template-columns:1fr 1fr}
}
@media (max-width:640px){
  .hero{height:52vh}
  .packs{grid-template-columns:1fr}
  .strip{grid-template-columns:1fr 1fr}
  .est-grid{grid-template-columns:1fr}
}
    `}</style>
  );
}
