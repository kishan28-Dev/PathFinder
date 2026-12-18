const { z } = require('zod');

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'must be a valid id');

const markItemSchema = z
  .object({
    phaseOrder: z.number().int().min(1),
    itemType: z.enum(['topic', 'resource', 'project']),
    topicIndex: z.number().int().min(0).optional(),
    resourceId: objectId.optional(),
    completed: z.boolean(),
  })
  .refine((v) => v.itemType !== 'topic' || v.topicIndex !== undefined, {
    message: 'topicIndex is required when itemType is "topic"',
  })
  .refine((v) => v.itemType !== 'resource' || v.resourceId !== undefined, {
    message: 'resourceId is required when itemType is "resource"',
  });

const projectReviewSchema = z.object({
  phaseOrder: z.number().int().min(1),
  repoUrl: z
    .string()
    .trim()
    .max(300)
    .regex(
      /^https:\/\/(www\.)?github\.com\/[A-Za-z0-9-_.]+\/[A-Za-z0-9-_.]+/,
      'must be a public GitHub repository link'
    ),
});

module.exports = { markItemSchema, projectReviewSchema };
