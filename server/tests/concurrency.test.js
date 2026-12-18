const test = require('node:test');
const assert = require('node:assert/strict');
const { mapWithConcurrency } = require('../utils/concurrency');
const { currentWeekStart, computeWeeklyStats } = require('../services/weeklyReportService');

test('mapWithConcurrency keeps order and never runs more than the limit at once', async () => {
  let running = 0;
  let maxRunning = 0;
  const out = await mapWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (n) => {
    running++;
    maxRunning = Math.max(maxRunning, running);
    await new Promise((r) => setTimeout(r, 5));
    running--;
    return n * 10;
  });
  assert.deepEqual(out, [10, 20, 30, 40, 50, 60]);
  assert.equal(maxRunning, 2);
});

test('week starts on Monday in the learner timezone', () => {
  // Sunday 22 Mar 2026, 20:00 UTC = Monday 23 Mar 01:30 in India.
  const now = new Date('2026-03-22T20:00:00Z');
  assert.equal(currentWeekStart('UTC', now), '2026-03-16');
  assert.equal(currentWeekStart('Asia/Kolkata', now), '2026-03-23');
});

test('weekly stats count activity types and active days', () => {
  const activities = [
    { type: 'topic-completed', createdAt: '2026-03-17T05:00:00Z' },
    { type: 'topic-completed', createdAt: '2026-03-17T06:00:00Z' },
    { type: 'project-completed', createdAt: '2026-03-18T06:00:00Z' },
  ];
  const stats = computeWeeklyStats(activities, 'UTC', []);
  assert.equal(stats.topicsCompleted, 2);
  assert.equal(stats.projectsCompleted, 1);
  assert.equal(stats.activeDays, 2);
  assert.equal(stats.scoreChange, null);
});
