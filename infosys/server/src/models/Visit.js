import mongoose from 'mongoose';
import jsonPlugin from './plugin.js';

const schema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  staff: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  bp: { type: String, default: '' },
  sugar: { type: Number, default: null },
  weight: { type: Number, default: null },
  notes: { type: String, default: '', maxlength: 1000 },
  nextVisit: { type: String, default: '' },
}, { timestamps: true });
schema.plugin(jsonPlugin);
export default mongoose.model('Visit', schema);
