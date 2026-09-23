const Groq = require('groq-sdk');
const AppError = require('../utils/AppError');

let client = null;
function getClient() {
  if (!process.env.GROQ_API_KEY) {
    throw new AppError('AI service is not configured on the server.', 503);
  }
  if (!client) {
    client = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return client;
}

const MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

// Strips markdown code fences some models still wrap JSON in, even in json_object mode.
function stripCodeFences(text) {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1] : trimmed;
}

/**
 * Calls Groq chat completions and parses a strict JSON response.
 * Retries once on transient failures or malformed JSON before giving up safely.
 */
async function callGroqJSON({ system, user, temperature = 0.4, maxRetries = 1 }) {
  const groq = getClient();
  let lastErr;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const completion = await groq.chat.completions.create({
        model: MODEL,
        temperature,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      });

      const raw = completion.choices?.[0]?.message?.content;
      if (!raw) throw new Error('Empty response from AI provider');

      return JSON.parse(stripCodeFences(raw));
    } catch (err) {
      lastErr = err;
      console.warn(`[groq] JSON call attempt ${attempt + 1} failed: ${err.message}`);
    }
  }

  throw new AppError(
    'Our AI service is temporarily unavailable or returned an unexpected response. Please try again.',
    503
  );
}

/**
 * Calls Groq chat completions for a free-form text reply (used by the mentor chat,
 * which should read like a conversation, not a JSON payload).
 */
async function callGroqText({ system, messages, temperature = 0.5 }) {
  const groq = getClient();
  try {
    const completion = await groq.chat.completions.create({
      model: MODEL,
      temperature,
      messages: [{ role: 'system', content: system }, ...messages],
    });
    const raw = completion.choices?.[0]?.message?.content;
    if (!raw) throw new Error('Empty response from AI provider');
    return raw.trim();
  } catch (err) {
    console.warn(`[groq] text call failed: ${err.message}`);
    throw new AppError('Our AI mentor is temporarily unavailable. Please try again shortly.', 503);
  }
}

module.exports = { callGroqJSON, callGroqText, MODEL };
