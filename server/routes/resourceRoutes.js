const express = require('express');
const { getResources, getRecommendedResources } = require('../controllers/resourceController');

const router = express.Router();

router.get('/recommended', getRecommendedResources);
router.get('/', getResources);

module.exports = router;
