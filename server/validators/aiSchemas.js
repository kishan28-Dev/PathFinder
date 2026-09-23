const { z } = require('zod');

const QUESTION_TYPES = ['multiple-choice', 'code-output', 'debugging', 'conceptual', 'scenario', 'short-answer'];
const DIFFICULTIES = ['basic', 'intermediate', 'advanced'];

const assessmentQuestionSchema = z.object({
  questionId: z.string().min(1),
  skill: z.string().min(1),
  question: z.string().min(1),
  type: z.enum(QUESTION_TYPES),
  difficulty: z.enum(DIFFICULTIES),
  options: z.array(z.string()).default([]),
  correctAnswer: z.string().min(1),
  explanation: z.string().default(''),
  evaluationCriteria: z.string().default(''),
});

const assessmentResponseSchema = z.object({
  questions: z.array(assessmentQuestionSchema).min(1),
});

const subjectiveGradingResponseSchema = z.object({
  results: z.array(
    z.object({
      questionId: z.string(),
      score: z.number().min(0).max(100),
      isCorrect: z.boolean(),
      feedback: z.string().default(''),
    })
  ),
});

const evaluationSynthesisResponseSchema = z.object({
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  knowledgeGaps: z.array(z.string()).default([]),
  recommendedStartingPoint: z.string().default(''),
  confidence: z.number().min(0).max(1).default(0.7),
});

const projectSchema = z.object({
  title: z.string().min(1),
  description: z.string().default(''),
  skillsPracticed: z.array(z.string()).default([]),
  requirements: z.array(z.string()).default([]),
  bonusFeatures: z.array(z.string()).default([]),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  estimatedTime: z.string().default(''),
  expectedOutcome: z.string().default(''),
});

const roadmapPhaseSchema = z.object({
  title: z.string().min(1),
  description: z.string().default(''),
  estimatedDuration: z.string().default(''),
  skills: z.array(z.string()).default([]),
  topics: z.array(z.string()).default([]),
  practiceTasks: z.array(z.string()).default([]),
  project: projectSchema,
});

const roadmapResponseSchema = z.object({
  summary: z.string().default(''),
  startingLevel: z.string().default('Beginner'),
  estimatedDuration: z.string().default(''),
  phases: z.array(roadmapPhaseSchema).min(1),
});

const resourceRankingResponseSchema = z.object({
  bestResourceId: z.string().min(1),
  reason: z.string().default(''),
  alternativeResourceIds: z.array(z.string()).default([]),
});

const resourceGuidanceResponseSchema = z.object({
  guidance: z.string().min(1),
  suggestedSearchTerms: z.array(z.string()).max(6).default([]),
});

const careerRecommendationResponseSchema = z.object({
  topMatch: z.object({ careerSlug: z.string().min(1), reason: z.string().default('') }),
  otherMatches: z
    .array(z.object({ careerSlug: z.string().min(1), reason: z.string().default('') }))
    .default([]),
});

module.exports = {
  assessmentResponseSchema,
  subjectiveGradingResponseSchema,
  evaluationSynthesisResponseSchema,
  roadmapResponseSchema,
  resourceRankingResponseSchema,
  resourceGuidanceResponseSchema,
  careerRecommendationResponseSchema,
};
