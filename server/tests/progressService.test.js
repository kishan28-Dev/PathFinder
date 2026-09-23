const test = require('node:test');
const assert = require('node:assert/strict');
const {
  computeOverallProgress,
  recomputePhaseStatuses,
  applyItemUpdate,
} = require('../services/progressService');

function makeRoadmap() {
  return {
    phases: [
      {
        order: 1,
        topics: [{ title: 'Variables', completed: false }, { title: 'Functions', completed: false }],
        resources: [{ resource: 'r1', completed: false }],
        project: { title: 'Todo app', completed: false },
        status: 'current',
      },
      {
        order: 2,
        topics: [{ title: 'Hooks', completed: false }],
        resources: [],
        project: { title: 'Dashboard', completed: false },
        status: 'upcoming',
      },
    ],
  };
}

test('overall progress is 0% for a freshly generated roadmap', () => {
  assert.equal(computeOverallProgress(makeRoadmap()), 0);
});

test('overall progress increases as items are completed', () => {
  const roadmap = makeRoadmap();
  roadmap.phases[0].topics[0].completed = true;
  const progress = computeOverallProgress(roadmap);
  assert.ok(progress > 0 && progress < 100);
});

test('overall progress is 100% once every item in every phase is complete', () => {
  const roadmap = makeRoadmap();
  roadmap.phases.forEach((phase) => {
    phase.topics.forEach((t) => (t.completed = true));
    phase.resources.forEach((r) => (r.completed = true));
    phase.project.completed = true;
  });
  assert.equal(computeOverallProgress(roadmap), 100);
});

test('a phase is only "completed" once all its topics, resources, and project are done', () => {
  const roadmap = makeRoadmap();
  roadmap.phases[0].topics.forEach((t) => (t.completed = true));
  roadmap.phases[0].resources[0].completed = true;
  // project still incomplete
  const currentPhaseIndex = recomputePhaseStatuses(roadmap);
  assert.equal(roadmap.phases[0].status, 'current');
  assert.equal(currentPhaseIndex, 0);
});

test('current phase advances once the prior phase is fully completed', () => {
  const roadmap = makeRoadmap();
  roadmap.phases[0].topics.forEach((t) => (t.completed = true));
  roadmap.phases[0].resources.forEach((r) => (r.completed = true));
  roadmap.phases[0].project.completed = true;

  const currentPhaseIndex = recomputePhaseStatuses(roadmap);
  assert.equal(roadmap.phases[0].status, 'completed');
  assert.equal(roadmap.phases[1].status, 'current');
  assert.equal(currentPhaseIndex, 1);
});

test('applyItemUpdate toggles a topic by phase order and index', () => {
  const roadmap = makeRoadmap();
  const ok = applyItemUpdate(roadmap, { phaseOrder: 1, itemType: 'topic', topicIndex: 1, completed: true });
  assert.equal(ok, true);
  assert.equal(roadmap.phases[0].topics[1].completed, true);
});

test('applyItemUpdate returns false for an item that does not exist', () => {
  const roadmap = makeRoadmap();
  const ok = applyItemUpdate(roadmap, { phaseOrder: 99, itemType: 'topic', topicIndex: 0, completed: true });
  assert.equal(ok, false);
});
