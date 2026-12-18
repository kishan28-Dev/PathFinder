const { z } = require('zod');
const { isValidTimezone } = require('../utils/streak');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');

const aboutYouSchema = z.object({
  educationLevel: z
    .enum(['high-school', 'undergraduate', 'graduate', 'postgraduate', 'self-taught', 'other'])
    .optional(),
  currentRole: z.string().max(120).optional(),
  experienceLevel: z.enum(['none', 'student', 'early-career', 'mid-career', 'senior']).optional(),
  learningGoal: z.enum(['switch-career', 'first-job', 'upskill', 'promotion', 'curiosity']).optional(),
});

const skillEntrySchema = z.object({
  skill: objectId,
  level: z.enum(['beginner', 'elementary', 'intermediate', 'advanced', 'expert']),
});

const preferencesSchema = z.object({
  hoursPerWeek: z.number().min(1).max(80).optional(),
  learningFormat: z
    .array(z.enum(['video', 'documentation', 'interactive', 'projects', 'combination']))
    .optional(),
  resourcePreference: z.enum(['only-free', 'mostly-free', 'any']).optional(),
});

const updateProfileSchema = z.object({
  aboutYou: aboutYouSchema.optional(),
  targetCareer: objectId.nullable().optional(),
  customCareerName: z.string().max(120).optional(),
  skills: z.array(skillEntrySchema).max(60).optional(),
  preferences: preferencesSchema.optional(),
  onboardingCompleted: z.boolean().optional(),
  timezone: z
    .string()
    .max(64)
    .refine(isValidTimezone, 'must be a valid timezone like "Asia/Kolkata"')
    .optional(),
});

module.exports = { updateProfileSchema };
