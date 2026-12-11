import { Router } from 'express';
import User from '../models/User.js';
import Document from '../models/Document.js';
import Medication from '../models/Medication.js';
import Notification from '../models/Notification.js';
import { protect, restrictTo, requireVerified } from '../middleware/auth.js';
import { asyncH, HttpError } from '../middleware/misc.js';
import { audit } from '../services/audit.js';
import { canAccessPatient } from '../services/hierarchy.js';
import { localDate } from '../services/adherence.js';

const r = Router();
r.use(protect, restrictTo('doctor'), requireVerified);

const FORMS = { Tab: 'Tab.', Cap: 'Cap.', Syp: 'Syp.', Inj: 'Inj.', Oint: 'Oint.' };
const FREQ = /^(OD|BD|TDS|QID|HS|SOS|[0-4]-[0-4]-[0-4])$/;
const line = (s, max = 200) => String(s || '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

function timesForFreq(freq) {
  if (freq === 'OD') return ['08:00'];
  if (freq === 'BD') return ['08:00', '20:00'];
  if (freq === 'TDS') return ['08:00', '14:00', '20:00'];
  if (freq === 'QID') return ['08:00', '12:00', '16:00', '20:00'];
  if (freq === 'HS') return ['21:00'];
  if (freq === 'SOS') return ['08:00'];
  const parts = freq.split('-').map(Number);
  if (parts.length === 3) {
    const out = [];
    if (parts[0] > 0) out.push('08:00');
    if (parts[1] > 0) out.push('14:00');
    if (parts[2] > 0) out.push('20:00');
    if (out.length) return out;
  }
  return ['08:00'];
}

// POST /api/prescriptions { patientId, diagnosis, medicines:[{form,name,dose,freq,food,days}], advice:[..], followUpDays, addToSchedule }
// Creates a prescription in the standard text format. The patient sees it in "Scan & records", explained in their language.
r.post('/', asyncH(async (req, res) => {
  const b = req.body || {};
  const patient = await User.findOne({ _id: b.patientId, role: 'patient' });
  if (!patient) throw new HttpError(404, 'Choose a patient.');
  if (!(await canAccessPatient(req.user, patient))) {
    throw new HttpError(403, 'You can only prescribe for patients assigned to your care team.');
  }
  const meds = Array.isArray(b.medicines) ? b.medicines.slice(0, 20) : [];
  if (!meds.length) throw new HttpError(400, 'Add at least one medicine.');
  const normalized = meds.map((m, i) => {
    const name = line(m.name, 40);
    if (!/^[A-Za-z0-9 .-]{2,40}$/.test(name)) throw new HttpError(400, `Medicine ${i + 1}: enter a valid name.`);
    if (!FREQ.test(m.freq || '')) throw new HttpError(400, `Medicine ${i + 1}: choose how often.`);
    const dose = line(m.dose, 20);
    if (dose && !/^\d+(\.\d+)?\s?(mg|mcg|g|ml|iu|%|drops?|puffs?|tsp|tabs?|caps?)$/i.test(dose)) throw new HttpError(400, `Medicine ${i + 1}: dose looks like 500 mg.`);
    const days = Number(m.days);
    if (!Number.isInteger(days) || days < 1 || days > 365) throw new HttpError(400, `Medicine ${i + 1}: days must be 1 to 365.`);
    const food = m.food === 'before' ? ' before food' : m.food === 'after' ? ' after food' : '';
    return {
      text: `${i + 1}) ${FORMS[m.form] || 'Tab.'} ${name}${dose ? ' ' + dose : ''} ${m.freq}${food} x ${days} days`,
      name,
      dose,
      freq: m.freq,
      food: ['before', 'after'].includes(m.food) ? m.food : null,
      days,
    };
  });
  const advice = (Array.isArray(b.advice) ? b.advice : []).map((a) => line(a)).filter(Boolean).slice(0, 8);
  const fu = Number(b.followUpDays);
  const d = new Date();
  const text = [
    `Dr. ${req.user.name.replace(/^dr\.?\s*/i, '')}${req.user.facility ? ', ' + req.user.facility : ''}`,
    `Patient Name: ${patient.name}${patient.age ? '    Age: ' + patient.age + ' Yrs' : ''}`,
    `Date: ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`,
    b.diagnosis ? `Dx: ${line(b.diagnosis)}` : null, 'Rx', ...normalized.map((x) => x.text),
    advice.length ? 'Advice:' : null, ...advice.map((a) => `- ${a}`),
    Number.isInteger(fu) && fu > 0 && fu <= 365 ? `Review after ${fu} days.` : null,
  ].filter(Boolean).join('\n');
  const doc = await Document.create({
    user: patient.id, type: 'Prescription', name: `Prescription from Dr. ${req.user.name.replace(/^dr\.?\s*/i, '')} ${d.toLocaleDateString('en-GB')}`,
    size: text.length, text, ocrMethod: 'doctor', createdBy: req.user.id, author: req.user.name,
  });

  if (b.addToSchedule !== false) {
    const startedOn = localDate();
    await Medication.insertMany(normalized.map((m) => ({
      user: patient.id,
      name: m.name,
      dose: m.dose,
      times: timesForFreq(m.freq),
      days: m.days,
      food: m.food,
      startedOn,
    })));
  }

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
