const Assessment = require('../models/Assessment');
const UserProfile = require('../models/UserProfile');
const AppError = require('../utils/AppError');
const groqService = require('./groqService');
const { resolveCareerContext } = require('./careerContextService');
const { gradeQuestions, finalizeAssessment, toClientQuestion } = require('./assessmentService');
const { findMatchingSkill } = require('../utils/skillNameMatch');

// Adaptive assessment: one question at a time.
//   - The answer is graded immediately and the learner sees feedback.
//   - Correct (score >= 70)  -> next question is one level HARDER.
//   - Wrong   (score <  40)  -> next question is one level EASIER.
//   - In between             -> same level.
//   - Skills are asked in rotation, so every required skill gets covered.
// The rules are in code (not decided by the AI), so they are predictable and testable.

const DIFFICULTY_LADDER = ['basic', 'intermediate', 'advanced'];
const DEFAULT_ADAPTIVE_COUNT = 10;

function startingDifficulty(selfLevel) {
  if (selfLevel === 'advanced' || selfLevel === 'expert') return 'intermediate';
  if (selfLevel === 'intermediate') return 'intermediate';
  return 'basic';
}

function nextDifficulty(currentDifficulty, lastScore) {
  const index = Math.max(0, DIFFICULTY_LADDER.indexOf(currentDifficulty));
  if (lastScore >= 70) return DIFFICULTY_LADDER[Math.min(index + 1, DIFFICULTY_LADDER.length - 1)];
  if (lastScore < 40) return DIFFICULTY_LADDER[Math.max(index - 1, 0)];
  return DIFFICULTY_LADDER[index];
}

function skillForIndex(skills, index) {
  return skills[index % skills.length];
}

// About half the questions are multiple-choice (cheap, graded in code), half written.
function preferMultipleChoice(index) {
  return index % 2 === 0;
}

function progressOf(assessment) {
  return { answered: assessment.gradedAnswers.length, total: assessment.targetCount };
}

async function startAdaptiveAssessment(
  profile,
  { type = 'initial', questionCount = DEFAULT_ADAPTIVE_COUNT }
) {
  const careerContext = await resolveCareerContext(profile);
  if (!careerContext) throw new AppError('Please choose a target career before starting an assessment.', 400);

  const populated = await UserProfile.findById(profile._id).populate('skills.skill', 'name');
  const userSkills = populated.skills
    .filter((s) => s.skill)
    .map((s) => ({ name: s.skill.name, level: s.level }));

  let skillsToCover = careerContext.requiredSkills.length
    ? careerContext.requiredSkills
    : userSkills.map((s) => s.name);
  if (!skillsToCover.length) skillsToCover = ['Programming fundamentals'];
  skillsToCover = skillsToCover.slice(0, questionCount);

  const firstSkill = skillsToCover[0];
  const selfLevel = findMatchingSkill(firstSkill, userSkills, (s) => s.name)?.level;
  const firstQuestion = await groqService.generateAdaptiveQuestion({
    careerName: careerContext.careerName,
    skill: firstSkill,
    difficulty: startingDifficulty(selfLevel),
    askedQuestions: [],
    preferMultipleChoice: preferMultipleChoice(0),
    index: 0,
  });

  const assessment = await Assessment.create({
    user: profile._id,
    careerName: careerContext.careerName,
    career: careerContext.careerId,
    type,
    mode: 'adaptive',
    targetCount: questionCount,
    skillsToCover,
    questions: [firstQuestion],
    gradedAnswers: [],
    status: 'in-progress',
  });

  return {
    assessmentId: assessment._id,
    careerName: assessment.careerName,
    type: assessment.type,
    mode: 'adaptive',
    currentQuestion: toClientQuestion(firstQuestion),
    progress: progressOf(assessment),
  };
}

async function answerAdaptiveQuestion(profile, { assessmentId, questionId, answer }) {
  const assessment = await Assessment.findOne({ _id: assessmentId, user: profile._id, mode: 'adaptive' });
  if (!assessment) throw new AppError('Assessment not found.', 404);
  if (assessment.status !== 'in-progress') throw new AppError('This assessment is already finished.', 400);

  const current = assessment.questions[assessment.questions.length - 1];
  if (!current || current.questionId !== questionId) {
    throw new AppError('This is not the current question. Please refresh the page.', 409);
  }

  const [graded] = await gradeQuestions({
    questions: [current],
    answersByQuestionId: new Map([[questionId, answer]]),
  });

  // Atomic: only add the grade if this question was not already answered (stops double clicks
  // and two open tabs from grading the same question twice).
  const updated = await Assessment.findOneAndUpdate(
    { _id: assessment._id, status: 'in-progress', 'gradedAnswers.questionId': { $ne: questionId } },
    { $push: { gradedAnswers: graded } },
    { new: true }
  );
  if (!updated) throw new AppError('This question was already answered.', 409);

  const feedback = {
    questionId,
    isCorrect: graded.isCorrect,
    score: graded.score,
    feedback: graded.feedback,
    correctAnswer: current.correctAnswer,
    explanation: current.explanation,
  };

  // Last question: lock the assessment and produce the full result.
  if (updated.gradedAnswers.length >= updated.targetCount) {
    const locked = await Assessment.findOneAndUpdate(
      { _id: updated._id, status: 'in-progress' },
      { status: 'submitted' },
      { new: true }
    );
    if (!locked) throw new AppError('This assessment has already been submitted.', 409);

    try {
      const result = await finalizeAssessment({
        profile,
        assessment: locked,
        gradedAnswers: locked.gradedAnswers.map((g) => g.toObject()),
      });
      return { done: true, feedback, result, progress: progressOf(locked) };
    } catch (err) {
      await Assessment.updateOne({ _id: locked._id, status: 'submitted' }, { status: 'in-progress' });
      throw err;
    }
  }

  // Otherwise generate the next question, harder or easier depending on this answer.
  try {
    const nextQuestion = await generateNextQuestion(updated);
    return {
      done: false,
      feedback,
      nextQuestion: toClientQuestion(nextQuestion),
      progress: progressOf(updated),
    };
  } catch (err) {
    // The answer is already saved. The client can call "continue" to retry making the
    // next question, so the learner never loses progress.
    console.warn('[adaptive] next question failed:', err.message);
    return { done: false, feedback, nextQuestion: null, needsRetry: true, progress: progressOf(updated) };
  }
}

async function generateNextQuestion(assessment) {
  const lastQuestion = assessment.questions[assessment.questions.length - 1];
  const lastGrade = assessment.gradedAnswers.find((g) => g.questionId === lastQuestion.questionId);
  const index = assessment.questions.length;

  const nextQuestion = await groqService.generateAdaptiveQuestion({
    careerName: assessment.careerName,
    skill: skillForIndex(assessment.skillsToCover, index),
    difficulty: nextDifficulty(lastQuestion.difficulty, lastGrade ? lastGrade.score : 50),
    askedQuestions: assessment.questions.map((q) => q.question),
    preferMultipleChoice: preferMultipleChoice(index),
    index,
  });

  // Only add it if nobody else added a question in the meantime.
  const saved = await Assessment.findOneAndUpdate(
    { _id: assessment._id, status: 'in-progress', questions: { $size: assessment.questions.length } },
    { $push: { questions: nextQuestion } },
    { new: true }
  );
  if (!saved) {
    const fresh = await Assessment.findById(assessment._id);
    return fresh.questions[fresh.questions.length - 1];
  }
  return nextQuestion;
}

/**
 * Resumes an adaptive assessment (after a page refresh, or after a failed AI call):
 *  - returns the current unanswered question, or
 *  - makes the next question if the last one is already answered, or
 *  - finishes the assessment if every question is answered.
 */
async function continueAdaptiveAssessment(profile, assessmentId) {
  const assessment = await Assessment.findOne({ _id: assessmentId, user: profile._id, mode: 'adaptive' });
  if (!assessment) throw new AppError('Assessment not found.', 404);
  if (assessment.status !== 'in-progress') throw new AppError('This assessment is already finished.', 400);

  const base = {
    assessmentId: assessment._id,
    careerName: assessment.careerName,
    type: assessment.type,
    mode: 'adaptive',
  };

  if (assessment.gradedAnswers.length >= assessment.targetCount) {
    const locked = await Assessment.findOneAndUpdate(
      { _id: assessment._id, status: 'in-progress' },
      { status: 'submitted' },
      { new: true }
    );
    if (!locked) throw new AppError('This assessment has already been submitted.', 409);
    try {
      const result = await finalizeAssessment({
        profile,
        assessment: locked,
        gradedAnswers: locked.gradedAnswers.map((g) => g.toObject()),
      });
      return { ...base, done: true, result, progress: progressOf(locked) };
    } catch (err) {
      await Assessment.updateOne({ _id: locked._id, status: 'submitted' }, { status: 'in-progress' });
      throw err;
    }
  }

  const last = assessment.questions[assessment.questions.length - 1];
  const lastAnswered = assessment.gradedAnswers.some((g) => g.questionId === last.questionId);
  const current = lastAnswered ? await generateNextQuestion(assessment) : last;

  return {
    ...base,
    done: false,
    currentQuestion: toClientQuestion(current),
    progress: progressOf(assessment),
  };
}

module.exports = {
  startAdaptiveAssessment,
  answerAdaptiveQuestion,
  continueAdaptiveAssessment,
  nextDifficulty,
  startingDifficulty,
  skillForIndex,
  DEFAULT_ADAPTIVE_COUNT,
};
