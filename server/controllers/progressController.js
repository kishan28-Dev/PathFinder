const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const Progress = require('../models/Progress');
const { setRoadmapItemCompletion } = require('../services/roadmapItemService');
const { getOrCreateWeeklyReport } = require('../services/weeklyReportService');

const getProgress = asyncHandler(async (req, res) => {
  const progress = await Progress.findOne({ user: req.userProfile._id }).populate(
    'roadmap',
    'careerName summary estimatedDuration startingLevel'
  );

  if (!progress) return sendSuccess(res, null);
  sendSuccess(res, progress);
});

// Toggles completion of a topic, resource, or project inside the learner's active
// roadmap, then recalculates phase statuses, overall progress, and the streak.
const updateProgress = asyncHandler(async (req, res) => {
  const { roadmap, progress } = await setRoadmapItemCompletion(req.userProfile, req.body);

  // The frontend renders full resource details (title, url, provider) from this
  // roadmap, so it must go back populated — not just the bare ObjectId refs.
  await roadmap.populate('phases.resources.resource');
  sendSuccess(res, { roadmap, progress });
});

// GET /api/progress/weekly-report — AI summary of the last 7 days (cached per week).
const getWeeklyReport = asyncHandler(async (req, res) => {
  sendSuccess(res, await getOrCreateWeeklyReport(req.userProfile));
});

module.exports = { getProgress, updateProgress, getWeeklyReport };
