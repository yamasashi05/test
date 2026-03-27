'use strict';

const { GoogleGenerativeAI } = require('@google/generative-ai');
const { OpenAI } = require('openai');

function buildGenerationConfig(options = {}) {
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

function resolveGeminiApiKey() {
  const key = (process.env.GEMINI_API_KEY2 || process.env.GEMINI_API_KEY || '').trim();
  if (!key) {
    const error = new Error('Gemini API key is not configured');
    error.code = 'GEMINI_MISSING_KEY';
    throw error;
  }
  return key;
}

function resolveOpenAiApiKey() {
  const key = (process.env.OPENAI_API_KEY || '').trim();
  if (!key) {
    const error = new Error('OpenAI API key is not configured');
    error.code = 'OPENAI_MISSING_KEY';
    throw error;
  }
  return key;
}

function resolveProvider(options = {}) {
  const explicit = String(options.provider || process.env.AI_TEXT_PROVIDER || '')
    .trim()
    .toLowerCase();

  if (explicit === 'openai' || explicit === 'gemini') {
    return explicit;
  }

  if ((process.env.OPENAI_API_KEY || '').trim()) {
    return 'openai';
  }

  if ((process.env.GEMINI_API_KEY2 || process.env.GEMINI_API_KEY || '').trim()) {
    return 'gemini';
  }

  const error = new Error('No AI provider key is configured');
  error.code = 'AI_MISSING_KEY';
  throw error;
}

function resolveApiKey(provider) {
  const selectedProvider = provider || resolveProvider();
  if (selectedProvider === 'openai') {
    return resolveOpenAiApiKey();
  }
  return resolveGeminiApiKey();
}

function createGeminiModel(options = {}) {
  const genAI = new GoogleGenerativeAI(resolveGeminiApiKey());
  return genAI.getGenerativeModel({
    model: options.model || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    generationConfig: {
      temperature: options.temperature ?? 0,
      maxOutputTokens: options.maxOutputTokens ?? 4096,
    },
    ...(options.system ? { systemInstruction: options.system } : {}),
  });
}

function createOpenAiClient(options = {}) {
  return {
    client: new OpenAI({ apiKey: resolveOpenAiApiKey() }),
    model: options.model || process.env.OPENAI_TEXT_MODEL || 'gpt-4o-mini',
  };
}

function createModel(options = {}) {
  const provider = resolveProvider(options);
  if (provider === 'openai') {
    return {
      provider,
      ...createOpenAiClient(options),
    };
  }

  return {
    provider,
    model: createGeminiModel(options),
  };
}

function normalizeMessages(input) {
  if (typeof input === 'string') {
    return [{ role: 'user', content: input }];
  }
  if (Array.isArray(input)) {
    return input;
  }
  throw new Error('Messages must be array or string');
}

function flattenMessageToText(message) {
  if (!message) return '';

  if (typeof message.content === 'string') {
    return message.content;
  }

  if (Array.isArray(message.content)) {
    return message.content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (typeof part?.text === 'string') return part.text;
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }

  if (Array.isArray(message.parts)) {
    return message.parts
      .map((part) => {
        if (typeof part?.text === 'string') return part.text;
        if (part?.inlineData) return '[Non-text attachment omitted]';
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }

  return '';
}

function extractOpenAiText(content) {
  if (typeof content === 'string') {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part?.type === 'text' && typeof part?.text === 'string') return part.text;
        if (typeof part?.text === 'string') return part.text;
        return '';
      })
      .filter(Boolean)
      .join('\n')
      .trim();
  }

  return '';
}

async function generateTextWithGemini(model, input) {
  let contents;

  if (typeof input === 'string') {
    contents = [{ role: 'user', parts: [{ text: input }] }];
  } else {
    const messages = normalizeMessages(input);
    contents = messages.map((message) => {
      if (message.parts) {
        return message;
      }

      return {
        role: message.role || 'user',
        parts: [{ text: flattenMessageToText(message) }],
      };
    });
  }

  const response = await model.generateContent({ contents });
  const text = response?.response?.text?.();

  if (!text) {
    const error = new Error('Gemini returned empty response');
    error.code = 'GEMINI_EMPTY_RESPONSE';
    throw error;
  }

  return text.trim();
}

async function generateTextWithOpenAI(openAiContext, input, options = {}) {
  const messages = [];

  if (options.system) {
    messages.push({ role: 'system', content: options.system });
  }

  for (const message of normalizeMessages(input)) {
    const role = message?.role === 'assistant' ? 'assistant' : 'user';
    const content = flattenMessageToText(message);
    if (content) {
      messages.push({ role, content });
    }
  }

  if (!messages.some((message) => message.role === 'user')) {
    throw new Error('No user message provided');
  }

  const completion = await openAiContext.client.chat.completions.create({
    model: openAiContext.model,
    messages,
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.3,
    max_tokens: typeof options.maxOutputTokens === 'number' ? options.maxOutputTokens : 2048,
  });

  const text = extractOpenAiText(completion?.choices?.[0]?.message?.content);
  if (!text) {
    const error = new Error('OpenAI returned empty response');
    error.code = 'OPENAI_EMPTY_RESPONSE';
    throw error;
  }

  return text;
}

async function generateText(input, options = {}) {
  const runtime = createModel(options);
  if (runtime.provider === 'openai') {
    return generateTextWithOpenAI(runtime, input, options);
  }
  return generateTextWithGemini(runtime.model, input, options);
}

async function generateJsonWithGemini(prompt, options = {}) {
  const model = createGeminiModel({
    ...options,
    responseMimeType: options.responseMimeType || 'application/json',
  });

  const response = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
  });
  const rawText = (response?.response?.text?.() || '').trim();

  if (!rawText) {
    throw new Error('Gemini returned an empty response');
  }

  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (cause) {
    const retryPrompt =
      `${prompt}\n\nReturn valid JSON only. Close all quotes, arrays, and objects.`;

    const retryResponse = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: retryPrompt }] }],
    });
    const retryRaw = (retryResponse?.response?.text?.() || '').trim();
    const retryCleaned = retryRaw
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    try {
      return JSON.parse(retryCleaned);
    } catch {
      const error = new Error('[generateJson] Failed to parse Gemini JSON response');
      error.cause = cause;
      error.raw = rawText;
      throw error;
    }
  }
}

async function generateJsonWithOpenAI(prompt, options = {}) {
  const openAiContext = createOpenAiClient(options);
  const messages = [];

  if (options.system) {
    messages.push({ role: 'system', content: options.system });
  }

  messages.push({ role: 'user', content: prompt });

  const completion = await openAiContext.client.chat.completions.create({
    model: openAiContext.model,
    messages,
    temperature: typeof options.temperature === 'number' ? options.temperature : 0,
    max_tokens: typeof options.maxOutputTokens === 'number' ? options.maxOutputTokens : 2048,
    response_format: { type: 'json_object' },
  });

  const rawText = extractOpenAiText(completion?.choices?.[0]?.message?.content);
  if (!rawText) {
    const error = new Error('OpenAI returned empty JSON response');
    error.code = 'OPENAI_EMPTY_RESPONSE';
    throw error;
  }

  return JSON.parse(rawText);
}

async function generateJson(prompt, options = {}) {
  if (!prompt || typeof prompt !== 'string') {
    throw new Error('Prompt must be a non-empty string');
  }

  const provider = resolveProvider(options);
  if (provider === 'openai') {
    return generateJsonWithOpenAI(prompt, options);
  }
  return generateJsonWithGemini(prompt, options);
}

async function generateRawJson(prompt, options = {}) {
  const payload = await generateJson(prompt, options);
  return JSON.stringify(payload);
}

module.exports = {
  buildGenerationConfig,
  resolveApiKey,
  resolveProvider,
  createModel,
  generateJson,
  generateText,
  generateRawJson,
};
