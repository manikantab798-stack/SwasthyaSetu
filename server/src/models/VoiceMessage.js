import mongoose from 'mongoose';
import jsonPlugin from './plugin.js';

const voiceMessageSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ['user', 'bot'], required: true },
  text: { type: String, required: true, maxlength: 2000 },
  lang: { type: String, enum: ['en', 'hi', 'te', 'ta'], default: 'en' },
  source: { type: String, enum: ['ai', 'faq', 'emergency', 'fallback', 'app'], default: 'faq' },
  topic: { type: String, default: null },
  suggestions: { type: [String], default: [] },
}, { timestamps: true });

voiceMessageSchema.index({ user: 1, createdAt: 1 });
voiceMessageSchema.plugin(jsonPlugin);

export default mongoose.model('VoiceMessage', voiceMessageSchema);
