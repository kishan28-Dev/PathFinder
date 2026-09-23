const test = require('node:test');
const assert = require('node:assert/strict');
const { computeSkillGap } = require('../services/skillGapService');

test('classifies a high score as strong', () => {
  const gap = computeSkillGap({
    requiredSkills: ['HTML'],
    recommendedSkills: [],
    skillScores: [{ skill: 'HTML', score: 90 }],
  });
  assert.deepEqual(gap.strong, ['HTML']);
  assert.equal(gap.missing.length, 0);
});

test('classifies a mid score as needs improvement', () => {
  const gap = computeSkillGap({
    requiredSkills: ['JavaScript'],
    recommendedSkills: [],
    skillScores: [{ skill: 'JavaScript', score: 55 }],
  });
  assert.deepEqual(gap.needsImprovement, ['JavaScript']);
});

test('a required skill with no assessment data at all is missing', () => {
  const gap = computeSkillGap({
    requiredSkills: ['Node.js', 'Express'],
    recommendedSkills: [],
    skillScores: [{ skill: 'Node.js', score: 20 }],
  });
  assert.ok(gap.missing.includes('Express'));
  assert.ok(gap.missing.includes('Node.js'));
});

test('matching is case-insensitive on skill name', () => {
  const gap = computeSkillGap({
    requiredSkills: ['javascript'],
    recommendedSkills: [],
    skillScores: [{ skill: 'JavaScript', score: 95 }],
  });
  assert.deepEqual(gap.strong, ['javascript']);
});

test('recommended skills already required are not duplicated', () => {
  const gap = computeSkillGap({
    requiredSkills: ['SQL'],
    recommendedSkills: ['SQL', 'Docker'],
    skillScores: [{ skill: 'SQL', score: 90 }],
  });
  assert.equal(gap.details.filter((d) => d.skill === 'SQL').length, 1);
  assert.ok(gap.details.some((d) => d.skill === 'Docker'));
});
