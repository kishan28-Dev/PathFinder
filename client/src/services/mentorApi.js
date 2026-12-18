import api, { streamPost } from './api';

export const sendMentorMessage = (message) => api.post('/mentor/chat', { message }).then((r) => r.data.data);
export const getMentorHistory = () => api.get('/mentor/history').then((r) => r.data.data);
export const clearMentorHistory = () => api.delete('/mentor/history').then((r) => r.data.data);

// Streaming: handlers = { onToken(text), onTool(label) }
function toEventHandler({ onToken = () => {}, onTool = () => {} } = {}) {
  return (event) => {
    if (event.type === 'token') onToken(event.text);
    if (event.type === 'tool') onTool(event.label);
  };
}

export const streamMentorMessage = (message, handlers) =>
  streamPost('/mentor/chat/stream', { message }, { onEvent: toEventHandler(handlers) });

export const startInterview = (handlers) =>
  streamPost('/mentor/interview/start', {}, { onEvent: toEventHandler(handlers) });

export const answerInterview = (sessionId, message, handlers) =>
  streamPost('/mentor/interview/answer', { sessionId, message }, { onEvent: toEventHandler(handlers) });

export const finishInterview = (sessionId) =>
  api.post('/mentor/interview/finish', { sessionId }).then((r) => r.data.data);
