const express = require('express');
const { getProfile, updateProfile } = require('../controllers/profileController');
const { validateBody } = require('../middleware/validate');
const { updateProfileSchema } = require('../validators/profileValidators');

const router = express.Router();

router.get('/', getProfile);
router.put('/', validateBody(updateProfileSchema), updateProfile);

module.exports = router;
