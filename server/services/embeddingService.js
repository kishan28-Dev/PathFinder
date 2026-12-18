const Resource = require('../models/Resource');

// Meaning-based ("semantic") search over the verified resource catalog.
//
// Each resource's title + description + tags is turned into a vector (an "embedding")
// by a small open-source model (all-MiniLM-L6-v2) that runs inside Node itself — no
// extra API key or paid service. A search query is turned into a vector the same way,
// and resources are ranked by cosine similarity. So a search for "make websites look
// nice" finds a CSS course even though the words do not match.
//
// The model (~25 MB) is downloaded from Hugging Face the first time it is used and
// then cached on disk. If it cannot be loaded (no internet, etc.), callers fall back to
// keyword search, so the app keeps working.

const MODEL_NAME = process.env.EMBEDDING_MODEL || 'Xenova/all-MiniLM-L6-v2';
const CACHE_TTL_MS = 10 * 60 * 1000;

let extractorPromise = null;
let modelBroken = false;
let catalogCache = { loadedAt: 0, items: [] };

async function getExtractor() {
  if (modelBroken) return null;
  if (!extractorPromise) {
    extractorPromise = import('@huggingface/transformers')
      .then(({ pipeline }) => pipeline('feature-extraction', MODEL_NAME, { dtype: 'fp32' }))
      .catch((err) => {
        console.warn('[embeddings] model could not be loaded, using keyword search instead:', err.message);
        modelBroken = true;
        return null;
      });
  }
  return extractorPromise;
}

async function embedText(text) {
  const extractor = await getExtractor();
  if (!extractor) return null;
  const output = await extractor(String(text).slice(0, 2000), { pooling: 'mean', normalize: true });
  return Array.from(output.data);
}

function resourceToText(resource, skillName = '') {
  return [
    resource.title,
    skillName,
    resource.provider,
    resource.type,
    resource.level,
    resource.description,
    (resource.tags || []).join(', '),
  ]
    .filter(Boolean)
    .join('. ');
}

// Vectors are normalized, so the dot product is the cosine similarity.
function cosine(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

function clearCatalogCache() {
  catalogCache = { loadedAt: 0, items: [] };
}

async function loadCatalogWithEmbeddings() {
  if (Date.now() - catalogCache.loadedAt < CACHE_TTL_MS) return catalogCache.items;
  const items = await Resource.find({ isActive: true, embedding: { $exists: true, $ne: [] } })
    .select('+embedding')
    .populate('skill', 'name slug')
    .lean();
  catalogCache = { loadedAt: Date.now(), items };
  return items;
}

/**
 * Returns resources ranked by meaning, each with a `similarity` (0-1).
 * Returns null if semantic search is not possible (model or embeddings missing),
 * so the caller can fall back to keyword search.
 */
async function semanticSearchResources(query, { limit = 10, minSimilarity = 0.3, filter } = {}) {
  const queryVector = await embedText(query);
  if (!queryVector) return null;

  const catalog = await loadCatalogWithEmbeddings();
  if (!catalog.length) return null;

  return catalog
    .filter((r) => (filter ? filter(r) : true))
    .map((r) => ({ resource: r, similarity: cosine(queryVector, r.embedding) }))
    .filter((r) => r.similarity >= minSimilarity)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, limit)
    .map(({ resource, similarity }) => {
      const { embedding, ...rest } = resource;
      return { ...rest, similarity: Math.round(similarity * 100) / 100 };
    });
}

// Computes and saves the embedding for one resource. Best-effort: returns false if
// the model is unavailable.
async function embedResource(resourceId) {
  const resource = await Resource.findById(resourceId).populate('skill', 'name');
  if (!resource) return false;
  const vector = await embedText(resourceToText(resource, resource.skill?.name));
  if (!vector) return false;
  resource.embedding = vector;
  await resource.save();
  clearCatalogCache();
  return true;
}

// Embeds every resource that does not have an embedding yet (or all, if `force`).
async function embedAllResources({ force = false } = {}) {
  const query = force ? {} : { $or: [{ embedding: { $exists: false } }, { embedding: { $size: 0 } }] };
  const resources = await Resource.find(query).populate('skill', 'name');
  let done = 0;
  for (const resource of resources) {
    const vector = await embedText(resourceToText(resource, resource.skill?.name));
    if (!vector) break;
    resource.embedding = vector;
    await resource.save();
    done += 1;
  }
  clearCatalogCache();
  return { total: resources.length, embedded: done };
}

module.exports = {
  embedText,
  semanticSearchResources,
  embedResource,
  embedAllResources,
  cosine,
  resourceToText,
  clearCatalogCache,
};
