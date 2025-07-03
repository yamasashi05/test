const express = require('express');
const router = express.Router();
const multer = require('multer');
const Tesseract = require('tesseract.js');
const { OpenAI } = require('openai');
const xlsx = require('xlsx');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Multer config (เก็บไฟล์ชั่วคราวใน memory)
const storage = multer.memoryStorage();
const upload = multer({ storage });

// ฟังก์ชัน OCR
async function performOCRFromBuffer(buffer) {
  const result = await Tesseract.recognize(buffer, 'tha+eng', {
    logger: m => {
      if (m.status === 'recognizing text') {
        process.stdout.write(`recognizing text ${Math.round(m.progress * 100)}%\r`);
      }
    },
    tessedit_char_whitelist:
      '0123456789:/.- ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzกขฃคฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรฤลฦวศษสหฬอฮเแโใไๅฯๆํ์๐๑๒๓๔๕๖๗๘๙.,:+-'
  });
  return result.data.text;
}

// ฟังก์ชันแปลง buffer เป็น base64 image
function bufferToBase64(buffer, mimeType = 'image/jpeg') {
  return `data:${mimeType};base64,${buffer.toString('base64')}`;
}

// เรียก GPT วิเคราะห์ข้อมูล
async function askOpenAI(rawText, base64Image) {
  const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      {
        role: 'system',
        content: `คุณคือนักวิเคราะห์ Statement ธนาคารไทย โปรดวิเคราะห์ข้อมูลจากภาพและข้อความ OCR ต่อไปนี้ แล้วจัดให้อยู่ในรูปแบบ JSON โดยมีคอลัมน์:

- วันที่
- เวลา
- รายการ
- ถอนเงิน/ฝากเงิน (ติดลบถ้าเป็นการถอน)
- ยอดคงเหลือ
- ช่องทาง
- รายละเอียด

หาก OCR ผิด ให้พยายามแก้ไขอย่างเหมาะสม`
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: `ข้อความ OCR จาก Tesseract:\n\n${rawText}` },
          {
            type: 'image_url',
            image_url: { url: base64Image }
          }
        ]
      }
    ]
  });

  const reply = completion.choices[0].message.content;

  const jsonStart = reply.indexOf('[');
  const jsonEnd = reply.lastIndexOf(']');
  if (jsonStart === -1 || jsonEnd === -1) {
    throw new Error('ไม่พบ JSON ในข้อความ GPT');
  }

  const jsonText = reply.slice(jsonStart, jsonEnd + 1);
  return JSON.parse(jsonText);
}

// ฟังก์ชันสร้างไฟล์ Excel จาก JSON
function generateExcelBuffer(data) {
  const sheet = xlsx.utils.json_to_sheet(data);
  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(workbook, sheet, 'KBank');
  return xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

// 📍 Route: POST /api/ocrKbank (ส่งกลับ JSON)
router.post('/', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });

    const buffer = req.file.buffer;
    const rawText = await performOCRFromBuffer(buffer);
    const base64Image = bufferToBase64(buffer);
    const jsonData = await askOpenAI(rawText, base64Image);

    res.json({ data: jsonData });
  } catch (err) {
    console.error('❌ OCR API error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});

// 📍 Route: POST /api/ocrKbank/excel (ส่งกลับไฟล์ Excel)
router.post('/excel', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });

    const buffer = req.file.buffer;
    const rawText = await performOCRFromBuffer(buffer);
    const base64Image = bufferToBase64(buffer);
    const jsonData = await askOpenAI(rawText, base64Image);

    const excelBuffer = generateExcelBuffer(jsonData);
    const filename = `kbank_statement_${Date.now()}.xlsx`;

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(excelBuffer);
  } catch (err) {
    console.error('❌ Excel export error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการส่งออก Excel' });
  }
});

module.exports = router;
