const STRONG_THRESHOLD = 75;
const IMPROVEMENT_THRESHOLD = 40;

function normalize(name) {
  return String(name || '').trim().toLowerCase();
}

/**
 * Deterministically compares a career's required/recommended skills against the
 * learner's assessed skill scores. This is intentionally NOT delegated to the AI:
 * the classification (strong/needs improvement/missing) is a factual comparison,
 * and keeping it rule-based means it can never be hallucinated or inconsistent.
 */
function computeSkillGap({ requiredSkills = [], recommendedSkills = [], skillScores = [] }) {
  const scoreByName = new Map(skillScores.map((s) => [normalize(s.skill), s.score]));

  const classify = (skillName) => {
    const score = scoreByName.get(normalize(skillName));
    if (score === undefined) return { status: 'missing', score: null };
    if (score >= STRONG_THRESHOLD) return { status: 'strong', score };
    if (score >= IMPROVEMENT_THRESHOLD) return { status: 'needs-improvement', score };
    return { status: 'missing', score };
  };

  const required = requiredSkills.map((name) => ({ skill: name, ...classify(name) }));
  const recommended = recommendedSkills
    .filter((name) => !requiredSkills.some((r) => normalize(r) === normalize(name)))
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

module.exports = { computeSkillGap };
