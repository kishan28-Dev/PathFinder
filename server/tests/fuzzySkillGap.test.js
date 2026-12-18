const test = require('node:test');
const assert = require('node:assert/strict');
const { computeSkillGap } = require('../services/skillGapService');
const { findMatchingSkill, skillNameMatches } = require('../utils/skillNameMatch');

test('skill gap matches "Node" in scores to the required skill "Node.js"', () => {
  const gap = computeSkillGap({ requiredSkills: ['Node.js'], skillScores: [{ skill: 'Node', score: 80 }] });
  assert.deepEqual(gap.strong, ['Node.js']);
});

test('singular and plural names match', () => {
  assert.equal(skillNameMatches('REST API', 'REST APIs'), true);
});

test('Java does not match JavaScript, and Git does not match GitHub', () => {
  assert.equal(skillNameMatches('Java', 'JavaScript'), false);
  assert.equal(skillNameMatches('Git', 'GitHub Actions'), false);
});

test('an exact match is preferred over a fuzzy one', () => {
  const list = [{ name: 'React Native' }, { name: 'React' }];
  assert.equal(findMatchingSkill('react', list, (s) => s.name).name, 'React');
});
