const express = require('express');
const { requireAuth, attachUserProfile } = require('../middleware/auth');
const { apiRateLimiter } = require('../middleware/rateLimiter');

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
router.use(requireAuth, attachUserProfile);

router.use('/auth', authRoutes);
router.use('/profile', profileRoutes);
router.use('/assessment', assessmentRoutes);
router.use('/roadmap', roadmapRoutes);
router.use('/resources', resourceRoutes);
router.use('/mentor', mentorRoutes);
router.use('/progress', progressRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
