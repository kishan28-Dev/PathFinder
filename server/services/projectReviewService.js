const Roadmap = require('../models/Roadmap');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const groqService = require('./groqService');
const progressService = require('./progressService');
const { fetchRepoSnapshot } = require('./githubService');

const PASS_SCORE = 60;

/**
 * AI review of a learner's project. Reads their public GitHub repo, asks the AI to
 * check it against the phase project's requirements, saves the review on the roadmap,
 * and marks the project complete when it passes (score >= 60). This turns "I ticked
 * the box" into "I showed working code".
 */
async function reviewPhaseProject(profile, { phaseOrder, repoUrl }) {
  const roadmap = await Roadmap.findOne({ user: profile._id, isActive: true });
  if (!roadmap) throw new AppError('No active roadmap found. Generate a roadmap first.', 404);

  const phase = roadmap.phases.find((p) => p.order === phaseOrder);
  if (!phase || !phase.project) throw new AppError('That phase project could not be found.', 404);

  const repo = await fetchRepoSnapshot(repoUrl);
  const ai = await groqService.reviewProject({ project: phase.project, repo });

  const passed = ai.score >= PASS_SCORE;
  phase.project.review = {
    repoUrl,
    score: Math.round(ai.score),
    passed,
    summary: ai.summary,
    strengths: ai.strengths.slice(0, 5),
    improvements: ai.improvements.slice(0, 6),
    requirementsMet: ai.requirementsMet.slice(0, 15),
    reviewedAt: new Date(),
  };
  const wasCompleted = phase.project.completed;
  if (passed) phase.project.completed = true;

  const currentPhaseIndex = progressService.recomputePhaseStatuses(roadmap);
  await roadmap.save();

  await ActivityLog.create({
    user: profile._id,
    type: 'project-reviewed',
    detail: phase.project.title,
    score: Math.round(ai.score),
  });

  return {
    roadmap,
    review: phase.project.review,
    newlyCompleted: passed && !wasCompleted,
    currentPhaseIndex,
  };
}

module.exports = { reviewPhaseProject, PASS_SCORE };
