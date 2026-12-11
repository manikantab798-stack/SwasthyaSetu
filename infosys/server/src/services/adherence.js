import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';

export const localDate = (d = new Date()) => d.toLocaleDateString('en-CA'); // YYYY-MM-DD in server TZ

/** Quick adherence score (0-100) from meds and doses array */
export function computeAdherence(meds = [], doses = []) {
  if (!meds || meds.length === 0) return 100;
  if (!doses || doses.length === 0) return 100;
  const taken = doses.filter((d) => d.status === 'taken').length;
  return Math.min(100, Math.round((taken / doses.length) * 100));
}
export async function adherenceFor(userIds) {
  const from = new Date(); from.setDate(from.getDate() - 6);
  const fromStr = localDate(from);
  const meds = await Medication.find({ user: { $in: userIds } });
  const logs = await DoseLog.aggregate([
    { $match: { user: { $in: userIds }, date: { $gte: fromStr }, status: 'taken' } },
    { $group: { _id: '$user', n: { $sum: 1 } } },
  ]);
  const taken = Object.fromEntries(logs.map((l) => [String(l._id), l.n]));
  const expected = {};
  const today = new Date();
  for (const m of meds) {
    const start = new Date(m.startedOn + 'T00:00:00');
    const daysActive = Math.min(7, Math.max(1, Math.floor((today - start) / 86400000) + 1));
    const cap = m.days ? Math.min(daysActive, m.days) : daysActive;
    expected[String(m.user)] = (expected[String(m.user)] || 0) + m.times.length * cap;
  }
  const out = {};
  for (const id of userIds) {
    const e = expected[String(id)];
    out[String(id)] = e ? Math.min(100, Math.round(((taken[String(id)] || 0) / e) * 100)) : null;
  }
  return out;
}
