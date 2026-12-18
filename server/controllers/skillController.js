const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const Skill = require('../models/Skill');
const { escapeRegex } = require('../utils/skillNameMatch');

const getSkills = asyncHandler(async (req, res) => {
  const { category, search } = req.validatedQuery;
  const query = {};
  if (category) query.category = category;
  // The search text is escaped, so characters like "(" or ".*" are treated as plain
  // text. Before, `new RegExp(userInput)` could crash the request (500) or be abused
  // with a very slow pattern.
  if (search) query.name = new RegExp(escapeRegex(search), 'i');

  const skills = await Skill.find(query).sort({ name: 1 });
  sendSuccess(res, skills);
});

module.exports = { getSkills };
