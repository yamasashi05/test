// routes/assistant.js
'use strict';

const express = require('express');
const multer = require('multer');
const authenticateToken = require('../middleware/authenticateToken');
const db = require('../db');

const {
  generateText,
  generateJson,
} = require('../services/geminiClient');

const { gatherAssistantContext } = require('../services/assistantAggregator');

const router = express.Router();
const promisePool =
  db && typeof db.promise === 'function'
    ? db.promise()
    : db;

const WORKPLACE_PROCESS_GUIDE = {
  en: [
    'OA Workplace quick guide (no API URLs):',
    '',
    'Bank Statement OCR (KBank, BBL, UOB, Krungsri):',
    '1) Sidebar -> OCR -> Bank Statement, pick your bank panel.',
    '2) Click Select Files to add JPG/PNG slips (multi-file); set the language toggle to match the slip.',
    '3) Press Upload; the system reads slips and shows transactions when done.',
    '4) Click Export Files to Excel to download the structured transactions; use Data History to review past batches.',
    '5) Tutorial opens the Step1-10 image guide anytime.',
    '',
    'Service Contract & monthly invoices:',
    '1) Settings -> Service Contract; filter by year/month or search by company.',
    '2) Manage Contracts: set dates/contract no./optional Source URL, link SME, add service items (THB).',
    '3) Save and check status badges (SME linked, contract, invoice, receipt).',
    '4) Create Invoice to schedule the monthly bill (default send day 5, due +7; editable) with LINE notifications auto-scheduled unless changed.',
    '5) Receive Payment to record receipts; Export Excel to download the contract data you selected.',
  ].join('\n'),
  th: [
    'เธเธนเนเธกเธทเธญ OA Workplace (เนเธกเนเธ•เนเธญเธเนเธเธงเน API URL):',
    '',
    'OCR เนเธเนเธเนเธเธขเธญเธ”เธเธเธฒเธเธฒเธฃ (เธเธชเธดเธเธฃ, เธเธฃเธธเธเนเธ—เธข, UOB, เธเธฃเธธเธเธจเธฃเธต):',
    '1) เน€เธเนเธฒเน€เธกเธเธน Sidebar -> OCR -> Bank Statement เนเธฅเนเธงเน€เธฅเธทเธญเธเธเธฒเน€เธเธฅเธเธเธฒเธเธฒเธฃเธ—เธตเนเธ•เธฃเธเธเธฑเธเธเธฒเธ',
    '2) เธเธ” Select Files เน€เธฅเธทเธญเธเนเธเธฅเน JPG/PNG (เธซเธฅเธฒเธขเนเธเธฅเนเนเธ”เน) เธ•เธฑเนเธเธชเธงเธดเธ•เธเนเธ เธฒเธฉเธฒเนเธซเนเธ•เธฃเธเธเธฑเธเธชเธฅเธดเธ',
    '3) เธเธ” Upload เธฃเธฐเธเธเธเธฐเธญเนเธฒเธเธชเธฅเธดเธเนเธฅเธฐเนเธชเธ”เธเธฃเธฒเธขเธเธฒเธฃเธเธธเธฃเธเธฃเธฃเธก',
    '4) เธเธ” Export Files to Excel เน€เธเธทเนเธญเนเธซเธฅเธ”เธเธธเธฃเธเธฃเธฃเธกเธ—เธตเนเนเธเธฅเธเนเธฅเนเธง เนเธฅเธฐเนเธเน Data History เธ•เธฃเธงเธเธชเธญเธเธขเนเธญเธเธซเธฅเธฑเธ',
    '5) เธเธ” Tutorial เน€เธเธทเนเธญเน€เธเธดเธ”เธเธนเนเธกเธทเธญเธ เธฒเธ Step1-10 เนเธ”เนเธ—เธธเธเน€เธกเธทเนเธญ',
    '',
    'Service Contract เนเธฅเธฐเนเธเนเธเนเธเธซเธเธตเนเธฃเธฒเธขเน€เธ”เธทเธญเธ:',
    '1) Settings -> Service Contract เน€เธฅเธทเธญเธเธเธต/เน€เธ”เธทเธญเธ เธซเธฃเธทเธญเธเนเธเธซเธฒเธเธทเนเธญเธเธฃเธดเธฉเธฑเธ—',
    '2) เน€เธเธดเธ” Manage Contracts เธเธฃเธญเธเธงเธฑเธเธ—เธตเน/เน€เธฅเธเธ—เธตเนเธชเธฑเธเธเธฒ/Source URL (เธ–เนเธฒเธกเธต) เธเธนเธ SME เนเธฅเธฐเน€เธเธดเนเธกเธฃเธฒเธขเธเธฒเธฃเธเธฃเธดเธเธฒเธฃ (เธเธฒเธ—)',
    '3) เธเธฑเธเธ—เธถเธเนเธฅเนเธงเธ•เธฃเธงเธเธชเธญเธ badge เธชเธ–เธฒเธเธฐ (เธเธนเธ SME, เธชเธฑเธเธเธฒ, เนเธเนเธเนเธเธซเธเธตเน, เนเธเน€เธชเธฃเนเธ)',
    '4) เธเธ” Create Invoice เธ•เธฑเนเธเธฃเธญเธเธเธดเธฅ (เธเนเธฒเน€เธฃเธดเนเธกเธ•เนเธเธชเนเธเธงเธฑเธเธ—เธตเน 5 เธเธฃเธเธเธณเธซเธเธ” +7 เธเธฃเธฑเธเนเธ”เน) เธเธฒเธฃเนเธเนเธเน€เธ•เธทเธญเธ LINE เธเธฐเธ–เธนเธเธ•เธฑเนเธเน€เธงเธฅเธฒเนเธซเนเธญเธฑเธ•เนเธเธกเธฑเธ•เธดเธซเธฒเธเนเธกเนเน€เธเธฅเธตเนเธขเธ',
    '5) เน€เธกเธทเนเธญเธฃเธฑเธเน€เธเธดเธเนเธฅเนเธงเธเธ” Receive Payment เธ–เนเธฒเธ•เนเธญเธเธเธฒเธฃเนเธเธฅเนเนเธซเนเธเธ” Export Excel เน€เธเธทเนเธญเธ”เธฒเธงเธเนเนเธซเธฅเธ”เธเนเธญเธกเธนเธฅเธชเธฑเธเธเธฒเธ—เธตเนเน€เธฅเธทเธญเธ',
  ].join('\n'),
};
function buildProcessGuide(lang) {
  if (lang === 'th') return WORKPLACE_PROCESS_GUIDE.th;
  return WORKPLACE_PROCESS_GUIDE.en;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 5,
  },
});

const DEFAULT_CONVERSATION_TITLE = 'New conversation';

function buildConversationTitleFromQuestion(text = '') {
  const trimmed = String(text || '').trim();
  if (!trimmed) return DEFAULT_CONVERSATION_TITLE;
  if (trimmed.length <= 120) return trimmed;
  return `${trimmed.slice(0, 117)}...`;
}

function filesToMetadata(files = []) {
  return files
    .map((file) => {
      if (!file) return null;
      const target = file.file || file;
      return {
        name: target.originalname || target.name || 'attachment',
        mimeType: target.mimetype || 'application/octet-stream',
        size: typeof target.size === 'number' ? target.size : 0,
      };
    })
    .filter(Boolean);
}

function parseDbJson(value, fallback) {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch (_error) {
    return fallback;
  }
}

function toIso(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString();
}

async function fetchConversation(connection, conversationId, userId) {
  if (!conversationId) return null;
  const [rows] = await connection.query(
    'SELECT id, user_id, title, language, created_at, updated_at FROM assistant_conversations WHERE id = ? AND user_id = ? LIMIT 1',
    [conversationId, userId],
  );
  return rows[0] || null;
}

async function upsertConversation(connection, options) {
  const title = buildConversationTitleFromQuestion(options.title || '');
  if (options.existing) {
    const conversation = { ...options.existing };
    if ((!conversation.title || !conversation.title.trim()) && title !== DEFAULT_CONVERSATION_TITLE) {
      await connection.query('UPDATE assistant_conversations SET title = ? WHERE id = ?', [
        title,
        conversation.id,
      ]);
      conversation.title = title;
    }
    return conversation;
  }

  const [result] = await connection.query(
    'INSERT INTO assistant_conversations (user_id, title, language) VALUES (?, ?, ?)',
    [options.userId, title, options.language],
  );
  return {
    id: result.insertId,
    user_id: options.userId,
    title,
    language: options.language,
  };
}

function formatConversationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title || DEFAULT_CONVERSATION_TITLE,
    language: row.language || 'en',
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function formatMessageRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    attachments: parseDbJson(row.attachments, []),
    scopes: parseDbJson(row.scopes, null),
    sources: [],
    meta: parseDbJson(row.meta, null),
    language: row.language || 'en',
    createdAt: toIso(row.created_at),
  };
}

/** Parse JSON-ish string or object safely. */
function parseContextOptions(raw) {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch { return {}; }
  }
  return raw;
}

/** Light language detection: if string contains Thai chars, assume Thai. */
function detectLang(text = '') {
  return /[\u0E00-\u0E7F]/.test(text) ? 'th' : 'en';
}

/** Build system directives for Thai/English reply. */
function systemFor(lang /* 'th' | 'en' */) {
  if (lang === 'th') {
    return (
      'เธเธธเธ“เธเธทเธญ OA Assistant เธเธนเนเธเนเธงเธขเธเธฒเธเธเธเธดเธเธฑเธ•เธดเธเธฒเธฃเนเธฅเธฐเธงเธดเน€เธเธฃเธฒเธฐเธซเนเนเธเน€เธงเธดเธฃเนเธเธชเน€เธเธ OA ' +
      'เนเธเธฃเธ”เธ•เธญเธเน€เธเนเธเธ เธฒเธฉเธฒเนเธ—เธขเธ—เธตเนเธเธฃเธฐเธเธฑเธ เธเธฑเธ”เน€เธเธ เนเธฅเธฐเธ—เธณเนเธ”เนเธเธฃเธดเธ ' +
      'เธซเธฒเธเธเนเธญเธกเธนเธฅเนเธกเนเน€เธเธตเธขเธเธเธญเนเธซเนเธเธญเธเธชเธดเนเธเธ—เธตเนเธเธฒเธ”เนเธฅเธฐเน€เธชเธเธญเธเธฑเนเธเธ•เธญเธเธ–เธฑเธ”เนเธเนเธเธเธฒเธฃเธ•เธฃเธงเธเธชเธญเธ/เธ”เธณเน€เธเธดเธเธเธฒเธฃ ' +
      'เน€เธกเธทเนเธญเน€เธซเธกเธฒเธฐเธชเธกเธชเธฒเธกเธฒเธฃเธ–เธญเนเธฒเธเธญเธดเธเนเธซเธฅเนเธเธเนเธญเธกเธนเธฅ เนเธเธฅเน เธซเธฃเธทเธญเธเธธเธ”เธเนเธญเธกเธนเธฅเธ—เธตเนเนเธเนเธเธฃเธฐเธเธญเธเธเธณเธ•เธญเธ'
    );
  }
  // English
  return (
    'You are OA Assistant, an operations and analytics specialist in the OA workspace. ' +
    'Respond in clear, concise English with actionable steps. ' +
    'If information is insufficient, state whatโ€s missing and propose verification/next steps. ' +
    'Cite relevant files or datasets when helpful.'
  );
}

function isGeminiLeakedKeyError(error) {
  const message = String(error?.message || '').toLowerCase();
  return (
    message.includes('api key was reported as leaked') ||
    message.includes('api_key_service_blocked') ||
    message.includes('generativelanguage.googleapis.com')
  );
}

function buildAssistantFallbackAnswer(question, lang) {
  const text = String(question || '').trim();
  const lowered = text.toLowerCase();
  const isThai = lang === 'th';

  if (!text) {
    return isThai
      ? 'OA Assistant เธญเธขเธนเนเนเธเนเธซเธกเธ”เธชเธณเธฃเธญเธเธเธฑเนเธงเธเธฃเธฒเธง เธเธฃเธธเธ“เธฒเธชเนเธเธเธณเธ–เธฒเธกเธญเธตเธเธเธฃเธฑเนเธ'
      : 'OA Assistant is running in temporary fallback mode. Please send your question again.';
  }

  if (
    lowered === 'hi' ||
    lowered === 'hello' ||
    lowered === 'hey' ||
    text === 'เธชเธงเธฑเธชเธ”เธต' ||
    text === 'เธชเธงเธฑเธชเธ”เธตเธเธฃเธฑเธ' ||
    text === 'เธชเธงเธฑเธชเธ”เธตเธเนเธฐ'
  ) {
    return isThai
      ? 'เธชเธงเธฑเธชเธ”เธตเธเธฃเธฑเธ เธ•เธญเธเธเธตเน OA Assistant เธญเธขเธนเนเนเธเนเธซเธกเธ”เธชเธณเธฃเธญเธเธเธฑเนเธงเธเธฃเธฒเธง เน€เธเธฃเธฒเธฐ Gemini API key เธ—เธตเน backend เธ–เธนเธเธฃเธฐเธเธฑเธ เนเธ•เนเธเธกเธขเธฑเธเธเนเธงเธขเนเธเธฐเธเธณเธเธฑเนเธเธ•เธญเธเนเธเนเธเธฒเธเธฃเธฐเธเธเนเธฅเธฐเธเนเธงเธขเนเธฅเนเธเธฑเธเธซเธฒเนเธซเนเนเธ”เนเธเธฃเธฑเธ'
      : 'Hello. OA Assistant is in temporary fallback mode because the Gemini API key on the backend is blocked, but I can still help with system guidance and troubleshooting.';
  }

  if (lowered.includes('current ratio')) {
    return isThai
      ? 'Current Ratio = เธชเธดเธเธ—เธฃเธฑเธเธขเนเธซเธกเธธเธเน€เธงเธตเธขเธ รท เธซเธเธตเนเธชเธดเธเธซเธกเธธเธเน€เธงเธตเธขเธ เนเธเนเธ”เธนเธชเธ เธฒเธเธเธฅเนเธญเธเธฃเธฐเธขเธฐเธชเธฑเนเธ เธขเธดเนเธเธชเธนเธเธกเธฑเธเธขเธดเนเธเธกเธตเธเธงเธฒเธกเธชเธฒเธกเธฒเธฃเธ–เธเธณเธฃเธฐเธซเธเธตเนเธฃเธฐเธขเธฐเธชเธฑเนเธเนเธ”เนเธ”เธตเธเธถเนเธ เนเธ•เนเธเธงเธฃเธ”เธนเธเธธเธ“เธ เธฒเธเธฅเธนเธเธซเธเธตเนเนเธฅเธฐเธชเธดเธเธเนเธฒเธเธเน€เธซเธฅเธทเธญเธเธฃเธฐเธเธญเธเธ”เนเธงเธข'
      : 'Current Ratio = Current Assets / Current Liabilities. It measures short-term liquidity. A higher ratio can indicate stronger short-term debt coverage, but you should also review receivable and inventory quality.';
  }

  if (text.includes('TFRS') || text.includes('NPAEs')) {
    return isThai
      ? 'TFRS for NPAEs เธเธทเธญเธกเธฒเธ•เธฃเธเธฒเธเธฃเธฒเธขเธเธฒเธเธ—เธฒเธเธเธฒเธฃเน€เธเธดเธเธชเธณเธซเธฃเธฑเธเธเธดเธเธเธฒเธฃเธ—เธตเนเนเธกเนเธกเธตเธชเนเธงเธเนเธ”เนเน€เธชเธตเธขเธชเธฒเธเธฒเธฃเธ“เธฐเนเธเนเธ—เธข เธ–เนเธฒเธ•เนเธญเธเธเธฒเธฃ เธเธกเธเนเธงเธขเนเธขเธเธ•เนเธญเนเธ”เนเธงเนเธฒเน€เธฃเธทเนเธญเธเธ—เธตเนเธ–เธฒเธกเน€เธเธตเนเธขเธงเธเธฑเธเธฃเธฒเธขเนเธ”เน เธชเธดเธเธ—เธฃเธฑเธเธขเน เธ เธฒเธฉเธต เธซเธฃเธทเธญเธซเธกเธฒเธขเน€เธซเธ•เธธเธเธฃเธฐเธเธญเธเธเธ'
      : 'TFRS for NPAEs is the Thai reporting framework for non-publicly accountable entities. I can help narrow the topic further into revenue, assets, tax, or notes to financial statements.';
  }

  return isThai
    ? `เธ•เธญเธเธเธตเน OA Assistant เนเธเนเธเธฒเธเนเธซเธกเธ”เธชเธณเธฃเธญเธเธเธฑเนเธงเธเธฃเธฒเธง เน€เธเธฃเธฒเธฐ Gemini API key เธ—เธตเน backend เธ–เธนเธเธฃเธฐเธเธฑเธ เธเธณเธ–เธฒเธกเธ—เธตเนเนเธ”เนเธฃเธฑเธเธเธทเธญ "${text}" เธ–เนเธฒเธ•เนเธญเธเธเธฒเธฃเธเธณเธ•เธญเธเธเธฒเธ AI เน€เธ•เนเธกเธฃเธนเธเนเธเธ เธ•เนเธญเธเน€เธเธฅเธตเนเธขเธ GEMINI_API_KEY เธซเธฃเธทเธญ GEMINI_API_KEY2 เธ—เธตเนเธเธฑเนเธเน€เธเธดเธฃเนเธเน€เธงเธญเธฃเนเธเนเธญเธ`
    : `OA Assistant is in temporary fallback mode because the Gemini API key on the backend is blocked. I received: "${text}". To restore full AI responses, replace GEMINI_API_KEY or GEMINI_API_KEY2 on the server.`;
}

function buildFallbackPayload(question, lang) {
  return {
    ok: true,
    data: {
      answer: buildAssistantFallbackAnswer(question, lang),
      language: lang,
      context: null,
      sources: [],
      attachments: [],
      conversation: null,
      messages: null,
      meta: {
        fallback: true,
        reason: 'GEMINI_API_KEY_BLOCKED',
      },
    },
  };
}

/** Health check (optional). */
router.get('/assistant/health', authenticateToken, (_req, res) => {
  res.json({ ok: true, model: process.env.GEMINI_MODEL  });
});

/**
 * Main assistant endpoint (AUTO language).
 * Body:
 *  - question: string (required)
 *  - contextOptions/scopes?: JSON or object
 *  - files[] (multipart)
 */

router.post('/query', authenticateToken, upload.array('files', 5), async (req, res) => {
  const userId = req.user?.id;
  const questionText = String(req.body.question || '').trim();
  const detectedLanguage = detectLang(questionText);

  if (!userId) {
    return res.status(403).json({ error: 'User context missing from token' });
  }
  if (!promisePool || typeof promisePool.getConnection !== 'function') {
    return res.status(503).json({ error: 'Database connection unavailable' });
  }

  let existingConversation = null;

  try {
    const question = questionText;
    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const conversationIdRaw = req.body.conversationId;
    const conversationId = conversationIdRaw ? Number(conversationIdRaw) : null;
    if (conversationIdRaw && (!Number.isFinite(conversationId) || conversationId <= 0)) {
      return res.status(400).json({ error: 'Invalid conversationId' });
    }

    const detected = detectedLanguage;
    const systemPrompt = systemFor(detected);

    if (conversationId) {
      existingConversation = await fetchConversation(promisePool, conversationId, userId);
      if (!existingConversation) {
        return res.status(404).json({ error: 'Conversation not found' });
      }
    }

    const contextOptionsRaw = req.body.contextOptions || req.body.scopes;
    const contextOptions = {
      includeSiteMap: true,
      includeDatabase: false,
      includeDocs: false,
      ...parseContextOptions(contextOptionsRaw),
    };

    const { context } = await gatherAssistantContext({
      includeSiteMap: Boolean(contextOptions.includeSiteMap),
      includeDatabase: Boolean(contextOptions.includeDatabase),
      includeDocs: Boolean(contextOptions.includeDocs),
      additionalContext: contextOptions.additionalContext,
    });

    const attachments = (req.files || []).map((file) => ({
      file,
      inlineData: {
        mimeType: file.mimetype,
        data: file.buffer.toString('base64'),
      },
    }));
    const attachmentMetadata = filesToMetadata(attachments);

    const attachmentSummary =
      attachments.length === 0
        ? (detected === 'th' ? 'ไม่มีไฟล์แนบ' : 'No file attachments provided.')
        : (detected === 'th'
            ? `ไฟล์แนบ: ${attachments.map((i) => `${i.file.originalname} (${i.file.mimetype}, ${Math.round(i.file.size / 1024)} KB)`).join(', ')}`
            : `Attached files: ${attachments.map((i) => `${i.file.originalname} (${i.file.mimetype}, ${Math.round(i.file.size / 1024)} KB)`).join(', ')}`);

    const instructions = [];
    instructions.push(
      detected === 'th'
        ? 'ห้ามแสดงลิงก์ API หรือ endpoint และไม่ต้องแสดงรายการ Context sources ให้ตอบอธิบายให้ผู้ใช้ทั่วไปเข้าใจ'
        : 'Do not include API endpoints/URLs or any "Context sources" list in the answer; explain in plain language for general users.'
    );
    if (contextOptions.includeProcessGuide !== false) {
      const processGuide = buildProcessGuide(detected);
      if (processGuide) instructions.push(processGuide);
    }
    if (context) {
      instructions.push(
        detected === 'th'
          ? `บริบทจากเวิร์กสเปซ:\n${context}`
          : `Context collected from the workspace:\n${context}`
      );
    }
    instructions.push(attachmentSummary);
    instructions.push(
      detected === 'th'
        ? 'ใช้บริบทและไฟล์แนบ (ถ้ามี) เพื่อตอบคำถาม หากข้อมูลไม่พอให้บอกสิ่งที่ขาดและเสนอขั้นตอนถัดไป'
        : 'Use the context and any attachments to answer. If information is insufficient, state the gap and propose next steps.'
    );
    instructions.push((detected === 'th' ? 'คำถาม' : 'Question') + `: ${question}`);

    const userParts = [{ text: instructions.join('\n\n') }];
    for (const attachment of attachments) {
      userParts.push({ inlineData: attachment.inlineData });
    }

    const answer = await generateText([{ role: 'user', parts: userParts }], {
      system: systemPrompt,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1024,
      },
    });

    const connection = await promisePool.getConnection();
    let conversationRecord;
    let userMessageId;
    let assistantMessageId;

    try {
      await connection.beginTransaction();

      conversationRecord = await upsertConversation(connection, {
        existing: existingConversation,
        userId,
        title: question,
        language: existingConversation?.language || detected,
      });

      const attachmentsJson = attachmentMetadata.length ? JSON.stringify(attachmentMetadata) : null;
      const scopesJson = JSON.stringify(contextOptions || {});

      const [userMessageResult] = await connection.query(
        `INSERT INTO assistant_messages (conversation_id, user_id, role, content, attachments, scopes, language)
         VALUES (?, ?, 'user', ?, ?, ?, ?)`,
        [
          conversationRecord.id,
          userId,
          question,
          attachmentsJson,
          scopesJson,
          detected,
        ],
      );
      userMessageId = userMessageResult.insertId;

      const assistantMeta = context ? JSON.stringify({ context }) : null;
      const [assistantMessageResult] = await connection.query(
        `INSERT INTO assistant_messages (conversation_id, user_id, role, content, attachments, scopes, sources, meta, language)
         VALUES (?, ?, 'assistant', ?, NULL, NULL, ?, ?, ?)`,
        [
          conversationRecord.id,
          userId,
          answer,
          null,
          assistantMeta,
          detected,
        ],
      );
      assistantMessageId = assistantMessageResult.insertId;

      await connection.query('UPDATE assistant_conversations SET updated_at = NOW() WHERE id = ?', [
        conversationRecord.id,
      ]);

      await connection.commit();
    } catch (dbError) {
      await connection.rollback();
      throw dbError;
    } finally {
      connection.release();
    }

    const [conversationRows] = await promisePool.query(
      'SELECT id, title, language, created_at, updated_at FROM assistant_conversations WHERE id = ? AND user_id = ?',
      [conversationRecord.id, userId],
    );
    const conversationPayload = formatConversationRow(conversationRows[0]);

    const [messageRows] = await promisePool.query(
      `SELECT id, conversation_id, role, content, attachments, scopes, sources, meta, language, created_at
         FROM assistant_messages
        WHERE id IN (?, ?)
        ORDER BY created_at ASC`,
      [userMessageId, assistantMessageId],
    );

    const formattedUser = formatMessageRow(messageRows.find((row) => row.id === userMessageId));
    const formattedAssistant = formatMessageRow(
      messageRows.find((row) => row.id === assistantMessageId),
    );

    return res.json({
      ok: true,
      data: {
        answer,
        language: detected,
        context,
        sources: [],
        attachments: attachmentMetadata,
        conversation: conversationPayload,
        messages: {
          user: formattedUser,
          assistant: formattedAssistant,
        },
      },
    });
  } catch (error) {
    if (error?.status) {
      if (isGeminiLeakedKeyError(error)) {
        return res.json(buildFallbackPayload(questionText, detectedLanguage));
      }
      return res.status(error.status).json({ error: error.message });
    }
    if (error?.code === 'GEMINI_PROMPT_BLOCKED') {
      return res.status(429).json({
        error: 'Gemini blocked this prompt for safety reasons. Please rephrase and try again.',
        details: error?.promptFeedback || null,
      });
    }
    if (error?.code === 'GEMINI_NO_CANDIDATE') {
      return res.status(503).json({
        error: 'Gemini did not return a usable response. Please try again in a moment.',
        details: {
          finishReason: error?.finishReason,
        },
      });
    }
    if (
      error?.code === 'GEMINI_MISSING_KEY' ||
      error?.code === 'OPENAI_MISSING_KEY' ||
      error?.code === 'AI_MISSING_KEY'
    ) {
      return res.json(buildFallbackPayload(questionText, detectedLanguage));
    }
    if (isGeminiLeakedKeyError(error)) {
      return res.json(buildFallbackPayload(questionText, detectedLanguage));
    }
    console.error('Assistant query failed:', error);
    return res.status(500).json({
      error: 'Failed to process assistant request',
      details: error?.message || String(error),
    });
  }
});

router.get('/history', authenticateToken, async (req, res) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(403).json({ error: 'User context missing from token' });
  }
  if (!promisePool || typeof promisePool.query !== 'function') {
    return res.status(503).json({ error: 'Database connection unavailable' });
  }

  try {
    const [conversations] = await promisePool.query(
      `SELECT id, title, language, created_at, updated_at
         FROM assistant_conversations
        WHERE user_id = ?
        ORDER BY updated_at DESC
        LIMIT 100`,
      [userId],
    );

    if (!conversations?.length) {
      return res.json({ ok: true, conversations: [] });
    }

    const ids = conversations.map((conversation) => conversation.id);
    const [messageRows] = await promisePool.query(
      `SELECT id, conversation_id, role, content, attachments, scopes, sources, meta, language, created_at
         FROM assistant_messages
        WHERE conversation_id IN (?) AND user_id = ?
        ORDER BY created_at ASC`,
      [ids, userId],
    );

    const grouped = new Map();
    for (const row of messageRows) {
      if (!grouped.has(row.conversation_id)) {
        grouped.set(row.conversation_id, []);
      }
      grouped.get(row.conversation_id).push(formatMessageRow(row));
    }

    const payload = conversations.map((conversation) => ({
      ...formatConversationRow(conversation),
      messages: grouped.get(conversation.id) || [],
    }));

    res.json({ ok: true, conversations: payload });
  } catch (error) {
    console.error('Failed to load assistant history:', error);
    res.status(500).json({ error: 'Failed to load assistant history' });
  }
});

router.delete('/conversations/:conversationId', authenticateToken, async (req, res) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(403).json({ error: 'User context missing from token' });
  }
  if (!promisePool || typeof promisePool.query !== 'function') {
    return res.status(503).json({ error: 'Database connection unavailable' });
  }

  const conversationId = Number(req.params.conversationId);
  if (!Number.isFinite(conversationId) || conversationId <= 0) {
    return res.status(400).json({ error: 'Invalid conversationId' });
  }

  try {
    const [result] = await promisePool.query(
      'DELETE FROM assistant_conversations WHERE id = ? AND user_id = ?',
      [conversationId, userId],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json({ ok: true });
  } catch (error) {
    console.error('Failed to delete assistant conversation:', error);
    res.status(500).json({ error: 'Failed to delete assistant conversation' });
  }
});

/**
 * JSON-only endpoint (AUTO language).
 * Body: { prompt: string, system?: string }
 */
router.post('/assistant/json', authenticateToken, async (req, res) => {
  try {
    const { prompt, system } = req.body || {};
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: '"prompt" must be a non-empty string.' });
    }

    const detected = detectLang(prompt);
    const systemPrompt = system || systemFor(detected);

    const data = await generateJson(prompt, {
      system: systemPrompt,
      responseMimeType: 'application/json',
      generationConfig: { maxOutputTokens: 2048 },
    });

    res.json({ ok: true, language: detected, data });
  } catch (error) {
    if (error?.code === 'GEMINI_MISSING_KEY') {
      return res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
    }
    console.error('[assistant/json] Gemini JSON error:', error);
    res.status(500).json({
      error: 'Gemini JSON generation failed',
      details: error?.message || String(error),
    });
  }
});

module.exports = router;

