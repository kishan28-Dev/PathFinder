const { findSkillByName } = require('./resourceService');

function scoreToLevel(score) {
  if (score >= 85) return 'expert';
  if (score >= 70) return 'advanced';
  if (score >= 50) return 'intermediate';
  if (score >= 30) return 'elementary';
  return 'beginner';
}

// Writes assessed skill scores back onto the user's profile so future assessments,
// the dashboard, and the roadmap generator all see the learner's real, verified level
// instead of only their original self-report. Uses the same tolerant name matching
// as the rest of the app (findSkillByName), so "Node" updates the "Node.js" skill.
async function applyAssessedSkillsToProfile(profile, skillScores) {
  for (const { skill: skillName, score } of skillScores) {
    const skillDoc = await findSkillByName(skillName);
    if (!skillDoc) continue;

    const level = scoreToLevel(score);
    const existingIndex = profile.skills.findIndex((s) => String(s.skill) === String(skillDoc._id));

    if (existingIndex >= 0) {
      profile.skills[existingIndex].level = level;
      profile.skills[existingIndex].source = 'assessed';
    } else {
      profile.skills.push({ skill: skillDoc._id, level, source: 'assessed' });
    }
  }
}

module.exports = { applyAssessedSkillsToProfile, scoreToLevel };
