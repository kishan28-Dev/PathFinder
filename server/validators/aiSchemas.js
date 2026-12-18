const { z } = require('zod');

const QUESTION_TYPES = [
  'multiple-choice',
  'code-output',
  'debugging',
  'conceptual',
  'scenario',
  'short-answer',
];
const DIFFICULTIES = ['basic', 'intermediate', 'advanced'];

const normalize = (v) =>
  String(v ?? '')
    .trim()
    .toLowerCase();

const assessmentQuestionSchema = z
  .object({
    // The model's own id is ignored — the server always assigns a unique id
    // (see groqService.generateAssessment), so this is optional.
    questionId: z.string().optional(),
    skill: z.string().min(1),
    question: z.string().min(1),
    type: z.enum(QUESTION_TYPES),
    difficulty: z.enum(DIFFICULTIES),
    options: z.array(z.string()).default([]),
    correctAnswer: z.string().min(1),
    explanation: z.string().default(''),
    evaluationCriteria: z.string().default(''),
  })
  // A multiple-choice question must have exactly 4 different options and the correct
  // answer must be one of them, otherwise nobody could ever answer it correctly.
  .refine(
    (q) => {
      if (q.type !== 'multiple-choice') return true;
      if (q.options.length !== 4) return false;
      const normalized = q.options.map(normalize);
      if (new Set(normalized).size !== 4) return false;
      return normalized.includes(normalize(q.correctAnswer));
    },
    { message: 'multiple-choice questions need 4 unique options and a correctAnswer that is one of them' }
  );

function assessmentResponseSchemaFor(questionCount) {
  return z.object({
    // The model sometimes returns one or two extra; we keep exactly questionCount.
    questions: z.array(assessmentQuestionSchema).min(questionCount),
  });
}

// Kept for backwards compatibility (any count of at least 1).
const assessmentResponseSchema = z.object({
  questions: z.array(assessmentQuestionSchema).min(1),
});

const singleQuestionResponseSchema = z.object({
  question: assessmentQuestionSchema,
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

const SKILL_LEVELS = ['beginner', 'elementary', 'intermediate', 'advanced', 'expert'];

const resumeSkillsResponseSchema = z.object({
  skills: z
    .array(
      z.object({
        skill: z.string().min(1), // must be one of the catalog names given in the prompt
        level: z.enum(SKILL_LEVELS),
        evidence: z.string().default(''),
      })
    )
    .default([]),
});

const projectReviewResponseSchema = z.object({
  score: z.number().min(0).max(100),
  summary: z.string().default(''),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  requirementsMet: z
    .array(z.object({ requirement: z.string().min(1), met: z.boolean(), note: z.string().default('') }))
    .default([]),
});

const interviewReportResponseSchema = z.object({
  score: z.number().min(0).max(100),
  summary: z.string().default(''),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
});

const weeklyReportResponseSchema = z.object({
  summary: z.string().min(1),
  wins: z.array(z.string()).default([]),
  focusNextWeek: z.array(z.string()).default([]),
  tip: z.string().default(''),
});

const memorySummaryResponseSchema = z.object({
  summary: z.string().min(1),
});

module.exports = {
  assessmentQuestionSchema,
  assessmentResponseSchema,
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
};
