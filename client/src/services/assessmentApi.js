import api from './api';

export const generateAssessment = (payload) =>
  api.post('/assessment/generate', payload).then((r) => r.data.data);
export const submitAssessment = (payload) => api.post('/assessment/submit', payload).then((r) => r.data.data);
export const getAssessmentHistory = () => api.get('/assessment/history').then((r) => r.data.data);
export const getAssessmentById = (id) => api.get(`/assessment/${id}`).then((r) => r.data.data);
export const getAssessmentResult = (id) => api.get(`/assessment/results/${id}`).then((r) => r.data.data);
export const getInProgressAssessment = () => api.get('/assessment/in-progress').then((r) => r.data.data);

// Adaptive mode
export const startAdaptiveAssessment = (payload) =>
  api.post('/assessment/adaptive/start', payload).then((r) => r.data.data);
export const answerAdaptiveQuestion = (payload) =>
  api.post('/assessment/adaptive/answer', payload).then((r) => r.data.data);
export const continueAdaptiveAssessment = (id) =>
  api.post(`/assessment/adaptive/${id}/continue`).then((r) => r.data.data);
