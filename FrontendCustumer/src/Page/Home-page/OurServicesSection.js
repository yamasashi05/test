import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';

// Hook สำหรับตรวจสอบขนาดหน้าจอ
const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkIsMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    checkIsMobile();
    window.addEventListener('resize', checkIsMobile);

    return () => window.removeEventListener('resize', checkIsMobile);
  }, []);

  return isMobile;
};


function OurServicesSection() {
  const [activeTab, setActiveTab] = useState('ด้านกฎหมาย');
  const [tabAnimating, setTabAnimating] = useState(false);
  const timeoutRef = useRef(null);
  const [visibleCards, setVisibleCards] = useState([]);
  const isMobile = useIsMobile();

  const courseCategories = {
    'ด้านกฎหมาย': [
      {
        title: "งานกฎหมายธุรกิจ",
        description: "ปูเส้นทางสู่ความสำเร็จให้ธุรกิจของคุณ ด้วยรากฐานทางกฎหมายที่มั่นคง",
        level: "All level",
        rating: 3.5,
        duration: "12h 56m",
        lectures: 15,
        image: 'business-law.webp',
        color: "#FF9500",
        link: "/services/business-law"
      },
      {
        title: "งานกฎหมายภาษีอากร",
        description: "บริหารจัดการภาษีอย่างมีประสิทธิภาพ เพื่อผลประโยชน์สูงสุดขององค์กร",
        level: "Beginner",
        rating: 4.5,
        duration: "18h 30m",
        lectures: 24,
        image: 'tax-law.webp',
        color: "#007AFF",
        link: "/services/tax-law"
      },
      {
        title: "งานอรรถคดีและบังคับคดี",
        description: "ปกป้องสิทธิ์และผลประโยชน์ของคุณอย่างเต็มที่ในทุกขั้นตอนของกระบวนการยุติธรรม",
        level: "Beginner",
        rating: 4.5,
        duration: "18h 30m",
        lectures: 24,
        image: 'litigation.webp',
        color: "#007AFF",
        link: "/services/litigation"
      },
      {
        title: "งานกฎหมายอื่น ๆ ที่เกี่ยวกับการค้าและบุคคล",
        description: "ก้าวทันโลกธุรกิจและการใช้ชีวิตในยุคดิจิทัล ด้วยบริการกฎหมายที่ครอบคลุม",
        level: "Beginner",
        rating: 4.5,
        duration: "18h 30m",
        lectures: 24,
        image: 'other-law.webp',
        color: "#007AFF",
        link: "/services/other-law"
      },
      {
        title: "งาน Transfer Pricing",
        description: "จัดการธุรกรรมในกลุ่มบริษัทอย่างโปร่งใส ป้องกันความเสี่ยงด้านภาษีระหว่างประเทศ",
        level: "Beginner",
        rating: 4.5,
        duration: "18h 30m",
        lectures: 24,
        image: 'transfer-pricing.webp',
        color: "#007AFF",
        link: "/services/transfer-pricing"
      }
      ,
      {
        title: "บริการจัดทำพินัยกรรม",
        description: "วางแผนมรดกอย่างรอบคอบ ส่งต่อความปรารถนาและความห่วงใยถึงคนที่คุณรัก",
        level: "Beginner",
        rating: 4.5,
        duration: "18h 30m",
        lectures: 24,
        image: 'testament.webp',
        color: "#007AFF",
        link: "/services/testament"
      }
      ,
      {
        title: "บริการด้านอรรถคดี (ต่อสู้ในชั้นศาล) คดีแพ่งสามัญ",
        description: "บริการด้านอรรถคดี(ต่อสู้ในชั้นศาล) คดีแพ่งสามัญ",
        level: "Beginner",
        rating: 4.5,
        duration: "18h 30m",
        lectures: 24,
        image: 'civil-litigation.webp',
        color: "#007AFF",
        link: "/services/civil-litigation"
      }
      ,
      {
        title: "บริการทำสัญญาหย่า",
        description: "ก้าวสู่บทใหม่ของชีวิตอย่างราบรื่นและเป็นธรรมที่สุด",
        level: "Beginner",
        rating: 4.5,
        duration: "18h 30m",
        lectures: 24,
        image: 'divorce.webp',
        color: "#007AFF",
        link: "/services/divorce"
      }
    ],
    'จัดทำบัญชีและเงินเดือน': [
      {
        title: "บริการจัดทำบัญชี",
        description: "เปลี่ยนเรื่องบัญชีที่ซับซ้อนให้เป็นเรื่องง่าย เพื่อให้คุณมีเวลาโฟกัสกับการเติบโตของธุรกิจ",
        level: "Beginner",
        rating: 4.0,
        duration: "18h 56m",
        lectures: 99,
        image: 'accounting.webp',
        color: "#00D4FF",
        link: "/services/accounting"
      },
      {
        title: "บริการจัดทำเงินเดือน",
        description: "บริหารจัดการเงินเดือนและบุคลากรอย่างมืออาชีพ ถูกต้อง แม่นยำ และเป็นความลับ",
        level: "Beginner",
        rating: 4.8,
        duration: "15h 20m",
        lectures: 45,
        image: 'payroll.webp',
        color: "#F7DF1E",
        link: "/services/payroll"
      }
    ],
    'ตรวจสอบบัญชี': [
      {
        title: "บริการตรวจสอบงบการเงิน",
        description: "สร้างความเชื่อมั่นสูงสุดให้แก่ผู้มีส่วนได้เสีย ด้วยการรับรองงบการเงินจากผู้สอบบัญชีรับอนุญาต",
        level: "Beginner",
        rating: 4.5,
        duration: "9h 56m",
        lectures: 65,
        image: "statement-audit.webp",
        color: "#FF3B30",
        link: "/services/statement-audit"
      },
      {
        title: "บริการสอบทานงบการเงิน",
        description: "เพิ่มความน่าเชื่อถือให้ข้อมูลงบการเงินระหว่างกาล ด้วยบริการสอบทานอย่างมืออาชีพ",
        level: "All level",
        rating: 4.7,
        duration: "22h 15m",
        lectures: 78,
        image: "statement-review.webp",
        color: "#31A8FF",
        link: "/services/statement-review"
      }
      ,
      {
        title: "บริการตรวจสอบการซื้อกิจการ",
        description: "ตัดสินใจทางธุรกิจครั้งสำคัญอย่างรอบคอบ ด้วยข้อมูลเชิงลึกที่ตรวจสอบแล้ว",
        level: "All level",
        rating: 4.7,
        duration: "22h 15m",
        lectures: 78,
        image: "due-diligence.webp",
        color: "",
        link: "/services/due-diligence"
      }
      ,
      {
        title: "บริการตรวจสอบพิเศษ",
        description: "ตัดสินใจทางธุรกิจครั้งสำคัญอย่างรอบคอบ ด้วยข้อมูลเชิงลึกที่ตรวจสอบแล้ว",
        level: "All level",
        rating: 4.7,
        duration: "22h 15m",
        lectures: 78,
        image: "special-audit.webp",
        color: "",
        link: "/services/special-audit"
      }
      ,
      {
        title: "บริการที่ปรึกษาบัญชี และ บริการที่เกี่ยวเนื่อง",
        description: "นำทางความท้าทายด้านบัญชีและการเงิน ด้วยคำแนะนำจากผู้เชี่ยวชาญ",
        level: "All level",
        rating: 4.7,
        duration: "22h 15m",
        lectures: 78,
        image: "accounting-advisory.webp",
        color: "",
        link: "/services/accounting-advisory"
      }
    ],
    'ตรวจสอบภายใน': [
      {
        title: "บริการงานตรวจสอบภายใน",
        description: "เปลี่ยนการตรวจสอบภายในให้เป็นเครื่องมือขับเคลื่อนธุรกิจและบริหารความเสี่ยงเชิงรุก",
        level: "Beginner",
        rating: 4.5,
        duration: "5h 56m",
        lectures: 32,
        image: "internal-audit.webp",
        color: "#FF6B6B",
        link: "/services/internal-audit"
      },
      {
        title: "บริการงานประเมินระบบการควบคุมภายใน (IPO)",
        description: "เตรียมความพร้อมสู่การเป็นบริษัทจดทะเบียน ด้วยระบบควบคุมภายในที่ได้มาตรฐาน",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "ipo.webp",
        color: "#4ECDC4",
        link: "/services/ipo"
      }
      ,
      {
        title: "บริการงานประเมินตนเองเกี่ยวกับมาตรการต่อต้านทุจริตคอร์รัปชัน",
        description: "แสดงจุดยืนที่ชัดเจนในการต่อต้านการทุจริต และยกระดับภาพลักษณ์องค์กรสู่มาตรฐานสากล",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "cac.webp",
        color: "#4ECDC4",
        link: "/services/cac"
      }
      ,
      {
        title: "บริการงานการสอบทานและประเมินความเชื่อมั่นในคุณภาพงานตรวจสอบภายใน",
        description: "ยกระดับคุณภาพและความน่าเชื่อถือของหน่วยงานตรวจสอบภายในสู่มาตรฐานสากล",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "qar.webp",
        color: "#4ECDC4",
        link: "/services/qar"
      }
      ,
      {
        title: "บริการงานประเมินระบบ IT",
        description: "ปกป้องสินทรัพย์ดิจิทัลและขับเคลื่อนธุรกิจด้วยระบบ IT ที่มั่นคงและปลอดภัย",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "it-audit.webp",
        color: "#4ECDC4",
        link: "/services/it-audit"
      }
      ,
      {
        title: "บริการงานพัฒนาระบบ",
        description: "วางรากฐานและพัฒนาระบบงานที่ใช่ ตอบโจทย์ธุรกิจในวันนี้และอนาคต",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "system-development.webp",
        color: "#4ECDC4",
        link: "/services/system-development"
      }
      ,
      {
        title: "บริการงานพัฒนาธุรกิจ",
        description: "ปลดล็อกศักยภาพและสร้างการเติบโตอย่างยั่งยืนให้ธุรกิจของคุณ",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "business-development.webp",
        color: "#4ECDC4",
        link: "/services/business-development"
      }
      ,
      {
        title: "บริการงานตรวจสอบพิเศษ",
        description: "ค้นหาความจริงและปกป้ององค์กรของคุณเมื่อมีสัญญาณการทุจริต",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "special-audit.webp",
        color: "#4ECDC4",
        link: "/services/special-investigation"
      }
      ,
      {
        title: "บริการรายงาน ESG",
        description: "สร้างความยั่งยืนให้ธุรกิจและตอบสนองความคาดหวังของนักลงทุนยุคใหม่",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "esg-reporting.webp",
        color: "#4ECDC4",
        link: "/services/esg-reporting"
      }
      ,
      {
        title: "บริการรายงาน Carbon Footprint",
        description: "วัดผลและบริหารจัดการการปล่อยก๊าซเรือนกระจก เพื่อก้าวสู่ธุรกิจคาร์บอนต่ำ",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "carbon-footprint.webp",
        color: "#4ECDC4",
        link: "/services/carbon-footprint"
      },
      {
        title: "บริการ Due Diligence",
        description: "ตัดสินใจลงทุนอย่างมั่นใจ ลดความเสี่ยงที่ไม่คาดคิด ด้วยข้อมูลเชิงลึกรอบด้าน",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "due-diligence.webp",
        color: "#4ECDC4",
        link: "/services/due-diligence"
      }
      ,
      {
        title: "บริการที่ปรึกษาจัดตั้งหน่วยงานตรวจสอบภายใน",
        description: "สร้างหน่วยงานตรวจสอบภายในที่แข็งแกร่งและเปี่ยมประสิทธิภาพจากจุดเริ่มต้น",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "in-house.webp",
        color: "#4ECDC4",
        link: "/services/in-house"
      }
      ,
      {
        title: "บริการการกำกับดูแลและจัดการการใช้งานเทคโนโลยีปัญญาประดิษฐ์",
        description: "ควบคุมความเสี่ยงและปลดล็อกคุณค่าจาก AI ด้วยกรอบการกำกับดูแลที่รัดกุม",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "ai-governance.webp",
        color: "#4ECDC4",
        link: "/services/ai-governance"
      }
      ,
      {
        title: "บริการประเมินความพร้อมการกำกับดูแลปัญญาประดิษฐ์",
        description: "สำรวจความพร้อมและวางแผนการเดินทางสู่การกำกับดูแล AI ที่มีประสิทธิภาพ",
        level: "Intermediate",
        rating: 4.3,
        duration: "12h 40m",
        lectures: 56,
        image: "ai-gra.webp",
        color: "#4ECDC4",
        link: "/services/ai-gra"
      }
      
    ],
    'พัฒนาเว็บไซต์และไอที': [
      {
        title: "บริการออกแบบและพัฒนาเว็บไซต์",
        description: "สร้างตัวตนที่โดดเด่นบนโลกออนไลน์ ด้วยเว็บไซต์ที่สะท้อนความเป็นแบรนด์ของคุณ",
        level: "Advanced",
        rating: 4.6,
        duration: "25h 30m",
        lectures: 89,
        image: "web-service.webp",
        color: "#50E3C2",
        link: "/services/web-service"
      },
      {
        title: "บริการรับฝากพื้นที่เว็บไซต์และโดเมน",
        description: "วางรากฐานให้บ้านดิจิทัลของคุณ ด้วยพื้นที่ที่มั่นคงและชื่อที่จดจำง่าย",
        level: "Intermediate",
        rating: 4.4,
        duration: "20h 15m",
        lectures: 67,
        image: "web-hosting.webp",
        color: "#B8E986",
        link: "/services/web-hosting"
      }
      ,
      {
        title: "บริการดูแลเว็บไซต์และการตลาดออนไลน์",
        description: "ต่อยอดเว็บไซต์ของคุณให้เป็นเครื่องมือทางการตลาดที่ทรงพลังและสร้างรายได้",
        level: "Intermediate",
        rating: 4.4,
        duration: "20h 15m",
        lectures: 67,
        image: "web-maintenance.webp",
        color: "#B8E986",
        link: "/services/web-maintenance"
      }
      ,
      
    ]
  };

  // Animation effect when tab changes
  useEffect(() => {
    if (tabAnimating) {
      timeoutRef.current = setTimeout(() => {
        setTabAnimating(false);
      }, 350); // match transition duration
    }
    return () => clearTimeout(timeoutRef.current);
  }, [tabAnimating]);

  // Staggered animation for cards
  useEffect(() => {
    if (!tabAnimating) {
      setVisibleCards([]);
      const cards = courseCategories[activeTab] || [];
      cards.forEach((_, idx) => {
        setTimeout(() => {
          setVisibleCards((prev) => {
            if (prev.includes(idx)) return prev;
            return [...prev, idx];
          });
        }, 100 * idx + 100); // 100ms delay per card
      });
    }
    // eslint-disable-next-line
  }, [activeTab, tabAnimating]);

  const handleTabChange = (category) => {
    if (activeTab !== category) {
      setTabAnimating(true);
      setVisibleCards([]);
      setTimeout(() => {
        setActiveTab(category);
      }, 200); // fade out before changing content
    }
  };

  return (
    <div style={{ background: '#f8f8faff', padding: isMobile ? '80px 0' : '4vw 0', fontFamily: 'Prompt, sans-serif' }}>
      <div style={{ maxWidth: isMobile ? '1200px' : '85vw', margin: '0 auto', padding: isMobile ? '0 16px' : '0 1.5vw' }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: isMobile ? '60px' : '3vw' }}>
          <h2 style={{
            fontSize: isMobile ? '3.5rem' : '2.8vw',
            fontWeight: 700,
            color: '#2d3a4b',
            marginBottom: isMobile ? '16px' : '1vw',
            letterSpacing: isMobile ? '-1px' : '-0.06vw'
          }}>
            บริการของเรา
          </h2>
          <motion.div
              initial={{ width: 0 }}
              whileInView={{ width: "120px" }}
              transition={{ duration: 1, delay: 0.5 }}
              viewport={{ once: true }}
              className="mx-auto mb-4"
              style={{
                height: isMobile ? "4px" : "0.25vw",
                background: "#ff5d5dff",
                borderRadius: isMobile ? "2px" : "0.125vw",
              }}
            />
          <p style={{
            fontSize: isMobile ? '1.1rem' : '1.1vw',
            color: '#6c6f7dff',
            margin: 0
          }}>
            บริการของเราได้รับการออกแบบมาเพื่อช่วยให้คุณประสบความสำเร็จในทุกด้านของธุรกิจและการเงิน
          </p>
          <motion.div />
        </div>

        {/* Tab Navigation */}
        <div style={{
          background: '#ffdedeff',
          borderRadius: isMobile ? '16px' : '1vw',
          padding: isMobile ? '8px' : '0.5vw',
          marginBottom: isMobile ? '50px' : '2.5vw',
          display: 'flex',
          flexWrap: 'wrap',
          gap: isMobile ? '15px' : '0.8vw',
          justifyContent: 'center'
        }}>
          {Object.keys(courseCategories).map((category) => (
            <button
              key={category}
              onClick={() => handleTabChange(category)}
              style={{
                background: activeTab === category ? '#ff5959ff' : 'transparent',
                color: activeTab === category ? '#fff' : '#ba4242ff',
                border: 'none',
                borderRadius: isMobile ? '8px' : '0.5vw',
                padding: isMobile ? '12px 24px' : '0.7vw 1.4vw',
                fontSize: isMobile ? '1rem' : '1vw',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                outline: 'none'
              }}
              
            >
              {category}
            </button>
          ))}
        </div>

        {/* Course Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'repeat(auto-fit, minmax(280px, 1fr))' : 'repeat(auto-fit, minmax(15vw, 1fr))',
            gap: isMobile ? '25px' : '1.5vw',
            maxWidth: isMobile ? '900px' : '60vw',
            margin: '0 auto',
            opacity: tabAnimating ? 0 : 1,
            transform: tabAnimating ? (isMobile ? 'translateY(20px)' : 'translateY(1.2vw)') : 'translateY(0)',
            transition: 'opacity 0.35s cubic-bezier(.4,0,.2,1), transform 0.35s cubic-bezier(.4,0,.2,1)'
          }}
        >
          {(courseCategories[activeTab] || []).map((course, idx) => (
            <a
              key={idx}
              href={course.link}
              style={{
                textDecoration: 'none',
                color: 'inherit',
                display: 'block',
                height: '100%'
              }}
            >
              <div
                style={{
                  background: '#fff',
                  borderRadius: isMobile ? '16px' : '1vw',
                  overflow: 'hidden',
                  boxShadow: isMobile ? '0 4px 20px rgba(0,0,0,0.08)' : '0 0.25vw 1.2vw rgba(0,0,0,0.08)',
                  transition: 'all 0.5s cubic-bezier(.4,0,.2,1)',
                  cursor: 'pointer',
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  opacity: visibleCards.includes(idx) ? 1 : 0,
                  transform: visibleCards.includes(idx)
                    ? 'translateY(0) scale(1)'
                    : (isMobile ? 'translateY(40px) scale(0.96)' : 'translateY(2.4vw) scale(0.96)'),
                  pointerEvents: visibleCards.includes(idx) ? 'auto' : 'none',
                  zIndex: visibleCards.includes(idx) ? 1 : 0
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = isMobile ? 'translateY(-8px) scale(1.03)' : 'translateY(-0.5vw) scale(1.03)';
                  e.currentTarget.style.boxShadow = isMobile ? '0 12px 40px rgba(0,0,0,0.15)' : '0 0.7vw 2.4vw rgba(0,0,0,0.15)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = visibleCards.includes(idx)
                    ? 'translateY(0) scale(1)'
                    : (isMobile ? 'translateY(40px) scale(0.96)' : 'translateY(2.4vw) scale(0.96)');
                  e.currentTarget.style.boxShadow = isMobile ? '0 4px 20px rgba(0,0,0,0.08)' : '0 0.25vw 1.2vw rgba(0,0,0,0.08)';
                }}
              >
                {/* ...existing code for image/icon and content... */}
                {course.image ? (
                  <div style={{
                    height: isMobile ? '200px' : '12vh',
                    background: course.image && !course.image.startsWith('http') && !course.image.startsWith('https')
                      ? `url(${require('../../image/services/' + course.image)}) center center/cover no-repeat`
                      : `url(${course.image}) center center/cover no-repeat`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      right: 0,
                      width: isMobile ? '100px' : '6vw',
                      height: isMobile ? '100px' : '6vw',
                      background: `radial-gradient(circle, ${course.color}30 0%, transparent 70%)`,
                      transform: isMobile ? 'translate(30px, -30px)' : 'translate(1.8vw, -1.8vw)'
                    }} />
                  </div>
                ) : (
                  <div style={{
                    height: isMobile ? '200px' : '12vh',
                    background: `linear-gradient(135deg, ${course.color}20 0%, ${course.color}40 100%)`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                    overflow: 'hidden'
                  }}>
                    <span style={{
                      fontSize: isMobile ? '4rem' : '2.4vw',
                      opacity: 0.8
                    }}>
                      {course.image}
                    </span>
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      right: 0,
                      width: isMobile ? '100px' : '6vw',
                      height: isMobile ? '100px' : '6vw',
                      background: `radial-gradient(circle, ${course.color}30 0%, transparent 70%)`,
                      transform: isMobile ? 'translate(30px, -30px)' : 'translate(1.8vw, -1.8vw)'
                    }} />
                  </div>
                )}
                <div style={{ padding: isMobile ? '24px' : '1.4vw' }}>
                  <div style={{ marginBottom: isMobile ? '12px' : '0.7vw' }}>
                    {/* <span style={{
                      background: course.level === 'Beginner' ? '#e8f5e8' : 
                                 course.level === 'Intermediate' ? '#fff3cd' : 
                                 course.level === 'Advanced' ? '#f8d7da' : '#e3f2fd',
                      color: course.level === 'Beginner' ? '#155724' : 
                             course.level === 'Intermediate' ? '#856404' : 
                             course.level === 'Advanced' ? '#721c24' : '#0d47a1',
                      padding: '4px 12px',
                      borderRadius: '12px',
                      fontSize: '0.85rem',
                      fontWeight: 500
                    }}>
                      {course.level}
                    </span>
                    <span style={{
                      float: 'right',
                      color: '#dc3545',
                      fontSize: '1.2rem',
                      cursor: 'pointer'
                    }}>
                      ♡
                    </span> */}
                  </div>
                  <h4 style={{
                    fontSize: isMobile ? '1.25rem' : '1vw',
                    fontWeight: 600,
                    color: '#2d3a4b',
                    marginBottom: isMobile ? '8px' : '0.5vw',
                    lineHeight: 1.3
                  }}>
                    {course.title}
                  </h4>
                  <p style={{
                    color: '#6c757d',
                    fontSize: isMobile ? '0.9rem' : '0.8vw',
                    lineHeight: 1.5,
                    marginBottom: isMobile ? '16px' : '1vw'
                  }}>
                    {course.description}
                  </p>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: isMobile ? '8px' : '0.5vw',
                    marginBottom: isMobile ? '16px' : '1vw'
                  }}>
                    {/* <div style={{ color: '#ffc107' }}>
                      {'★'.repeat(Math.floor(course.rating))}
                      {course.rating % 1 !== 0 && '☆'}
                    </div>
                    <span style={{ color: '#6c757d', fontSize: '0.9rem' }}>
                      {course.rating}/5.0
                    </span>
                  </div>
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: '#6c757d',
                    fontSize: '0.85rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ color: '#dc3545' }}>🕒</span>
                      {course.duration}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ color: '#fd7e14' }}>📚</span>
                      {course.lectures} lectures
                    </div> */}
                  </div>
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

export default OurServicesSection;
