import api from './api';

export const getProfile = () => api.get('/profile').then((r) => r.data.data);
export const updateProfile = (payload) => api.put('/profile', payload).then((r) => r.data.data);
export const getMe = () => api.get('/auth/me').then((r) => r.data.data);

// Upload a resume PDF; returns { skills: [{ skill, name, level, evidence }] } suggestions.
export const extractResumeSkills = (file) => {
  const form = new FormData();
  form.append('resume', file);
  return api.post('/profile/resume-skills', form).then((r) => r.data.data);
};
