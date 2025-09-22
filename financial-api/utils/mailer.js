'use strict';

const nodemailer = require('nodemailer');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const fontkit = require('fontkit');

// ---------- Inline logo ----------
const logoPath = path.join(__dirname, '../../Frontend/src/pages/sales/favicon.jpg');
let logoBase64 = '';
try {
  const imgBuf = fs.readFileSync(logoPath);
  logoBase64 = imgBuf.toString('base64');
} catch {
  console.warn('[mailer] logo not found, skipping.');
}

// ---------- Helpers ----------
function fmt(n) {
  return (+n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 });
}
function fmtDate(d) {
  return d ? new Date(d).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' }) : '-';
}

// ---------- Thai font loader (optional) ----------
function loadThaiFontBytes() {
  try {
    const candidates = [];
    if (process.env.PDF_THAI_FONT) candidates.push(process.env.PDF_THAI_FONT);
    candidates.push(
      path.join(process.cwd(), 'assets/fonts/NotoSansThai-Regular.ttf'),
      path.join(process.cwd(), 'assets/fonts/THSarabunNew.ttf'),
      path.join(__dirname, '../assets/fonts/NotoSansThai-Regular.ttf'),
      path.join(__dirname, '../assets/fonts/THSarabunNew.ttf')
    );
    for (const p of candidates) {
      if (p && fs.existsSync(p)) {
        return fs.readFileSync(p);
      }
    }
  } catch (_) {}
  return null;
}

// Replace non-ASCII when using WinAnsi fonts (to avoid pdf-lib encode errors)
function asciiSafe(str) {
  return String(str || '').replace(/[^\x00-\x7F]/g, '?');
}

// ---------- Build Invoice PDF ----------
async function buildInvoicePdf(quotation = {}, items = [], company = {}, copyType = 'ต้นฉบับ') {
  const pdfDoc = await PDFDocument.create();
  try { pdfDoc.registerFontkit(fontkit); } catch { /* ignore if already registered */ }
  const page = pdfDoc.addPage([595, 842]); // A4 size
  const { height } = page.getSize();

  // Try to embed a Thai-capable font. If not found, fallback to WinAnsi fonts and ASCII-safe text.
  const thaiFontBytes = loadThaiFontBytes();
  const usingThaiFont = !!thaiFontBytes;
  const font = usingThaiFont
    ? await pdfDoc.embedFont(thaiFontBytes, { subset: true })
    : await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = usingThaiFont
    ? font // use same embedded font
    : await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let y = height - 50;

  // Company header
  if (logoBase64) {
    try {
      const logoBytes = Buffer.from(logoBase64, 'base64');
      const logoImg = await pdfDoc.embedJpg(logoBytes);
      page.drawImage(logoImg, { x: 50, y: y - 50, width: 80, height: 40 });
    } catch {}
  }
  page.drawText(usingThaiFont ? (company.company_name || '') : asciiSafe(company.company_name || ''), { x: 150, y: y - 20, size: 14, font: boldFont });

  // Invoice meta
  y -= 80;
  const title = `ใบแจ้งหนี้ / Invoice (${copyType})`;
  page.drawText(usingThaiFont ? title : asciiSafe(title), { x: 50, y, size: 16, font: boldFont });
  y -= 20;
  page.drawText((usingThaiFont ? `Invoice No: ${quotation.invoice_ref || '-'}` : asciiSafe(`Invoice No: ${quotation.invoice_ref || '-'}`)), { x: 50, y, size: 12, font });
  y -= 20;
  page.drawText((usingThaiFont ? `Date: ${fmtDate(quotation.invoice_date)}` : asciiSafe(`Date: ${fmtDate(quotation.invoice_date)}`)), { x: 50, y, size: 12, font });
  y -= 20;
  page.drawText((usingThaiFont ? `Due: ${fmtDate(quotation.due_date)}` : asciiSafe(`Due: ${fmtDate(quotation.due_date)}`)), { x: 50, y, size: 12, font });

  // Customer info
  y -= 40;
  page.drawText(usingThaiFont ? `ลูกค้า: ${quotation.customer_name || ''}` : asciiSafe(`Customer: ${quotation.customer_name || ''}`), { x: 50, y, size: 12, font });
  y -= 20;
  page.drawText(usingThaiFont ? `เลขผู้เสียภาษี: ${quotation.customer_tax_id || ''}` : asciiSafe(`Tax ID: ${quotation.customer_tax_id || ''}`), { x: 50, y, size: 12, font });
  y -= 20;
  page.drawText(usingThaiFont ? `ที่อยู่: ${quotation.customer_address || ''}` : asciiSafe(`Address: ${quotation.customer_address || ''}`), { x: 50, y, size: 12, font });

  // Table header
  y -= 40;
  page.drawText('No', { x: 50, y, size: 10, font: boldFont });
  page.drawText('Description', { x: 80, y, size: 10, font: boldFont });
  page.drawText('Qty', { x: 250, y, size: 10, font: boldFont });
  page.drawText('Unit Price', { x: 300, y, size: 10, font: boldFont });
  page.drawText('Discount', { x: 380, y, size: 10, font: boldFont });
  page.drawText('Amount', { x: 460, y, size: 10, font: boldFont });
  y -= 15;

  // Table rows
  items.forEach((item, i) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unit_price) || 0;
    const discount = Number(item.item_discount) || 0;
    const amt = qty * price - discount;

    page.drawText(String(i + 1), { x: 50, y, size: 10, font });
    page.drawText(usingThaiFont ? (item.description || '') : asciiSafe(item.description || ''), { x: 80, y, size: 10, font });
    page.drawText(String(qty), { x: 250, y, size: 10, font });
    page.drawText(fmt(price), { x: 300, y, size: 10, font });
    page.drawText(fmt(discount), { x: 380, y, size: 10, font });
    page.drawText(fmt(amt), { x: 460, y, size: 10, font });
    y -= 15;
  });

  // Total
  y -= 30;
  const totalTxt = `ยอดชำระ: ${fmt(quotation.total)} บาท`;
  page.drawText(usingThaiFont ? totalTxt : asciiSafe(`Total: ${fmt(quotation.total)} THB`), { x: 380, y, size: 12, font: boldFont });

  // Payment info
  if (company.bank) {
    y -= 40;
    page.drawText(usingThaiFont ? `บัญชี: ${company.account_name}` : asciiSafe(`Account: ${company.account_name}`), { x: 50, y, size: 12, font });
    y -= 20;
    page.drawText(usingThaiFont ? `ธนาคาร: ${company.bank}` : asciiSafe(`Bank: ${company.bank}`), { x: 50, y, size: 12, font });
    y -= 20;
    page.drawText(usingThaiFont ? `เลขที่บัญชี: ${company.account_id}` : asciiSafe(`Account No: ${company.account_id}`), { x: 50, y, size: 12, font });

    // PromptPay QR
    if (company.qr_code && quotation.total > 0) {
      const qrData = await QRCode.toDataURL(company.qr_code, { width: 100, margin: 1 });
      const qrBytes = Buffer.from(qrData.split(',')[1], 'base64');
      const qrImg = await pdfDoc.embedPng(qrBytes);
      page.drawImage(qrImg, { x: 400, y: y - 80, width: 100, height: 100 });
    }
  }

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}

// ---------- Gemini email body ----------
async function generateWithGemini({ companyName, customerName, invoiceRef, invoiceDate, dueDate, total }) {
  const apiKey = process.env.GEMINI_API_KEY2;
  if (!apiKey) return null;
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-2.0-flash' });

    const currency = (n) => Number(n || 0).toFixed(2);
    const prompt = `
You are an assistant that writes professional invoice emails in Thai.
Return strict JSON with keys: subject, body.
Tone: concise, polite, professional. Use English if unsure.

Company: ${companyName || ''}
Customer: ${customerName || ''}
InvoiceRef: ${invoiceRef || ''}
InvoiceDate: ${invoiceDate || ''}
DueDate: ${dueDate || ''}
Total: ${currency(total)}
    `;

    const resp = await model.generateContent([{ text: prompt }]);
    const text = resp.response.text();
    const jsonText = text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    const data = JSON.parse(jsonText);
    if (data && data.subject && data.body) return data;
  } catch (e) {
    console.error('[mailer.gemini] generation failed:', e.message || e);
  }
  return null;
}

// ---------- Nodemailer transporter ----------
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ---------- Send Invoice Email ----------
async function sendInvoiceEmail({ to, quotation, items = [], company, copyType }) {
  if (!to) return;
  const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USER;

  let subject = `Invoice ${quotation?.invoice_ref || ''}`.trim();
  let htmlBody = `
    <p>เรียนคุณ ${quotation?.customer_name || ''},</p>
    <p>กรุณาพบใบแจ้งหนี้แนบมาพร้อมนี้</p>
  `;

  // Try Gemini AI for subject + body
  try {
    const gen = await generateWithGemini({
      companyName: company?.company_name,
      customerName: quotation?.customer_name,
      invoiceRef: quotation?.invoice_ref,
      invoiceDate: quotation?.invoice_date,
      dueDate: quotation?.due_date,
      total: quotation?.total,
    });
    if (gen) {
      subject = String(gen.subject).slice(0, 140);
      htmlBody = `<p>${gen.body}</p>`;
    }
  } catch (_) {}

  // Generate PDF
  const pdfBytes = await buildInvoicePdf(quotation, items, company, copyType);

  await transporter.sendMail({
    from: fromAddr,
    to,
    subject,
    html: `
      <html>
        <body>
          ${htmlBody}
          <p>ใบแจ้งหนี้ฉบับเต็มแนบมาเป็น PDF.</p>
        </body>
      </html>
    `,
    attachments: [
      {
        filename: `Invoice-${quotation.invoice_ref || 'invoice'}.pdf`,
        content: pdfBytes,
        contentType: 'application/pdf',
      },
    ],
  });
}

module.exports = { sendInvoiceEmail };
