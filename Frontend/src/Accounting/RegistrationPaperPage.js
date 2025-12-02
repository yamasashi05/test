import React, { useRef, useState } from "react";
import { useParams } from "react-router-dom";
import html2pdf from "html2pdf.js";
import { Button } from "react-bootstrap";

import RegistrationPaper from "./RegistrationPaper";

export default function RegistrationPaperPage() {
  // ยังรับ id ไว้ เผื่ออยากใช้ log เช็ค
  const { id } = useParams();
  const [copyType, setCopyType] = useState("ต้นฉบับ");
  const pdfRef = useRef();

  const downloadPDF = () => {
    if (!pdfRef.current) return;

    html2pdf()
      .from(pdfRef.current)
      .set({
        filename: `registration-${id || "doc"}.pdf`,
        html2canvas: { scale: 2 },
        jsPDF: { unit: "mm", format: "a4" },
      })
      .save();
  };

  return (
    <>
      {/* แถบปุ่มด้านบน */}
      <div className="no-print d-flex gap-2 mb-3">
        <Button onClick={() => window.print()} variant="primary">
          พิมพ์
        </Button>

        <Button onClick={downloadPDF} variant="success">
          ดาวน์โหลด PDF
        </Button>

        <button
          className={`btn ${
            copyType === "ต้นฉบับ" ? "btn-primary" : "btn-outline-primary"
          }`}
          onClick={() => setCopyType("ต้นฉบับ")}
        >
          ต้นฉบับ
        </button>

        <button
          className={`btn ${
            copyType === "สำเนา" ? "btn-primary" : "btn-outline-primary"
          }`}
          onClick={() => setCopyType("สำเนา")}
        >
          สำเนา
        </button>
      </div>

      {/* ส่วนเนื้อเอกสาร ใช้ RegistrationPaper ซึ่งจะไปดึงข้อมูลเองตาม id ใน URL */}
      <div ref={pdfRef}>
        <RegistrationPaper copyType={copyType} />
      </div>
    </>
  );
}
