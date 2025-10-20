const cron = require('node-cron');
const moment = require('moment-timezone');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const db = require('../db');

const invoicesRoute = require('./invoicesUpdate');
const lineNotifier = require('../utils/lineNotifier');

const { createInvoiceFromMonthlyTax } = invoicesRoute;

const TZ = 'Asia/Bangkok';
const DEFAULT_CRON = process.env.SERVICE_CONTRACT_INVOICE_CRON || '0 7 5 * *';
const JOB_FLAG_ENV = 'DISABLE_SERVICE_CONTRACT_INVOICE_CRON';
const BASE_URL = (process.env.BASE_URL || '').trim().replace(/\/$/, '');
const PDF_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'line', 'invoices');
const fsAsync = fs.promises;

const parseNumericEnv = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
};

async function findPrevHeader(companyId, year, month) {
  const [rows] = await db.promise().query(
    `SELECT *
       FROM monthly_tax_headers
      WHERE company_id = ?
        AND (year < ? OR (year = ? AND month < ?))
      ORDER BY year DESC, month DESC
      LIMIT 1`,
    [companyId, year, year, month]
  );
  return rows[0] || null;
}

async function ensureMonthlyTaxHeader(companyId, year, month, { userId, invoiceBy }) {
  const [[existing]] = await db.promise().query(
    'SELECT * FROM monthly_tax_headers WHERE company_id = ? AND year = ? AND month = ? LIMIT 1',
    [companyId, year, month]
  );

  let headerId;

  if (!existing) {
    let smeToUse = null;
    let invoiceByToUse = invoiceBy || '';

    const prev = await findPrevHeader(companyId, year, month);
    if (prev?.sme_company_id != null) smeToUse = prev.sme_company_id;
    if (!invoiceByToUse && prev?.invoice_by) invoiceByToUse = prev.invoice_by;

    const [ins] = await db.promise().query(
      `INSERT INTO monthly_tax_headers
         (company_id, year, month, invoice_by, sme_company_id, created_by, updated_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [companyId, year, month, invoiceByToUse || '', smeToUse, userId || null, userId || null]
    );
    headerId = ins.insertId;
  } else {
    headerId = existing.id;
    const updates = [];
    const params = [];

    if (existing.sme_company_id == null) {
      const prev = await findPrevHeader(companyId, year, month);
      if (prev?.sme_company_id != null) {
        updates.push('sme_company_id = ?');
        params.push(prev.sme_company_id);
      }
      if (!existing.invoice_by && (invoiceBy || prev?.invoice_by)) {
        updates.push('invoice_by = ?');
        params.push(invoiceBy || prev?.invoice_by || '');
      }
    } else if (!existing.invoice_by && invoiceBy) {
      updates.push('invoice_by = ?');
      params.push(invoiceBy);
    }

    if (updates.length) {
      updates.push('updated_by = ?');
      params.push(userId || null);
      await db.promise().query(
        `UPDATE monthly_tax_headers SET ${updates.join(', ')} WHERE id = ?`,
        [...params, headerId]
      );
    }
  }

  const [[header]] = await db.promise().query(
    `SELECT id AS header_id, company_id, year, month, invoice_by, sme_company_id,
            invoice_id, invoice_ref, invoice_date, due_date
       FROM monthly_tax_headers
      WHERE id = ?`,
    [headerId]
  );

  return header || null;
}

async function fetchActiveContractCompanyIds(companyFilter = []) {
  if (Array.isArray(companyFilter) && companyFilter.length) {
    return companyFilter;
  }
  const [rows] = await db.promise().query(
    `SELECT DISTINCT company_id
       FROM company_contract_items
      WHERE is_active = 1
        AND amount > 0
      ORDER BY company_id`
  );
  return rows.map(row => Number(row.company_id)).filter(id => Number.isFinite(id) && id > 0);
}

async function resolveAutomationContext() {
  const userId = parseNumericEnv(process.env.SERVICE_CONTRACT_AUTOMATION_USER_ID);
  if (!userId) {
    console.warn('[serviceContractInvoices] Skipped: SERVICE_CONTRACT_AUTOMATION_USER_ID is not configured.');
    return null;
  }

  let teamId = parseNumericEnv(process.env.SERVICE_CONTRACT_AUTOMATION_TEAM_ID);
  const skipTeamCheck = process.env.SERVICE_CONTRACT_SKIP_TEAM_CHECK === '1';

  if (!teamId) {
    const [rows] = await db.promise().query(
      'SELECT team_id FROM teams_users WHERE user_id = ?',
      [userId]
    );
    const teams = rows.map(row => row.team_id);
    if (teams.length === 1) {
      teamId = teams[0];
    } else if (teams.length === 0) {
      if (!skipTeamCheck) {
        console.warn(`[serviceContractInvoices] Automation user ${userId} is not assigned to any team. Configure SERVICE_CONTRACT_AUTOMATION_TEAM_ID or enable SERVICE_CONTRACT_SKIP_TEAM_CHECK.`);
        return null;
      }
    } else {
      console.warn(`[serviceContractInvoices] Automation user ${userId} belongs to multiple teams. Configure SERVICE_CONTRACT_AUTOMATION_TEAM_ID.`);
      return null;
    }
  }

  if (!teamId && !skipTeamCheck) {
    return null;
  }

  if (skipTeamCheck && !teamId) {
    console.warn('[serviceContractInvoices] SERVICE_CONTRACT_SKIP_TEAM_CHECK=1 requires SERVICE_CONTRACT_AUTOMATION_TEAM_ID to be set.');
    return null;
  }

  const invoiceBy = process.env.SERVICE_CONTRACT_AUTOMATION_INVOICE_BY || '';
  const companyEnv = process.env.SERVICE_CONTRACT_COMPANY_IDS || '';
  const companyFilter = companyEnv
    .split(',')
    .map(token => Number(token.trim()))
    .filter(id => Number.isFinite(id) && id > 0);

  return {
    userId,
    teamId,
    invoiceBy,
    skipTeamCheck,
    companyFilter,
  };
}

const LINE_ATTACHMENT_BUTTON_LIMIT = 20;

function isHttpsUrl(url) {
  return /^https:\/\//i.test(String(url || ''));
}

function sanitizeFileName(input) {
  return String(input || '').replace(/[^a-zA-Z0-9._-]/g, '_');
}

function generateUniqueSuffix() {
  if (typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  }
  return crypto.randomBytes(6).toString('hex');
}

async function ensureDirectoryExists(dirPath) {
  await fsAsync.mkdir(dirPath, { recursive: true });
  return dirPath;
}

function escapeHtml(value) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, (char) => map[char] || char);
}

function formatCurrency(value) {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return '0.00';
  return num.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatQuantity(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  if (Number.isInteger(num)) {
    return num.toLocaleString('th-TH', { maximumFractionDigits: 0 });
  }
  return num.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDisplayDate(value) {
  if (!value) return '-';
  const m = moment.tz(value, TZ);
  if (!m.isValid()) return String(value);
  return m.format('DD MMM YYYY');
}

function renderAddress(value) {
  const raw = String(value || '').trim();
  if (!raw) return '-';
  return escapeHtml(raw).replace(/\n+/g, '<br />');
}

async function fetchInvoicePdfContext(invoiceId) {
  const connection = await db.promise().getConnection();
  try {
    const [[invoice]] = await connection.query(
      `SELECT
         q.*,
         sme.company_name   AS sme_company_name,
         sme.tax_id         AS sme_tax_id,
         sme.address        AS sme_address,
         sme.tel            AS sme_tel,
         sme.email          AS sme_email,
         sme.bank           AS sme_bank,
         sme.account_name   AS sme_account_name,
         sme.account_id     AS sme_account_id
       FROM quotations q
  LEFT JOIN sme_company sme ON sme.id = q.company_id
      WHERE q.id = ?
        AND q.is_invoice = 1
      LIMIT 1`,
      [invoiceId]
    );
    if (!invoice) return null;

    const [items] = await connection.query(
      `SELECT id, product_code, description, quantity, unit_price, remark,
              item_discount, item_vat_percent, item_vat_amount
         FROM quotation_items
        WHERE quotation_id = ?
     ORDER BY id`,
      [invoiceId]
    );

    const seller = {
      name: invoice.sme_company_name || '',
      taxId: invoice.sme_tax_id || '',
      address: invoice.sme_address || '',
      tel: invoice.sme_tel || '',
      email: invoice.sme_email || '',
      bank: invoice.sme_bank || '',
      accountName: invoice.sme_account_name || '',
      accountId: invoice.sme_account_id || '',
    };

    const customer = {
      name: invoice.customer_name || '',
      taxId: invoice.customer_tax_id || '',
      address: invoice.customer_address || '',
    };

    return { invoice, items, seller, customer };
  } finally {
    connection.release();
  }
}

function buildInvoicePdfHtml(context) {
  const { invoice, items, seller, customer } = context;
  const subtotal = Number(invoice.subtotal || 0);
  const discount = Number(invoice.discount || invoice.total_discount || 0);
  const vat = Number(invoice.vat || 0);
  const vatPercent = Number(invoice.vat_percent || 0);
  const total = Number(invoice.total || 0);
  const withholding = Number(invoice.withholding_amount || 0);
  const notes = String(invoice.notes || '').trim();
  const bankParts = [seller.bank, seller.accountName, seller.accountId].filter(Boolean);
  const bankInfo = bankParts.length ? bankParts.join(' • ') : '';

  const itemRows = items.length
    ? items.map((item, index) => {
        const qty = Number(item.quantity || 0);
        const price = Number(item.unit_price || 0);
        const itemDiscount = Number(item.item_discount || 0);
        const baseTotal = (qty * price) - itemDiscount;
        return `
          <tr>
            <td class="cell-center">${index + 1}</td>
            <td>
              <div class="item-name">${escapeHtml(item.description || '')}</div>
              ${item.product_code ? `<div class="item-code">[${escapeHtml(item.product_code)}]</div>` : ''}
              ${item.remark ? `<div class="item-remark">${escapeHtml(item.remark)}</div>` : ''}
            </td>
            <td class="cell-center">${formatQuantity(qty)}</td>
            <td class="cell-right">${formatCurrency(price)}</td>
            <td class="cell-right">${itemDiscount ? formatCurrency(itemDiscount) : '-'}</td>
            <td class="cell-right">${formatCurrency(baseTotal)}</td>
          </tr>
        `;
      }).join('')
    : '<tr><td class="cell-center" colspan="6">ไม่มีรายการ</td></tr>';

  const discountRow = discount > 0
    ? `<tr><th>ส่วนลด</th><td class="cell-right">- ${formatCurrency(discount)}</td></tr>`
    : '';

  const vatLabel = vatPercent ? `ภาษีมูลค่าเพิ่ม (${vatPercent}%)` : 'ภาษีมูลค่าเพิ่ม';
  const withholdingRow = withholding > 0
    ? `<tr><th>หัก ณ ที่จ่าย</th><td class="cell-right">- ${formatCurrency(withholding)}</td></tr>`
    : '';

  return `<!DOCTYPE html>
  <html lang="th">
    <head>
      <meta charset="utf-8" />
      <title>ใบแจ้งหนี้ ${escapeHtml(invoice.invoice_ref || invoice.quotation_no || '')}</title>
      <style>
        body {
          font-family: 'TH Sarabun New', 'Prompt', 'Sarabun', 'Helvetica', 'Arial', sans-serif;
          font-size: 14px;
          color: #111827;
          margin: 0;
          padding: 24px;
        }
        h1 {
          margin: 0 0 12px;
          font-size: 24px;
        }
        .header {
          display: flex;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 20px;
        }
        .seller-info, .invoice-meta {
          flex: 1;
        }
        .invoice-meta table {
          width: 100%;
          border-collapse: collapse;
        }
        .invoice-meta th {
          text-align: left;
          padding: 4px 0;
          font-weight: 600;
        }
        .invoice-meta td {
          text-align: right;
          padding: 4px 0;
        }
        .section {
          margin-bottom: 20px;
        }
        .section-title {
          font-weight: 600;
          margin-bottom: 6px;
          font-size: 16px;
        }
        .info-box {
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          padding: 12px;
          background: #f9fafb;
        }
        .info-box div {
          margin-bottom: 4px;
        }
        .info-box div:last-child {
          margin-bottom: 0;
        }
        table.items {
          width: 100%;
          border-collapse: collapse;
          margin-top: 8px;
        }
        table.items th {
          background: #f1f5f9;
          text-align: left;
          padding: 8px;
          font-weight: 600;
          border-bottom: 1px solid #d1d5db;
        }
        table.items td {
          padding: 8px;
          border-bottom: 1px solid #e5e7eb;
          vertical-align: top;
        }
        table.items td.cell-center {
          text-align: center;
        }
        table.items td.cell-right {
          text-align: right;
        }
        .item-code, .item-remark {
          color: #6b7280;
          font-size: 12px;
          margin-top: 2px;
        }
        .summary-table {
          margin-top: 12px;
          width: 100%;
          border-collapse: collapse;
        }
        .summary-table th {
          text-align: left;
          padding: 6px;
        }
        .summary-table td {
          text-align: right;
          padding: 6px;
        }
        .summary-table tr:nth-child(odd) td {
          background: #f9fafb;
        }
        .footer-note {
          margin-top: 16px;
          font-size: 12px;
          color: #6b7280;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="seller-info">
          <h1>ใบแจ้งหนี้</h1>
          <div><strong>${escapeHtml(seller.name || '')}</strong></div>
          <div>เลขประจำตัวผู้เสียภาษี: ${escapeHtml(seller.taxId || '-')}</div>
          <div>${renderAddress(seller.address)}</div>
          ${seller.tel ? `<div>โทร: ${escapeHtml(seller.tel)}</div>` : ''}
          ${seller.email ? `<div>อีเมล: ${escapeHtml(seller.email)}</div>` : ''}
        </div>
        <div class="invoice-meta">
          <table>
            <tr>
              <th>เลขที่ใบแจ้งหนี้</th>
              <td>${escapeHtml(invoice.invoice_ref || invoice.quotation_no || `INV-${invoice.id}`)}</td>
            </tr>
            <tr>
              <th>วันที่ออก</th>
              <td>${formatDisplayDate(invoice.invoice_date)}</td>
            </tr>
            <tr>
              <th>ครบกำหนด</th>
              <td>${formatDisplayDate(invoice.due_date)}</td>
            </tr>
            <tr>
              <th>ยอดรวมสุทธิ</th>
              <td>${formatCurrency(total)}</td>
            </tr>
          </table>
        </div>
      </div>
      <div class="section">
        <div class="section-title">ข้อมูลผู้รับใบแจ้งหนี้</div>
        <div class="info-box">
          <div><strong>${escapeHtml(customer.name || '-')}</strong></div>
          <div>เลขประจำตัวผู้เสียภาษี: ${escapeHtml(customer.taxId || '-')}</div>
          <div>${renderAddress(customer.address)}</div>
        </div>
      </div>
      <div class="section">
        <div class="section-title">รายการสินค้า/บริการ</div>
        <table class="items">
          <thead>
            <tr>
              <th style="width:6%;">#</th>
              <th style="width:44%;">รายละเอียด</th>
              <th style="width:12%;">จำนวน</th>
              <th style="width:14%;">ราคาต่อหน่วย</th>
              <th style="width:12%;">ส่วนลด</th>
              <th style="width:12%;">ยอดสุทธิ</th>
            </tr>
          </thead>
          <tbody>
            ${itemRows}
          </tbody>
        </table>
        <table class="summary-table">
          <tbody>
            <tr>
              <th>ยอดก่อนภาษี</th>
              <td>${formatCurrency(subtotal)}</td>
            </tr>
            ${discountRow}
            <tr>
              <th>${vatLabel}</th>
              <td>${formatCurrency(vat)}</td>
            </tr>
            ${withholdingRow}
            <tr>
              <th>ยอดสุทธิ</th>
              <td><strong>${formatCurrency(total)}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
      ${bankInfo ? `<div class="footer-note"><strong>ข้อมูลการชำระเงิน:</strong> ${escapeHtml(bankInfo)}</div>` : ''}
      ${notes ? `<div class="footer-note"><strong>หมายเหตุ:</strong> ${escapeHtml(notes)}</div>` : ''}
    </body>
  </html>`;
}

async function generateInvoicePdfAndStore({ invoiceId, invoiceRef }) {
  const context = await fetchInvoicePdfContext(invoiceId);
  if (!context) return null;

  let puppeteer;
  try {
    puppeteer = require('puppeteer');
  } catch (err) {
    console.error('[serviceContractInvoices] PDF generation skipped: puppeteer not installed.', err);
    return null;
  }

  let browser = null;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    const page = await browser.newPage();
    await page.setContent(buildInvoicePdfHtml(context), { waitUntil: 'networkidle0' });
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '20mm', bottom: '20mm', left: '16mm', right: '16mm' },
    });
    await browser.close();
    browser = null;

    await ensureDirectoryExists(PDF_UPLOAD_DIR);
    const baseName = sanitizeFileName(invoiceRef || context.invoice.invoice_ref || `INV-${invoiceId}`).slice(0, 48) || 'invoice';
    const fileName = `${baseName}-${generateUniqueSuffix()}.pdf`;
    const filePath = path.join(PDF_UPLOAD_DIR, fileName);
    await fsAsync.writeFile(filePath, pdfBuffer);

    const publicUrl = isHttpsUrl(BASE_URL)
      ? `${BASE_URL}/uploads/line/invoices/${encodeURIComponent(fileName)}`
      : null;

    return {
      fileName,
      filePath,
      publicUrl,
      size: pdfBuffer.length,
    };
  } finally {
    if (browser) {
      try { await browser.close(); } catch (_) { /* ignore */ }
    }
  }
}

async function prepareInvoicePdfAttachment({ invoiceId, invoiceRef }) {
  if (!invoiceId) return null;
  if (!BASE_URL) {
    console.warn('[serviceContractInvoices] PDF attachment skipped: BASE_URL is not configured.');
    return null;
  }
  if (!isHttpsUrl(BASE_URL)) {
    console.warn('[serviceContractInvoices] PDF attachment skipped: BASE_URL must be HTTPS for LINE delivery.');
    return null;
  }

  const pdfInfo = await generateInvoicePdfAndStore({ invoiceId, invoiceRef });
  if (!pdfInfo?.publicUrl) return null;

  const labelBase = invoiceRef ? `ดาวน์โหลด ${invoiceRef}` : 'ดาวน์โหลดใบแจ้งหนี้';
  return {
    url: pdfInfo.publicUrl,
    label: labelBase,
    buttonLabel: labelBase.length > LINE_ATTACHMENT_BUTTON_LIMIT
      ? `${labelBase.slice(0, LINE_ATTACHMENT_BUTTON_LIMIT - 1)}…`
      : labelBase,
    size: pdfInfo.size || 0,
    fileName: pdfInfo.fileName,
    displayName: pdfInfo.fileName,
    mimeType: 'application/pdf',
  };
}

async function notifyInvoiceToCustomer({ invoiceId, header, companyId, invoiceRef, attachment = null }) {
  if (!invoiceId) {
    return { attempted: false, ok: false, reason: 'no_invoice' };
  }

  const connection = await db.promise().getConnection();
  try {
    const [[invoice]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [invoiceId]
    );
    if (!invoice) {
      return { attempted: false, ok: false, reason: 'invoice_not_found' };
    }

    const targetCustomerId = invoice.customer_id || header?.company_id || companyId || null;
    let customerRow = null;
    if (targetCustomerId) {
      const [[customer]] = await connection.query(
        'SELECT id, name, tax_id FROM customers WHERE id = ? LIMIT 1',
        [targetCustomerId]
      );
      if (customer) {
        customerRow = customer;
      }
    }

    const [[companyRow]] = await connection.query(
      'SELECT id, company_name, tax_id FROM sme_company WHERE id = ? LIMIT 1',
      [invoice.company_id]
    );
    if (!companyRow) {
      return { attempted: false, ok: false, reason: 'company_not_found' };
    }

    const attachments = [];
    if (attachment?.url) {
      attachments.push({
        url: attachment.url,
        label: attachment.label || attachment.buttonLabel || 'ดาวน์โหลดใบแจ้งหนี้',
        buttonLabel: attachment.buttonLabel || null,
        size: attachment.size || 0,
        fileName: attachment.fileName || null,
        displayName: attachment.displayName || attachment.fileName || null,
        mimeType: attachment.mimeType || 'application/pdf',
      });
    }

    return await lineNotifier.sendInvoiceNotification({
      connection,
      invoice,
      customer: customerRow,
      company: { ...companyRow, id: invoice.company_id },
      attachments,
    });
  } catch (error) {
    error.invoiceId = invoiceId;
    error.invoiceRef = invoiceRef || null;
    throw error;
  } finally {
    connection.release();
  }
}

async function runServiceContractInvoiceJob({ io = null, now = null } = {}) {
  const context = await resolveAutomationContext();
  if (!context) return;

  const tzNow = now
    ? moment.tz(now, TZ)
    : moment.tz(TZ);

  const year = tzNow.year();
  const month = tzNow.month() + 1;
  const ymLabel = `${year}-${String(month).padStart(2, '0')}`;
  const invoiceDate = tzNow.clone().endOf('month').format('YYYY-MM-DD');

  const companyIds = await fetchActiveContractCompanyIds(context.companyFilter);
  if (!companyIds.length) {
    console.log(`[serviceContractInvoices] No active contract companies for ${ymLabel}.`);
    return;
  }

  console.log(`[serviceContractInvoices] Starting auto invoice run for ${ymLabel} (${companyIds.length} companies).`);

  let success = 0;
  let skipped = 0;
  let errors = 0;
  let notified = 0;
  let notifySkipped = 0;
  let notifyErrors = 0;

  const lineNotifyEnabled = typeof lineNotifier.isEnabled === 'function' ? lineNotifier.isEnabled() : false;
  if (!lineNotifyEnabled) {
    console.log('[serviceContractInvoices] LINE notifications disabled or not configured.');
  }

  for (const companyId of companyIds) {
    try {
      const header = await ensureMonthlyTaxHeader(companyId, year, month, {
        userId: context.userId,
        invoiceBy: context.invoiceBy,
      });

      if (!header) {
        console.warn(`[serviceContractInvoices] Company ${companyId}: no header could be ensured.`);
        skipped += 1;
        continue;
      }

      if (header.sme_company_id == null) {
        console.warn(`[serviceContractInvoices] Company ${companyId}: missing SME link, skipped.`);
        skipped += 1;
        continue;
      }

      const result = await createInvoiceFromMonthlyTax({
        headerId: header.header_id,
        teamId: context.teamId,
        invoiceDate,
        dueDate: invoiceDate,
        includeContracts: true,
        createdBy: context.userId,
        io,
        skipTeamCheck: context.skipTeamCheck,
      });

      if (result.already_exists) {
        skipped += 1;
        console.log(`[serviceContractInvoices] Company ${companyId}: invoice already exists (${result.invoice_ref || 'N/A'}).`);
      } else {
        success += 1;
        console.log(`[serviceContractInvoices] Company ${companyId}: created invoice ${result.invoice_ref || 'N/A'}.`);
      }

      const invoiceIdForNotification = result?.id || header?.invoice_id || null;
      let pdfAttachment = null;

      if (lineNotifyEnabled && invoiceIdForNotification) {
        try {
          pdfAttachment = await prepareInvoicePdfAttachment({
            invoiceId: invoiceIdForNotification,
            invoiceRef: result.invoice_ref || header?.invoice_ref || null,
          });
          if (pdfAttachment?.url) {
            console.log(`[serviceContractInvoices] Company ${companyId}: prepared invoice PDF attachment (${pdfAttachment.fileName}).`);
          }
        } catch (pdfErr) {
          console.error(`[serviceContractInvoices] Company ${companyId}: PDF attachment error (${result.invoice_ref || header?.invoice_ref || 'N/A'}).`, pdfErr);
        }
      }

      if (lineNotifyEnabled && invoiceIdForNotification) {
        try {
          const notifyOutcome = await notifyInvoiceToCustomer({
            invoiceId: invoiceIdForNotification,
            header,
            companyId,
            invoiceRef: result.invoice_ref || null,
            attachment: pdfAttachment,
          });

          if (!notifyOutcome) {
            notifySkipped += 1;
            console.log(`[serviceContractInvoices] Company ${companyId}: notification skipped (no outcome).`);
          } else if (!notifyOutcome.attempted && notifyOutcome.reason) {
            notifySkipped += 1;
            console.log(`[serviceContractInvoices] Company ${companyId}: notification skipped (${notifyOutcome.reason}).`);
          } else if (notifyOutcome.attempted && notifyOutcome.ok) {
            notified += 1;
            console.log(`[serviceContractInvoices] Company ${companyId}: LINE notification sent (${result.invoice_ref || 'N/A'}).`);
          } else if (notifyOutcome.attempted) {
            notifyErrors += 1;
            console.error(`[serviceContractInvoices] Company ${companyId}: LINE notification failed (${result.invoice_ref || 'N/A'}).`, notifyOutcome);
          } else {
            notifySkipped += 1;
            console.log(`[serviceContractInvoices] Company ${companyId}: notification skipped.`);
          }
        } catch (notifyErr) {
          notifyErrors += 1;
          console.error(`[serviceContractInvoices] Company ${companyId}: LINE notification error (${result.invoice_ref || 'N/A'}).`, notifyErr);
        }
      } else if (lineNotifyEnabled && !invoiceIdForNotification) {
        notifySkipped += 1;
        console.log(`[serviceContractInvoices] Company ${companyId}: notification skipped (missing invoice id).`);
      } else if (!lineNotifyEnabled) {
        notifySkipped += 1;
      }
    } catch (error) {
      if (error?.status === 400 && /ไม่มีรายการ/.test(error.message || '')) {
        skipped += 1;
        console.log(`[serviceContractInvoices] Company ${companyId}: skipped (no payable items).`);
        continue;
      }
      errors += 1;
      console.error(`[serviceContractInvoices] Company ${companyId} failed:`, error);
    }
  }

  console.log(
    `[serviceContractInvoices] Completed run for ${ymLabel}: ${success} created, ${skipped} skipped, ${errors} errors. ` +
    `LINE notify => ${notified} sent, ${notifySkipped} skipped, ${notifyErrors} errors.`
  );
}

function startServiceContractInvoiceCron({ io = null } = {}) {
  if (process.env[JOB_FLAG_ENV] === '1') {
    console.log('[serviceContractInvoices] Cron disabled via environment flag.');
    return;
  }

  cron.schedule(
    DEFAULT_CRON,
    () => {
      runServiceContractInvoiceJob({ io }).catch((err) => {
        console.error('[serviceContractInvoices] Scheduled job error:', err);
      });
    },
    { timezone: TZ }
  );

  console.log(`[serviceContractInvoices] Cron scheduled (${DEFAULT_CRON} ${TZ}).`);
}

module.exports = {
  startServiceContractInvoiceCron,
  runServiceContractInvoiceJob,
};

