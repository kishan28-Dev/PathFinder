const { z } = require('zod');

const resourceQuerySchema = z.object({
  q: z.string().trim().max(200).optional(),
  skill: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(80)
    .optional(),
  type: z.enum(['video', 'course', 'documentation', 'article', 'tutorial', 'practice', 'project']).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  isFree: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const skillQuerySchema = z.object({
  category: z.string().max(40).optional(),
  search: z.string().trim().max(100).optional(),
});

module.exports = { resourceQuerySchema, skillQuerySchema };
