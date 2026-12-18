const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const { listResources } = require('../services/resourceService');
const { getRecommendationsForUser } = require('../services/recommendationService');

// GET /api/resources — browse the catalog. `q` does a meaning-based search.
// Query values are validated (and page size capped at 50) by resourceQuerySchema.
const getResources = asyncHandler(async (req, res) => {
  const { q, skill, type, level, isFree, page, limit } = req.validatedQuery;
  const result = await listResources({ q, skillSlug: skill, type, level, isFree, page, limit });
  sendSuccess(res, result);
});

// GET /api/resources/recommended — best free resources for the learner's current weakest
// skills. Cached per assessment result (see services/recommendationService.js).
const getRecommendedResources = asyncHandler(async (req, res) => {
  sendSuccess(res, await getRecommendationsForUser(req.userProfile));
});

module.exports = { getResources, getRecommendedResources };
