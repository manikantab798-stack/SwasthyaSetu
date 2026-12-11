import mongoose from 'mongoose';
import jsonPlugin from './plugin.js';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['Prescription', 'Discharge summary', 'Medical report'], required: true },
  name: { type: String, required: true, maxlength: 200 },
  size: { type: Number, default: 0 },
  text: { type: String, default: '', maxlength: 20000 },
  filePath: { type: String, default: '' },
  mimeType: { type: String, default: '' },
  ocrConfidence: { type: Number, default: null },
  ocrMethod: { type: String, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  author: { type: String, default: '' },
}, { timestamps: true });
schema.plugin(jsonPlugin);
schema.set('toJSON', { versionKey: false, transform: (_d, r) => { r.id = String(r._id); r.hasFile = !!r.filePath; r.fromDoctor = r.ocrMethod === 'doctor'; delete r._id; delete r.filePath; delete r.user; delete r.createdBy; return r; } });
export default mongoose.model('Document', schema);
