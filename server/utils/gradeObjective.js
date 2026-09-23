function normalize(value) {
  return String(value ?? '').trim().toLowerCase();
}

// Deterministically grades multiple-choice questions by exact (case-insensitive) string
// comparison against the stored correct answer. Never delegated to the AI, so these
// scores can never be "hallucinated."
function gradeObjectiveAnswers(questions, answersByQuestionId) {
  const results = [];
  for (const q of questions) {
    if (q.type !== 'multiple-choice') continue;
    const userAnswer = answersByQuestionId.get(q.questionId) ?? '';
    const isCorrect = normalize(userAnswer) === normalize(q.correctAnswer);
    results.push({
      questionId: q.questionId,
      skill: q.skill,
      userAnswer,
      isCorrect,
      score: isCorrect ? 100 : 0,
    });
  }
  return results;
}

module.exports = { gradeObjectiveAnswers };
