const test = require('node:test');
const assert = require('node:assert/strict');
const { touchStreak } = require('../utils/streak');

test('starts a new streak at 1 for a first-time active user', () => {
  const streak = { current: 0, longest: 0, lastActiveDate: null };
  touchStreak(streak);
  assert.equal(streak.current, 1);
  assert.equal(streak.longest, 1);
});

test('does not double-count activity on the same day', () => {
  const streak = { current: 3, longest: 3, lastActiveDate: new Date() };
  touchStreak(streak);
  assert.equal(streak.current, 3);
});

test('increments the streak for consecutive-day activity', () => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = { current: 3, longest: 3, lastActiveDate: yesterday };
  touchStreak(streak);
  assert.equal(streak.current, 4);
  assert.equal(streak.longest, 4);
});

test('resets the streak to 1 after a gap of more than one day', () => {
  const lastWeek = new Date();
  lastWeek.setDate(lastWeek.getDate() - 7);
  const streak = { current: 5, longest: 5, lastActiveDate: lastWeek };
  touchStreak(streak);
  assert.equal(streak.current, 1);
  assert.equal(streak.longest, 5, 'longest streak is preserved even after a reset');
});
