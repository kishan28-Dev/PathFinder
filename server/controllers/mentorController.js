const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const MentorMessage = require('../models/MentorMessage');
const mentorService = require('../services/mentorService');

// Opens a Server-Sent Events stream. Each event is one JSON line:
//   { type: 'token', text }      -> a piece of the reply
//   { type: 'tool', label }      -> the mentor is using a tool ("Checking your roadmap")
//   { type: 'done', reply, ... } -> finished
//   { type: 'error', message }   -> something failed
function openEventStream(res) {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // stops nginx/Render proxies from buffering the stream
  res.flushHeaders();
  return (event) => {
    if (!res.writableEnded) res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
}

// Runs `work(send)` inside an event stream and always ends the stream properly.
async function streamResponse(res, work) {
  const send = openEventStream(res);
  try {
    const finalData = await work(send);
    send({ type: 'done', ...finalData });
  } catch (err) {
    console.error('[mentor] stream error:', err.message);
    send({
      type: 'error',
      message: err.isOperational ? err.message : 'Something went wrong. Please try again.',
    });
  } finally {
    res.end();
  }
}

// POST /api/mentor/chat — non-streaming (kept for compatibility).
const chat = asyncHandler(async (req, res) => {
  const reply = await mentorService.runTurn({
    profile: req.userProfile,
    message: req.body.message,
    mode: 'mentor',
  });
  sendSuccess(res, { reply });
});

// POST /api/mentor/chat/stream — the reply appears word by word in the UI.
const chatStream = async (req, res) => {
  await streamResponse(res, async (send) => {
    const reply = await mentorService.runTurn({
      profile: req.userProfile,
      message: req.body.message,
      mode: 'mentor',
      onToken: (text) => send({ type: 'token', text }),
      onToolCall: (label) => send({ type: 'tool', label }),
    });
    return { reply };
  });
};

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

// POST /api/mentor/interview/start — streams the first interview question.
const interviewStart = async (req, res) => {
  await streamResponse(res, async (send) => {
    const { sessionId, reply } = await mentorService.startInterview(req.userProfile, {
      onToken: (text) => send({ type: 'token', text }),
    });
    return { sessionId, reply };
  });
};

// POST /api/mentor/interview/answer — the candidate's answer; streams feedback + next question.
const interviewAnswer = async (req, res) => {
  await streamResponse(res, async (send) => {
    const reply = await mentorService.runTurn({
      profile: req.userProfile,
      message: req.body.message,
      mode: 'interview',
      sessionId: req.body.sessionId,
      onToken: (text) => send({ type: 'token', text }),
    });
    return { reply, sessionId: req.body.sessionId };
  });
};

// POST /api/mentor/interview/finish — AI score report for the whole interview.
const interviewFinish = asyncHandler(async (req, res) => {
  const report = await mentorService.finishInterview(req.userProfile, req.body.sessionId);
  sendSuccess(res, report);
});

module.exports = {
  chat,
  chatStream,
  getHistory,
  clearHistory,
  interviewStart,
  interviewAnswer,
  interviewFinish,
};
