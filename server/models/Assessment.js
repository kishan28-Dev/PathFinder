const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    skill: { type: String, required: true },
    question: { type: String, required: true },
    type: {
      type: String,
      required: true,
      enum: ['multiple-choice', 'code-output', 'debugging', 'conceptual', 'scenario', 'short-answer'],
    },
    difficulty: { type: String, enum: ['basic', 'intermediate', 'advanced'], required: true },
    options: [{ type: String }],
    correctAnswer: { type: String, required: true },
    explanation: { type: String, default: '' },
    evaluationCriteria: { type: String, default: '' },
  },
  { _id: false }
);

// For adaptive assessments each answer is graded the moment it is given (so the next
// question can be made easier or harder). Those grades are stored here.
const gradedAnswerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    skill: { type: String, required: true },
    userAnswer: { type: String, default: '' },
    isCorrect: { type: Boolean, default: false },
    score: { type: Number, min: 0, max: 100, default: 0 },
    feedback: { type: String, default: '' },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'UserProfile', required: true, index: true },
    careerName: { type: String, required: true },
    career: { type: mongoose.Schema.Types.ObjectId, ref: 'Career', default: null },
    type: { type: String, enum: ['initial', 'reassessment'], default: 'initial' },
    // 'standard' = all questions generated at once; 'adaptive' = one question at a time,
    // each one easier or harder depending on the previous answer.
    mode: { type: String, enum: ['standard', 'adaptive'], default: 'standard' },
    targetCount: { type: Number, default: 0 }, // adaptive only: how many questions in total
    skillsToCover: [{ type: String }], // adaptive only: skills to rotate through
    questions: [questionSchema],
    gradedAnswers: [gradedAnswerSchema], // adaptive only
    status: { type: String, enum: ['in-progress', 'submitted', 'evaluated'], default: 'in-progress' },
  },
  { timestamps: true }
);

assessmentSchema.index({ user: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Assessment', assessmentSchema);
