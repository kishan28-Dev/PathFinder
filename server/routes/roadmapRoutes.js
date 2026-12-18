const express = require('express');
const { generateRoadmap, getRoadmap, reviewProject } = require('../controllers/roadmapController');
const { updateProgress } = require('../controllers/progressController');
const { validateBody } = require('../middleware/validate');
const { markItemSchema, projectReviewSchema } = require('../validators/progressValidators');
const { roadmapRateLimiter, heavyAiRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/generate', roadmapRateLimiter, generateRoadmap);
router.get('/', getRoadmap);
router.put('/progress', validateBody(markItemSchema), updateProgress);
router.post('/project-review', heavyAiRateLimiter, validateBody(projectReviewSchema), reviewProject);

module.exports = router;
