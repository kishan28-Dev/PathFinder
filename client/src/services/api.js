import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({ baseURL: API_URL });

async function getAuthToken() {
  try {
    return await window.Clerk?.session?.getToken();
  } catch {
    return null;
  }
}

// Clerk attaches a global `window.Clerk` instance once loaded; reading the session
// token this way lets every request carry auth without threading getToken() through
// every call site.
api.interceptors.request.use(async (config) => {
  const token = await getAuthToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Requests without a token proceed; the backend rejects them with 401 and the
  // caller's normal error handling takes over.
  return config;
});

// Normalizes any axios/network failure into a friendly, displayable message while
// preserving the status code for callers that need it (e.g. redirect on 401).
export function getErrorMessage(error) {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (error?.isStreamError) return error.message;
  if (!error?.response) return 'Cannot reach the server. Please check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

/**
 * POSTs to a streaming (Server-Sent Events) endpoint and calls onEvent(event) for every
 * event the server sends: { type: 'token' | 'tool' | 'done' | 'error', ... }.
 * Resolves with the final "done" event. axios cannot read a stream in the browser,
 * so this uses fetch directly.
 */
export async function streamPost(path, body, { onEvent = () => {}, signal } = {}) {
  const token = await getAuthToken();
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body || {}),
    signal,
  });

  // Errors before the stream starts (401, 400, 429) come back as normal JSON.
  if (!response.ok || !response.body) {
    let message = 'Something went wrong. Please try again.';
    try {
      message = (await response.json()).message || message;
    } catch {
      // not JSON
    }
    throw Object.assign(new Error(message), { isStreamError: true, status: response.status });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalEvent = null;

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // Events are separated by a blank line.
    let boundary;
    while ((boundary = buffer.indexOf('\n\n')) !== -1) {
      const rawEvent = buffer.slice(0, boundary);
      buffer = buffer.slice(boundary + 2);
      const dataLine = rawEvent.split('\n').find((l) => l.startsWith('data: '));
      if (!dataLine) continue;

      let event;
      try {
        event = JSON.parse(dataLine.slice(6));
      } catch {
        continue;
      }
      if (event.type === 'error') throw Object.assign(new Error(event.message), { isStreamError: true });
      if (event.type === 'done') finalEvent = event;
      onEvent(event);
    }
  }

  if (!finalEvent)
    throw Object.assign(new Error('The connection was interrupted. Please try again.'), {
      isStreamError: true,
    });
  return finalEvent;
}

export default api;
