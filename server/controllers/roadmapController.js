const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const Roadmap = require('../models/Roadmap');
const Progress = require('../models/Progress');
const { syncProgressDoc } = require('../services/roadmapItemService');
const ActivityLog = require('../models/ActivityLog');
const AssessmentResult = require('../models/AssessmentResult');
const { resolveCareerContext } = require('../services/careerContextService');
const { buildPersonalizedRoadmap } = require('../services/roadmapService');
const { reviewPhaseProject } = require('../services/projectReviewService');
const groqService = require('../services/groqService');
const { touchStreak } = require('../utils/streak');

// POST /api/roadmap/generate — generates once per meaningful change (see spec section 49
// on avoiding unnecessary AI calls). Requires a completed assessment so the roadmap is
// grounded in real, verified skill data rather than guesses.
const generateRoadmap = asyncHandler(async (req, res) => {
  const profile = req.userProfile;

  const careerContext = await resolveCareerContext(profile);
  if (!careerContext) {
    return sendError(res, 400, 'Please choose a target career before generating a roadmap.');
  }

  const latestResult = await AssessmentResult.findOne({ user: profile._id }).sort({ createdAt: -1 });
  if (!latestResult) {
    return sendError(res, 400, 'Please complete an assessment before generating a roadmap.');
  }

  const skillGap = groqService.generateSkillGap({
    requiredSkills: careerContext.requiredSkills,
    recommendedSkills: careerContext.recommendedSkills,
    skillScores: latestResult.skillScores,
  });

  const roadmapData = await buildPersonalizedRoadmap({
    careerName: careerContext.careerName,
    requiredSkills: careerContext.requiredSkills,
    recommendedSkills: careerContext.recommendedSkills,
    typicalProjects: careerContext.typicalProjects,
    skillScores: latestResult.skillScores,
    strengths: latestResult.strengths,
    weaknesses: latestResult.weaknesses,
    knowledgeGaps: latestResult.knowledgeGaps,
    preferences: profile.preferences,
    gapDetails: skillGap.details,
  });

  // Create the new roadmap first, THEN deactivate the old one, so a failure in between
  // never leaves the learner with no active roadmap.
  const previousActive = await Roadmap.findOne({ user: profile._id, isActive: true });
  const roadmap = await Roadmap.create({
    user: profile._id,
    career: careerContext.careerId,
    ...roadmapData,
    sourceAssessmentResult: latestResult._id,
    version: previousActive ? previousActive.version + 1 : 1,
    isActive: true,
  });
  await Roadmap.updateMany(
    { user: profile._id, isActive: true, _id: { $ne: roadmap._id } },
    { isActive: false }
  );

  profile.currentRoadmap = roadmap._id;
  await profile.save();

  await Progress.findOneAndUpdate(
    { user: profile._id },
    {
      user: profile._id,
      roadmap: roadmap._id,
      overallProgress: 0,
      completedTopics: [],
      completedResources: [],
      completedProjects: [],
      currentPhaseIndex: 0,
    },
    { upsert: true, new: true }
  );

  const populated = await Roadmap.findById(roadmap._id).populate('phases.resources.resource');
  sendSuccess(res, populated, 201);
});

const getRoadmap = asyncHandler(async (req, res) => {
  const roadmap = await Roadmap.findOne({ user: req.userProfile._id, isActive: true }).populate(
    'phases.resources.resource'
  );
  sendSuccess(res, roadmap || null);
});

// POST /api/roadmap/project-review — AI reviews the learner's GitHub repo for a phase
// project. If it passes, the project is marked complete automatically.
const reviewProject = asyncHandler(async (req, res) => {
  const profile = req.userProfile;
  const { roadmap, review, newlyCompleted, currentPhaseIndex } = await reviewPhaseProject(profile, req.body);

  const progress = await syncProgressDoc(profile, roadmap, currentPhaseIndex);

  if (newlyCompleted) {
    touchStreak(profile.streak, profile.timezone);
    await profile.save();
    const phase = roadmap.phases.find((p) => p.order === req.body.phaseOrder);
    await ActivityLog.create({
      user: profile._id,
      type: 'project-completed',
      detail: phase?.project?.title || '',
    });
  }

  await roadmap.populate('phases.resources.resource');
  sendSuccess(res, { roadmap, progress, review });
});

module.exports = { generateRoadmap, getRoadmap, reviewProject };
