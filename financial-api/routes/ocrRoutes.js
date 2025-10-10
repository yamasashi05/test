// routes/ocr-results.js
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

// ───────────────── Logging & Auth ─────────────────
router.use(morgan('dev'));
router.use(verifyToken); // ✅ ต้องมี JWT ทุก endpoint

// ───────────────── Helpers ─────────────────
function toISOFromDDMMYYYY(d) {
  if (!d) return null;
  const [dd, mm, yyyyRaw] = String(d).split('/');
  if (!dd || !mm || !yyyyRaw) return null;
  let yyyy = Number(yyyyRaw);
  if (yyyy > 2400) yyyy -= 543; // รองรับปี พ.ศ.
  const pad = (v) => String(v).padStart(2, '0');
  return `${yyyy}-${pad(mm)}-${pad(dd)}`;
}
// NOTE: เก็บของเดิมไว้ใช้งานเฉพาะ taxcert payments
function convertToDate(d) {
  const [day, month, year] = String(d).split('/');
  return `${year}-${month}-${day}`;
}

// robust extractors สำหรับ response หลายรูปแบบ
function getProcessed(payload) {
  try {
    if (!payload) return null;
    if (Array.isArray(payload?.docs) && payload.docs[0]?.processed) return payload.docs[0].processed;
    if (Array.isArray(payload) && payload[0]?.processed) return payload[0].processed;
    if (payload.processed) return payload.processed;
    if (payload.data) return getProcessed(payload.data);
    return null;
  } catch {
    return null;
  }
}
function getRaw(payload) {
  if (!payload) return null;
  if (Array.isArray(payload?.docs)) return payload;
  if (Array.isArray(payload)) return payload;
  return payload;
}

// แยกประเภทข้อผิดพลาดจากผู้ให้บริการ OCR
function classifyOcrError(err) {
  if (!err || !err.response) {
    return { http: 503, code: 'OCR_PROVIDER_DOWN', msg: 'บริการ OCR ไม่ตอบสนอง/ขัดข้อง' };
  }
  const { status, data } = err.response;
  const text = (typeof data === 'string' ? data : JSON.stringify(data || {})).toLowerCase();
  if ([402, 403, 429].includes(status) ||
    text.includes('quota') || text.includes('limit') || text.includes('exceed') ||
    text.includes('usage') || text.includes('rate') || text.includes('key invalid') ||
    text.includes('insufficient') || text.includes('over limit') || text.includes('token')) {
    return { http: 429, code: 'OCR_QUOTA_EXCEEDED', msg: 'โควต้า/สิทธิ์การใช้งาน OCR หมด หรือคีย์ไม่ถูกต้อง' };
  }
  if ([500, 502, 503, 504].includes(status) || text.includes('internal server error')) {
    return { http: 503, code: 'OCR_PROVIDER_DOWN', msg: 'บริการ OCR ขัดข้อง (ฝั่งผู้ให้บริการ)' };
  }
  return { http: status || 500, code: 'OCR_REQUEST_FAILED', msg: 'เรียกใช้งาน OCR ไม่สำเร็จ' };
}

// ───────────────── Multer ─────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const sanitizedOriginalName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    cb(null, `${timestamp}-${sanitizedOriginalName}`);
  }
});
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
  if (allowedTypes.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Invalid file type'));
};
const upload = multer({ storage, fileFilter });

// ───────────────── Upload OCR files ─────────────────
router.post('/upload', upload.array('files'), async (req, res) => {
  const results = [];
  try {
    const { documentType } = req.body;
    if (!documentType) return res.status(400).json({ error: 'Missing documentType' });

    // ✅ รับ API key จาก Header ถ้ามี (override)
    const overrideKey = req.get('X-OCR-APIKEY');
    const IAPP_API_KEY = overrideKey || process.env.IAPP_API_KEY;
    if (!IAPP_API_KEY) return res.status(500).json({ error: 'Missing OCR API key' });

    for (const file of req.files) {
      let response;
      const form = new FormData();
      form.append('file', fs.createReadStream(file.path));
      const label = `[OCR][${file.originalname}][${Date.now()}]`;
      console.time(label);
      try {
        if (documentType === 'invoice') {
          
          console.log(`\n[OCR] ===== Start invoice OCR =====`);
          console.log(`[OCR] file        : ${file.originalname}`);
          console.log(`[OCR] mimetype    : ${file.mimetype}`);
          console.log(`[OCR] size(bytes) : ${file.size}`);
          console.log(`[OCR] documentType: ${documentType}`);

          form.append('return_image', 'false');
          form.append('return_ocr', 'false');

          response = await axios.post('https://api.iapp.co.th/ocr/v3/receipt/file', form, {
            headers: { ...form.getHeaders(), apikey: IAPP_API_KEY },
            timeout: 60000,
            maxBodyLength: Infinity
          });
          

          // ── วิเคราะห์ response ──
          const processed = getProcessed(response?.data);
          const raw = getRaw(response?.data);

          const invId =
            processed?.invoiceID ?? processed?.invoiceId ?? processed?.invoiceNo ?? null;
          const invDateIso =
            toISOFromDDMMYYYY(processed?.invoiceDate ?? processed?.date ?? null);
          const gTotal =
            Number(processed?.grandTotal ?? processed?.total ?? 0) || 0;

          const hasMinimal =
            !!invId || gTotal > 0 || !!processed?.issuerName || !!processed?.customerName;

          // ── Log ช่วยดีบัก ──
          const isArray = Array.isArray(response?.data);
          const topLevel = isArray ? response.data[0] : response.data;
          const topKeys = topLevel ? Object.keys(topLevel) : [];
          const preview = (() => {
            try {
              const rawStr = JSON.stringify(topLevel);
              return rawStr.length > 1200 ? rawStr.slice(0, 1200) + '...<truncated>' : rawStr;
            } catch (e) { return String(topLevel); }
          })();
          console.log(`[OCR] httpStatus  : ${response?.status}`);
          console.log(`[OCR] dataIsArray : ${isArray}`);
          console.log(`[OCR] dataKeys    : ${topKeys.join(', ') || '(no keys)'}`);
          console.log(`[OCR] dataPreview : ${preview}`);
          console.log(`[OCR] processed?  : ${!!processed}`);
          console.log(`[OCR] invoiceID   : ${invId}`);
          console.log(`[OCR] invoiceDate : ${invDateIso}`);
          console.log(`[OCR] issuerName  : ${processed?.issuerName ?? null}`);
          console.log(`[OCR] customerName: ${processed?.customerName ?? null}`);
          console.log(`[OCR] totals      : totalCost=${processed?.totalCost ?? 0} discount=${processed?.discount ?? 0} net=${processed?.totalCostAfterDiscount ?? 0} vat=${processed?.vat ?? 0} grand=${gTotal}`);
          console.log(`[OCR] itemsCount  : ${Array.isArray(processed?.items) ? processed.items.length : 0}`);

          // ── กันแทรกแถวว่าง ──
          if (!processed || !hasMinimal) {
            console.warn('[OCR] processed missing/minimal not met → skip insert');
            results.push({
              filename: file.originalname,
              status: 'error',
              error_code: 'OCR_REQUEST_FAILED',
              message: 'ผล OCR ไม่สมบูรณ์/ไม่มีข้อมูลที่จำเป็น'
            });
            console.timeEnd(`[OCR][${file.originalname}]`);
            console.log(`[OCR] ===== End invoice OCR (SKIPPED) =====\n`);
            continue;
          }

          // ── เตรียมค่าบันทึก ──
          const values = [
            processed?.invoiceType ?? null,
            processed?.invoiceBook ?? null,
            invId,
            invDateIso,
            processed?.purchaseOrderID ?? null,
            processed?.issuerName ?? null,
            processed?.issuerAddress ?? null,
            processed?.issuerTaxID ?? processed?.issuerTaxId ?? null,
            processed?.issuerPhone ?? null,
            processed?.customerName ?? null,
            processed?.customerAddress ?? null,
            processed?.customerTaxID ?? processed?.customerTaxId ?? null,
            processed?.customerPhone ?? null,
            Number(processed?.totalCost ?? processed?.subTotal ?? 0) || 0,
            Number(processed?.discount ?? 0) || 0,
            Number(processed?.totalCostAfterDiscount ?? processed?.netTotal ?? 0) || 0,
            Number(processed?.vat ?? processed?.vatAmount ?? 0) || 0,
            gTotal,
            JSON.stringify(raw ?? {})
          ];
          console.log('[OCR] INSERT ocr_invoices values:', values);

          // ❗ INSERT รวม jsonraw
          const [invoiceResult] = await db.promise().query(
            `INSERT INTO ocr_invoices (
              invoice_type, invoice_book, invoice_id, invoice_date, purchase_order_id,
              issuer_name, issuer_address, issuer_tax_id, issuer_phone,
              customer_name, customer_address, customer_tax_id, customer_phone,
              total_cost, discount, total_cost_after_discount, vat, grand_total,
              jsonraw
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            values
          );
          const insertedInvoiceId = invoiceResult.insertId;
          console.log(`[OCR] INSERTED ocr_invoices.id = ${insertedInvoiceId}`);

          // ── items ──
          if (Array.isArray(processed?.items)) {
            processed.items.slice(0, 3).forEach((it, idx) => {
              console.log(`[OCR] item #${idx + 1} preview:`, {
                itemNo: it?.itemNo ?? null,
                itemCode: it?.itemCode ?? null,
                itemName: it?.itemName ?? null,
                itemUnit: it?.itemUnit ?? null,
                itemUnitCost: Number(it?.itemUnitCost) || 0,
                itemTotalCost: Number(it?.itemTotalCost) || 0
              });
            });

            for (const item of processed.items) {
              await db.promise().query(
                `INSERT INTO ocr_invoice_items (
                  invoice_id, item_no, item_code, item_name, item_unit, item_unit_cost, item_total_cost
                ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                  insertedInvoiceId,
                  item?.itemNo ?? null,
                  item?.itemCode ?? null,
                  item?.itemName ?? null,
                  item?.itemUnit ?? null,
                  Number(item?.itemUnitCost ?? 0) || 0,
                  Number(item?.itemTotalCost ?? 0) || 0
                ]
              );
            }
            console.log(`[OCR] INSERTED items: ${processed.items.length}`);
          } else {
            console.log('[OCR] No items array found → skip items insert');
          }

          results.push({ filename: file.originalname, status: 'inserted' });
          console.timeEnd(`[OCR][${file.originalname}]`);
          console.log(`[OCR] ===== End invoice OCR =====\n`);
        }
        else if (documentType === 'tax_cert') {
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
          const form2 = new FormData();
          form2.append('file', fs.createReadStream(file.path));

          const response2 = await axios.post(
            'https://api.iapp.co.th/document-ocr/ocr',
            form2,
            {
              headers: { apikey: IAPP_API_KEY, ...form2.getHeaders() },
              timeout: 60000, maxBodyLength: Infinity
            }
          );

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
        const kind = classifyOcrError(err);
        results.push({
          filename: file.originalname,
          status: 'error',
          error_code: kind.code,
          message: kind.msg
        });
      } finally {
        // ✅ Always stop timer and clean up file
        console.timeEnd(label);
        console.log(`[OCR] ===== End invoice OCR =====\n`);
        try { fs.unlinkSync(file.path); } catch { }
      }
    }

    // สรุปสถานะรวม
    const hasProviderDown = results.some(r => r.status === 'error' && r.error_code === 'OCR_PROVIDER_DOWN');
    const hasQuota = results.some(r => r.status === 'error' && r.error_code === 'OCR_QUOTA_EXCEEDED');
    if (hasProviderDown) return res.status(503).json({ success: false, results });
    if (hasQuota) return res.status(429).json({ success: false, results });

    return res.json({ success: true, results });

  } catch (error) {
    console.error('OCR error:', error);
    return res.status(500).json({ success: false, error: 'OCR processing failed' });
  }
});

// ───────────────── Fetch OCR Results with optional filters ─────────────────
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

// ───────────────── Fetch items by invoice ID ─────────────────
router.get('/:id/items', async (req, res) => {
  try {
    const [rows] = await db.promise().query('SELECT * FROM ocr_invoice_items WHERE invoice_id = ?', [req.params.id]);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch invoice items' });
  }
});

// ───────────────── Delete invoice and its items ─────────────────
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

// ───────────────── Update invoice info ─────────────────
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
      grand_total: req.body.grand_total,
      jsonraw: req.body.jsonraw || null
    };

    await db.promise().query('UPDATE ocr_invoices SET ? WHERE id = ?', [fields, id]);
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to update invoice:', error);
    res.status(500).json({ error: 'Update failed' });
  }
});

// ───────────────── Export selected invoices with items ─────────────────
router.post('/export-selected', async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'No IDs provided for export' });
    }

    const placeholders = ids.map(() => '?').join(',');
    const [invoices] = await db.promise().query(`SELECT * FROM ocr_invoices WHERE id IN (${placeholders}) ORDER BY invoice_date DESC`, ids);
    const [items] = await db.promise().query(`SELECT * FROM ocr_invoice_items WHERE invoice_id IN (${placeholders}) ORDER BY invoice_id, item_no`, ids);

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

// ───────────────── Update item ─────────────────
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
