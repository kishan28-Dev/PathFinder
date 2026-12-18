const mongoose = require('mongoose');

// AI-written weekly summary, generated at most once per learner per week (cached here).
const weeklyReportSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'UserProfile', required: true },
    weekStart: { type: String, required: true }, // "YYYY-MM-DD" of the Monday, in the learner's timezone
    stats: {
      topicsCompleted: { type: Number, default: 0 },
      resourcesCompleted: { type: Number, default: 0 },
      projectsCompleted: { type: Number, default: 0 },
      assessmentsTaken: { type: Number, default: 0 },
      activeDays: { type: Number, default: 0 },
      scoreChange: { type: Number, default: null },
    },
    summary: { type: String, default: '' },
    wins: [{ type: String }],
    focusNextWeek: [{ type: String }],
    tip: { type: String, default: '' },
  },
  { timestamps: true }
);

weeklyReportSchema.index({ user: 1, weekStart: 1 }, { unique: true });

module.exports = mongoose.model('WeeklyReport', weeklyReportSchema);
