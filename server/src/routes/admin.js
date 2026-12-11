import { Router } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Document from '../models/Document.js';
import Medication from '../models/Medication.js';
import TranslationLog from '../models/TranslationLog.js';
import CareRequest from '../models/CareRequest.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { adherenceFor } from '../services/adherence.js';
import { briefUser } from '../services/hierarchy.js';

const r = Router();
r.use(protect, restrictTo('admin'));

r.get('/analytics', asyncH(async (_req, res) => {
  const [patients, workers, doctors, documents, medications, translations, pendingRequests] = await Promise.all([
    User.countDocuments({ role: 'patient' }), User.countDocuments({ role: 'worker' }), User.countDocuments({ role: 'doctor' }),
    Document.countDocuments(), Medication.countDocuments(), TranslationLog.countDocuments(),
    CareRequest.countDocuments({ status: 'pending' }),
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
    totals: { patients, workers, doctors, documents, medications, translations, adherence, pendingRequests },
    byLang, week,
    status: [['API server', 'Running'], ['Database', mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'],
             ['Translation service', 'Rule-based engine'], ['Speech service', 'Browser speech']],
  });
}));

r.get('/hierarchy', asyncH(async (_req, res) => {
  const [doctors, workers, patients, requests] = await Promise.all([
    User.find({ role: 'doctor' }).sort({ name: 1 }).select('name username phone facility village district specialty specialties verified active'),
    User.find({ role: 'worker' }).sort({ name: 1 }).select('name username phone facility village district specialty specialties verified active assignedDoctor')
      .populate('assignedDoctor', 'name username phone facility village district role specialty specialties'),
    User.find({ role: 'patient' }).sort({ name: 1 }).select('name username phone village district age condition symptoms assignmentReason verified active assignedWorker')
      .populate({
        path: 'assignedWorker',
        select: 'name username phone facility village district role specialty specialties assignedDoctor',
        populate: { path: 'assignedDoctor', select: 'name username phone facility village district role specialty specialties' },
      }),
    CareRequest.find({ status: 'pending' }).sort({ createdAt: -1 }).limit(50)
      .populate('user', 'name username phone role')
      .populate('targetWorker', 'name username phone'),
  ]);

  const workerByDoctor = new Map();
  workers.forEach((w) => {
    if (w.assignedDoctor?._id) workerByDoctor.set(String(w.assignedDoctor._id), briefUser(w));
  });

  res.json({
    doctors: doctors.map((d) => ({ ...d.toJSON(), healthWorker: workerByDoctor.get(String(d._id)) || null })),
    workers: workers.map((w) => ({
      ...w.toJSON(),
      assignedDoctorId: w.assignedDoctor?._id ? String(w.assignedDoctor._id) : '',
      doctor: w.assignedDoctor ? briefUser(w.assignedDoctor) : null,
    })),
    patients: patients.map((p) => ({
      ...p.toJSON(),
      assignedWorkerId: p.assignedWorker?._id ? String(p.assignedWorker._id) : '',
      healthWorker: p.assignedWorker ? briefUser(p.assignedWorker) : null,
      doctor: p.assignedWorker?.assignedDoctor ? briefUser(p.assignedWorker.assignedDoctor) : null,
    })),
    requests,
  });
}));

r.get('/users', asyncH(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const filter = {};
  if (['patient', 'worker', 'doctor', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (q) { const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); filter.$or = [{ name: re }, { username: re }, { phone: re }, { village: re }]; }
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .limit(200)
    .populate({
      path: 'assignedWorker',
      select: 'name username phone facility village role assignedDoctor',
      populate: { path: 'assignedDoctor', select: 'name username phone facility village role' },
    })
    .populate('assignedDoctor', 'name username phone facility village role');

  const workers = await User.find({ role: 'worker', assignedDoctor: { $ne: null } }).select('name username phone facility village role assignedDoctor');
  const workerByDoctor = new Map();
  workers.forEach((w) => workerByDoctor.set(String(w.assignedDoctor), briefUser(w)));

  res.json({
    users: users.map((u) => {
      const json = u.toJSON();
      if (u.role === 'patient') {
        json.assignedWorkerId = u.assignedWorker?._id ? String(u.assignedWorker._id) : '';
        json.healthWorker = u.assignedWorker ? briefUser(u.assignedWorker) : null;
        json.doctor = u.assignedWorker?.assignedDoctor ? briefUser(u.assignedWorker.assignedDoctor) : null;
      } else if (u.role === 'worker') {
        json.assignedDoctorId = u.assignedDoctor?._id ? String(u.assignedDoctor._id) : '';
        json.doctor = u.assignedDoctor ? briefUser(u.assignedDoctor) : null;
      } else if (u.role === 'doctor') {
        json.healthWorker = workerByDoctor.get(String(u._id)) || null;
      }
      return json;
    }),
  });
}));

// PUT /api/admin/assign-patient/:patientId { workerId }
r.put('/assign-patient/:patientId', asyncH(async (req, res) => {
  const patient = await User.findOne({ _id: req.params.patientId, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Patient not found.');

  const workerId = req.body?.workerId ? String(req.body.workerId).trim() : '';
  if (!workerId) {
    patient.assignedWorker = null;
    await patient.save();
    return res.json({ patient, healthWorker: null, doctor: null });
  }

  const worker = await User.findOne({ _id: workerId, role: 'worker' }).populate('assignedDoctor', 'name username phone facility village district role');
  if (!worker) throw new HttpError(404, 'Health worker not found.');

  patient.assignedWorker = worker._id;
  patient.assignmentReason = `Assigned by administrator to ${worker.name}${worker.assignedDoctor ? ` → ${worker.assignedDoctor.name}` : ''}.`;
  await patient.save();
  res.json({
    patient,
    healthWorker: briefUser(worker),
    doctor: worker.assignedDoctor ? briefUser(worker.assignedDoctor) : null,
  });
}));

// PUT /api/admin/assign-worker/:workerId { doctorId } : enforces 1-to-1 (each doctor has one health worker)
r.put('/assign-worker/:workerId', asyncH(async (req, res) => {
  const worker = await User.findOne({ _id: req.params.workerId, role: 'worker' });
  if (!worker) throw new HttpError(404, 'Health worker not found.');

  const doctorId = req.body?.doctorId ? String(req.body.doctorId).trim() : '';
  if (!doctorId) {
    worker.assignedDoctor = null;
    await worker.save();
    return res.json({ worker, doctor: null });
  }

  const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
  if (!doctor) throw new HttpError(404, 'Doctor not found.');

  // Ensure each doctor has at most one health worker.
  await User.updateMany(
    { role: 'worker', assignedDoctor: doctor._id, _id: { $ne: worker._id } },
    { $set: { assignedDoctor: null } }
  );

  worker.assignedDoctor = doctor._id;
  await worker.save();
  res.json({ worker, doctor: briefUser(doctor) });
}));

r.put('/users/:id', asyncH(async (req, res) => {
  const u = await User.findById(req.params.id).select('+password');
  if (!u) return res.status(404).json({ message: 'User not found.' });
  if (u.id === req.user.id && (req.body?.active === false || req.body?.verified === false)) {
    return res.status(400).json({ message: 'You cannot disable your own account here.' });
  }
  if (typeof req.body?.verified === 'boolean') u.verified = req.body.verified;
  if (typeof req.body?.active === 'boolean') u.active = req.body.active;
  if (typeof req.body?.newPassword === 'string' && req.body.newPassword.trim()) {
    if (req.body.newPassword.trim().length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    u.password = req.body.newPassword.trim();
    await CareRequest.updateMany(
      { user: u._id, type: 'password_reset', status: 'pending' },
      { $set: { status: 'resolved', resolvedBy: req.user._id, resolvedAt: new Date(), responseNote: 'Password reset by admin' } }
    );
  }
  await u.save();
  res.json({ user: u });
}));

r.put('/requests/:id', asyncH(async (req, res) => {
  const reqDoc = await CareRequest.findById(req.params.id);
  if (!reqDoc) throw new HttpError(404, 'Request not found.');
  const allowed = ['pending', 'scheduled', 'completed', 'resolved'];
  if (allowed.includes(req.body?.status)) reqDoc.status = req.body.status;
  if (typeof req.body?.responseNote === 'string') reqDoc.responseNote = req.body.responseNote.trim().slice(0, 400);
  if (['completed', 'resolved'].includes(reqDoc.status)) {
    reqDoc.resolvedBy = req.user._id;
    reqDoc.resolvedAt = new Date();
  }
  await reqDoc.save();
  res.json({ request: reqDoc });
}));

export default r;
