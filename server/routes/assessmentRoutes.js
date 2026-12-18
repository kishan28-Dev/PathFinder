const express = require('express');
const {
  generateAssessment,
  submitAssessment,
  startAdaptive,
  answerAdaptive,
  continueAdaptive,
  getInProgress,
  getHistory,
  getResultById,
  getAssessmentById,
} = require('../controllers/assessmentController');
const { validateBody, validateObjectIdParam } = require('../middleware/validate');
const {
  generateAssessmentSchema,
  submitAssessmentSchema,
  startAdaptiveSchema,
  answerAdaptiveSchema,
} = require('../validators/assessmentValidators');
const { aiRateLimiter, adaptiveRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/generate', aiRateLimiter, validateBody(generateAssessmentSchema), generateAssessment);
router.post('/submit', aiRateLimiter, validateBody(submitAssessmentSchema), submitAssessment);

// Adaptive mode: one question at a time, difficulty changes with each answer.
router.post('/adaptive/start', aiRateLimiter, validateBody(startAdaptiveSchema), startAdaptive);
router.post('/adaptive/answer', adaptiveRateLimiter, validateBody(answerAdaptiveSchema), answerAdaptive);
router.post('/adaptive/:id/continue', aiRateLimiter, validateObjectIdParam('id'), continueAdaptive);

router.get('/in-progress', getInProgress);
router.get('/history', getHistory);
router.get('/results/:id', validateObjectIdParam('id'), getResultById);
router.get('/:id', validateObjectIdParam('id'), getAssessmentById);

module.exports = router;
