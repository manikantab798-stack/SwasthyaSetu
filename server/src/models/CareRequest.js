import mongoose from 'mongoose';
import jsonPlugin from './plugin.js';

const careRequestSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  targetWorker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  type: { type: String, enum: ['password_reset', 'checkup'], required: true, index: true },
  status: { type: String, enum: ['pending', 'scheduled', 'completed', 'resolved'], default: 'pending', index: true },
  preferredDate: { type: String, default: '' },
  note: { type: String, default: '', maxlength: 500 },
  responseNote: { type: String, default: '', maxlength: 500 },
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolvedAt: { type: Date, default: null },
}, { timestamps: true });

careRequestSchema.plugin(jsonPlugin);
export default mongoose.model('CareRequest', careRequestSchema);
