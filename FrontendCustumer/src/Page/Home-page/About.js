function About() {
  const styles = {
    container: {
      backgroundColor: '#ffffff',
      minHeight: '100vh',
      padding: '80px 20px',
      fontFamily: '"Segoe UI", Tahoma, Geneva, Verdana, sans-serif'
    },
    maxWidth: {
      maxWidth: '1200px',
      margin: '0 auto'
    },
    header: {
      textAlign: 'center',
      marginBottom: '80px'
    },
    mainTitle: {
      fontSize: '3rem',
      fontWeight: '700',
      color: '#333',
      marginBottom: '20px',
      lineHeight: '1.2'
    },
    subtitle: {
      fontSize: '1.3rem',
      color: '#666',
      lineHeight: '1.6',
      maxWidth: '800px',
      margin: '0 auto'
    },
    highlight: {
      color: '#dc2626',
      fontWeight: '600'
    },
    content: {
      display: 'grid',
      gridTemplateColumns: '1fr',
      gap: '60px',
      marginBottom: '80px'
    },
    section: {
      textAlign: 'center'
    },
    sectionTitle: {
      fontSize: '2.2rem',
      fontWeight: '600',
      color: '#333',
      marginBottom: '30px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '10px'
    },
    sectionContent: {
      fontSize: '1.1rem',
      color: '#555',
      lineHeight: '1.8',
      maxWidth: '900px',
      margin: '0 auto'
    },
    companyName: {
      color: '#dc2626',
      fontWeight: '600'
    },
    statsContainer: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
      gap: '40px',
      marginTop: '60px'
    },
    statItem: {
      textAlign: 'center',
      padding: '40px 20px'
    },
    statNumber: {
      fontSize: '4rem',
      fontWeight: '700',
      color: '#dc2626',
      marginBottom: '10px',
      display: 'block'
    },
    statLabel: {
      fontSize: '1.2rem',
      color: '#333',
      fontWeight: '500',
      lineHeight: '1.4'
    },
    divider: {
      width: '100px',
      height: '4px',
      backgroundColor: '#dc2626',
      margin: '40px auto',
      borderRadius: '2px'
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.maxWidth}>
        {/* Header Section */}
        <div style={styles.header}>
          <h1 style={styles.mainTitle}>
            เกี่ยวกับเรา
          </h1>
          <p style={styles.subtitle}>
            มากกว่า <span style={styles.highlight}>50 ปี</span>แห่งประสบการณ์ในการให้บริการด้านบัญชี 
            การสอบบัญชี และให้คำปรึกษาทางการเงิน
          </p>
        </div>

        <div style={styles.divider}></div>

        {/* Main Content */}
        <div style={styles.content}>
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>
              🏢 เราคือใคร?
            </h2>
            <div style={styles.sectionContent}>
              <p>
                <span style={styles.companyName}>บริษัท สำนักงานอรอนงค์การบัญชีและสอบบัญชี จำกัด</span> 
                องค์กรที่มีประวัติศาสตร์ยาวนานกว่า 50 ปี ตั้งแต่ปี 2517 โดยคุณอรอนงค์ สหเกียรติมนตรี 
                และต่อเนื่องมาถึงทายาทรุ่นที่ 2 ในปัจจุบัน
              </p>
              <br />
              <p>
                เราเชี่ยวชาญด้านการทำบัญชี การสอบบัญชี การให้คำปรึกษาทางกฎหมายและภาษีอากร 
                พร้อมทีมงานมืออาชีพที่มีใบอนุญาตครบถ้วน มีสำนักงานตั้งอยู่ที่กรุงเทพมหานคร 
                และบริษัทในเครือ <span style={styles.companyName}>ไทย แทคซ์ แอนด์ ลอว์ จำกัด</span> 
                เพื่อให้บริการที่ครอบคลุมทุกด้าน
              </p>
            </div>
          </div>
        </div>

        <div style={styles.divider}></div>

        {/* Stats Section */}
        <div style={styles.statsContainer}>
          <div style={styles.statItem}>
            <span style={styles.statNumber}>50+</span>
            <div style={styles.statLabel}>
              ปีประสบการณ์<br />
              ในวงการบัญชี
            </div>
          </div>
          <div style={styles.statItem}>
            <span style={styles.statNumber}>CPA</span>
            <div style={styles.statLabel}>
              ทีมผู้เชี่ยวชาญ<br />
              ใบอนุญาตครบถ้วน
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default About;
