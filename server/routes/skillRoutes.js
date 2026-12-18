const express = require('express');
const { getSkills } = require('../controllers/skillController');
const { validateQuery } = require('../middleware/validate');
const { skillQuerySchema } = require('../validators/resourceValidators');

const router = express.Router();

router.get('/', validateQuery(skillQuerySchema), getSkills);

module.exports = router;
