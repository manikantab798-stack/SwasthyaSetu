import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  lang: { type: String, enum: ['en', 'hi', 'te', 'ta'] },
  medicines: Number,
  conditions: Number,
}, { timestamps: true });
export default mongoose.model('TranslationLog', schema);
