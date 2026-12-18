const groqService = require('./groqService');
const AssessmentResult = require('../models/AssessmentResult');
const Progress = require('../models/Progress');
const ActivityLog = require('../models/ActivityLog');
const { resolveCareerContext } = require('./careerContextService');
const { applyAssessedSkillsToProfile } = require('./skillLevelService');
const { gradeObjectiveAnswers } = require('../utils/gradeObjective');
const { aggregateSkillScores, computeOverallScore } = require('../utils/aggregateSkillScores');
const { touchStreak } = require('../utils/streak');

// Strips answer-revealing fields before sending questions to the client taking the quiz.
function toClientQuestion(q) {
  return {
    questionId: q.questionId,
    skill: q.skill,
    question: q.question,
    type: q.type,
    difficulty: q.difficulty,
    options: q.options,
  };
}

/**
 * Grades a list of questions:
 * 1. Multiple-choice answers are graded deterministically (never by the AI).
 * 2. Subjective answers (conceptual/scenario/short-answer/debugging/code-output) are
 *    graded by Groq against the question's evaluation criteria.
 * Returns one graded entry per question (with AI feedback for written answers).
 */
async function gradeQuestions({ questions, answersByQuestionId }) {
  const objectiveResults = gradeObjectiveAnswers(questions, answersByQuestionId).map((r) => ({
    ...r,
    feedback: r.isCorrect ? 'Correct.' : 'Not correct — see the right answer below.',
  }));

  const subjectiveQuestions = questions.filter((q) => q.type !== 'multiple-choice');
  const subjectiveItems = subjectiveQuestions.map((q) => ({
    questionId: q.questionId,
    skill: q.skill,
    question: q.question,
    evaluationCriteria: q.evaluationCriteria,
    referenceAnswer: q.correctAnswer,
    userAnswer: answersByQuestionId.get(q.questionId) || '',
  }));

  const subjectiveGraded = subjectiveItems.length
    ? await groqService.gradeSubjectiveAnswers(subjectiveItems)
    : [];
  const subjectiveById = new Map(subjectiveGraded.map((r) => [r.questionId, r]));

  const subjectiveResults = subjectiveQuestions.map((q) => {
    const graded = subjectiveById.get(q.questionId) || {
      score: 0,
      isCorrect: false,
      feedback: 'This answer could not be graded.',
    };
    return {
      questionId: q.questionId,
      skill: q.skill,
      userAnswer: answersByQuestionId.get(q.questionId) || '',
      isCorrect: graded.isCorrect,
      score: graded.score,
      feedback: graded.feedback,
    };
  });

  return [...objectiveResults, ...subjectiveResults];
}

// Kept for compatibility with the original API: grade + aggregate in one call.
async function evaluateSubmission({ questions, answersByQuestionId }) {
  const gradedAnswers = await gradeQuestions({ questions, answersByQuestionId });
  return {
    gradedAnswers,
    skillScores: aggregateSkillScores(gradedAnswers),
    overallScore: computeOverallScore(gradedAnswers),
  };
}

/**
 * Everything that happens after an assessment is graded (used by both the normal and
 * the adaptive assessment): AI interpretation, skill gap, saving the result with
 * per-question feedback, updating the profile's skill levels, streak, score history
 * and the activity log.
 */
async function finalizeAssessment({ profile, assessment, gradedAnswers }) {
  const skillScores = aggregateSkillScores(gradedAnswers);
  const overallScore = computeOverallScore(gradedAnswers);
  const gradedByQuestionId = new Map(gradedAnswers.map((a) => [a.questionId, a]));

  const careerContext = await resolveCareerContext(profile);
  const careerName = careerContext?.careerName || assessment.careerName;
  const requiredSkills = careerContext?.requiredSkills || [];
  const recommendedSkills = careerContext?.recommendedSkills || [];

  const synthesis = await groqService.synthesizeEvaluation({ careerName, skillScores, requiredSkills });
  const skillGap = groqService.generateSkillGap({ requiredSkills, recommendedSkills, skillScores });

  const review = assessment.questions.map((q) => {
    const graded = gradedByQuestionId.get(q.questionId);
    return {
      questionId: q.questionId,
      skill: q.skill,
      question: q.question,
      type: q.type,
      userAnswer: graded?.userAnswer || '',
      isCorrect: graded ? graded.isCorrect : null,
      score: graded?.score ?? 0,
      feedback: graded?.feedback || '',
      correctAnswer: q.correctAnswer,
      explanation: q.explanation || '',
    };
  });

  const result = await AssessmentResult.create({
    user: profile._id,
    assessment: assessment._id,
    mode: assessment.mode || 'standard',
    answers: review,
    overallScore,
    skillScores,
    strengths: synthesis.strengths,
    weaknesses: synthesis.weaknesses,
    knowledgeGaps: synthesis.knowledgeGaps,
    recommendedStartingPoint: synthesis.recommendedStartingPoint,
    confidence: synthesis.confidence,
  });

  assessment.status = 'evaluated';
  await assessment.save();

  await applyAssessedSkillsToProfile(profile, skillScores);
  touchStreak(profile.streak, profile.timezone);
  await profile.save();

  // Score history for the progress graph (this field existed but was never written).
  await Progress.findOneAndUpdate(
    { user: profile._id },
    { $push: { quizScores: { date: new Date(), overallScore, assessmentResult: result._id } } },
    { upsert: true }
  );

  await ActivityLog.create({
    user: profile._id,
    type: 'assessment-completed',
    detail: careerName,
    score: overallScore,
  });

  return {
    resultId: result._id,
    overallScore,
    skillScores,
    strengths: synthesis.strengths,
    weaknesses: synthesis.weaknesses,
    knowledgeGaps: synthesis.knowledgeGaps,
    recommendedStartingPoint: synthesis.recommendedStartingPoint,
    confidence: synthesis.confidence,
    skillGap,
    review,
  };
}

module.exports = { evaluateSubmission, gradeQuestions, finalizeAssessment, toClientQuestion };
