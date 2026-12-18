const mongoose = require('mongoose');

// One row per meaningful learning action (topic/resource/project completed, assessment
// taken, project reviewed). The weekly AI report reads the last 7 days of these.
const activityLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'UserProfile', required: true },
    type: {
      type: String,
      required: true,
      enum: [
        'topic-completed',
        'resource-completed',
        'project-completed',
        'assessment-completed',
        'project-reviewed',
      ],
    },
    detail: { type: String, default: '' },
    score: { type: Number, default: null },
  },
  { timestamps: true }
);

activityLogSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
