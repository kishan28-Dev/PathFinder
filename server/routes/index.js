const express = require('express');
const { requireAuth, attachUserProfile } = require('../middleware/auth');
const { apiRateLimiter } = require('../middleware/rateLimiter');
const { attachRequestContext } = require('../utils/requestContext');

const authRoutes = require('./authRoutes');
const profileRoutes = require('./profileRoutes');
const careerRoutes = require('./careerRoutes');
const skillRoutes = require('./skillRoutes');
const assessmentRoutes = require('./assessmentRoutes');
const roadmapRoutes = require('./roadmapRoutes');
const resourceRoutes = require('./resourceRoutes');
const mentorRoutes = require('./mentorRoutes');
const progressRoutes = require('./progressRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.use(apiRateLimiter);

// Public: career/skill catalog browsing needs no session (landing page + "Explore Careers").
router.use('/careers', careerRoutes);
router.use('/skills', skillRoutes);

// Everything else requires a verified Clerk session. requireAuth checks the session;
// attachUserProfile loads (or lazily creates) the linked MongoDB UserProfile.
// attachRequestContext remembers the user for this request, so every AI call can be
// logged against the user who caused it (see the admin "AI Usage" page).
router.use(requireAuth, attachUserProfile, attachRequestContext);

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/assessment', assessmentRoutes);
router.use('/roadmap', roadmapRoutes);
router.use('/resources', resourceRoutes);
router.use('/mentor', mentorRoutes);
router.use('/progress', progressRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
