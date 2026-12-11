import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';
import Medication from './models/Medication.js';
import { localDate } from './services/adherence.js';

const PASSWORDS = {
  patient: 'Patient@123',
  worker: 'Worker@123',
  doctor: 'Doctor@123',
  admin: 'Admin@123',
};

const admins = [
  { role: 'admin', name: 'Rajesh Sharma (Admin)', username: 'admin', phone: '9000000003', language: 'en', district: 'Medchal' },
];

const doctors = [
  { role: 'doctor', name: 'Dr. Anjali Rao', username: 'dranjali', phone: '9000000004', language: 'en', facility: 'Sai Care Clinic', village: 'Shamirpet', district: 'Medchal', specialty: 'General Medicine & Chronic Care (Fever, BP, Diabetes)', specialties: ['general', 'fever', 'chronic'] },
  { role: 'doctor', name: 'Dr. Karthik Menon', username: 'drkarthik', phone: '9000000032', language: 'en', facility: 'Keesara CHC', village: 'Keesara', district: 'Medchal', specialty: 'Maternal, Child Health & Anemia', specialties: ['maternal', 'pregnancy', 'anemia'] },
  { role: 'doctor', name: 'Dr. Sneha Kulkarni', username: 'drsneha', phone: '9000000033', language: 'hi', facility: 'Ghatkesar PHC', village: 'Ghatkesar', district: 'Medchal', specialty: 'Respiratory, Cough & Infection Care', specialties: ['respiratory', 'fever', 'cough'] },
  { role: 'doctor', name: 'Dr. Arjun Patel', username: 'drarjun', phone: '9000000034', language: 'te', facility: 'Medchal Civil Hospital', village: 'Medchal', district: 'Medchal', specialty: 'Cardiac & Emergency Trauma Care', specialties: ['chest', 'cardiac', 'emergency'] },
  { role: 'doctor', name: 'Dr. Divya Krishnan', username: 'drdivya', phone: '9000000035', language: 'ta', facility: 'Alwal Health Centre', village: 'Alwal', district: 'Medchal', specialty: 'Dental, Oral & Digestive Care', specialties: ['dental', 'digestive', 'gastro'] },
];

const workers = [
  { role: 'worker', name: 'Ramesh Kumar (ASHA)', username: 'ramesh', phone: '9000000002', language: 'en', facility: 'PHC Shamirpet', village: 'Shamirpet', district: 'Medchal', specialty: 'General & Chronic Care Follow-ups', specialties: ['general', 'fever', 'chronic'], doctorUsername: 'dranjali' },
  { role: 'worker', name: 'Kavitha Devi (ANM)', username: 'kavitha', phone: '9000000022', language: 'te', facility: 'PHC Keesara', village: 'Keesara', district: 'Medchal', specialty: 'Maternal & Postnatal Care', specialties: ['maternal', 'pregnancy', 'anemia'], doctorUsername: 'drkarthik' },
  { role: 'worker', name: 'Mahesh Yadav (ASHA)', username: 'mahesh', phone: '9000000023', language: 'hi', facility: 'PHC Ghatkesar', village: 'Ghatkesar', district: 'Medchal', specialty: 'Respiratory & TB Screening', specialties: ['respiratory', 'fever', 'cough'], doctorUsername: 'drsneha' },
  { role: 'worker', name: 'Rekha Kumari (ASHA)', username: 'rekha', phone: '9000000024', language: 'en', facility: 'PHC Medchal', village: 'Medchal', district: 'Medchal', specialty: 'Cardiac & Emergency Triage', specialties: ['chest', 'cardiac', 'emergency'], doctorUsername: 'drarjun' },
  { role: 'worker', name: 'Srinivas Rao (MPW)', username: 'srinivas', phone: '9000000025', language: 'ta', facility: 'PHC Alwal', village: 'Alwal', district: 'Medchal', specialty: 'Dental Hygiene & Digestive Care', specialties: ['dental', 'digestive', 'gastro'], doctorUsername: 'drdivya' },
];

const patients = [
  { role: 'patient', name: 'Lakshmi Devi', username: 'lakshmi', phone: '9000000001', language: 'en', village: 'Shamirpet', district: 'Medchal', caregiverPhone: '9111111111', age: 62, condition: 'Hypertension, Diabetes', symptoms: ['fever_mild'], assignmentReason: 'Matched to Dr. Anjali Rao (General Medicine & Chronic Care) via Ramesh Kumar (ASHA).', lastVisit: new Date('2026-11-02'), workerUsername: 'ramesh' },
  { role: 'patient', name: 'Sunita Kumari', username: 'sunita', phone: '9000000011', language: 'hi', village: 'Shamirpet', district: 'Medchal', caregiverPhone: '9111111112', age: 27, condition: 'Pregnancy, 6 months', symptoms: ['pregnancy_warning_signs'], assignmentReason: 'Assigned to Ramesh Kumar (ASHA) → Dr. Anjali Rao in Shamirpet.', lastVisit: new Date('2026-11-08'), workerUsername: 'ramesh' },
  { role: 'patient', name: 'Murugan S.', username: 'murugan', phone: '9000000012', language: 'ta', village: 'Shamirpet', district: 'Medchal', caregiverPhone: '9111111113', age: 71, condition: 'Asthma', symptoms: ['cough_cold'], assignmentReason: 'Assigned to Ramesh Kumar (ASHA) → Dr. Anjali Rao in Shamirpet.', lastVisit: new Date('2026-10-21'), workerUsername: 'ramesh' },
  { role: 'patient', name: 'Radha Bai', username: 'radha', phone: '9000000013', language: 'te', village: 'Keesara', district: 'Medchal', caregiverPhone: '9111111114', age: 34, condition: 'Anemia, Postnatal care', symptoms: ['pregnancy_warning_signs'], assignmentReason: 'Matched to Dr. Karthik Menon (Maternal, Child Health & Anemia) via Kavitha Devi (ANM).', lastVisit: new Date('2026-11-10'), workerUsername: 'kavitha' },
  { role: 'patient', name: 'Venkatesh G.', username: 'venkat', phone: '9000000014', language: 'te', village: 'Keesara', district: 'Medchal', caregiverPhone: '9111111115', age: 55, condition: 'Type 2 Diabetes', symptoms: ['fever_mild'], assignmentReason: 'Assigned to Kavitha Devi (ANM) → Dr. Karthik Menon in Keesara.', lastVisit: new Date('2026-11-12'), workerUsername: 'kavitha' },
];

async function upsertUser(data, extra = {}) {
  let user = await User.findOne({ $or: [{ phone: data.phone }, { username: data.username }] }).select('+password');
  const fields = {
    role: data.role,
    name: data.name,
    username: data.username,
    phone: data.phone,
    language: data.language || 'en',
    village: data.village || '',
    district: data.district || '',
    facility: data.facility || '',
    specialty: data.specialty || '',
    specialties: data.specialties || [],
    caregiverPhone: data.caregiverPhone || '',
    age: data.age,
    condition: data.condition || '',
    symptoms: data.symptoms || [],
    assignmentReason: data.assignmentReason || '',
    lastVisit: data.lastVisit,
    verified: true,
    active: true,
    consent: { terms: new Date(), ai: null },
    password: PASSWORDS[data.role],
    ...extra,
  };
  if (user) {
    Object.assign(user, fields);
    await user.save();
    return user;
  }
  return User.create(fields);
}

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/swasthya_setu');

// Enforce a single system admin account.
await User.deleteMany({ role: 'admin', username: { $ne: 'admin' } });
for (const a of admins) await upsertUser(a);

const doctorMap = {};
for (const d of doctors) {
  doctorMap[d.username] = await upsertUser(d);
}

const workerMap = {};
for (const w of workers) {
  const doc = doctorMap[w.doctorUsername];
  workerMap[w.username] = await upsertUser(w, { assignedDoctor: doc?._id || null });
}

for (const p of patients) {
  const hw = workerMap[p.workerUsername];
  await upsertUser(p, { assignedWorker: hw?._id || null });
}

const lakshmi = await User.findOne({ username: 'lakshmi' });
if (lakshmi && !(await Medication.exists({ user: lakshmi._id }))) {
  const startedOn = localDate();
  await Medication.insertMany([
    { user: lakshmi._id, name: 'Amlodipine', dose: '5 mg', times: ['08:00'], days: 30, food: 'after', startedOn },
    { user: lakshmi._id, name: 'Metformin', dose: '500 mg', times: ['08:00', '20:00'], days: 30, food: 'after', startedOn },
  ]);
}

console.log('Seeded 1 Admin, 5 Doctors, 5 Health Workers, 5 Patients with hierarchy:');
console.log('  p1,p2,p3 (lakshmi, sunita, murugan) => hw1 (ramesh) => d1 (dranjali)');
console.log('  p4,p5 (radha, venkat) => hw2 (kavitha) => d2 (drkarthik)');
console.log('  hw3..hw5 => d3..d5, and single Admin account: admin (9000000003).');
await mongoose.disconnect();
