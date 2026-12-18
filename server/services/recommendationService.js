const AssessmentResult = require('../models/AssessmentResult');
const { findCandidateResourcesForSkill, toCandidateSummary } = require('./resourceService');
const { resolveCareerContext } = require('./careerContextService');
const groqService = require('./groqService');
const { mapWithConcurrency } = require('../utils/concurrency');

/**
 * "Recommended resources" for the learner's weakest skills, based on their latest
 * assessment result.
 *
 * This used to run 4+ AI calls on EVERY dashboard load. Now it is computed once per
 * assessment result and saved on that result; later loads just read it from MongoDB.
 * A new assessment creates a new result, so recommendations refresh automatically.
 */
async function getRecommendationsForUser(profile) {
  const latestResult = await AssessmentResult.findOne({ user: profile._id }).sort({ createdAt: -1 });

  if (!latestResult) {
    return {
      message: 'Take your first assessment to get personalized resource recommendations.',
      items: [],
      guidance: [],
    };
  }

  if (!latestResult.recommendations?.generatedAt) {
    latestResult.recommendations = await computeRecommendations(profile, latestResult);
    await latestResult.save();
  }

  await latestResult.populate('recommendations.items.resource');
  const recs = latestResult.recommendations;

  return {
    // Drop items whose resource was deleted by an admin since they were cached.
    items: recs.items
      .filter((i) => i.resource)
      .map((i) => ({ skill: i.skill, resource: i.resource, reason: i.reason })),
    guidance: recs.guidance,
    message: recs.message || undefined,
    generatedAt: recs.generatedAt,
  };
}

async function computeRecommendations(profile, latestResult) {
  const focusSkills = [...new Set([...latestResult.knowledgeGaps, ...latestResult.weaknesses])].slice(0, 4);
  const careerContext = await resolveCareerContext(profile);

  const perSkill = await mapWithConcurrency(focusSkills, 3, async (skillName) => {
    const candidates = await findCandidateResourcesForSkill(skillName, {
      level: 'beginner',
      resourcePreference: profile.preferences?.resourcePreference,
      limit: 6,
    });

    if (!candidates.length) {
      // No verified resource exists for this skill. Fall back to AI search guidance
      // rather than showing nothing — never a fabricated resource card/URL.
      try {
        const g = await groqService.generateResourceGuidance({
          skillName,
          careerName: careerContext?.careerName,
          preferences: profile.preferences,
        });
        return {
          guidance: { skill: skillName, guidance: g.guidance, suggestedSearchTerms: g.suggestedSearchTerms },
        };
      } catch {
        return {};
      }
    }

    try {
      const ranking = await groqService.rankResources({
        skillName,
        phaseContext: `Focused practice for ${skillName}, a current skill gap.`,
        preferences: profile.preferences,
        candidateResources: candidates.map(toCandidateSummary),
      });
      const best = candidates.find((c) => String(c._id) === ranking.bestResourceId);
      return best ? { item: { skill: skillName, resource: best._id, reason: ranking.reason } } : {};
    } catch {
      return { item: { skill: skillName, resource: candidates[0]._id, reason: '' } };
    }
  });

  const items = perSkill.filter((r) => r.item).map((r) => r.item);
  const guidance = perSkill.filter((r) => r.guidance).map((r) => r.guidance);

  return {
    items,
    guidance,
    message:
      items.length === 0 && guidance.length === 0
        ? "We couldn't find or generate resource guidance for your current focus areas yet. Try generating or refreshing your roadmap."
        : '',
    generatedAt: new Date(),
  };
}

module.exports = { getRecommendationsForUser };
