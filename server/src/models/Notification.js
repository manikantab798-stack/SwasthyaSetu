import mongoose from 'mongoose';
import jsonPlugin from './plugin.js';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['missed-dose', 'caregiver', 'tips', 'prescription', 'checkup', 'password-reset', 'assignment'], required: true },
  message: { type: String, required: true },
  toPhone: { type: String, default: '' },
  key: { type: String, unique: true, sparse: true }, // prevents duplicate missed-dose alerts
  read: { type: Boolean, default: false },
}, { timestamps: true });
schema.plugin(jsonPlugin);
export default mongoose.model('Notification', schema);
