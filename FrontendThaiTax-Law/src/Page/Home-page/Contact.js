// ContactSection.jsx
import React from "react";
import { Container, Row, Col, Card, ListGroup, Button, Badge } from "react-bootstrap";
import { BsGeoAlt, BsTelephone, BsEnvelope, BsClock, BsCopy, BsArrowRight } from "react-icons/bs";

export default function ContactSection({
  company = "Thai Tax & Law",
  address = "123 ถนนสุขุมวิท แขวงคลองตัน เขตวัฒนา กรุงเทพมหานคร 10110",
  phone = "+66 2 123 4567",
  email = "contact@thaitaxlaw.co.th",
  hours = [
    { day: "จันทร์–ศุกร์", time: "09:00–18:00" },
    { day: "เสาร์", time: "10:00–16:00" },
    { day: "อาทิตย์/นักขัตฤกษ์", time: "ปิดทำการ" },
  ],
  // ใส่ URL แผนที่ของคุณได้เลย (แชร์จาก Google Maps → Embed a map → คัดลอก src)
  mapSrc = "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3875.731...ใส่ลิงก์ของคุณเอง..."
}) {
  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      alert("คัดลอกแล้วค่ะ");
    } catch {
      // fallback เงียบ ๆ
    }
  };

  const telHref = `tel:${phone.replace(/\s+/g, "")}`;
  const mailHref = `mailto:${email}`;

  return (
    <section style={{ padding: "64px 0", fontFamily: "Prompt, sans-serif" }}>
      <Container>
        <Row className="align-items-stretch g-4">
          {/* Left: Contact details */}
          <Col lg={5}>
            <Card className="h-100 shadow-sm border-0" style={{ borderRadius: 16 }}>
              <Card.Body className="p-4 p-md-5">
                <Badge bg="primary" className="mb-3" style={{ fontWeight: 600 }}>
                  ติดต่อเรา
                </Badge>
                <h2 className="mb-3" style={{ fontWeight: 800 }}>{company}</h2>
                <p className="text-muted mb-4">
                  ยินดีให้คำปรึกษา เบื้องต้นไม่มีค่าใช้จ่าย นัดหมายล่วงหน้าเพื่อความสะดวกค่ะ
                </p>

                <ListGroup variant="flush" className="mb-4">
                  <ListGroup.Item className="px-0 py-3">
                    <div className="d-flex">
                      <div className="me-3 mt-1"><BsGeoAlt size={20} /></div>
                      <div>
                        <div className="fw-semibold">ที่ตั้งบริษัท</div>
                        <div className="text-muted">{address}</div>
                      </div>
                    </div>
                  </ListGroup.Item>

                  <ListGroup.Item className="px-0 py-3">
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                      <div className="d-flex">
                        <div className="me-3 mt-1"><BsTelephone size={20} /></div>
                        <div>
                          <div className="fw-semibold">โทร</div>
                          <a href={telHref} className="text-decoration-none">{phone}</a>
                        </div>
                      </div>
                      <div className="d-flex gap-2">
                        <Button size="sm" variant="outline-primary" onClick={() => copy(phone)}>
                          <BsCopy className="me-2" />คัดลอก
                        </Button>
                        <Button size="sm" variant="primary" href={telHref}>
                          โทรเลย <BsArrowRight className="ms-2" />
                        </Button>
                      </div>
                    </div>
                  </ListGroup.Item>

                  <ListGroup.Item className="px-0 py-3">
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                      <div className="d-flex">
                        <div className="me-3 mt-1"><BsEnvelope size={20} /></div>
                        <div>
                          <div className="fw-semibold">อีเมล</div>
                          <a href={mailHref} className="text-decoration-none">{email}</a>
                        </div>
                      </div>
                      <div className="d-flex gap-2">
                        <Button size="sm" variant="outline-primary" onClick={() => copy(email)}>
                          <BsCopy className="me-2" />คัดลอก
                        </Button>
                        <Button size="sm" variant="primary" href={mailHref}>
                          เขียนอีเมล <BsArrowRight className="ms-2" />
                        </Button>
                      </div>
                    </div>
                  </ListGroup.Item>

                  <ListGroup.Item className="px-0 py-3">
                    <div className="d-flex">
                      <div className="me-3 mt-1"><BsClock size={20} /></div>
                      <div>
                        <div className="fw-semibold">เวลาทำการ</div>
                        <ul className="mb-0 text-muted" style={{ listStyle: "none", paddingLeft: 0 }}>
                          {hours.map((h, i) => (
                            <li key={i} className="d-flex justify-content-between">
                              <span>{h.day}</span>
                              <span>{h.time}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </ListGroup.Item>
                </ListGroup>

                <div className="d-flex gap-2">
                  <Button variant="primary" href={telHref}>
                    นัดหมายผ่านโทรศัพท์
                  </Button>
                  <Button variant="outline-secondary" href={mailHref}>
                    ส่งอีเมลสอบถาม
                  </Button>
                </div>
              </Card.Body>
            </Card>
          </Col>

          {/* Right: Map */}
          <Col lg={7}>
            <Card className="h-100 shadow-sm border-0 overflow-hidden" style={{ borderRadius: 16 }}>
              <Card.Body className="p-0" style={{ height: 420 }}>
                <iframe
                  title="Google Map"
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d479.701115758021!2d100.58516144694542!3d13.794992604565127!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x30e29d23e23da677%3A0x14a7d4d171d5a50c!2z4Liq4Liz4LiZ4Lix4LiB4LiH4Liy4LiZ4Lit4Lij4Lit4LiZ4LiH4LiE4LmM4LiB4Liy4Lij4Lia4Lix4LiN4LiK4Li14LmB4Lil4Liw4Liq4Lit4Lia4Lia4Lix4LiN4LiK4Li1!5e0!3m2!1sth!2sth!4v1758187232610!5m2!1sth!2sth"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  aria-label="แผนที่ตั้งบริษัท"
                />
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>

      {/* Schema.org เพิ่มโอกาสให้ค้นหาเจอ (ปรับค่าให้ตรงจริง) */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "LegalService",
          name: company,
          address: {
            "@type": "PostalAddress",
            streetAddress: address,
            addressCountry: "TH"
          },
          telephone: phone,
          email: email,
          openingHoursSpecification: hours
            .filter(h => !/ปิด/i.test(h.time))
            .map(h => ({
              "@type": "OpeningHoursSpecification",
              dayOfWeek: ["Monday","Tuesday","Wednesday","Thursday","Friday"], // ปรับตามจริงได้
              opens: "09:00",
              closes: "18:00"
            })),
        })
      }} />
    </section>
  );
}
