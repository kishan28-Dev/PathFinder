const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const Career = require('../models/Career');
const Skill = require('../models/Skill');
const Resource = require('../models/Resource');
const UserProfile = require('../models/UserProfile');
const AiLog = require('../models/AiLog');
const { embedResource, embedAllResources, clearCatalogCache } = require('../services/embeddingService');

// Generic CRUD helpers keep these admin endpoints thin and consistent. Full admin
// UI is out of scope for the MVP (see README known limitations) — this gives a
// complete, working backend surface for managing the catalog.
function makeCrudHandlers(Model, { populate, afterWrite } = {}) {
  const list = asyncHandler(async (req, res) => {
    let query = Model.find({});
    if (populate) query = query.populate(populate);
    sendSuccess(res, await query.sort({ createdAt: -1 }));
  });

  const create = asyncHandler(async (req, res) => {
    const doc = await Model.create(req.body);
    if (afterWrite) afterWrite(doc);
    sendSuccess(res, doc, 201);
  });

  const update = asyncHandler(async (req, res) => {
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!doc) return sendError(res, 404, 'Not found.');
    if (afterWrite) afterWrite(doc);
    sendSuccess(res, doc);
  });

  const remove = asyncHandler(async (req, res) => {
    const doc = await Model.findByIdAndDelete(req.params.id);
    if (!doc) return sendError(res, 404, 'Not found.');
    if (afterWrite) afterWrite(doc);
    sendSuccess(res, { deleted: true });
  });

  return { list, create, update, remove };
}

// After a resource is created/changed, compute its search embedding in the background
// (best-effort: if the model is not available, keyword search still works).
function refreshResourceEmbedding(doc) {
  clearCatalogCache();
  embedResource(doc._id).catch((err) => console.warn('[admin] embedding failed:', err.message));
}

const careers = makeCrudHandlers(Career, { populate: 'requiredSkills recommendedSkills' });
const skills = makeCrudHandlers(Skill);
const resources = makeCrudHandlers(Resource, { populate: 'skill', afterWrite: refreshResourceEmbedding });

// PUT /api/admin/users/:id/role — promote/demote a user. Admins are provisioned this
// way for the MVP rather than via a self-service UI, to avoid privilege-escalation risk.
const setUserRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!['user', 'admin'].includes(role)) return sendError(res, 400, 'role must be "user" or "admin".');
  if (String(req.params.id) === String(req.userProfile._id) && role !== 'admin') {
    return sendError(res, 400, 'You cannot remove your own admin role.');
  }

  const profile = await UserProfile.findByIdAndUpdate(req.params.id, { role }, { new: true });
  if (!profile) return sendError(res, 404, 'User not found.');
  sendSuccess(res, profile);
});

// POST /api/admin/resources/embed — (re)compute search embeddings for resources.
const embedResources = asyncHandler(async (req, res) => {
  const result = await embedAllResources({ force: req.body?.force === true });
  sendSuccess(res, result);
});

// GET /api/admin/ai-usage?days=7 — how the AI is being used: calls, failures, tokens,
// speed and cache hits per feature, plus the latest errors.
const aiUsage = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 30);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [byFeature, totals, recentErrors] = await Promise.all([
    AiLog.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: '$feature',
          calls: { $sum: 1 },
          failures: { $sum: { $cond: ['$ok', 0, 1] } },
          cacheHits: { $sum: { $cond: ['$cached', 1, 0] } },
          fallbackCalls: { $sum: { $cond: ['$usedFallback', 1, 0] } },
          promptTokens: { $sum: '$promptTokens' },
          completionTokens: { $sum: '$completionTokens' },
          avgLatencyMs: { $avg: { $cond: ['$cached', null, '$latencyMs'] } },
        },
      },
      { $sort: { calls: -1 } },
    ]),
    AiLog.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: null,
          calls: { $sum: 1 },
          failures: { $sum: { $cond: ['$ok', 0, 1] } },
          cacheHits: { $sum: { $cond: ['$cached', 1, 0] } },
          tokens: { $sum: { $add: ['$promptTokens', '$completionTokens'] } },
          users: { $addToSet: '$user' },
        },
      },
    ]),
    AiLog.find({ ok: false, createdAt: { $gte: since } })
      .sort({ createdAt: -1 })
      .limit(20)
      .select('feature model error createdAt')
      .lean(),
  ]);

  const t = totals[0] || { calls: 0, failures: 0, cacheHits: 0, tokens: 0, users: [] };
  sendSuccess(res, {
    days,
    totals: {
      calls: t.calls,
      failures: t.failures,
      cacheHits: t.cacheHits,
      tokens: t.tokens,
      activeUsers: t.users.filter(Boolean).length,
    },
    byFeature: byFeature.map((f) => ({
      ...f,
      feature: f._id,
      _id: undefined,
      avgLatencyMs: Math.round(f.avgLatencyMs || 0),
    })),
    recentErrors,
  });
});

module.exports = { careers, skills, resources, setUserRole, embedResources, aiUsage };
