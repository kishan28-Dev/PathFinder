const { z } = require('zod');

const mentorChatSchema = z.object({
  message: z.string().trim().min(1).max(2000),
});

const sessionId = z.string().uuid('must be a valid interview session id');

const interviewAnswerSchema = z.object({
  sessionId,
  message: z.string().trim().min(1).max(3000),
});

const interviewFinishSchema = z.object({ sessionId });

module.exports = { mentorChatSchema, interviewAnswerSchema, interviewFinishSchema };
