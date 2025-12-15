'use strict';

const { GoogleGenerativeAI } = require('@google/generative-ai');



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

function resolveApiKey() {
  const key = process.env.GEMINI_API_KEY2 || process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Gemini API key is not configured");
  return key;
}

function createModel(options = {}) {
  const genAI = new GoogleGenerativeAI(resolveApiKey());

  return genAI.getGenerativeModel({
    model: options.model || "gemini-2.5-flash",
    generationConfig: {
      temperature: options.temperature ?? 0,
      maxOutputTokens: options.maxOutputTokens ?? 4096,
    },
    ...(options.system
      ? { systemInstruction: options.system }
      : {}),
  });
}

function normalizeMessages(input) {
  // ถ้า caller ส่ง string มา ให้ wrap เป็น messages array
  if (typeof input === "string") {
    return [{ role: "user", content: input }];
  }
  // ถ้าเป็น array อยู่แล้วก็ใช้เลย
  if (Array.isArray(input)) return input;

  throw new Error("Messages must be array");
}

async function generateText(input, options = {}) {
  let contents;

  // 🔹 รองรับ string prompt
  if (typeof input === "string") {
    contents = [
      {
        role: "user",
        parts: [{ text: input }],
      },
    ];
  }
  // 🔹 รองรับ messages array
  else if (Array.isArray(input) && input.length) {
    contents = input.map((m) => {
      // ถ้าเป็น OpenAI-style → แปลงเป็น Gemini
      if (m.content) {
        return {
          role: m.role || "user",
          parts: [{ text: String(m.content) }],
        };
      }

      // ถ้าเป็น Gemini-style อยู่แล้ว
      if (m.parts) return m;

      throw new Error("Invalid message format");
    });
  } else {
    throw new Error("Messages must be array or string");
  }

  const model = createModel(options);

  const resp = await model.generateContent({ contents });
  const text = resp?.response?.text?.();

  if (!text) throw new Error("Gemini returned empty response");
  return text.trim();
}

/**
 * Create a GenerativeModel.
 * - Supports passing a system prompt via options.system or env GEMINI_SYSTEM_PROMPT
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
  // retry 1 time with stricter instruction
  const retryPrompt =
    prompt +
    "\n\nสำคัญ: ตอบ JSON ให้สมบูรณ์ ปิดวงเล็บ/ปิด quote ให้ครบ reason ห้ามเกิน 120 ตัวอักษร ห้ามขึ้นบรรทัดใหม่";

  const response2 = await model.generateContent({
    contents: [{ role: "user", parts: [{ text: retryPrompt }]}],
  });
  const raw2 = (response2?.response?.text?.() || "").trim();
  const cleaned2 = raw2.replace(/^```(?:json)?\s*/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(cleaned2);
  } catch {
    const err = new Error("[generateJson] Failed to parse Gemini JSON response");
    err.cause = cause;
    err.raw = rawText;
    throw err;
  }
}
}

async function generateRawJson(prompt, options = {}) {
  const model = createModel({
    ...options,
    responseMimeType: "application/json", // ✅ บังคับ JSON
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 2048,
      ...(options.generationConfig || {}),
    },
  });

  const req = { contents: [{ role: "user", parts: [{ text: prompt }]}] };
  const resp = await model.generateContent(req);
  const rawText = (resp?.response?.text?.() || "").trim();
  if (!rawText) throw new Error("Gemini returned empty response");
  return rawText;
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
  generateRawJson,
};
