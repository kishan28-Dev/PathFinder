function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeSkillName(name) {
  return String(name || '')
    .trim()
    .toLowerCase();
}

/**
 * Decides whether two skill-name strings refer to the same skill, tolerating the
 * kind of paraphrasing free-text AI output produces (e.g. "REST API design" vs
 * "REST APIs", or "Node" vs "Node.js"). Exact match (case-insensitive) always wins;
 * otherwise the shorter name must appear as a whole word/phrase inside the longer
 * one — plain substring containment would let something like "Git" wrongly match
 * inside unrelated words such as "digital".
 */
function skillNameMatches(nameA, nameB) {
  const a = normalizeSkillName(nameA);
  const b = normalizeSkillName(nameB);
  if (!a || !b) return false;
  if (a === b) return true;

  // "Node" vs "Node.js", and singular vs plural ("REST API" vs "REST APIs").
  const withoutJs = (s) => s.replace(/\.js$/, '');
  if (withoutJs(a) === withoutJs(b)) return true;
  if (a + 's' === b || b + 's' === a) return true;

  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  const boundaryPattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(shorter)}([^a-z0-9]|$)`, 'i');
  return boundaryPattern.test(longer);
}

/**
 * Finds the best match for `name` inside a list. Exact (case-insensitive) matches are
 * preferred over fuzzy ones, so "Java" never picks "JavaScript" when "Java" exists.
 * `getName` reads the name out of each item (default: the item itself).
 */
function findMatchingSkill(name, list, getName = (x) => x) {
  const target = normalizeSkillName(name);
  if (!target) return undefined;
  const exact = list.find((item) => normalizeSkillName(getName(item)) === target);
  if (exact !== undefined) return exact;
  return list.find((item) => skillNameMatches(getName(item), name));
}

module.exports = { skillNameMatches, findMatchingSkill, escapeRegex, normalizeSkillName };
