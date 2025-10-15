// services/geminiClient.js
'use strict';

const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Resolve API key from env.
 */
function resolveApiKey() {
  const key = process.env.GEMINI_API_KEY2 || process.env.GEMINI_API_KEY;
  if (!key) {
    const error = new Error('Gemini API key is not configured');
    error.code = 'GEMINI_MISSING_KEY';
    throw error;
  }
  return key;
}

/**
 * Build generationConfig with sane defaults.
 */
function buildGenerationConfig(options = {}) {
  // If caller provided generationConfig.responseMimeType, prefer it
  // else prefer top-level responseMimeType
  const responseMimeType =
    typeof options.responseMimeType === 'string'
      ? options.responseMimeType
      : options.generationConfig?.responseMimeType || undefined;

  const base = {
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.3,
    topP: typeof options.topP === 'number' ? options.topP : 0.9,
    topK: typeof options.topK === 'number' ? options.topK : 32,
    maxOutputTokens: typeof options.maxOutputTokens === 'number' ? options.maxOutputTokens : 2048,
  };

  const merged = { ...base, ...(options.generationConfig || {}) };

  if (responseMimeType) {
    merged.responseMimeType = responseMimeType;
  }

  return merged;
}

/**
 * Create a GenerativeModel.
 * - Supports passing a system prompt via options.system or env GEMINI_SYSTEM_PROMPT
 */
function createModel(options = {}) {
  const apiKey = resolveApiKey();
  const genAI = new GoogleGenerativeAI(apiKey);

  const modelName =
    options.model ||
    process.env.GEMINI_AUTOMATION_MODEL ||
    process.env.GEMINI_MODEL ||
    'gemini-2.0-flash';

  const systemInstruction =
    options.system ||
    process.env.GEMINI_SYSTEM_PROMPT ||
    undefined;

  const generationConfig = buildGenerationConfig(options);

  return genAI.getGenerativeModel({
    model: modelName,
    ...(systemInstruction ? { systemInstruction: { text: String(systemInstruction) } } : {}),
    generationConfig,
  });
}

/**
 * Map OpenAI-style messages → Gemini contents & extract a systemInstruction.
 * - We JOIN all `system` messages into one systemInstruction string (returned separately).
 * - We map role 'assistant' → 'model', keep 'user' as 'user'.
 * - We pass through parts if present, else convert {content} to parts: [{text: content}]
 *
 * @param {Array<{role: string, content?: string, parts?: Array}>} messages
 * @returns {{ contents: Array, systemText: string | undefined }}
 */
function mapMessages(messages = []) {
  let systemText = '';
  const contents = [];

  for (const m of messages) {
    if (!m || typeof m !== 'object') continue;

    const role = (m.role || 'user').toLowerCase();

    // Collect system messages into systemText
    if (role === 'system') {
      const t = m.content ?? (m.parts?.map(p => p?.text).filter(Boolean).join('\n') || '');
      if (t && typeof t === 'string') {
        systemText += (systemText ? '\n\n' : '') + t;
      }
      continue;
    }

    // Convert assistant → model
    const mappedRole = role === 'assistant' ? 'model' : 'user';

    // If caller passed parts, keep them (they can include { text } and { inlineData } etc.)
    // Else build from content (string) into { text }
    let parts = [];
    if (Array.isArray(m.parts) && m.parts.length) {
      parts = m.parts.map(p => {
        // Allow text and inlineData as-is
        if (p && typeof p === 'object') return p;
        return { text: String(p ?? '') };
      });
    } else if (typeof m.content === 'string') {
      parts = [{ text: m.content }];
    } else {
      // Skip empty message
      continue;
    }

    contents.push({ role: mappedRole, parts });
  }

  return { contents, systemText: systemText || undefined };
}

/**
 * Generate JSON from a single prompt.
 * - Sets responseMimeType to 'application/json' by default.
 * - Parses and returns JSON (throws if invalid).
 */
async function generateJson(prompt, options = {}) {
  if (!prompt || typeof prompt !== 'string') {
    throw new Error('Prompt must be a non-empty string');
  }

  const model = createModel({
    ...options,
    responseMimeType: options.responseMimeType || 'application/json',
  });

  const req = {
    contents: [{ role: 'user', parts: [{ text: prompt }]}],
  };

  const response = await model.generateContent(req);
  const rawText = (response?.response?.text?.() || '').trim();

  if (!rawText) throw new Error('Gemini returned an empty response');

  // Tolerate code fences
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (cause) {
    const err = new Error('[generateJson] Failed to parse Gemini JSON response');
    err.cause = cause;
    err.raw = rawText;
    throw err;
  }
}

/**
 * Generate text from an array of messages (chat-style) or from a single string.
 * - If messages is an array: maps to { contents } and uses systemInstruction.
 * - If messages is a string: treats it as a single user prompt.
 */
async function generateText(messages, options = {}) {
  // Single-prompt mode (string)
  if (typeof messages === 'string') {
    const model = createModel({ ...options, responseMimeType: 'text/plain' });
    const req = { contents: [{ role: 'user', parts: [{ text: messages }]}] };
    const resp = await model.generateContent(req);
    const text = (resp?.response?.text?.() || '').trim();
    if (!text) throw new Error('Gemini returned an empty response');
    return text;
  }

  // Chat mode (array)
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error('Messages must be a non-empty array or a non-empty string');
  }

  const { contents, systemText } = mapMessages(messages);
  if (contents.length === 0) throw new Error('No valid message contents to send');

  const model = createModel({
    ...options,
    system: options.system || systemText, // prefer caller system; else derive from messages
    responseMimeType: 'text/plain',
  });

  const req = { contents };
  const resp = await model.generateContent(req);
  const text = (resp?.response?.text?.() || '').trim();
  if (!text) throw new Error('Gemini returned an empty response');

  return text;
}

module.exports = {
  resolveApiKey,
  createModel,
  generateJson,
  generateText,
  // Expose helpers (optional)
  mapMessages,
  buildGenerationConfig,
};
