const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lowercase, hyphenated slug');

const careerSchema = z.object({
  name: z.string().min(1),
  slug,
  description: z.string().min(1),
  category: z.enum(['software-development', 'data', 'ai-ml', 'security', 'cloud', 'design', 'other']).default('software-development'),
  icon: z.string().default('briefcase'),
  requiredSkills: z.array(objectId).default([]),
  recommendedSkills: z.array(objectId).default([]),
  typicalProjects: z.array(z.string()).default([]),
  estimatedLearningDuration: z.string().default('4-6 months'),
  difficulty: z.enum(['beginner-friendly', 'intermediate', 'advanced']).default('intermediate'),
  isActive: z.boolean().default(true),
});

const skillSchema = z.object({
  name: z.string().min(1),
  slug,
  category: z.enum(['frontend', 'backend', 'database', 'devops', 'data', 'ai-ml', 'security', 'cloud', 'design', 'soft-skills', 'other']),
  description: z.string().default(''),
  prerequisites: z.array(objectId).default([]),
  relatedSkills: z.array(objectId).default([]),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
});

const resourceSchema = z.object({
  title: z.string().min(1),
  provider: z.string().min(1),
  url: z.string().url(),
  type: z.enum(['video', 'course', 'documentation', 'article', 'tutorial', 'practice', 'project']),
  skill: objectId,
  level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  isFree: z.boolean().default(true),
  language: z.string().default('English'),
  duration: z.string().default(''),
  rating: z.number().min(0).max(5).default(0),
  description: z.string().default(''),
  tags: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

module.exports = {
  careerSchema: careerSchema,
  careerUpdateSchema: careerSchema.partial(),
  skillSchema,
  skillUpdateSchema: skillSchema.partial(),
  resourceSchema,
  resourceUpdateSchema: resourceSchema.partial(),
};
