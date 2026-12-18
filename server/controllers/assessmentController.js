const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const Assessment = require('../models/Assessment');
const AssessmentResult = require('../models/AssessmentResult');
const UserProfile = require('../models/UserProfile');
const groqService = require('../services/groqService');
const { gradeQuestions, finalizeAssessment, toClientQuestion } = require('../services/assessmentService');
const adaptive = require('../services/adaptiveAssessmentService');
const { resolveCareerContext } = require('../services/careerContextService');

// An unfinished assessment older than this is not offered for "resume" any more.
const RESUME_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

const generateAssessment = asyncHandler(async (req, res) => {
  const { type, questionCount } = req.body;
  const profile = req.userProfile;

  const careerContext = await resolveCareerContext(profile);
  if (!careerContext) {
    return sendError(res, 400, 'Please choose a target career before starting an assessment.');
  }

  const populatedProfile = await UserProfile.findById(profile._id).populate('skills.skill', 'name');
  const userSkills = populatedProfile.skills
    .filter((s) => s.skill)
    .map((s) => ({ name: s.skill.name, level: s.level }));

  const questions = await groqService.generateAssessment({
    careerName: careerContext.careerName,
    requiredSkills: careerContext.requiredSkills,
    userSkills,
    questionCount,
  });

  const assessment = await Assessment.create({
    user: profile._id,
    careerName: careerContext.careerName,
    career: careerContext.careerId,
    type,
    mode: 'standard',
    questions,
    status: 'in-progress',
  });

  sendSuccess(
    res,
    {
      assessmentId: assessment._id,
      careerName: assessment.careerName,
      type: assessment.type,
      mode: 'standard',
      questions: assessment.questions.map(toClientQuestion),
    },
    201
  );
});

const submitAssessment = asyncHandler(async (req, res) => {
  const { assessmentId, answers } = req.body;
  const profile = req.userProfile;

  // Atomic lock: only ONE request can move the assessment from "in-progress" to
  // "submitted". A double click or a second tab gets a clear error instead of
  // creating a second result.
  const assessment = await Assessment.findOneAndUpdate(
    { _id: assessmentId, user: profile._id, mode: { $ne: 'adaptive' }, status: 'in-progress' },
    { status: 'submitted' },
    { new: true }
  );

  if (!assessment) {
    const existing = await Assessment.findOne({ _id: assessmentId, user: profile._id }).select('status mode');
    if (!existing) return sendError(res, 404, 'Assessment not found.');
    if (existing.mode === 'adaptive')
      return sendError(res, 400, 'Adaptive assessments are answered one question at a time.');
    return sendError(res, 409, 'This assessment has already been submitted.');
  }

  try {
    const answersByQuestionId = new Map(answers.map((a) => [a.questionId, a.answer]));
    const gradedAnswers = await gradeQuestions({ questions: assessment.questions, answersByQuestionId });
    const result = await finalizeAssessment({ profile, assessment, gradedAnswers });
    sendSuccess(res, result);
  } catch (err) {
    // Grading failed (e.g. AI down): unlock so the learner can submit again.
    await Assessment.updateOne({ _id: assessment._id, status: 'submitted' }, { status: 'in-progress' });
    throw err;
  }
});

// --- Adaptive assessment (one question at a time) ---

const startAdaptive = asyncHandler(async (req, res) => {
  const data = await adaptive.startAdaptiveAssessment(req.userProfile, req.body);
  sendSuccess(res, data, 201);
});

const answerAdaptive = asyncHandler(async (req, res) => {
  const data = await adaptive.answerAdaptiveQuestion(req.userProfile, req.body);
  sendSuccess(res, data);
});

const continueAdaptive = asyncHandler(async (req, res) => {
  const data = await adaptive.continueAdaptiveAssessment(req.userProfile, req.params.id);
  sendSuccess(res, data);
});

// GET /api/assessment/in-progress — lets the learner continue an unfinished assessment
// after a page refresh instead of losing it.
const getInProgress = asyncHandler(async (req, res) => {
  const assessment = await Assessment.findOne({
    user: req.userProfile._id,
    status: 'in-progress',
    createdAt: { $gt: new Date(Date.now() - RESUME_WINDOW_MS) },
  }).sort({ createdAt: -1 });

  if (!assessment) return sendSuccess(res, null);

  if (assessment.mode === 'adaptive') {
    return sendSuccess(res, {
      assessmentId: assessment._id,
      careerName: assessment.careerName,
      type: assessment.type,
      mode: 'adaptive',
      progress: { answered: assessment.gradedAnswers.length, total: assessment.targetCount },
      createdAt: assessment.createdAt,
    });
  }

  sendSuccess(res, {
    assessmentId: assessment._id,
    careerName: assessment.careerName,
    type: assessment.type,
    mode: 'standard',
    questions: assessment.questions.map(toClientQuestion),
    createdAt: assessment.createdAt,
  });
});

const getHistory = asyncHandler(async (req, res) => {
  const results = await AssessmentResult.find({ user: req.userProfile._id })
    .populate('assessment', 'careerName type mode createdAt')
    .sort({ createdAt: -1 })
    .select('-answers -recommendations');

  sendSuccess(res, results);
});

// GET /api/assessment/results/:id — one past result with the full per-question review.
const getResultById = asyncHandler(async (req, res) => {
  const result = await AssessmentResult.findOne({ _id: req.params.id, user: req.userProfile._id }).select(
    '-recommendations'
  );
  if (!result) return sendError(res, 404, 'Result not found.');
  sendSuccess(res, result);
});

const getAssessmentById = asyncHandler(async (req, res) => {
  const assessment = await Assessment.findOne({ _id: req.params.id, user: req.userProfile._id });
  if (!assessment) return sendError(res, 404, 'Assessment not found.');

  const includeAnswers = assessment.status === 'evaluated';
  sendSuccess(res, {
    assessmentId: assessment._id,
    careerName: assessment.careerName,
    type: assessment.type,
    mode: assessment.mode,
    status: assessment.status,
    questions: includeAnswers ? assessment.questions : assessment.questions.map(toClientQuestion),
  });
});

module.exports = {
  generateAssessment,
  submitAssessment,
  startAdaptive,
  answerAdaptive,
  continueAdaptive,
  getInProgress,
  getHistory,
  getResultById,
  getAssessmentById,
};
