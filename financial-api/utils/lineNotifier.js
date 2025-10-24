'use strict';

const crypto = require('crypto');
const { text } = require('stream/consumers');

const LINE_TOKEN = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
const ENABLE_INVOICE_LINE = /^(1|true|yes|on)$/i.test((process.env.ENABLE_LINE_INVOICE_NOTIFICATIONS || '').trim());

const fetchImpl = (...args) => (global.fetch ? global.fetch(...args) : import('node-fetch').then(({ default: f }) => f(...args)));

function isEnabled() {
  return Boolean(LINE_TOKEN) && ENABLE_INVOICE_LINE;
}

function formatCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return `${amount}`;
  try {
    return new Intl.NumberFormat('th-TH', { style: 'currency', currency: 'THB' }).format(num);
  } catch {
    return num.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return `${dateStr}`;
  try {
    return d.toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

function sanitizeCustomMessage(message) {
  if (!message) return null;
  const text = String(message)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();
  if (!text) return null;
  return text.slice(0, 1000);
}

function buildInvoiceMessages({ attachments = [], customMessage = null }) {
  const attachmentList = Array.isArray(attachments) ? attachments.filter(att => att && att.url) : [];
  const attachmentText = attachmentList.map(
    (att, i) => `ดาวน์โหลดใบแจ้งหนี้ (PDF) ${attachmentList.length > 1 ? i + 1 : ''}: ${att.url}`
  );

  const messages = [];
  const customText = sanitizeCustomMessage(customMessage);
  const textMessage = [customText, ...attachmentText].join('\n');
  if (customText) {
    messages.push({
      type: 'text',
      text: textMessage,

    });
  }

  return messages;
}

async function pushMessages(to, messages, attempt = 1, options = {}) {
  const retryKey = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
  const res = await fetchImpl('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${LINE_TOKEN}`,
      'Content-Type': 'application/json; charset=utf-8',
      'X-Line-Retry-Key': retryKey
    },
    body: JSON.stringify({
      to,
      messages,
      ...(options.notificationDisabled ? { notificationDisabled: true } : {})
    })
  });

  const text = await res.text();
  let body = text;
  try { body = JSON.parse(text); } catch { /* keep raw */ }

  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    await new Promise(resolve => setTimeout(resolve, 300 * attempt));
    return pushMessages(to, messages, attempt + 1, options);
  }

  return {
    ok: res.ok,
    status: res.status,
    body,
    requestId: res.headers?.get?.('x-line-request-id') || null,
    retryKey
  };
}

async function tryQuery(connection, sql, params = []) {
  try {
    const [rows] = await connection.query(sql, params);
    return { ok: true, rows };
  } catch (err) {
    if (err?.code === 'ER_NO_SUCH_TABLE' || err?.code === 'ER_BAD_TABLE_ERROR') {
      return { ok: false, rows: [], error: 'table_missing' };
    }
    return { ok: false, rows: [], error: err.message || 'query_failed' };
  }
}

async function lookupPeers(connection, { customer, company }) {
  const seen = new Set();
  const peers = [];
  const logs = [];

  const pushPeer = (row, source) => {
    if (!row?.peerId) return;
    const id = String(row.peerId);
    if (seen.has(id)) return;
    seen.add(id);
    peers.push({ peerId: id, label: row.label || row.displayName || id, type: row.type || 'user', source });
  };

  if (customer?.id) {
    const result = await tryQuery(connection, `
      SELECT DISTINCT lu.user_id AS peerId,
             COALESCE(NULLIF(lu.display_name,''), lu.user_id) AS label,
             'user' AS type
        FROM customers c
        JOIN line_users lu ON lu.company_id = c.id
       WHERE c.id = ?
    `, [customer.id]);
    logs.push({ step: 'customer.customer_code', ok: result.ok, count: result.rows.length, error: result.error || null });
    if (result.ok) result.rows.forEach(row => pushPeer(row, 'customer.customer_code'));

    if (result.rows.length === 0 && customer.tax_id) {
      const fallback = await tryQuery(connection, `
        SELECT DISTINCT lu.user_id AS peerId,
               COALESCE(NULLIF(lu.display_name,''), lu.user_id) AS label,
               'user' AS type
          FROM customers c
          JOIN line_users lu ON lu.company_id = c.id
         WHERE c.tax_id = ?
      `, [customer.tax_id]);
      logs.push({ step: 'customer.tax_id', ok: fallback.ok, count: fallback.rows.length, error: fallback.error || null });
      if (fallback.ok) fallback.rows.forEach(row => pushPeer(row, 'customer.tax_id'));
    }
  }

  if (company?.id) {
    const companyTax = company.tax_id || company.taxId || null;
    const result = await tryQuery(connection, `
      SELECT DISTINCT lu.user_id AS peerId,
             COALESCE(NULLIF(lu.display_name,''), lu.user_id) AS label,
             'user' AS type
        FROM sme_company sc
        JOIN customers c ON (c.tax_id = sc.tax_id OR c.name = sc.company_name OR c.short_name = sc.company_name)
        JOIN line_users lu ON lu.company_id = c.id
       WHERE sc.id = ?
    `, [company.id]);
    logs.push({ step: 'company.match', ok: result.ok, count: result.rows.length, error: result.error || null });
    if (result.ok) result.rows.forEach(row => pushPeer(row, 'company.match'));

    if (result.rows.length === 0 && companyTax) {
      const fallback = await tryQuery(connection, `
        SELECT DISTINCT lu.user_id AS peerId,
               COALESCE(NULLIF(lu.display_name,''), lu.user_id) AS label,
               'user' AS type
          FROM customers c
          JOIN line_users lu ON lu.company_id = c.id
         WHERE c.tax_id = ?
      `, [companyTax]);
      logs.push({ step: 'company.tax_id', ok: fallback.ok, count: fallback.rows.length, error: fallback.error || null });
      if (fallback.ok) fallback.rows.forEach(row => pushPeer(row, 'company.tax_id'));
    }
  }

  return { peers, logs };
}

function normalizeManualPeers(manualPeerIds = []) {
  if (!manualPeerIds) return [];
  const list = Array.isArray(manualPeerIds) ? manualPeerIds : [manualPeerIds];
  const seen = new Set();
  const peers = [];
  for (const candidate of list) {
    const peerId = String(candidate || '').trim();
    if (!peerId) continue;
    if (seen.has(peerId)) continue;
    seen.add(peerId);
    peers.push({
      peerId,
      label: peerId,
      type: 'manual',
      source: 'manual'
    });
  }
  return peers;
}

async function sendInvoiceNotification({
  connection,
  invoice,
  customer,
  company,
  attachments = [],
  customMessage = null,
  manualPeerIds = [],
  notificationDisabled = false,
  manualPeerOverride = false
}) {
  if (!isEnabled()) {
    return { attempted: false, ok: false, reason: 'disabled', lineToken: Boolean(LINE_TOKEN) };
  }

  const { peers, logs } = await lookupPeers(connection, { customer, company });
  const manualPeers = normalizeManualPeers(manualPeerIds);
  const combinedPeers = [];
  const seen = new Set();

  const appendPeer = (peer) => {
    if (!peer || peer.peerId == null) return;
    const id = String(peer.peerId);
    if (!id || seen.has(id)) return;
    seen.add(id);
    combinedPeers.push(peer);
  };

  if (manualPeerOverride && manualPeers.length) {
    manualPeers.forEach(appendPeer);
  } else {
    peers.forEach(appendPeer);
    manualPeers.forEach(appendPeer);
  }

  if (!combinedPeers.length) {
    return {
      attempted: false,
      ok: false,
      reason: 'no_targets',
      lookup: logs,
      manualPeerIds: manualPeers.map(p => p.peerId)
    };
  }

  const messages = buildInvoiceMessages({ attachments, customMessage });
  const results = [];
  let overallOk = true;
  for (const peer of combinedPeers) {
    try {
      const result = await pushMessages(peer.peerId, messages, 1, { notificationDisabled });
      if (!result.ok) overallOk = false;
      results.push({ peerId: peer.peerId, label: peer.label, type: peer.type, source: peer.source, ...result });
    } catch (err) {
      overallOk = false;
      results.push({
        peerId: peer.peerId,
        label: peer.label,
        type: peer.type,
        source: peer.source,
        ok: false,
        status: null,
        body: err?.message || 'push_failed',
        requestId: null
      });
    }
  }

  return {
    attempted: true,
    ok: overallOk,
    lookup: logs,
    results
  };
}

async function buildQuotationMessages({ quotation, company, customer }) {
  const ref = quotation.quotation_no || `QT-${quotation.id}`;
  const amountText = formatCurrency(quotation.total || 0);
  const dateText = formatDate(quotation.quotation_date || quotation.created_at);
  const customerName = customer?.name || quotation.customer_name || '';
  const companyName = company?.company_name || '';

  const summaryLines = [
    `📄 ส่งใบเสนอราคา ${ref}`,
    amountText ? `ยอดรวม ${amountText}` : null,
    dateText ? `วันที่ออกเอกสาร ${dateText}` : null,
    customerName ? `ลูกค้า: ${customerName}` : null
  ].filter(Boolean);

  const textMessage = {
    type: 'text',
    text: summaryLines.join('\n').slice(0, 1000)
  };

  const altText = [`Quotation ${ref}`, amountText, dateText].filter(Boolean).join(' • ');

  const detailRows = [
    { label: 'อ้างอิง', value: ref },
    amountText ? { label: 'ยอดรวม', value: amountText } : null,
    dateText ? { label: 'วันที่ออกเอกสาร', value: dateText } : null,
    customerName ? { label: 'ลูกค้า', value: customerName } : null
  ].filter(Boolean);

  const flexBubble = {
    type: 'bubble',
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'md',
      contents: [
        { type: 'text', text: companyName || 'แจ้งเตือนใบเสนอราคา', weight: 'bold', size: 'md', color: '#1E3A8A' },
        { type: 'text', text: ref, weight: 'bold', size: 'lg', color: '#111827' },
        { type: 'separator' },
        ...detailRows.map(row => ({
          type: 'box',
          layout: 'baseline',
          spacing: 'sm',
          contents: [
            { type: 'text', text: row.label, size: 'sm', color: '#6B7280', flex: 4 },
            { type: 'text', text: row.value, size: 'sm', color: '#111827', flex: 6 }
          ]
        }))
      ]
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      contents: [
        {
          type: 'text',
          text: 'โปรดตรวจสอบอีเมลของคุณสำหรับเอกสารแนบ',
          size: 'xs',
          color: '#6B7280',
          wrap: true
        }
      ]
    },
    styles: { footer: { separator: true } }
  };

  return [textMessage, { type: 'flex', altText, contents: flexBubble }];
}

async function sendQuotationNotification({ connection, quotation, customer, company }) {
  if (!isEnabled()) {
    return { attempted: false, ok: false, reason: 'disabled' };
  }

  const { peers, logs } = await lookupPeers(connection, { customer, company });
  if (!peers.length) {
    return { attempted: false, ok: false, reason: 'no_targets', lookup: logs };
  }

  const messages = await buildQuotationMessages({ quotation, customer, company });
  const results = [];
  let overallOk = true;
  for (const peer of peers) {
    try {
      const result = await pushMessages(peer.peerId, messages);
      if (!result.ok) overallOk = false;
      results.push({ peerId: peer.peerId, label: peer.label, ok: result.ok, status: result.status });
    } catch (err) {
      overallOk = false;
      results.push({ peerId: peer.peerId, ok: false, error: err.message });
    }
  }

  return { attempted: true, ok: overallOk, lookup: logs, results };
}

module.exports = {
  isEnabled,
  buildInvoiceMessages,
  sendInvoiceNotification,
  buildQuotationMessages,
  sendQuotationNotification,
  lookupPeers
};
