const express = require('express');
const { chat, getHistory } = require('../controllers/mentorController');
const { validateBody } = require('../middleware/validate');
const { mentorChatSchema } = require('../validators/mentorValidators');
const { aiRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/chat', aiRateLimiter, validateBody(mentorChatSchema), chat);
router.get('/history', getHistory);

module.exports = router;
