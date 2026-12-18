const express = require('express');
const { getResources, getRecommendedResources } = require('../controllers/resourceController');
const { validateQuery } = require('../middleware/validate');
const { resourceQuerySchema } = require('../validators/resourceValidators');

const router = express.Router();

router.get('/recommended', getRecommendedResources);
router.get('/', validateQuery(resourceQuerySchema), getResources);

module.exports = router;
