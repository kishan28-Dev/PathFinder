const crypto = require('crypto');
const mongoose = require('mongoose');
const AiCache = require('../models/AiCache');

// Builds a stable cache key from any input object: same input -> same key.
function makeCacheKey(feature, input) {
  const hash = crypto.createHash('sha256').update(JSON.stringify(input)).digest('hex');
  return `${feature}:${hash}`;
}

function cacheAvailable() {
  return mongoose.connection.readyState === 1;
}

async function getCached(key) {
  if (!cacheAvailable()) return null;
  try {
    const hit = await AiCache.findOne({ key, expiresAt: { $gt: new Date() } }).lean();
    return hit ? hit.value : null;
  } catch {
    return null;
  }
}

async function setCached(key, value, ttlSeconds, feature = '') {
  if (!cacheAvailable()) return;
  try {
    await AiCache.updateOne(
      { key },
      { key, value, feature, expiresAt: new Date(Date.now() + ttlSeconds * 1000) },
      { upsert: true }
    );
  } catch (err) {
    console.warn('[ai-cache] write failed:', err.message);
  }
}

module.exports = { makeCacheKey, getCached, setCached };
