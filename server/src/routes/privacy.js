import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import User from '../models/User.js';
import Document from '../models/Document.js';
import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';
import Notification from '../models/Notification.js';
import Visit from '../models/Visit.js';
import AuditLog from '../models/AuditLog.js';
import VoiceMessage from '../models/VoiceMessage.js';
import { protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';

const r = Router();
r.use(protect);

// GET /api/me/export : everything stored about the user, as a JSON download
r.get('/export', asyncH(async (req, res) => {
  const id = req.user.id;
  const [documents, medications, doses, notifications, visits, access, voiceHistory] = await Promise.all([
    Document.find({ user: id }), Medication.find({ user: id }), DoseLog.find({ user: id }), Notification.find({ user: id }), Visit.find({ patient: id }), AuditLog.find({ patient: id }), VoiceMessage.find({ user: id }).sort({ createdAt: 1 }),
  ]);
  res.setHeader('Content-Disposition', 'attachment; filename="my-swasthya-setu-data.json"');
  res.json({ exportedAt: new Date().toISOString(), profile: req.user, documents, medications, doseLogs: doses, notifications, visits, accessLog: access, voiceHistory });
}));

// GET /api/me/access-log : who looked at my records
r.get('/access-log', asyncH(async (req, res) => {
  res.json({ log: await AuditLog.find({ patient: req.user.id }).sort({ createdAt: -1 }).limit(50) });
}));

// DELETE /api/me { password } : permanently deletes the account and its data
r.delete('/', asyncH(async (req, res) => {
  if (req.user.role === 'admin') throw new HttpError(400, 'Administrator accounts cannot be deleted here.');
  const u = await User.findById(req.user.id).select('+password');
  if (!(await u.matches(String(req.body?.password || '')))) throw new HttpError(401, 'Password is incorrect.');
  const docs = await Document.find({ user: u.id });
  docs.forEach((d) => d.filePath && fs.unlink(path.resolve('uploads', d.filePath), () => {}));
  await Promise.all([Document.deleteMany({ user: u.id }), Medication.deleteMany({ user: u.id }), DoseLog.deleteMany({ user: u.id }), Notification.deleteMany({ user: u.id }),
    Visit.deleteMany({ patient: u.id }), AuditLog.deleteMany({ patient: u.id }), VoiceMessage.deleteMany({ user: u.id })]);
  await User.deleteOne({ _id: u.id });
  res.json({ ok: true });
}));

export default r;
