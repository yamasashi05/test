'use strict';

const express = require('express');
const multer = require('multer');
const { gatherAssistantContext } = require('../services/assistantAggregator');
const { generateText } = require('../services/geminiClient');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
    files: 5,
  },
});

function parseContextOptions(raw) {
  if (!raw) {
    return {};
  }

  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch (error) {
      return {};
    }
  }

  return raw;
}

router.post('/query', upload.array('files', 5), async (req, res) => {
  try {
    const question = (req.body.question || '').trim();
    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const contextOptionsRaw = req.body.contextOptions || req.body.scopes;
    const contextOptions = {
      includeSiteMap: true,
      includeDatabase: false,
      includeDocs: false,
      ...parseContextOptions(contextOptionsRaw),
    };

    const { context, meta } = await gatherAssistantContext({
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

    const attachmentSummary = attachments.length
      ? `Attached files: ${attachments.map((item) => `${item.file.originalname} (${item.file.mimetype}, ${Math.round(item.file.size / 1024)} KB)`).join(', ')}`
      : 'No file attachments provided.';

    const userParts = [];
    const instructions = [];

    if (context) {
      instructions.push(`Context collected from the workspace:\n${context}`);
    }

    instructions.push(attachmentSummary);
    instructions.push('Use the context and any attached files to answer the question. If the context is insufficient, say so explicitly and suggest next steps.');
    instructions.push(`Question: ${question}`);

    userParts.push({ text: instructions.join('\n\n') });

    for (const attachment of attachments) {
      userParts.push({ inlineData: attachment.inlineData });
    }

    const messages = [
      {
        role: 'system',
        parts: [{
          text: 'You are OA Assistant, a proactive operations and analytics specialist embedded inside the OA workspace. Provide concise but thorough answers, cite datasets or files that informed your conclusions, and describe actionable next steps. When unsure, state the uncertainty and propose verification methods.',
        }],
      },
      {
        role: 'user',
        parts: userParts,
      },
    ];

    const answer = await generateText(messages, {
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 1024,
      },
    });

    return res.json({
      ok: true,
      data: {
        answer,
        context,
        sources: meta?.sources || [],
        attachments: attachments.map((item) => ({
          name: item.file.originalname,
          mimeType: item.file.mimetype,
          size: item.file.size,
        })),
      },
    });
  } catch (error) {
    if (error?.code === 'GEMINI_MISSING_KEY') {
      return res.status(503).json({ error: 'Gemini API key is not configured on the server.' });
    }

    console.error('Assistant query failed:', error);
    return res.status(500).json({ error: 'Failed to process assistant request', details: error.message });
  }
});

module.exports = router;
