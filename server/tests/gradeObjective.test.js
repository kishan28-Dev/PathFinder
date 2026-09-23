const test = require('node:test');
const assert = require('node:assert/strict');
const { gradeObjectiveAnswers } = require('../utils/gradeObjective');

test('grades a correct multiple-choice answer as 100', () => {
  const questions = [
    { questionId: 'q1', skill: 'JavaScript', type: 'multiple-choice', correctAnswer: 'let' },
  ];
  const answers = new Map([['q1', 'let']]);
  const results = gradeObjectiveAnswers(questions, answers);

  assert.equal(results.length, 1);
  assert.equal(results[0].isCorrect, true);
  assert.equal(results[0].score, 100);
});

test('grades an incorrect multiple-choice answer as 0', () => {
  const questions = [{ questionId: 'q1', skill: 'JavaScript', type: 'multiple-choice', correctAnswer: 'let' }];
  const answers = new Map([['q1', 'var']]);
  const results = gradeObjectiveAnswers(questions, answers);

  assert.equal(results[0].isCorrect, false);
  assert.equal(results[0].score, 0);
});

test('is case-insensitive and trims whitespace', () => {
  const questions = [{ questionId: 'q1', skill: 'JavaScript', type: 'multiple-choice', correctAnswer: 'React' }];
  const answers = new Map([['q1', '  react  ']]);
  const results = gradeObjectiveAnswers(questions, answers);

  assert.equal(results[0].isCorrect, true);
});

test('ignores non multiple-choice questions entirely', () => {
  const questions = [
    { questionId: 'q1', skill: 'JavaScript', type: 'conceptual', correctAnswer: 'anything' },
  ];
  const results = gradeObjectiveAnswers(questions, new Map());
  assert.equal(results.length, 0);
});

test('treats an unanswered question as incorrect, not a crash', () => {
  const questions = [{ questionId: 'q1', skill: 'CSS', type: 'multiple-choice', correctAnswer: 'flex' }];
  const results = gradeObjectiveAnswers(questions, new Map());
  assert.equal(results[0].isCorrect, false);
});
