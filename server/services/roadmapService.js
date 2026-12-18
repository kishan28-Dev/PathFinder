const groqService = require('./groqService');
const { findCandidateResourcesForSkill, toCandidateSummary } = require('./resourceService');
const { findMatchingSkill } = require('../utils/skillNameMatch');
const { mapWithConcurrency } = require('../utils/concurrency');

// How many AI calls may run at the same time while building a roadmap. Fully
// sequential was very slow (~12 calls one after another); fully parallel can hit
// Groq's requests-per-minute limit on the free tier.
const AI_CONCURRENCY = 4;

function levelForSkill(skillName, gapDetails) {
  const match = findMatchingSkill(skillName, gapDetails, (d) => d.skill);
  if (!match) return 'beginner';
  if (match.status === 'strong') return 'intermediate';
  return 'beginner';
}

/**
 * For ONE skill of a phase: finds real candidate resources and asks Groq to pick the
 * best + alternatives from that real list. Never lets the AI invent a resource that
 * isn't already in MongoDB. When a skill has no verified resource at all, falls back
 * to AI search guidance instead of silently attaching nothing.
 */
async function sourceSkill({ skillName, phase, preferences, gapDetails, careerName }) {
  const level = levelForSkill(skillName, gapDetails);
  const candidates = await findCandidateResourcesForSkill(skillName, {
    level,
    resourcePreference: preferences?.resourcePreference,
    limit: 8,
  });

  if (!candidates.length) {
    try {
      const g = await groqService.generateResourceGuidance({ skillName, careerName, preferences });
      return {
        guidance: { skill: skillName, guidance: g.guidance, suggestedSearchTerms: g.suggestedSearchTerms },
      };
    } catch {
      return {}; // Best-effort only — an AI hiccup here shouldn't block roadmap generation.
    }
  }

  try {
    const ranking = await groqService.rankResources({
      skillName,
      phaseContext: phase.description,
      preferences,
      candidateResources: candidates.map(toCandidateSummary),
    });
    return { ranking };
  } catch {
    // If ranking fails, still attach the top-rated verified resource.
    return { ranking: { bestResourceId: String(candidates[0]._id), reason: '', alternativeResourceIds: [] } };
  }
}

/**
 * Generates a fully personalized roadmap: asks Groq for the phase/topic/project
 * structure (no resources), then attaches real, verified resources per phase from
 * MongoDB. Resource lookups for all phases run in parallel (max AI_CONCURRENCY at a
 * time), which makes generation several times faster than doing them one by one.
 */
async function buildPersonalizedRoadmap({
  careerName,
  requiredSkills,
  recommendedSkills,
  typicalProjects,
  skillScores,
  strengths,
  weaknesses,
  knowledgeGaps,
  preferences,
  gapDetails,
}) {
  const aiRoadmap = await groqService.generateRoadmap({
    careerName,
    requiredSkills,
    recommendedSkills,
    typicalProjects,
    skillScores,
    strengths,
    weaknesses,
    knowledgeGaps,
    preferences,
  });

  // One job per (phase, skill) — max 2 skills per phase to keep AI calls bounded.
  const jobs = [];
  aiRoadmap.phases.forEach((phase, phaseIndex) => {
    (phase.skills || []).slice(0, 2).forEach((skillName) => jobs.push({ phaseIndex, phase, skillName }));
  });

  const jobResults = await mapWithConcurrency(jobs, AI_CONCURRENCY, (job) =>
    sourceSkill({ ...job, preferences, gapDetails: gapDetails || [], careerName })
  );

  const phases = aiRoadmap.phases.map((aiPhase, i) => {
    const attachedResourceIds = new Set();
    const resources = [];
    const resourceGuidance = [];

    jobs.forEach((job, jobIndex) => {
      if (job.phaseIndex !== i) return;
      const { ranking, guidance } = jobResults[jobIndex] || {};
      if (guidance) resourceGuidance.push(guidance);
      if (!ranking) return;

      if (ranking.bestResourceId && !attachedResourceIds.has(ranking.bestResourceId)) {
        attachedResourceIds.add(ranking.bestResourceId);
        resources.push({ resource: ranking.bestResourceId, isBest: true, reason: ranking.reason });
      }
      for (const altId of ranking.alternativeResourceIds) {
        if (!attachedResourceIds.has(altId)) {
          attachedResourceIds.add(altId);
          resources.push({ resource: altId, isBest: false, reason: '' });
        }
      }
    });

    return {
      order: i + 1,
      title: aiPhase.title,
      description: aiPhase.description,
      estimatedDuration: aiPhase.estimatedDuration,
      skills: aiPhase.skills,
      topics: aiPhase.topics.map((title) => ({ title, completed: false })),
      resources,
      resourceGuidance,
      practiceTasks: aiPhase.practiceTasks,
      project: { ...aiPhase.project, completed: false },
      status: i === 0 ? 'current' : 'upcoming',
    };
  });

  return {
    careerName,
    summary: aiRoadmap.summary,
    startingLevel: aiRoadmap.startingLevel,
    estimatedDuration: aiRoadmap.estimatedDuration,
    phases,
  };
}

module.exports = { buildPersonalizedRoadmap, levelForSkill };
