import React from "react";
// https://jobs.coxenterprises.com/en/jobs/r202562783/lead-software-engineer/

function IT() {
  return (
    <div style={{
      minHeight: '100vh',
      background: '#f7fafd',
      fontFamily: 'Prompt, sans-serif',
      display: 'flex',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'stretch',
    }}>
      {/* Left Section */}
      <div style={{
        flex: 1,
        padding: '72px 0 0 150px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-start',
      }}>
        {/* Breadcrumb */}
        <div style={{ fontSize: 16, color: '#7a8ca3', marginBottom: 50, marginTop: 50 }}>
          <a href="/" style={{ color: '#7a8ca3', textDecoration: 'none' }}>Home</a> / <a href="/careers" style={{ color: '#7a8ca3', textDecoration: 'none' }}>Careers</a> / <span style={{ color: '#7a8ca3' }}>IT Support (Intern)</span>
        </div>
        {/* Job Info */}
        <div style={{ marginBottom: 12, fontSize: 15, color: '#7a8ca3' }}>Job # r202561128</div>
        <div style={{ fontSize: 44, fontWeight: 700, color: '#222d3a', marginBottom: 32 }}>IT Support (Intern)</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 22 }}>📍</span>
            <span style={{ fontSize: 20, color: '#222d3a' }}>Atlanta, GA - 1200 Peachtree St, Suite 100</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 22 }}>📄</span>
            <span style={{ fontSize: 20, color: '#222d3a' }}>Job Level: Manager/Senior Manager</span>
            <span style={{ fontSize: 22, marginLeft: 24 }}>💼</span>
            <span style={{ fontSize: 20, color: '#222d3a' }}>Job Category: Editorial & Newsroom</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 22 }}>🕒</span>
            <span style={{ fontSize: 20, color: '#222d3a' }}>Mon - Fri  : 8:30 - 17:30</span>
          </div>
        </div>
        {/* Apply Button & Icons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 32 }}>
          <button style={{
            background: '#19b6f7',
            color: '#fff',
            fontSize: 22,
            fontWeight: 600,
            border: 'none',
            borderRadius: 32,
            padding: '18px 54px',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            letterSpacing: 1,
          }}>APPLY NOW</button>
          <span style={{ fontSize: 32, color: '#222d3a' }}>☆</span>
          <span style={{ fontSize: 32, color: '#222d3a' }}>🔗</span>
        </div>
        {/* Footer Info */}
        <div style={{ fontSize: 16, color: '#1a232c', marginTop: 32 }}>
          Cox Division: Cox Enterprises &nbsp; | &nbsp; Type: Full time, Day &nbsp; | &nbsp; Travel: Yes, 5% of the time
        </div>
        {/* Job Description Example */}
        <div style={{
          background: '#fff',
          borderRadius: 16,
          boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
          padding: '32px 36px',
          marginTop: 40,
          marginBottom: 40,
          maxWidth: 1000,
          color: '#222d3a',
          fontSize: 18,
          resize: 'both',
          overflow: 'auto',
          minWidth: 320,
          minHeight: 200,
        }}>
          <div style={{ paddingLeft: 24, marginBottom: 0, marginTop: 24 }}>
            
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
      {/* Right Section (Image) */}
      <div style={{
        flex: '0 0 30%',
        minWidth: 400,
        position: 'relative',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'flex-end',
        background: 'none',
        overflow: 'visible',
        
      }}>
        <img
          src="https://images.unsplash.com/photo-1515378791036-0648a3ef77b2?auto=format&fit=crop&w=900&q=80"
          alt="Job Visual"
          style={{
            
            position: 'absolute',
            right: 0,
            top: 100,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderTopRightRadius: 0,
            borderTopLeftRadius: 150,
            borderBottomRightRadius: 0,
            borderBottomLeftRadius: 8,
            minHeight: 400,
            maxHeight: 520,
            zIndex: 1,
          }}
        />
      </div>
    </div>
  );
}

export default IT;
