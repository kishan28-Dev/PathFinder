const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    skill: { type: String, required: true },
    question: { type: String, default: '' },
    type: { type: String, default: '' },
    userAnswer: { type: String, default: '' },
    isCorrect: { type: Boolean, default: null },
    score: { type: Number, min: 0, max: 100, default: 0 },
    // AI feedback for written answers, plus the reference answer and explanation, so the
    // learner can see what was wrong and what the right answer was.
    feedback: { type: String, default: '' },
    correctAnswer: { type: String, default: '' },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const skillScoreSchema = new mongoose.Schema(
  {
    skill: { type: String, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
  },
  { _id: false }
);

// Cached "recommended resources" for this result. Computed once (it needs several AI
// calls), then reused on every dashboard / resources page load.
const recommendationsSchema = new mongoose.Schema(
  {
    items: [
      {
        _id: false,
        skill: { type: String, required: true },
        resource: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource', required: true },
        reason: { type: String, default: '' },
      },
    ],
    guidance: [
      {
        _id: false,
        skill: { type: String, required: true },
        guidance: { type: String, default: '' },
        suggestedSearchTerms: [{ type: String }],
      },
    ],
    message: { type: String, default: '' },
    generatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const assessmentResultSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'UserProfile', required: true, index: true },
    assessment: { type: mongoose.Schema.Types.ObjectId, ref: 'Assessment', required: true },
    mode: { type: String, enum: ['standard', 'adaptive'], default: 'standard' },
    answers: [answerSchema],
    overallScore: { type: Number, min: 0, max: 100, required: true },
    skillScores: [skillScoreSchema],
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    knowledgeGaps: [{ type: String }],
    recommendedStartingPoint: { type: String, default: '' },
    confidence: { type: Number, min: 0, max: 1, default: 0.7 },
    recommendations: { type: recommendationsSchema, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AssessmentResult', assessmentResultSchema);
