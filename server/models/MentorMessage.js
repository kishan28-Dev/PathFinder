const mongoose = require('mongoose');

const mentorMessageSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'UserProfile', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    // 'mentor' = normal mentor chat; 'interview' = a mock-interview session.
    mode: { type: String, enum: ['mentor', 'interview'], default: 'mentor' },
    // Groups the messages of one mock interview together (null for normal mentor chat).
    session: { type: String, default: null },
  },
  { timestamps: true }
);

mentorMessageSchema.index({ user: 1, mode: 1, createdAt: 1 });
mentorMessageSchema.index({ user: 1, session: 1, createdAt: 1 });

module.exports = mongoose.model('MentorMessage', mentorMessageSchema);
