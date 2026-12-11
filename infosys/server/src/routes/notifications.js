import { Router } from 'express';
import Notification from '../models/Notification.js';
import { protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';

const r = Router();
r.use(protect);

r.get('/', asyncH(async (req, res) => {
  res.json({ notifications: await Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(50) });
}));

// POST /api/notifications/caregiver { message } : queue a message to the patient's caregiver.
// Plug an SMS gateway (Twilio, MSG91) in sendSms() to deliver it.
r.post('/caregiver', asyncH(async (req, res) => {
  const toPhone = (req.body?.phone && String(req.body.phone).trim()) || req.user.caregiverPhone;
  if (!toPhone) throw new HttpError(400, 'Add a caregiver number in Profile or enter one in the alert box.');
  const message = String(req.body?.message || `${req.user.name} may have missed a medicine dose.`).slice(0, 300);
  const n = await Notification.create({ user: req.user.id, type: 'caregiver', message, toPhone });
  console.log(`[SMS placeholder] to ${n.toPhone}: ${n.message}`);
  res.status(201).json({ notification: n });
}));

export default r;
