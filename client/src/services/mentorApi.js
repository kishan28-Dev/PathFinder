import api from './api';

export const sendMentorMessage = (message) => api.post('/mentor/chat', { message }).then((r) => r.data.data);
export const getMentorHistory = () => api.get('/mentor/history').then((r) => r.data.data);
export const clearMentorHistory = () => api.delete('/mentor/history').then((r) => r.data.data);

export const startInterview = () =>
  api.post('/mentor/interview/start', {}).then((r) => r.data.data);

export const answerInterview = (sessionId, message) =>
  api.post('/mentor/interview/answer', { sessionId, message }).then((r) => r.data.data);

export const finishInterview = (sessionId) =>
  api.post('/mentor/interview/finish', { sessionId }).then((r) => r.data.data);
