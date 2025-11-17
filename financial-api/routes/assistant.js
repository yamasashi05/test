// routes/assistant.js
'use strict';

const express = require('express');
const multer = require('multer');
const authenticateToken = require('../middleware/authenticateToken');

const {
  generateText,
  generateJson,
} = require('../services/geminiClient');

const { gatherAssistantContext } = require('../services/assistantAggregator');

// DB connection (ใช้สไตล์เดียวกับ routes อื่น ๆ เช่น bugtracking)
const db = require('../db');
const pool = db?.promise ? db.promise() : db;

const router = express.Router();

const WORKPLACE_PROCESS_GUIDE = {
  en: [
    'OA Workplace process reference:',
    '',
    'Bank Statement OCR (KBank, BBL, UOB, Krungsri):',
    '1) Navigate via Sidebar -> OCR -> Bank Statement and pick the panel that matches the bank you are processing.',
    '2) Use Select Files to add JPG/PNG images (multiple allowed). The language toggle in the UI controls the ?lang=tha|eng parameter sent with each upload.',
    '3) Press Upload to call /api/ocr<Bank>/insert with the user token; successful uploads return insertedIds and enable export actions.',
    '4) Click Export Files to Excel to download the structured transactions via /api/ocr<Bank>/excel/export-by-ids; Data History links to /history/<bank> so you can review past batches.',
    '5) The Tutorial link opens a step-by-step image walkthrough (Step1-10) whenever operators need a visual reminder.',
    '',
    'Service Contract setup & monthly invoice workflow:',
    '1) Open Settings -> Service Contract, then filter by year/month, search by company, or limit by selected COA codes from the picker (G1/G2 only).',
    '2) Click Manage Contracts on the company row to open the modal and set Contract Date, Expire Date, Contract No., and optional Source URL.',
    '3) Link the SME company via the dropdown (required before invoicing) and add contract items with the Add Services picker; only COA in groups G1/G2 are available and each must have a THB amount.',
    '4) Save your changes. Status badges indicate whether the company has contracts, SME linkage, invoices, or receipts on file.',
    '5) Use Create Invoice to generate the monthly invoice. The dialog lets you adjust send/created/due dates (defaults send on day 5, due +7). If the invoice is created from a service contract, it is automatically scheduled to send on the 5th of every month unless you override the date. The backend posts to /api/invoices/from-monthly-tax and auto-schedules LINE notifications with /api/scheduler/lineflex-service-contract-invoice/auto.',
    '6) After an invoice exists, Receive Payment opens the receipt form, and Export Excel lets you download the contract dataset with the fields you selected.',
  ].join('\n'),
  th: [
    'คู่มือกระบวนการ OA Workplace:',
    '',
    'OCR ใบแจ้งยอดธนาคาร (กสิกร, กรุงเทพ, UOB, กรุงศรี):',
    '1) เข้าเมนู Sidebar -> OCR -> Bank Statement แล้วเลือกพาเนลของธนาคารที่ต้องการประมวลผล.',
    '2) ใช้ปุ่ม Select Files เลือกไฟล์ภาพ JPG/PNG ได้หลายไฟล์ ภาษาที่เลือกในแอปจะส่งพารามิเตอร์ ?lang=tha หรือ eng ไปยัง API.',
    '3) กด Upload ระบบจะเรียก /api/ocr<Bank>/insert พร้อมโทเค็นของผู้ใช้ เมื่อสำเร็จระบบจะเก็บ insertedIds และเปิดให้ส่งออก.',
    '4) ปุ่ม Export Files to Excel จะดึงข้อมูลผ่าน /api/ocr<Bank>/excel/export-by-ids ส่วนปุ่ม Data History เปิดหน้า /history/<bank> เพื่อตรวจสอบไฟล์เก่า.',
    '5) ลิงก์ Tutorial จะเปิดสไลด์รูป Step1-10 เพื่อทบทวนขั้นตอนแบบภาพ.',
    '',
    'สัญญาบริการและการออกใบแจ้งหนี้รายเดือน:',
    '1) ไปที่ Settings -> Service Contract เลือกปี/เดือน ค้นหาชื่อบริษัท หรือกรองด้วยรหัส COA (เฉพาะกลุ่ม G1/G2).',
    '2) กดปุ่ม จัดการสัญญา ในแถวนั้นเพื่อเปิดหน้าต่าง ตั้งค่า Contract Date, Expire Date, Contract No. และ Source URL (ถ้ามี).',
    '3) เชื่อมบริษัท SME ผ่าน dropdown (จำเป็นก่อนออกบิล) แล้วกด เพิ่มบริการ เพื่อเลือก COA (G1/G2 เท่านั้น) พร้อมกรอกจำนวนเงินต่อรายการ.',
    '4) บันทึกข้อมูล สถานะทางขวาจะแจ้งว่ามีสัญญา เชื่อม SME แล้ว และมีใบแจ้งหนี้/ใบเสร็จหรือไม่.',
    '5) ปุ่ม สร้างใบแจ้งหนี้ ให้กำหนด Invoice Sending Date, Invoice Date, Due Date (ค่าเริ่มต้นส่งวันที่ 5 ครบกำหนด +7 วัน) หากสร้างจากสัญญาบริการระบบจะตั้งรอบส่งอัตโนมัติเป็นวันที่ 5 ทุกเดือนจนกว่าจะปรับเอง แล้ว backend จะเรียก /api/invoices/from-monthly-tax และ /api/scheduler/lineflex-service-contract-invoice/auto เพื่อตั้งเตือน LINE อัตโนมัติ.',
    '6) เมื่อมีใบแจ้งหนี้แล้ว สามารถกด รับชำระเงิน เพื่อเปิดฟอร์มใบเสร็จ และใช้ปุ่ม Export Excel สำหรับรายงานข้อมูลสัญญา.',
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
      'คุณคือ OA Assistant ผู้ช่วยงานปฏิบัติการและวิเคราะห์ในเวิร์กสเปซ OA ' +
      'โปรดตอบเป็นภาษาไทยที่กระชับ ชัดเจน และทำได้จริง ' +
      'หากข้อมูลไม่เพียงพอให้บอกสิ่งที่ขาดและเสนอขั้นตอนถัดไปในการตรวจสอบ/ดำเนินการ ' +
      'เมื่อเหมาะสมสามารถอ้างอิงแหล่งข้อมูล ไฟล์ หรือชุดข้อมูลที่ใช้ประกอบคำตอบ'
    );
  }
  // English
  return (
    'You are OA Assistant, an operations and analytics specialist in the OA workspace. ' +
    'Respond in clear, concise English with actionable steps. ' +
    'If information is insufficient, state what’s missing and propose verification/next steps. ' +
    'Cite relevant files or datasets when helpful.'
  );
}

/**
 * Ensure a conversation row exists for this user+id.
 * If conversationId is not provided, a new one is generated.
 */
async function ensureConversationInDb({ userId, conversationId, title }) {
  let id =
    conversationId ||
    `conversation-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const now = new Date();

  // INSERT IGNORE เพื่อกัน duplicate
  await pool.query(
    `
      INSERT IGNORE INTO assistant_conversations (id, user_id, title, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `,
    [id, userId, title || 'New conversation', now, now],
  );

  return id;
}

/**
 * Insert message 1 row แล้วอัปเดต updated_at ของ conversation
 */
async function insertAssistantMessage({
  conversationId,
  userId,
  role,
  content,
  attachments,
  scopes,
  context,
  sources,
}) {
  const now = new Date();
  const [result] = await pool.query(
    `
      INSERT INTO assistant_messages
      (conversation_id, user_id, role, content, attachments, scopes, context, sources, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      conversationId,
      userId || null,
      role,
      content,
      attachments ? JSON.stringify(attachments) : null,
      scopes ? JSON.stringify(scopes) : null,
      context || null,
      sources ? JSON.stringify(sources) : null,
      now,
    ],
  );

  await pool.query(
    'UPDATE assistant_conversations SET updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?',
    [conversationId, userId],
  );

  return { id: result.insertId, createdAt: now };
}

/** Health check (optional). */
router.get('/assistant/health', authenticateToken, (_req, res) => {
  res.json({ ok: true, model: process.env.GEMINI_MODEL || 'gemini-2.0-flash' });
});

/**
 * Main assistant endpoint (AUTO language).
 * Body (multipart/form-data):
 *  - question: string (required)
 *  - contextOptions/scopes?: JSON or object
 *  - conversationId?: string
 *  - conversationTitle?: string
 *  - files[] (multipart)
 */
router.post(
  '/query',
  authenticateToken,
  upload.array('files', 5),
  async (req, res) => {
    try {
      // สมมติว่า authenticateToken ใส่ req.user.id มาให้แล้ว
      const userId = req.user?.id;
      if (!userId) {
        return res.status(400).json({ error: 'Missing user id from token' });
      }

      const rawConversationId = req.body.conversationId;
      const rawConversationTitle = String(
        req.body.conversationTitle || '',
      ).trim();

      const question = String(req.body.question || '').trim();
      if (!question) {
        return res.status(400).json({ error: 'Question is required' });
      }

      // AUTO language — detect from the question only
      const detected = detectLang(question);
      const systemPrompt = systemFor(detected);

      const contextOptionsRaw = req.body.contextOptions || req.body.scopes;
      const contextOptions = {
        includeSiteMap: true,
        includeDatabase: false,
        includeDocs: false,
        ...parseContextOptions(contextOptionsRaw),
      };

      // Optional workspace context
      const { context, meta } = await gatherAssistantContext({
        includeSiteMap: Boolean(contextOptions.includeSiteMap),
        includeDatabase: Boolean(contextOptions.includeDatabase),
        includeDocs: Boolean(contextOptions.includeDocs),
        additionalContext: contextOptions.additionalContext,
      });

      // Inline attachments สำหรับ Gemini
      const attachments = (req.files || []).map((file) => ({
        file,
        inlineData: {
          mimeType: file.mimetype,
          data: file.buffer.toString('base64'),
        },
      }));

      // meta ไว้เก็บลง DB
      const attachmentsMeta = (req.files || []).map((file) => ({
        name: file.originalname,
        size: file.size,
        type: file.mimetype,
      }));

      const attachmentSummary =
        attachments.length === 0
          ? detected === 'th'
            ? 'ไม่มีไฟล์แนบ'
            : 'No file attachments provided.'
          : detected === 'th'
          ? `ไฟล์แนบ: ${attachments
              .map(
                (i) =>
                  `${i.file.originalname} (${i.file.mimetype}, ${Math.round(
                    i.file.size / 1024,
                  )} KB)`,
              )
              .join(', ')}`
          : `Attached files: ${attachments
              .map(
                (i) =>
                  `${i.file.originalname} (${i.file.mimetype}, ${Math.round(
                    i.file.size / 1024,
                  )} KB)`,
              )
              .join(', ')}`;

      const instructions = [];
      if (contextOptions.includeProcessGuide !== false) {
        const processGuide = buildProcessGuide(detected);
        if (processGuide) instructions.push(processGuide);
      }
      if (context) {
        instructions.push(
          detected === 'th'
            ? `บริบทจากเวิร์กสเปซ:\n${context}`
            : `Context collected from the workspace:\n${context}`,
        );
      }
      instructions.push(attachmentSummary);
      instructions.push(
        detected === 'th'
          ? 'ใช้บริบทและไฟล์แนบ (ถ้ามี) เพื่อตอบคำถาม หากข้อมูลไม่พอให้บอกสิ่งที่ขาดและเสนอขั้นตอนถัดไป'
          : 'Use the context and any attachments to answer. If information is insufficient, state the gap and propose next steps.',
      );
      instructions.push(
        (detected === 'th' ? 'คำถาม' : 'Question') + `: ${question}`,
      );

      const userParts = [{ text: instructions.join('\n\n') }];
      for (const a of attachments) userParts.push({ inlineData: a.inlineData });

      // ส่ง message เดียวเป็น user, system แยกไปใน options
      const messages = [{ role: 'user', parts: userParts }];

      // สร้าง/ensure conversation ใน DB
      const conversationTitle =
        rawConversationTitle || 'New conversation';
      const conversationId = await ensureConversationInDb({
        userId,
        conversationId: rawConversationId,
        title: conversationTitle,
      });

      // บันทึก user message ลง DB
      const userMessageRecord = await insertAssistantMessage({
        conversationId,
        userId,
        role: 'user',
        content: question,
        attachments: attachmentsMeta,
        scopes: contextOptions,
        context: null,
        sources: null,
      });

      const answer = await generateText(messages, {
        system: systemPrompt,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens: 1024,
        },
      });

      // บันทึก assistant message ลง DB
      const assistantAttachmentsMeta = attachments.map((item) => ({
        name: item.file.originalname,
        size: item.file.size,
        type: item.file.mimetype,
      }));

      const assistantMessageRecord = await insertAssistantMessage({
        conversationId,
        userId,
        role: 'assistant',
        content: answer,
        attachments: assistantAttachmentsMeta,
        scopes: contextOptions,
        context,
        sources: meta?.sources || [],
      });

      res.json({
        ok: true,
        data: {
          answer,
          language: detected, // 'th' | 'en'
          context,
          attachments: assistantAttachmentsMeta,
          conversationId,
          userMessageId: userMessageRecord.id,
          assistantMessageId: assistantMessageRecord.id,
        },
      });
    } catch (error) {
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
      if (error?.code === 'GEMINI_MISSING_KEY') {
        return res
          .status(503)
          .json({ error: 'Gemini API key is not configured on the server.' });
      }
      console.error('Assistant query failed:', error);
      res.status(500).json({
        error: 'Failed to process assistant request',
        details: error?.message || String(error),
      });
    }
  },
);

/**
 * JSON-only endpoint (AUTO language).
 * Body: { prompt: string, system?: string }
 */
router.post('/assistant/json', authenticateToken, async (req, res) => {
  try {
    const { prompt, system } = req.body || {};
    if (!prompt || typeof prompt !== 'string') {
      return res
        .status(400)
        .json({ error: '"prompt" must be a non-empty string.' });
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
      return res
        .status(503)
        .json({ error: 'Gemini API key is not configured on the server.' });
    }
    console.error('[assistant/json] Gemini JSON error:', error);
    res.status(500).json({
      error: 'Gemini JSON generation failed',
      details: error?.message || String(error),
    });
  }
});

/**
 * โหลด history ทั้งหมดของ user นี้
 * GET /api/assistant/history
 */
router.get('/assistant/history', authenticateToken, async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(400).json({ error: 'Missing user id from token' });
    }

    const [conversations] = await pool.query(
      `
        SELECT id, title, created_at, updated_at
        FROM assistant_conversations
        WHERE user_id = ?
        ORDER BY updated_at DESC
      `,
      [userId],
    );

    if (!conversations.length) {
      return res.json({ ok: true, data: { conversations: [] } });
    }

    const ids = conversations.map((c) => c.id);
    const placeholders = ids.map(() => '?').join(',');

    const [messages] = await pool.query(
      `
        SELECT
          id,
          conversation_id,
          role,
          content,
          attachments,
          scopes,
          context,
          sources,
          created_at
        FROM assistant_messages
        WHERE conversation_id IN (${placeholders})
        ORDER BY created_at ASC
      `,
      ids,
    );

    const map = new Map();
    conversations.forEach((c) => {
      map.set(c.id, {
        id: c.id,
        title: c.title || 'New conversation',
        messages: [],
        createdAt: new Date(c.created_at).getTime(),
        updatedAt: new Date(c.updated_at).getTime(),
      });
    });

    messages.forEach((m) => {
      const conv = map.get(m.conversation_id);
      if (!conv) return;
      conv.messages.push({
        id: m.id,
        role: m.role,
        content: m.content,
        attachments: m.attachments ? JSON.parse(m.attachments) : [],
        scopes: m.scopes ? JSON.parse(m.scopes) : undefined,
        context: m.context || undefined,
        sources: m.sources ? JSON.parse(m.sources) : [],
        createdAt: new Date(m.created_at).getTime(),
      });
    });

    res.json({
      ok: true,
      data: {
        conversations: Array.from(map.values()),
      },
    });
  } catch (error) {
    console.error('[assistant/history] error:', error);
    res.status(500).json({
      error: 'Failed to load assistant history',
      details: error?.message || String(error),
    });
  }
});

/**
 * ลบ conversation 1 อัน (messages ลบตามด้วยถ้า set FK ON DELETE CASCADE)
 * DELETE /api/assistant/conversations/:id
 */
router.delete(
  '/assistant/conversations/:id',
  authenticateToken,
  async (req, res) => {
    try {
      const userId = req.user?.id;
      const { id } = req.params;

      if (!userId) {
        return res.status(400).json({ error: 'Missing user id from token' });
      }

      await pool.query(
        'DELETE FROM assistant_conversations WHERE id = ? AND user_id = ?',
        [id, userId],
      );

      res.json({ ok: true });
    } catch (error) {
      console.error('[assistant/delete conversation] error:', error);
      res.status(500).json({
        error: 'Failed to delete assistant conversation',
        details: error?.message || String(error),
      });
    }
  },
);

module.exports = router;