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
const { GiConsoleController } = require('react-icons/gi');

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
      const formatter = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Bangkok',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
  });

  const parts = formatter.formatToParts(new Date());
  const date = `${parts.find(p => p.type === 'year').value}-${parts.find(p => p.type === 'month').value}-${parts.find(p => p.type === 'day').value}`;
  const time = `${parts.find(p => p.type === 'hour').value}:${parts.find(p => p.type === 'minute').value}:${parts.find(p => p.type === 'second').value}`;
  return `${date} ${time}`;
};
    const completion = await openai.chat.completions.create({
    model: 'gpt-4o',
    messages: [
      {
      
        role: 'system',
        content: `You are a Thai bank statement analyst specialized in UOB statements. You will receive raw OCR text extracted from an image of a UOB bank statement,
        which may include line breaks, formatting issues, or incorrect characters. Your task is to carefully analyze this OCR text and reconstruct a clean, structured JSON array of 
        transactions, correcting OCR errors and aligning all fields accurately. Carefully analyze the text and numbers provided from an image and make no mistakes.
        Afer analyzing the images, ensure the deposits and withdrawals are correctly identified and formatted by calculating the balance based on the transactions.
        When there are multiple images, they will be differentiated by a filename and you should process each image separately.
        Analyze the images one by one, and do not combine transactions from different images.
        Extract each transaction into an object with the following fields:
        - Transaction Date (in format YYYY-MM-DD)
        - Description
        - Withdrawal (-) (amount as string, empty if not present)
        - Deposit (+) (amount as string, empty if not present)
        - Balance (amount as string)

        ### Rules:
        - Fix common OCR mistakes such as:
        - Replace “O” mistakenly used for “0” in numbers
        - Check for mistaken numbers exactly like "2" vs "3", "6" vs "8".
        - Always check for Beginning Balance and ensure it matches the first transaction
        - Check the exact amount of rows and columns in the table and ensure they parse correctly
        - Fix misplaced dots or commas in numbers
        - If a row is missing a field, leave it empty in the JSON
        - If a transaction has no withdrawal or deposit, leave that field empty
        - When a result is added to the database, ensure the date format is consistent (YYYY-MM-DD)
        - When a result is fetched from the database and exported to Excel, ensure the date format is consistent (DD/MM/YYYY)
        - Ensure every object contains all fields even if some values are empty
        - Validate that the JSON you output is correct and can be parsed

        ### Output Format:
        Respond with a single valid JSON array only — no markdown formatting, no explanation, no code block — just the raw JSON array.

        ### Example output:
        Add below JSON array into database based on the following structure:
     
            "jsondata": [
            {
                "transaction_date": "27/12/2018",
                "description": "TRANSFER",
                "withdrawal": "7,650.00",
                "deposit": "1,055.00",
                "balance": "230,202.74",
            },
            ...
      ]

            
        หาก OCR ผิด ให้พยายามแก้ไขอย่างเหมาะสม`
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: `OCR result from teserract:\n\n${rawText}` },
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

// 📍 Route: POST /api/ocrUOBbank (ส่งกลับ JSON)
router.post('/', upload.array('files',10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });
    }
    const allData = [];

    // Helper function to get local timestamp in YYYY-MM-DD HH:mm:ss format
    const getLocalTimestamp = () => {
        const now = new Date();
        const offset = now.getTimezoneOffset() * 60000;
        const local = new Date(now.getTime() - offset);
        return local.toISOString().slice(0, 19).replace('T', ' ');
        };
    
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
          
        allData.push({
          filename: file.originalname,
          timestamp: getLocalTimestamp(),
          jsondata: JSON.stringify(jsonData)
          });
      
        
}
  res.json(allData);
    
    
  } catch (err) {
    console.error('❌ OCR API error:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการประมวลผล' });
  }
});



// 📍 Route: POST /api/ocrUOBbank/insert (บันทึกข้อมูลลงฐานข้อมูล)
router.post('/insert', authenticateToken, upload.array('files',10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0){
        return res.status(400).json({ error: 'ไม่พบไฟล์ที่อัปโหลด' });
    } 
    const insertSQL = `
      INSERT INTO ocr_uob_bank_statements 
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
    console.log('✅ Inserting data into ocr_uob_bank_statements table');
    await Promise.all(insertPromises);
    res.json({ success: true, inserted: totalTransactions });
    
  } catch (err) {
    console.error('❌ Insert error:', err);
    res.status(500).json({ error: 'ไม่สามารถบันทึกรายการเข้า database ได้' });
  }
});


// 📍 Route: GET /api/ocrUOBbank/excel/:id/export (ส่งกลับไฟล์ Excel)
router.get('/excel/:id/export', async (req, res) => {
    const id = req.params.id;   
  try {
    const [rows] = await db.promise().query('SELECT filename, timestamp, jsondata FROM ocr_uob_bank_statements WHERE id = ?',[id]);

    if (rows.length === 0) {
      return res.status(404).json({ error: `ไม่พบข้อมูลสำหรับ id = ${id}` });
    }

    const row = rows[0];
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
      ...txn,
      // Safe conversion to number for Excel (remove commas, fallback to 0)
      withdrawal: txn.withdrawal ? Number(txn.withdrawal.toString().replace(/,/g, '')) : 0,
      deposit: txn.deposit ? Number(txn.deposit.toString().replace(/,/g, '')) : 0,
      balance: txn.balance ? Number(txn.balance.toString().replace(/,/g, '')) : 0
    }));

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('UOB Bank Statement');

    worksheet.columns = [
      { header: 'Filename', key: 'filename', width: 25 },
      { header: 'Timestamp', key: 'timestamp', width: 20 },
      { header: 'Transaction Date', key: 'transaction_date', width: 15 },
      { header: 'Description', key: 'description', width: 20 },
      { header: 'Withdrawal (-)', key: 'withdrawal', width: 15 },
      { header: 'Deposit (+)', key: 'deposit', width: 15 },
      { header: 'Balance', key: 'balance', width: 15 },
      {},
      { header: 'Differences in Balance', key: 'differences', width: 20 },
      { header: 'Verification', key: 'verification', width: 20 }
    ];

    allTransactions.forEach((txn, index) => {
      const row = worksheet.addRow(txn);
      const currentRow = row.number;

      // Apply formula only if not the first row
      if (index > 0) {
        row.getCell(9).value = {
          formula: `=IF(OR(E${currentRow}="", F${currentRow}="", G${currentRow}="", G${currentRow - 1}=""), "", (G${currentRow - 1} + F${currentRow} - E${currentRow}) - G${currentRow})`,
          result: null
        };
        row.getCell(10).value = {
          formula: `=IF(ISBLANK(L${currentRow}), "", IF(ABS(L${currentRow}) < 0.01, "Accurate", "Inaccurate"))`,
          result: null
        };
      } else {
        row.getCell(9).value = '';
        row.getCell(10).value = '';
      }
    });
    const outputFilename = `uobbank_statement_id${id}_${Date.now()}.xlsx`;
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

router.get('/excel/last/export', async (req, res) => {
  try {
    // 1. Get the latest timestamp from the table
    const [latestRows] = await db.promise().query(`
      SELECT timestamp FROM ocr_uob_bank_statements ORDER BY id DESC LIMIT 1
    `);

    if (latestRows.length === 0) {
      return res.status(404).json({ error: '❌ ไม่พบข้อมูลในฐานข้อมูล' });
    }

    const latestTimestamp = latestRows[0].timestamp;

    // 2. Select all rows with the same timestamp
    const [dataRows] = await db.promise().query(`
      SELECT id, filename, timestamp, jsondata 
      FROM ocr_uob_bank_statements 
      WHERE timestamp = ? ORDER BY id ASC
    `, [latestTimestamp]);

    if (dataRows.length === 0) {
      return res.status(404).json({ error: '❌ ไม่พบข้อมูลสำหรับ timestamp นี้' });
    }

    // 3. Parse and flatten all transactions from the rows
    let allTransactions = [];

    for (const row of dataRows) {
      let transactions;
      try {
        transactions = typeof row.jsondata === 'string'
          ? JSON.parse(row.jsondata)
          : row.jsondata;
      } catch (err) {
        return res.status(500).json({ error: `❌ JSON format ผิดใน ID: ${row.id}` });
      }

      const formatted = transactions.map(txn => ({
        filename: row.filename,
        timestamp: row.timestamp,
        ...txn,
        withdrawal: txn.withdrawal ? Number(txn.withdrawal.toString().replace(/,/g, '')) : 0,
        deposit: txn.deposit ? Number(txn.deposit.toString().replace(/,/g, '')) : 0,
        balance: txn.balance ? Number(txn.balance.toString().replace(/,/g, '')) : 0
      }));

      allTransactions = allTransactions.concat(formatted);
    }

    // 4. Export to Excel
    const ExcelJS = require('exceljs');
    const path = require('path');
    const fs = require('fs');

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('UOB Bank Statement');

    worksheet.columns = [
      { header: 'Filename', key: 'filename', width: 25 },
      { header: 'Timestamp', key: 'timestamp', width: 20 },
      { header: 'Transaction Date', key: 'transaction_date', width: 15 },
      { header: 'Description', key: 'description', width: 20 },
      { header: 'Withdrawal (-)', key: 'withdrawal', width: 15 },
      { header: 'Deposit (+)', key: 'deposit', width: 15 },
      { header: 'Balance', key: 'balance', width: 15 },
      {},
      { header: 'Differences in Balance', key: 'differences', width: 20 },
      { header: 'Verification', key: 'verification', width: 20 }
    ];

    allTransactions.forEach((txn, index) => {
      const row = worksheet.addRow(txn);
      const currentRow = row.number;

      if (index > 0) {
        row.getCell(9).value = {
          formula: `=IF(OR(E${currentRow}="", F${currentRow}="", G${currentRow}="", G${currentRow - 1}=""), "", (G${currentRow - 1} + F${currentRow} - E${currentRow}) - G${currentRow})`,
          result: null
        };
        row.getCell(10).value = {
          formula: `=IF(ISBLANK(L${currentRow}), "", IF(ABS(L${currentRow}) < 0.01, "Accurate", "Inaccurate"))`,
          result: null
        };
      } else {
        row.getCell(9).value = '';
        row.getCell(10).value = '';
      }
    });

    const outputFilename = `uobbank_statement_last_${Date.now()}.xlsx`;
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

// 📍 Route: GET /api/ocrUOBbank/excel/export-all
router.get('/excel/export-all', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT filename, timestamp, jsondata FROM ocr_uob_bank_statements');

    if (rows.length === 0) {
      return res.status(404).json({ error: 'ไม่พบข้อมูลในฐานข้อมูล' });
    }

    const workbook = new ExcelJS.Workbook();
    const usedSheetNames = new Map(); // Track used names to avoid duplicates

    for (const row of rows) {
      let transactions;
      try {
        transactions = typeof row.jsondata === 'string'
          ? JSON.parse(row.jsondata)
          : row.jsondata;
      } catch (err) {
        console.warn(`❌ แปลง JSON ไม่สำเร็จสำหรับไฟล์ ${row.filename}`);
        continue; // Skip this row
      }

      let baseName = `${path.parse(row.filename).name}`.replace(/[\\/?*[\]]/g, '').slice(0, 25); // max 25 safe characters
      let sheetName = baseName;


      // Handle duplicate names
      if (usedSheetNames.has(baseName)) {
        const count = usedSheetNames.get(baseName) + 1;
        usedSheetNames.set(baseName, count);
        sheetName = `${baseName}_${count}`;
      } else {
        usedSheetNames.set(baseName, 0);
      }


      const worksheet = workbook.addWorksheet(sheetName);

      worksheet.columns = [
        { header: 'Transaction Date', key: 'transaction_date', width: 15 },
        { header: 'Description', key: 'description', width: 20 },
        { header: 'Withdrawal (-)', key: 'withdrawal', width: 15 },
        { header: 'Deposit (+)', key: 'deposit', width: 15 },
        { header: 'Balance', key: 'balance', width: 15 },
        {},
        {},
        {},
        { header: 'Differences in Balance', key: 'differences', width: 20 },
        { header: 'Verification', key: 'verification', width: 20 }
      ];

      transactions.forEach((txn, index) => {
        const withdrawal = parseFloat((txn.withdrawal || '0').toString().replace(/,/g, '')) || 0;
        const deposit = parseFloat((txn.deposit || '0').toString().replace(/,/g, '')) || 0;
        const balance = parseFloat((txn.balance || '0').toString().replace(/,/g, '')) || 0;

        const cleanTxn = {
          ...txn,
          withdrawal,
          deposit,
          balance
        };
        const row = worksheet.addRow(cleanTxn);
        const currentRow = row.number + 3;

        // Apply formula only if not the first row
        if (index > 0) {
          row.getCell(9).value = {
            formula: `=IF(OR(C${currentRow}="", D${currentRow}="", E${currentRow}="", E${currentRow - 1}=""), "", (E${currentRow - 1} + D${currentRow} - C${currentRow}) - E${currentRow})`,
            result: null
          };
          row.getCell(10).value = {
            formula: `=IF(ISBLANK(L${currentRow}), "", IF(ABS(L${currentRow}) < 0.01, "Accurate", "Inaccurate"))`,
            result: null
            };
        } else {
          row.getCell(9).value = '';
          row.getCell(10).value = '';
        }
      });

      // Optional: Add metadata on top
      worksheet.insertRow(1, [`Filename: ${row.filename}`]);
      worksheet.insertRow(2, [`Timestamp: ${row.timestamp}`]);
      worksheet.insertRow(3, []); // Empty row
    }

    const outputFilename = `uobbank_all_statements_${Date.now()}.xlsx`;
    const outputPath = path.join(__dirname, '..', 'exports', outputFilename);

    if (!fs.existsSync(path.dirname(outputPath))) {
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    }

    await workbook.xlsx.writeFile(outputPath);

    return res.download(outputPath);

  } catch (err) {
    console.error('❌ Export Excel Error:', err);
    return res.status(500).json({ error: 'เกิดข้อผิดพลาดในการส่งออก Excel แต่ละแผ่น' });
  }
});

// 📍 Route: GET /api/ocrUOBbank (ดึงข้อมูลทั้งหมดจากฐานข้อมูล)
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT jsondata FROM ocr_uob_bank_statements');
    
    // Optionally parse each jsondata string into an object
    const parsed = rows.map(row => JSON.parse(row.jsondata));

    res.json(parsed);
  } catch (err) {
    console.error('❌ Failed to fetch jsondata:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึง jsondata' });
  }
});

// 📍 Route: GET /api/ocrUOBbank/history (ดึงข้อมูล jsondata ทั้งหมด)
router.get('/history', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT id, filename, timestamp FROM ocr_uob_bank_statements WHERE 1');
    res.json(rows);
  } catch (err) {
    console.error('❌ Failed to fetch jsondata:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึง jsondata' });
  }
});

// 📍 Route: GET /api/ocrUOBbank/:id (ดึงข้อมูล jsondata ตาม ID)
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.promise().query(
      'SELECT jsondata FROM ocr_uob_bank_statements WHERE id = ?',
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'ไม่พบข้อมูล jsondata ตาม ID ที่ระบุ' });
    }

    const parsed = JSON.parse(rows[0].jsondata);
    res.json(parsed);
  } catch (err) {
    console.error('❌ Failed to fetch jsondata by ID:', err);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการดึง jsondata ตาม ID' });
  }
});

// 📍 Route: DELETE /api/ocrBBLbank/:id
router.delete('/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db.promise().query(
      'DELETE FROM ocr_uob_bank_statements WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'ไม่พบข้อมูลที่ต้องการลบ' });
    }

    return res.json({ message: 'ลบข้อมูลสำเร็จ' });
  } catch (err) {
    console.error('❌ Delete Error:', err);
    return res.status(500).json({ error: 'เกิดข้อผิดพลาดในการลบข้อมูล' });
  }
});

// 📍 Route: DELETE /api/ocrUOBbank/delete-multiple
router.delete('/delete-multiple', async (req, res) => {
  const { ids } = req.body;

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'กรุณาระบุรายการ ID ที่ต้องการลบ' });
  }

  try {
    const placeholders = ids.map(() => '?').join(', ');
    const query = `DELETE FROM ocr_uob_bank_statements WHERE id IN (${placeholders})`;
    const [result] = await db.promise().query(query, ids);
    

    return res.json({ message: `ลบข้อมูล ${result.affectedRows} รายการสำเร็จ` });
  } catch (err) {
    console.error('❌ Delete Multiple Error:', err);
    return res.status(500).json({ error: 'เกิดข้อผิดพลาดในการลบหลายรายการ' });
  }
});

module.exports = router;
