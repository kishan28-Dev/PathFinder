const Groq = require('groq-sdk');
const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const AiLog = require('../models/AiLog');
const { getContext } = require('../utils/requestContext');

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
// Used automatically when the main model is down, rate-limited, or removed by Groq.
// Set GROQ_FALLBACK_MODEL to an empty string to switch the fallback off.
const FALLBACK_MODEL =
  process.env.GROQ_FALLBACK_MODEL === undefined ? 'llama-3.3-70b-versatile' : process.env.GROQ_FALLBACK_MODEL;

function modelsToTry() {
  return FALLBACK_MODEL && FALLBACK_MODEL !== MODEL ? [MODEL, FALLBACK_MODEL] : [MODEL];
}

// Should we try the fallback model after this error? Yes for network problems, rate
// limits, server errors and "model not found / decommissioned". No for things the
// other model cannot fix either, like a bad API key.
function shouldUseFallback(err) {
  const status = err?.status;
  if (!status) return true; // network error / timeout
  if (status === 401 || status === 403) return false;
  if (status === 404 || status === 408 || status === 409 || status === 429 || status >= 500) return true;
  if (status === 400 && /model/i.test(err?.message || '')) return true;
  return false;
}

// Best-effort: an AI log write must never break the real request.
async function writeAiLog(entry) {
  if (mongoose.connection.readyState !== 1) return;
  try {
    await AiLog.create({ user: getContext().userId || null, ...entry });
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
 * One chat-completion call with automatic fallback to the backup model.
 * Every attempt (success or failure) is written to the AI usage log.
 */
async function createCompletion({ feature, messages, temperature, responseFormat, tools }) {
  const groq = getClient();
  const models = modelsToTry();
  let lastErr;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const started = Date.now();
    try {
      const completion = await groq.chat.completions.create({
        model,
        temperature,
        messages,
        ...(responseFormat ? { response_format: responseFormat } : {}),
        ...(tools?.length ? { tools, tool_choice: 'auto' } : {}),
      });
      await writeAiLog({
        feature,
        model,
        ok: true,
        usedFallback: i > 0,
        latencyMs: Date.now() - started,
        ...usageOf(completion),
      });
      return completion;
    } catch (err) {
      lastErr = err;
      await writeAiLog({
        feature,
        model,
        ok: false,
        usedFallback: i > 0,
        latencyMs: Date.now() - started,
        error: String(err.message).slice(0, 300),
      });
      console.warn(`[groq] ${feature} failed on ${model}: ${err.message}`);
      if (!shouldUseFallback(err)) break;
    }
  }
  throw lastErr;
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

/**
 * Streams one chat completion. Text pieces are passed to `onToken` as they arrive.
 * If the model decides to call tools instead, the tool calls are collected and
 * returned (their arguments also arrive in pieces, so we join them here).
 *
 * Falls back to the backup model only if the main model fails BEFORE sending any
 * text (after that, switching models would produce a mixed-up answer).
 */
async function streamGroqChat({
  feature = 'unknown',
  messages,
  tools,
  temperature = 0.5,
  onToken = () => {},
}) {
  const groq = getClient();
  const models = modelsToTry();
  let lastErr;

  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    const started = Date.now();
    let content = '';
    let sentAnyText = false;
    let usage = { promptTokens: 0, completionTokens: 0 };
    const toolCallsByIndex = new Map();

    try {
      const stream = await groq.chat.completions.create({
        model,
        temperature,
        messages,
        stream: true,
        ...(tools?.length ? { tools, tool_choice: 'auto' } : {}),
      });

      for await (const chunk of stream) {
        const u = usageOf(chunk);
        if (u.promptTokens || u.completionTokens) usage = u;

        const delta = chunk.choices?.[0]?.delta;
        if (!delta) continue;

        if (delta.content) {
          content += delta.content;
          sentAnyText = true;
          onToken(delta.content);
        }

        for (const tc of delta.tool_calls || []) {
          const existing = toolCallsByIndex.get(tc.index) || { id: '', name: '', arguments: '' };
          if (tc.id) existing.id = tc.id;
          if (tc.function?.name) existing.name += tc.function.name;
          if (tc.function?.arguments) existing.arguments += tc.function.arguments;
          toolCallsByIndex.set(tc.index, existing);
        }
      }

      await writeAiLog({
        feature,
        model,
        ok: true,
        usedFallback: i > 0,
        latencyMs: Date.now() - started,
        ...usage,
      });
      return { content, toolCalls: [...toolCallsByIndex.values()] };
    } catch (err) {
      lastErr = err;
      await writeAiLog({
        feature,
        model,
        ok: false,
        usedFallback: i > 0,
        latencyMs: Date.now() - started,
        error: String(err.message).slice(0, 300),
      });
      console.warn(`[groq] stream ${feature} failed on ${model}: ${err.message}`);
      if (sentAnyText || !shouldUseFallback(err)) break;
    }
  }

  if (lastErr instanceof AppError) throw lastErr;
  throw new AppError('Our AI mentor is temporarily unavailable. Please try again shortly.', 503);
}

module.exports = {
  callGroqJSON,
  callGroqText,
  streamGroqChat,
  writeAiLog,
  MODEL,
  FALLBACK_MODEL,
  shouldUseFallback,
};
