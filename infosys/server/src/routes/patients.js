import { Router } from 'express';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { adherenceFor } from '../services/adherence.js';
import { EDU } from '../data/kb.js';
import Medication from '../models/Medication.js';
import Document from '../models/Document.js';
import Visit from '../models/Visit.js';
import { audit } from '../services/audit.js';

const r = Router();
r.use(protect, restrictTo('worker', 'doctor', 'admin'));

// GET /api/patients?q=text
r.get('/', asyncH(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const filter = { role: 'patient' };
  if (q) {
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: re }, { village: re }, { condition: re }];
  }
  const patients = await User.find(filter).sort({ name: 1 }).limit(200);
  const adh = await adherenceFor(patients.map((p) => p._id));
  res.json({ patients: patients.map((p) => ({ ...p.toJSON(), adherence: adh[String(p._id)] })) });
}));

// POST /api/patients/:id/tips { category } : sends health content in the patient's language
r.post('/:id/tips', asyncH(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Patient not found.');
  const cat = EDU[req.body?.category] ? req.body.category : 'Prevention';
  const tips = EDU[cat].map((t) => t[patient.language] || t.en).join(' ');
  const n = await Notification.create({ user: patient.id, type: 'tips', message: tips, toPhone: patient.phone });
  res.status(201).json({ notification: n, language: patient.language });
}));

// GET /api/patients/:id/overview : current medicines, recent records and visits (for doctors and health workers)
r.get('/:id/overview', asyncH(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Patient not found.');
  audit(req.user, 'Viewed medicines, records and visits', patient.id);
  const [medications, documents, visits, adh] = await Promise.all([
    Medication.find({ user: patient.id }).sort({ createdAt: -1 }).limit(30),
    Document.find({ user: patient.id }).sort({ createdAt: -1 }).limit(5),
    Visit.find({ patient: patient.id }).sort({ createdAt: -1 }).limit(5),
    adherenceFor([patient._id]),
  ]);
  res.json({ patient, medications, documents, visits, adherence: adh[String(patient._id)] });
}));

export default r;
