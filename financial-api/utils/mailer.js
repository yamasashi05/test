'use strict';

const nodemailer = require('nodemailer');
const { GoogleGenerativeAI } = require('@google/generative-ai');

function stripHtml(html) {
  return html.replace(/<\/p>\s*<p>/gi, '\n\n') // convert paragraph breaks
             .replace(/<[^>]*>/g, '')          // remove tags
             .trim();
}

/* ──────────────────────────────────────────────
 * Gemini Email Generator
 * ────────────────────────────────────────────── */
function inferDocTypeFromStack() {
  try {
    const s = new Error().stack || '';
    if (/routes[\\\/]invoicesUpdate\.js/i.test(s)) return 'invoice';
    if (/routes[\\\/]receiptsUpdate\.js/i.test(s)) return 'receipt';
    if (/routes[\\\/]quotationsUpdate\.js/i.test(s)) return 'quotation';
  } catch (_) {}
  return 'invoice';
}

async function generateWithGemini({
  companyName,
  customerName,
  // invoice fields
  invoiceRef,
  invoiceDate,
  dueDate,
  total,
  // receipt fields
  docType = null, // will infer from call stack if not provided
  receiptRef,
  receiptDate,
  paidAmount,
  paymentMethod,
  // quotation fields
  quotationRef,
  quotationDate,
  expireDate,
  // company
  company = {},
}) {
  const apiKey = process.env.GEMINI_API_KEY2;
  if (!apiKey) return null;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    });

    const currency = (n) => Number(n || 0).toFixed(2);
    const bank = company?.bank || '';
    const accountName = company?.account_name || '';
    const accountId = company?.account_id || '';
    const tel = company?.tel || '';
    const email = company?.email || '';
    const website = company?.website || '';

    const baseHeader = `You are an assistant that writes professional business emails in Thai (use English only if data appears English-only).
Return ONLY strict JSON (no markdown, no code fences) with keys: subject, body.`;

    const promptInvoice = `
${baseHeader}

Requirements:
- subject: <= 140 chars, clear and professional. Prefer Thai format "ใบแจ้งหนี้ ${invoiceRef || ''}${dueDate ? ' - กำหนดชำระ ' + dueDate : ''}". If not enough data, use English format "Invoice ${invoiceRef || ''}${dueDate ? ' — Due ' + dueDate : ''}".
- body: valid HTML string composed of <p> paragraphs only (no <html>, <body> wrappers).
- Tone: concise, polite, professional. No emojis or marketing fluff.
- Include:
  1) Greeting addressing the customer name if available.
  2) One-paragraph summary mentioning invoice reference, issue date, due date, and total amount (format total to 2 decimals with currency "THB").
  3) Clear call-to-action to review and settle payment by the due date.
  4) If bank details are provided, add a short "การชำระเงิน / Payment" paragraph listing bank, account name, and account number.
  5) Closing thanks and the company signature block. Include company email, tel, or website if available.
  6) Do not include time in issue date and due date.

Data:
Company: ${companyName || ''}
Customer: ${customerName || ''}
InvoiceRef: ${invoiceRef || ''}
InvoiceDate: ${invoiceDate || ''}
DueDate: ${dueDate || ''}
Total: ${currency(total)} THB
Bank: ${bank}
AccountName: ${accountName}
AccountNumber: ${accountId}
CompanyEmail: ${email}
CompanyTel: ${tel}
CompanyWebsite: ${website}
`;

    const promptReceipt = `
${baseHeader}

Write a receipt acknowledgement email (ใบเสร็จรับเงิน) — not a payment request.

Requirements:
- subject: <= 140 chars. Prefer Thai format "ใบเสร็จรับเงิน ${receiptRef || invoiceRef || ''}${receiptDate ? ' - วันที่ ' + receiptDate : ''}". English fallback: "Receipt ${receiptRef || invoiceRef || ''}${receiptDate ? ' — Date ' + receiptDate : ''}".
- body: valid HTML string composed of <p> paragraphs only (no <html>, <body> wrappers).
- Tone: concise, polite, professional. No emojis or marketing fluff.
- Include ONLY:
  1) Greeting addressing the customer name if available.
  2) Confirmation that payment has been received, with amount (2 decimals, THB), date, and method if provided.
  3) Reference to the related invoice number if available.
  4) A line stating that the official receipt PDF is attached.
  5) Closing thanks and the company signature (email/tel/website if available).
- Absolutely DO NOT include any call-to-action to pay or any payment instructions.
- Do not include time in dates.

Data:
Company: ${companyName || ''}
Customer: ${customerName || ''}
ReceiptRef: ${receiptRef || ''}
ReceiptDate: ${receiptDate || ''}
PaidAmount: ${currency(paidAmount)} THB
PaymentMethod: ${paymentMethod || ''}
InvoiceRef: ${invoiceRef || ''}
CompanyEmail: ${email}
CompanyTel: ${tel}
CompanyWebsite: ${website}
`;

    const promptQuotation = `
${baseHeader}

Write a quotation email (ใบเสนอราคา). Do not request payment.

Requirements:
- subject: <= 140 chars. Prefer Thai format "ใบเสนอราคา ${quotationRef || invoiceRef || ''}${expireDate ? ' - หมดอายุ ' + expireDate : ''}". English fallback: "Quotation ${quotationRef || invoiceRef || ''}${expireDate ? ' — Expires ' + expireDate : ''}".
- body: valid HTML string composed of <p> paragraphs only (no <html>, <body> wrappers).
- Tone: concise, polite, professional. No emojis or marketing fluff.
- Include:
  1) Greeting addressing the customer.
  2) Summary mentioning quotation reference, quotation date, validity/expire date, and total amount (format to 2 decimals, THB) if available.
  3) Clear next steps: invite to review, ask questions, or confirm acceptance.
  4) Do NOT include payment instructions or bank details.
  5) Closing thanks and company signature (email/tel/website if available).
- Do not include time in dates.

Data:
Company: ${companyName || ''}
Customer: ${customerName || ''}
QuotationRef: ${quotationRef || invoiceRef || ''}
QuotationDate: ${quotationDate || invoiceDate || ''}
ExpireDate: ${expireDate || dueDate || ''}
Total: ${currency(total)} THB
CompanyEmail: ${email}
CompanyTel: ${tel}
CompanyWebsite: ${website}
`;

    const origin = inferDocTypeFromStack();
    const allowed = new Set(['invoice', 'receipt', 'quotation']);
    let effective = origin;
    if (!allowed.has(effective)) {
      effective = (docType && allowed.has(docType)) ? docType : 'invoice';
    }
    const prompt = effective === 'receipt' ? promptReceipt
                  : effective === 'quotation' ? promptQuotation
                  : promptInvoice;

    const resp = await model.generateContent([{ text: prompt }]);
    const text = resp.response.text();

    // Safety: strip code fences if added
    const jsonText = text
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/i, '')
      .trim();

    const data = JSON.parse(jsonText);

    if (data && data.subject && (data.body || data.body_html)) {
      if (!data.body && data.body_html) data.body = data.body_html;
      return {
        subject: String(data.subject).slice(0, 140),
        body: stripHtml(String(data.body || '')),
      };
    }
  } catch (e) {
    console.error('[mailer.gemini] generation failed:', e.message || e);
  }
  return null;
}

/* ──────────────────────────────────────────────
 * Nodemailer Transporter
 * ────────────────────────────────────────────── */
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/* ──────────────────────────────────────────────
 * Send Invoice Email
 * ────────────────────────────────────────────── */
async function sendInvoiceEmail({ to, cc, bcc, subject, body, attachments = [] }) {
  if (!to) return;

  const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const htmlBody = body
  .replace(/\n/g, '<br>') // convert line breaks
  .replace(/\s\s+/g, ' '); // optional: collapse extra spaces

  await transporter.sendMail({
    from: `"Oaoffice " <${fromAddr}>`,
    to,
    ...(cc ? { cc } : {}),
    ...(bcc ? { bcc } : {}),
    subject,
    body: body,
    html: `
      <html>
        <body>
          ${htmlBody}
          <p>ใบแจ้งหนี้ฉบับเต็มแนบมาเป็น PDF.</p>
        </body>
      </html>
    `,
    attachments: attachments.map(attachment => ({
            filename: attachment.filename,
            content: attachment.content, // Buffer
            contentType: attachment.contentType
        })),
  });
}

/* ──────────────────────────────────────────────
 * Send Receipt Email
 * ────────────────────────────────────────────── */
async function sendReceiptEmail({ to, cc, bcc, subject, body, attachments = [] }) {
  if (!to) return;

  const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const htmlBody = body
    .replace(/\n/g, '<br>')
    .replace(/\s\s+/g, ' ');

  await transporter.sendMail({
    from: `"Oaoffice " <${fromAddr}>`,
    to,
    ...(cc ? { cc } : {}),
    ...(bcc ? { bcc } : {}),
    subject,
    body: body,
    html: `
      <html>
        <body>
          ${htmlBody}
          <p>ใบเสร็จรับเงินแนบมาเป็น PDF.</p>
        </body>
      </html>
    `,
    attachments: attachments.map((attachment) => ({
      filename: attachment.filename,
      content: attachment.content,
      contentType: attachment.contentType,
    })),
  });
}

/* ──────────────────────────────────────────────
 * Exports
 * ────────────────────────────────────────────── */
module.exports = {
  generateWithGemini,
  sendInvoiceEmail,
  sendReceiptEmail,
};
