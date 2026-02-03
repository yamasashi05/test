const fs = require('fs');
const path = require('path');

// 1. ตั้งชื่อไฟล์ฟอนต์ต้นทาง และไฟล์ JSON ปลายทาง
const fontFileName = 'THSarabunNew Bold.ttf'; // หรือ 'THSarabunNew Bold.ttf' ตามที่คุณใช้
const jsonFileName = 'fontTHSarabunBold.json';

// ตรวจสอบว่ามีไฟล์ฟอนต์อยู่จริงไหม
const fontPath = path.join(__dirname, fontFileName);
if (!fs.existsSync(fontPath)) {
  console.error(`❌ ไม่พบไฟล์ฟอนต์: ${fontFileName}`);
  console.error(`   กรุณาวางไฟล์ .ttf ไว้ที่เดียวกับสคริปต์นี้`);
  process.exit(1);
}

// 2. อ่านไฟล์และแปลงเป็น Base64
console.log(`⏳ กำลังอ่านไฟล์ ${fontFileName}...`);
const fontBuffer = fs.readFileSync(fontPath);
const base64String = fontBuffer.toString('base64');

// 3. สร้าง Object JSON
const jsonContent = {
  base64: base64String
};

// 4. เขียนไฟล์ JSON
fs.writeFileSync(path.join(__dirname, jsonFileName), JSON.stringify(jsonContent));

console.log(`✅ สร้างไฟล์สำเร็จ: ${jsonFileName}`);
console.log(`📂 ให้ย้ายไฟล์นี้ไปที่: WEBSITECOMPANY/Frontend/public/fonts/THSarabun/`);