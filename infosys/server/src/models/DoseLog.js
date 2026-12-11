import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  medication: { type: mongoose.Schema.Types.ObjectId, ref: 'Medication', required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  time: { type: String, required: true }, // HH:MM
  status: { type: String, enum: ['taken', 'skipped'], default: 'taken' },
}, { timestamps: true });
schema.index({ medication: 1, date: 1, time: 1 }, { unique: true });
export default mongoose.model('DoseLog', schema);
