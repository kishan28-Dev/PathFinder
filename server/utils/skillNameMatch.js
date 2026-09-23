function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
  const a = String(nameA || '').trim().toLowerCase();
  const b = String(nameB || '').trim().toLowerCase();
  if (!a || !b) return false;
  if (a === b) return true;

  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  const boundaryPattern = new RegExp(`(^|[^a-z0-9])${escapeRegex(shorter)}([^a-z0-9]|$)`, 'i');
  return boundaryPattern.test(longer);
}

module.exports = { skillNameMatches };
