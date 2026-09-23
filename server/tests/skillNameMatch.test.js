const test = require('node:test');
const assert = require('node:assert/strict');
const { skillNameMatches } = require('../utils/skillNameMatch');

test('matches identical names case-insensitively', () => {
  assert.equal(skillNameMatches('JavaScript', 'javascript'), true);
});

test('matches when AI paraphrases with an extra qualifying word', () => {
  assert.equal(skillNameMatches('REST APIs', 'REST APIs and HTTP'), true);
  assert.equal(skillNameMatches('React', 'React Hooks'), true);
});

test('does not match on a plural/singular mismatch (a real limitation, not a bug)', () => {
  // Whole-word containment intentionally doesn't stem words — "APIs" vs "API" is a
  // different literal word. The evaluation prompt guards against this at the source
  // by instructing the AI to reuse exact skill strings; this fallback only catches
  // whole-word paraphrasing, not spelling variants.
  assert.equal(skillNameMatches('REST APIs', 'REST API design'), false);
});

test('matches across a punctuation boundary', () => {
  assert.equal(skillNameMatches('Node.js', 'Node'), true);
});

test('does not false-positive match a short name inside an unrelated word', () => {
  assert.equal(skillNameMatches('Git', 'Digital Marketing'), false);
  assert.equal(skillNameMatches('SQL', 'Consulting'), false);
});

test('does not match unrelated skills of similar length', () => {
  assert.equal(skillNameMatches('Docker', 'Kubernetes'), false);
});

test('handles empty or missing input without throwing', () => {
  assert.equal(skillNameMatches('', 'JavaScript'), false);
  assert.equal(skillNameMatches(undefined, 'JavaScript'), false);
});
