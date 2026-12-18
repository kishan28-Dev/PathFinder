const Resource = require('../models/Resource');
const Skill = require('../models/Skill');
const { findMatchingSkill, escapeRegex } = require('../utils/skillNameMatch');

const MAX_PAGE_SIZE = 50;

// Skill names we match against here often come from free-text AI output (assessment
// synthesis, roadmap phase generation) rather than a constrained list, so an exact
// match alone is too brittle — e.g. Groq saying "Node" should still match our
// "Node.js" skill record. Exact match is tried first (fast, common case); the fallback
// uses the shared tolerant matcher against the full (small) skill catalog.
async function findSkillByName(name) {
  if (!name) return null;
  const exact = await Skill.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') }).lean();
  if (exact) return exact;

  const allSkills = await Skill.find({}).lean();
  return findMatchingSkill(name, allSkills, (s) => s.name) || null;
}

function levelFilter(level) {
  if (!level) return undefined;
  return { $in: level === 'beginner' ? ['beginner', 'intermediate'] : [level, 'intermediate', 'advanced'] };
}

/**
 * Finds real, verified candidate resources for a given skill name from MongoDB.
 *
 * 1. If the skill exists in our catalog, return its resources.
 * 2. If not (common for AI-written or custom skill names), search resource text.
 * 3. Otherwise return [] — we never fabricate resources.
 */
async function findCandidateResourcesForSkill(skillName, { level, resourcePreference, limit = 10 } = {}) {
  const skillDoc = await findSkillByName(skillName);

  if (skillDoc) {
    const query = { skill: skillDoc._id, isActive: true };
    if (resourcePreference === 'only-free') query.isFree = true;
    const levels = levelFilter(level);
    if (levels) query.level = levels;
    return Resource.find(query).sort({ rating: -1 }).limit(limit).lean();
  }

  const search = String(skillName || '').trim();
  if (!search) return [];
  const query = {
    isActive: true,
    $or: [
      { title: new RegExp(escapeRegex(search), 'i') },
      { description: new RegExp(escapeRegex(search), 'i') },
      { tags: new RegExp(escapeRegex(search), 'i') },
      { provider: new RegExp(escapeRegex(search), 'i') },
    ],
  };
  if (resourcePreference === 'only-free') query.isFree = true;
  const levels = levelFilter(level);
  if (levels) query.level = levels;
  return Resource.find(query).sort({ rating: -1 }).limit(limit).lean();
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

function clampPaging(page, limit) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), MAX_PAGE_SIZE);
  const safePage = Math.max(Number(page) || 1, 1);
  return { page: safePage, limit: safeLimit };
}

async function listResources({ q, skillSlug, type, isFree, level, page = 1, limit = 20 }) {
  const paging = clampPaging(page, limit);
  const query = { isActive: true };
  if (type) query.type = type;
  if (typeof isFree === 'boolean') query.isFree = isFree;
  if (level) query.level = level;

  if (skillSlug) {
    const skillDoc = await Skill.findOne({ slug: skillSlug }).lean();
    query.skill = skillDoc ? skillDoc._id : null;
  }

  // Search resource text with a case-insensitive keyword match.
  if (q && q.trim()) {
    const pattern = new RegExp(escapeRegex(q.trim()), 'i');
    query.$or = [{ title: pattern }, { description: pattern }, { tags: pattern }, { provider: pattern }];
  }

  const skip = (paging.page - 1) * paging.limit;
  const [items, total] = await Promise.all([
    Resource.find(query)
      .populate('skill', 'name slug')
      .sort({ rating: -1 })
      .skip(skip)
      .limit(paging.limit)
      .lean(),
    Resource.countDocuments(query),
  ]);

  return {
    items,
    total,
    page: paging.page,
    limit: paging.limit,
    totalPages: Math.max(1, Math.ceil(total / paging.limit)),
  };
}

module.exports = {
  findCandidateResourcesForSkill,
  toCandidateSummary,
  listResources,
  findSkillByName,
  clampPaging,
  MAX_PAGE_SIZE,
};
