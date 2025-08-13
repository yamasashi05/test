const express = require('express');
const router = express.Router();
const multer = require('multer');
const Tesseract = require('tesseract.js');
const {
  GoogleGenerativeAI
} = require('@google/generative-ai'); // Changed from OpenAI
const ExcelJS = require('exceljs');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const authenticateToken = require('../middleware/authenticateToken');
const db = require('../db');

// --- Initialization ---
// Initialize Gemini AI client (requires an API key)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY2); // Using GEMINI_API_KEY2 for better compatibility
const upload = multer({
  storage: multer.memoryStorage()
});

// --- Helper Functions ---

/**
 * Preprocesses an image buffer for OCR by converting it to grayscale, resizing, and applying a threshold.
 * @param {Buffer} buffer - The image buffer to preprocess.
 * @returns {Promise<Buffer>} - The preprocessed image buffer.
 */
async function preprocessImage(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new Error('Invalid image buffer provided.');
  }
  return sharp(buffer)
    .grayscale()
    .resize({
      width: 1200
    })
    .threshold(180)
    .toBuffer();
}

/**
 * Performs OCR on a given image buffer using Tesseract.js.
 * @param {Buffer} buffer - The image buffer.
 * @returns {Promise<string>} - The raw text extracted by OCR.
 */
async function performOCRFromBuffer(buffer) {
  const preprocessedBuffer = await preprocessImage(buffer);
  const result = await Tesseract.recognize(preprocessedBuffer, 'tha+eng', {
    logger: m => {
      if (m.status === 'recognizing text') {
        process.stdout.write(`recognizing text ${Math.round(m.progress * 100)}%\r`);
      }
    }
  }, {
    tessedit_pageseg_mode: 6,
    perserve_interword_spaces: 1,
    tessedit_char_whitelist: '0123456789:/.- ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzกขฃคฆงจฉชซฌญฎฏฐฑฒณดตถทธนบปผฝพฟภมยรฤลฦวศษสหฬอฮเแโใไๅฯๆํ์๐๑๒๓๔๕๖๗๘๙.,:+-'
  });
  return result.data.text;
}

/**
 * Gets the current timestamp in a specific format for Bangkok time zone.
 * @returns {string} - The formatted timestamp (YYYY-MM-DD HH:mm:ss).
 */
const getLocalTimestamp = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  const local = new Date(now.getTime() - offset);
  return local.toISOString().slice(0, 19).replace('T', ' ');
};

/**
 * Sends OCR text and an image to the Gemini API for structured data extraction.
 * @param {string} rawText - The raw text from OCR.
 * @param {Buffer} imageBuffer - The image buffer to send to the API.
 * @returns {Promise<Array>} - The array of transaction objects returned by the API.
 */
async function askGemini(rawText, imageBuffer) {
  // Use a multimodal model like 'gemini-1.5-flash'
  const model = genAI.getGenerativeModel({
    model: 'gemini-1.5-flash'
  });

  const prompt = `You are a Thai bank statement analyst specialized in Bangkok Bank (BBL) statements. You will receive raw OCR text extracted from an image of a BBL bank statement, which may include line breaks, formatting issues, or incorrect characters. Your task is to carefully analyze this OCR text and reconstruct a clean, structured JSON array of transactions, correcting OCR errors and aligning all fields accurately. Carefully analyze the text and numbers provided from an image and make no mistakes. Afer analyzing the images, ensure the deposits and withdrawals are correctly identified and formatted by calculating the balance based on the transactions. When there are multiple images, they will be differentiated by a filename and you should process each image separately. Analyze the images one by one, and do not combine transactions from different images. Extract each transaction into an object with the following fields: Transaction Date (in format YYYY-MM-DD), Particulars, Chq.No. (may be empty if not present), Withdrawal (-) (amount as string, empty if not present), Deposit (+) (amount as string, empty if not present), Balance (amount as string), Via (e.g. "mPhone", "ATM เตอะลัยค เกษตร-นวมิ", or "iBank", etc.), Remark (as in Details).

    ### Rules:
    - Fix common OCR mistakes such as: "mpone", "mpone" → "mPhone", "lBank" → "iBank", Replace “O” mistakenly used for “0” in numbers, Always check for Beginning Balance and ensure it matches the first transaction, Check for mistaken numbers exactly like "2" vs "3", "6" vs "8", Check the exact amount of rows and columns in the table and ensure they parse correctly, Fix misplaced dots or commas in numbers, If a row is missing a field, leave it empty in the JSON, If a transaction has no withdrawal or deposit, leave that field empty, When a result is added to the database, ensure the date format is consistent (YYYY-MM-DD), When a result is fetched from the database and exported to Excel, ensure the date format is consistent (DD/MM/YYYY), Ensure every object contains all fields even if some values are empty, Validate that the JSON you output is correct and can be parsed.

    ### Output Format:
    Respond with a single valid JSON array only — no markdown formatting, no explanation, no code block — just the raw JSON array.

    ### Example output:
    Add below JSON array into database based on the following structure:
    
    "jsondata": [
      {
        "transaction_date": "27/12/2018",
        "particulars": "TRANSFER",
        "chq_no": "",
        "withdrawal": "7,650.00",
        "deposit": "1,055.00",
        "balance": "230,202.74",
        "via": "mPhone" or ATM เตอะวยล์ค เกษตร-นวมิ or ATM กระบี",
        "remark": ""
      },
      ...
    ]

    หาก OCR ผิด ให้พยายามแก้ไขอย่างเหมาะสม

    Raw OCR text:
    ${rawText}
    `;

  const imagePart = {
    inlineData: {
      data: imageBuffer.toString('base64'),
      mimeType: 'image/jpeg',
    },
  };

  const result = await model.generateContent([prompt, imagePart]);
  const reply = await result.response.text();

  try {
    const parsed = extractJSONFromReply(reply);
    const timestamp = getLocalTimestamp();
    parsed.forEach(item => {
      item.timestamp = timestamp;
    });
    return parsed;
  } catch (err) {
    console.error('❌ Failed to extract JSON from Gemini reply:\n', reply);
    throw err;
  }
}

/**
 * Extracts a JSON array from a string, handling common markdown wrappers.
 * @param {string} text - The string containing the JSON.
 * @returns {Array} - The parsed JSON array.
 * @throws {Error} If no valid JSON array is found or parsing fails.
 */
function extractJSONFromReply(text) {
  const cleaned = text.replace(/```json|```/g, '').trim();
  const firstBracket = cleaned.indexOf('[');
  const lastBracket = cleaned.lastIndexOf(']');

  if (firstBracket === -1 || lastBracket === -1 || lastBracket <= firstBracket) {
    throw new Error('No JSON array found in Gemini response');
  }

  const jsonString = cleaned.slice(firstBracket, lastBracket + 1);
  try {
    return JSON.parse(jsonString);
  } catch (err) {
    throw new Error(`JSON.parse() failed: ${err.message}`);
  }
}

/**
 * Adds balance verification formulas to an Excel row.
 * @param {object} row - The ExcelJS row object.
 * @param {number} currentRow - The current row number.
 * @param {number} index - The zero-based index of the transaction.
 * @param {string} withdrawalCol - The column key for withdrawals.
 * @param {string} depositCol - The column key for deposits.
 * @param {string} balanceCol - The column key for the balance.
 * @param {string} diffCol - The column key for differences.
 * @param {string} verificationCol - The column key for verification.
 */
function addVerificationFormulas(row, currentRow, index, withdrawalCol, depositCol, balanceCol, diffCol, verificationCol, verificationLetter) {
    // Ensure debit and credit cells have a numeric value, defaulting to 0
  const debitCell = row.getCell(withdrawalCol);
  const creditCell = row.getCell(depositCol);

  // If a cell is empty or null, set its value to 0
  if (debitCell.value === null || debitCell.value === undefined || debitCell.value === '') {
    debitCell.value = 0;
  }
  if (creditCell.value === null || creditCell.value === undefined || creditCell.value === '') {
    creditCell.value = 0;
  }
    // Ensure balance cell has a numeric value, defaulting to 0
  if (index > 0) {
    row.getCell(diffCol).value = {
      formula: `=IF(OR(${withdrawalCol}${currentRow}="", ${depositCol}${currentRow}="", ${balanceCol}${currentRow}="", ${balanceCol}${currentRow - 1}=""), "", (${balanceCol}${currentRow - 1} + ${depositCol}${currentRow} - ${withdrawalCol}${currentRow}) - ${balanceCol}${currentRow})`,
      result: null
    };
    row.getCell(verificationCol).value = {
      formula: `=IF(ISBLANK(${verificationLetter}${currentRow}), "", IF(ABS(${verificationLetter}${currentRow}) < 0.01, "Accurate/แม่นยำ", "Inaccurate/ไม่ถูกต้อง"))`,
      result: null
    };
  } else {
    row.getCell(diffCol).value = '';
    row.getCell(verificationCol).value = '';
  }
}

// --- API Routes ---

/**
 * Route: POST /api/ocrBBLbank
 * Processes uploaded images of bank statements and returns the OCR data as JSON.
 */
router.post('/', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: 'ไม่พบไฟล์ที่อัปโหลด'
      });
    }

    const allData = await Promise.all(req.files.map(async file => {
      try {
        const rawText = await performOCRFromBuffer(file.buffer);
        const jsonData = await askGemini(rawText, file.buffer);
        return {
          filename: file.originalname,
          timestamp: getLocalTimestamp(),
          jsondata: JSON.stringify(jsonData)
        };
      } catch (err) {
        console.error(`❌ Error processing file ${file.originalname}:`, err);
        return {
          filename: file.originalname,
          error: 'เกิดข้อผิดพลาดในการประมวลผลไฟล์'
        };
      }
    }));

    res.json(allData);
  } catch (err) {
    console.error('❌ OCR API error:', err);
    res.status(500).json({
      error: 'เกิดข้อผิดพลาดในการประมวลผล'
    });
  }
});

/**
 * Route: POST /api/ocrBBLbank/insert
 * Processes uploaded images, performs OCR, and saves the data to the database.
 */
router.post('/insert', authenticateToken, upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: 'ไม่พบไฟล์ที่อัปโหลด'
      });
    }

    const insertSQL = 'INSERT INTO ocr_bbl_bank_statements (filename, timestamp, jsondata) VALUES (?, ?, ?)';
    const insertedIds = [];
    let totalTransactions = 0;
    const insertPromises = req.files.map(async file => {
      try {
        const rawText = await performOCRFromBuffer(file.buffer);
        const jsonData = await askGemini(rawText, file.buffer);

        totalTransactions += jsonData.length;

        const jsonString = JSON.stringify(jsonData);
        const [result] = await db.promise().query(insertSQL, [file.originalname, getLocalTimestamp(), jsonString]);
        
        // Store the inserted ID for later use
        insertedIds.push(result.insertId);
      } catch (err) {
        console.error(`❌ Error processing and inserting file ${file.originalname}:`, err);
        // Continue processing other files even if one fails
      }
    });

    await Promise.all(insertPromises);
    console.log('✅ Data insertion complete.');
    res.json({
      success: true,
      inserted: totalTransactions,
      ids: insertedIds,
    });
  } catch (err) {
    console.error('❌ Insert error:', err);
    res.status(500).json({
      error: 'ไม่สามารถบันทึกรายการเข้า database ได้'
    });
  }
});

/**
 * Route: GET /api/ocrBBLbank/excel/:id/export
 * Exports a single database entry to an Excel file for download.
 */
router.get('/excel/:id/export', async (req, res) => {
  const {
    id
  } = req.params;
  try {
    const [rows] = await db.promise().query('SELECT filename, timestamp, jsondata FROM ocr_bbl_bank_statements WHERE id = ?', [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        error: `ไม่พบข้อมูลสำหรับ id = ${id}`
      });
    }

    const row = rows[0];
    const transactions = JSON.parse(row.jsondata);

    const allTransactions = transactions.map(txn => ({
        filename: row.filename,
        timestamp: row.timestamp,
        ...txn,
        withdrawal: parseFloat((txn.withdrawal || '0').toString().replace(/,/g, '')) || 0,
        deposit: parseFloat((txn.deposit || '0').toString().replace(/,/g, '')) || 0,
        balance: parseFloat((txn.balance || '0').toString().replace(/,/g, '')) || 0
    }));

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('BBL Bank Statement');

    worksheet.columns = [{
        header: 'Filename',
        key: 'filename',
        width: 30
    },
            {
        header: 'Timestamp',
        key: 'timestamp',
        width: 20
            },
                {
        header: 'Transaction Date',
        key: 'transaction_date',
        width: 15
        }, {
        header: 'Particulars',
        key: 'particulars',
        width: 20
        }, {
        header: 'Chq.No.',
        key: 'chq_no',
        width: 10
        }, {
        header: 'Withdrawal (-)',
        key: 'withdrawal',
        width: 15
        }, {
        header: 'Deposit (+)',
        key: 'deposit',
        width: 15
        }, {
        header: 'Balance',
        key: 'balance',
        width: 15
        }, {
        header: 'Via',
        key: 'via',
        width: 25
        }, {
        header: 'Remark',
        key: 'remark',
        width: 30
        }, {}, {
        header: 'Differences in Balance',
        key: 'differences',
        width: 20
        }, {
        header: 'Verification',
        key: 'verification',
        width: 20
        }];

    allTransactions.forEach((txn, index) => {
      const row = worksheet.addRow(txn);
      addVerificationFormulas(row, row.number, index, 'F', 'G', 'H', 12, 13, 'L');
    });

    const outputFilename = `bblbank_statement_id${id}_${Date.now()}.xlsx`;
    const outputPath = path.join(__dirname, '..', 'exports', outputFilename);

    if (!fs.existsSync(path.dirname(outputPath))) {
      fs.mkdirSync(path.dirname(outputPath), {
        recursive: true
      });
    }

    await workbook.xlsx.writeFile(outputPath);
    res.download(outputPath);
  } catch (err) {
    console.error('❌ Export Excel Error:', err);
    res.status(500).json({
      error: 'เกิดข้อผิดพลาดในการส่งออก Excel'
    });
  }
});

/** * Route: GET /api/ocrBBLbank/excel/export-by-ids
 * Exports selected database entries to an Excel file based on provided IDs.
 * @param {string} ids - Comma-separated list of IDs to export.
 * */
router.get('/excel/export-by-ids', async (req, res) => {
    const { ids } = req.query;

    if (!ids) {
        return res.status(400).json({
            error: 'กรุณาระบุ ID ที่ต้องการส่งออก' // Please specify the IDs to export
        });
    }

    const idList = ids.split(',').map(id => parseInt(id.trim(), 10));

    try {
        const query = 'SELECT filename, timestamp, jsondata FROM ocr_bbl_bank_statements WHERE id IN (?)';
        const [rows] = await db.promise().query(query, [idList]);

        if (rows.length === 0) {
            return res.status(404).json({
                error: 'ไม่พบข้อมูลสำหรับ ID ที่ระบุ' // No data found for the specified IDs
            });
        }

        const workbook = new ExcelJS.Workbook();
        const usedSheetNames = new Map();

        for (const row of rows) {
            // ... (The same logic as your '/excel/export-all' route to create a worksheet for each row)
            // It's a good idea to extract this into a separate function to avoid code duplication
            let transactions;
            try {
                transactions = JSON.parse(row.jsondata);
            } catch (err) {
                console.warn(`❌ แปลง JSON ไม่สำเร็จสำหรับไฟล์ ${row.filename}. ข้ามการประมวลผล.`);
                continue;
            }

            let baseName = path.parse(row.filename).name.replace(/[\\/?*[\]]/g, '').slice(0, 25);
            let sheetName = baseName;
            let count = 0;
            while (workbook.getWorksheet(sheetName)) {
                count++;
                sheetName = `${baseName}_${count}`;
            }

            const worksheet = workbook.addWorksheet(sheetName);
            worksheet.columns = [{
              header: 'Transaction Date',
              key: 'transaction_date',
              width: 15
            }, {
              header: 'Particulars',
              key: 'particulars',
              width: 20
            }, {
              header: 'Chq.No.',
              key: 'chq_no',
              width: 10
            }, {
              header: 'Withdrawal (-)',
              key: 'withdrawal',
              width: 15
            }, {
              header: 'Deposit (+)',
              key: 'deposit',
              width: 15
            }, {
              header: 'Balance',
              key: 'balance',
              width: 15
            }, {
              header: 'Via',
              key: 'via',
              width: 25
            }, {
              header: 'Remark',
              key: 'remark',
              width: 30
            }, {}, {
              header: 'Differences in Balance',
              key: 'differences',
              width: 20
            }, {
              header: 'Verification',
              key: 'verification',
              width: 20
            }];

            transactions.forEach((txn, index) => {
                const cleanTxn = {
                    ...txn,
                    withdrawal: parseFloat((txn.withdrawal || '0').toString().replace(/,/g, '')) || 0,
                    deposit: parseFloat((txn.deposit || '0').toString().replace(/,/g, '')) || 0,
                    balance: parseFloat((txn.balance || '0').toString().replace(/,/g, '')) || 0
                };
                const row = worksheet.addRow(cleanTxn);
                // Assuming your addVerificationFormulas function is accessible here
                addVerificationFormulas(row, row.number, index, 'D', 'E', 'F', 10, 11, 'J');
            });
            worksheet.insertRow(1, [`Filename: ${row.filename}`]);
            worksheet.insertRow(2, [`Timestamp: ${row.timestamp}`]);
            worksheet.insertRow(3, []);
        }

        const outputFilename = `bblbank_selected_statements_${Date.now()}.xlsx`;
        const outputPath = path.join(__dirname, '..', 'exports', outputFilename);
        const exportDir = path.dirname(outputPath);

        if (!fs.existsSync(exportDir)) {
            fs.mkdirSync(exportDir, { recursive: true });
        }

        await workbook.xlsx.writeFile(outputPath);
        res.download(outputPath);
    } catch (err) {
        console.error('❌ Export by IDs Error:', err);
        res.status(500).json({
            error: 'เกิดข้อผิดพลาดในการส่งออก Excel'
        });
    }
});

/**
 * Route: GET /api/ocrBBLbank/excel/export-all
 * Exports all database entries into a single Excel file with multiple sheets.
 */
router.get('/excel/export-all', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT filename, timestamp, jsondata FROM ocr_bbl_bank_statements');

    if (rows.length === 0) {
      return res.status(404).json({
        error: 'ไม่พบข้อมูลในฐานข้อมูล'
      });
    }

    const workbook = new ExcelJS.Workbook();
    const usedSheetNames = new Map();

    for (const row of rows) {
      let transactions;
      try {
        transactions = JSON.parse(row.jsondata);
      } catch (err) {
        console.warn(`❌ แปลง JSON ไม่สำเร็จสำหรับไฟล์ ${row.filename}. ข้ามการประมวลผล.`);
        continue;
      }

      let baseName = path.parse(row.filename).name.replace(/[\\/?*[\]]/g, '').slice(0, 25);
      let sheetName = baseName;
      let count = 0;
      while (workbook.getWorksheet(sheetName)) {
        count++;
        sheetName = `${baseName}_${count}`;
      }

      const worksheet = workbook.addWorksheet(sheetName);

      worksheet.columns = [{
        header: 'Transaction Date',
        key: 'transaction_date',
        width: 15
      }, {
        header: 'Particulars',
        key: 'particulars',
        width: 20
      }, {
        header: 'Chq.No.',
        key: 'chq_no',
        width: 10
      }, {
        header: 'Withdrawal (-)',
        key: 'withdrawal',
        width: 15
      }, {
        header: 'Deposit (+)',
        key: 'deposit',
        width: 15
      }, {
        header: 'Balance',
        key: 'balance',
        width: 15
      }, {
        header: 'Via',
        key: 'via',
        width: 25
      }, {
        header: 'Remark',
        key: 'remark',
        width: 30
      }, {}, {
        header: 'Differences in Balance',
        key: 'differences',
        width: 20
      }, {
        header: 'Verification',
        key: 'verification',
        width: 20
      }];

      transactions.forEach((txn, index) => {
        const cleanTxn = {
          ...txn,
          withdrawal: parseFloat((txn.withdrawal || '0').toString().replace(/,/g, '')) || 0,
          deposit: parseFloat((txn.deposit || '0').toString().replace(/,/g, '')) || 0,
          balance: parseFloat((txn.balance || '0').toString().replace(/,/g, '')) || 0
        };

        const row = worksheet.addRow(cleanTxn);
        addVerificationFormulas(row, row.number+3, index, 'D', 'E', 'F', 10, 11, 'J');
      });

      worksheet.insertRow(1, [`Filename: ${row.filename}`]);
      worksheet.insertRow(2, [`Timestamp: ${row.timestamp}`]);
      worksheet.insertRow(3, []);
    }

    const outputFilename = `bblbank_all_statements_${Date.now()}.xlsx`;
    const outputPath = path.join(__dirname, '..', 'exports', outputFilename);
    const exportDir = path.dirname(outputPath);

    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, {
        recursive: true
      });
    }

    await workbook.xlsx.writeFile(outputPath);
    res.download(outputPath);
  } catch (err) {
    console.error('❌ Export All Excel Error:', err);
    res.status(500).json({
      error: 'เกิดข้อผิดพลาดในการส่งออก Excel'
    });
  }
});

/**
 * Route: GET /api/ocrBBLbank
 * Fetches and returns all OCR data from the database.
 */
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT jsondata FROM ocr_bbl_bank_statements');
    const parsed = rows.map(row => JSON.parse(row.jsondata));
    res.json(parsed);
  } catch (err) {
    console.error('❌ Failed to fetch jsondata:', err);
    res.status(500).json({
      error: 'เกิดข้อผิดพลาดในการดึง jsondata'
    });
  }
});

/**
 * Route: GET /api/ocrBBLbank/history
 * Fetches and returns a history of all stored statements (id, filename, timestamp).
 */
router.get('/history', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT id, filename, timestamp FROM ocr_bbl_bank_statements');
    res.json(rows);
  } catch (err) {
    console.error('❌ Failed to fetch history:', err);
    res.status(500).json({
      error: 'เกิดข้อผิดพลาดในการดึงประวัติ'
    });
  }
});

/**
 * Route: GET /api/ocrBBLbank/:id
 * Fetches a single statement's JSON data by its ID.
 */
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT jsondata FROM ocr_bbl_bank_statements WHERE id = ?', [req.params.id]);

    if (rows.length === 0) {
      return res.status(404).json({
        error: 'ไม่พบข้อมูล jsondata ตาม ID ที่ระบุ'
      });
    }

    const parsed = JSON.parse(rows[0].jsondata);
    res.json(parsed);
  } catch (err) {
    console.error('❌ Failed to fetch jsondata by ID:', err);
    res.status(500).json({
      error: 'เกิดข้อผิดพลาดในการดึง jsondata'
    });
  }
});

/** * Route: PATCH /api/ocrBBLbank/:id/edit
 * Updates a specific transaction in a statement by its ID.
 */
router.patch('/:id/edit', authenticateToken, async (req, res) => {
    const { id } = req.params;
    const {jsondata} = req.body;
    if (!jsondata || !Array.isArray(jsondata)) {
        return res.status(400).json({
            error: 'กรุณาส่ง jsondata ที่เป็น array มาด้วย' // Please send valid jsondata array
        });
    }

    try {
        // Fetch the existing row
        const [rows] = await db.promise().query('SELECT id FROM ocr_bbl_bank_statements WHERE id = ?', [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                error: `ไม่พบข้อมูลสำหรับ id = ${id}` // No data found for id
            });
        }

        // Update the entire jsondata field
        const jsonString = JSON.stringify(jsondata);

        await db.promise().query(
            'UPDATE ocr_bbl_bank_statements SET jsondata = ? WHERE id = ?',
            [jsonString, id]
        );

        res.json({
            message: 'อัปเดต jsondata เรียบร้อยแล้ว',
            updated_id: id
        });
    } catch (err) {
        console.error('❌ Error updating jsondata:', err);
        res.status(500).json({
            error: 'เกิดข้อผิดพลาดในการอัปเดตข้อมูล'
        });
    }
});

/**
 * Route: DELETE /api/ocrBBLbank/:id
 * Deletes a single statement by its ID.
 */
router.delete('/:id', async (req, res) => {
  const {
    id
  } = req.params;
  try {
    const [result] = await db.promise().query('DELETE FROM ocr_bbl_bank_statements WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({
        error: 'ไม่พบข้อมูลที่ต้องการลบ'
      });
    }

    res.json({
      message: 'ลบข้อมูลสำเร็จ'
    });
  } catch (err) {
    console.error('❌ Delete Error:', err);
    res.status(500).json({
      error: 'เกิดข้อผิดพลาดในการลบข้อมูล'
    });
  }
});

/**
 * Route: DELETE /api/ocrBBLbank/delete-multiple
 * Deletes multiple statements by a list of IDs.
 */
router.post('/delete-multiple', async (req, res) => {
  const {
    ids
  } = req.body;

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({
      error: 'กรุณาระบุรายการ ID ที่ต้องการลบ'
    });
  }

  try {
    const placeholders = ids.map(() => '?').join(', ');
    const query = `DELETE FROM ocr_bbl_bank_statements WHERE id IN (${placeholders})`;
    const [result] = await db.promise().query(query, ids);

    res.json({
      message: `ลบข้อมูล ${result.affectedRows} รายการสำเร็จ`
    });
  } catch (err) {
    console.error('❌ Delete Multiple Error:', err);
    res.status(500).json({
      error: 'เกิดข้อผิดพลาดในการลบหลายรายการ'
    });
  }
});

module.exports = router;