const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');
const UserProfile = require('../models/UserProfile');
const { extractSkillsFromResume } = require('../services/resumeService');

const getProfile = asyncHandler(async (req, res) => {
  const profile = await UserProfile.findById(req.userProfile._id)
    .populate('targetCareer')
    .populate('skills.skill')
    .populate('currentRoadmap', 'careerName summary estimatedDuration version');

  sendSuccess(res, profile);
});

const updateProfile = asyncHandler(async (req, res) => {
  const updates = req.body;
  const profile = req.userProfile;

  // Set nested fields one by one (instead of spreading the Mongoose sub-object, which
  // can copy Mongoose's internal properties along with the real values).
  for (const [key, value] of Object.entries(updates.aboutYou || {})) profile.set(`aboutYou.${key}`, value);
  for (const [key, value] of Object.entries(updates.preferences || {}))
    profile.set(`preferences.${key}`, value);

  if (updates.targetCareer !== undefined) profile.targetCareer = updates.targetCareer;
  if (updates.customCareerName !== undefined) profile.customCareerName = updates.customCareerName;
  if (updates.skills !== undefined) profile.skills = updates.skills;
  if (updates.onboardingCompleted !== undefined) profile.onboardingCompleted = updates.onboardingCompleted;
  if (updates.timezone !== undefined) profile.timezone = updates.timezone;

  await profile.save();

  const populated = await UserProfile.findById(profile._id).populate('targetCareer').populate('skills.skill');
  sendSuccess(res, populated);
});

// POST /api/profile/resume-skills — upload a resume PDF, get suggested skills + levels.
// Nothing is saved; the learner reviews the suggestions in the onboarding form.
const resumeSkills = asyncHandler(async (req, res) => {
  const data = await extractSkillsFromResume(req.file.buffer);
  sendSuccess(res, data);
});

module.exports = { getProfile, updateProfile, resumeSkills };
