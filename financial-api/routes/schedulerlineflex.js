// routes/schedulerlineflex.js
'use strict';

const express = require('express');
const router = express.Router();
const db = require('../db'); // mysql2.createPool (callback style)
const axios = require('axios');
const https = require('https');
const cron = require('node-cron');
const jwt = require('jsonwebtoken');
const mailer = require('../utils/mailer');
const lineNotifier = require('../utils/lineNotifier');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');
require('dotenv').config();

/* ========================= CONFIG ========================= */
const BASE_URL = (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
const API_PREFIX = process.env.API_PREFIX || '/api';
const API_URL = `${BASE_URL}${API_PREFIX}`;       // ex. https://your-domain/api
const TZ = process.env.TZ || 'Asia/Bangkok';

// Timesheet service (แก้ 403 ด้วย header + SELFJWT)
const TS_API_URL = (process.env.TS_API_URL || API_URL).replace(/\/+$/, '');
const TS_API_PATH = process.env.TS_API_PATH || '/ts/admin/summary/day';
const TS_ALLOW_SELF_SIGNED = String(process.env.TS_ALLOW_SELF_SIGNED || '0') === '1';

/** โหมด auth ภายใน (แนะนำ: SELFJWT) */
const TS_AUTH_MODE = (process.env.TS_AUTH_MODE || 'SELFJWT').toUpperCase(); // SELFJWT | BEARER | BASIC | CUSTOM

// SELFJWT config (ใช้ secret เดียวกับระบบ)
const TS_JWT_SECRET = process.env.TS_JWT_SECRET || process.env.JWT_SECRET || '';
const TS_JWT_AUD = process.env.TS_JWT_AUD || 'internal';
const TS_JWT_ISS = process.env.TS_JWT_ISS || 'scheduler';
const TS_JWT_SCOPE = process.env.TS_JWT_SCOPE || 'timesheet.read';
const TS_JWT_EXPIRES_IN = process.env.TS_JWT_EXPIRES_IN || '1h';

// (โหมดอื่นเผื่อไว้)
const TS_AUTH_BEARER = process.env.TS_AUTH_BEARER || '';
const TS_AUTH_BASIC_USER = process.env.TS_AUTH_BASIC_USER || '';
const TS_AUTH_BASIC_PASS = process.env.TS_AUTH_BASIC_PASS || '';
const TS_AUTH_HEADER_KEY = process.env.TS_AUTH_HEADER_KEY || '';
const TS_AUTH_HEADER_VAL = process.env.TS_AUTH_HEADER_VAL || '';

if (!/^https:\/\//i.test(BASE_URL)) {
  console.warn('[Scheduler] WARNING: BASE_URL is not HTTPS — LINE media/links may fail.');
}

const fsAsync = fs.promises;
const LINE_ATTACHMENT_BUTTON_LIMIT = 20;
const LINE_INVOICE_UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'line', 'invoices');

/* ======================= DB Helper ======================== */
function q(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, results, fields) => {
      if (err) return reject(err);
      resolve([results, fields]);
    });
  });
}

/* ========================= Utils ========================== */
const DOW_VALID = new Set(['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']);
const TH2DOW = new Map([['จ', 'MO'], ['อ', 'TU'], ['พ', 'WE'], ['พฤ', 'TH'], ['ศ', 'FR'], ['ส', 'SA'], ['อา', 'SU']]);
const SERVICE_CONTRACT_TYPE = 'lineflex-service-contract-invoice';
const DEFAULT_SC_TEMPLATE = 'ใบแจ้งหนี้ {invoiceRef} สำหรับ {customerName} ยอดสุทธิ {amountTHB} กำหนดชำระ {dueDate}';

function toDowCode(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  const up = s.toUpperCase();
  if (DOW_VALID.has(up)) return up;
  if (TH2DOW.has(s)) return TH2DOW.get(s);
  return null;
}
function looseArray(input) {
  if (Array.isArray(input)) return input.map(String).filter(Boolean);
  if (typeof input !== 'string') return [];
  const s = input.trim();
  if (!s) return [];
  if (s.startsWith('[') || s.startsWith('{') || s.startsWith('"')) {
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) return v.map(String).filter(Boolean);
      if (typeof v === 'string') return [v];
    } catch { }
  }
  if (s.includes(',')) return s.split(',').map(x => x.trim()).filter(Boolean);
  return [s];
}
function normalizeDaysOfWeek(input) {
  const arr = looseArray(input);
  const out = []; const seen = new Set();
  for (const it of arr) {
    const code = toDowCode(it);
    if (code && !seen.has(code)) { seen.add(code); out.push(code); }
  }
  return out;
}
function normalizeGroupIds(input) { return looseArray(input); }
function isValidHHmm(s) { return /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(s || '')); }
function normalizeDayOfMonth(v, fallback = 5) {
  const n = Number(v);
  if (Number.isFinite(n) && n >= 1 && n <= 31) return Math.trunc(n);
  return fallback;
}
function computeScheduleDateNextMonth(baseDateInput, day = 5) {
  let base = baseDateInput ? new Date(baseDateInput) : new Date();
  if (!(base instanceof Date) || Number.isNaN(base.getTime())) {
    base = new Date();
  }
  const targetDay = normalizeDayOfMonth(day, 5);
  const utcYear = base.getUTCFullYear();
  const utcMonth = base.getUTCMonth();
  const nextMonthStart = new Date(Date.UTC(utcYear, utcMonth + 1, 1));
  const endOfNextMonth = new Date(Date.UTC(nextMonthStart.getUTCFullYear(), nextMonthStart.getUTCMonth() + 1, 0));
  const safeDay = Math.min(targetDay, endOfNextMonth.getUTCDate());
  nextMonthStart.setUTCDate(safeDay);
  const year = nextMonthStart.getUTCFullYear();
  const month = String(nextMonthStart.getUTCMonth() + 1).padStart(2, '0');
  const date = String(nextMonthStart.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${date}`;
}

function toYMD(value) {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  const str = String(value).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const [y, m, d] = str.split('-').map((part) => Number(part));
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return dt.toISOString().slice(0, 10);
  }
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function deriveScheduleDay(ymd, fallback = 5) {
  if (typeof ymd !== 'string') return normalizeDayOfMonth(fallback, fallback);
  const match = ymd.match(/^\d{4}-\d{2}-\d{2}$/);
  if (!match) return normalizeDayOfMonth(fallback, fallback);
  const day = Number(match[0].slice(-2));
  if (!Number.isFinite(day)) return normalizeDayOfMonth(fallback, fallback);
  return normalizeDayOfMonth(day, fallback);
}
function safeJSONParse(v, fallback) {
  if (v == null) return fallback;
  if (typeof v === 'object') return v;
  if (typeof v !== 'string') return fallback;
  const s = v.trim(); if (!s) return fallback;
  try { return JSON.parse(s); }
  catch {
    if (s.includes(',')) return s.split(',').map(x => x.trim()).filter(Boolean);
    return s;
  }
}

function sanitizeFilenameSegment(value, fallback = 'invoice') {
  if (!value) return fallback;
  try {
    const normalized = String(value)
      .normalize('NFKD')
      .replace(/[^\w\s-]/g, '')
      .trim();
    const collapsed = normalized.replace(/\s+/g, '-');
    const cleaned = collapsed.replace(/-+/g, '-').replace(/^-|-$/g, '');
    return (cleaned || fallback).slice(0, 64) || fallback;
  } catch {
    return fallback;
  }
}

function buildLineAttachmentLabels(invoiceRef) {
  const base = invoiceRef ? `ดาวน์โหลด ${invoiceRef}` : 'ดาวน์โหลดใบแจ้งหนี้';
  const buttonLabel = base.length > LINE_ATTACHMENT_BUTTON_LIMIT
    ? `${base.slice(0, LINE_ATTACHMENT_BUTTON_LIMIT - 1)}…`
    : base;
  return { label: base, buttonLabel };
}

async function prepareInvoiceAttachmentFromUploads(invoice) {
  if (!invoice?.id) return null;
  if (!BASE_URL || !/^https:\/\//i.test(BASE_URL)) {
    return null;
  }

  const invoiceLabel = invoice.invoice_ref || invoice.quotation_no || `INV-${invoice.id}`;
  const safeBase = sanitizeFilenameSegment(invoiceLabel, 'invoice');

  let dirEntries;
  try {
    dirEntries = await fsAsync.readdir(LINE_INVOICE_UPLOAD_DIR, { withFileTypes: true });
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return null;
    }
    console.error('[Scheduler] Failed to read invoice upload directory', err.message);
    return null;
  }

  let latestName = null;
  let latestStat = null;
  for (const entry of dirEntries) {
    if (!entry.isFile()) continue;
    const name = entry.name;
    if (!name.toLowerCase().endsWith('.pdf')) continue;
    if (!name.startsWith(safeBase)) continue;

    const filePath = path.join(LINE_INVOICE_UPLOAD_DIR, name);
    let stat;
    try {
      stat = await fsAsync.stat(filePath);
    } catch {
      continue;
    }

    if (!latestStat || (stat.mtimeMs || 0) > (latestStat.mtimeMs || 0)) {
      latestName = name;
      latestStat = stat;
    }
  }

  if (!latestName) return null;

  const publicUrl = `${BASE_URL}/uploads/line/invoices/${encodeURIComponent(latestName)}`;
  const { label, buttonLabel } = buildLineAttachmentLabels(invoiceLabel);
  return {
    url: publicUrl,
    label,
    buttonLabel,
    fileName: latestName,
    size: latestStat?.size || 0,
  };
}

async function renderInvoicePdfBuffer({ url, invoice, customer, company }) {
  if (!url || !invoice?.id) return null;

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
      ],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1300, height: 1800, deviceScaleFactor: 2 });

    const logPrefix = `[Scheduler][print:${invoice.id}]`;
    page.on('console', (msg) => {
      try {
        const type = typeof msg.type === 'function' ? msg.type() : 'log';
        console.log(`${logPrefix} console ${type}: ${msg.text()}`);
      } catch {
        console.log(`${logPrefix} console: ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => {
      console.error(`${logPrefix} pageerror:`, err?.message || err);
    });
    page.on('requestfailed', (req) => {
      console.error(`${logPrefix} request failed: ${req.url()} (${req.failure()?.errorText || 'unknown'})`);
    });

    // Pre-seed auth token for the front-end (mirrors login payload)
    if (process.env.JWT_SECRET) {
      const schedulerToken = jwt.sign(
        {
          id: 0,
          username: 'scheduler',
          role: 'system',
        },
        process.env.JWT_SECRET,
        { expiresIn: '10m' },
      );
      await page.evaluateOnNewDocument((token) => {
        try {
          window.localStorage.setItem('token', token);
          window.localStorage.setItem('role', 'system');
        } catch { /* ignore */ }
      }, schedulerToken);
    }

    const invoicePath = `/api/quotations/${invoice.id}`;
    const customerPath = customer?.id ? `/api/customers/id/${customer.id}` : null;
    const companyPath = company?.id ? `/api/sme_company/${company.id}` : null;

    await page.setRequestInterception(true);

    const respondJson = (request, payload) => {
      const origin = request.headers()['origin'] || '*';
      request.respond({
        status: 200,
        contentType: 'application/json',
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Vary': 'Origin',
        },
        body: JSON.stringify(payload),
      }).catch(() => {});
    };

    page.on('request', (request) => {
      const method = request.method();
      if (method !== 'GET') {
        request.continue().catch(() => {});
        return;
      }

      let parsed;
      try {
        parsed = new URL(request.url());
      } catch {
        request.continue().catch(() => {});
        return;
      }

      const pathname = parsed.pathname || '';

      if (invoicePath && pathname === invoicePath) {
        respondJson(request, invoice);
        return;
      }

      if (customerPath && pathname === customerPath) {
        respondJson(request, customer);
        return;
      }

      if (companyPath && pathname === companyPath) {
        respondJson(request, company);
        return;
      }

      request.continue().catch(() => {});
    });

    await page.goto(url, { waitUntil: 'networkidle2', timeout: 120000 });
    await page.waitForSelector('.idoc-a4-paper, .quotation-a4-paper', { timeout: 70000 });
    await new Promise((resolve) => setTimeout(resolve, 800));

    return await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '0mm', bottom: '0mm', left: '0mm', right: '0mm' },
    });
  } catch (err) {
    console.error('[Scheduler] renderInvoicePdfBuffer error', err?.message || err);
    return null;
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch {
        /* ignore */
      }
    }
  }
}

async function generateInvoicePdfToUploads(invoiceRow, { connection, customer, company } = {}) {
  const invoiceId = Number(invoiceRow?.id);
  if (!Number.isFinite(invoiceId)) return null;

  const printBaseRaw = (process.env.INVOICE_PRINT_BASE_URL || BASE_URL || '').trim();
  if (!printBaseRaw) {
    console.warn('[Scheduler] INVOICE_PRINT_BASE_URL or BASE_URL is not configured for invoice PDF generation.');
    return null;
  }
  const printBase = printBaseRaw.replace(/\/+$/, '');

  let dbConnection = connection;
  let releaseAfter = false;
  if (!dbConnection) {
    dbConnection = await db.promise().getConnection();
    releaseAfter = true;
  }

  try {
    const [[invoiceFull]] = await dbConnection.query(
      `SELECT q.*, u.username AS created_by_username
         FROM quotations q
         LEFT JOIN users u ON q.created_by = u.id
        WHERE q.id = ? AND q.is_invoice = 1`,
      [invoiceId]
    );
    if (!invoiceFull) {
      console.warn(`[Scheduler] Invoice ${invoiceId} not found for PDF generation.`);
      return null;
    }

    const [items] = await dbConnection.query(
      'SELECT * FROM quotation_items WHERE quotation_id = ? ORDER BY id',
      [invoiceId]
    );
    invoiceFull.items = items;

    let customerData = customer;
    if (!customerData || customerData.id !== invoiceFull.customer_id || !Array.isArray(customerData.emails)) {
      if (invoiceFull.customer_id) {
        const [[customerRow]] = await dbConnection.query(
          'SELECT * FROM customers WHERE id = ? LIMIT 1',
          [invoiceFull.customer_id]
        );
        if (customerRow) {
          const [emails] = await dbConnection.query(
            'SELECT id, email, type, is_primary, is_active FROM customer_emails WHERE customer_id = ?',
            [invoiceFull.customer_id]
          );
          customerRow.emails = emails;
          customerData = customerRow;
        }
      }
    }

    let companyData = company;
    if (!companyData || companyData.id !== invoiceFull.company_id || !companyData.company_name) {
      if (invoiceFull.company_id) {
        const [[companyRow]] = await dbConnection.query(
          `SELECT id, company_name, name_en, tax_id, email, address, tel, website, bank, account_name, account_id, qr_code
             FROM sme_company WHERE id = ? LIMIT 1`,
          [invoiceFull.company_id]
        );
        if (companyRow) {
          companyData = companyRow;
        }
      }
    }

    await fsAsync.mkdir(LINE_INVOICE_UPLOAD_DIR, { recursive: true });

    const invoiceLabel = invoiceFull.invoice_ref || invoiceFull.quotation_no || `INV-${invoiceFull.id}`;
    const safeBase = sanitizeFilenameSegment(invoiceLabel, 'invoice');
    const timeSuffix = Date.now();
    const fileName = `${safeBase}-${timeSuffix}.pdf`;
    const absolutePath = path.join(LINE_INVOICE_UPLOAD_DIR, fileName);

    console.log(`[Scheduler] Generating invoice PDF ${invoiceFull.invoice_ref || invoiceFull.id} via ${printBase}`);

    const pdfBuffer = await renderInvoicePdfBuffer({
      url: `${printBase}/invoice/${invoiceFull.id}/print`,
      invoice: invoiceFull,
      customer: customerData,
      company: companyData,
    });

    if (!pdfBuffer || !pdfBuffer.length) {
      console.warn(`[Scheduler] Invoice ${invoiceId} PDF generation returned empty buffer.`);
      return null;
    }

    await fsAsync.writeFile(absolutePath, pdfBuffer);
    return { fileName, absolutePath };
  } catch (err) {
    console.error(`[Scheduler] Invoice ${invoiceId} PDF generation error`, err.message);
    return null;
  } finally {
    if (releaseAfter && dbConnection) {
      dbConnection.release();
    }
  }
}

function ymdInTZ(tz = TZ, d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
function getTodayDOW(tz = TZ) {
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(new Date());
  const map = { Sun: 'SU', Mon: 'MO', Tue: 'TU', Wed: 'WE', Thu: 'TH', Fri: 'FR', Sat: 'SA' };
  return map[weekday] || 'MO';
}
function getDayOfMonth(tz = TZ, d = new Date()) {
  const day = new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: '2-digit' }).format(d);
  return Number(day);
}
function altTextFromRows(date, rows) {
  const totalUsers = Array.isArray(rows) ? rows.length : 0;
  const sumNet = Array.isArray(rows) ? rows.reduce((s, r) => s + (+r.net_minutes || 0), 0) : 0;
  return `สรุปรายวัน (${date}) รวม ${totalUsers} คน — net ${sumNet} นาที`;
}
function redact(s, keep = 6) {
  if (!s) return s;
  const t = String(s);
  return t.length <= keep ? '*'.repeat(t.length) : t.slice(0, keep) + '…';
}

/* ================== Axios to Timesheet =================== */
const httpsAgent = TS_ALLOW_SELF_SIGNED ? new https.Agent({ rejectUnauthorized: false }) : undefined;

const tsAxios = axios.create({
  baseURL: TS_API_URL,
  timeout: 15000,
  httpsAgent,
});

// SELFJWT → สร้าง JWT อายุสั้นทุกครั้ง
function getSelfJwt() {
  if (!TS_JWT_SECRET) return null;
  const payload = {
    sub: 'scheduler',
    role: process.env.TS_JWT_ROLE || 'system',
    aud: TS_JWT_AUD,
    scope: String(TS_JWT_SCOPE).split(',').map(s => s.trim()).filter(Boolean),
    iss: TS_JWT_ISS,
  };
  return jwt.sign(payload, TS_JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: TS_JWT_EXPIRES_IN,
  });
}

function buildTsHeaders() {
  const headers = {};
  if (TS_AUTH_MODE === 'SELFJWT') {
    const t = getSelfJwt();
    if (t) headers.Authorization = `Bearer ${t}`;
    return headers;
  }
  if (TS_AUTH_BEARER) headers.Authorization = `Bearer ${TS_AUTH_BEARER}`;
  if (TS_AUTH_BASIC_USER || TS_AUTH_BASIC_PASS) {
    const b64 = Buffer.from(`${TS_AUTH_BASIC_USER}:${TS_AUTH_BASIC_PASS}`).toString('base64');
    headers.Authorization = `Basic ${b64}`;
  }
  if (TS_AUTH_HEADER_KEY && TS_AUTH_HEADER_VAL) headers[TS_AUTH_HEADER_KEY] = TS_AUTH_HEADER_VAL;
  return headers;
}

function normalizeTargets(input) {
  if (!input) return [];
  const arr = Array.isArray(input) ? input : [input];
  const out = [];
  for (const it of arr) {
    if (!it || typeof it !== 'object') continue;
    const customerIdRaw = it.customerId ?? it.customer_id ?? it.companyId ?? it.company_id;
    const customerId = Number(customerIdRaw);
    const peerId = it.peerId || it.peer_id || it.lineId || it.groupId || it.id;
    if (!Number.isFinite(customerId) || customerId <= 0) continue;
    if (!peerId) continue;
    out.push({ customerId, peerId: String(peerId) });
  }
  return out;
}
function normalizeSelectedInvoiceMap(input) {
  const map = new Map();
  if (!input) return map;

  function addEntry(customerRef, invoices) {
    if (customerRef == null || invoices == null) return;
    const customerId = Number(customerRef);
    if (!Number.isFinite(customerId) || customerId <= 0) return;

    const stack = Array.isArray(invoices) ? [...invoices] : [invoices];
    const ids = new Set();

    while (stack.length) {
      const value = stack.pop();
      if (value == null) {
        continue;
      }
      if (Array.isArray(value)) {
        stack.push(...value);
        continue;
      }
      if (typeof value === 'object') {
        const nestedList =
          value.invoiceIds ??
          value.invoice_ids ??
          value.invoices ??
          value.values ??
          value.ids;
        if (nestedList != null) {
          stack.push(nestedList);
        }
        if (value.invoiceId != null) stack.push(value.invoiceId);
        if (value.invoice_id != null) stack.push(value.invoice_id);
        if (value.id != null) stack.push(value.id);
        continue;
      }
      const num = Number(value);
      if (Number.isFinite(num) && num > 0) {
        ids.add(num);
      }
    }

    if (ids.size) {
      map.set(customerId, ids);
    }
  }

  if (input instanceof Map) {
    for (const [customerRef, invoices] of input.entries()) {
      addEntry(customerRef, invoices);
    }
    return map;
  }

  if (Array.isArray(input)) {
    for (const entry of input) {
      if (!entry) continue;
      if (Array.isArray(entry) && entry.length >= 2) {
        addEntry(entry[0], entry[1]);
        continue;
      }
      if (typeof entry === 'object') {
        const customerRef =
          entry.customerId ??
          entry.customer_id ??
          entry.companyId ??
          entry.company_id ??
          entry.id ??
          entry.key;
        const invoices =
          entry.invoiceIds ??
          entry.invoice_ids ??
          entry.invoices ??
          entry.values ??
          entry.ids;
        addEntry(customerRef, invoices);
      }
    }
    return map;
  }

  if (typeof input === 'object') {
    for (const [customerRef, invoices] of Object.entries(input)) {
      addEntry(customerRef, invoices);
    }
  }

  return map;
}
function selectedInvoiceMapToObject(map) {
  if (!(map instanceof Map) || map.size === 0) {
    return undefined;
  }
  const obj = {};
  for (const [customerId, set] of map.entries()) {
    if (!Number.isFinite(customerId) || !set || typeof set !== 'object') continue;
    const values = Array.from(set)
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n) && n > 0)
      .sort((a, b) => a - b);
    if (values.length) {
      obj[String(customerId)] = values;
    }
  }
  return Object.keys(obj).length ? obj : undefined;
}
function dedupeTargets(targets = []) {
  const seen = new Set();
  const out = [];
  for (const target of targets) {
    if (!target || target.customerId == null || !target.peerId) continue;
    const key = `${target.customerId}:${target.peerId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(target);
  }
  return out;
}

function normalizeLinePeerId(value) {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  const str = String(value).trim();
  return str ? str : null;
}

function resolveCustomerLinePeer(targetPeerId, customer = {}) {
  const manual = normalizeLinePeerId(targetPeerId);
  const lineGroup = normalizeLinePeerId(customer.line_group_id ?? customer.lineGroupId);
  const lineUser = normalizeLinePeerId(customer.line_user_id ?? customer.lineUserId);

  if (lineGroup) {
    // Allow manual override when it intentionally differs from stored values
    if (manual && manual !== lineGroup && manual !== lineUser) {
      return { peerId: manual, source: 'target.peerId' };
    }
    return { peerId: lineGroup, source: 'customer.line_group_id' };
  }

  if (manual) {
    return { peerId: manual, source: 'target.peerId' };
  }

  if (lineUser) {
    return { peerId: lineUser, source: 'customer.line_user_id' };
  }

  return null;
}

function toCurrency(amount) {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return '0.00';
  return num.toLocaleString('th-TH', { style: 'currency', currency: 'THB', minimumFractionDigits: 2 });
}

function shiftYearMonth(ymd, monthOffset = 0) {
  if (!ymd || typeof ymd !== 'string') return null;
  const [yStr, mStr] = ymd.split('-');
  let year = Number(yStr);
  let month = Number(mStr) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(month)) return null;
  const dt = new Date(Date.UTC(year, month, 1));
  dt.setUTCMonth(dt.getUTCMonth() + Number(monthOffset || 0));
  const newYear = dt.getUTCFullYear();
  const newMonth = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${newYear}-${newMonth}`;
}

function formatInvoiceMessage(invoice, template, context = {}) {
  const placeholders = {
    invoiceRef: invoice.invoice_ref || '',
    invoiceDate: invoice.invoice_date ? String(invoice.invoice_date) : '',
    dueDate: invoice.due_date ? String(invoice.due_date) : '',
    customerName: invoice.customer_name || '',
    companyName: invoice.company_name || '',
    amount: invoice.total != null ? Number(invoice.total).toFixed(2) : '0.00',
    amountTHB: toCurrency(invoice.total),
    period: context.period || '',
  };
  const tpl = template || 'ใบแจ้งหนี้ {invoiceRef} สำหรับ {customerName} ยอดสุทธิ {amountTHB} กำหนดชำระ {dueDate}';
  return tpl.replace(/\{(\w+)\}/g, (_match, key) =>
    placeholders[key] != null ? String(placeholders[key]) : ''
  );
}

async function buildInvoiceMessageText(invoice, { template, period } = {}) {
  const fallback = () => formatInvoiceMessage(invoice, template, { period });

  if (!mailer?.generateWithGemini) {
    return fallback();
  }

  try {
    const gen = await mailer.generateWithGemini({
      docType: 'invoice',
      companyName: invoice.issuer_company_name || invoice.company_name || '',
      customerName: invoice.customer_name || invoice.company_name || '',
      invoiceRef: invoice.invoice_ref,
      invoiceDate: invoice.invoice_date,
      dueDate: invoice.due_date,
      total: invoice.total,
      company: {
        bank: invoice.issuer_bank,
        account_name: invoice.issuer_account_name,
        account_id: invoice.issuer_account_id,
        email: invoice.issuer_email,
        tel: invoice.issuer_tel,
        website: invoice.issuer_website,
      },
    });

    if (gen?.body) {
      const text = String(gen.body).trim();
      if (text) return text;
    }
  } catch (err) {
    console.error(
      `[Scheduler] Gemini invoice message failed (${invoice.invoice_ref || invoice.id || 'unknown'})`,
      err?.message || err
    );
  }

  return fallback();
}

function sanitizeServiceContractParams(rawParams = {}, extras = {}) {
  const base = {};
  if (rawParams && typeof rawParams === 'object') {
    Object.assign(base, rawParams);
  }

  const dayCandidate = extras.dayOfMonth ?? base.dayOfMonth ?? base.day_of_month;
  base.dayOfMonth = normalizeDayOfMonth(dayCandidate, 5);
  delete base.day_of_month;

  let monthOffset = extras.monthOffset;
  if (!Number.isFinite(monthOffset)) {
    const rawOffset = base.monthOffset ?? base.month_offset;
    monthOffset = Number(rawOffset);
  }
  base.monthOffset = Number.isFinite(monthOffset) ? monthOffset : 0;
  delete base.month_offset;

  const invoiceStatusRaw = extras.invoiceStatus || base.invoiceStatus || base.invoice_status;
  if (invoiceStatusRaw) {
    base.invoiceStatus = String(invoiceStatusRaw).trim().toLowerCase();
  }
  delete base.invoice_status;

  const targets = normalizeTargets(extras.targets ?? base.targets);
  if (targets.length) base.targets = targets;
  else delete base.targets;

  const invoiceDateCandidate = extras.invoiceDate ?? base.invoiceDate ?? base.invoice_date;
  const normalizedInvoiceDate = toYMD(invoiceDateCandidate);
  if (normalizedInvoiceDate) base.invoiceDate = normalizedInvoiceDate;
  else if (invoiceDateCandidate != null && !normalizedInvoiceDate) delete base.invoiceDate;
  delete base.invoice_date;

  const scheduleDateCandidate = extras.scheduleDate ?? base.scheduleDate ?? base.schedule_date;
  if (typeof scheduleDateCandidate === 'string' && scheduleDateCandidate.trim()) {
    base.scheduleDate = toYMD(scheduleDateCandidate) || scheduleDateCandidate;
  }
  delete base.schedule_date;

  const invoiceSendDateCandidate =
    extras.invoiceSendDate ??
    base.invoiceSendDate ??
    base.invoice_send_date ??
    base.scheduleDate;
  const normalizedSendDate = toYMD(invoiceSendDateCandidate);
  if (normalizedSendDate) {
    base.invoiceSendDate = normalizedSendDate;
    if (!base.scheduleDate) base.scheduleDate = normalizedSendDate;
  } else if (invoiceSendDateCandidate != null && !normalizedSendDate) {
    delete base.invoiceSendDate;
  }
  delete base.invoice_send_date;

  if (typeof extras.notificationDisabled === 'boolean') {
    base.notificationDisabled = extras.notificationDisabled;
  } else if (typeof base.notification_disabled === 'boolean') {
    base.notificationDisabled = base.notification_disabled;
  }
  delete base.notification_disabled;

  const selectionSource =
    extras.selectedInvoices ??
    extras.selectedInvoiceIds ??
    extras.selected_invoice_ids ??
    base.selectedInvoices ??
    base.selected_invoice_ids;
  const selectionMap = normalizeSelectedInvoiceMap(selectionSource);
  const selectionObject = selectedInvoiceMapToObject(selectionMap);
  if (selectionObject) {
    base.selectedInvoices = selectionObject;
  } else {
    delete base.selectedInvoices;
  }
  delete base.selected_invoice_ids;

  return base;
}

/* ======================= API Routes ======================= */

// health
router.get('/health', (_req, res) => {
  res.json({
    ok: true, service: 'schedulerlineflex', time: Date.now(), tz: TZ,
    apiUrl: API_URL, tsApiUrl: TS_API_URL, tsPath: TS_API_PATH,
    authMode: TS_AUTH_MODE,
    tsAuth: {
      bearer: TS_AUTH_MODE === 'BEARER' && !!TS_AUTH_BEARER,
      basicUser: TS_AUTH_MODE === 'BASIC' && !!TS_AUTH_BASIC_USER,
      headerKey: TS_AUTH_MODE === 'CUSTOM' ? TS_AUTH_HEADER_KEY || '' : '',
      selfSigned: TS_ALLOW_SELF_SIGNED
    }
  });
});

// list
router.get('/lineflex-daily-report', async (_req, res) => {
  try {
    const [rows] = await q(
      `SELECT * FROM lineflex_schedules WHERE type='lineflex-daily-report' ORDER BY created_at DESC LIMIT 1000`
    );
    const items = rows.map(r => ({
      id: r.id,
      type: r.type,
      time: r.time,
      daysOfWeek: normalizeDaysOfWeek(safeJSONParse(r.days_of_week, r.days_of_week)),
      groupIds: normalizeGroupIds(safeJSONParse(r.group_ids, r.group_ids)),
      params: safeJSONParse(r.params, {}),
      active: r.active === 1 || r.active === true || r.active === '1',
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
    res.json({ ok: true, items });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// create
router.post('/lineflex-daily-report', async (req, res) => {
  try {
    const { groupIds, time, daysOfWeek, params } = req.body || {};
    const ids = normalizeGroupIds(groupIds);
    const dows = normalizeDaysOfWeek(daysOfWeek);
    if (!ids.length) return res.status(400).json({ ok: false, error: 'groupIds required (non-empty)' });
    if (!dows.length) return res.status(400).json({ ok: false, error: 'daysOfWeek required (MO..SU)' });
    if (!isValidHHmm(time)) return res.status(400).json({ ok: false, error: 'time must be HH:mm' });

    const pjson = JSON.stringify(params && Object.keys(params).length ? params : { dateMode: 'auto' });
    const [ret] = await q(
      `INSERT INTO lineflex_schedules (type, group_ids, days_of_week, time, params, active, created_at, updated_at)
       VALUES ('lineflex-daily-report', ?, ?, ?, ?, 1, NOW(), NOW())`,
      [JSON.stringify(ids), JSON.stringify(dows), String(time), pjson]
    );
    res.json({ ok: true, id: ret.insertId });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// update
router.put('/lineflex-daily-report/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ ok: false, error: 'id required' });

    const { groupIds, time, daysOfWeek, params, active } = req.body || {};
    const ids = normalizeGroupIds(groupIds);
    const dows = normalizeDaysOfWeek(daysOfWeek);
    const t = isValidHHmm(time) ? time : '00:00';
    const a = active ? 1 : 0;
    const pjson = JSON.stringify(params || {});

    await q(
      `UPDATE lineflex_schedules
          SET group_ids=?, days_of_week=?, time=?, params=?, active=?, updated_at=NOW()
        WHERE id=? AND type='lineflex-daily-report'`,
      [JSON.stringify(ids), JSON.stringify(dows), t, pjson, a, id]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// delete
router.delete('/lineflex-daily-report/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ ok: false, error: 'id required' });
    const [ret] = await q(`DELETE FROM lineflex_schedules WHERE id=? AND type='lineflex-daily-report' LIMIT 1`, [id]);
    res.json({ ok: true, deleted: ret.affectedRows || 0 });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// list service contract schedules
router.get('/lineflex-service-contract-invoice', async (_req, res) => {
  try {
    const [rows] = await q(
      `SELECT * FROM lineflex_schedules WHERE type=? ORDER BY created_at DESC LIMIT 1000`,
      [SERVICE_CONTRACT_TYPE]
    );
    const items = rows.map(r => {
      const params = sanitizeServiceContractParams(safeJSONParse(r.params, {}) || {});
      const groupIds = normalizeGroupIds(safeJSONParse(r.group_ids, r.group_ids));
      const daysOfWeek = normalizeDaysOfWeek(safeJSONParse(r.days_of_week, r.days_of_week));
      return {
        id: r.id,
        type: r.type,
        time: r.time,
        dayOfMonth: params.dayOfMonth ?? 5,
        targets: params.targets || [],
        params,
        groupIds,
        daysOfWeek,
        active: r.active === 1 || r.active === true || r.active === '1',
        created_at: r.created_at,
        updated_at: r.updated_at,
      };
    });
    res.json({ ok: true, items });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// create service contract schedule
router.post('/lineflex-service-contract-invoice', async (req, res) => {
  try {
    const { time, dayOfMonth, targets, params, active, monthOffset, invoiceStatus, notificationDisabled } = req.body || {};
    if (!isValidHHmm(time)) return res.status(400).json({ ok: false, error: 'time must be HH:mm' });

    const normalizedTargets = normalizeTargets(targets ?? params?.targets);
    if (!normalizedTargets.length) {
      return res.status(400).json({ ok: false, error: 'targets required (customerId + peerId)' });
    }

    const monthOffsetRaw = monthOffset ?? req.body?.month_offset ?? params?.monthOffset ?? params?.month_offset ?? 0;
    const invoiceStatusRaw = invoiceStatus ?? params?.invoiceStatus ?? params?.invoice_status ?? 'issued';
    const selectedInvoicesPayload =
      req.body?.selectedInvoices ??
      req.body?.selectedInvoiceIds ??
      req.body?.selected_invoice_ids ??
      params?.selectedInvoices ??
      params?.selectedInvoiceIds ??
      params?.selected_invoice_ids;

    const config = sanitizeServiceContractParams(params, {
      dayOfMonth,
      monthOffset: Number.isFinite(Number(monthOffsetRaw)) ? Number(monthOffsetRaw) : 0,
      invoiceStatus: invoiceStatusRaw,
      targets: normalizedTargets,
      notificationDisabled: typeof notificationDisabled === 'boolean' ? notificationDisabled : undefined,
      selectedInvoices: selectedInvoicesPayload,
    });
    if (!config.targets || !config.targets.length) config.targets = normalizedTargets;
    if (!config.invoiceStatus) config.invoiceStatus = 'issued';

    const peers = JSON.stringify(normalizedTargets.map(t => t.peerId));
    const daysInput = normalizeDaysOfWeek(req.body?.daysOfWeek || req.body?.days_of_week || []);
    const days = JSON.stringify(daysInput);
    const payload = JSON.stringify(config);

    const [ret] = await q(
      `INSERT INTO lineflex_schedules (type, group_ids, days_of_week, time, params, active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [SERVICE_CONTRACT_TYPE, peers, days, String(time), payload, active === false ? 0 : 1]
    );
    res.json({ ok: true, id: ret.insertId });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// auto-create or update schedule after invoice creation
router.post('/lineflex-service-contract-invoice/auto', async (req, res) => {
  const invoiceIdRaw = req.body?.invoiceId ?? req.body?.invoice_id;
  const invoiceRefRaw = req.body?.invoiceRef ?? req.body?.invoice_ref;
  const invoiceId = Number(invoiceIdRaw);
  const invoiceRef = typeof invoiceRefRaw === 'string' ? invoiceRefRaw.trim() : '';
  if ((!Number.isFinite(invoiceId) || invoiceId <= 0) && !invoiceRef) {
    return res.status(400).json({ ok: false, error: 'invoiceId or invoiceRef required' });
  }

  let conn;
  try {
    conn = await db.promise().getConnection();

    let invoiceRow = null;
    if (Number.isFinite(invoiceId) && invoiceId > 0) {
      const [rows] = await conn.query(
        `SELECT id, invoice_ref, invoice_date, due_date, customer_id, company_id, invoice_status
           FROM quotations
          WHERE id = ? AND is_invoice = 1
          LIMIT 1`,
        [invoiceId]
      );
      invoiceRow = rows?.[0] || null;
    }
    if (!invoiceRow && invoiceRef) {
      const [rows] = await conn.query(
        `SELECT id, invoice_ref, invoice_date, due_date, customer_id, company_id, invoice_status
           FROM quotations
          WHERE invoice_ref = ? AND is_invoice = 1
          ORDER BY id DESC
          LIMIT 1`,
        [invoiceRef]
      );
      invoiceRow = rows?.[0] || null;
    }
    if (!invoiceRow) {
      return res.status(404).json({ ok: false, error: 'invoice not found' });
    }

    const customerId = Number(invoiceRow.customer_id);
    if (!Number.isFinite(customerId) || customerId <= 0) {
      return res.status(400).json({ ok: false, error: 'invoice missing customer_id' });
    }

    const [[customerRow]] = await conn.query(
      `SELECT * FROM customers WHERE id = ? LIMIT 1`,
      [customerId]
    );

    let smeCompanyRow = null;
    const smeCompanyId = Number(invoiceRow.company_id);
    if (Number.isFinite(smeCompanyId) && smeCompanyId > 0) {
      const [companyRows] = await conn.query(
        `SELECT * FROM sme_company WHERE id = ? LIMIT 1`,
        [smeCompanyId]
      );
      smeCompanyRow = companyRows?.[0] || null;
    }

    const linePeer = resolveCustomerLinePeer(null, customerRow || {});
    const autoTargets = linePeer?.peerId
      ? normalizeTargets([{ customerId, peerId: linePeer.peerId }])
      : [];

    if (!autoTargets.length) {
      return res.json({
        ok: false,
        reason: 'no_targets',
        invoiceId: invoiceRow.id,
        invoiceRef: invoiceRow.invoice_ref || null,
        line_user_id: normalizeLinePeerId(customerRow?.line_user_id) || null,
        line_group_id: normalizeLinePeerId(customerRow?.line_group_id) || null
      });
    }

    const [scheduleRows] = await conn.query(
      `SELECT id, params, time, active, group_ids, days_of_week
         FROM lineflex_schedules
        WHERE type = ?`,
      [SERVICE_CONTRACT_TYPE]
    );

    const DEFAULT_SCHEDULE_DAY = 5;
    const desiredTime = '09:00';
    const desiredMonthOffset = 0;

    const legacyInvoiceDateBody = toYMD(req.body?.invoiceDate ?? req.body?.invoice_date);
    const invoiceDateBody = toYMD(req.body?.invoiceCreatedDate ?? req.body?.invoice_created_date);
    const dueDateBody = toYMD(req.body?.dueDate ?? req.body?.due_date);
    const scheduleDateBody = toYMD(req.body?.scheduleDate ?? req.body?.schedule_date);
    const invoiceSendDateBody = toYMD(req.body?.invoiceSendDate ?? req.body?.invoice_send_date) || scheduleDateBody || legacyInvoiceDateBody;

    const invoiceDateYmd = invoiceDateBody || legacyInvoiceDateBody || toYMD(invoiceRow.invoice_date);
    const dueDateYmd = dueDateBody || toYMD(invoiceRow.due_date);

    const requestedScheduleDate = invoiceSendDateBody || invoiceDateYmd;
    let scheduleDate = requestedScheduleDate;
    let desiredDay = deriveScheduleDay(requestedScheduleDate, DEFAULT_SCHEDULE_DAY);
    if (!scheduleDate) {
      scheduleDate = computeScheduleDateNextMonth(invoiceDateYmd || invoiceRow.invoice_date, desiredDay);
      desiredDay = deriveScheduleDay(scheduleDate, DEFAULT_SCHEDULE_DAY);
    }

    const responsePayload = {
      ok: true,
      invoiceId: invoiceRow.id,
      invoiceRef: invoiceRow.invoice_ref || null,
      scheduleId: null,
      created: false,
      updated: false,
      targets: autoTargets.length,
      scheduleDate,
      invoiceSendDate: scheduleDate,
      invoiceDate: invoiceDateYmd,
      invoiceCreatedDate: invoiceDateYmd,
      dueDate: dueDateYmd,
      scheduleDay: desiredDay
    };

    let matched = null;
    for (const row of scheduleRows || []) {
      const params = sanitizeServiceContractParams(safeJSONParse(row.params, {}) || {});
      const existingTargets = normalizeTargets(params.targets);
      if (!existingTargets.length) continue;
      if (existingTargets.some(t => Number(t.customerId) === customerId)) {
        matched = { row, params, existingTargets };
        break;
      }
    }

    if (matched) {
      const combinedTargets = dedupeTargets([...matched.existingTargets, ...autoTargets]);
      const config = sanitizeServiceContractParams(matched.params, {
        dayOfMonth: desiredDay,
        monthOffset: desiredMonthOffset,
        invoiceStatus: matched.params?.invoiceStatus || matched.params?.invoice_status || invoiceRow.invoice_status || 'issued',
        targets: combinedTargets,
        scheduleDate,
        invoiceDate: invoiceDateYmd,
        invoiceSendDate: scheduleDate,
        notificationDisabled: matched.params?.notificationDisabled === true
      });
      config.dayOfMonth = normalizeDayOfMonth(config.dayOfMonth, desiredDay);
      config.monthOffset = Number.isFinite(Number(config.monthOffset)) ? Number(config.monthOffset) : desiredMonthOffset;
      if (config.monthOffset !== desiredMonthOffset) config.monthOffset = desiredMonthOffset;
      if (!config.targets || config.targets.length !== combinedTargets.length) config.targets = combinedTargets;
      if (!config.invoiceStatus) config.invoiceStatus = 'issued';
      if (config.notificationDisabled !== true) config.notificationDisabled = false;
      config.messageTemplate = config.messageTemplate || DEFAULT_SC_TEMPLATE;
      config.scheduleDate = scheduleDate;
      if (invoiceDateYmd) config.invoiceDate = invoiceDateYmd;
      if (scheduleDate) config.invoiceSendDate = scheduleDate;
      if (dueDateYmd) config.invoiceDueDate = dueDateYmd;

      const peerJson = JSON.stringify(combinedTargets.map(t => t.peerId));
      const daysJson = matched.row.days_of_week || '[]';
      const payloadJson = JSON.stringify(config);
      const timeToUse = isValidHHmm(matched.row.time) ? matched.row.time : desiredTime;

      await conn.query(
        `UPDATE lineflex_schedules
            SET group_ids = ?, days_of_week = ?, time = ?, params = ?, active = 1, updated_at = NOW()
          WHERE id = ? AND type = ?`,
        [peerJson, daysJson, timeToUse, payloadJson, matched.row.id, SERVICE_CONTRACT_TYPE]
      );

      responsePayload.scheduleId = matched.row.id;
      responsePayload.updated = true;
      responsePayload.targets = combinedTargets.length;
      responsePayload.scheduleDate = config.scheduleDate;
      return res.json(responsePayload);
    }

    const config = sanitizeServiceContractParams({
      dayOfMonth: desiredDay,
      monthOffset: desiredMonthOffset,
      invoiceStatus: 'issued',
      targets: autoTargets,
      notificationDisabled: false,
      messageTemplate: DEFAULT_SC_TEMPLATE,
      scheduleDate
    }, {
      dayOfMonth: desiredDay,
      monthOffset: desiredMonthOffset,
      invoiceStatus: 'issued',
      targets: autoTargets,
      scheduleDate,
      invoiceDate: invoiceDateYmd,
      invoiceSendDate: scheduleDate,
      notificationDisabled: false
    });
    config.dayOfMonth = normalizeDayOfMonth(config.dayOfMonth, desiredDay);
    config.monthOffset = Number.isFinite(Number(config.monthOffset)) ? Number(config.monthOffset) : desiredMonthOffset;
    if (config.monthOffset !== desiredMonthOffset) config.monthOffset = desiredMonthOffset;
    if (!config.invoiceStatus) config.invoiceStatus = 'issued';
    if (!config.targets || !config.targets.length) config.targets = autoTargets;
    if (config.notificationDisabled !== true) config.notificationDisabled = false;
    config.messageTemplate = config.messageTemplate || DEFAULT_SC_TEMPLATE;
    config.scheduleDate = scheduleDate;
    if (invoiceDateYmd) config.invoiceDate = invoiceDateYmd;
    if (scheduleDate) config.invoiceSendDate = scheduleDate;
    if (dueDateYmd) config.invoiceDueDate = dueDateYmd;

    const peerJson = JSON.stringify(autoTargets.map(t => t.peerId));
    const payloadJson = JSON.stringify(config);

    const [insert] = await conn.query(
      `INSERT INTO lineflex_schedules (type, group_ids, days_of_week, time, params, active, created_at, updated_at)
       VALUES (?, ?, '[]', ?, ?, 1, NOW(), NOW())`,
      [SERVICE_CONTRACT_TYPE, peerJson, desiredTime, payloadJson]
    );

    responsePayload.scheduleId = insert.insertId;
    responsePayload.created = true;
    responsePayload.targets = autoTargets.length;
    responsePayload.scheduleDate = config.scheduleDate;
    return res.json(responsePayload);
  } catch (e) {
    console.error('[Scheduler] auto schedule error:', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  } finally {
    if (conn) conn.release();
  }
});

// update service contract schedule
router.put('/lineflex-service-contract-invoice/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ ok: false, error: 'id required' });

    const { time, dayOfMonth, targets, params, active, monthOffset, invoiceStatus, notificationDisabled } = req.body || {};
    const baseParams = sanitizeServiceContractParams(params, {});
    let normalizedTargets = normalizeTargets(targets);
    if (!normalizedTargets.length) normalizedTargets = normalizeTargets(baseParams.targets);
    if (!normalizedTargets.length) {
      return res.status(400).json({ ok: false, error: 'targets required (customerId + peerId)' });
    }

    const monthOffsetRaw = monthOffset ?? baseParams.monthOffset ?? baseParams.month_offset ?? 0;
    const invoiceStatusRaw = invoiceStatus ?? baseParams.invoiceStatus ?? baseParams.invoice_status ?? 'issued';
    const selectedInvoicesPayload =
      req.body?.selectedInvoices ??
      req.body?.selectedInvoiceIds ??
      req.body?.selected_invoice_ids ??
      params?.selectedInvoices ??
      params?.selectedInvoiceIds ??
      params?.selected_invoice_ids;

    const config = sanitizeServiceContractParams(baseParams, {
      dayOfMonth,
      monthOffset: Number.isFinite(Number(monthOffsetRaw)) ? Number(monthOffsetRaw) : 0,
      invoiceStatus: invoiceStatusRaw,
      targets: normalizedTargets,
      notificationDisabled: typeof notificationDisabled === 'boolean' ? notificationDisabled : baseParams.notificationDisabled,
      selectedInvoices: selectedInvoicesPayload,
    });
    if (!config.targets || !config.targets.length) config.targets = normalizedTargets;
    if (!config.invoiceStatus) config.invoiceStatus = 'issued';

    const peers = JSON.stringify(normalizedTargets.map(t => t.peerId));
    const daysInput = normalizeDaysOfWeek(req.body?.daysOfWeek || req.body?.days_of_week || []);
    const days = JSON.stringify(daysInput);
    const payload = JSON.stringify(config);
    const scheduleTime = isValidHHmm(time) ? time : '00:00';
    const isActive = active === false ? 0 : 1;

    await q(
      `UPDATE lineflex_schedules
          SET group_ids=?, days_of_week=?, time=?, params=?, active=?, updated_at=NOW()
        WHERE id=? AND type=?`,
      [peers, days, scheduleTime, payload, isActive, id, SERVICE_CONTRACT_TYPE]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// delete service contract schedule
router.delete('/lineflex-service-contract-invoice/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ ok: false, error: 'id required' });
    const [ret] = await q(`DELETE FROM lineflex_schedules WHERE id=? AND type=? LIMIT 1`, [id, SERVICE_CONTRACT_TYPE]);
    res.json({ ok: true, deleted: ret.affectedRows || 0 });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

/* =============== Manual trigger (optional) =============== */
// POST /api/scheduler/lineflex-daily-report/run-once { groupIds:[], date? }
router.post('/lineflex-daily-report/run-once', async (req, res) => {
  try {
    const ids = normalizeGroupIds(req.body?.groupIds);
    if (!ids.length) return res.status(400).json({ ok: false, error: 'groupIds required' });

    const date = req.body?.date || ymdInTZ();
    const rows = await fetchRowsForDate(date);
    if (!rows.length) return res.status(400).json({ ok: false, error: `no rows for ${date}` });

    const altText = altTextFromRows(date, rows);
    await axios.post(`${API_URL}/linegroup/flex/daily-report/push`, { groupIds: ids, date, rows, altText });
    res.json({ ok: true, sent: ids.length, date });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.post('/lineflex-service-contract-invoice/run-once', async (req, res) => {
  try {
    const rawTargets = req.body?.targets || req.body?.params?.targets;
    const normalizedTargets = normalizeTargets(rawTargets);
    if (!normalizedTargets.length) {
      return res.status(400).json({ ok: false, error: 'targets required (customerId + peerId)' });
    }

    const batch = await prepareServiceContractInvoiceBatch({
      targets: normalizedTargets,
      date: req.body?.date || ymdInTZ(),
      monthOffset: req.body?.monthOffset ?? req.body?.month_offset,
      invoiceStatus: req.body?.invoiceStatus ?? req.body?.invoice_status,
    });

    if (!batch.targetYearMonth) {
      return res.status(400).json({ ok: false, error: 'invalid month for schedule' });
    }

    if (!batch.customerIds.length) {
      return res.status(400).json({ ok: false, error: 'targets missing customerId' });
    }

    if (!batch.invoices.length) {
      return res.status(400).json({ ok: false, error: `no invoices for ${batch.targetYearMonth}` });
    }

    const selectionSource =
      req.body?.selectedInvoices ??
      req.body?.selectedInvoiceIds ??
      req.body?.selected_invoice_ids ??
      req.body?.params?.selectedInvoices ??
      req.body?.params?.selectedInvoiceIds ??
      req.body?.params?.selected_invoice_ids;
    const selectedInvoiceMap = normalizeSelectedInvoiceMap(selectionSource);

    const allTargets = Array.isArray(batch.targets) ? batch.targets : [];
    if (!allTargets.length) {
      return res.status(400).json({ ok: false, error: 'no targets to deliver invoices' });
    }

    const {
      targets: targetsToSend,
      invoiceMap: invoicesByCustomer,
      invoices: invoicesToSend,
      missingSelections,
    } = filterInvoicesBySelection(
      { targets: allTargets, invoiceMap: batch.map, invoices: batch.invoices },
      selectedInvoiceMap
    );

    if (selectedInvoiceMap.size && !targetsToSend.length) {
      return res.status(400).json({ ok: false, error: 'ไม่พบลูกค้าที่มีใบแจ้งหนี้ตามที่เลือก' });
    }

    if (selectedInvoiceMap.size && !invoicesToSend.length) {
      return res.status(400).json({ ok: false, error: 'ไม่พบใบแจ้งหนี้ที่เลือกสำหรับการส่ง' });
    }

    if (missingSelections && missingSelections.size) {
      console.warn(
        '[Scheduler] Some selected invoice IDs were not found for customers:',
        Array.from(missingSelections).join(', ')
      );
    }

    const template = req.body?.messageTemplate ?? req.body?.message_template;
    const periodLabel = req.body?.periodLabel ?? req.body?.period_label ?? batch.targetYearMonth;
    const notificationDisabled = req.body?.notificationDisabled === true;

    const lineEnabled = typeof lineNotifier.isEnabled === 'function' ? lineNotifier.isEnabled() : false;
    let deliverySummary = null;

    if (lineEnabled) {
      deliverySummary = await sendInvoicesToTargetsWithAttachments(targetsToSend, invoicesByCustomer, {
        template,
        periodLabel,
        notificationDisabled,
        jobId: 'manual',
        customerLineTargets: batch.customerLineTargets,
      });
    } else {
      console.warn('[Scheduler] LINE notifier disabled; falling back to legacy push without attachments.');
      await pushInvoicesToTargets(targetsToSend, invoicesByCustomer, {
        template,
        periodLabel,
        notificationDisabled,
        jobId: 'manual',
        customerLineTargets: batch.customerLineTargets,
      });
    }

    const uniqueCustomers = new Set(
      targetsToSend
        .map((t) => Number(t.customerId))
        .filter((id) => Number.isFinite(id) && id > 0)
    );

    res.json({
      ok: true,
      month: batch.targetYearMonth,
      customers: uniqueCustomers.size,
      companies: uniqueCustomers.size,
      invoices: invoicesToSend.length,
      ...(deliverySummary ? { line: deliverySummary } : {}),
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.post('/lineflex-service-contract-invoice/preview', async (req, res) => {
  try {
    const rawTargets = req.body?.targets || req.body?.params?.targets;
    const normalizedTargets = normalizeTargets(rawTargets);
    if (!normalizedTargets.length) {
      return res.status(400).json({ ok: false, error: 'targets required (customerId + peerId)' });
    }

    const batch = await prepareServiceContractInvoiceBatch({
      targets: normalizedTargets,
      date: req.body?.date || ymdInTZ(),
      monthOffset: req.body?.monthOffset ?? req.body?.month_offset,
      invoiceStatus: req.body?.invoiceStatus ?? req.body?.invoice_status,
    });

    if (!batch.targetYearMonth) {
      return res.status(400).json({ ok: false, error: 'invalid month for schedule' });
    }

    if (!batch.customerIds.length) {
      return res.status(400).json({ ok: false, error: 'targets missing customerId' });
    }

    const template = req.body?.messageTemplate ?? req.body?.message_template;
    const periodLabel = req.body?.periodLabel ?? req.body?.period_label ?? batch.targetYearMonth;

    const summary = {
      totalInvoices: batch.invoices.length,
      customersWithInvoices: 0,
      totalAmount: 0,
    };

    const targetsPreview = [];
    for (const target of batch.targets) {
      const list = batch.map.get(Number(target.customerId)) || [];
      const messages = list.length
        ? await Promise.all(
            list.map((inv) => buildInvoiceMessageText(inv, { template, period: periodLabel }))
          )
        : [];
      const totalAmount = list.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0);
      if (list.length) {
        summary.customersWithInvoices += 1;
        summary.totalAmount += totalAmount;
      }
      targetsPreview.push({
        target,
        invoices: list,
        messages,
        totalAmount,
      });
    }

    res.json({
      ok: true,
      month: batch.targetYearMonth,
      invoiceStatus: batch.invoiceStatus,
      summary,
      targets: targetsPreview,
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

/* =============== Diagnostic (auth check) ================= */
// GET /api/scheduler/diag/ts?date=YYYY-MM-DD
router.get('/diag/ts', async (req, res) => {
  const date = req.query.date || ymdInTZ();
  try {
    const r = await tsAxios.get(TS_API_PATH, { params: { date }, headers: buildTsHeaders() });
    res.json({
      ok: true, status: r.status, url: `${TS_API_URL}${TS_API_PATH}`, date,
      sample: Array.isArray(r.data?.byUser) ? r.data.byUser.slice(0, 2) : r.data
    });
  } catch (e) {
    const status = e.response?.status || 0;
    const data = e.response?.data;
    res.status(500).json({
      ok: false, error: e.message, status,
      hint: (status === 401 || status === 403)
        ? 'Timesheet ต้องการสิทธิ์: ใช้ SELFJWT (ค่าดีฟอลต์) หรือกำหนด TS_AUTH_* ให้ถูกต้อง'
        : undefined,
      url: `${TS_API_URL}${TS_API_PATH}`,
      headersSent: {
        mode: TS_AUTH_MODE,
        Authorization: TS_AUTH_MODE === 'SELFJWT' ? 'Bearer <selfjwt...>' :
          TS_AUTH_BEARER ? `Bearer ${redact(TS_AUTH_BEARER)}` :
            (TS_AUTH_BASIC_USER || TS_AUTH_BASIC_PASS) ? `Basic ${redact(Buffer.from(`${TS_AUTH_BASIC_USER}:${TS_AUTH_BASIC_PASS}`).toString('base64'))}` :
              undefined,
        [TS_AUTH_HEADER_KEY || '']: TS_AUTH_HEADER_VAL ? redact(TS_AUTH_HEADER_VAL) : undefined
      },
      dataSample: typeof data === 'object' ? data : String(data || '')
    });
  }
});

/* ==================== Cron Worker ==================== */
async function fetchRowsForDate(dateStr) {
  try {
    const { data } = await tsAxios.get(TS_API_PATH, {
      params: { date: dateStr },
      headers: buildTsHeaders(),
    });
    const rows = Array.isArray(data?.byUser) ? data.byUser : [];
    if (!rows.length) console.warn(`[Scheduler] ${dateStr} timesheet responded but no rows.`);
    return rows;
  } catch (e) {
    const st = e.response?.status;
    const body = e.response?.data;
    console.error('[Scheduler] fetchRowsForDate error:', e.message, `status=${st || 'n/a'}`);
    if (st === 401 || st === 403) {
      console.error('→ Hint: ใช้ SELFJWT (ตั้ง TS_AUTH_MODE=SELFJWT) หรือกำหนด TS_AUTH_* ให้ถูกต้อง');
    }
    if (body) {
      try {
        const brief = typeof body === 'object' ? JSON.stringify(body).slice(0, 400) : String(body).slice(0, 400);
        console.error('→ Response body (trimmed):', brief);
      } catch { }
    }
    return [];
  }
}

async function runDailyReportSchedules({ hhmm, dow, date }) {
  try {
    const [rows] = await q(
      `SELECT * FROM lineflex_schedules WHERE active=1 AND time=? AND type='lineflex-daily-report'`,
      [hhmm]
    );
    if (!rows.length) return;

    const todays = rows.filter(r => normalizeDaysOfWeek(safeJSONParse(r.days_of_week, r.days_of_week)).includes(dow));
    if (!todays.length) return;

    const tsRows = await fetchRowsForDate(date);
    if (!tsRows.length) {
      console.warn(`[Scheduler] ${date} no timesheet rows, skip ${todays.length} jobs`);
      return;
    }

    for (const sch of todays) {
      const groupIds = normalizeGroupIds(safeJSONParse(sch.group_ids, sch.group_ids));
      if (!groupIds.length) continue;

      const params = safeJSONParse(sch.params, {}) || {};
      const effectiveDate = params.dateMode === 'fixed' && params.date ? params.date : date;

      const altText = altTextFromRows(effectiveDate, tsRows);

      try {
        await axios.post(
          `${API_URL}/linegroup/flex/daily-report/push`,
          { groupIds, date: effectiveDate, rows: tsRows, altText },
          { headers: buildTsHeaders() }
        );
        console.log(`[Scheduler] Sent report (job ${sch.id}) to ${groupIds.length} destinations @ ${hhmm} ${dow}`);
      } catch (err) {
        console.error(`[Scheduler] push failed (job ${sch.id})`, err.message);
      }
    }
  } catch (err) {
    console.error(`[Scheduler] DB error`, err.message);
  }
}

async function fetchInvoicesForMonth(yearMonth, customerIds = [], { invoiceStatus } = {}) {
  if (!yearMonth) return [];
  const params = [yearMonth];
  const monthExpr = `DATE_FORMAT(COALESCE(q.invoice_date, q.due_date), '%Y-%m')`;
  const where = [`${monthExpr} = ?`];
  if (Array.isArray(customerIds) && customerIds.length) {
    const placeholders = customerIds.map(() => '?').join(',');
    where.push(`(q.customer_id IN (${placeholders}) OR q.company_id IN (${placeholders}))`);
    params.push(...customerIds, ...customerIds);
  }
  if (invoiceStatus) {
    const normalizedStatus = String(invoiceStatus).trim().toLowerCase();
    if (normalizedStatus === 'issued') {
      where.push('(LOWER(q.invoice_status) = ? OR q.invoice_status IS NULL OR q.invoice_status = \'\')');
      params.push(normalizedStatus);
    } else {
      where.push('LOWER(q.invoice_status) = ?');
      params.push(normalizedStatus);
    }
  }
  where.push('q.is_invoice = 1');

  const sql = `
    SELECT q.id,
           q.company_id,
           q.customer_id,
           q.invoice_ref,
           q.invoice_date,
           q.due_date,
           q.total,
           q.customer_name,
           COALESCE(cust.name, q.customer_name) AS company_name,
           cust.name AS customer_full_name,
           cust.tax_id AS customer_tax_id,
           sc.company_name AS issuer_company_name,
           sc.email AS issuer_email,
           sc.tel AS issuer_tel,
           sc.website AS issuer_website,
           sc.bank AS issuer_bank,
           sc.account_name AS issuer_account_name,
           sc.account_id AS issuer_account_id
      FROM quotations q
      LEFT JOIN customers cust ON cust.id = q.customer_id
      LEFT JOIN sme_company sc ON sc.id = q.company_id
     WHERE ${where.join(' AND ')}
     ORDER BY q.customer_id, q.invoice_date, q.id
  `;
  const [rows] = await q(sql, params);
  return rows || [];
}

function groupInvoicesByCustomer(invoices = []) {
  const map = new Map();
  for (const inv of invoices) {
    if (!inv || typeof inv !== 'object') continue;
    const customerId = Number(inv.customer_id ?? inv.company_id);
    if (!Number.isFinite(customerId)) continue;
    if (!map.has(customerId)) map.set(customerId, []);
    map.get(customerId).push(inv);
  }
  return map;
}
function filterInvoicesBySelection({ targets, invoiceMap, invoices }, selectedInvoiceMap) {
  const baseTargets = Array.isArray(targets) ? targets : [];
  const baseInvoices = Array.isArray(invoices) ? invoices : [];
  const baseMap = invoiceMap instanceof Map ? invoiceMap : new Map();
  const selection = selectedInvoiceMap instanceof Map ? selectedInvoiceMap : new Map();

  if (!selection.size) {
    return {
      targets: baseTargets,
      invoiceMap: baseMap,
      invoices: baseInvoices,
      missingSelections: new Set(),
    };
  }

  const filteredTargets = [];
  const filteredMap = new Map();
  const filteredInvoices = [];
  const missingSelections = new Set();

  for (const target of baseTargets) {
    const customerId = Number(target?.customerId);
    if (!Number.isFinite(customerId) || customerId <= 0) continue;
    const selectedIds = selection.get(customerId);
    if (!selectedIds || !selectedIds.size) continue;

    const available = baseMap.get(customerId) || [];
    const matched = available.filter((inv) => selectedIds.has(Number(inv.id)));
    if (!matched.length) {
      missingSelections.add(customerId);
      continue;
    }

    filteredTargets.push(target);
    filteredMap.set(customerId, matched);
    matched.forEach((inv) => filteredInvoices.push(inv));
  }

  return {
    targets: filteredTargets,
    invoiceMap: filteredMap,
    invoices: filteredInvoices,
    missingSelections,
  };
}

async function prepareServiceContractInvoiceBatch({
  targets,
  date,
  monthOffset,
  invoiceStatus,
} = {}) {
  const normalizedTargets = normalizeTargets(targets);
  const response = {
    targets: normalizedTargets,
    customerIds: [],
    targetYearMonth: null,
    invoices: [],
    map: new Map(),
    customerLineTargets: new Map(),
    invoiceStatus: invoiceStatus || 'issued',
    monthOffset: Number.isFinite(Number(monthOffset)) ? Number(monthOffset) : 0,
  };

  if (!normalizedTargets.length) {
    return response;
  }

  const baseDate = date || ymdInTZ();
  const targetYearMonth = shiftYearMonth(baseDate, response.monthOffset);
  if (!targetYearMonth) {
    return response;
  }
  response.targetYearMonth = targetYearMonth;

  const customerIds = Array.from(
    new Set(
      normalizedTargets
        .map((t) => Number(t.customerId))
        .filter((id) => Number.isFinite(id) && id > 0)
    )
  );
  if (!customerIds.length) {
    return response;
  }
  response.customerIds = customerIds;

  const status = String(response.invoiceStatus || 'issued').toLowerCase();
  response.invoiceStatus = status || 'issued';

  const invoices = await fetchInvoicesForMonth(targetYearMonth, customerIds, {
    invoiceStatus: response.invoiceStatus,
  });
  response.invoices = invoices;
  response.map = groupInvoicesByCustomer(invoices);

  const placeholders = customerIds.map(() => '?').join(',');
  if (placeholders) {
    try {
      const [rows] = await db.promise().query(
        `SELECT id, line_user_id, line_group_id FROM customers WHERE id IN (${placeholders})`,
        customerIds
      );
      rows.forEach((row) => {
        const idNum = Number(row.id);
        if (!Number.isFinite(idNum)) return;
        response.customerLineTargets.set(idNum, {
          line_user_id: normalizeLinePeerId(row.line_user_id),
          line_group_id: normalizeLinePeerId(row.line_group_id),
        });
      });
    } catch (err) {
      console.error('[Scheduler] Failed to load customer LINE targets', err.message);
    }
  }

  return response;
}

async function pushInvoicesToTargets(targets, invoicesByCustomer, { template, periodLabel, notificationDisabled, jobId, customerLineTargets } = {}) {
  const lineMap = customerLineTargets instanceof Map ? customerLineTargets : new Map();
  if (!lineMap.size) {
    const candidateIds = Array.from(new Set(
      targets
        .map((t) => Number(t.customerId))
        .filter((id) => Number.isFinite(id) && id > 0)
    ));
    if (candidateIds.length) {
      const placeholders = candidateIds.map(() => '?').join(',');
      try {
        const [rows] = await db.promise().query(
          `SELECT id, line_user_id, line_group_id FROM customers WHERE id IN (${placeholders})`,
          candidateIds
        );
        rows.forEach((row) => {
          const idNum = Number(row.id);
          if (!Number.isFinite(idNum)) return;
          lineMap.set(idNum, {
            line_user_id: normalizeLinePeerId(row.line_user_id),
            line_group_id: normalizeLinePeerId(row.line_group_id),
          });
        });
      } catch (err) {
        console.error('[Scheduler] Fallback load of customer LINE targets failed', err.message);
      }
    }
  }

  for (const target of targets) {
    const customerKey = Number(target.customerId);
    const customerInvoices = invoicesByCustomer.get(customerKey) || [];
    if (!customerInvoices.length) {
      console.warn(`[Scheduler] job ${jobId || 'manual'} customer ${target.customerId} has no invoices`);
      continue;
    }

    const peerMeta = resolveCustomerLinePeer(target.peerId, lineMap.get(customerKey) || {});
    if (!peerMeta?.peerId) {
      console.warn(`[Scheduler] job ${jobId || 'manual'} customer ${target.customerId} missing LINE target`);
      continue;
    }

    for (const inv of customerInvoices) {
      const message = await buildInvoiceMessageText(inv, { template, period: periodLabel });
      try {
        await axios.post(
          `${API_URL}/linegroup/push`,
          {
            groupIds: [peerMeta.peerId],
            messageText: message,
            notificationDisabled: !!notificationDisabled,
          },
          { headers: buildTsHeaders() }
        );
        console.log(
          `[Scheduler] Sent service contract invoice ${inv.invoice_ref || inv.id} to ${peerMeta.peerId} (${peerMeta.source})`
        );
      } catch (err) {
        console.error(
          `[Scheduler] push invoice failed (job ${jobId || 'manual'} -> ${peerMeta.peerId})`,
          err.message
        );
      }
    }
  }
}

async function sendInvoicesToTargetsWithAttachments(targets, invoicesByCustomer, { template, periodLabel, notificationDisabled, jobId, customerLineTargets } = {}) {
  const summary = {
    attempted: 0,
    sent: 0,
    failed: 0,
    skippedCustomers: 0,
    attachments: 0,
  };

  if (!Array.isArray(targets) || !targets.length) {
    return summary;
  }

  const connection = await db.promise().getConnection();
  const invoiceCache = new Map();
  const customerCache = new Map();
  const companyCache = new Map();
  const attachmentCache = new Map();

  const loadInvoice = async (invoiceId) => {
    if (invoiceCache.has(invoiceId)) return invoiceCache.get(invoiceId);
    const [[row]] = await connection.query(
      'SELECT * FROM quotations WHERE id = ? AND is_invoice = 1',
      [invoiceId]
    );
    invoiceCache.set(invoiceId, row || null);
    return row || null;
  };

  const loadCustomer = async (customerId) => {
    if (!customerId) return null;
    if (customerCache.has(customerId)) return customerCache.get(customerId);
    const [[row]] = await connection.query(
      'SELECT id, name, tax_id, customer_code, line_user_id, line_group_id FROM customers WHERE id = ? LIMIT 1',
      [customerId]
    );
    customerCache.set(customerId, row || null);
    return row || null;
  };

  const loadCompany = async (companyId) => {
    if (!companyId) return null;
    if (companyCache.has(companyId)) return companyCache.get(companyId);
    const [[row]] = await connection.query(
      'SELECT id, company_name, tax_id, email, address, tel, website, bank, account_name, account_id, qr_code FROM sme_company WHERE id = ? LIMIT 1',
      [companyId]
    );
    companyCache.set(companyId, row || null);
    return row || null;
  };

  const loadAttachment = async (invoiceRow, { customer, company, jobId } = {}) => {
    const invoiceId = invoiceRow?.id;
    if (!invoiceId) return null;
    if (attachmentCache.has(invoiceId)) return attachmentCache.get(invoiceId);
    let attachment = await prepareInvoiceAttachmentFromUploads(invoiceRow);

    if (!attachment) {
      const generated = await generateInvoicePdfToUploads(invoiceRow, {
        connection,
        customer,
        company,
      });
      if (generated) {
        attachment = await prepareInvoiceAttachmentFromUploads(invoiceRow);
        if (!attachment) {
          console.warn(
            `[Scheduler] job ${jobId || 'manual'} invoice ${invoiceId} PDF generated but attachment lookup still failed`
          );
        }
      } else {
        console.warn(
          `[Scheduler] job ${jobId || 'manual'} invoice ${invoiceId} PDF auto-generation skipped or failed`
        );
      }
    }

    attachmentCache.set(invoiceId, attachment || null);
    return attachment || null;
  };

  try {
    for (const target of targets) {
      const customerKey = Number(target.customerId);
      if (!Number.isFinite(customerKey)) {
        console.warn(`[Scheduler] job ${jobId || 'manual'} invalid customerId for target`, target);
        summary.skippedCustomers += 1;
        continue;
      }

      const customerInvoices = invoicesByCustomer.get(customerKey) || [];
      if (!customerInvoices.length) {
        console.warn(`[Scheduler] job ${jobId || 'manual'} customer ${target.customerId} has no invoices`);
        summary.skippedCustomers += 1;
        continue;
      }

      let customerRow = null;
      try {
        customerRow = await loadCustomer(customerKey);
      } catch (err) {
        console.error(`[Scheduler] job ${jobId || 'manual'} load customer ${customerKey} failed`, err.message);
      }

      const fallbackLineInfo = customerLineTargets instanceof Map ? customerLineTargets.get(customerKey) : null;
      const peerMeta = resolveCustomerLinePeer(target.peerId, customerRow || fallbackLineInfo || {});
      if (!peerMeta?.peerId) {
        summary.failed += 1;
        console.warn(`[Scheduler] job ${jobId || 'manual'} customer ${customerKey} missing LINE target`);
        continue;
      }
      const manualPeerIds = [peerMeta.peerId];

      for (const inv of customerInvoices) {
        summary.attempted += 1;

        const invoiceId = Number(inv.id);
        if (!Number.isFinite(invoiceId)) {
          console.warn(`[Scheduler] job ${jobId || 'manual'} invoice missing id`, inv);
          summary.failed += 1;
          continue;
        }

        let invoiceRow;
        try {
          invoiceRow = await loadInvoice(invoiceId);
        } catch (err) {
          console.error(`[Scheduler] job ${jobId || 'manual'} load invoice ${invoiceId} failed`, err.message);
          summary.failed += 1;
          continue;
        }

        if (!invoiceRow) {
          console.warn(`[Scheduler] job ${jobId || 'manual'} invoice ${invoiceId} not found`);
          summary.failed += 1;
          continue;
        }

        const customMessage = await buildInvoiceMessageText(inv, { template, period: periodLabel });

        let companyRow = null;
        try {
          companyRow = await loadCompany(Number(invoiceRow.company_id));
        } catch (err) {
          console.error(`[Scheduler] job ${jobId || 'manual'} load company ${invoiceRow.company_id} failed`, err.message);
        }

        if (!customerRow && Number.isFinite(Number(invoiceRow.customer_id))) {
          try {
            customerRow = await loadCustomer(Number(invoiceRow.customer_id));
          } catch (err) {
            console.error(`[Scheduler] job ${jobId || 'manual'} load customer ${invoiceRow.customer_id} failed`, err.message);
          }
        }

        const attachments = [];
        try {
          const attachment = await loadAttachment(invoiceRow, {
            customer: customerRow,
            company: companyRow,
            jobId,
          });
          if (attachment?.url) {
            attachments.push(attachment);
            summary.attachments += 1;
          }
        } catch (err) {
          console.error(`[Scheduler] job ${jobId || 'manual'} invoice ${invoiceRow.id} PDF attachment error`, err.message);
        }

        try {
          const outcome = await lineNotifier.sendInvoiceNotification({
            connection,
            invoice: invoiceRow,
            customer: customerRow,
            company: companyRow ? { ...companyRow, id: invoiceRow.company_id } : null,
            attachments,
            customMessage,
            manualPeerIds,
            notificationDisabled: !!notificationDisabled,
            manualPeerOverride: true,
          });

          if (!outcome) {
            summary.failed += 1;
            console.error(`[Scheduler] job ${jobId || 'manual'} invoice ${invoiceRow.id} LINE notification returned no result`);
            continue;
          }

          if (!outcome.attempted) {
            summary.failed += 1;
            const reason = outcome.reason || 'not_attempted';
            console.warn(`[Scheduler] job ${jobId || 'manual'} invoice ${invoiceRow.id} notification skipped (${reason})`);
            continue;
          }

          if (outcome.ok) {
            summary.sent += 1;
            console.log(
              `[Scheduler] job ${jobId || 'manual'} invoice ${invoiceRow.invoice_ref || invoiceRow.id} sent via LINE (${peerMeta.source})`
            );
          } else {
            summary.failed += 1;
            console.error(
              `[Scheduler] job ${jobId || 'manual'} invoice ${invoiceRow.invoice_ref || invoiceRow.id} LINE push failed`,
              outcome.results || outcome.error || outcome.reason || 'unknown_error'
            );
          }
        } catch (err) {
          summary.failed += 1;
          console.error(
            `[Scheduler] job ${jobId || 'manual'} invoice ${invoiceRow.invoice_ref || invoiceRow.id} LINE notification error`,
            err.message
          );
        }
      }
    }
  } finally {
    connection.release();
  }

  return summary;
}

async function runServiceContractInvoiceSchedules({ hhmm, date, day }) {
  try {
    const [rows] = await q(
      `SELECT * FROM lineflex_schedules WHERE active=1 AND time=? AND type=?`,
      [hhmm, SERVICE_CONTRACT_TYPE]
    );
    if (!rows.length) return;

    const lineEnabled = typeof lineNotifier.isEnabled === 'function' ? lineNotifier.isEnabled() : false;

    for (const sch of rows) {
      const params = sanitizeServiceContractParams(safeJSONParse(sch.params, {}) || {});
      const targetDay = normalizeDayOfMonth(params.dayOfMonth, 5);
      if (day !== targetDay) continue;

      const batch = await prepareServiceContractInvoiceBatch({
        targets: params.targets,
        date,
        monthOffset: params.monthOffset,
        invoiceStatus: params.invoiceStatus,
      });

      if (!batch.targets.length) {
        console.warn(`[Scheduler] Service contract job ${sch.id} has no targets`);
        continue;
      }

      if (!batch.targetYearMonth) {
        console.warn(`[Scheduler] Invalid month for job ${sch.id}`);
        continue;
      }

      if (!batch.customerIds.length) {
        console.warn(`[Scheduler] Service contract job ${sch.id} missing customer ids`);
        continue;
      }

      if (!batch.invoices.length) {
        console.warn(`[Scheduler] ${batch.targetYearMonth} no invoices for job ${sch.id}`);
        continue;
      }

      const selectedInvoiceMap = normalizeSelectedInvoiceMap(
        params.selectedInvoices ??
          params.selectedInvoiceIds ??
          params.selected_invoice_ids
      );
      const {
        targets: targetsToSend,
        invoiceMap: invoicesByCustomer,
        invoices: invoicesToSend,
        missingSelections,
      } = filterInvoicesBySelection(
        { targets: batch.targets, invoiceMap: batch.map, invoices: batch.invoices },
        selectedInvoiceMap
      );

      if (selectedInvoiceMap.size && !targetsToSend.length) {
        console.warn(
          `[Scheduler] job ${sch.id} selection skipped — no customers matched selected invoices`
        );
        continue;
      }

      if (selectedInvoiceMap.size && !invoicesToSend.length) {
        console.warn(
          `[Scheduler] ${batch.targetYearMonth} no invoices matched selected IDs for job ${sch.id}`
        );
        continue;
      }

      if (missingSelections && missingSelections.size) {
        console.warn(
          `[Scheduler] job ${sch.id} missing invoices for selections: ${Array.from(missingSelections).join(', ')}`
        );
      }

      const options = {
        template: params.messageTemplate || params.message_template,
        periodLabel: params.periodLabel || params.period_label || batch.targetYearMonth,
        notificationDisabled: params.notificationDisabled === true,
        jobId: sch.id,
      };

      if (lineEnabled) {
        await sendInvoicesToTargetsWithAttachments(targetsToSend, invoicesByCustomer, {
          ...options,
          customerLineTargets: batch.customerLineTargets,
        });
      } else {
        await pushInvoicesToTargets(targetsToSend, invoicesByCustomer, {
          ...options,
          customerLineTargets: batch.customerLineTargets,
        });
      }
    }
  } catch (err) {
    console.error('[Scheduler] Service contract job error', err.message);
  }
}

async function runSchedules() {
  const now = new Date();
  const hh = String(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(now));
  const mm = String(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, minute: '2-digit' }).format(now));
  const hhmm = `${hh}:${mm}`;
  const dow = getTodayDOW(TZ);
  const date = ymdInTZ(TZ, now);
  const day = getDayOfMonth(TZ, now);

  await Promise.all([
    runDailyReportSchedules({ hhmm, dow, date }),
    runServiceContractInvoiceSchedules({ hhmm, date, day }),
  ]);
}

// Run ทุก 1 นาที (Asia/Bangkok)
cron.schedule('* * * * *', runSchedules, { timezone: TZ });
console.log('[Scheduler] lineflex scheduler active…', { API_URL, TS_API_URL, TS_API_PATH, TZ });

module.exports = router;
