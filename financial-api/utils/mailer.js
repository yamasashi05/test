'use strict';

const nodemailer = require('nodemailer');
<<<<<<< HEAD
const { GoogleGenerativeAI } = require('@google/generative-ai');
=======
>>>>>>> 1ee2e80701f6115049c974406c0ec7f5fde67650

// Create a reusable transporter using Gmail (or env-provided SMTP)
// Requires EMAIL_USER and EMAIL_PASS in environment.
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

<<<<<<< HEAD
// Generate email content via Gemini (if configured)
async function generateWithGemini(payload) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY2;
  if (!apiKey) return null;
  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-1.5-flash' });

    const currency = (n) => Number(n || 0).toFixed(2);
    const prompt = `You are an assistant that writes professional invoice emails.\nReturn strict JSON with keys: subject, html.\nTone: concise, friendly, professional. Use English if unsure.\nCompany: ${payload.companyName || ''}\nCustomer: ${payload.customerName || ''}\nInvoiceRef: ${payload.invoiceRef || ''}\nInvoiceDate: ${payload.invoiceDate || ''}\nDueDate: ${payload.dueDate || ''}\nTotal: ${currency(payload.total)}\nItems: ${JSON.stringify((payload.items || []).map(it => ({ description: String(it.description || ''), quantity: Number(it.quantity || 0), unit_price: Number(it.unit_price || 0), discount: Number(it.item_discount || 0) })))}\nConstraints:\n- The html must be a complete fragment suitable for email, minimal inline styles only.\n- Avoid external links and images.\n- Keep under 3000 characters.\nOutput only JSON.`;

    const resp = await model.generateContent([{ text: prompt }]);
    const text = resp.response.text();
    const jsonText = text.replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    const data = JSON.parse(jsonText);
    if (data && data.subject && data.html) return data;
  } catch (e) {
    console.error('[mailer.gemini] generation failed:', e.message || e);
  }
  return null;
}

function buildFallbackHtml({ companyName, customerName, invoiceRef, invoiceDate, dueDate, total, items = [] }) {
=======
async function sendInvoiceEmail({ to, companyName, customerName, invoiceRef, invoiceDate, dueDate, total, items = [] }) {
  if (!to) return;

>>>>>>> 1ee2e80701f6115049c974406c0ec7f5fde67650
  const currency = (n) => {
    const num = Number(n || 0);
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const rows = items
    .map((it, idx) => {
      const qty = Number(it.quantity || 0);
      const price = Number(it.unit_price || 0);
      const discount = Number(it.item_discount || 0);
      const base = Math.max(0, (qty * price) - discount);
      return `
        <tr>
          <td style="padding:6px 8px;border:1px solid #e5e7eb;">${idx + 1}</td>
          <td style="padding:6px 8px;border:1px solid #e5e7eb;">${(it.description || '').toString().replace(/</g, '&lt;')}</td>
          <td style="padding:6px 8px;border:1px solid #e5e7eb;" align="right">${qty}</td>
          <td style="padding:6px 8px;border:1px solid #e5e7eb;" align="right">${currency(price)}</td>
          <td style="padding:6px 8px;border:1px solid #e5e7eb;" align="right">${currency(discount)}</td>
          <td style="padding:6px 8px;border:1px solid #e5e7eb;" align="right">${currency(base)}</td>
        </tr>`;
    })
    .join('');

  const html = `
    <div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827;">
      <h2 style="margin-bottom:4px;">Invoice ${invoiceRef || ''}</h2>
      <p style="margin:0 0 16px 0;color:#374151;">${companyName ? companyName + ' — ' : ''}Customer: ${customerName || ''}</p>

      <table style="font-size:14px;margin-bottom:12px;">
        <tr><td style="color:#6b7280;padding-right:8px;">Invoice date:</td><td>${invoiceDate || ''}</td></tr>
        <tr><td style="color:#6b7280;padding-right:8px;">Due date:</td><td>${dueDate || ''}</td></tr>
      </table>

      <table style="border-collapse:collapse;width:100%;font-size:14px;margin-bottom:12px;">
        <thead>
          <tr style="background:#f9fafb;">
            <th style="padding:6px 8px;border:1px solid #e5e7eb;text-align:left;">#</th>
            <th style="padding:6px 8px;border:1px solid #e5e7eb;text-align:left;">Description</th>
            <th style="padding:6px 8px;border:1px solid #e5e7eb;">Qty</th>
            <th style="padding:6px 8px;border:1px solid #e5e7eb;">Unit Price</th>
            <th style="padding:6px 8px;border:1px solid #e5e7eb;">Discount</th>
            <th style="padding:6px 8px;border:1px solid #e5e7eb;">Line Total</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <p style="font-weight:600;font-size:16px;">Amount Due: ${currency(total)}</p>

      <p style="margin-top:20px;color:#6b7280;font-size:12px;">This is an automated message. Please do not reply.</p>
    </div>
  `;
<<<<<<< HEAD
  return html;
}

async function sendInvoiceEmail({ to, companyName, customerName, invoiceRef, invoiceDate, dueDate, total, items = [] }) {
  if (!to) return;
  const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USER;

  let subject = `Invoice ${invoiceRef || ''}`.trim();
  let html = buildFallbackHtml({ companyName, customerName, invoiceRef, invoiceDate, dueDate, total, items });
  try {
    const gen = await generateWithGemini({ companyName, customerName, invoiceRef, invoiceDate, dueDate, total, items });
    if (gen && gen.subject && gen.html) {
      subject = String(gen.subject).slice(0, 140);
      html = String(gen.html).slice(0, 12000);
    }
  } catch (_) {}

  await transporter.sendMail({ from: fromAddr, to, subject, html });
}

module.exports = { sendInvoiceEmail };
=======

  const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USER;

  await transporter.sendMail({
    from: fromAddr,
    to,
    subject: `Invoice ${invoiceRef || ''}`.trim(),
    html,
  });
}

module.exports = { sendInvoiceEmail };

>>>>>>> 1ee2e80701f6115049c974406c0ec7f5fde67650
