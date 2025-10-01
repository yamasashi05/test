const express = require('express');
const router = express.Router();
const multer = require('multer');
const db = require('../db');
const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const FormData = require('form-data');
const morgan = require('morgan');
const verifyToken = require('../verifyToken');

// ── Logging + Auth ─────────────────────────────────────────────
router.use(morgan('dev'));
router.use(verifyToken);

// ── Helpers ───────────────────────────────────────────────────
function convertToDate(d) {
  const [day, month, year] = String(d).split('/');
  return `${year}-${month}-${day}`;
}
function toISOFromDDMMYYYY(d) {
  if (!d) return null;
  const [dd, mm, yyyyRaw] = String(d).split('/');
  if (!dd || !mm || !yyyyRaw) return null;
  let yyyy = Number(yyyyRaw);
  if (yyyy > 2400) yyyy -= 543; // รองรับปี พ.ศ.
  const pad = (v) => String(v).padStart(2, '0');
  return `${yyyy}-${pad(mm)}-${pad(dd)}`;
}
function getProcessed(data) {
  return Array.isArray(data) ? data[0]?.processed : data?.processed;
}
function getRaw(data) {
  return Array.isArray(data) ? data[0] : data;
}

// จัดหมวด error ให้แม่น (credit/quota → 429)
function classifyOcrError(err) {
  if (!err || !err.response) {
    return { http: 503, code: 'OCR_PROVIDER_DOWN', msg: 'บริการ OCR ไม่ตอบสนอง/ขัดข้อง' };
  }
  const { status, data } = err.response;
  const rawText = typeof data === 'string' ? data : JSON.stringify(data || {});
  const text = rawText.toLowerCase();

  const quotaHints = [
    'quota', 'limit', 'exceed', 'usage', 'rate', 'key invalid',
    'insufficient', 'over limit', 'token', 'credit', 'credits',
    'balance', 'top up', 'please fill credits'
  ];
  const looksLikeQuota = quotaHints.some(k => text.includes(k));

  if ([402, 403, 429].includes(status) || looksLikeQuota) {
    const providerMsg =
      (data && (data.message || data.error || data.detail)) ? (data.message || data.error || data.detail) : null;
    return { http: 429, code: 'OCR_QUOTA_EXCEEDED', msg: providerMsg || 'โควต้า/สิทธิ์การใช้งาน OCR หมด' };
  }

  if ([500, 502, 503, 504].includes(status) || text.includes('internal server error')) {
    return { http: 503, code: 'OCR_PROVIDER_DOWN', msg: 'บริการ OCR ขัดข้อง (ฝั่งผู้ให้บริการ)' };
  }

  return { http: status || 500, code: 'OCR_REQUEST_FAILED', msg: 'เรียกใช้งาน OCR ไม่สำเร็จ' };
}

// ── Multer ────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const sanitizedOriginalName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${timestamp}-${sanitizedOriginalName}`);
  }
});
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ];
  if (allowedTypes.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Invalid file type'));
};
const upload = multer({ storage, fileFilter });

// ── Upload OCR files ──────────────────────────────────────────
router.post('/upload', upload.array('files'), async (req, res) => {
  const results = [];
  try {
    const { documentType } = req.body;
    if (!documentType) return res.status(400).json({ error: 'Missing documentType' });

    // รับ API key จาก Header ถ้ามี (override) ไม่มีก็ใช้ .env
    const overrideKey = req.get('X-OCR-APIKEY');
    const IAPP_API_KEY = overrideKey || process.env.IAPP_API_KEY;
    if (!IAPP_API_KEY) return res.status(500).json({ error: 'Missing OCR API key' });

    for (const file of req.files) {
      const form = new FormData();
      form.append('file', fs.createReadStream(file.path));

      try {
        let response;

        if (documentType === 'invoice') {
          form.append('return_image', 'false');
          form.append('return_ocr', 'false');

          response = await axios.post('https://api.iapp.co.th/ocr/v3/receipt/file', form, {
            headers: { ...form.getHeaders(), apikey: IAPP_API_KEY },
            timeout: 60000, maxBodyLength: Infinity
          });

          const processed = getProcessed(response.data);
          const [invoiceResult] = await db.promise().query(
            `INSERT INTO ocr_invoices (
              invoice_type, invoice_book, invoice_id, invoice_date, purchase_order_id,
              issuer_name, issuer_address, issuer_tax_id, issuer_phone,
              customer_name, customer_address, customer_tax_id, customer_phone,
              total_cost, discount, total_cost_after_discount, vat, grand_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              processed?.invoiceType || null,
              processed?.invoiceBook || null,
              processed?.invoiceID || null,
              toISOFromDDMMYYYY(processed?.invoiceDate) || null,
              processed?.purchaseOrderID || null,
              processed?.issuerName || null,
              processed?.issuerAddress || null,
              processed?.issuerTaxID || null,
              processed?.issuerPhone || null,
              processed?.customerName || null,
              processed?.customerAddress || null,
              processed?.customerTaxID || null,
              processed?.customerPhone || null,
              Number(processed?.totalCost) || 0,
              Number(processed?.discount) || 0,
              Number(processed?.totalCostAfterDiscount) || 0,
              Number(processed?.vat) || 0,
              Number(processed?.grandTotal) || 0
            ]
          );
          const insertedInvoiceId = invoiceResult.insertId;

          if (Array.isArray(processed?.items)) {
            for (const item of processed.items) {
              await db.promise().query(
                `INSERT INTO ocr_invoice_items (
                  invoice_id, item_no, item_code, item_name, item_unit, item_unit_cost, item_total_cost
                ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                  insertedInvoiceId,
                  item.itemNo || null,
                  item.itemCode || null,
                  item.itemName || null,
                  item.itemUnit || null,
                  Number(item.itemUnitCost) || 0,
                  Number(item.itemTotalCost) || 0
                ]
              );
            }
          }

          results.push({ filename: file.originalname, status: 'inserted' });

        } else if (documentType === 'tax_cert') {
          form.append('return_image', 'false');
          form.append('return_ocr', 'false');

          response = await axios.post('https://api.iapp.co.th/ocr/v3/tax-deduction-certificate-prd/file', form, {
            headers: { ...form.getHeaders(), apikey: IAPP_API_KEY },
            timeout: 60000, maxBodyLength: Infinity
          });

          const d = getProcessed(response.data);
          if (!d || typeof d !== 'object' || !d.documentNumber) {
            results.push({ filename: file.originalname, status: 'error', error_code: 'OCR_REQUEST_FAILED', message: 'Missing processed data' });
          } else {
            const normalizedJsonRaw = getRaw(response.data);

            const [mainResult] = await db.promise().query(
              `INSERT INTO ocrtaxcert (
                filename, document_type, document_form, book_number, document_number,
                tax_deductor_name, tax_deductor_tax_id, tax_deductor_address,
                taxpayer_name, taxpayer_tax_id, taxpayer_address,
                payment_types, total_amount, total_tax,
                social_security_amount, social_security_year,
                tax_payer_method, jsonraw
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                file.originalname,
                d.documentType || '',
                d.documentForm || '',
                d.bookNumber || '',
                d.documentNumber || '',
                d.taxDeductor?.name || '',
                d.taxDeductor?.taxId || '',
                d.taxDeductor?.address || '',
                d.taxpayer?.name || '',
                d.taxpayer?.taxId || '',
                d.taxpayer?.address || '',
                JSON.stringify(d.paymentTypes || []),
                d.totalAmount || 0,
                d.totalTax || 0,
                d.socialSecurity?.amount || 0,
                d.socialSecurity?.year !== undefined && d.socialSecurity?.year !== '' ? d.socialSecurity.year : null,
                d.taxPayerMethod || '',
                JSON.stringify(normalizedJsonRaw)
              ]
            );

            const taxCertId = mainResult.insertId;

            if (Array.isArray(d.paymentTypes)) {
              for (const p of d.paymentTypes) {
                if (!p.paymentDate) continue;
                await db.promise().query(
                  `INSERT INTO ocrtaxcert_payments (
                    tax_cert_id, payment_date, amount, withholding_tax
                  ) VALUES (?, ?, ?, ?)`,
                  [
                    taxCertId,
                    convertToDate(p.paymentDate),
                    p.amount || 0,
                    p.withholdingTax || 0
                  ]
                );
              }
            }

            results.push({ filename: file.originalname, status: 'inserted' });
          }

        } else if (documentType === 'thai_doc') {
          // ใช้ form แยกเพื่อกันชื่อซ้ำ
          const form2 = new FormData();
          form2.append('file', fs.createReadStream(file.path));

          const response2 = await axios.post('https://api.iapp.co.th/document-ocr/ocr', form2, {
            headers: { apikey: IAPP_API_KEY, ...form2.getHeaders() },
            timeout: 60000, maxBodyLength: Infinity
          });

          const resultData = response2.data;

          await db.promise().query(
            `INSERT INTO ocr_documents (document_type, filename, content, created_at)
             VALUES (?, ?, ?, NOW())`,
            ['iapp_doc', file.originalname, JSON.stringify(resultData)]
          );

          results.push({ filename: file.originalname, status: 'inserted' });

        } else if (documentType === 'thai_credit') {
          form.append('return_image', 'false');
          form.append('return_ocr', 'false');

          response = await axios.post('https://api.iapp.co.th/ocr/v3/creditcard-statement/file', form, {
            headers: { ...form.getHeaders(), apikey: IAPP_API_KEY },
            timeout: 60000, maxBodyLength: Infinity
          });

          const processed = getProcessed(response.data);
          const jsonraw = response.data;

          if (!processed || typeof processed !== 'object') {
            results.push({ filename: file.originalname, status: 'error', error_code: 'OCR_REQUEST_FAILED', message: 'Missing processed data' });
          } else {
            const [mainResult] = await db.promise().query(
              `INSERT INTO ocr_credit_docs (
                filename, card_holder_name, card_number, bank_name, bank_address, bank_tax_id, bank_phone,
                statement_type, statement_date, due_date, closing_date,
                credit_limit, new_balance_payment, minimum_payment_due, interest_rate, payment_account_no,
                previous_balance, this_period_balance, total_payments, total_interest_charges,
                reward_points, reward_earned, reward_bonus, reward_redeemed, reward_outstanding,
                barcode_no, jsonraw
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, STR_TO_DATE(?, '%d/%m/%Y'), STR_TO_DATE(?, '%d/%m/%Y'), STR_TO_DATE(?, '%d/%m/%Y'),
                        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                file.originalname,
                processed.cardHolderName,
                processed.cardNumber,
                processed.bankName,
                processed.bankAddress,
                processed.bankTaxID,
                processed.bankPhone,
                processed.statementType,
                processed.statementDate,
                processed.dueDate,
                processed.closingDate,
                processed.creditLimit,
                processed.newBalancePayment,
                processed.minimumPaymentDue,
                processed.interestRate,
                processed.paymentByDebitAccountNo,
                processed.previousBalance,
                processed.thisPeriodBalance,
                processed.totalPayments,
                processed.totalInterestCharges,
                processed.reward?.rewardAccumulatedPoints || 0,
                processed.reward?.rewardPointsEarned || 0,
                processed.reward?.bonusPointsEarned || 0,
                processed.reward?.pointsRedeemed || 0,
                processed.reward?.pointsOutstanding || 0,
                processed.paymentBarcodeNo,
                JSON.stringify(jsonraw)
              ]
            );

            const creditDocId = mainResult.insertId;

            if (Array.isArray(processed.transactions)) {
              for (const t of processed.transactions) {
                await db.promise().query(
                  `INSERT INTO ocr_credit_transactions (
                    credit_doc_id, transaction_date, posting_date, description, foreign_amount, foreign_currency_code, amount_thb
                  ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                  [
                    creditDocId,
                    t.transactionDate,
                    t.postingDate,
                    t.description,
                    t.foreignAmount,
                    t.foreignCurrencyCode,
                    t.amountTHB
                  ]
                );
              }
            }

            if (Array.isArray(processed.payments_adjustment_others)) {
              for (const p of processed.payments_adjustment_others) {
                await db.promise().query(
                  `INSERT INTO ocr_credit_payments (
                    credit_doc_id, transaction_date, posting_date, description, foreign_amount, foreign_currency_code, amount_thb
                  ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                  [
                    creditDocId,
                    p.transactionDate,
                    p.postingDate,
                    p.description,
                    p.foreignAmount,
                    p.foreignCurrencyCode,
                    p.amountTHB
                  ]
                );
              }
            }

            results.push({ filename: file.originalname, status: 'inserted' });
          }
        }

      } catch (err) {
        // log เพื่อดีบั๊กตรงจุด
        const status = err?.response?.status;
        const providerMsg = err?.response?.data?.message || err?.response?.data?.error || null;
        console.error('OCR provider error:', status, providerMsg);

        const kind = classifyOcrError(err);
        results.push({
          filename: file.originalname,
          status: 'error',
          error_code: kind.code, 
          message: kind.msg,
          provider_message: providerMsg || undefined
        });
      } finally {
        // ลบไฟล์ไม่ว่ากรณีใด ๆ
        try { fs.unlinkSync(file.path); } catch {}
      }
    }

    // ตีสถานะรวม: ถ้ามี provider down → 503, ถ้า quota หมด → 429, ไม่งั้น 200
    const hasProviderDown = results.some(r => r.status === 'error' && r.error_code === 'OCR_PROVIDER_DOWN');
    const hasQuota = results.some(r => r.status === 'error' && r.error_code === 'OCR_QUOTA_EXCEEDED');
    if (hasProviderDown) return res.status(503).json({ success: false, results });
    if (hasQuota)       return res.status(429).json({ success: false, results });

    return res.json({ success: true, results });

  } catch (error) {
    console.error('OCR error:', error);
    return res.status(500).json({ success: false, error: 'OCR processing failed' });
  }
});

// ── Fetch OCR Results with optional filters ───────────────────
router.get('/', async (req, res) => {
  try {
    const { startDate, endDate, q, documentType } = req.query;
    const conditions = [];
    const values = [];

    if (startDate) { conditions.push('invoice_date >= ?'); values.push(startDate); }
    if (endDate)   { conditions.push('invoice_date <= ?'); values.push(endDate); }
    if (q) {
      conditions.push(`(
        invoice_id LIKE ? OR
        issuer_name LIKE ? OR
        customer_name LIKE ? OR
        issuer_tax_id LIKE ? OR
        customer_tax_id LIKE ?
      )`);
      for (let i = 0; i < 5; i++) values.push(`%${q}%`);
    }
    if (documentType) { conditions.push('invoice_type = ?'); values.push(documentType); }

    const whereClause = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const [rows] = await db.promise().query(
      `SELECT * FROM ocr_invoices ${whereClause} ORDER BY invoice_date DESC`,
      values
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch OCR results' });
  }
});

// ── Fetch items by invoice ID ─────────────────────────────────
router.get('/:id/items', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM ocr_invoice_items WHERE invoice_id = ?', [req.params.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch invoice items' });
  }
});

// ── Delete invoice and its items ──────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    await db.promise().query('DELETE FROM ocr_invoice_items WHERE invoice_id = ?', [req.params.id]);
    const [result] = await db.promise().query('DELETE FROM ocr_invoices WHERE id = ?', [req.params.id]);
    res.json({ success: result.affectedRows > 0 });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete invoice' });
  }
});

// ── Update invoice info ───────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const fields = {
      invoice_type: req.body.invoice_type,
      invoice_book: req.body.invoice_book,
      invoice_id: req.body.invoice_id,
      invoice_date: req.body.invoice_date,
      purchase_order_id: req.body.purchase_order_id,
      issuer_name: req.body.issuer_name,
      issuer_address: req.body.issuer_address,
      issuer_tax_id: req.body.issuer_tax_id,
      issuer_phone: req.body.issuer_phone,
      customer_name: req.body.customer_name,
      customer_address: req.body.customer_address,
      customer_tax_id: req.body.customer_tax_id,
      customer_phone: req.body.customer_phone,
      total_cost: req.body.total_cost,
      discount: req.body.discount,
      total_cost_after_discount: req.body.total_cost_after_discount,
      vat: req.body.vat,
      grand_total: req.body.grand_total
    };

    await db.promise().query('UPDATE ocr_invoices SET ? WHERE id = ?', [fields, id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to update invoice:', error);
    res.status(500).json({ error: 'Update failed' });
  }
});

// ── Export selected invoices with items ───────────────────────
router.post('/export-selected', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'No IDs provided for export' });
    }

    const placeholders = ids.map(() => '?').join(',');
    const [invoices] = await db.promise().query(
      `SELECT * FROM ocr_invoices WHERE id IN (${placeholders}) ORDER BY invoice_date DESC`, ids
    );
    const [items] = await db.promise().query(
      `SELECT * FROM ocr_invoice_items WHERE invoice_id IN (${placeholders}) ORDER BY invoice_id, item_no`, ids
    );

    const wb = xlsx.utils.book_new();
    const invoiceSheet = xlsx.utils.json_to_sheet(invoices);

    const totalGrand = invoices.reduce((sum, r) => sum + (parseFloat(r.grand_total) || 0), 0);
    const totalVat = invoices.reduce((sum, r) => sum + (parseFloat(r.vat) || 0), 0);
    const totalDiscount = invoices.reduce((sum, r) => sum + (parseFloat(r.discount) || 0), 0);
    const summary = [{}, {
      'ชื่อลูกค้า': 'รวมทั้งหมด',
      'ส่วนลด': totalDiscount.toFixed(2),
      'ภาษีมูลค่าเพิ่ม': totalVat.toFixed(2),
      'จำนวนเงินรวมทั้งสิ้น': totalGrand.toFixed(2)
    }];
    xlsx.utils.sheet_add_json(invoiceSheet, summary, { skipHeader: true, origin: -1 });
    xlsx.utils.book_append_sheet(wb, invoiceSheet, 'Invoices');

    const itemSheet = xlsx.utils.json_to_sheet(items.map(i => ({
      InvoiceID: i.invoice_id,
      ItemNo: i.item_no,
      ItemName: i.item_name,
      Unit: i.item_unit,
      UnitCost: i.item_unit_cost,
      TotalCost: i.item_total_cost
    })));
    xlsx.utils.book_append_sheet(wb, itemSheet, 'Invoice_Items');

    const filename = path.join(__dirname, '../ocr_results_selected.xlsx');
    xlsx.writeFile(wb, filename);
    res.download(filename, 'ocr_results_selected.xlsx', () => fs.unlinkSync(filename));
  } catch (error) {
    console.error('Export with items failed:', error);
    res.status(500).json({ error: 'Export failed' });
  }
});

// ── Update single item ────────────────────────────────────────
router.put('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const fields = {
      item_name: req.body.item_name,
      item_unit: req.body.item_unit,
      item_unit_cost: req.body.item_unit_cost,
      item_total_cost: req.body.item_total_cost
    };

    await db.promise().query('UPDATE ocr_invoice_items SET ? WHERE id = ?', [fields, id]);
    res.json({ success: true });
  } catch (err) {
    console.error('❌ Update item failed:', err);
    res.status(500).json({ error: 'Update failed' });
  }
});

module.exports = router;
