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



function Form() {
  const [formData, setFormData] = useState({
    name: "",
    surname: "",
    email: "",
    position: "",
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
  const resumeInputRef = useRef(null);
  const transcriptInputRef = useRef(null);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Resume
  const handleResumeFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setResumeFile(e.target.files[0]);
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
      setResumeFile(e.dataTransfer.files[0]);
    }
  };
  const handleResumeDropzoneClick = () => {
    resumeInputRef.current.click();
  };
  // Transcript
  const handleTranscriptFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setTranscriptFile(e.target.files[0]);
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
      setTranscriptFile(e.dataTransfer.files[0]);
    }
  };
  const handleTranscriptDropzoneClick = () => {
    transcriptInputRef.current.click();
  };

  const API_KEY = process.env.REACT_APP_API_KEY;

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      // ส่งเฉพาะข้อมูลฟอร์ม (ไม่แนบไฟล์)
      await axios.post(
        "http://192.168.0.158:3000/api/internship-applicants",
        formData,
        { headers: { "Content-Type": "application/json" } }
      );
      alert("ส่งข้อมูลเรียบร้อยแล้ว!\nขอบคุณที่สมัคร");
      // setFormData({
      //   name: "",
      //   surname: "",
      //   email: "",
      //   position: "",
      //   start: "",
      //   finish: "",
      //   phone: "",
      //   education: "",
      //   desc: "",
      // });
      // setResumeFile(null);
      // setTranscriptFile(null);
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
              Name:
              <input
                style={inputStyle}
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="Enter name"
              />
            </label>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              Surname:
              <input
                style={inputStyle}
                type="text"
                name="surname"
                value={formData.surname}
                onChange={handleChange}
                required
                placeholder="Enter surname"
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
              Position:
              <input
                style={inputStyle}
                type="text"
                name="position"
                value={formData.position}
                onChange={handleChange}
                required
                placeholder="Enter position"
              />
            </label>
          </div>
        </div>
        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              Start:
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
              Finish:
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
              Phone:
              <input
                style={inputStyle}
                type="text"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                required
                placeholder="08xxxxxxxx"
              />
            </label>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              Education:
              <input
                style={inputStyle}
                type="text"
                name="education"
                value={formData.education}
                onChange={handleChange}
                required
                placeholder="Enter education"
              />
            </label>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 10 }}>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              Resume:
              <div
                onDragEnter={handleDragResume}
                onDragOver={handleDragResume}
                onDragLeave={handleDragResume}
                onDrop={handleDropResume}
                onClick={handleResumeDropzoneClick}
                style={{
                  border: dragActiveResume ? '2px solid #1a73e8' : '2px dashed #b0b0b0',
                  borderRadius: 8,
                  padding: 24,
                  textAlign: 'center',
                  background: dragActiveResume ? '#e3f0fd' : '#fafbfc',
                  cursor: 'pointer',
                  marginTop: 6,
                  marginBottom: 8,
                  color: '#222',
                  transition: 'border 0.2s, background 0.2s',
                }}
              >
                {resumeFile ? (
                  <span>ไฟล์ที่เลือก: {resumeFile.name}</span>
                ) : (
                  <span>ลากไฟล์ Resume มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์<br/>(รองรับ .pdf, .doc, .docx, .jpg, .jpeg, .png)</span>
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
            </label>
          </div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <label style={labelStyle}>
              Transcript:
              <div
                onDragEnter={handleDragTranscript}
                onDragOver={handleDragTranscript}
                onDragLeave={handleDragTranscript}
                onDrop={handleDropTranscript}
                onClick={handleTranscriptDropzoneClick}
                style={{
                  border: dragActiveTranscript ? '2px solid #1a73e8' : '2px dashed #b0b0b0',
                  borderRadius: 8,
                  padding: 24,
                  textAlign: 'center',
                  background: dragActiveTranscript ? '#e3f0fd' : '#fafbfc',
                  cursor: 'pointer',
                  marginTop: 6,
                  marginBottom: 8,
                  color: '#222',
                  transition: 'border 0.2s, background 0.2s',
                }}
              >
                {transcriptFile ? (
                  <span>ไฟล์ที่เลือก: {transcriptFile.name}</span>
                ) : (
                  <span>ลากไฟล์ Transcript มาวางที่นี่ หรือคลิกเพื่อเลือกไฟล์<br/>(รองรับ .pdf, .doc, .docx, .jpg, .jpeg, .png)</span>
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
            </label>
          </div>
        </div>
        <label style={labelStyle}>
          Description:
          <textarea
            style={textareaStyle}
            name="desc"
            value={formData.desc}
            onChange={handleChange}
            rows={4}
            placeholder="Additional information or questions (if any)"
          />
        </label>
        
        <button type="submit" style={buttonStyle}>ส่งใบสมัคร</button>
      </form>
    </div>
  );
}

export default Form;
