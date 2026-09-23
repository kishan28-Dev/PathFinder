const express = require('express');
const { generateRoadmap, getRoadmap } = require('../controllers/roadmapController');
const { updateProgress } = require('../controllers/progressController');
const { validateBody } = require('../middleware/validate');
const { markItemSchema } = require('../validators/progressValidators');
const { aiRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post('/generate', aiRateLimiter, generateRoadmap);
router.get('/', getRoadmap);
router.put('/progress', validateBody(markItemSchema), updateProgress);

module.exports = router;
