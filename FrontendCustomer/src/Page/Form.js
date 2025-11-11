import React, { useState, useRef } from "react";
import "../components/css/Main.css";
import axios from "axios";

const formStyle = {
  maxWidth: "1500px",
  margin: "0px auto",
  background: "#fff",
  borderRadius: "0px",
  boxShadow: "0 2px 16px rgba(0,0,0,0.07)",
  padding: "32px 24px",
  fontFamily: "'Sarabun', 'Prompt', 'Kanit', 'sans-serif'",
};

const labelStyle = {
  display: "block",
  marginBottom: "18px",
  color: "#222",
  fontWeight: 500,
  fontSize: "1rem",
};

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  border: "1px solid #e0e0e0",
  borderRadius: "8px",
  fontSize: "1rem",
  marginTop: "6px",
  background: "#fafbfc",
  outline: "none",
  boxSizing: "border-box",
  transition: "border 0.2s",
};

const textareaStyle = {
  ...inputStyle,
  minHeight: "80px",
  resize: "vertical",
};

const buttonStyle = {
  width: "100%",
  padding: "12px 0",
  background: "#1a73e8",
  color: "#fff",
  border: "none",
  borderRadius: "8px",
  fontSize: "1.1rem",
  fontWeight: 600,
  cursor: "pointer",
  marginTop: "0px",
  boxShadow: "0 1px 4px rgba(26,115,232,0.08)",
  transition: "background 0.2s",
};

const shakeAnimation = {
  animation: 'shake 0.5s ease-in-out',
};

// เพิ่ม CSS animation สำหรับการสั่น
const shakeKeyframes = `
@keyframes shake {
  0%, 100% { transform: translateX(0); }
  10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
  20%, 40%, 60%, 80% { transform: translateX(5px); }
}
`;

// เพิ่ม CSS animation ลงใน document head
if (typeof document !== 'undefined' && !document.getElementById('shake-animation')) {
  const style = document.createElement('style');
  style.id = 'shake-animation';
  style.textContent = shakeKeyframes;
  document.head.appendChild(style);
}



function Form({ defaultPosition }) {
  const [formData, setFormData] = useState({
    name: "",
    surname: "",
    email: "",
    position: defaultPosition || "",
    start: "",
    finish: "",
    phone: "",
    education: "",
    desc: "",
  });
  const [resumeFile, setResumeFile] = useState(null);
  const [transcriptFile, setTranscriptFile] = useState(null);
  const [dragActiveResume, setDragActiveResume] = useState(false);
  const [dragActiveTranscript, setDragActiveTranscript] = useState(false);
  const [showResumeError, setShowResumeError] = useState(false);
  const [showTranscriptError, setShowTranscriptError] = useState(false);
  const [resumeErrorMessage, setResumeErrorMessage] = useState('');
  const [transcriptErrorMessage, setTranscriptErrorMessage] = useState('');
  const [shakeResume, setShakeResume] = useState(false);
  const [shakeTranscript, setShakeTranscript] = useState(false);
  const resumeInputRef = useRef(null);
  const transcriptInputRef = useRef(null);

  // ฟังก์ชันตรวจสอบประเภทไฟล์
  const isValidFileType = (file) => {
    const allowedTypes = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'];
    const fileName = file.name.toLowerCase();
    return allowedTypes.some(type => fileName.endsWith(type));
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Resume
  const handleResumeFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (isValidFileType(file)) {
        setResumeFile(file);
        setShowResumeError(false); // รีเซ็ตข้อผิดพลาดเมื่อเลือกไฟล์
        setResumeErrorMessage('');
        setShakeResume(false); // รีเซ็ตการสั่น
      } else {
        // แสดงข้อผิดพลาดเมื่อไฟล์ไม่ใช่ประเภทที่รองรับ
        setShowResumeError(true);
        setResumeErrorMessage('กรุณาเลือกไฟล์ประเภท .pdf, .doc, .docx, .jpg, .jpeg, .png เท่านั้น');
        setShakeResume(true);
        setTimeout(() => setShakeResume(false), 500);
        // ล้างค่าใน input
        e.target.value = '';
      }
    }
  };
  const handleDragResume = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActiveResume(true);
    } else if (e.type === "dragleave") {
      setDragActiveResume(false);
    }
  };
  const handleDropResume = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActiveResume(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (isValidFileType(file)) {
        setResumeFile(file);
        setShowResumeError(false); // รีเซ็ตข้อผิดพลาดเมื่อเลือกไฟล์
        setResumeErrorMessage('');
        setShakeResume(false); // รีเซ็ตการสั่น
      } else {
        // แสดงข้อผิดพลาดเมื่อไฟล์ไม่ใช่ประเภทที่รองรับ
        setShowResumeError(true);
        setResumeErrorMessage('กรุณาเลือกไฟล์ประเภท .pdf, .doc, .docx, .jpg, .jpeg, .png เท่านั้น');
        setShakeResume(true);
        setTimeout(() => setShakeResume(false), 500);
      }
    }
  };
  const handleResumeDropzoneClick = () => {
    resumeInputRef.current.click();
  };
  // Transcript
  const handleTranscriptFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (isValidFileType(file)) {
        setTranscriptFile(file);
        setShowTranscriptError(false); // รีเซ็ตข้อผิดพลาดเมื่อเลือกไฟล์
        setTranscriptErrorMessage('');
        setShakeTranscript(false); // รีเซ็ตการสั่น
      } else {
        // แสดงข้อผิดพลาดเมื่อไฟล์ไม่ใช่ประเภทที่รองรับ
        setShowTranscriptError(true);
        setTranscriptErrorMessage('กรุณาเลือกไฟล์ประเภท .pdf, .doc, .docx, .jpg, .jpeg, .png เท่านั้น');
        setShakeTranscript(true);
        setTimeout(() => setShakeTranscript(false), 500);
        // ล้างค่าใน input
        e.target.value = '';
      }
    }
  };
  const handleDragTranscript = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActiveTranscript(true);
    } else if (e.type === "dragleave") {
      setDragActiveTranscript(false);
    }
  };
  const handleDropTranscript = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActiveTranscript(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (isValidFileType(file)) {
        setTranscriptFile(file);
        setShowTranscriptError(false); // รีเซ็ตข้อผิดพลาดเมื่อเลือกไฟล์
        setTranscriptErrorMessage('');
        setShakeTranscript(false); // รีเซ็ตการสั่น
      } else {
        // แสดงข้อผิดพลาดเมื่อไฟล์ไม่ใช่ประเภทที่รองรับ
        setShowTranscriptError(true);
        setTranscriptErrorMessage('กรุณาเลือกไฟล์ประเภท .pdf, .doc, .docx, .jpg, .jpeg, .png เท่านั้น');
        setShakeTranscript(true);
        setTimeout(() => setShakeTranscript(false), 500);
      }
    }
  };
  const handleTranscriptDropzoneClick = () => {
    transcriptInputRef.current.click();
  };

  const API_KEY = process.env.REACT_APP_API_KEY;

  const handleSubmit = async (e) => {
    e.preventDefault();

    // ตรวจสอบไฟล์ที่จำเป็น
    let hasError = false;
    if (!resumeFile) {
      setShowResumeError(true);
      setResumeErrorMessage('กรุณาเลือกไฟล์ Resume');
      setShakeResume(true);
      // รีเซ็ตการสั่นหลังจาก animation เสร็จ
      setTimeout(() => setShakeResume(false), 500);
      hasError = true;
    }
    if (!transcriptFile) {
      setShowTranscriptError(true);
      setTranscriptErrorMessage('กรุณาเลือกไฟล์ Transcript');
      setShakeTranscript(true);
      // รีเซ็ตการสั่นหลังจาก animation เสร็จ
      setTimeout(() => setShakeTranscript(false), 500);
      hasError = true;
    }

    // ถ้ามีข้อผิดพลาด ไม่ส่งฟอร์ม
    if (hasError) {
      return;
    }

    try {
      const fd = new FormData();
      fd.append("name", formData.name);
      fd.append("surname", formData.surname);
      fd.append("email", formData.email);

      const pos =
        (typeof defaultPosition === "string" && defaultPosition) ||
        (typeof formData.position === "string"
          ? formData.position
          : (formData.position?.value || formData.position?.label || ""));
      fd.append("position", pos);

      fd.append("start", formData.start);
      fd.append("finish", formData.finish);
      fd.append("phone", formData.phone);
      fd.append("education", formData.education);
      fd.append("desc", formData.desc || "");
      if (resumeFile) fd.append("resume", resumeFile);
      if (transcriptFile) fd.append("transcript", transcriptFile);

      await axios.post(
        `${process.env.REACT_APP_API_URL}/internship-applicants`, fd
      );
      alert("ส่งข้อมูลเรียบร้อยแล้ว!\nขอบคุณที่สมัคร");

    } catch (error) {
      alert("เกิดข้อผิดพลาดในการสร้างข้อมูล กรุณาลองใหม่อีกครั้ง");
    }

  };

  return (
    <div style={formStyle}>
      <form onSubmit={handleSubmit} autoComplete="off">
        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              ชื่อ:
              <input
                style={inputStyle}
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="กรุณาใส่ชื่อ"
              />
            </label>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              นามสกุล:
              <input
                style={inputStyle}
                type="text"
                name="surname"
                value={formData.surname}
                onChange={handleChange}
                required
                placeholder="กรุณาใส่นามสกุล"
              />
            </label>
          </div>
        </div>
        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              Email:
              <input
                style={inputStyle}
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="example@email.com"
              />
            </label>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              ตำแหน่งที่สนใจ:
              <select
                style={inputStyle}
                name="position"
                value={formData.position}
                onChange={handleChange}
                required
                disabled={!!defaultPosition}
              >
                <option value="" disabled>เลือกตำแหน่งที่สนใจ</option>
                <option value="IT Support">IT Support</option>
                <option value="Data Engineering">Data Engineering</option>
                <option value="Software Developer">Software Developer</option>
                <option value="Accountant">Accountant</option>
                <option value="อื่นๆ">อื่นๆ</option>
              </select>

            </label>
          </div>
        </div>
        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              วันที่เริ่มฝึกงาน:
              <input
                style={inputStyle}
                type="date"
                name="start"
                value={formData.start}
                onChange={handleChange}
                required
              />
            </label>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              วันที่สิ้นสุดการฝึกงาน:
              <input
                style={inputStyle}
                type="date"
                name="finish"
                value={formData.finish}
                onChange={handleChange}
                required
              />
            </label>
          </div>
        </div>
        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              เบอร์โทรศัพท์:
              <input
                style={inputStyle}
                type="text"
                name="phone"
                value={formData.phone}
                onChange={(e) => {
                  let value = e.target.value.replace(/\D/g, "");
                  if (value.length > 10) value = value.slice(0, 10);
                  if (value.length > 6) value = value.replace(/(\d{3})(\d{3})(\d{0,4})/, "$1-$2-$3");
                  else if (value.length > 3) value = value.replace(/(\d{3})(\d{0,3})/, "$1-$2");
                  setFormData({ ...formData, phone: value });
                }}
                required
                placeholder="085-xxx-xxxx"
                maxLength={12}
              />
            </label>
          </div>

          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              วุฒิการศึกษา:
              <select
                style={inputStyle}
                type="text"
                name="education"
                value={formData.education}
                onChange={handleChange}
                required
              >
                <option value="" disabled>เลือกวุฒิการศึกษา</option>
                <option value="ปวช.">ปวช.</option>
                <option value="ปวส.">ปวส.</option>
                <option value="ปริญญาตรี">ปริญญาตรี</option>
                <option value="ปริญญาโท">ปริญญาโท</option>
                <option value="ปริญญาเอก">ปริญญาเอก</option>
                <option value="อื่นๆ">อื่นๆ</option>
              </select>
            </label>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 10 }}>
          <div style={{ flex: 1, minWidth: 220, ...(shakeResume ? shakeAnimation : {}) }}>
            <label style={{ ...labelStyle, color: showResumeError ? '#ff0000' : '#222' }}>
              Resume:
              <div
                onDragEnter={handleDragResume}
                onDragOver={handleDragResume}
                onDragLeave={handleDragResume}
                onDrop={handleDropResume}
                style={{
                  border: showResumeError ? '2px solid #ff0000' : (dragActiveResume ? '2px solid #1a73e8' : '2px dashed #b0b0b0'),
                  borderRadius: 8,
                  padding: 24,
                  textAlign: 'center',
                  background: dragActiveResume ? '#e3f0fd' : '#fafbfc',
                  cursor: 'pointer',
                  marginTop: 6,
                  marginBottom: 8,
                  color: showResumeError ? '#ff0000' : '#222',
                  transition: 'border 0.2s, background 0.2s',
                }}
              >
                {resumeFile ? (
                  <span>ไฟล์ที่เลือก: {resumeFile.name}</span>
                ) : (
                  <span>ลากไฟล์ Resume มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์<br />(รองรับ .pdf, .doc, .docx, .jpg, .jpeg, .png)</span>
                )}
                <input
                  ref={resumeInputRef}
                  style={{ display: 'none' }}
                  type="file"
                  name="resume"
                  onChange={handleResumeFileChange}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                />
              </div>
              {showResumeError && (
                <div style={{ color: '#ff0000', fontSize: '0.9rem', marginTop: '4px' }}>
                  {resumeErrorMessage || 'กรุณาเลือกไฟล์ Resume'}
                </div>
              )}
            </label>
          </div>
          <div style={{ flex: 1, minWidth: 220, ...(shakeTranscript ? shakeAnimation : {}) }}>
            <label style={{ ...labelStyle, color: showTranscriptError ? '#ff0000' : '#222' }}>
              Transcript:
              <div
                onDragEnter={handleDragTranscript}
                onDragOver={handleDragTranscript}
                onDragLeave={handleDragTranscript}
                onDrop={handleDropTranscript}
                style={{
                  border: showTranscriptError ? '2px solid #ff0000' : (dragActiveTranscript ? '2px solid #1a73e8' : '2px dashed #b0b0b0'),
                  borderRadius: 8,
                  padding: 24,
                  textAlign: 'center',
                  background: dragActiveTranscript ? '#e3f0fd' : '#fafbfc',
                  cursor: 'pointer',
                  marginTop: 6,
                  marginBottom: 8,
                  color: showTranscriptError ? '#ff0000' : '#222',
                  transition: 'border 0.2s, background 0.2s',
                }}
              >
                {transcriptFile ? (
                  <span>ไฟล์ที่เลือก: {transcriptFile.name}</span>
                ) : (
                  <span>ลากไฟล์ Transcript มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์<br />(รองรับ .pdf, .doc, .docx, .jpg, .jpeg, .png)</span>
                )}
                <input
                  ref={transcriptInputRef}
                  style={{ display: 'none' }}
                  type="file"
                  name="transcript"
                  onChange={handleTranscriptFileChange}
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                />
              </div>
              {showTranscriptError && (
                <div style={{ color: '#ff0000', fontSize: '0.9rem', marginTop: '4px' }}>
                  {transcriptErrorMessage || 'กรุณาเลือกไฟล์ Transcript'}
                </div>
              )}
            </label>
          </div>
        </div>
        <label style={labelStyle}>
          รายละเอียดเพิ่มเติม:
          <textarea
            style={textareaStyle}
            name="desc"
            value={formData.desc}
            onChange={handleChange}
            rows={4}
            placeholder="กรุณาใส่รายละเอียดเพิ่มเติมเกี่ยวกับตัวคุณ (ถ้ามี)"
          />
        </label>

        <button type="submit" style={buttonStyle}>ส่งใบสมัคร</button>
      </form>
    </div>
  );
}

export default Form;
