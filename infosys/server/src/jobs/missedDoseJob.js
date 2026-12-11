import Medication from '../models/Medication.js';
import DoseLog from '../models/DoseLog.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { localDate } from '../services/adherence.js';

const GRACE_MIN = 30;

/** Runs every minute. If a dose is GRACE_MIN minutes overdue and not logged, record a missed-dose alert
 *  (and a caregiver message when a caregiver number exists). The unique `key` prevents duplicates. */
export async function checkMissedDoses() {
  const now = new Date();
  const today = localDate(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const meds = await Medication.find({ startedOn: { $lte: today } });
  for (const m of meds) {
    if (m.days) {
      const end = new Date(m.startedOn + 'T00:00:00'); end.setDate(end.getDate() + m.days - 1);
      if (localDate(end) < today) continue;
    }
    for (const time of m.times) {
      const [h, mi] = time.split(':').map(Number);
      if (nowMin < h * 60 + mi + GRACE_MIN) continue;
      if (await DoseLog.exists({ medication: m._id, date: today, time })) continue;
      const key = `${m.id}|${today}|${time}`;
      try {
        const user = await User.findById(m.user);
        if (!user) continue;
        await Notification.create({ user: user.id, type: 'missed-dose', key, message: `You missed ${m.name} ${m.dose} at ${time}.` });
        if (user.caregiverPhone) console.log(`[SMS placeholder] to ${user.caregiverPhone}: ${user.name} missed ${m.name} at ${time}.`);
      } catch (e) { if (e.code !== 11000) console.error('missed-dose job:', e.message); }
    }
  }
}

export function startMissedDoseJob() {
  setInterval(() => checkMissedDoses().catch((e) => console.error('missed-dose job:', e.message)), 60 * 1000);
}
