import React, { useState, useEffect, useRef } from "react";

function LandingPage() {
  // --- Slides เป็น "วัตถุ" ต่อสไลด์: ตั้งค่าข้อความ/ปุ่ม/ตำแหน่ง/โอเวอร์เลย์แยกกันได้ ---
  const [slides, setSlides] = useState([
    {
      src: "https://scontent.fbkk12-6.fna.fbcdn.net/v/t39.30808-6/542756458_1406780907752134_8418352458254662707_n.jpg?_nc_cat=109&ccb=1-7&_nc_sid=833d8c&_nc_eui2=AeGJsrtQDakjo0INnJmiIT7Vqg8A7s9DIJeqDwDuz0Mgl_jsXbHb3p4hXl2dVUIApdkZkYDTG5_bsGMGS8T9ld4t&_nc_ohc=MNy15OpPYLsQ7kNvwERStA3&_nc_oc=Adlp66iz2QYZIYSOlArJ0tZ3cskz2FevAOqIQBFiCd0GnM3OxYHHoLMPO5S4yudTDFc&_nc_zt=23&_nc_ht=scontent.fbkk12-6.fna&_nc_gid=1AE0PDoe4BHQ5ObPjs1Cgg&oh=00_Afa-GjgEs_fuOWMU_QNwYKl1y-xPZ-EDFAtM1N0o4bKTeg&oe=68CECF15",
      tag: "บริการทวงหนี้",
      title: "ทนายความทวงหนี้โดยเฉพาะ",
      description:
        "ดำเนินการติดตามและทวงถามหนี้อย่างถูกต้องตามกฎหมาย ปกป้องสิทธิและผลประโยชน์ของคุณ",
      ctaText: "VIEW NOW",
      ctaHref: "#",
      hAlign: "left", // left | center | right
      vAlign: "top",  // top | middle | bottom
      overlay: 0.25,  // ค่าความทึบของเลเยอร์ทับรูป 0-1
      textColor: "#fff",
    },
    {
      src: "https://scontent.fbkk13-1.fna.fbcdn.net/v/t39.30808-6/532381812_1391915742571984_5097868938586017047_n.jpg?_nc_cat=108&ccb=1-7&_nc_sid=833d8c&_nc_eui2=AeFr0embhNT4JmiYIifmDYMy412fZXpPV4DjXZ9lek9XgDikRHMGm989VVqPgM5jzmWg8w2YiBkjeHypWhcCWtJ5&_nc_ohc=wxNDeuFWeEUQ7kNvwEg5IZX&_nc_oc=Admj_3wNEBhIhbgpNHeKngmQ_jz-73Neq9lASD0mfehoaT8dIGBA6LG8wdVSmfCkipE&_nc_zt=23&_nc_ht=scontent.fbkk13-1.fna&_nc_gid=EXS4ur7z0MVmLBh-r2_v4w&oh=00_AfYSqnN91LSeZYlS11oGCi6aPU7n0Db3KvOik4FXpxU72A&oe=68CEF2A1",
      tag: "กฎหมายหนี้สิน",
      title: "การทวงหนี้อย่างมืออาชีพ",
      description: "ทีมทนายความผู้เชี่ยวชาญช่วยบริหารจัดการหนี้ ทั้งในและนอกศาล เพื่อเพิ่มโอกาสในการได้รับชำระหนี้คืน",
      ctaText: "Read Guide",
      ctaHref: "#",
      hAlign: "center",
      vAlign: "middle",
      overlay: 0.35,
      textColor: "#fff",
    },
    {
      src: "https://scontent.fbkk9-3.fna.fbcdn.net/v/t39.30808-6/492554793_1298012765295616_4828764475061325651_n.jpg?stp=cp6_dst-jpg_tt6&_nc_cat=105&ccb=1-7&_nc_sid=833d8c&_nc_eui2=AeEHae0Vsc-At07VrxI7obtajDhVFqhs2GOMOFUWqGzYY7sS123qZ94lYW778RfpMjSzecra9QvPs5f3C36n2xe8&_nc_ohc=u00xE3ttLUoQ7kNvwEVvxuL&_nc_oc=Adl-mPWBaYPtFOxMT-F0ky4iwynPTec47C8fAwVKWCO0gKzZB39HuWTqKc4MaD26UIg&_nc_zt=23&_nc_ht=scontent.fbkk9-3.fna&_nc_gid=iXrlCZk0t5mw4vyPX9-4AA&oh=00_AfaRGwNQUkX2ClmC_WJaj2NYEOmU-Tx0xpDAqZOaRce5FA&oe=68CED614",
      tag: "ที่ปรึกษาทางกฎหมาย",
      title: "วางกลยุทธ์ติดตามหนี้",
      description: "ให้คำแนะนำทางกฎหมายและแนวทางทวงหนี้ที่เหมาะสมกับแต่ละกรณี เพื่อให้การทวงหนี้มีประสิทธิภาพและประหยัดเวลา",
      ctaText: "Explore",
      ctaHref: "#",
      hAlign: "right",
      vAlign: "bottom",
      overlay: 0.25,
      textColor: "#fff",
    },
  ]);

  // --- Helpers: เพิ่ม/แก้สไลด์แบบสะดวก ---
  function addSlide(newSlide) {
    // newSlide ควรมีอย่างน้อย { src }, ที่เหลือไม่ใส่ก็มีค่าเริ่มต้น
    setSlides((prev) => [
      ...prev,
      {
        tag: "",
        title: "",
        description: "",
        ctaText: "",
        ctaHref: "#",
        hAlign: "left",
        vAlign: "top",
        overlay: 0.25,
        textColor: "#fff",
        ...newSlide,
      },
    ]);
  }

  function updateSlideText(indexToUpdate, patch) {
    setSlides((prev) =>
      prev.map((s, i) => (i === indexToUpdate ? { ...s, ...patch } : s))
    );
  }

  // --- Carousel state ---
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setInterval(() => {
        setIndex((i) => (i + 1) % slides.length);
      }, 4000);
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isPlaying, slides.length]);

  function goTo(i) {
    const len = slides.length;
    if (len === 0) return;
    const next = ((i % len) + len) % len; // ป้องกันค่าติดลบ
    setIndex(next);
  }

  function togglePlay() {
    setIsPlaying((p) => !p);
  }

  // --- Utils สำหรับจัดตำแหน่งข้อความตาม hAlign / vAlign ---
  function computePositionStyle(hAlign = "left", vAlign = "top") {
    const base = { position: "absolute", zIndex: 2, maxWidth: "46%" };

    // แนวนอน
    if (hAlign === "center") {
      base.left = "50%";
      base.transform = "translateX(-50%)";
      base.textAlign = "center";
    } else if (hAlign === "right") {
      base.right = "6%";
      base.textAlign = "right";
    } else {
      base.left = "6%";
      base.textAlign = "left";
    }

    // แนวตั้ง
    if (vAlign === "middle") {
      base.top = "50%";
      base.transform = (base.transform || "") + " translateY(-50%)";
    } else if (vAlign === "bottom") {
      base.bottom = "10%";
    } else {
      base.top = "20%";
    }

    return base;
  }

  const active = slides[index] || {};

  return (
    <section
      aria-label="Hero carousel"
      style={{
        position: "relative",
        width: "100%",
        height: "100vh",
        minHeight: 420,
        overflow: "hidden",
        background: "#000",
        fontFamily: "Prompt, sans-serif",
      }}
    >
      {/* รูปภาพทุกสไลด์ */}
      <div style={{ position: "absolute", inset: 0 }}>
        {slides.map((s, i) => (
          <div
            key={i}
            aria-hidden={i === index ? "false" : "true"}
            style={{
              position: "absolute",
              inset: 0,
              backgroundPosition: "center",
              backgroundSize: "cover",
              backgroundRepeat: "no-repeat",
              transition: "opacity 800ms ease",
              zIndex: i === index ? 1 : 0,
              backgroundImage: `url(${s.src})`,
              opacity: i === index ? 1 : 0,
            }}
          />
        ))}

        {/* Overlay ทับรูป (ปรับความทึบได้ต่อสไลด์) */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background:
              "radial-gradient(80% 100% at 20% 0%, rgba(0,0,0,0.55), rgba(0,0,0,0) 60%)",
            opacity: 1,
            zIndex: 1,
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(0,0,0,1)",
            opacity: typeof active.overlay === "number" ? active.overlay : 0.25,
            zIndex: 1,
            transition: "opacity 300ms ease",
          }}
        />

        {/* กล่องข้อความ — เปลี่ยนไปตามสไลด์ */}
        <div
          style={{
            ...computePositionStyle(active.hAlign, active.vAlign),
            color: active.textColor || "#fff",
            textShadow: "0 8px 24px rgba(0,0,0,0.6)",
          }}
        >
          {active.tag ? (
            <p
              style={{
                letterSpacing: 2,
                fontSize: 12,
                marginBottom: 12,
                opacity: 0.9,
              }}
            >
              {active.tag}
            </p>
          ) : null}

          {active.title ? (
            <h1
              style={{
                fontSize: "2.8rem",
                margin: 0,
                lineHeight: 1.05,
                marginBottom: 12,
              }}
            >
              {active.title}
            </h1>
          ) : null}

          {active.description ? (
            <p style={{ opacity: 0.9, maxWidth: "90%", marginBottom: 18 }}>
              {active.description}
            </p>
          ) : null}

          {active.ctaText ? (
            <a
              href={active.ctaHref || "#"}
              style={{
                display: "inline-block",
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.65)",
                color: active.textColor || "#fff",
                padding: "10px 14px",
                borderRadius: 8,
                cursor: "pointer",
                fontWeight: 600,
                letterSpacing: 0.5,
                textDecoration: "none",
                backdropFilter: "blur(2px)",
              }}
            >
              {active.ctaText}
            </a>
          ) : null}
        </div>
      </div>

      {/* Controls */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 18,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 16,
          pointerEvents: "none",
          zIndex: 3,
        }}
      >
        <div style={{ display: "flex", gap: 30, pointerEvents: "auto" }}>
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => goTo(i)}
              aria-label={`Go to slide ${i + 1}`}
              style={{
                width: 12,
                height: 12,
                borderRadius: "50%",
                background: i === index ? "#fff" : "rgba(255,255,255,0.45)",
                border: "none",
                cursor: "pointer",
                transition: "transform 200ms, background 200ms",
                transform: i === index ? "scale(1.15)" : "scale(1)",
              }}
            />
          ))}
        </div>

        {/* <button
          onClick={togglePlay}
          aria-pressed={!isPlaying}
          style={{
            pointerEvents: "auto",
            background: "rgba(0,0,0,0.55)",
            color: "#fff",
            border: "1px solid rgba(255,255,255,0.12)",
            padding: "8px 12px",
            borderRadius: 20,
            cursor: "pointer",
          }}
        >
          {isPlaying ? "Pause" : "Play"}
        </button> */}
      </div>

      {/* ตัวอย่างการใช้งาน Helpers (ลบออกได้หลังทดสอบ) */}
      {/* 
        useEffect(() => {
          // เพิ่มสไลด์ใหม่หลัง 2 วิ (เดโม)
          const t = setTimeout(() => {
            addSlide({
              src: "https://images.unsplash.com/photo-1529107386315-e1a2ed48a620?q=80&w=2000&auto=format&fit=crop",
              tag: "NEW",
              title: "Add slide by code",
              description: "This slide was appended using addSlide(...)",
              ctaText: "Nice!",
              hAlign: "center",
              vAlign: "bottom",
              overlay: 0.3,
              textColor: "#fff",
            });
          }, 2000);

          // แก้ข้อความสไลด์ที่ 0
          updateSlideText(0, { title: "Updated Title ✨" });

          return () => clearTimeout(t);
        }, []);
      */}
    </section>
  );
}

export default LandingPage;
