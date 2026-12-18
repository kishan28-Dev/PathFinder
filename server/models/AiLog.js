const mongoose = require('mongoose');

// One row per AI call: which feature, which model, how long it took, how many tokens,
// whether it failed, used the fallback model, or was served from the cache.
// The admin "AI Usage" page is built from this collection. Rows expire after 30 days.
const aiLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'UserProfile', default: null },
    feature: { type: String, required: true },
    model: { type: String, default: '' },
    ok: { type: Boolean, required: true },
    cached: { type: Boolean, default: false },
    usedFallback: { type: Boolean, default: false },
    latencyMs: { type: Number, default: 0 },
    promptTokens: { type: Number, default: 0 },
    completionTokens: { type: Number, default: 0 },
    error: { type: String, default: '' },
  },
  { timestamps: true }
);

aiLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

module.exports = mongoose.model('AiLog', aiLogSchema);
