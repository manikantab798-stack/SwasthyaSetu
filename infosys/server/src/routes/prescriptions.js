import { Router } from 'express';
import User from '../models/User.js';
import Document from '../models/Document.js';
import Notification from '../models/Notification.js';
import { protect, restrictTo, requireVerified } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { audit } from '../services/audit.js';

const r = Router();
r.use(protect, restrictTo('doctor'), requireVerified);

const FORMS = { Tab: 'Tab.', Cap: 'Cap.', Syp: 'Syp.', Inj: 'Inj.', Oint: 'Oint.' };
const FREQ = /^(OD|BD|TDS|QID|HS|SOS|[0-4]-[0-4]-[0-4])$/;
const line = (s, max = 200) => String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

// POST /api/prescriptions { patientId, diagnosis, medicines:[{form,name,dose,freq,food,days}], advice:[..], followUpDays }
// Creates a prescription in the standard text format. The patient sees it in "Scan & records", explained in their language.
r.post('/', asyncH(async (req, res) => {
  const b = req.body || {};
  const patient = await User.findOne({ _id: b.patientId, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Choose a patient.');
  const meds = Array.isArray(b.medicines) ? b.medicines.slice(0, 20) : [];
  if (!meds.length) throw new HttpError(400, 'Add at least one medicine.');
  const rows = meds.map((m, i) => {
    const name = line(m.name, 40);
    if (!/^[A-Za-z0-9 .-]{2,40}$/.test(name)) throw new HttpError(400, `Medicine ${i + 1}: enter a valid name.`);
    if (!FREQ.test(m.freq || '')) throw new HttpError(400, `Medicine ${i + 1}: choose how often.`);
    const dose = line(m.dose, 20);
    if (dose && !/^\d+(\.\d+)?\s?(mg|mcg|g|ml|iu)$/i.test(dose)) throw new HttpError(400, `Medicine ${i + 1}: dose looks like 500 mg.`);
    const days = Number(m.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) throw new HttpError(400, `Medicine ${i + 1}: days must be 1 to 365.`);
    const food = m.food === 'before' ? ' before food' : m.food === 'after' ? ' after food' : '';
    return `${i + 1}) ${FORMS[m.form] || 'Tab.'} ${name}${dose ? ' ' + dose : ''} ${m.freq}${food} x ${days} days`;
  });
  const advice = (Array.isArray(b.advice) ? b.advice : []).map((a) => line(a)).filter(Boolean).slice(0, 8);
  const fu = Number(b.followUpDays);
  const d = new Date();
  const text = [
    `Dr. ${req.user.name.replace(/^dr\.?\s*/i, '')}${req.user.facility ? ', ' + req.user.facility : ''}`,
    `Patient Name: ${patient.name}${patient.age ? '    Age: ' + patient.age + ' Yrs' : ''}`,
    `Date: ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`,
    b.diagnosis ? `Dx: ${line(b.diagnosis)}` : null, 'Rx', ...rows,
    advice.length ? 'Advice:' : null, ...advice.map((a) => `- ${a}`),
    Number.isInteger(fu) && fu > 0 && fu <= 365 ? `Review after ${fu} days.` : null,
  ].filter(Boolean).join('\n');
  const doc = await Document.create({
    user: patient.id, type: 'Prescription', name: `Prescription from Dr. ${req.user.name.replace(/^dr\.?\s*/i, '')} ${d.toLocaleDateString('en-GB')}`,
    size: text.length, text, ocrMethod: 'doctor', createdBy: req.user.id, author: req.user.name,
  });
  audit(req.user, 'Wrote a prescription', patient.id);
  await Notification.create({ user: patient.id, type: 'prescription', message: `New prescription from ${req.user.name}.` });
  res.status(201).json({ document: doc, text });
}));

// GET /api/prescriptions : prescriptions I wrote
r.get('/', asyncH(async (req, res) => {
  const docs = await Document.find({ createdBy: req.user.id }).sort({ createdAt: -1 }).limit(30).populate('user', 'name village');
  res.json({ prescriptions: docs.map((x) => ({ ...x.toJSON(), patient: x.user ? { id: String(x.user._id), name: x.user.name, village: x.user.village } : null })) });
}));

export default r;
