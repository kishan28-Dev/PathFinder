const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');

const generateAssessmentSchema = z.object({
  type: z.enum(['initial', 'reassessment']).default('initial'),
  questionCount: z.number().int().min(6).max(20).default(12),
});

const submitAssessmentSchema = z.object({
  assessmentId: objectId,
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        answer: z.string().max(4000).default(''),
      })
    )
    .min(1)
    .max(30),
});

const startAdaptiveSchema = z.object({
  type: z.enum(['initial', 'reassessment']).default('initial'),
  questionCount: z.number().int().min(5).max(15).default(10),
});

const answerAdaptiveSchema = z.object({
  assessmentId: objectId,
  questionId: z.string().min(1).max(100),
  answer: z.string().max(4000).default(''),
});

module.exports = {
  generateAssessmentSchema,
  submitAssessmentSchema,
  startAdaptiveSchema,
  answerAdaptiveSchema,
};
