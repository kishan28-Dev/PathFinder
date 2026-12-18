const Groq = require('groq-sdk');
const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const AiLog = require('../models/AiLog');

let client = null;
function getClient() {
  if (!process.env.GROQ_API_KEY) {
    throw new AppError('AI service is not configured on the server.', 503);
  }
  if (!client) {
    client = new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 60 * 1000, maxRetries: 1 });
  }
  return client;
}

const MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

// Best-effort: an AI log write must never break the real request.
async function writeAiLog(entry) {
  if (mongoose.connection.readyState !== 1) return;
  try {
    await AiLog.create(entry);
  } catch (err) {
    console.warn('[groq] could not write AI log:', err.message);
  }
}

function usageOf(completionOrChunk) {
  const usage = completionOrChunk?.usage || completionOrChunk?.x_groq?.usage;
  return {
    promptTokens: usage?.prompt_tokens || 0,
    completionTokens: usage?.completion_tokens || 0,
  };
}

/**
 * One chat-completion call. Successes and failures are written to the AI usage log.
 */
async function createCompletion({ feature, messages, temperature, responseFormat }) {
  const groq = getClient();
  const started = Date.now();
  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      temperature,
      messages,
      ...(responseFormat ? { response_format: responseFormat } : {}),
    });
    await writeAiLog({
      feature,
      model: MODEL,
      ok: true,
      latencyMs: Date.now() - started,
      ...usageOf(completion),
    });
    return completion;
  } catch (err) {
    await writeAiLog({
      feature,
      model: MODEL,
      ok: false,
      latencyMs: Date.now() - started,
      error: String(err.message).slice(0, 300),
    });
    console.warn(`[groq] ${feature} failed on ${MODEL}: ${err.message}`);
    throw err;
  }
}

// Strips markdown code fences some models still wrap JSON in, even in json_object mode.
function stripCodeFences(text) {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1] : trimmed;
}

/**
 * Calls Groq chat completions and parses a strict JSON response.
 * Retries once on malformed JSON before giving up safely.
 */
async function callGroqJSON({ feature = 'unknown', system, user, temperature = 0.4, maxRetries = 1 }) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const completion = await createCompletion({
        feature,
        temperature,
        responseFormat: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      });

      const raw = completion.choices?.[0]?.message?.content;
      if (!raw) throw new Error('Empty response from AI provider');
      return JSON.parse(stripCodeFences(raw));
    } catch (err) {
      if (err instanceof AppError) throw err;
      console.warn(`[groq] JSON call attempt ${attempt + 1} failed: ${err.message}`);
    }
  }

  throw new AppError(
    'Our AI service is temporarily unavailable or returned an unexpected response. Please try again.',
    503
  );
}

/**
 * Calls Groq for a free-form text reply (non-streaming).
 */
async function callGroqText({ feature = 'unknown', system, messages, temperature = 0.5 }) {
  try {
    const completion = await createCompletion({
      feature,
      temperature,
      messages: [{ role: 'system', content: system }, ...messages],
    });
    const raw = completion.choices?.[0]?.message?.content;
    if (!raw) throw new Error('Empty response from AI provider');
    return raw.trim();
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Our AI mentor is temporarily unavailable. Please try again shortly.', 503);
  }
}

module.exports = {
  callGroqJSON,
  callGroqText,
  writeAiLog,
  MODEL,
};
