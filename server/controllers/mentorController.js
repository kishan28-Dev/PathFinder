const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const MentorMessage = require('../models/MentorMessage');
const mentorService = require('../services/mentorService');

// POST /api/mentor/chat
const chat = asyncHandler(async (req, res) => {
  const reply = await mentorService.runTurn({
    profile: req.userProfile,
    message: req.body.message,
    mode: 'mentor',
  });
  sendSuccess(res, { reply });
});

const getHistory = asyncHandler(async (req, res) => {
  // Latest 100 normal mentor messages, oldest first (interview sessions are separate).
  const messages = await mentorService.getRecentMessages(
    { user: req.userProfile._id, mode: { $ne: 'interview' } },
    100
  );
  sendSuccess(res, messages);
});

// DELETE /api/mentor/history — start the mentor chat fresh (also clears its memory).
const clearHistory = asyncHandler(async (req, res) => {
  const profile = req.userProfile;
  await MentorMessage.deleteMany({ user: profile._id, mode: { $ne: 'interview' } });
  profile.mentorMemory = { summary: '', summarizedUntil: null };
  await profile.save();
  sendSuccess(res, { cleared: true });
});

// --- Mock interview ---

// POST /api/mentor/interview/start
const interviewStart = asyncHandler(async (req, res) => {
  const result = await mentorService.startInterview(req.userProfile);
  sendSuccess(res, result);
});

// POST /api/mentor/interview/answer
const interviewAnswer = asyncHandler(async (req, res) => {
  const reply = await mentorService.runTurn({
    profile: req.userProfile,
    message: req.body.message,
    mode: 'interview',
    sessionId: req.body.sessionId,
  });
  sendSuccess(res, { reply, sessionId: req.body.sessionId });
});

// POST /api/mentor/interview/finish — AI score report for the whole interview.
const interviewFinish = asyncHandler(async (req, res) => {
  const report = await mentorService.finishInterview(req.userProfile, req.body.sessionId);
  sendSuccess(res, report);
});

module.exports = {
  chat,
  getHistory,
  clearHistory,
  interviewStart,
  interviewAnswer,
  interviewFinish,
};
