// ThaiTaxLawPage.jsx
import React, { useState, useEffect, useRef } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import {
  Navbar,
  Nav,
  Container,
  Button,
  Row,
  Col,
  Card,
  Badge,
} from "react-bootstrap";
import { BsShieldCheck, BsPeople, BsFileEarmarkText, BsMoon, BsSun } from "react-icons/bs";
import { GoLaw } from "react-icons/go";

export default function ThaiTaxLawPage() {
  // Theme
  const [theme, setTheme] = useState("light");
  useEffect(() => {
    document.documentElement.setAttribute("data-bs-theme", theme);
  }, [theme]);
  const toggleTheme = () => setTheme((t) => (t === "light" ? "dark" : "light"));

  // Sticky shadow when pinned
  const [pinned, setPinned] = useState(false);
  const sentinelRef = useRef(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setPinned(entries[0].intersectionRatio < 1),
      { rootMargin: "0px", threshold: [1] }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // ===== Animate on Scroll (AOS) – ไม่ต้องใช้ไลบรารีเสริม =====
  useEffect(() => {
    const items = document.querySelectorAll(".reveal");
    const aos = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-visible");
            aos.unobserve(e.target); // เล่นครั้งเดียว
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
    );
    items.forEach((el) => aos.observe(el));
    return () => aos.disconnect();
  }, []);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", fontFamily: "Prompt, sans-serif" }}>
      <style>{`
        /* ================== Base Animations ================== */
        :root{
          --e1: 700ms;       /* duration */
          --delay: 0ms;      /* per-item delay */
          --rise: 16px;      /* translate distance */
          --ease: cubic-bezier(.22,.61,.36,1);
        }
        @media (prefers-reduced-motion: reduce) {
          * { animation: none !important; transition: none !important; }
        }
        .reveal{
          opacity: 0;
          transform: translateY(var(--rise));
          transition: opacity var(--e1) var(--ease) var(--delay),
                      transform var(--e1) var(--ease) var(--delay),
                      filter var(--e1) var(--ease) var(--delay);
          will-change: opacity, transform, filter;
          filter: blur(2px);
        }
        .reveal.is-visible{
          opacity: 1;
          transform: translateY(0);
          filter: blur(0);
        }
        /* Variants */
        .fade-in   { transform: none; }
        .slide-up  { transform: translateY(var(--rise)); }
        .slide-left{ transform: translateX(18px); }
        .slide-right{transform: translateX(-18px); }
        .zoom-in   { transform: scale(.98); }

        /* ================== Hero Styling & Motion ================== */
        .hero {
          position: relative;
          overflow: hidden;
          border-radius: 1.25rem;
          background:
            radial-gradient(80rem 40rem at 10% -10%, rgba(13,110,253,.12), transparent 60%),
            radial-gradient(70rem 40rem at 110% 10%, rgba(25,135,84,.10), transparent 60%),
            linear-gradient(180deg, rgba(0,0,0,0.03), rgba(0,0,0,0.0));
          isolation:isolate;
        }
        .hero::after{
          content:"";
          position:absolute; inset:0;
          background: linear-gradient(180deg, rgba(0,0,0,0.05), transparent 40%);
          pointer-events:none;
        }
        /* floating ambient blob */
        .hero::before{
          content:"";
          position:absolute;
          width: 520px; height: 520px;
          top: -140px; right: -120px;
          background: radial-gradient(closest-side, rgba(13,110,253,.15), rgba(13,110,253,0));
          filter: blur(12px);
          animation: floatBlob 9s var(--ease) infinite alternate;
          z-index: -1;
        }
        @keyframes floatBlob {
          0% { transform: translate(0,0) scale(1); opacity:.9; }
          100% { transform: translate(-40px,20px) scale(1.08); opacity:1; }
        }

        /* Card micro-interaction */
        .card-hover{
          transition: transform 300ms var(--ease), box-shadow 300ms var(--ease);
        }
        .card-hover:hover{
          transform: translateY(-4px);
          box-shadow: 0 1rem 2rem rgba(0,0,0,.08)!important;
        }

        /* Stagger utility (ใช้ร่วมกับ inline --delay) */
        .stagger > * { --delay: 0ms; }
        .stagger > *:nth-child(1) { --delay: 60ms; }
        .stagger > *:nth-child(2) { --delay: 120ms; }
        .stagger > *:nth-child(3) { --delay: 180ms; }
        .stagger > *:nth-child(4) { --delay: 240ms; }

        /* เงา+blur เบา ๆ ตอน navbar ถูกปัก (pinned) + transition นุ่ม ๆ */
        .nav-pinned {
          box-shadow: 0 .25rem .75rem rgba(0,0,0,.06);
          backdrop-filter: saturate(140%) blur(6px);
          transition: box-shadow 300ms var(--ease), backdrop-filter 300ms var(--ease);
        }

        /* Button ripple-lite (pure CSS) */
        .btn-ripple{
          position:relative; overflow:hidden;
        }
        .btn-ripple::after{
          content:""; position:absolute; inset:0;
          background: radial-gradient(120px 120px at var(--x,50%) var(--y,50%), rgba(255,255,255,.35), transparent 40%);
          opacity:0; transition: opacity 400ms var(--ease);
        }
        .btn-ripple:active::after{ opacity:1; transition: opacity 0ms; }

        /* Badge shine */
        .badge-shine{
          position: relative; overflow: hidden;
          display:inline-block;
        }
        .badge-shine::after{
          content:""; position:absolute; top:-120%; left:-30%;
          width: 80%; height: 300%;
          transform: rotate(25deg);
          background: linear-gradient(90deg, transparent, rgba(255,255,255,.35), transparent);
          animation: sheen 3.8s linear infinite;
        }
        @keyframes sheen { 
          0% { left:-60%; }
          100% { left:120%; }
        }

        .section-title{
          font-weight: 800;
          letter-spacing: .2px;
        }
      `}</style>

      {/* sentinel ไว้ก่อน navbar เพื่อจับจังหวะ "ติด" */}
      <div ref={sentinelRef} style={{ position: "sticky", top: 0, height: 1, zIndex: 1029 }} />

      {/* Navbar (ตัวอย่างเปิดใช้): */}
      {/* 
      <Navbar expand="lg" className={`py-3 border-bottom bg-body sticky-top ${pinned ? "nav-pinned" : ""}`}>
        <Container>
          <Navbar.Brand className="fw-bold">
            Thai Tax <span className="text-primary">&</span> Law
          </Navbar.Brand>

          <div className="d-flex gap-2 order-lg-2">
            <Button className="btn-ripple" variant="outline-secondary" size="sm" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === "light" ? <BsMoon className="me-1" /> : <BsSun className="me-1" />} {theme === "light" ? "Dark" : "Light"}
            </Button>
            <Button className="btn-ripple" variant="primary" size="sm">ปรึกษาทนาย</Button>
          </div>

          <Navbar.Toggle aria-controls="nav" className="ms-2" />
          <Navbar.Collapse id="nav" className="mt-3 mt-lg-0">
            <Nav className="ms-lg-4">
              <Nav.Link href="#about">เกี่ยวกับเรา</Nav.Link>
              <Nav.Link href="#strengths">จุดเด่น</Nav.Link>
              <Nav.Link href="#services">บริการ</Nav.Link>
              <Nav.Link href="#mission">พันธกิจ</Nav.Link>
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>
      */}

      {/* Main */}
      <main style={{ flexGrow: 1 }}>
        <Container className="py-5 py-md-6">

          {/* Hero */}
          <section className="hero p-4 p-md-5 mb-5 text-center reveal fade-in" style={{ "--delay": "40ms" }}>
            <Badge bg="primary" className="px-3 py-2 rounded-pill badge-shine reveal slide-up" style={{ "--delay": "60ms" }}>
              Debt Collection · Family Law · LDD
            </Badge>
            <h1 className="fw-black lh-sm mt-3 reveal slide-up" style={{ fontSize: "clamp(2rem, 4vw, 3rem)", "--delay":"120ms" }}>
              Thai Tax &amp; Law <br /> พันธมิตรทางกฎหมายที่คุณวางใจได้
            </h1>
            <p className="mt-3 text-secondary fs-5 mx-auto reveal slide-up" style={{ maxWidth: 860, "--delay":"180ms" }}>
              เราผสานความเชี่ยวชาญของทนายความกับความเฉียบแหลมทางบัญชีและภาษี
              เพื่อให้ได้ผลลัพธ์ที่เป็นรูปธรรมในคดีทวงหนี้ คดีครอบครัว และงานตรวจสอบสถานะทางกฎหมาย (Legal Due Diligence)
            </p>
            <div className="d-flex justify-content-center gap-3 mt-2">
              <Button className="btn-ripple reveal zoom-in" style={{ "--delay":"240ms" }} variant="primary">เริ่มปรึกษา</Button>
              <Button className="btn-ripple reveal zoom-in" style={{ "--delay":"300ms" }} variant="outline-secondary">ดูบริการทั้งหมด</Button>
            </div>
          </section>

          {/* Strengths */}
          <section id="strengths" className="mt-5">
            <h2 className="text-center section-title reveal slide-up" style={{ fontSize: "clamp(1.6rem, 2.5vw, 2rem)" }}>
              จุดเด่นของเรา
            </h2>
            <p className="text-center text-secondary mx-auto reveal slide-up" style={{ maxWidth: 760, "--delay":"80ms" }}>
              เราผสานความเชี่ยวชาญทางกฎหมายเข้ากับความเฉียบแหลมทางการเงิน เพื่อมอบผลลัพธ์ที่ยอดเยี่ยม
            </p>

            <Row className="g-4 mt-1 stagger">
              <Col md={4}>
                <Card className="h-100 shadow-sm card-hover border-0 reveal slide-up">
                  <Card.Body className="text-center p-4">
                    <div className="display-6 mb-2 text-primary"><GoLaw /></div>
                    <Card.Title className="fw-semibold">ทนายทวงหนี้เฉพาะทาง</Card.Title>
                    <Card.Text className="text-secondary">
                      วางกลยุทธ์ เจรจา และดำเนินคดีครบวงจร มุ่งผลลัพธ์และความรวดเร็ว
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={4}>
                <Card className="h-100 shadow-sm card-hover border-0 reveal slide-up">
                  <Card.Body className="text-center p-4">
                    <div className="display-6 mb-2 text-success"><BsFileEarmarkText /></div>
                    <Card.Title className="fw-semibold">ทีม CPA จัดทำสำนวน</Card.Title>
                    <Card.Text className="text-secondary">
                      เตรียมเอกสารเพื่อใช้สิทธิประโยชน์ทางภาษีกรณีหนี้สูญอย่างถูกต้อง
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={4}>
                <Card className="h-100 shadow-sm card-hover border-0 reveal slide-up">
                  <Card.Body className="text-center p-4">
                    <div className="display-6 mb-2 text-info"><BsPeople /></div>
                    <Card.Title className="fw-semibold">ทีมสหสาขา</Card.Title>
                    <Card.Text className="text-secondary">
                      ทนาย · CPA · นักสืบ · นักข่าว ทำงานประสานกันเพื่อข้อมูลครบทุกมิติ
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
            </Row>

            <div className="text-center mt-4 reveal slide-up" style={{ "--delay":"120ms" }}>
              <span className="text-secondary small">
                <BsShieldCheck className="me-1" />
                เน้นความถูกต้อง โปร่งใส และการสื่อสารที่ชัดเจนในทุกขั้นตอน
              </span>
            </div>
          </section>

          {/* Services */}
          <section id="services" className="mt-5">
            <h2 className="text-center section-title reveal slide-up" style={{ fontSize: "clamp(1.6rem, 2.5vw, 2rem)" }}>
              บริการเฉพาะทาง
            </h2>
            <Row className="g-4 mt-1">
              <Col md={6}>
                <Card className="h-100 shadow-sm border-0 card-hover reveal slide-right">
                  <Card.Body className="p-4">
                    <Card.Title className="fs-4 fw-semibold">Legal Due Diligence (LDD)</Card.Title>
                    <Card.Text className="text-secondary">
                      ตรวจสอบสถานะทางกฎหมายเชิงลึกเพื่อการตัดสินใจด้านธุรกิจและการลงทุนอย่างมั่นใจ
                    </Card.Text>
                    <Button className="btn-ripple" variant="outline-primary" size="sm">อ่านรายละเอียด</Button>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={6}>
                <Card className="h-100 shadow-sm border-0 card-hover reveal slide-left">
                  <Card.Body className="p-4">
                    <Card.Title className="fs-4 fw-semibold">คดีครอบครัว: การสมรส / หย่า</Card.Title>
                    <Card.Text className="text-secondary">
                      ดูแลด้วยความรอบคอบและรักษาความเป็นส่วนตัว ตั้งแต่การให้คำปรึกษา
                      ไปจนถึงการดำเนินคดีและเจรจาไกล่เกลี่ย
                    </Card.Text>
                    <Button className="btn-ripple" variant="outline-primary" size="sm">อ่านรายละเอียด</Button>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          </section>

          {/* Mission */}
          <section id="mission" className="mt-5">
            <div className="p-4 p-md-5 rounded-4 bg-primary-subtle text-center reveal slide-up">
              <h2 className="section-title">พันธกิจของเรา</h2>
              <p className="mt-3 fs-5 text-secondary mx-auto" style={{ maxWidth: 820 }}>
                มอบโซลูชันทางกฎหมายที่เชื่อถือได้ มืออาชีพ และวัดผลได้
                โดยปรับให้เหมาะกับบริบทของลูกค้าแต่ละราย ยืนหยัดในมาตรฐานจริยธรรม
                ความโปร่งใส และความพึงพอใจของลูกค้าเป็นสำคัญ
              </p>
              <div className="d-flex justify-content-center gap-3">
                <Button className="btn-ripple" variant="primary">ติดต่อทีมงาน</Button>
                <Button className="btn-ripple" variant="outline-secondary">กรณีศึกษา</Button>
              </div>
            </div>
          </section>
        </Container>
      </main>

      {/* Mouse position for ripple (เล็ก ๆ น่ารักพอ) */}
      <script dangerouslySetInnerHTML={{__html:`
        document.addEventListener('pointerdown', (e) => {
          const t = e.target.closest('.btn-ripple');
          if(!t) return;
          const r = t.getBoundingClientRect();
          t.style.setProperty('--x', (e.clientX - r.left)+'px');
          t.style.setProperty('--y', (e.clientY - r.top)+'px');
        });
      `}} />
    </div>
  );
}
