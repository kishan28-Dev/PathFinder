const { findMatchingSkill, normalizeSkillName } = require('../utils/skillNameMatch');

const STRONG_THRESHOLD = 75;
const IMPROVEMENT_THRESHOLD = 40;

/**
 * Deterministically compares a career's required/recommended skills against the
 * learner's assessed skill scores. This is intentionally NOT delegated to the AI:
 * the classification (strong/needs improvement/missing) is a factual comparison,
 * and keeping it rule-based means it can never be hallucinated or inconsistent.
 *
 * Skill names are matched with the same tolerant matcher used everywhere else
 * (utils/skillNameMatch.js), so "Node" in a score still counts for "Node.js".
 */
function computeSkillGap({ requiredSkills = [], recommendedSkills = [], skillScores = [] }) {
  const classify = (skillName) => {
    const match = findMatchingSkill(skillName, skillScores, (s) => s.skill);
    const score = match?.score;
    if (score === undefined) return { status: 'missing', score: null };
    if (score >= STRONG_THRESHOLD) return { status: 'strong', score };
    if (score >= IMPROVEMENT_THRESHOLD) return { status: 'needs-improvement', score };
    return { status: 'missing', score };
  };

  const required = requiredSkills.map((name) => ({ skill: name, ...classify(name) }));
  const recommended = recommendedSkills
    .filter((name) => !requiredSkills.some((r) => normalizeSkillName(r) === normalizeSkillName(name)))
    .map((name) => ({ skill: name, ...classify(name) }));

  const all = [...required, ...recommended];

  return {
    strong: all.filter((s) => s.status === 'strong').map((s) => s.skill),
    needsImprovement: all.filter((s) => s.status === 'needs-improvement').map((s) => s.skill),
    missing: all.filter((s) => s.status === 'missing').map((s) => s.skill),
    details: all,
    requiredSkillsCount: required.length,
    remainingSkillsCount: required.filter((s) => s.status !== 'strong').length,
  };
}

module.exports = { computeSkillGap, STRONG_THRESHOLD, IMPROVEMENT_THRESHOLD };
