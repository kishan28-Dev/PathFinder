// Percentage of topics + resources + the phase project that are marked complete
// across the whole roadmap.
function computeOverallProgress(roadmap) {
  let totalItems = 0;
  let completedItems = 0;

  for (const phase of roadmap.phases) {
    totalItems += phase.topics.length + phase.resources.length + 1; // +1 for the phase project
    completedItems +=
      phase.topics.filter((t) => t.completed).length +
      phase.resources.filter((r) => r.completed).length +
      (phase.project?.completed ? 1 : 0);
  }

  return totalItems ? Math.round((completedItems / totalItems) * 100) : 0;
}

// Recomputes each phase's status (completed/current/upcoming) from its items and
// returns the index of the first non-completed phase (the learner's current phase).
function recomputePhaseStatuses(roadmap) {
  let currentPhaseIndex = 0;
  let foundCurrent = false;

  roadmap.phases.forEach((phase, idx) => {
    const hasItems = phase.topics.length > 0 || phase.resources.length > 0;
    const allTopicsDone = phase.topics.every((t) => t.completed);
    const allResourcesDone = phase.resources.every((r) => r.completed);
    const projectDone = !phase.project || phase.project.completed;
    const isComplete = hasItems && allTopicsDone && allResourcesDone && projectDone;

    if (isComplete) {
      phase.status = 'completed';
    } else if (!foundCurrent) {
      phase.status = 'current';
      currentPhaseIndex = idx;
      foundCurrent = true;
    } else {
      phase.status = 'upcoming';
    }
  });

  if (!foundCurrent) currentPhaseIndex = roadmap.phases.length - 1;
  return currentPhaseIndex;
}

function computeCompletedTopics(roadmap) {
  const keys = [];
  roadmap.phases.forEach((phase) => {
    phase.topics.forEach((topic, topicIndex) => {
      if (topic.completed) keys.push(`${phase.order}:${topicIndex}`);
    });
  });
  return keys;
}

function computeCompletedResources(roadmap) {
  const ids = [];
  roadmap.phases.forEach((phase) => {
    phase.resources.forEach((r) => {
      if (r.completed) ids.push(r.resource);
    });
  });
  return ids;
}

function computeCompletedProjects(roadmap) {
  return roadmap.phases.filter((p) => p.project?.completed).map((p) => p.order);
}

// Applies a single completion toggle (topic/resource/project) to a roadmap document
// in memory. Returns false if the referenced item doesn't exist so the caller can 404.
function applyItemUpdate(roadmap, { phaseOrder, itemType, topicIndex, resourceId, completed }) {
  const phase = roadmap.phases.find((p) => p.order === phaseOrder);
  if (!phase) return false;

  if (itemType === 'topic') {
    if (!phase.topics[topicIndex]) return false;
    phase.topics[topicIndex].completed = completed;
  } else if (itemType === 'resource') {
    const resourceItem = phase.resources.find((r) => String(r.resource) === String(resourceId));
    if (!resourceItem) return false;
    resourceItem.completed = completed;
  } else if (itemType === 'project') {
    if (!phase.project) return false;
    phase.project.completed = completed;
  }
  return true;
}

module.exports = {
  computeOverallProgress,
  recomputePhaseStatuses,
  computeCompletedTopics,
  computeCompletedResources,
  computeCompletedProjects,
  applyItemUpdate,
};
