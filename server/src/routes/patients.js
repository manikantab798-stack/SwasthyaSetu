import { Router } from 'express';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { adherenceFor, localDate } from '../services/adherence.js';
import { EDU } from '../data/kb.js';
import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';
import Document from '../models/Document.js';
import Visit from '../models/Visit.js';
import { audit } from '../services/audit.js';
import { briefUser, canAccessPatient, patientScopeFilter } from '../services/hierarchy.js';

const r = Router();
r.use(protect, restrictTo('worker', 'doctor', 'admin'));

// GET /api/patients?q=text
r.get('/', asyncH(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const filter = await patientScopeFilter(req.user);
  if (q) {
    const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: re }, { username: re }, { phone: re }, { village: re }, { condition: re }];
  }
  const patients = await User.find(filter)
    .sort({ name: 1 })
    .limit(200)
    .populate({
      path: 'assignedWorker',
      select: 'name username phone facility village district role assignedDoctor',
      populate: { path: 'assignedDoctor', select: 'name username phone facility village district role' },
    });
  const adh = await adherenceFor(patients.map((p) => p._id));
  res.json({
    patients: patients.map((p) => {
      const json = p.toJSON();
      const hw = p.assignedWorker ? briefUser(p.assignedWorker) : null;
      const doc = p.assignedWorker?.assignedDoctor ? briefUser(p.assignedWorker.assignedDoctor) : null;
      return { ...json, adherence: adh[String(p._id)], healthWorker: hw, doctor: doc };
    }),
  });
}));

// POST /api/patients/:id/tips { category } : sends health content in the patient's language
r.post('/:id/tips', asyncH(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Patient not found.');
  if (!(await canAccessPatient(req.user, patient))) throw new HttpError(403, 'This patient is not assigned to you.');
  const cat = EDU[req.body?.category] ? req.body.category : 'Prevention';
  const tips = EDU[cat].map((t) => t[patient.language] || t.en).join(' ');
  const n = await Notification.create({ user: patient.id, type: 'tips', message: tips, toPhone: patient.phone });
  res.status(201).json({ notification: n, language: patient.language });
}));

// GET /api/patients/:id/overview : current medicines, recent records and visits (for assigned doctor/worker or admin)
r.get('/:id/overview', asyncH(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: 'patient' }).populate({
    path: 'assignedWorker',
    select: 'name username phone facility village district role assignedDoctor',
    populate: { path: 'assignedDoctor', select: 'name username phone facility village district role' },
  });
  if (!patient) throw new HttpError(404, 'Patient not found.');
  if (!(await canAccessPatient(req.user, patient))) throw new HttpError(403, 'This patient is not assigned to you.');
  audit(req.user, 'Viewed medicines, records and visits', patient.id);
  const [medications, documents, visits, adh] = await Promise.all([
    Medication.find({ user: patient.id }).sort({ createdAt: -1 }).limit(30),
    Document.find({ user: patient.id }).sort({ createdAt: -1 }).limit(5),
    Visit.find({ patient: patient.id }).sort({ createdAt: -1 }).limit(5),
    adherenceFor([patient._id]),
  ]);
  const hw = patient.assignedWorker ? briefUser(patient.assignedWorker) : null;
  const doc = patient.assignedWorker?.assignedDoctor ? briefUser(patient.assignedWorker.assignedDoctor) : null;
  res.json({ patient: { ...patient.toJSON(), healthWorker: hw, doctor: doc }, medications, documents, visits, adherence: adh[String(patient._id)] });
}));

// PUT /api/patients/:id : doctor/worker/admin updates clinical profile (condition, age)
r.put('/:id', asyncH(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Patient not found.');
  if (!(await canAccessPatient(req.user, patient))) throw new HttpError(403, 'This patient is not assigned to you.');
  const b = req.body || {};
  if (typeof b.condition === 'string') patient.condition = b.condition.trim().slice(0, 200);
  if (b.age !== undefined && b.age !== '') {
    const age = Number(b.age);
    if (!Number.isFinite(age) || age < 0 || age > 120) throw new HttpError(400, 'Enter a valid age.');
    patient.age = age;
  }
  await patient.save();
  audit(req.user, 'Updated patient clinical profile', patient.id);
  res.json({ patient });
}));

// POST /api/patients/:id/medications : doctor manages patient medication schedule
r.post('/:id/medications', restrictTo('doctor', 'admin'), asyncH(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Patient not found.');
  if (!(await canAccessPatient(req.user, patient))) throw new HttpError(403, 'This patient is not assigned to you.');
  const b = req.body || {};
  const name = typeof b.name === 'string' ? b.name.trim().slice(0, 80) : '';
  if (!name) throw new HttpError(400, 'Medicine name is required.');
  const times = Array.isArray(b.times) && b.times.length ? b.times.filter((t) => /^\d{2}:\d{2}$/.test(t)) : ['08:00'];
  const med = await Medication.create({
    user: patient.id,
    name,
    dose: String(b.dose || '').trim().slice(0, 30),
    times: times.length ? times : ['08:00'],
    days: Number.isInteger(Number(b.days)) && Number(b.days) > 0 ? Number(b.days) : null,
    food: ['before', 'after'].includes(b.food) ? b.food : null,
    startedOn: localDate(),
  });
  audit(req.user, 'Added medication to patient schedule', patient.id);
  res.status(201).json({ medication: med });
}));

// DELETE /api/patients/:id/medications/:medId : doctor removes medication from patient schedule
r.delete('/:id/medications/:medId', restrictTo('doctor', 'admin'), asyncH(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.id, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Patient not found.');
  if (!(await canAccessPatient(req.user, patient))) throw new HttpError(403, 'This patient is not assigned to you.');
  const med = await Medication.findOneAndDelete({ _id: req.params.medId, user: patient.id });
  if (!med) throw new HttpError(404, 'Medicine not found.');
  await DoseLog.deleteMany({ medication: med.id });
  audit(req.user, 'Removed medication from patient schedule', patient.id);
  res.json({ ok: true });
}));

export default r;
