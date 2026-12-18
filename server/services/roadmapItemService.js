const Roadmap = require('../models/Roadmap');
const Progress = require('../models/Progress');
const ActivityLog = require('../models/ActivityLog');
const AppError = require('../utils/AppError');
const progressService = require('./progressService');
const { touchStreak } = require('../utils/streak');

function describeItem(roadmap, { phaseOrder, itemType, topicIndex }) {
  const phase = roadmap.phases.find((p) => p.order === phaseOrder);
  if (!phase) return '';
  if (itemType === 'topic') return phase.topics[topicIndex]?.title || '';
  if (itemType === 'project') return phase.project?.title || '';
  return phase.title;
}

// Saves the Progress document from the current state of the roadmap.
async function syncProgressDoc(profile, roadmap, currentPhaseIndex) {
  return Progress.findOneAndUpdate(
    { user: profile._id },
    {
      user: profile._id,
      roadmap: roadmap._id,
      overallProgress: progressService.computeOverallProgress(roadmap),
      completedTopics: progressService.computeCompletedTopics(roadmap),
      completedResources: progressService.computeCompletedResources(roadmap),
      completedProjects: progressService.computeCompletedProjects(roadmap),
      currentPhaseIndex,
    },
    { upsert: true, new: true }
  );
}

/**
 * Marks one roadmap item (topic / resource / project) done or not done, then
 * recalculates phase statuses, overall progress, the streak and the activity log.
 * Used by the Roadmap page AND by the AI mentor's "mark_topic_complete" tool.
 */
async function setRoadmapItemCompletion(profile, payload) {
  const roadmap = await Roadmap.findOne({ user: profile._id, isActive: true });
  if (!roadmap) throw new AppError('No active roadmap found. Generate a roadmap first.', 404);

  const applied = progressService.applyItemUpdate(roadmap, payload);
  if (!applied) throw new AppError('That roadmap item could not be found.', 404);

  const currentPhaseIndex = progressService.recomputePhaseStatuses(roadmap);
  await roadmap.save();

  const progress = await syncProgressDoc(profile, roadmap, currentPhaseIndex);

  if (payload.completed) {
    // Streak days are counted in the learner's own timezone.
    touchStreak(profile.streak, profile.timezone);
    await profile.save();
    await ActivityLog.create({
      user: profile._id,
      type: `${payload.itemType}-completed`,
      detail: describeItem(roadmap, payload),
    });
  }

  return { roadmap, progress };
}

module.exports = { setRoadmapItemCompletion, syncProgressDoc };
