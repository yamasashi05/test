// src/pages/NotFoundPage.jsx
import React from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import "./NotFoundPage.css";

export default function NotFoundPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <main className="nf" role="main" aria-labelledby="nf-title">
      <div className="nf-card" data-testid="not-found">
        <div className="nf-code" aria-hidden="true">404</div>
        <h1 id="nf-title" className="nf-title">ไม่พบหน้าที่คุณต้องการ</h1>
        <p className="nf-desc">
          เส้นทาง <code className="nf-code-inline">{pathname}</code> ไม่มีอยู่หรืออาจถูกย้ายไปแล้วค่ะ
        </p>

        <div className="nf-actions">
          <button
            type="button"
            className="nf-btn"
            onClick={() => navigate(-1)}
          >
            ↩︎ ย้อนกลับ
          </button>
          <Link to="/" className="nf-btn nf-primary">
            ไปหน้าแรก
          </Link>
        </div>
      </div>
    </main>
  );
}
