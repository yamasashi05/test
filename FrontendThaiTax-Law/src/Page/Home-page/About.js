// ThaiTaxLawPage.jsx
import React, { useState, useEffect } from "react";
import "bootstrap/dist/css/bootstrap.min.css";
import {
  Navbar,
  Nav,
  Container,
  Button,
  Row,
  Col,
  Card,
} from "react-bootstrap";

export default function ThaiTaxLawPage() {
  // ใช้ data-bs-theme ของ Bootstrap 5.3 เพื่อสลับโหมด
  const [theme, setTheme] = useState("light");

  useEffect(() => {
    document.documentElement.setAttribute("data-bs-theme", theme);
  }, [theme]);

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", fontFamily: "Prompt, sans-serif", marginTop: "50px" }}>
      

      {/* --- Main --- */}
      <main style={{ flexGrow: 1 }}>
        <Container className="py-5 py-md-6">
          {/* Hero */}
          <section className="text-center mx-auto" style={{ maxWidth: 860 }}>
            <h1 className="fw-black lh-sm" style={{ fontSize: "clamp(2rem, 4vw, 3rem)" }}>
              Thai Tax &amp; Law <br /> พันธมิตรทางกฎหมายที่คุณวางใจได้
            </h1>
            <p className="mt-3 text-secondary fs-5">
              Thai Tax &amp; Law เป็นบริษัทกฎหมายชั้นนำที่เชี่ยวชาญด้านการติดตามทวงหนี้และบริการทางกฎหมายที่ครอบคลุม ทีมงานผู้เชี่ยวชาญมากประสบการณ์ของเรามุ่งมั่นที่จะนำเสนอโซลูชั่นที่มีประสิทธิภาพและประสิทธิผลแก่ลูกค้าของเรา
            </p>
          </section>

          {/* Strengths */}
          <section className="mt-5 mt-lg-6">
            <h2 className="text-center fw-bold" style={{ fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>
              จุดเด่นของเรา
            </h2>
            <p className="text-center text-secondary mx-auto" style={{ maxWidth: 760 }}>
              ราผสานความเชี่ยวชาญทางกฎหมายเข้ากับความเฉียบแหลมทางการเงิน <br />เพื่อมอบผลลัพธ์ที่ยอดเยี่ยม จุดแข็งของเราประกอบด้วย
            </p>

            <Row className="g-4 mt-2">
              {[
                "Debt Collection Lawyers",
                "CPAs for Case Files",
                "Multidisciplinary Expert Team",
              ].map((title) => (
                <Col key={title} md={4}>
                  <Card className="h-100 shadow-sm">
                    <Card.Body className="text-center">
                      <Card.Title className="fw-semibold">{title}</Card.Title>
                    </Card.Body>
                  </Card>
                </Col>
              ))}
            </Row>

            <p className="text-center text-secondary mx-auto mt-4" style={{ maxWidth: 760 }}>
              Our team comprises skilled lawyers, certified public accountants (CPAs), experienced investigators,
              and seasoned journalists, ensuring a comprehensive approach to every case.
            </p>
          </section>

          {/* Specialized Services */}
          <section className="mt-5 mt-lg-6">
            <h2 className="text-center fw-bold" style={{ fontSize: "clamp(1.5rem, 2.5vw, 2rem)" }}>
              Specialized Services
            </h2>

            <Row className="g-4 mt-2">
              <Col md={6}>
                <Card className="h-100 shadow-sm">
                  <Card.Body>
                    <Card.Title className="fs-4 fw-semibold">Legal Due Diligence</Card.Title>
                    <Card.Text className="text-secondary">
                      We provide thorough legal due diligence services to help you make informed business decisions.
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={6}>
                <Card className="h-100 shadow-sm">
                  <Card.Body>
                    <Card.Title className="fs-4 fw-semibold">Family Law Cases</Card.Title>
                    <Card.Text className="text-secondary">
                      Expert handling of sensitive family law cases, including marriage and divorce matters,
                      with discretion and professionalism.
                    </Card.Text>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
          </section>

          {/* Mission */}
          <section className="mt-5 mt-lg-6">
            <div className="p-4 p-md-5 rounded-4 bg-primary-subtle text-center">
              <h2 className="fw-bold">Our Mission</h2>
              <p className="mt-3 fs-5 text-secondary mx-auto" style={{ maxWidth: 760 }}>
                Our mission is to provide reliable, professional, and effective legal solutions tailored to meet
                the unique needs of each client. We are committed to upholding the highest standards of integrity
                and client satisfaction.
              </p>
            </div>
          </section>
        </Container>
      </main>

      
    </div>
  );
}
