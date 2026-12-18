const express = require('express');
const {
  chat,
  chatStream,
  getHistory,
  clearHistory,
  interviewStart,
  interviewAnswer,
  interviewFinish,
} = require('../controllers/mentorController');
const { validateBody } = require('../middleware/validate');
const {
  mentorChatSchema,
  interviewAnswerSchema,
  interviewFinishSchema,
} = require('../validators/mentorValidators');
const { aiRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/chat', aiRateLimiter, validateBody(mentorChatSchema), chat);
router.post('/chat/stream', aiRateLimiter, validateBody(mentorChatSchema), chatStream);
router.get('/history', getHistory);
router.delete('/history', clearHistory);

router.post('/interview/start', aiRateLimiter, interviewStart);
router.post('/interview/answer', aiRateLimiter, validateBody(interviewAnswerSchema), interviewAnswer);
router.post('/interview/finish', aiRateLimiter, validateBody(interviewFinishSchema), interviewFinish);

module.exports = router;
