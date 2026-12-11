import mongoose from 'mongoose';
import jsonPlugin from './plugin.js';

// Who looked at or changed a patient's records. Patients can read their own entries.
const schema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  actorName: String, actorRole: String,
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true },
}, { timestamps: true });
schema.plugin(jsonPlugin);
export default mongoose.model('AuditLog', schema);
