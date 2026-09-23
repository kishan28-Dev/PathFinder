const groqService = require('./groqService');
const { findCandidateResourcesForSkill, toCandidateSummary } = require('./resourceService');

function levelForSkill(skillName, gapDetails) {
  const match = gapDetails.find((d) => d.skill.toLowerCase() === skillName.toLowerCase());
  if (!match) return 'beginner';
  if (match.status === 'strong') return 'intermediate';
  if (match.status === 'needs-improvement') return 'beginner';
  return 'beginner';
}

/**
 * For a single phase, finds real candidate resources per skill (max 2 skills to keep
 * Groq calls bounded) and asks Groq to pick the best + alternatives from that real list.
 * Never lets the AI invent a resource that isn't already in MongoDB. When a skill has
 * no verified resource at all (common for custom/off-catalog careers), falls back to
 * AI search guidance instead of silently attaching nothing.
 */
async function attachResourcesToPhase(phase, { preferences, gapDetails, careerName }) {
  const attachedResourceIds = new Set();
  const resources = [];
  const resourceGuidance = [];

  const skillsToSource = (phase.skills || []).slice(0, 2);

  for (const skillName of skillsToSource) {
    const level = levelForSkill(skillName, gapDetails);
    const candidates = await findCandidateResourcesForSkill(skillName, {
      level,
      resourcePreference: preferences?.resourcePreference,
      limit: 8,
    });

    if (!candidates.length) {
      try {
        const g = await groqService.generateResourceGuidance({ skillName, careerName, preferences });
        resourceGuidance.push({ skill: skillName, guidance: g.guidance, suggestedSearchTerms: g.suggestedSearchTerms });
      } catch {
        // Best-effort only — an AI hiccup here shouldn't block roadmap generation.
      }
      continue;
    }

    const candidateSummaries = candidates.map(toCandidateSummary);
    const ranking = await groqService.rankResources({
      skillName,
      phaseContext: phase.description,
      preferences,
      candidateResources: candidateSummaries,
    });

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
  }

  return { resources, resourceGuidance };
}

/**
 * Generates a fully personalized roadmap: asks Groq for the phase/topic/project
 * structure (no resources), then attaches real, verified resources per phase from
 * MongoDB. Returns a plain object ready to be saved as a Roadmap document.
 */
async function buildPersonalizedRoadmap({ careerName, requiredSkills, recommendedSkills, typicalProjects, skillScores, strengths, weaknesses, knowledgeGaps, preferences, gapDetails }) {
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

  const phases = [];
  for (let i = 0; i < aiRoadmap.phases.length; i++) {
    const aiPhase = aiRoadmap.phases[i];
    const { resources, resourceGuidance } = await attachResourcesToPhase(aiPhase, {
      preferences,
      gapDetails: gapDetails || [],
      careerName,
    });

    phases.push({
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
    });
  }

  return {
    careerName,
    summary: aiRoadmap.summary,
    startingLevel: aiRoadmap.startingLevel,
    estimatedDuration: aiRoadmap.estimatedDuration,
    phases,
  };
}

module.exports = { buildPersonalizedRoadmap };
