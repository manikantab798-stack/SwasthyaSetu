import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jsonPlugin from './plugin.js';

const userSchema = new mongoose.Schema({
  role: { type: String, enum: ['patient', 'worker', 'doctor', 'admin'], default: 'patient', index: true },
  verified: { type: Boolean, default: true }, // staff accounts start unverified until an admin approves them
  active: { type: Boolean, default: true },
  consent: { terms: { type: Date, default: null }, ai: { type: Date, default: null } },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  username: { type: String, lowercase: true, trim: true, unique: true, sparse: true, match: /^[a-z0-9._]{3,30}$/ },
  phone: { type: String, required: true, unique: true, match: /^\d{10}$/ },
  password: { type: String, required: true, minlength: 6, select: false },
  language: { type: String, enum: ['en', 'hi', 'te', 'ta'], default: 'en' },
  village: { type: String, trim: true, default: '' },
  district: { type: String, trim: true, default: '' },
  caregiverPhone: { type: String, default: '' },
  facility: { type: String, trim: true, default: '' },
  specialty: { type: String, trim: true, default: '' },
  specialties: { type: [String], default: [] },
  age: Number,
  condition: { type: String, default: '' },
  symptoms: { type: [String], default: [] },
  assignmentReason: { type: String, default: '' },
  lastVisit: Date,
  assignedWorker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  assignedDoctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
}, { timestamps: true });

userSchema.plugin(jsonPlugin);
userSchema.pre('save', async function hash(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
userSchema.methods.matches = function matches(plain) { return bcrypt.compare(plain, this.password); };

export default mongoose.model('User', userSchema);
