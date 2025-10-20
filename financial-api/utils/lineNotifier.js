'use strict';

const crypto = require('crypto');

const LINE_TOKEN = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
const ENABLE_INVOICE_LINE = /^(1|true|yes|on)$/i.test((process.env.ENABLE_LINE_INVOICE_NOTIFICATIONS || '').trim());
const MAX_LINE_FILE_MESSAGES = 2;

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

function isPdfAttachment(att = {}) {
  if (!att) return false;
  const mime = String(att.mimeType || '').toLowerCase();
  if (mime === 'application/pdf') return true;
  const nameCandidate = String(att.displayName || att.fileName || '').toLowerCase();
  if (nameCandidate.endsWith('.pdf')) return true;
  const url = String(att.url || '').toLowerCase();
  return url.includes('.pdf');
}

function sanitizeLineFileName(name, fallback = 'document.pdf', extensionHint = '.pdf') {
  const fallbackName = fallback || 'document.pdf';
  const raw = name ? String(name) : '';
  const cleaned = raw.replace(/[\x00-\x1F<>:"/\\|?*]+/g, '').trim();
  let result = cleaned || fallbackName;

  if (extensionHint && extensionHint.startsWith('.') && !result.toLowerCase().endsWith(extensionHint.toLowerCase())) {
    result = `${result.replace(/\.+$/, '')}${extensionHint}`;
  }

  if (result.length > 255) {
    const extMatch = result.match(/\.[^.]+$/);
    if (extMatch && extMatch[0].length < 255) {
      const baseLength = 255 - extMatch[0].length;
      result = `${result.slice(0, baseLength)}${extMatch[0]}`;
    } else {
      result = result.slice(0, 255);
    }
  }

  return result || fallbackName;
}

function buildInvoiceMessages({ invoice, company, customer, attachments = [], customMessage = null }) {
  const ref = invoice.invoice_ref || invoice.quotation_no || `INV-${invoice.id}`;
  const amountText = formatCurrency(invoice.total || 0);
  const dueText = formatDate(invoice.due_date);
  const customerName = customer?.name || invoice.customer_name || '';
  const companyName = company?.company_name || '';
  const attachmentList = Array.isArray(attachments) ? attachments.filter(att => att && att.url) : [];
  const fileAttachmentList = attachmentList.filter(isPdfAttachment);
  const primaryAttachment = attachmentList[0] || null;
  const hasFileMessages = fileAttachmentList.length > 0;
  const attachmentText = hasFileMessages
    ? (fileAttachmentList.length > 1 ? 'แนบไฟล์ PDF หลายไฟล์ในแชทนี้' : 'แนบไฟล์ PDF ในแชทนี้')
    : (primaryAttachment ? `ดาวน์โหลดใบแจ้งหนี้ (PDF): ${primaryAttachment.url}` : null);
  const summaryLines = [
    `📬 ส่งใบแจ้งหนี้ ${ref}`,
    amountText ? `ยอดสุทธิ ${amountText}` : null,
    dueText ? `ครบกำหนด ${dueText}` : null,
    customerName ? `ลูกค้า: ${customerName}` : null,
    attachmentText
  ].filter(Boolean);

  const textMessage = {
    type: 'text',
    text: summaryLines.join('\n').slice(0, 1000)
  };

  const hasAttachmentForAlt = hasFileMessages || Boolean(primaryAttachment);
  const altText = [
    `Invoice ${ref}`,
    amountText,
    dueText ? `Due ${dueText}` : null,
    hasAttachmentForAlt ? 'PDF' : null
  ]
    .filter(Boolean)
    .join(' • ')
    .slice(0, 400) || 'Invoice notification';

  const detailRows = [
    { label: 'อ้างอิง', value: ref },
    amountText ? { label: 'ยอดสุทธิ', value: amountText } : null,
    dueText ? { label: 'ครบกำหนด', value: dueText } : null,
    customerName ? { label: 'ลูกค้า', value: customerName } : null
  ].filter(Boolean);

  const flexBubble = {
    type: 'bubble',
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'md',
      contents: [
        {
          type: 'text',
          text: companyName || 'แจ้งเตือนใบแจ้งหนี้',
          weight: 'bold',
          size: 'md',
          color: '#1E3A8A',
          wrap: true
        },
        {
          type: 'text',
          text: ref,
          weight: 'bold',
          size: 'lg',
          color: '#111827',
          wrap: true
        },
        {
          type: 'separator'
        },
        ...detailRows.map(row => ({
          type: 'box',
          layout: 'baseline',
          spacing: 'sm',
          contents: [
            { type: 'text', text: row.label, size: 'sm', color: '#6B7280', flex: 4, wrap: true },
            { type: 'text', text: row.value, size: 'sm', color: '#111827', flex: 6, wrap: true }
          ]
        }))
      ]
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      contents: (() => {
        const contents = [
          {
            type: 'text',
            text: hasFileMessages
              ? (fileAttachmentList.length > 1
                ? 'ระบบได้แนบไฟล์ใบแจ้งหนี้ (PDF) หลายไฟล์ไว้บนแชทนี้แล้ว'
                : 'ระบบได้แนบไฟล์ใบแจ้งหนี้ (PDF) ไว้บนแชทนี้แล้ว')
              : primaryAttachment
              ? 'แตะปุ่มด้านล่างเพื่อดาวน์โหลดใบแจ้งหนี้ (PDF)'
              : 'โปรดตรวจสอบอีเมลสำหรับเอกสารแนบ',
            size: 'xs',
            color: '#6B7280',
            wrap: true
          }
        ];

        if (hasFileMessages) {
          const sizeToReport = Number(fileAttachmentList[0]?.size || 0);
          if (Number.isFinite(sizeToReport) && sizeToReport > 0) {
            const sizeMB = (sizeToReport / (1024 * 1024)).toFixed(2);
            contents.push({
              type: 'text',
              text: `ขนาดไฟล์ประมาณ ${sizeMB} MB`,
              size: 'xs',
              color: '#9CA3AF',
              wrap: true
            });
          }
        }

        if (primaryAttachment && !hasFileMessages) {
          const buttonLabel = String(primaryAttachment.buttonLabel || primaryAttachment.label || 'ดาวน์โหลด PDF')
            .slice(0, 20) || 'ดาวน์โหลด PDF';
          contents.push({
            type: 'button',
            style: 'link',
            height: 'sm',
            action: {
              type: 'uri',
              label: buttonLabel,
              uri: primaryAttachment.url
            }
          });

          if (Number(primaryAttachment.size || 0) > 0) {
            const sizeMB = (Number(primaryAttachment.size) / (1024 * 1024)).toFixed(2);
            contents.push({
              type: 'text',
              text: `ขนาดไฟล์ประมาณ ${sizeMB} MB`,
              size: 'xs',
              color: '#9CA3AF',
              wrap: true
            });
          }
        }

        return contents;
      })()
    },
    styles: {
      footer: { separator: true }
    }
  };

  const messages = [];
  if (hasFileMessages) {
    const fileMessages = fileAttachmentList.slice(0, MAX_LINE_FILE_MESSAGES).map((att, idx) => {
      const sequenceSuffix = fileAttachmentList.length > 1 ? `-${idx + 1}` : '';
      const fallback = `${ref}${sequenceSuffix || ''}.pdf`;
      const sanitizedName = sanitizeLineFileName(att.displayName || att.fileName || fallback, fallback, '.pdf');
      const sizeValue = Number(att.size || 0);
      const fileMessage = {
        type: 'file',
        fileName: sanitizedName,
        fileUrl: att.url
      };
      if (Number.isFinite(sizeValue) && sizeValue > 0) {
        fileMessage.fileSize = Math.round(sizeValue);
      }
      return fileMessage;
    });
    messages.push(...fileMessages);
  }

  const customText = sanitizeCustomMessage(customMessage);
  if (customText) {
    messages.push({
      type: 'text',
      text: customText
    });
  }
  messages.push(textMessage, { type: 'flex', altText, contents: flexBubble });

  return messages;
}

async function pushMessages(to, messages, attempt = 1) {
  const retryKey = crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
  const res = await fetchImpl('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${LINE_TOKEN}`,
      'Content-Type': 'application/json; charset=utf-8',
      'X-Line-Retry-Key': retryKey
    },
    body: JSON.stringify({ to, messages })
  });

  const text = await res.text();
  let body = text;
  try { body = JSON.parse(text); } catch { /* keep raw */ }

  if ((res.status === 429 || res.status >= 500) && attempt < 3) {
    await new Promise(resolve => setTimeout(resolve, 300 * attempt));
    return pushMessages(to, messages, attempt + 1);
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
        JOIN financialsubmission2024 f ON f.customer_code = c.customer_code
        JOIN line_users lu ON lu.company_id = f.id
       WHERE c.id = ?
    `, [customer.id]);
    logs.push({ step: 'customer.customer_code', ok: result.ok, count: result.rows.length, error: result.error || null });
    if (result.ok) result.rows.forEach(row => pushPeer(row, 'customer.customer_code'));

    if (result.rows.length === 0 && customer.tax_id) {
      const fallback = await tryQuery(connection, `
        SELECT DISTINCT lu.user_id AS peerId,
               COALESCE(NULLIF(lu.display_name,''), lu.user_id) AS label,
               'user' AS type
          FROM financialsubmission2024 f
          JOIN line_users lu ON lu.company_id = f.id
         WHERE f.tax_id = ?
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
        JOIN financialsubmission2024 f ON (f.tax_id = sc.tax_id OR f.company_name = sc.company_name)
        JOIN line_users lu ON lu.company_id = f.id
       WHERE sc.id = ?
    `, [company.id]);
    logs.push({ step: 'company.match', ok: result.ok, count: result.rows.length, error: result.error || null });
    if (result.ok) result.rows.forEach(row => pushPeer(row, 'company.match'));

    if (result.rows.length === 0 && companyTax) {
      const fallback = await tryQuery(connection, `
        SELECT DISTINCT lu.user_id AS peerId,
               COALESCE(NULLIF(lu.display_name,''), lu.user_id) AS label,
               'user' AS type
          FROM financialsubmission2024 f
          JOIN line_users lu ON lu.company_id = f.id
         WHERE f.tax_id = ?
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

async function sendInvoiceNotification({ connection, invoice, customer, company, attachments = [], customMessage = null, manualPeerIds = [] }) {
  if (!isEnabled()) {
    return { attempted: false, ok: false, reason: 'disabled', lineToken: Boolean(LINE_TOKEN) };
  }

  const { peers, logs } = await lookupPeers(connection, { customer, company });
  const manualPeers = normalizeManualPeers(manualPeerIds);
  const seen = new Set(peers.map(p => String(p.peerId)));
  const combinedPeers = [...peers];
  for (const manual of manualPeers) {
    if (!seen.has(manual.peerId)) {
      combinedPeers.push(manual);
      seen.add(manual.peerId);
    }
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

  const messages = buildInvoiceMessages({ invoice, customer, company, attachments, customMessage });
  const results = [];
  let overallOk = true;
  for (const peer of combinedPeers) {
    try {
      const result = await pushMessages(peer.peerId, messages);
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
