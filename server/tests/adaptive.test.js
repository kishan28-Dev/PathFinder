const test = require('node:test');
const assert = require('node:assert/strict');
const {
  nextDifficulty,
  startingDifficulty,
  skillForIndex,
} = require('../services/adaptiveAssessmentService');

test('a good answer makes the next question harder', () => {
  assert.equal(nextDifficulty('basic', 90), 'intermediate');
  assert.equal(nextDifficulty('intermediate', 70), 'advanced');
});

test('a wrong answer makes the next question easier', () => {
  assert.equal(nextDifficulty('advanced', 10), 'intermediate');
  assert.equal(nextDifficulty('intermediate', 0), 'basic');
});

test('difficulty never goes past the ends of the ladder', () => {
  assert.equal(nextDifficulty('advanced', 100), 'advanced');
  assert.equal(nextDifficulty('basic', 0), 'basic');
});

test('a middle score keeps the same difficulty', () => {
  assert.equal(nextDifficulty('intermediate', 55), 'intermediate');
});

test('starting difficulty follows the self-reported level', () => {
  assert.equal(startingDifficulty(undefined), 'basic');
  assert.equal(startingDifficulty('beginner'), 'basic');
  assert.equal(startingDifficulty('intermediate'), 'intermediate');
  assert.equal(startingDifficulty('expert'), 'intermediate');
});

test('skills are asked in rotation', () => {
  const skills = ['HTML', 'CSS', 'JavaScript'];
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((i) => skillForIndex(skills, i)),
    ['HTML', 'CSS', 'JavaScript', 'HTML', 'CSS']
  );
});
