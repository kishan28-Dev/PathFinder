const { v4: uuidv4 } = require('uuid');
const { callGroqJSON, callGroqText } = require('./groqClient');
const AppError = require('../utils/AppError');
const { computeSkillGap } = require('./skillGapService');

const { buildAssessmentPrompt } = require('../prompts/assessmentPrompts');
const { buildSubjectiveGradingPrompt, buildEvaluationSynthesisPrompt } = require('../prompts/evaluationPrompts');
const { buildRoadmapPrompt } = require('../prompts/roadmapPrompts');
const { buildResourceRankingPrompt } = require('../prompts/resourcePrompts');
const { buildResourceGuidancePrompt } = require('../prompts/resourceGuidancePrompts');
const { buildMentorSystemPrompt } = require('../prompts/mentorPrompts');
const { buildCareerRecommendationPrompt } = require('../prompts/careerRecommendationPrompts');

const {
  assessmentResponseSchema,
  subjectiveGradingResponseSchema,
  evaluationSynthesisResponseSchema,
  roadmapResponseSchema,
  resourceRankingResponseSchema,
  resourceGuidanceResponseSchema,
  careerRecommendationResponseSchema,
} = require('../validators/aiSchemas');

/**
 * Calls Groq for JSON and validates the result against a zod schema. If the model's
 * output doesn't match the schema, we retry the whole call once before failing safely
 * (never crashes the server, never saves malformed AI output).
 */
async function callAndValidate({ system, user, schema, temperature }) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await callGroqJSON({ system, user, temperature, maxRetries: 0 });
    const parsed = schema.safeParse(raw);
    if (parsed.success) return parsed.data;
    console.warn(`[groqService] schema validation failed on attempt ${attempt + 1}:`, parsed.error.issues[0]);
  }
  throw new AppError('The AI returned an unexpected response. Please try again.', 503);
}

async function generateAssessment({ careerName, requiredSkills, userSkills, questionCount }) {
  const { system, user } = buildAssessmentPrompt({ careerName, requiredSkills, userSkills, questionCount });
  const data = await callAndValidate({ system, user, schema: assessmentResponseSchema, temperature: 0.5 });

  // Ensure questionIds are unique regardless of what the model produced.
  data.questions = data.questions.map((q, idx) => ({ ...q, questionId: q.questionId || `q${idx + 1}-${uuidv4().slice(0, 8)}` }));
  return data.questions;
}

async function gradeSubjectiveAnswers(items) {
  if (!items.length) return [];
  const { system, user } = buildSubjectiveGradingPrompt({ items });
  const data = await callAndValidate({ system, user, schema: subjectiveGradingResponseSchema, temperature: 0.2 });
  return data.results;
}

async function synthesizeEvaluation({ careerName, skillScores, requiredSkills }) {
  const { system, user } = buildEvaluationSynthesisPrompt({ careerName, skillScores, requiredSkills });
  return callAndValidate({ system, user, schema: evaluationSynthesisResponseSchema, temperature: 0.4 });
}

// Deterministic by design — see skillGapService.js for rationale. Exposed here to
// match the documented service surface.
function generateSkillGap(params) {
  return computeSkillGap(params);
}

async function generateRoadmap(params) {
  const { system, user } = buildRoadmapPrompt(params);
  const data = await callAndValidate({ system, user, schema: roadmapResponseSchema, temperature: 0.5 });
  return data;
}

async function rankResources({ skillName, phaseContext, preferences, candidateResources }) {
  if (!candidateResources.length) return { bestResourceId: null, reason: '', alternativeResourceIds: [] };

  const { system, user } = buildResourceRankingPrompt({ skillName, phaseContext, preferences, candidateResources });
  const data = await callAndValidate({ system, user, schema: resourceRankingResponseSchema, temperature: 0.3 });

  const validIds = new Set(candidateResources.map((r) => r.id));
  const bestResourceId = validIds.has(data.bestResourceId) ? data.bestResourceId : candidateResources[0].id;
  const alternativeResourceIds = data.alternativeResourceIds.filter((id) => validIds.has(id) && id !== bestResourceId);

  return { bestResourceId, reason: data.reason, alternativeResourceIds };
}

// Fallback for when our verified resource catalog has no entry for a skill at all
// (common for custom, off-catalog careers). Returns search guidance, never a
// fabricated resource — see prompts/resourceGuidancePrompts.js for the guardrails.
async function generateResourceGuidance({ skillName, careerName, preferences }) {
  const { system, user } = buildResourceGuidancePrompt({ skillName, careerName, preferences });
  return callAndValidate({ system, user, schema: resourceGuidanceResponseSchema, temperature: 0.5 });
}

async function generateMentorResponse({ context, history, message }) {
  const system = buildMentorSystemPrompt(context);
  const messages = [...history.map((m) => ({ role: m.role, content: m.content })), { role: 'user', content: message }];
  return callGroqText({ system, messages, temperature: 0.6 });
}

async function generateCareerRecommendation(params) {
  const { system, user } = buildCareerRecommendationPrompt(params);
  const data = await callAndValidate({ system, user, schema: careerRecommendationResponseSchema, temperature: 0.5 });

  const validSlugs = new Set(params.availableCareers.map((c) => c.slug));
  if (!validSlugs.has(data.topMatch.careerSlug)) {
    data.topMatch.careerSlug = params.availableCareers[0].slug;
  }
  data.otherMatches = data.otherMatches.filter((m) => validSlugs.has(m.careerSlug) && m.careerSlug !== data.topMatch.careerSlug);

  return data;
}

module.exports = {
  generateAssessment,
  gradeSubjectiveAnswers,
  synthesizeEvaluation,
  generateSkillGap,
  generateRoadmap,
  rankResources,
  generateResourceGuidance,
  generateMentorResponse,
  generateCareerRecommendation,
};
