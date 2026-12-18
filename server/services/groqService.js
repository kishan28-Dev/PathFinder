const { v4: uuidv4 } = require('uuid');
const { callGroqJSON, callGroqText, writeAiLog } = require('./groqClient');
const AppError = require('../utils/AppError');
const { computeSkillGap } = require('./skillGapService');
const { makeCacheKey, getCached, setCached } = require('./aiCacheService');

const { buildAssessmentPrompt, buildAdaptiveQuestionPrompt } = require('../prompts/assessmentPrompts');
const {
  buildSubjectiveGradingPrompt,
  buildEvaluationSynthesisPrompt,
} = require('../prompts/evaluationPrompts');
const { buildRoadmapPrompt } = require('../prompts/roadmapPrompts');
const { buildResourceRankingPrompt } = require('../prompts/resourcePrompts');
const { buildResourceGuidancePrompt } = require('../prompts/resourceGuidancePrompts');
const {
  buildMentorSystemPrompt,
  buildInterviewSystemPrompt,
  buildInterviewReportPrompt,
  buildMemorySummaryPrompt,
} = require('../prompts/mentorPrompts');
const { buildCareerRecommendationPrompt } = require('../prompts/careerRecommendationPrompts');
const { buildResumeSkillsPrompt } = require('../prompts/resumePrompts');
const { buildProjectReviewPrompt } = require('../prompts/projectReviewPrompts');
const { buildWeeklyReportPrompt } = require('../prompts/weeklyReportPrompts');

const {
  assessmentResponseSchemaFor,
  singleQuestionResponseSchema,
  subjectiveGradingResponseSchema,
  evaluationSynthesisResponseSchema,
  roadmapResponseSchema,
  resourceRankingResponseSchema,
  resourceGuidanceResponseSchema,
  careerRecommendationResponseSchema,
  resumeSkillsResponseSchema,
  projectReviewResponseSchema,
  interviewReportResponseSchema,
  weeklyReportResponseSchema,
  memorySummaryResponseSchema,
} = require('../validators/aiSchemas');

const ONE_WEEK = 7 * 24 * 60 * 60;

/**
 * Calls Groq for JSON and validates the result against a zod schema. If the model's
 * output doesn't match the schema, we retry the whole call once before failing safely
 * (never crashes the server, never saves malformed AI output).
 *
 * If `cache` is given ({ input, ttlSeconds }), a previous answer for the exact same
 * input is returned straight from MongoDB instead of calling Groq again.
 */
async function callAndValidate({ feature, system, user, schema, temperature, cache }) {
  let cacheKey = null;
  if (cache) {
    cacheKey = makeCacheKey(feature, cache.input);
    const hit = await getCached(cacheKey);
    if (hit) {
      const parsedHit = schema.safeParse(hit);
      if (parsedHit.success) {
        await writeAiLog({ feature, ok: true, cached: true });
        return parsedHit.data;
      }
    }
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await callGroqJSON({ feature, system, user, temperature, maxRetries: 0 });
    const parsed = schema.safeParse(raw);
    if (parsed.success) {
      if (cacheKey) await setCached(cacheKey, parsed.data, cache.ttlSeconds, feature);
      return parsed.data;
    }
    console.warn(
      `[groqService] ${feature}: schema validation failed on attempt ${attempt + 1}:`,
      parsed.error.issues[0]
    );
  }
  throw new AppError('The AI returned an unexpected response. Please try again.', 503);
}

function newQuestionId(index) {
  return `q${index + 1}-${uuidv4().slice(0, 8)}`;
}

async function generateAssessment({ careerName, requiredSkills, userSkills, questionCount }) {
  const { system, user } = buildAssessmentPrompt({ careerName, requiredSkills, userSkills, questionCount });
  const data = await callAndValidate({
    feature: 'assessment-generate',
    system,
    user,
    schema: assessmentResponseSchemaFor(questionCount),
    temperature: 0.5,
  });

  // Exactly the requested number of questions, each with a server-made id that is
  // guaranteed unique (the model's own ids like "q1" can repeat).
  return data.questions.slice(0, questionCount).map((q, idx) => ({ ...q, questionId: newQuestionId(idx) }));
}

async function generateAdaptiveQuestion({
  careerName,
  skill,
  difficulty,
  askedQuestions,
  preferMultipleChoice,
  index,
}) {
  const { system, user } = buildAdaptiveQuestionPrompt({
    careerName,
    skill,
    difficulty,
    askedQuestions,
    preferMultipleChoice,
  });
  const data = await callAndValidate({
    feature: 'assessment-adaptive-question',
    system,
    user,
    schema: singleQuestionResponseSchema,
    temperature: 0.6,
  });
  // The server decides skill and difficulty, whatever the model wrote back.
  return { ...data.question, skill, difficulty, questionId: newQuestionId(index) };
}

async function gradeSubjectiveAnswers(items) {
  if (!items.length) return [];

  // Blank answers are always 0 — no need to pay for an AI call to find that out.
  const blank = items.filter((i) => !String(i.userAnswer || '').trim());
  const toGrade = items.filter((i) => String(i.userAnswer || '').trim());

  const results = blank.map((i) => ({
    questionId: i.questionId,
    score: 0,
    isCorrect: false,
    feedback: 'No answer was given.',
  }));
  if (!toGrade.length) return results;

  const { system, user } = buildSubjectiveGradingPrompt({ items: toGrade });
  const data = await callAndValidate({
    feature: 'assessment-grade',
    system,
    user,
    schema: subjectiveGradingResponseSchema,
    temperature: 0.2,
  });

  // Only accept results for questions we actually sent.
  const validIds = new Set(toGrade.map((i) => i.questionId));
  return [
    ...results,
    ...data.results
      .filter((r) => validIds.has(r.questionId))
      .map((r) => ({ ...r, isCorrect: r.score >= 60 })),
  ];
}

async function synthesizeEvaluation({ careerName, skillScores, requiredSkills }) {
  const { system, user } = buildEvaluationSynthesisPrompt({ careerName, skillScores, requiredSkills });
  return callAndValidate({
    feature: 'assessment-synthesis',
    system,
    user,
    schema: evaluationSynthesisResponseSchema,
    temperature: 0.4,
  });
}

// Deterministic by design — see skillGapService.js for rationale. Exposed here to
// match the documented service surface.
function generateSkillGap(params) {
  return computeSkillGap(params);
}

async function generateRoadmap(params) {
  const { system, user } = buildRoadmapPrompt(params);
  return callAndValidate({
    feature: 'roadmap-generate',
    system,
    user,
    schema: roadmapResponseSchema,
    temperature: 0.5,
  });
}

async function rankResources({ skillName, phaseContext, preferences, candidateResources }) {
  if (!candidateResources.length) return { bestResourceId: null, reason: '', alternativeResourceIds: [] };

  const { system, user } = buildResourceRankingPrompt({
    skillName,
    phaseContext,
    preferences,
    candidateResources,
  });
  const data = await callAndValidate({
    feature: 'resource-rank',
    system,
    user,
    schema: resourceRankingResponseSchema,
    temperature: 0.3,
    cache: {
      input: {
        skillName: String(skillName).toLowerCase(),
        phaseContext,
        hours: preferences?.hoursPerWeek,
        formats: preferences?.learningFormat,
        cost: preferences?.resourcePreference,
        ids: candidateResources.map((r) => r.id),
      },
      ttlSeconds: ONE_WEEK,
    },
  });

  const validIds = new Set(candidateResources.map((r) => r.id));
  const bestResourceId = validIds.has(data.bestResourceId) ? data.bestResourceId : candidateResources[0].id;
  const alternativeResourceIds = data.alternativeResourceIds.filter(
    (id) => validIds.has(id) && id !== bestResourceId
  );

  return { bestResourceId, reason: data.reason, alternativeResourceIds };
}

// Fallback for when our verified resource catalog has no entry for a skill at all
// (common for custom, off-catalog careers). Returns search guidance, never a
// fabricated resource — see prompts/resourceGuidancePrompts.js for the guardrails.
async function generateResourceGuidance({ skillName, careerName, preferences }) {
  const { system, user } = buildResourceGuidancePrompt({ skillName, careerName, preferences });
  return callAndValidate({
    feature: 'resource-guidance',
    system,
    user,
    schema: resourceGuidanceResponseSchema,
    temperature: 0.5,
    cache: {
      input: {
        skillName: String(skillName).toLowerCase(),
        careerName: String(careerName || '').toLowerCase(),
        cost: preferences?.resourcePreference,
        formats: preferences?.learningFormat,
      },
      ttlSeconds: ONE_WEEK,
    },
  });
}

// One non-streaming mentor or mock-interview reply.
async function generateMentorResponse({ context, history, message, mode = 'mentor' }) {
  const system =
    mode === 'interview' ? buildInterviewSystemPrompt(context) : buildMentorSystemPrompt(context);
  const messages = [
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ];
  return callGroqText({ feature: 'mentor-chat', system, messages, temperature: 0.6 });
}

async function generateCareerRecommendation(params) {
  const { system, user } = buildCareerRecommendationPrompt(params);
  const data = await callAndValidate({
    feature: 'career-recommend',
    system,
    user,
    schema: careerRecommendationResponseSchema,
    temperature: 0.5,
  });

  const validSlugs = new Set(params.availableCareers.map((c) => c.slug));
  if (!validSlugs.has(data.topMatch.careerSlug)) {
    data.topMatch.careerSlug = params.availableCareers[0].slug;
  }
  data.otherMatches = data.otherMatches.filter(
    (m) => validSlugs.has(m.careerSlug) && m.careerSlug !== data.topMatch.careerSlug
  );

  return data;
}

async function extractResumeSkills({ resumeText, catalogSkillNames }) {
  const { system, user } = buildResumeSkillsPrompt({ resumeText, catalogSkillNames });
  return callAndValidate({
    feature: 'resume-skills',
    system,
    user,
    schema: resumeSkillsResponseSchema,
    temperature: 0.2,
  });
}

async function reviewProject({ project, repo }) {
  const { system, user } = buildProjectReviewPrompt({ project, repo });
  return callAndValidate({
    feature: 'project-review',
    system,
    user,
    schema: projectReviewResponseSchema,
    temperature: 0.3,
  });
}

async function generateInterviewReport({ targetCareer, transcript }) {
  const { system, user } = buildInterviewReportPrompt({ targetCareer, transcript });
  return callAndValidate({
    feature: 'interview-report',
    system,
    user,
    schema: interviewReportResponseSchema,
    temperature: 0.3,
  });
}

async function generateWeeklyReport(params) {
  const { system, user } = buildWeeklyReportPrompt(params);
  return callAndValidate({
    feature: 'weekly-report',
    system,
    user,
    schema: weeklyReportResponseSchema,
    temperature: 0.6,
  });
}

async function summarizeMentorMemory({ previousSummary, messages }) {
  const { system, user } = buildMemorySummaryPrompt({ previousSummary, messages });
  const data = await callAndValidate({
    feature: 'mentor-memory',
    system,
    user,
    schema: memorySummaryResponseSchema,
    temperature: 0.3,
  });
  return data.summary;
}

module.exports = {
  generateAssessment,
  generateAdaptiveQuestion,
  gradeSubjectiveAnswers,
  synthesizeEvaluation,
  generateSkillGap,
  generateRoadmap,
  rankResources,
  generateResourceGuidance,
  generateMentorResponse,
  generateCareerRecommendation,
  extractResumeSkills,
  reviewProject,
  generateInterviewReport,
  generateWeeklyReport,
  summarizeMentorMemory,
};
