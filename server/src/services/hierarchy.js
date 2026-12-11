import User from '../models/User.js';
import { SYMPTOMS_LIST } from '../data/symptoms.js';

const BRIEF_FIELDS = 'name username phone facility village district role specialty specialties verified active';

export const CLINICAL_SPECIALTIES = [
  { key: 'general', label: 'General Medicine & Chronic Care (Fever, BP, Diabetes)', tags: ['general', 'fever', 'chronic'] },
  { key: 'maternal', label: 'Maternal, Child Health & Anemia', tags: ['maternal', 'pregnancy', 'anemia'] },
  { key: 'respiratory', label: 'Respiratory, Cough & Infection Care', tags: ['respiratory', 'fever', 'cough'] },
  { key: 'cardiac', label: 'Cardiac & Emergency Trauma Care', tags: ['chest', 'cardiac', 'emergency'] },
  { key: 'dental', label: 'Dental, Oral & Digestive Care', tags: ['dental', 'digestive', 'gastro'] },
];

const KEYWORD_TAGS = [
  [/chest|heart|angina|cardiac|bp|hypertension|stroke|snake|bleed|emergency|unconscious|breathless/i, ['chest', 'cardiac', 'emergency']],
  [/pregnan|maternal|anc|postnatal|delivery|baby|infant|child|anemia|iron|period|bleeding/i, ['maternal', 'pregnancy', 'anemia']],
  [/cough|cold|asthma|tb|tuberculosis|wheez|sputum|lung|throat|breath|respirat/i, ['respiratory', 'cough', 'fever']],
  [/tooth|gum|dental|mouth|jaw|diarrhea|loose motion|stomach|vomit|acid|ulcer|gastro|digest/i, ['dental', 'digestive', 'gastro']],
  [/fever|diabetes|sugar|thyroid|weakness|headache|joint|general|pain/i, ['general', 'fever', 'chronic']],
];

/**
 * Infers standardized clinical specialty tags from selected symptom IDs and free-text conditions.
 */
export function inferCategoriesFromSymptoms(symptoms = [], condition = '') {
  const tags = new Set();
  const list = Array.isArray(symptoms) ? symptoms : [];
  for (const id of list) {
    const found = SYMPTOMS_LIST.find((s) => s.id === id);
    if (found) {
      tags.add(found.category);
      if (found.id === 'chest_pain') tags.add('cardiac');
      if (found.id === 'toothache_dental') tags.add('dental');
      if (found.id === 'diarrhea_loose_motions') tags.add('gastro');
      if (found.id === 'pregnancy_warning_signs') tags.add('pregnancy');
    }
  }
  const text = String(condition || '').trim();
  if (text) {
    for (const [re, mapped] of KEYWORD_TAGS) {
      if (re.test(text)) mapped.forEach((t) => tags.add(t));
    }
  }
  return [...tags];
}

/**
 * Automatically chooses the best Health Worker (& mapped Doctor) for a patient
 * based on reported symptoms/condition, village/district proximity, and patient load.
 */
export async function assignPatientBySymptoms({ symptoms = [], condition = '', village = '', district = '', preferredWorkerId = null } = {}) {
  const workers = await User.find({ role: 'worker', active: { $ne: false }, verified: { $ne: false } })
    .populate('assignedDoctor', BRIEF_FIELDS);

  if (!workers.length) return { worker: null, doctor: null, reason: 'No active health worker available yet.', tags: [] };

  if (preferredWorkerId) {
    const manual = workers.find((w) => String(w._id) === String(preferredWorkerId));
    if (manual) {
      return {
        worker: manual,
        doctor: manual.assignedDoctor || null,
        reason: `Selected ${manual.name}${manual.assignedDoctor ? ` → ${manual.assignedDoctor.name}` : ''} at registration.`,
        tags: inferCategoriesFromSymptoms(symptoms, condition),
      };
    }
  }

  const tags = inferCategoriesFromSymptoms(symptoms, condition);
  const countsRaw = await User.aggregate([
    { $match: { role: 'patient', assignedWorker: { $ne: null } } },
    { $group: { _id: '$assignedWorker', count: { $sum: 1 } } },
  ]);
  const countByWorker = new Map(countsRaw.map((c) => [String(c._id), c.count]));

  const vLow = String(village || '').trim().toLowerCase();
  const dLow = String(district || '').trim().toLowerCase();

  let best = null;
  let bestScore = -Infinity;
  let bestMatches = [];

  for (const w of workers) {
    const doc = w.assignedDoctor;
    const teamTags = new Set([
      ...(Array.isArray(w.specialties) ? w.specialties : []),
      ...(doc && Array.isArray(doc.specialties) ? doc.specialties : []),
    ]);

    const matchedTags = tags.filter((tag) => teamTags.has(tag));
    let score = matchedTags.length * 50;
    if (doc) score += 20;
    if (vLow && w.village?.toLowerCase() === vLow) score += 12;
    else if (dLow && w.district?.toLowerCase() === dLow) score += 6;
    const load = countByWorker.get(String(w._id)) || 0;
    score -= load * 2;

    if (score > bestScore) {
      bestScore = score;
      best = w;
      bestMatches = matchedTags;
    }
  }

  if (!best) return { worker: null, doctor: null, reason: '', tags };

  const doc = best.assignedDoctor || null;
  let reason;
  if (bestMatches.length > 0 && doc) {
    reason = `Matched to ${doc.name} (${doc.specialty || bestMatches.join(', ')}) via ${best.name} based on your health symptoms.`;
  } else if (vLow && best.village?.toLowerCase() === vLow) {
    reason = `Matched to nearest ${best.village} care team (${best.name}${doc ? ` → ${doc.name}` : ''}).`;
  } else {
    reason = `Assigned to ${best.name}${doc ? ` → ${doc.name}` : ''} for primary health support.`;
  }

  return { worker: best, doctor: doc, reason, tags };
}

/**
 * Returns a clean summary object for a populated or raw user document.
 */
export function briefUser(u) {
  if (!u || typeof u !== 'object' || !u._id) return null;
  return {
    id: String(u._id),
    name: u.name,
    username: u.username || '',
    phone: u.phone,
    facility: u.facility || '',
    village: u.village || '',
    district: u.district || '',
    role: u.role,
    specialty: u.specialty || '',
    specialties: Array.isArray(u.specialties) ? u.specialties : [],
  };
}

/**
 * Finds the health worker(s) mapped to a doctor.
 */
export async function getDoctorWorkerIds(doctorId) {
  const workers = await User.find({ role: 'worker', assignedDoctor: doctorId }).select('_id');
  return workers.map((w) => w._id);
}

/**
 * Builds the Mongo filter restricting visible patients based on staff role.
 */
export async function patientScopeFilter(staffUser) {
  if (staffUser.role === 'admin') return { role: 'patient' };
  if (staffUser.role === 'worker') return { role: 'patient', assignedWorker: staffUser._id };
  if (staffUser.role === 'doctor') {
    const workerIds = await getDoctorWorkerIds(staffUser._id);
    return { role: 'patient', assignedWorker: { $in: workerIds } };
  }
  return { _id: null };
}

/**
 * Checks whether a staff user (admin, worker, or doctor) is allowed to access a patient.
 */
export async function canAccessPatient(staffUser, patient) {
  if (!staffUser || !patient || patient.role !== 'patient') return false;
  if (staffUser.role === 'admin') return true;
  if (staffUser.role === 'worker') {
    return !!patient.assignedWorker && String(patient.assignedWorker) === String(staffUser._id);
  }
  if (staffUser.role === 'doctor') {
    if (!patient.assignedWorker) return false;
    const workerIds = await getDoctorWorkerIds(staffUser._id);
    return workerIds.some((id) => String(id) === String(patient.assignedWorker));
  }
  return false;
}

/**
 * Enriches a User JSON payload with care-team relationships:
 * - patient: careTeam.healthWorker, careTeam.doctor
 * - worker: careTeam.doctor
 * - doctor: careTeam.healthWorker
 */
export async function enrichUserPayload(userDoc) {
  const base = userDoc.toJSON();
  if (userDoc.role === 'patient') {
    let hw = null;
    let doc = null;
    if (userDoc.assignedWorker) {
      const worker = await User.findById(userDoc.assignedWorker)
        .select(`${BRIEF_FIELDS} assignedDoctor`)
        .populate('assignedDoctor', BRIEF_FIELDS);
      if (worker) {
        hw = briefUser(worker);
        if (worker.assignedDoctor) doc = briefUser(worker.assignedDoctor);
      }
    }
    base.careTeam = { healthWorker: hw, doctor: doc, assignmentReason: userDoc.assignmentReason || '' };
  } else if (userDoc.role === 'worker') {
    let doc = null;
    if (userDoc.assignedDoctor) {
      const d = await User.findById(userDoc.assignedDoctor).select(BRIEF_FIELDS);
      if (d) doc = briefUser(d);
    }
    base.careTeam = { doctor: doc };
  } else if (userDoc.role === 'doctor') {
    const hw = await User.findOne({ role: 'worker', assignedDoctor: userDoc._id }).select(BRIEF_FIELDS);
    base.careTeam = { healthWorker: briefUser(hw) };
  }
  return base;
}
