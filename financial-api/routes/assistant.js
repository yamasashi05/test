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

const router = express.Router();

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

/** Health check (optional). */
router.get('/assistant/health', authenticateToken, (_req, res) => {
  res.json({ ok: true, model: process.env.GEMINI_MODEL || 'gemini-2.0-flash' });
});

/**
 * Main assistant endpoint (AUTO language).
 * Body:
 *  - question: string (required)
 *  - contextOptions/scopes?: JSON or object
 *  - files[] (multipart)
 */
router.post('/query', authenticateToken, upload.array('files', 5), async (req, res) => {
  try {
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

    // Inline attachments for Gemini
    const attachments = (req.files || []).map((file) => ({
      file,
      inlineData: {
        mimeType: file.mimetype,
        data: file.buffer.toString('base64'),
      },
    }));

    const attachmentSummary =
      attachments.length === 0
        ? (detected === 'th' ? 'ไม่มีไฟล์แนบ' : 'No file attachments provided.')
        : (detected === 'th'
            ? `ไฟล์แนบ: ${attachments.map((i) => `${i.file.originalname} (${i.file.mimetype}, ${Math.round(i.file.size / 1024)} KB)`).join(', ')}`
            : `Attached files: ${attachments.map((i) => `${i.file.originalname} (${i.file.mimetype}, ${Math.round(i.file.size / 1024)} KB)`).join(', ')}`);

    const instructions = [];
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
    instructions.push(
      (detected === 'th' ? 'คำถาม' : 'Question') + `: ${question}`
    );

    const userParts = [{ text: instructions.join('\n\n') }];
    for (const a of attachments) userParts.push({ inlineData: a.inlineData });

    // Send only user message; system prompt is passed via options.system
    const messages = [{ role: 'user', parts: userParts }];

    const answer = await generateText(messages, {
      system: systemPrompt,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1024,
      },
    });

    res.json({
      ok: true,
      data: {
        answer,
        language: detected, // 'th' | 'en'
        context,
        attachments: attachments.map((item) => ({
          name: item.file.originalname,
          mimeType: item.file.mimetype,
          size: item.file.size,
        })),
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
      return res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
    }
    console.error('Assistant query failed:', error);
    res.status(500).json({
      error: 'Failed to process assistant request',
      details: error?.message || String(error),
    });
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
