const mongoose = require('mongoose');

// Stores AI answers for inputs we have already seen, so the same question is not
// sent to Groq twice. MongoDB deletes each entry automatically at `expiresAt`
// (TTL index below).
const aiCacheSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    feature: { type: String, default: '' },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

aiCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('AiCache', aiCacheSchema);
