//inspiration : https://jobs.coxenterprises.com/en/jobs/r202562783/lead-software-engineer/

import React, { useEffect, useState } from "react";
import Form from "../Form";

function DataEngineering() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [showModal, setShowModal] = useState(false);
  const isMobile = window.innerWidth <= 768;

  // Bootstrap 5 modal backdrop fix for React
  useEffect(() => {
    if (showModal) {
      document.body.classList.add("modal-open");
      const backdrop = document.createElement("div");
      backdrop.className = "modal-backdrop fade show";
      backdrop.style.zIndex = 1050;
      backdrop.id = "custom-bs5-backdrop";
      document.body.appendChild(backdrop);
    } else {
      document.body.classList.remove("modal-open");
      const backdrop = document.getElementById("custom-bs5-backdrop");
      if (backdrop) document.body.removeChild(backdrop);
    }
    return () => {
      document.body.classList.remove("modal-open");
      const backdrop = document.getElementById("custom-bs5-backdrop");
      if (backdrop) document.body.removeChild(backdrop);
    };
  }, [showModal]);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f7fafd",
        fontFamily: "Prompt, sans-serif",
        display: "flex",
        flexDirection: isMobile ? "column" : "row",
        justifyContent: "space-between",
        alignItems: "stretch",
      }}
    >
      {/* Bootstrap Modal */}
      {showModal && (
        <div
          className="modal fade show"
          tabIndex="-1"
          style={{
            display: "block",
            background: "rgba(0,0,0,0.3)",
            zIndex: 1060,
          }}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered"
            role="document"
            style={{
              maxWidth: 1500,
              width: "90%",
              height: "auto",
              borderRadius: 16,
            }}
          >
            <div
              className="modal-content"
              style={{ borderRadius: 16, minHeight: 400 }}
            >
              <div
                className="modal-header"
                style={{ borderBottom: "1px solid #e0e0e0" }}
              >
                <h5 className="modal-title">สมัครฝึกงาน Data Engineering</h5>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setShowModal(false)}
                ></button>
              </div>
              <div className="modal-body" style={{ padding: 0 }}>
                <Form />
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Left Section */}
      <div
        style={{
          flex: 1,
          padding: isMobile ? "20px 20px 0 20px" : "72px 0 0 150px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
        }}
      >
        {/* Breadcrumb */}
        <div
          style={{
            fontSize: isMobile ? 14 : 16,
            color: "#7a8ca3",
            marginBottom: isMobile ? 30 : 50,
            marginTop: isMobile ? 20 : 50,
          }}
        >
          <a href="/" style={{ color: "#7a8ca3", textDecoration: "none" }}>
            Home
          </a>{" "}
          /{" "}
          <a
            href="/careers"
            style={{ color: "#7a8ca3", textDecoration: "none" }}
          >
            Careers
          </a>{" "}
          / <span style={{ color: "#7a8ca3" }}>Data Engineering (Intern)</span>
        </div>
        {/* Job Info */}
        <div
          style={{
            fontSize: isMobile ? 28 : 44,
            fontWeight: 700,
            color: "#222d3a",
            marginBottom: 32,
            lineHeight: isMobile ? 1.3 : 1.2,
          }}
        >
          Data Engineering (Intern)
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: isMobile ? 12 : 18,
            marginBottom: 32,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: isMobile ? 18 : 22 }}>📍</span>
            <span style={{ fontSize: isMobile ? 14 : 20, color: "#222d3a" }}>
              677/5 ซอย ลาดพร้าว 48 แขวงสามเสนนอก เขตห้วยขวาง กรุงเทพมหานคร
              10310
            </span>
          </div>
          <div
            style={{
              display: "flex",
              gap: 12,
              flexDirection: isMobile ? "column" : "row",
              alignItems: isMobile ? "flex-start" : "center",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ fontSize: isMobile ? 18 : 22 }}>📄</span>
              <span style={{ fontSize: isMobile ? 14 : 20, color: "#222d3a" }}>
                ระดับ : นักศึกษาฝึกงาน
              </span>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                marginLeft: isMobile ? 0 : 24,
              }}
            >
              <span style={{ fontSize: isMobile ? 18 : 22 }}>💼</span>
              <span style={{ fontSize: isMobile ? 14 : 20, color: "#222d3a" }}>
                หมวดหมู่งาน: เทคโนโลยี
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: isMobile ? 18 : 22 }}>🕒</span>
            <span style={{ fontSize: isMobile ? 14 : 20, color: "#222d3a" }}>
              จันทร์ - ศุกร์ : 8:30 - 17:30
            </span>
          </div>
        </div>
        {/* Apply Button & Icons */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: isMobile ? 16 : 24,
            marginBottom: 32,
            flexWrap: "wrap",
          }}
        >
          <button
            style={{
              background: "#19b6f7",
              color: "#fff",
              fontSize: isMobile ? 18 : 22,
              fontWeight: 600,
              border: "none",
              borderRadius: 32,
              padding: isMobile ? "14px 36px" : "18px 54px",
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
              letterSpacing: 1,
            }}
            onClick={() => setShowModal(true)}
          >
            สมัครเลย
          </button>
        </div>
        {/* Footer Info */}
        <div
          style={{
            fontSize: isMobile ? 14 : 16,
            color: "#1a232c",
            marginTop: 32,
            lineHeight: isMobile ? 1.5 : 1.2,
          }}
        >
          แผนก: IT &nbsp; | &nbsp; ประเภท: Full time, Day &nbsp; | &nbsp; ลางาน:
          5% ของเวลาทำงาน
        </div>
        {/* Job Description Example */}
        <div
          style={{
            background: "#fff",
            borderRadius: 16,
            boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
            padding: isMobile ? "20px 16px" : "32px 36px",
            marginTop: 40,
            marginBottom: 40,
            maxWidth: isMobile ? "100%" : 1000,
            color: "#222d3a",
            fontSize: isMobile ? 16 : 18,
            resize: "both",
            overflow: "auto",
            minWidth: isMobile ? "auto" : 320,
            minHeight: 200,
          }}
        >
          <div
            style={{
              paddingLeft: isMobile ? 12 : 24,
              marginBottom: 0,
              marginTop: isMobile ? 12 : 24,
            }}
          >
            <div style={{ marginBottom: 8 }}>
              <strong>หน้าที่และความรับผิดชอบ</strong>
              <ul>
                <li>
                  มีส่วนร่วมในการออกแบบ พัฒนา และดูแลระบบ Data Pipeline:
                  ช่วยทีมในการสร้างและปรับปรุงกระบวนการนำเข้า จัดเก็บ
                  และประมวลผลข้อมูลจากแหล่งต่างๆ
                </li>
                <li>
                  สนับสนุนการจัดการและดูแลฐานข้อมูล:
                  เรียนรู้และช่วยเหลือในการจัดการฐานข้อมูลเชิงสัมพันธ์
                  (Relational Database) และฐานข้อมูล NoSQL
                </li>
                <li>
                  ดูแลคุณภาพและความถูกต้องของข้อมูล:
                  ทำงานร่วมกับทีมเพื่อตรวจสอบและแก้ไขปัญหาที่เกี่ยวกับคุณภาพของข้อมูล
                </li>
                <li>
                  เรียนรู้และใช้งานเครื่องมือและเทคโนโลยี Data Engineering:
                  ทำความคุ้นเคยกับเครื่องมือ เช่น SQL, Python, ETL tools (เช่น
                  Airflow, dbt) และแพลตฟอร์มคลาวด์ (เช่น AWS, GCP, Azure)
                </li>
                <li>
                  จัดทำเอกสารประกอบ: ช่วยจัดทำเอกสารสำหรับ Data Pipeline,
                  โครงสร้างข้อมูล และกระบวนการทำงานต่างๆ
                </li>
                <li>
                  ประสานงานกับทีมที่เกี่ยวข้อง: ทำงานร่วมกับ Data Scientists,
                  Data Analysts และทีมพัฒนาอื่นๆ
                  เพื่อทำความเข้าใจความต้องการของข้อมูล
                </li>
                <li>
                  งานอื่นๆ ที่ได้รับมอบหมายจากหัวหน้างาน:
                  เรียนรู้และสนับสนุนงานที่เกี่ยวข้องกับ Data Engineering
                  ตามความเหมาะสม
                </li>
              </ul>
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>คุณสมบัติ</strong>
              <ul>
                <li>
                  กำลังศึกษาอยู่ในระดับปริญญาตรี: สาขาวิทยาการคอมพิวเตอร์,
                  วิศวกรรมคอมพิวเตอร์, สถิติ, คณิตศาสตร์, เทคโนโลยีสารสนเทศ
                  หรือสาขาอื่น ๆ ที่เกี่ยวข้อง
                </li>
                <li>
                  มีความรู้พื้นฐานด้านการเขียนโปรแกรม: โดยเฉพาะ Python
                  หรือภาษาอื่นๆ ที่เกี่ยวข้องกับการจัดการข้อมูล
                </li>
                <li>
                  มีความเข้าใจพื้นฐานเกี่ยวกับฐานข้อมูล: ทั้ง SQL
                  และแนวคิดของฐานข้อมูล
                </li>
                <li>
                  สนใจใน Big Data และ Data Processing:
                  มีความกระตือรือร้นที่จะเรียนรู้และทำงานกับข้อมูลขนาดใหญ่
                </li>
                <li>
                  มีทักษะในการแก้ไขปัญหา (Problem-solving skills):
                  สามารถคิดวิเคราะห์และหาวิธีแก้ไขปัญหาได้อย่างมีเหตุผล
                </li>
                <li>
                  มีความรับผิดชอบและตรงต่อเวลา:
                  มุ่งมั่นในการทำงานที่ได้รับมอบหมาย
                </li>
                <li>
                  หากมีประสบการณ์: การเข้าร่วมโปรเจกต์ส่วนตัว,
                  โปรเจกต์ในชั้นเรียน หรือกิจกรรมที่เกี่ยวข้องกับการจัดการข้อมูล
                  จะได้รับการพิจารณาเป็นพิเศษ
                </li>
              </ul>
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>สวัสดิการ/ผลตอบแทน</strong>
              <ul>
                <li>เบี้ยเลี้ยง/ค่าตอบแทน ระหว่างฝึกงาน</li>
                <li>
                  ประสบการณ์การทำงานจริง กับทีม Data Engineering ที่มีประสบการณ์
                </li>
                <li>
                  โอกาสในการเรียนรู้และพัฒนา ทักษะด้าน Data Engineering
                  ที่เป็นที่ต้องการในตลาด
                </li>
                <li>คำแนะนำและการดูแลอย่างใกล้ชิด จากพี่เลี้ยง</li>
                <li>ใบรับรองการฝึกงาน หลังจบโครงการ</li>
              </ul>
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>วิธีการสมัคร</strong> กรุณาส่ง Resume/CV และ Portfolio
              (ถ้ามี) พร้อมข้อมูลการติดต่อของคุณ มาที่ [อีเมลบริษัท]
              <br />
              หรือสมัครผ่าน [ช่องทางสมัครงานของบริษัท]
              <br />
              สอบถามรายละเอียดเพิ่มเติมได้ที่ โทร [เบอร์โทรศัพท์] หรือ
              [ช่องทางติดต่ออื่นๆ เช่น Line OA, Facebook Page]
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>หมายเหตุ:</strong> ระยะเวลาฝึกงาน [ระบุระยะเวลาฝึกงาน เช่น
              3 เดือน 6 เดือน]
              <br />
              เปิดรับสมัครตั้งแต่วันนี้ ถึง [ระบุวันสิ้นสุดการรับสมัคร]
            </div>
          </div>
        </div>
      </div>
      {/* Right Section (Image + Similar Jobs) */}
      <div
        style={{
          flex: isMobile ? "none" : "0 0 30%",
          minWidth: isMobile ? "auto" : 400,
          height: "auto",
          position: isMobile ? "relative" : "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          justifyContent: "flex-start",
          background: "none",
          overflow: "visible",
          gap: isMobile ? 24 : 32,
          marginTop: isMobile ? 32 : 0, // เพิ่ม marginTop สำหรับ mobile
          order: 2, // ให้ Right Section อยู่ล่างสุดเสมอ
        }}
      >
        <img
          src="https://cdn.prod.website-files.com/64fef88ee8b22d3d21b715a2/65853d9764548e4eeac17557_All%20You%20Need%20to%20Know%20about%20Data%20Engineering.webp"
          alt="Job Visual"
          style={{
            position: isMobile ? "relative" : "absolute",
            right: 0,
            top: isMobile ? 0 : 100,
            width: "100%",
            height: isMobile ? 300 : 400,
            objectFit: "cover",
            borderTopRightRadius: 0,
            borderTopLeftRadius: isMobile ? 8 : 150,
            borderBottomRightRadius: 0,
            borderBottomLeftRadius: 8,
            minHeight: isMobile ? 300 : 470,
            maxHeight: isMobile ? 300 : 520,
            zIndex: 1,
          }}
        />
        {/* Similar Jobs */}
        <div
          style={{
            marginTop: isMobile ? 24 : 640,
            marginRight: isMobile ? 0 : 150,
            width: isMobile ? "100%" : 500,
            background: "#eaf1fa",
            borderRadius: 20,
            padding: isMobile ? 16 : 28,
            boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
          }}
        >
          <div
            style={{
              fontSize: isMobile ? 20 : 24,
              fontWeight: 700,
              color: "#222d3a",
              marginBottom: isMobile ? 16 : 24,
            }}
          >
            งานที่คล้ายกัน
          </div>
          {/* Job Card 1 */}
          <div
            style={{
              background: "#fff",
              borderRadius: 12,
              padding: isMobile ? 12 : 18,
              marginBottom: 16,
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <a
              href="/careers/it-support"
              style={{ textDecoration: "none", color: "#222d3a" }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontWeight: 600, fontSize: isMobile ? 16 : 18 }}>
                  IT-Support
                </span>
                <span
                  style={{ fontSize: isMobile ? 22 : 26, color: "#7a8ca3" }}
                >
                  ☆
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: isMobile ? 13 : 16,
                  color: "#222d3a",
                }}
              >
                <span>📍 กรุงเทพฯ</span>
                <span>💼 จันทร์-ศุกร์</span>
              </div>
            </a>
          </div>
          {/* Job Card 2 */}
          <div
            style={{
              background: "#fff",
              borderRadius: 12,
              padding: isMobile ? 12 : 18,
              marginBottom: 16,
              boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <a
              href="/careers/software-developer"
              style={{ textDecoration: "none", color: "#222d3a" }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span style={{ fontWeight: 600, fontSize: isMobile ? 16 : 18 }}>
                  Software Developer
                </span>
                <span
                  style={{ fontSize: isMobile ? 22 : 26, color: "#7a8ca3" }}
                >
                  ☆
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: isMobile ? 13 : 16,
                  color: "#222d3a",
                }}
              >
                <span>📍 กรุงเทพฯ</span>
                <span>💼 จันทร์-ศุกร์</span>
              </div>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DataEngineering;
