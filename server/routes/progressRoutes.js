const express = require('express');
const { getProgress, updateProgress } = require('../controllers/progressController');
const { validateBody } = require('../middleware/validate');
const { markItemSchema } = require('../validators/progressValidators');

const router = express.Router();

router.get('/', getProgress);
router.put('/', validateBody(markItemSchema), updateProgress);

module.exports = router;
