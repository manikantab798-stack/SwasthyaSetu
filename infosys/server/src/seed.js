import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';
import Medication from './models/Medication.js';
import { localDate } from './services/adherence.js';

const PASSWORD = 'demo123';
const users = [
  { role: 'admin', name: 'Admin', username: 'admin', phone: '9000000003', language: 'en' },
  { role: 'doctor', name: 'Dr. Anjali Rao', username: 'dranjali', phone: '9000000004', language: 'en', facility: 'Sai Care Clinic', village: 'Shamirpet', district: 'Medchal' },
  { role: 'worker', name: 'Ramesh Kumar (ASHA supervisor)', username: 'ramesh', phone: '9000000002', language: 'en', facility: 'PHC Shamirpet', village: 'Shamirpet', district: 'Medchal' },
  { role: 'patient', name: 'Lakshmi Devi', username: 'lakshmi', phone: '9000000001', language: 'en', village: 'Shamirpet', district: 'Medchal', caregiverPhone: '9111111111', age: 62, condition: 'Hypertension, Diabetes', lastVisit: new Date('2026-11-02') },
  { role: 'patient', name: 'Sunita Kumari', username: 'sunita', phone: '9000000011', language: 'hi', village: 'Keesara', district: 'Medchal', age: 27, condition: 'Pregnancy, 6 months', lastVisit: new Date('2026-11-08') },
  { role: 'patient', name: 'Murugan S.', username: 'murugan', phone: '9000000012', language: 'ta', village: 'Ghatkesar', district: 'Medchal', age: 71, condition: 'Asthma', lastVisit: new Date('2026-10-21') },
  { role: 'patient', name: 'Baby of Radha', username: 'radha', phone: '9000000013', language: 'te', village: 'Shamirpet', district: 'Medchal', age: 1, condition: 'Fever, vaccination due', lastVisit: new Date('2026-11-10') },
];

await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/swasthya_setu');
for (const u of users) {
  if (await User.exists({ phone: u.phone })) { await User.updateOne({ phone: u.phone }, { $set: { username: u.username } }); continue; }
  await User.create({ ...u, password: PASSWORD });
}
const lakshmi = await User.findOne({ username: 'lakshmi', phone: '9000000001' });
if (!(await Medication.exists({ user: lakshmi._id }))) {
  const startedOn = localDate();
  await Medication.insertMany([
    { user: lakshmi._id, name: 'Amlodipine', dose: '5 mg', times: ['08:00'], days: 30, food: 'after', startedOn },
    { user: lakshmi._id, name: 'Metformin', dose: '500 mg', times: ['08:00', '20:00'], days: 30, food: 'after', startedOn },
  ]);
}
console.log('Seeded. Demo logins (password demo123): patient lakshmi, health worker ramesh, doctor dranjali, admin admin');
await mongoose.disconnect();
