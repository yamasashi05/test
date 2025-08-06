const express = require('express');
const router = express.Router();
const multer = require('multer');
const Tesseract = require('tesseract.js');
const { OpenAI } = require('openai');
const xlsx = require('xlsx');
const ExcelJS = require('exceljs');
const sharp = require('sharp');
const authenticateToken = require('../middleware/authenticateToken');
const db = require('../db');
const path = require('path');
const fs = require('fs');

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


function extractJSONFromReply(text) {
  // Remove markdown code block wrappers like ```json or ```
  const cleaned = text.replace(/```json|```/g, '').trim();

  // Try to extract the first JSON array
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');

  if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
    const jsonString = cleaned.slice(firstBracket, lastBracket + 1);
    try {
      return JSON.parse(jsonString);
    } catch (err) {
      throw new Error(`❌ JSON.parse() failed: ${err.message}`);
    }
  } else {
    throw new Error('❌ No JSON array found in OpenAI response');
  }
}

// เรียก GPT วิเคราะห์ข้อมูล
async function askOpenAI(rawText, base64Image) {
    const getLocalTimestamp = () => {
        const now = new Date();
        const offset = now.getTimezoneOffset() * 60000;
        const local = new Date(now.getTime() - offset);
        return local.toISOString().slice(0, 19).replace('T', ' ');
        };
    const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      {
      
        role: 'system',
        content: `You are a Thai bank statement analyst specialized in Bangkok Bank (BBL) statements. You will receive raw OCR text extracted from an image of a BBL bank statement, which may include line breaks, formatting issues, or incorrect characters.
        Your task is to carefully analyze this OCR text and reconstruct a clean, structured JSON array of transactions, correcting OCR errors and aligning all fields accurately. Afer analyzing the images, ensure the deposits and withdrawals are correctly identified and formatted by calculating the balance based on the transactions.
        When there are multiple images, they will be differentiated by a filename and you should process each image separately. Analyze the images one by one, and do not combine transactions from different images.
        Extract each transaction into an object with the following fields:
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
        - If a row is missing a field, leave it empty in the JSON
        - If a transaction has no withdrawal or deposit, leave that field empty
        - When a result is added to the database, ensure the date format is consistent (YYYY-MM-DD)
        - Ensure every object contains all fields even if some values are empty
        - Validate that the JSON you output is correct and can be parsed

        ### Output Format:
        Respond with a single valid JSON array only — no markdown formatting, no explanation, no code block — just the raw JSON array.

        ###Example output:
        Add below JSON array into database based on the following structure:
        [
        {
            "filename": "example.jpg",
            "timestamp": "2023-10-01 12:00:00",
            "jsondata": [
            {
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

  // 🛡 Strip possible markdown block (```json ... ```)

  try {
    const parsed = extractJSONFromReply(reply);
    const timestamp = getLocalTimestamp(); // Get current timestamp

    parsed.forEach(item => {
        item.timestamp = timestamp; // Add timestamp to each item
    });
    return parsed;
} catch (err) {
    console.error('❌ Failed to extract JSON from GPT reply:\n', reply);
    throw err;
}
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

        allData.push({filename: file.originalname,
        timestamp: new Date().toISOString().replace('T', ' ').split('.')[0],
        jsondata: JSON.stringify(jsonData)
    }
    );
}
  res.json(allData);
    
    
  } catch (err) {
    console.error('❌ OCR API error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});



// 📍 Route: POST /api/ocrBBLbank/insert (บันทึกข้อมูลลงฐานข้อมูล)
router.post('/insert', authenticateToken, upload.array('files',10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0){
        return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });
    } 
    const insertSQL = `
      INSERT INTO ocr_bbl_bank_statements 
      (filename, timestamp, jsondata)
      VALUES (?, ?, ?)
    `;

    
    let totalTransactions = 0;
    // ใช้ Promise.all เพื่อรอการ insert ทั้งหมดพร้อมกัน

    const insertPromises = req.files.map(async (file) => {
        const buffer = file.buffer;
        if (!buffer || !Buffer.isBuffer(buffer)) {
        console.error(`❌ Skipping file ${file.originalname}: invalid buffer`);
        return;
      }

        const rawText = await performOCRFromBuffer(buffer);
        const base64Image = bufferToBase64(buffer);
        const jsonData = await askOpenAI(rawText, base64Image);

        const getLocalTimestamp = () => {
        const now = new Date();
        const offset = now.getTimezoneOffset() * 60000;
        const local = new Date(now.getTime() - offset);
        return local.toISOString().slice(0, 19).replace('T', ' ');
        };

        totalTransactions += jsonData.length;

        const filename = file.originalname;
        const timestamp = getLocalTimestamp();
        const jsonString = JSON.stringify(jsonData);

        await db.promise().query(insertSQL, [
        filename,timestamp,jsonString
      ]);

    });
    console.log('✅ Inserting data into ocr_bbl_bank_statements table');
    await Promise.all(insertPromises);
    res.json({ success: true, inserted: totalTransactions });
    
  } catch (err) {
    console.error('❌ Insert error:', err);
    res.status(500).json({ error: 'ไม่สามารถบันทึกรายการเข้า database ได้' });
  }
});


// 📍 Route: GET /api/ocrBBLbank/excel/:id/export (ส่งกลับไฟล์ Excel)
router.get('/excel/:id/export', async (req, res) => {
    const id = req.params.id;   
  try {
    const [rows] = await db.promise().query('SELECT filename, timestamp, jsondata FROM ocr_bbl_bank_statements WHERE id = ?',[id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: `ไม่พบข้อมูลสำหรับ id = ${id}` });
    }

    const row = rows[0];
    const jsonData = JSON.parse(row.jsondata);
    let transactions;

    try {
      transactions = typeof row.jsondata === 'string'
        ? JSON.parse(row.jsondata)
        : row.jsondata;
    } catch (err) {
      return res.status(500).json({ error: '❌ แปลง JSON ไม่สำเร็จจากฐานข้อมูล' });
    }

    const allTransactions = transactions.map(txn => ({
      filename: row.filename,
      timestamp: row.timestamp,
      ...txn
    }));

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('BBL Bank Statement');

    worksheet.columns = [
      { header: 'Filename', key: 'filename', width: 25 },
      { header: 'Timestamp', key: 'timestamp', width: 20 },
      { header: 'Account Number', key: 'account_number', width: 20 },
      { header: 'Start Date', key: 'statement_start_date', width: 15 },
      { header: 'End Date', key: 'statement_end_date', width: 15 },
      { header: 'Transaction Date', key: 'transaction_date', width: 15 },
      { header: 'Particulars', key: 'Particulars', width: 20 },
      { header: 'Chq.No.', key: 'Chq.No.', width: 10 },
      { header: 'Withdrawal (-)', key: 'Withdrawal (-)', width: 15 },
      { header: 'Deposit (+)', key: 'Deposit (+)', width: 15 },
      { header: 'Balance', key: 'Balance', width: 15 },
      { header: 'Via', key: 'Via', width: 25 },
      { header: 'Remark', key: 'Remark', width: 30 }
    ];

    allTransactions.forEach(txn => worksheet.addRow(txn));
    const outputFilename = `bblbank_statement_id${id}_${Date.now()}.xlsx`;
    const outputPath = path.join(__dirname, '..', 'exports', outputFilename);

    if (!fs.existsSync(path.dirname(outputPath))) {
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    }

    await workbook.xlsx.writeFile(outputPath);

    return res.download(outputPath);

  } catch (err) {
    console.error('❌ Export Excel Error:', err);
    return res.status(500).json({ error: 'เกิดข้อผิดพลาดในการส่งออก Excel' });
  }
});

module.exports = router;
