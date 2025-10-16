'use strict';

const { GoogleGenerativeAI } = require('@google/generative-ai');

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

  const modelOptions = {
    model: modelName,
    generationConfig,
  };

  if (systemInstruction) {
    modelOptions.systemInstruction = systemInstruction;
  }

  return genAI.getGenerativeModel(modelOptions);
}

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

async function generateText(messages, options = {}) {
  const isArray = Array.isArray(messages);
  if (!isArray || messages.length === 0) {
    throw new Error('Messages must be a non-empty array');
  }

  const model = createModel({
    ...options,
    responseMimeType: 'text/plain',
  });

  const req = { contents: messages };
  const resp = await model.generateContent(req);
  const response = resp?.response;

  if (!response) {
    throw new Error('Gemini returned no response payload');
  }

  const partsText = typeof response.text === 'function' ? (response.text() || '').trim() : '';
  const candidateText = extractCandidateText(response.candidates);
  const text = partsText || candidateText;

  if (text) {
    return text;
  }

  const promptFeedback = response.promptFeedback;
  if (promptFeedback?.blockReason) {
    const error = new Error(`Gemini blocked the prompt: ${promptFeedback.blockReason}`);
    error.code = 'GEMINI_PROMPT_BLOCKED';
    error.promptFeedback = promptFeedback;
    throw error;
  }

  const finishReason = response.candidates?.[0]?.finishReason;
  if (finishReason && finishReason !== 'STOP') {
    const error = new Error(`Gemini did not return content (finish reason: ${finishReason})`);
    error.code = 'GEMINI_NO_CANDIDATE';
    error.finishReason = finishReason;
    error.candidates = response.candidates;
    throw error;
  }

  const error = new Error('Gemini returned an empty response');
  error.candidates = response.candidates;
  throw error;
}

function extractCandidateText(candidates) {
  if (!Array.isArray(candidates)) return '';
  for (const candidate of candidates) {
    const parts = candidate?.content?.parts;
    if (!Array.isArray(parts)) continue;
    for (const part of parts) {
      if (typeof part?.text === 'string' && part.text.trim()) {
        return part.text.trim();
      }
    }
  }
  return '';
}

module.exports = {
  resolveApiKey,
  createModel,
  generateJson,
  generateText,
};
