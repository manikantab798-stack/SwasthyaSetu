import mongoose from 'mongoose';
import jsonPlugin from './plugin.js';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  dose: { type: String, default: '' },
  times: { type: [String], validate: (v) => v.every((t) => /^\d{2}:\d{2}$/.test(t)) },
  days: { type: Number, default: null },
  food: { type: String, enum: ['before', 'after', null], default: null },
  startedOn: { type: String, required: true }, // YYYY-MM-DD
}, { timestamps: true });
schema.plugin(jsonPlugin);
schema.set('toJSON', { versionKey: false, transform: (_d, r) => { r.id = String(r._id); delete r._id; delete r.user; return r; } });
export default mongoose.model('Medication', schema);
