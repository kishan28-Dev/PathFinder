const ActivityLog = require('../models/ActivityLog');
const AssessmentResult = require('../models/AssessmentResult');
const Roadmap = require('../models/Roadmap');
const WeeklyReport = require('../models/WeeklyReport');
const groqService = require('./groqService');
const { resolveCareerContext } = require('./careerContextService');
const { dayKey } = require('../utils/streak');

// "YYYY-MM-DD" of the Monday of the current week, in the learner's timezone.
function currentWeekStart(timezone, now = new Date()) {
  const todayKey = dayKey(now, timezone);
  const [y, m, d] = todayKey.split('-').map(Number);
  const today = new Date(Date.UTC(y, m - 1, d));
  const weekday = (today.getUTCDay() + 6) % 7; // Monday = 0
  today.setUTCDate(today.getUTCDate() - weekday);
  return today.toISOString().slice(0, 10);
}

// Counts the last 7 days of activity. Pure numbers — the AI only writes the text.
function computeWeeklyStats(activities, timezone, results) {
  const count = (type) => activities.filter((a) => a.type === type).length;
  const activeDays = new Set(activities.map((a) => dayKey(new Date(a.createdAt), timezone))).size;

  // Score change = newest result this week vs the result before it.
  let scoreChange = null;
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  if (results.length >= 2 && new Date(results[0].createdAt).getTime() >= weekAgo) {
    scoreChange = results[0].overallScore - results[1].overallScore;
  }

  return {
    topicsCompleted: count('topic-completed'),
    resourcesCompleted: count('resource-completed'),
    projectsCompleted: count('project-completed'),
    assessmentsTaken: count('assessment-completed'),
    activeDays,
    scoreChange,
  };
}

/**
 * Returns this week's AI progress report. It is generated at most once per week per
 * learner and then read from MongoDB, so opening the Progress page does not cost an AI
 * call every time.
 */
async function getOrCreateWeeklyReport(profile) {
  const timezone = profile.timezone || 'UTC';
  const weekStart = currentWeekStart(timezone);

  const existing = await WeeklyReport.findOne({ user: profile._id, weekStart }).lean();
  if (existing) return existing;

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [activities, results, roadmap, careerContext] = await Promise.all([
    ActivityLog.find({ user: profile._id, createdAt: { $gte: since } }).lean(),
    AssessmentResult.find({ user: profile._id })
      .sort({ createdAt: -1 })
      .limit(2)
      .select('overallScore createdAt knowledgeGaps weaknesses')
      .lean(),
    Roadmap.findOne({ user: profile._id, isActive: true }).lean(),
    resolveCareerContext(profile),
  ]);

  const stats = computeWeeklyStats(activities, timezone, results);
  const currentPhase = roadmap?.phases.find((p) => p.status === 'current');
  const nextTopics = (currentPhase?.topics || [])
    .filter((t) => !t.completed)
    .slice(0, 3)
    .map((t) => t.title);
  const weakSkills = [
    ...new Set([...(results[0]?.knowledgeGaps || []), ...(results[0]?.weaknesses || [])]),
  ].slice(0, 3);

  const ai = await groqService.generateWeeklyReport({
    careerName: careerContext?.careerName,
    stats,
    currentPhase: currentPhase?.title,
    nextTopics,
    weakSkills,
  });

  try {
    const saved = await WeeklyReport.create({ user: profile._id, weekStart, stats, ...ai });
    return saved.toObject();
  } catch (err) {
    // Two tabs created it at the same moment: return the one that won.
    if (err.code === 11000) return WeeklyReport.findOne({ user: profile._id, weekStart }).lean();
    throw err;
  }
}

module.exports = { getOrCreateWeeklyReport, computeWeeklyStats, currentWeekStart };
