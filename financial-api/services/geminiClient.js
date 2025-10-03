'use strict';

const { GoogleGenerativeAI } = require('@google/generative-ai');

function resolveApiKey() {
  const key = process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY2;
  if (!key) {
    const error = new Error('Gemini API key is not configured');
    error.code = 'GEMINI_MISSING_KEY';
    throw error;
  }
  return key;
}

function createModel(options = {}) {
  const apiKey = resolveApiKey();
  const genAI = new GoogleGenerativeAI(apiKey);
  const modelName = options.model
    || process.env.GEMINI_AUTOMATION_MODEL
    || process.env.GEMINI_MODEL
    || 'gemini-1.5-flash';

  const generationConfig = {
    responseMimeType: 'application/json',
    temperature: typeof options.temperature === 'number' ? options.temperature : 0.3,
    topP: typeof options.topP === 'number' ? options.topP : 0.9,
    topK: typeof options.topK === 'number' ? options.topK : 32,
    maxOutputTokens: typeof options.maxOutputTokens === 'number' ? options.maxOutputTokens : 2048,
    ...options.generationConfig,
  };

  return genAI.getGenerativeModel({
    model: modelName,
    generationConfig,
  });
}

async function generateJson(prompt, options = {}) {
  if (!prompt || typeof prompt !== 'string') {
    throw new Error('Prompt must be a non-empty string');
  }

  const model = createModel(options);
  const response = await model.generateContent([
    { role: 'user', parts: [{ text: prompt }] },
  ]);

  const rawText = (response?.response?.text() || '').trim();
  if (!rawText) {
    throw new Error('Gemini returned an empty response');
  }

  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    const err = new Error('Failed to parse Gemini JSON response');
    err.cause = error;
    throw err;
  }
}

module.exports = {
  resolveApiKey,
  createModel,
  generateJson,
};
