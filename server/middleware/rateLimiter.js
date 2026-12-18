const rateLimit = require('express-rate-limit');

function makeLimiter({ windowMs, max, message, perUser = true }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    // AI routes run after requireAuth, so we can limit per user instead of per IP
    // (many students on one college Wi-Fi share an IP).
    ...(perUser ? { keyGenerator: (req) => req.clerkUserId || req.ip } : {}),
    handler: (req, res) => {
      res.status(429).json({ success: false, message });
    },
  });
}

// General AI endpoints (assessment generate/submit, mentor chat, career recommendation...).
const aiRateLimiter = makeLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  message: 'You are sending too many AI requests. Please wait a few minutes and try again.',
});

// Adaptive assessment answers: one request per question, so it needs a higher limit.
const adaptiveRateLimiter = makeLimiter({
  windowMs: 10 * 60 * 1000,
  max: 60,
  message: 'Too many answers in a short time. Please wait a minute and try again.',
});

// Roadmap generation makes ~10+ AI calls inside one request, so it is limited much more.
const roadmapRateLimiter = makeLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'You can generate a new roadmap up to 5 times per hour. Please try again later.',
});

// Heavy AI jobs that read big inputs (resume PDF, GitHub repo).
const heavyAiRateLimiter = makeLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'You have used this feature many times in the last hour. Please try again later.',
});

const apiRateLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  perUser: false,
  message: 'Too many requests. Please slow down.',
});

module.exports = {
  aiRateLimiter,
  adaptiveRateLimiter,
  roadmapRateLimiter,
  heavyAiRateLimiter,
  apiRateLimiter,
};
