const Career = require('../models/Career');

// Resolves a learner's target career into the context AI prompts need, whether they
// picked a catalog career or typed a custom "something else" goal.
async function resolveCareerContext(profile) {
  if (profile.targetCareer) {
    const career = await Career.findById(profile.targetCareer).populate('requiredSkills recommendedSkills');
    if (career) {
      return {
        careerName: career.name,
        careerId: career._id,
        requiredSkills: career.requiredSkills.map((s) => s.name),
        recommendedSkills: career.recommendedSkills.map((s) => s.name),
        typicalProjects: career.typicalProjects,
      };
    }
  }

  if (profile.customCareerName) {
    return {
      careerName: profile.customCareerName,
      careerId: null,
      requiredSkills: [],
      recommendedSkills: [],
      typicalProjects: [],
    };
  }

  return null;
}

module.exports = { resolveCareerContext };
