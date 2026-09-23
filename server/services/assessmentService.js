const groqService = require('./groqService');
const { gradeObjectiveAnswers } = require('../utils/gradeObjective');
const { aggregateSkillScores, computeOverallScore } = require('../utils/aggregateSkillScores');

/**
 * Full grading pipeline for a submitted assessment:
 * 1. Multiple-choice answers are graded deterministically (never by the AI).
 * 2. Subjective answers (conceptual/scenario/short-answer/debugging/code-output) are
 *    graded by Groq against the question's evaluation criteria.
 * 3. Scores are aggregated per skill and overall.
 */
async function evaluateSubmission({ questions, answersByQuestionId }) {
  const objectiveResults = gradeObjectiveAnswers(questions, answersByQuestionId);

  const subjectiveQuestions = questions.filter((q) => q.type !== 'multiple-choice');
  const subjectiveItems = subjectiveQuestions.map((q) => ({
    questionId: q.questionId,
    skill: q.skill,
    question: q.question,
    evaluationCriteria: q.evaluationCriteria,
    referenceAnswer: q.correctAnswer,
    userAnswer: answersByQuestionId.get(q.questionId) || '',
  }));

  const subjectiveGraded = subjectiveItems.length ? await groqService.gradeSubjectiveAnswers(subjectiveItems) : [];
  const subjectiveById = new Map(subjectiveGraded.map((r) => [r.questionId, r]));

  const subjectiveResults = subjectiveQuestions.map((q) => {
    const graded = subjectiveById.get(q.questionId) || { score: 0, isCorrect: false, feedback: '' };
    return {
      questionId: q.questionId,
      skill: q.skill,
      userAnswer: answersByQuestionId.get(q.questionId) || '',
      isCorrect: graded.isCorrect,
      score: graded.score,
      feedback: graded.feedback,
    };
  });

  const gradedAnswers = [...objectiveResults, ...subjectiveResults];
  const skillScores = aggregateSkillScores(gradedAnswers);
  const overallScore = computeOverallScore(gradedAnswers);

  return { gradedAnswers, skillScores, overallScore };
}

module.exports = { evaluateSubmission };
