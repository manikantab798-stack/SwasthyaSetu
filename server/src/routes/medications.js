import { Router } from 'express';
import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';
import { protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { localDate } from '../services/adherence.js';

const r = Router();
r.use(protect);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}$/;

const clean = (m) => {
  if (!m || typeof m.name !== 'string' || !m.name.trim()) throw new HttpError(400, 'Medicine name is required.');
  const times = Array.isArray(m.times) ? m.times : [];
  if (!times.length || !times.every((t) => TIME.test(t))) throw new HttpError(400, 'Give at least one time, like 08:00.');
  return {
    name: m.name.trim().slice(0, 80), dose: String(m.dose || '').slice(0, 30), times,
    days: Number.isInteger(m.days) && m.days > 0 ? m.days : null,
    food: ['before', 'after'].includes(m.food) ? m.food : null,
    startedOn: DATE.test(m.startedOn || '') ? m.startedOn : localDate(),
  };
};

r.get('/', asyncH(async (req, res) => {
  res.json({ medications: await Medication.find({ user: req.user.id }).sort({ createdAt: -1 }) });
}));

// POST /api/medications { items: [...] } or a single medicine object
r.post('/', asyncH(async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [req.body];
  if (items.length > 30) throw new HttpError(400, 'Too many medicines at once.');
  const docs = await Medication.insertMany(items.map((m) => ({ ...clean(m), user: req.user.id })));
  res.status(201).json({ medications: docs });
}));

r.delete('/:id', asyncH(async (req, res) => {
  const m = await Medication.findOneAndDelete({ _id: req.params.id, user: req.user.id });
  if (!m) throw new HttpError(404, 'Medicine not found.');
  await DoseLog.deleteMany({ medication: m.id });
  res.json({ ok: true });
}));

// GET /api/medications/doses?date=YYYY-MM-DD -> { doses: { "medId|date|time": "taken" } }
r.get('/doses', asyncH(async (req, res) => {
  const date = DATE.test(req.query.date || '') ? req.query.date : localDate();
  const logs = await DoseLog.find({ user: req.user.id, date });
  res.json({ doses: Object.fromEntries(logs.map((l) => [`${l.medication}|${l.date}|${l.time}`, l.status])) });
}));

// POST /api/medications/:id/doses { date, time, status }
r.post('/:id/doses', asyncH(async (req, res) => {
  const { date, time, status } = req.body || {};
  if (!DATE.test(date || '') || !TIME.test(time || '')) throw new HttpError(400, 'Invalid date or time.');
  const med = await Medication.findOne({ _id: req.params.id, user: req.user.id });
  if (!med) throw new HttpError(404, 'Medicine not found.');
  if (!med.times.includes(time)) throw new HttpError(400, 'That time is not in this medicine\'s schedule.');
  const log = await DoseLog.findOneAndUpdate(
    { medication: med.id, date, time },
    { user: req.user.id, status: status === 'skipped' ? 'skipped' : 'taken' },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.json({ dose: log });
}));

export default r;
