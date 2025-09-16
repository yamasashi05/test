'use strict';

const nodemailer = require('nodemailer');

// Create a reusable transporter using Gmail (or env-provided SMTP)
// Requires EMAIL_USER and EMAIL_PASS in environment.
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendInvoiceEmail({ to, companyName, customerName, invoiceRef, invoiceDate, dueDate, total, items = [] }) {
  if (!to) return;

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

  const fromAddr = process.env.EMAIL_FROM || process.env.EMAIL_USER;

  await transporter.sendMail({
    from: fromAddr,
    to,
    subject: `Invoice ${invoiceRef || ''}`.trim(),
    html,
  });
}

module.exports = { sendInvoiceEmail };

