const express = require('express');
const { getProgress, updateProgress, getWeeklyReport } = require('../controllers/progressController');
const { validateBody } = require('../middleware/validate');
const { markItemSchema } = require('../validators/progressValidators');
const { aiRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.get('/', getProgress);
router.put('/', validateBody(markItemSchema), updateProgress);
// Generated at most once per week (then cached), but rate-limited like other AI routes.
router.get('/weekly-report', aiRateLimiter, getWeeklyReport);

module.exports = router;
