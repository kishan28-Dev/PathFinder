const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');

const generateAssessmentSchema = z.object({
  type: z.enum(['initial', 'reassessment']).default('initial'),
  questionCount: z.number().min(6).max(20).default(12),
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
    .min(1),
});

module.exports = { generateAssessmentSchema, submitAssessmentSchema };
