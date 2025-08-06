const express = require('express');
const router = express.Router();
const multer = require('multer');
const Tesseract = require('tesseract.js');
const { OpenAI } = require('openai');
const xlsx = require('xlsx');
const sharp = require('sharp');
const authenticateToken = require('../middleware/authenticateToken');
const db = require('../db');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Multer config (เก็บไฟล์ชั่วคราวใน memory)
const storage = multer.memoryStorage();
const upload = multer({ storage });

// Preprocess image (ปรับขนาดและแปลงเป็น grayscale)
async function preprocessImage(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new Error('Invalid image buffer passed to sharp');
  }
  return await sharp(buffer)
    .grayscale() // แปลงเป็น grayscale
    .resize({ width: 1200 }) // ปรับขนาดให้กว้างสุด
    .threshold(180) // ปรับ threshold เพื่อเพิ่มความคมชัด
    .toBuffer();
}

// ฟังก์ชัน OCR
async function performOCRFromBuffer(buffer) {
  const preprocessedBuffer = await preprocessImage(buffer); // ใช้ Tesseract.js ทำ OCR
  const result = await Tesseract.recognize(preprocessedBuffer, 'tha+eng', {
    logger: m => {
      if (m.status === 'recognizing text') {
        process.stdout.write(`recognizing text ${Math.round(m.progress * 100)}%\r`);
      }
    }
},{
    tessedit_pageseg_mode: 6,
    perserve_interword_spaces: 1,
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
        content: `You are a Thai bank statement analyst specialized in Bangkok Bank (BBL) statements. You will receive raw OCR text extracted from an image of a BBL bank statement, which may include line breaks, formatting issues, or incorrect characters.
Your task is to carefully analyze this OCR text and reconstruct a clean, structured JSON array of transactions, correcting OCR errors and aligning all fields accurately.
When there are multiple images, they will be differentiated by a filename and you should process each image separately. Group each image as 1 for first image and, 2 for second image, etc. and return a single JSON array of transactions. Analyze the images one by one, and do not combine transactions from different images.
Extract each transaction into an object with the following fields:
- Group ID (automatic increment starting from 1 for each image)
- Account Number as in Account No.
- Statement Start Date (in format YYYY-MM-DD)
- Statement End Date (in format YYYY-MM-DD)
- Transaction Date (in format YYYY-MM-DD)
- Particulars
- Chq.No. (may be empty if not present)
- Withdrawal (-) (amount as string, empty if not present)
- Deposit (+) (amount as string, empty if not present)
- Balance (amount as string)
- Via (e.g. "mPhone", "ATM เตอะลัยค เกษตร-นวมิ", or "iBank", etc.)
- Remark (leave blank if none)

### Rules:
- Fix common OCR mistakes such as:
  - "mpone", "mpone" → "mPhone"
  - "lBank" → "iBank"
  - Replace “O” mistakenly used for “0” in numbers
  - Fix misplaced dots or commas in numbers
  - Align rows based on repeated column pattern (Date → Particulars → Chq.No. → Withdrawal → Deposit → Balance → Via)
  - If a row is missing a field, leave it empty in the JSON
  - If a transaction has no withdrawal or deposit, leave that field empty
  - When a result is added to the database, ensure the date format is consistent (YYYY-MM-DD)
  - Ensure every object contains all fields even if some values are empty
  - Validate that the JSON you output is correct and can be parsed

### Output Format:
Respond with a **single valid JSON array** of objects in the format:

Example output:
Add below JSON array into database based on the following structure:
(account_number, statement_start_date, statement_end_date, transaction_date, particulars, cheque_number, withdrawal, deposit, balance, via, remarks)
[
  {
    "group_id": "1",
    "account_number": "1234567890",
    "statement_start_date": "01/01/2018",
    "statement_end_date": "31/12/2018",
    "transaction_date": "27/12/2018",
    "Particulars": "TRANSFER",
    "Chq.No.": "",
    "Withdrawal (-)": "7,650.00",
    "Deposit (+)": "1,055.00",
    "Balance": "230,202.74",
    "Via": "mPhone" or ATM เตอะวยล์ค เกษตร-นวมิ or ATM กระบี",
    "Remark": ""
  },
  ...
]
หาก OCR ผิด ให้พยายามแก้ไขอย่างเหมาะสม`
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: `OCR result from teserract for image:\n\n${rawText}` },
          {
            type: 'image_url',
            image_url: { url: base64Image }
          }
        ]
      }
    ]
  });

  const reply = completion.choices[0].message.content;

  const matches = reply.match(/\[\s*{[\s\S]*?}\s*]/);
  if (!matches) throw new Error('❌ JSON not found');
  const jsonText = matches[0];

  return JSON.parse(jsonText);
}

// ฟังก์ชันสร้างไฟล์ Excel จาก JSON
function generateExcelBuffer(data) {
  const sheet = xlsx.utils.json_to_sheet(data);
  const workbook = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(workbook, sheet, 'BBLBank');
  return xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

// 📍 Route: POST /api/ocrBBLbank (ส่งกลับ JSON)
router.post('/', upload.array('files',10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });
    }
    const allData = [];
    for (let i = 0; i < req.files.length; i++) {
      const file = req.files[i];
      const buffer = file.buffer;
      
      if (!buffer || !Buffer.isBuffer(buffer)) {
        console.error(`❌ Skipping file ${file.originalname}: invalid buffer`);
        continue;
    }
    const rawText = await performOCRFromBuffer(buffer);
    const base64Image = bufferToBase64(buffer);
    const jsonData = await askOpenAI(rawText, base64Image);

    allData.push(...jsonData);
    
  }
  res.json({ data: allData });

    
  } catch (err) {
    console.error('❌ OCR API error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});


function cleanAmount(value) {
  if (!value) return null;
  return parseFloat(value.replace(/,/g, '')) || null;
}


// 📍 Route: POST /api/ocrBBLbank/insert (บันทึกข้อมูลลงฐานข้อมูล)
router.post('/insert', authenticateToken, upload.array('files',10), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });

    const buffer = req.file.buffer;
    const rawText = await performOCRFromBuffer(buffer);
    const base64Image = bufferToBase64(buffer);
    const jsonData = await askOpenAI(rawText, base64Image);

    const insertSQL = `
      INSERT INTO ocr_bbl_bank_statements 
      (group_id, account_number, statement_start_date, statement_end_date, transaction_date, particulars, cheque_number, withdrawal, deposit, balance, via, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const insertPromises = jsonData.map(row =>
      db.promise().query(insertSQL, [
        row['group_id'] || 1, // ใช้ group_id จาก JSON หรือ 1 ถ้าไม่มี
        row['account_number'] || null,
        row['statement_start_date'] || null,
        row['statement_end_date'] || null,
        row['transaction_date'] || null,
        row['Particulars'] || null,
        row['Chq.No.'] || null,
        cleanAmount(row['Withdrawal (-)']),
        cleanAmount(row['Deposit (+)']),
        cleanAmount(row['Balance']), 
        row['Via'] || null,
        row['Remark'] || null
      ])
    );

    await Promise.all(insertPromises);
    console.log(jsonData)
    res.json({ success: true, inserted: jsonData.length });
  } catch (err) {
    console.error('❌ Insert error:', err);
    res.status(500).json({ error: 'ไม่สามารถบันทึกรายการเข้า database ได้' });
  }
});


// 📍 Route: POST /api/ocrBBLbank/excel (ส่งกลับไฟล์ Excel)
router.post('/excel', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });

    const buffer = req.file.buffer;
    const rawText = await performOCRFromBuffer(buffer);
    const base64Image = bufferToBase64(buffer);
    const jsonData = await askOpenAI(rawText, base64Image);

    const excelBuffer = generateExcelBuffer(jsonData);
    const filename = `bblbank_statement_${Date.now()}.xlsx`;

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(excelBuffer);
  } catch (err) {
    console.error('❌ Excel export error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการส่งออก Excel' });
  }
});

module.exports = router;
