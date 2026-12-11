import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import CareRequest from '../models/CareRequest.js';
import Notification from '../models/Notification.js';
import { signToken, protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { SYMPTOMS_LIST } from '../data/symptoms.js';
import {
  briefUser,
  enrichUserPayload,
  assignPatientBySymptoms,
  CLINICAL_SPECIALTIES,
} from '../services/hierarchy.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many attempts. Try again in a few minutes.' } });
const LANGS = ['en', 'hi', 'te', 'ta'];
const ROLES = ['patient', 'worker', 'doctor'];
const str = (v, max = 100) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const USERNAME = /^[a-z0-9._]{3,30}$/;
const esc = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findByIdentifier(raw) {
  const idf = str(raw).toLowerCase();
  if (!idf) return null;
  const isPhone = /^\d{10}$/.test(idf);
  let user = await User.findOne(isPhone ? { phone: idf } : { username: idf }).select('+password');
  if (!user && !isPhone) {
    const byName = await User.find({ name: new RegExp(`^${esc(idf)}$`, 'i') }).select('+password').limit(2);
    if (byName.length === 1) user = byName[0];
  }
  return user;
}

// Public care options for patient symptom-based matching & worker/doctor specialty registration
r.get('/care-options', asyncH(async (req, res) => {
  const lang = LANGS.includes(req.query.lang) ? req.query.lang : 'en';
  const workers = await User.find({ role: 'worker', active: { $ne: false }, verified: { $ne: false } })
    .sort({ name: 1 })
    .select('name username phone facility village district specialty specialties assignedDoctor')
    .populate('assignedDoctor', 'name facility village district specialty specialties role');

  res.json({
    symptoms: SYMPTOMS_LIST.map((s) => ({
      id: s.id,
      category: s.category,
      severity: s.severity,
      title: s.title[lang] || s.title.en,
    })),
    specialties: CLINICAL_SPECIALTIES,
    workers: workers.map((w) => ({
      id: String(w._id),
      name: w.name,
      village: w.village || '',
      facility: w.facility || '',
      specialty: w.specialty || '',
      doctor: w.assignedDoctor ? briefUser(w.assignedDoctor) : null,
    })),
  });
}));

r.post('/register', limiter, asyncH(async (req, res) => {
  const b = req.body || {};
  if (b.role === 'admin') throw new HttpError(403, 'Administrator account cannot be registered. Only one system admin is allowed.');
  const role = ROLES.includes(b.role) ? b.role : 'patient';
  const username = str(b.username).toLowerCase();
  if (b.acceptTerms !== true) throw new HttpError(400, 'Please accept the terms and privacy policy.');
  if (!str(b.name)) throw new HttpError(400, 'Name is required.');
  if (!USERNAME.test(username)) throw new HttpError(400, 'Username: 3 to 30 letters, numbers, dots or underscores.');
  if (!/^\d{10}$/.test(str(b.phone))) throw new HttpError(400, 'Enter a 10-digit mobile number.');
  if (str(b.password, 200).length < 6) throw new HttpError(400, 'Password needs at least 6 characters.');
  if (await User.exists({ username })) throw new HttpError(409, 'This username is taken. Choose another.');
  if (await User.exists({ phone: str(b.phone) })) throw new HttpError(409, 'This phone number is already registered. Log in instead.');

  const symptoms = Array.isArray(b.symptoms)
    ? b.symptoms.map((x) => str(x, 40)).filter(Boolean).slice(0, 10)
    : [];
  const conditionText = str(b.condition, 200);
  const symptomTitles = symptoms
    .map((id) => SYMPTOMS_LIST.find((s) => s.id === id)?.title.en)
    .filter(Boolean);
  const fullCondition = conditionText || symptomTitles.join(', ');
  const ageNum = b.age !== undefined && b.age !== '' && Number.isFinite(Number(b.age))
    ? Math.max(0, Math.min(120, Math.round(Number(b.age))))
    : undefined;

  const specEntry = CLINICAL_SPECIALTIES.find((s) => s.key === b.specialty || s.label === b.specialty);
  const specialty = specEntry ? specEntry.label : str(b.specialty, 120);
  const specialties = specEntry ? specEntry.tags : [];

  let assignment = { worker: null, doctor: null, reason: '' };
  if (role === 'patient') {
    assignment = await assignPatientBySymptoms({
      symptoms,
      condition: fullCondition,
      village: str(b.village),
      district: str(b.district),
      preferredWorkerId: b.preferredWorkerId || null,
    });
  }

  const user = await User.create({
    role,
    verified: role === 'patient',
    consent: { terms: new Date(), ai: null },
    name: str(b.name, 80),
    username,
    phone: str(b.phone),
    password: str(b.password, 200),
    language: LANGS.includes(b.language) ? b.language : 'en',
    village: str(b.village),
    district: str(b.district),
    facility: str(b.facility),
    caregiverPhone: /^\d{10}$/.test(str(b.caregiverPhone)) ? b.caregiverPhone : '',
    age: ageNum,
    condition: role === 'patient' ? fullCondition : '',
    symptoms: role === 'patient' ? symptoms : [],
    assignedWorker: assignment.worker ? assignment.worker._id : null,
    assignmentReason: assignment.reason || '',
    specialty: role === 'worker' || role === 'doctor' ? specialty : '',
    specialties: role === 'worker' || role === 'doctor' ? specialties : [],
  });

  if (role === 'patient' && assignment.worker) {
    await Notification.create({
      user: assignment.worker._id,
      type: 'assignment',
      message: `New patient ${user.name} (${user.phone}) assigned to you${fullCondition ? ` for: ${fullCondition}` : ''}.`,
      toPhone: assignment.worker.phone,
    });
  }

  res.status(201).json({
    token: signToken(user.id),
    user: await enrichUserPayload(user),
    assignment: {
      reason: assignment.reason,
      healthWorker: briefUser(assignment.worker),
      doctor: briefUser(assignment.doctor),
    },
  });
}));

// Unified login: accepts mobile number OR username with password for any role.
r.post('/login', limiter, asyncH(async (req, res) => {
  const raw = req.body?.identifier ?? req.body?.phone;
  const password = str(req.body?.password, 200);
  if (!str(raw) || !password) throw new HttpError(400, 'Enter your phone number or username, and your password.');
  const user = await findByIdentifier(raw);
  if (!user || !(await user.matches(password))) throw new HttpError(401, 'Incorrect username, phone number or password.');
  if (user.active === false) throw new HttpError(403, 'This account is disabled.');
  res.json({ token: signToken(user.id), user: await enrichUserPayload(user) });
}));

// Public forgot-password endpoint: patients reach out to their assigned health worker (staff go to admin).
r.post('/forgot-password', limiter, asyncH(async (req, res) => {
  const raw = req.body?.identifier ?? req.body?.phone;
  const note = str(req.body?.note, 300);
  if (!str(raw)) throw new HttpError(400, 'Enter your registered phone number or username.');
  const user = await findByIdentifier(raw);
  if (!user) throw new HttpError(404, 'No account found with that phone number or username.');

  let worker = null;
  if (user.role === 'patient' && user.assignedWorker) {
    worker = await User.findById(user.assignedWorker).select('name username phone facility village district role');
  }

  const existing = await CareRequest.findOne({ user: user._id, type: 'password_reset', status: 'pending' });
  if (!existing) {
    await CareRequest.create({
      user: user._id,
      targetWorker: worker ? worker._id : null,
      type: 'password_reset',
      status: 'pending',
      note: note || 'Forgot password — requested help from login screen.',
    });
    if (worker) {
      await Notification.create({
        user: worker._id,
        type: 'password-reset',
        message: `${user.name} (${user.phone}) requested a password reset.`,
        toPhone: worker.phone,
      });
    }
  }

  res.json({
    ok: true,
    role: user.role,
    healthWorker: briefUser(worker),
    message: worker
      ? `Password reset request sent to your health worker (${worker.name}). You can also call them at ${worker.phone}.`
      : 'Password reset request sent to the system administrator.',
  });
}));

// PUT /api/auth/consent { terms?: true, ai?: boolean }
r.put('/consent', protect, asyncH(async (req, res) => {
  const u = req.user; const b = req.body || {};
  if (!u.consent) u.consent = {};
  if (b.terms === true && !u.consent.terms) u.consent.terms = new Date();
  if (typeof b.ai === 'boolean') u.consent.ai = b.ai ? new Date() : null;
  await u.save();
  res.json({ user: await enrichUserPayload(u) });
}));

r.get('/me', protect, asyncH(async (req, res) => {
  res.json({ user: await enrichUserPayload(req.user) });
}));

r.put('/me', protect, asyncH(async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  if (b.name !== undefined && str(b.name)) u.name = str(b.name, 80);
  if (LANGS.includes(b.language)) u.language = b.language;
  if (b.village !== undefined) u.village = str(b.village);
  if (b.district !== undefined) u.district = str(b.district);
  if (b.facility !== undefined) u.facility = str(b.facility);
  if (b.caregiverPhone !== undefined) {
    if (b.caregiverPhone && !/^\d{10}$/.test(b.caregiverPhone)) throw new HttpError(400, 'Caregiver number must be 10 digits.');
    u.caregiverPhone = b.caregiverPhone;
  }
  await u.save();
  res.json({ user: await enrichUserPayload(u) });
}));

export default r;
