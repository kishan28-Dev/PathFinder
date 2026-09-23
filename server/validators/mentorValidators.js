const { z } = require('zod');

const mentorChatSchema = z.object({
  message: z.string().min(1).max(2000),
});

module.exports = { mentorChatSchema };
