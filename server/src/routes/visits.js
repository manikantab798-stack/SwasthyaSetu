import { Router } from 'express';
import Visit from '../models/Visit.js';
import User from '../models/User.js';
import { protect, restrictTo, requireVerified } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { localDate } from '../services/adherence.js';
import { audit } from '../services/audit.js';
import { canAccessPatient, patientScopeFilter } from '../services/hierarchy.js';

const r = Router();
r.use(protect, restrictTo('worker', 'doctor'), requireVerified);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// POST /api/visits : record a home or clinic visit
r.post('/', asyncH(async (req, res) => {
  const b = req.body || {};
  const patient = await User.findOne({ _id: b.patientId, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Choose a patient.');
  if (!(await canAccessPatient(req.user, patient))) throw new HttpError(403, 'This patient is not assigned to you.');
  if (b.bp && !/^\d{2,3}\/\d{2,3}$/.test(b.bp)) throw new HttpError(400, 'Blood pressure looks like 120/80.');
  const num = (v) => (v === '' || v == null ? null : Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : undefined);
  const sugar = num(b.sugar), weight = num(b.weight);
  if (sugar === undefined || weight === undefined) throw new HttpError(400, 'Sugar and weight must be numbers.');
  const visit = await Visit.create({
    patient: patient.id, staff: req.user.id, date: localDate(), bp: b.bp || '', sugar, weight,
    notes: String(b.notes || '').slice(0, 1000), nextVisit: DATE.test(b.nextVisit || '') ? b.nextVisit : '',
  });
  audit(req.user, 'Recorded a visit', patient.id);
  await User.updateOne({ _id: patient.id }, { $set: { lastVisit: new Date() } });
  res.status(201).json({ visit });
}));

// GET /api/visits : my recent visits
r.get('/', asyncH(async (req, res) => {
  const visits = await Visit.find({ staff: req.user.id }).sort({ createdAt: -1 }).limit(50).populate('patient', 'name village');
  res.json({ visits: visits.map((v) => ({ ...v.toJSON(), patient: v.patient ? { id: String(v.patient._id), name: v.patient.name, village: v.patient.village } : null })) });
}));

// GET /api/visits/due : patients whose next visit is today, overdue or within 3 days
r.get('/due', asyncH(async (req, res) => {
  const scopedIds = (await User.find(await patientScopeFilter(req.user)).select('_id')).map((u) => u._id);
  const visits = await Visit.find({ patient: { $in: scopedIds } }).sort({ createdAt: -1 }).limit(300).populate('patient', 'name village');
  const seen = new Set(); const due = [];
  const limit = new Date(); limit.setDate(limit.getDate() + 3); const limitStr = localDate(limit);
  for (const v of visits) {
    if (!v.patient || seen.has(String(v.patient._id))) continue;
    seen.add(String(v.patient._id));
    if (v.nextVisit && v.nextVisit <= limitStr) due.push({ patient: { id: String(v.patient._id), name: v.patient.name, village: v.patient.village }, nextVisit: v.nextVisit, overdue: v.nextVisit < localDate() });
  }
  res.json({ due: due.sort((a, b) => a.nextVisit.localeCompare(b.nextVisit)) });
}));

export default r;
