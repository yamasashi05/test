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
async function generateWithGemini({
  companyName,
  customerName,
  invoiceRef,
  invoiceDate,
  dueDate,
  total,
  company = {},
}) {
  const apiKey = process.env.GEMINI_API_KEY2;
  if (!apiKey) return null;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    });

    const currency = (n) => Number(n || 0).toFixed(2);
    const bank = company?.bank || '';
    const accountName = company?.account_name || '';
    const accountId = company?.account_id || '';
    const tel = company?.tel || '';
    const email = company?.email || '';
    const website = company?.website || '';

    const prompt = `
You are an assistant that writes professional business invoice emails in Thai (use English only if data appears English-only).
Return ONLY strict JSON (no markdown, no code fences) with keys: subject, body.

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
        body: stripHtml(String(data.body || ''  )),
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
async function sendInvoiceEmail({ to, subject, body, attachments = [] }) {
  if (!to) return;

  const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const htmlBody = body
  .replace(/\n/g, '<br>') // convert line breaks
  .replace(/\s\s+/g, ' '); // optional: collapse extra spaces

  await transporter.sendMail({
    from: fromAddr,
    to,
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
 * Exports
 * ────────────────────────────────────────────── */
module.exports = {
  generateWithGemini,
  sendInvoiceEmail,
};
