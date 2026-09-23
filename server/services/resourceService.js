const Resource = require('../models/Resource');
const Skill = require('../models/Skill');
const { skillNameMatches } = require('../utils/skillNameMatch');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Skill names we match against here often come from free-text AI output (assessment
// synthesis, roadmap phase generation) rather than a constrained list, so an exact
// match alone is too brittle — e.g. Groq saying "REST API design" should still match
// our "REST APIs" skill record. Exact match is tried first (fast, common case); the
// fallback uses skillNameMatches() (whole-word containment) against the full (small)
// skill catalog.
async function findSkillByName(name) {
  const exact = await Skill.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') }).lean();
  if (exact) return exact;

  const allSkills = await Skill.find({}).lean();
  return allSkills.find((s) => skillNameMatches(s.name, name)) || null;
}

/**
 * Finds real, verified candidate resources for a given skill name from MongoDB.
 * Returns [] if the skill isn't in our database yet — we never fabricate resources
 * for skills we don't have verified data on.
 */
async function findCandidateResourcesForSkill(skillName, { level, resourcePreference, limit = 10 } = {}) {
  const skillDoc = await findSkillByName(skillName);
  if (!skillDoc) return [];

  const query = { skill: skillDoc._id, isActive: true };
  if (resourcePreference === 'only-free') query.isFree = true;
  if (level) query.level = { $in: level === 'beginner' ? ['beginner', 'intermediate'] : [level, 'intermediate', 'advanced'] };

  const resources = await Resource.find(query).sort({ rating: -1 }).limit(limit).lean();
  return resources;
}

function toCandidateSummary(resource) {
  return {
    id: String(resource._id),
    title: resource.title,
    provider: resource.provider,
    type: resource.type,
    level: resource.level,
    isFree: resource.isFree,
    duration: resource.duration,
    rating: resource.rating,
    tags: resource.tags,
    description: resource.description,
  };
}

async function listResources({ skillSlug, type, isFree, level, page = 1, limit = 20 }) {
  const query = { isActive: true };
  if (type) query.type = type;
  if (typeof isFree === 'boolean') query.isFree = isFree;
  if (level) query.level = level;

  if (skillSlug) {
    const skillDoc = await Skill.findOne({ slug: skillSlug }).lean();
    query.skill = skillDoc ? skillDoc._id : null;
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Resource.find(query).populate('skill', 'name slug').sort({ rating: -1 }).skip(skip).limit(limit).lean(),
    Resource.countDocuments(query),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

module.exports = { findCandidateResourcesForSkill, toCandidateSummary, listResources, findSkillByName };
