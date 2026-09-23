const test = require('node:test');
const assert = require('node:assert/strict');
const { aggregateSkillScores, computeOverallScore } = require('../utils/aggregateSkillScores');

test('averages multiple scores for the same skill', () => {
  const graded = [
    { skill: 'JavaScript', score: 100 },
    { skill: 'JavaScript', score: 50 },
    { skill: 'CSS', score: 80 },
  ];
  const scores = aggregateSkillScores(graded);
  const js = scores.find((s) => s.skill === 'JavaScript');
  const css = scores.find((s) => s.skill === 'CSS');

  assert.equal(js.score, 75);
  assert.equal(css.score, 80);
});

test('sorts skill scores highest first', () => {
  const graded = [
    { skill: 'A', score: 20 },
    { skill: 'B', score: 90 },
  ];
  const scores = aggregateSkillScores(graded);
  assert.equal(scores[0].skill, 'B');
});

test('overall score is the average across all graded answers, not per-skill', () => {
  const graded = [
    { skill: 'A', score: 100 },
    { skill: 'A', score: 100 },
    { skill: 'B', score: 0 },
  ];
  assert.equal(computeOverallScore(graded), 67);
});

test('overall score of an empty list is 0, never NaN or a crash', () => {
  assert.equal(computeOverallScore([]), 0);
});
