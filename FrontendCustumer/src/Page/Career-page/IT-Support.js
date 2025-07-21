//inspiration : https://jobs.coxenterprises.com/en/jobs/r202562783/lead-software-engineer/

import React, { useEffect } from "react";


function IT() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const isMobile = window.innerWidth <= 768;
  
  return (
    <div style={{
      minHeight: '100vh',
      background: '#f7fafd',
      fontFamily: 'Prompt, sans-serif',
      display: 'flex',
      flexDirection: isMobile ? 'column' : 'row',
      justifyContent: 'space-between',
      alignItems: 'stretch',
    }}>
      {/* Left Section */}
      <div style={{
        flex: 1,
        padding: isMobile ? '20px 20px 0 20px' : '72px 0 0 150px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-start',
      }}>
        {/* Breadcrumb */}
        <div style={{ 
          fontSize: isMobile ? 14 : 16, 
          color: '#7a8ca3', 
          marginBottom: isMobile ? 30 : 50, 
          marginTop: isMobile ? 20 : 50 
        }}>
          <a href="/" style={{ color: '#7a8ca3', textDecoration: 'none' }}>Home</a> / <a href="/careers" style={{ color: '#7a8ca3', textDecoration: 'none' }}>Careers</a> / <span style={{ color: '#7a8ca3' }}>IT Support (Intern)</span>
        </div>
        {/* Job Info */}
        <div style={{ 
          fontSize: isMobile ? 28 : 44, 
          fontWeight: 700, 
          color: '#222d3a', 
          marginBottom: 32,
          lineHeight: isMobile ? 1.3 : 1.2
        }}>IT Support (Intern)</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? 12 : 18, marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: isMobile ? 18 : 22 }}>📍</span>
            <span style={{ fontSize: isMobile ? 14 : 20, color: '#222d3a' }}>677/5 ซอย ลาดพร้าว 48
แขวงสามเสนนอก เขตห้วยขวาง
กรุงเทพมหานคร 10310</span>
          </div>
          <div style={{ display: 'flex', gap: 12, flexDirection: isMobile ? 'column' : 'row', alignItems: isMobile ? 'flex-start' : 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: isMobile ? 18 : 22 }}>📄</span>
              <span style={{ fontSize: isMobile ? 14 : 20, color: '#222d3a' }}>ระดับ : นักศึกษาฝึกงาน</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginLeft: isMobile ? 0 : 24 }}>
              <span style={{ fontSize: isMobile ? 18 : 22 }}>💼</span>
              <span style={{ fontSize: isMobile ? 14 : 20, color: '#222d3a' }}>หมวดหมู่งาน: เทคโนโลยี</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: isMobile ? 18 : 22 }}>🕒</span>
            <span style={{ fontSize: isMobile ? 14 : 20, color: '#222d3a' }}>จันทร์ - ศุกร์  : 8:30 - 17:30</span>
          </div>
        </div>
        {/* Apply Button & Icons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 16 : 24, marginBottom: 32, flexWrap: 'wrap' }}>
          <button style={{
            background: '#19b6f7',
            color: '#fff',
            fontSize: isMobile ? 18 : 22,
            fontWeight: 600,
            border: 'none',
            borderRadius: 32,
            padding: isMobile ? '14px 36px' : '18px 54px',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            letterSpacing: 1,
          }}>สมัครเลย</button>
        </div>
        {/* Footer Info */}
        <div style={{ 
          fontSize: isMobile ? 14 : 16, 
          color: '#1a232c', 
          marginTop: 32,
          lineHeight: isMobile ? 1.5 : 1.2
        }}>
          แผนก: IT &nbsp; | &nbsp; ประเภท: Full time, Day &nbsp; | &nbsp; ลางาน: 5% ของเวลาทำงาน
        </div>
        {/* Job Description Example */}
        <div style={{
          background: '#fff',
          borderRadius: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
          padding: isMobile ? '20px 16px' : '32px 36px',
          marginTop: 40,
          marginBottom: 40,
          maxWidth: isMobile ? '100%' : 1000,
          color: '#222d3a',
          fontSize: isMobile ? 16 : 18,
          resize: 'both',
          overflow: 'auto',
          minWidth: isMobile ? 'auto' : 320,
          minHeight: 200,
        }}>
          <div style={{ paddingLeft: isMobile ? 12 : 24, marginBottom: 0, marginTop: isMobile ? 12 : 24 }}>
            
            <div style={{ marginBottom: 8 }}>
              <strong>หน้าที่และความรับผิดชอบ</strong>
              <ul>
                <li>ให้คำปรึกษาและแก้ไขปัญหาด้าน IT เบื้องต้นแก่พนักงาน เช่น การใช้งานคอมพิวเตอร์ อุปกรณ์ต่อพ่วง โปรแกรมต่าง ๆ และระบบเครือข่าย</li>
                <li>ติดตั้งและดูแลอุปกรณ์คอมพิวเตอร์, เครื่องพิมพ์, และอุปกรณ์ IT อื่น ๆ</li>
                <li>ดูแลและบำรุงรักษาระบบเครือข่ายภายในองค์กร (LAN/Wi-Fi)</li>
                <li>ช่วยสำรองข้อมูลและดูแลความปลอดภัยของข้อมูล</li>
                <li>จัดทำเอกสารเกี่ยวกับการซ่อมบำรุงและการใช้งานอุปกรณ์ IT</li>
                <li>ประสานงานกับทีม IT อื่น ๆ หรือ Vendor ภายนอก ในกรณีเกิดปัญหาที่ต้องการความช่วยเหลือเพิ่มเติม</li>
                <li>งานอื่น ๆ ที่ได้รับมอบหมายจากหัวหน้างาน</li>
              </ul>
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>คุณสมบัติ</strong>
              <ul>
                <li>กำลังศึกษาอยู่ในระดับปริญญาตรี สาขาวิทยาการคอมพิวเตอร์, เทคโนโลยีสารสนเทศ, หรือสาขาอื่น ๆ ที่เกี่ยวข้อง</li>
                <li>มีความรู้พื้นฐานเกี่ยวกับอุปกรณ์คอมพิวเตอร์ ระบบเครือข่าย และโปรแกรมพื้นฐานที่ใช้ในองค์กร (Microsoft Office, Email, Antivirus ฯลฯ)</li>
                <li>มีทักษะในการแก้ไขปัญหาเบื้องต้น (Troubleshooting)</li>
                <li>สามารถสื่อสารและทำงานร่วมกับผู้อื่นได้ดี</li>
                <li>มีความรับผิดชอบและตรงต่อเวลา</li>
                <li>หากมีประสบการณ์ฝึกงานหรือกิจกรรมที่เกี่ยวข้อง จะได้รับการพิจารณาเป็นพิเศษ</li>
              </ul>
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>สวัสดิการ/ผลตอบแทน</strong>
              <ul>
                <li>เบี้ยเลี้ยง/ค่าตอบแทนระหว่างฝึกงาน</li>
                <li>ประสบการณ์การทำงานจริงกับทีม IT</li>
                <li>โอกาสในการเรียนรู้และพัฒนาในสายงาน IT</li>
                <li>ใบรับรองการฝึกงานหลังจบโครงการ</li>
              </ul>
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>วิธีการสมัคร</strong> กรุณาส่ง Resume/Portfolio และข้อมูลการติดต่อ มาที่ [อีเมลบริษัท]<br/>
              หรือสมัครผ่าน [ช่องทางสมัครงานของบริษัท]<br/>
              สอบถามรายละเอียดเพิ่มเติม โทร [เบอร์โทรศัพท์] หรือ [ช่องทางติดต่ออื่น ๆ]
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>หมายเหตุ:</strong> ระยะเวลาฝึกงาน [ระบุระยะเวลาฝึกงาน เช่น 3 เดือน 6 เดือน]<br/>
              เปิดรับสมัครตั้งแต่วันนี้ ถึง [ระบุวันสิ้นสุดการรับสมัคร]
            </div>
          </div>
        </div>
      </div>
      {/* Right Section (Image + Similar Jobs) */}
      <div
        style={{
          flex: isMobile ? 'none' : '0 0 30%',
          minWidth: isMobile ? 'auto' : 400,
          height: 'auto',
          position: isMobile ? 'relative' : 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          justifyContent: 'flex-start',
          background: 'none',
          overflow: 'visible',
          gap: isMobile ? 24 : 32,
          marginTop: isMobile ? 32 : 0, // เพิ่ม marginTop สำหรับ mobile
          order: 2, // ให้ Right Section อยู่ล่างสุดเสมอ
        }}
      >
        <img
          src="https://images.unsplash.com/photo-1515378791036-0648a3ef77b2?auto=format&fit=crop&w=900&q=80"
          alt="Job Visual"
          style={{
            position: isMobile ? 'relative' : 'absolute',
            right: 0,
            top: isMobile ? 0 : 100,
            width: '100%',
            height: isMobile ? 300 : 400,
            objectFit: 'cover',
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
        <div style={{
          marginTop: isMobile ? 24 : 640,
          marginRight: isMobile ? 0 : 150,
          width: isMobile ? '100%' : 500,
          background: '#eaf1fa',
          borderRadius: 20,
          padding: isMobile ? 16 : 28,
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
        }}>
          <div style={{
            fontSize: isMobile ? 20 : 24,
            fontWeight: 700,
            color: '#222d3a',
            marginBottom: isMobile ? 16 : 24,
          }}>
            งานที่คล้ายกัน
          </div>
          {/* Job Card 1 */}
          <div style={{
            background: '#fff',
            borderRadius: 12,
            padding: isMobile ? 12 : 18,
            marginBottom: 16,
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: isMobile ? 16 : 18 }}>Lead Systems Engineer</span>
              <span style={{ fontSize: isMobile ? 22 : 26, color: '#7a8ca3' }}>☆</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: isMobile ? 13 : 15, color: '#222d3a' }}>
              <span>📍 Atlanta GA</span>
              <span>💼 Hybrid work</span>
            </div>
          </div>
          {/* Job Card 2 */}
          <div style={{
            background: '#fff',
            borderRadius: 12,
            padding: isMobile ? 12 : 18,
            marginBottom: 16,
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: isMobile ? 16 : 18 }}>Lead Data Engineer</span>
              <span style={{ fontSize: isMobile ? 22 : 26, color: '#7a8ca3' }}>☆</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: isMobile ? 13 : 15, color: '#222d3a' }}>
              <span>📍 Atlanta GA</span>
              <span>💼 Hybrid work</span>
            </div>
          </div>
          {/* Job Card 3 */}
          <div style={{
            background: '#fff',
            borderRadius: 12,
            padding: isMobile ? 12 : 18,
            boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: isMobile ? 16 : 18 }}>Principal Software Engineer</span>
              <span style={{ fontSize: isMobile ? 22 : 26, color: '#7a8ca3' }}>☆</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: isMobile ? 13 : 15, color: '#222d3a' }}>
              <span>📍 Atlanta GA + 3 other locations</span>
              <span>💼 Hybrid work</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default IT;
