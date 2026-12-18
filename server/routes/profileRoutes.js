const express = require('express');
const { getProfile, updateProfile, resumeSkills } = require('../controllers/profileController');
const { validateBody } = require('../middleware/validate');
const { updateProfileSchema } = require('../validators/profileValidators');
const { handleResumeUpload } = require('../middleware/upload');
const { heavyAiRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.get('/', getProfile);
router.put('/', validateBody(updateProfileSchema), updateProfile);
router.post('/resume-skills', heavyAiRateLimiter, handleResumeUpload, resumeSkills);

module.exports = router;
