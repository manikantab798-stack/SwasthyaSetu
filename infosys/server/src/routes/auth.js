import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import User from '../models/User.js';
import { signToken, protect } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many attempts. Try again in a few minutes.' } });
const LANGS = ['en', 'hi', 'te', 'ta'];
const str = (v, max = 100) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const USERNAME = /^[a-z0-9._]{3,30}$/;
const esc = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

r.post('/register', limiter, asyncH(async (req, res) => {
  const b = req.body || {};
  const role = ['worker', 'doctor'].includes(b.role) ? b.role : 'patient'; // admin accounts cannot be self-registered
  const username = str(b.username).toLowerCase();
  if (b.acceptTerms !== true) throw new HttpError(400, 'Please accept the terms and privacy policy.');
  if (!str(b.name)) throw new HttpError(400, 'Name is required.');
  if (!USERNAME.test(username)) throw new HttpError(400, 'Username: 3 to 30 letters, numbers, dots or underscores.');
  if (!/^\d{10}$/.test(str(b.phone))) throw new HttpError(400, 'Enter a 10-digit mobile number.');
  if (str(b.password, 200).length < 6) throw new HttpError(400, 'Password needs at least 6 characters.');
  if (await User.exists({ username })) throw new HttpError(409, 'This username is taken. Choose another.');
  if (await User.exists({ phone: b.phone })) throw new HttpError(409, 'This phone number is already registered. Log in instead.');
  const user = await User.create({
    role, verified: role === 'patient', consent: { terms: new Date(), ai: null }, name: str(b.name, 80), username, phone: str(b.phone), password: str(b.password, 200),
    language: LANGS.includes(b.language) ? b.language : 'en',
    village: str(b.village), district: str(b.district), facility: str(b.facility),
    caregiverPhone: /^\d{10}$/.test(str(b.caregiverPhone)) ? b.caregiverPhone : '',
  });
  res.status(201).json({ token: signToken(user.id), user });
}));

// Login accepts a phone number OR a username (accounts created before usernames existed can also use their unique full name).
r.post('/login', limiter, asyncH(async (req, res) => {
  const idf = str(req.body?.identifier ?? req.body?.phone).toLowerCase();
  const password = str(req.body?.password, 200);
  if (!idf || !password) throw new HttpError(400, 'Enter your phone number or username, and your password.');
  const isPhone = /^\d{10}$/.test(idf);
  let user = await User.findOne(isPhone ? { phone: idf } : { username: idf }).select('+password');
  if (!user && !isPhone) {
    const byName = await User.find({ name: new RegExp(`^${esc(idf)}$`, 'i') }).select('+password').limit(2);
    if (byName.length === 1) user = byName[0];
  }
  if (!user || !(await user.matches(password))) throw new HttpError(401, 'Incorrect username, phone number or password.');
  res.json({ token: signToken(user.id), user });
}));

// PUT /api/auth/consent { terms?: true, ai?: boolean }
r.put('/consent', protect, asyncH(async (req, res) => {
  const u = req.user; const b = req.body || {};
  if (!u.consent) u.consent = {};
  if (b.terms === true && !u.consent.terms) u.consent.terms = new Date();
  if (typeof b.ai === 'boolean') u.consent.ai = b.ai ? new Date() : null;
  await u.save();
  res.json({ user: u });
}));

r.get('/me', protect, (req, res) => res.json({ user: req.user }));

r.put('/me', protect, asyncH(async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  if (b.name !== undefined && str(b.name)) u.name = str(b.name, 80);
  if (LANGS.includes(b.language)) u.language = b.language;
  if (b.village !== undefined) u.village = str(b.village);
  if (b.district !== undefined) u.district = str(b.district);
  if (b.caregiverPhone !== undefined) {
    if (b.caregiverPhone && !/^\d{10}$/.test(b.caregiverPhone)) throw new HttpError(400, 'Caregiver number must be 10 digits.');
    u.caregiverPhone = b.caregiverPhone;
  }
  await u.save();
  res.json({ user: u });
}));

export default r;
