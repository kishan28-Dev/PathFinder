const test = require('node:test');
const assert = require('node:assert/strict');
const { assessmentQuestionSchema, assessmentResponseSchemaFor } = require('../validators/aiSchemas');

const baseMcq = {
  skill: 'JavaScript',
  question: 'What does typeof null return?',
  type: 'multiple-choice',
  difficulty: 'basic',
  options: ['"null"', '"object"', '"undefined"', '"number"'],
  correctAnswer: '"object"',
};

test('a valid multiple-choice question passes', () => {
  assert.equal(assessmentQuestionSchema.safeParse(baseMcq).success, true);
});

test('MCQ whose correct answer is not one of the options is rejected', () => {
  const bad = { ...baseMcq, correctAnswer: 'object (it is a bug)' };
  assert.equal(assessmentQuestionSchema.safeParse(bad).success, false);
});

test('MCQ without exactly 4 options is rejected', () => {
  const bad = { ...baseMcq, options: ['"null"', '"object"', '"undefined"'] };
  assert.equal(assessmentQuestionSchema.safeParse(bad).success, false);
});

test('MCQ with duplicate options is rejected', () => {
  const bad = { ...baseMcq, options: ['"object"', '"object"', '"undefined"', '"number"'] };
  assert.equal(assessmentQuestionSchema.safeParse(bad).success, false);
});

test('written questions do not need options', () => {
  const written = {
    ...baseMcq,
    type: 'conceptual',
    options: [],
    correctAnswer: 'A closure keeps access to outer variables.',
  };
  assert.equal(assessmentQuestionSchema.safeParse(written).success, true);
});

test('too few questions for the requested count is rejected', () => {
  const schema = assessmentResponseSchemaFor(3);
  assert.equal(schema.safeParse({ questions: [baseMcq, baseMcq] }).success, false);
  assert.equal(schema.safeParse({ questions: [baseMcq, baseMcq, baseMcq] }).success, true);
});
