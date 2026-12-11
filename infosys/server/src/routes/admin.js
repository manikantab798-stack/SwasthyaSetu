import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Document from '../models/Document.js';
import Medication from '../models/Medication.js';
import TranslationLog from '../models/TranslationLog.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { asyncH } from '../middleware/misc.js';
import { adherenceFor } from '../services/adherence.js';

const r = Router();
r.use(protect, restrictTo('admin'));

r.get('/analytics', asyncH(async (_req, res) => {
  const [patients, workers, doctors, documents, medications, translations] = await Promise.all([
    User.countDocuments({ role: 'patient' }), User.countDocuments({ role: 'worker' }), User.countDocuments({ role: 'doctor' }),
    Document.countDocuments(), Medication.countDocuments(), TranslationLog.countDocuments(),
  ]);
  const byLangRaw = await TranslationLog.aggregate([{ $group: { _id: '$lang', n: { $sum: 1 } } }]);
  const names = { en: 'English', hi: 'Hindi', te: 'Telugu', ta: 'Tamil' };
  const byLang = Object.keys(names).map((k) => [names[k], byLangRaw.find((x) => x._id === k)?.n || 0]);

  const since = new Date(); since.setDate(since.getDate() - 6); since.setHours(0, 0, 0, 0);
  const perDay = await TranslationLog.aggregate([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: process.env.TZ || 'Asia/Kolkata' } }, n: { $sum: 1 } } },
  ]);
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toLocaleDateString('en-CA');
    week.push([d.toLocaleDateString('en-US', { weekday: 'short' }), perDay.find((x) => x._id === key)?.n || 0]);
  }
  const ids = (await User.find({ role: 'patient' }).select('_id')).map((u) => u._id);
  const adh = Object.values(await adherenceFor(ids)).filter((v) => v !== null);
  const adherence = adh.length ? Math.round(adh.reduce((a, b) => a + b, 0) / adh.length) : null;

  res.json({
    totals: { patients, workers, doctors, documents, medications, translations, adherence },
    byLang, week,
    status: [['API server', 'Running'], ['Database', mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'],
             ['Translation service', 'Rule-based engine'], ['Speech service', 'Browser speech']],
  });
}));

r.get('/users', asyncH(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const filter = {};
  if (['patient', 'worker', 'doctor', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (q) { const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); filter.$or = [{ name: re }, { username: re }, { phone: re }, { village: re }]; }
  res.json({ users: await User.find(filter).sort({ createdAt: -1 }).limit(200) });
}));

r.put('/users/:id', asyncH(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) return res.status(404).json({ message: 'User not found.' });
  if (u.id === req.user.id) return res.status(400).json({ message: 'You cannot change your own account here.' });
  if (typeof req.body?.verified === 'boolean') u.verified = req.body.verified;
  if (typeof req.body?.active === 'boolean') u.active = req.body.active;
  await u.save();
  res.json({ user: u });
}));

export default r;
