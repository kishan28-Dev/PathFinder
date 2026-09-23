// Averages per-question scores (0-100) into one score per skill name.
function aggregateSkillScores(gradedAnswers) {
  const bySkill = new Map();
  for (const item of gradedAnswers) {
    const key = item.skill;
    if (!bySkill.has(key)) bySkill.set(key, []);
    bySkill.get(key).push(item.score);
  }

  const skillScores = [];
  for (const [skill, scores] of bySkill.entries()) {
    const avg = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    skillScores.push({ skill, score: Math.round(avg) });
  }
  return skillScores.sort((a, b) => b.score - a.score);
}

function computeOverallScore(gradedAnswers) {
  if (!gradedAnswers.length) return 0;
  const total = gradedAnswers.reduce((sum, a) => sum + a.score, 0);
  return Math.round(total / gradedAnswers.length);
}

module.exports = { aggregateSkillScores, computeOverallScore };
