import { Router } from 'express';
import User from '../models/User.js';
import CareRequest from '../models/CareRequest.js';
import Notification from '../models/Notification.js';
import Visit from '../models/Visit.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { enrichUserPayload } from '../services/hierarchy.js';
import { audit } from '../services/audit.js';

const r = Router();
r.use(protect);

const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// GET /api/care/my-team : current user's care team + patient's own requests & checkup visits
r.get('/my-team', asyncH(async (req, res) => {
  const enriched = await enrichUserPayload(req.user);
  const [requests, visits] = req.user.role === 'patient'
    ? await Promise.all([
        CareRequest.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20).populate('targetWorker', 'name phone facility'),
        Visit.find({ patient: req.user._id }).sort({ createdAt: -1 }).limit(10).populate('staff', 'name role phone facility'),
      ])
    : [[], []];
  res.json({ careTeam: enriched.careTeam || {}, requests, visits });
}));

// POST /api/care/checkup-request : patient requests a regular checkup or reaches out to their assigned health worker
r.post('/checkup-request', restrictTo('patient'), asyncH(async (req, res) => {
  if (!req.user.assignedWorker) {
    throw new HttpError(400, 'No health worker is assigned to your account yet. Please ask an administrator to assign one.');
  }
  const worker = await User.findById(req.user.assignedWorker);
  if (!worker) throw new HttpError(404, 'Assigned health worker was not found.');

  const preferredDate = str(req.body?.preferredDate, 20);
  const note = str(req.body?.note, 400);

  const request = await CareRequest.create({
    user: req.user._id,
    targetWorker: worker._id,
    type: 'checkup',
    status: 'pending',
    preferredDate,
    note: note || 'Regular checkup requested.',
  });

  await Notification.create({
    user: worker._id,
    type: 'checkup',
    message: `${req.user.name} (${req.user.phone}) requested a checkup${preferredDate ? ` on ${preferredDate}` : ''}.`,
    toPhone: worker.phone,
  });

  res.status(201).json({ request });
}));

// GET /api/care/requests : health worker views requests from their assigned patients (admin sees all)
r.get('/requests', restrictTo('worker', 'admin'), asyncH(async (req, res) => {
  const filter = req.user.role === 'worker'
    ? { targetWorker: req.user._id }
    : {};
  const requests = await CareRequest.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('user', 'name username phone village condition age')
    .populate('targetWorker', 'name phone');
  res.json({ requests });
}));

// PUT /api/care/requests/:id : update request status / response note
r.put('/requests/:id', restrictTo('worker', 'admin'), asyncH(async (req, res) => {
  const reqDoc = await CareRequest.findById(req.params.id);
  if (!reqDoc) throw new HttpError(404, 'Request not found.');
  if (req.user.role === 'worker' && String(reqDoc.targetWorker) !== String(req.user._id)) {
    throw new HttpError(403, 'This request is not assigned to you.');
  }
  const allowed = ['pending', 'scheduled', 'completed', 'resolved'];
  if (allowed.includes(req.body?.status)) reqDoc.status = req.body.status;
  if (req.body?.responseNote !== undefined) reqDoc.responseNote = str(req.body.responseNote, 400);
  if (['completed', 'resolved'].includes(reqDoc.status)) {
    reqDoc.resolvedBy = req.user._id;
    reqDoc.resolvedAt = new Date();
  }
  await reqDoc.save();

  if (reqDoc.type === 'checkup' && ['scheduled', 'completed'].includes(reqDoc.status)) {
    await Notification.create({
      user: reqDoc.user,
      type: 'checkup',
      message: `Your checkup request was marked "${reqDoc.status}" by ${req.user.name}.${reqDoc.responseNote ? ' Note: ' + reqDoc.responseNote : ''}`,
    });
  }

  res.json({ request: reqDoc });
}));

// POST /api/care/patients/:id/reset-password : health worker resets password for their assigned patient (admin can reset anyone)
r.post('/patients/:id/reset-password', restrictTo('worker', 'admin'), asyncH(async (req, res) => {
  const newPassword = str(req.body?.newPassword, 200);
  if (newPassword.length < 6) throw new HttpError(400, 'New password must be at least 6 characters.');

  const target = await User.findById(req.params.id).select('+password');
  if (!target) throw new HttpError(404, 'User not found.');
  if (req.user.role === 'worker') {
    if (target.role !== 'patient' || String(target.assignedWorker) !== String(req.user._id)) {
      throw new HttpError(403, 'You can only reset passwords for patients assigned to you.');
    }
  }

  target.password = newPassword;
  await target.save();

  await CareRequest.updateMany(
    { user: target._id, type: 'password_reset', status: 'pending' },
    { $set: { status: 'resolved', resolvedBy: req.user._id, resolvedAt: new Date(), responseNote: 'Password reset by ' + req.user.name } }
  );

  audit(req.user, 'Reset password for patient', target.id);
  res.json({ ok: true, message: `Password updated for ${target.name}.` });
}));

export default r;
