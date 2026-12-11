import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { startMissedDoseJob } from './jobs/missedDoseJob.js';
import User from './models/User.js';

// Older accounts have no username: derive one from the name so they can log in with it.
async function ensureUsernames() {
  const users = await User.find({ $or: [{ username: { $exists: false } }, { username: null }, { username: '' }] });
  for (const u of users) {
    let base = (u.name || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
    if (base.length < 3) base += 'user';
    let name = base, i = 1;
    while (await User.exists({ username: name })) name = base + ++i;
    await User.updateOne({ _id: u._id }, { $set: { username: name } });
    console.log(`Username set: ${u.name} -> ${name}`);
  }
}

if (!process.env.JWT_SECRET) { console.error('JWT_SECRET is missing. Copy .env.example to .env'); process.exit(1); }
if (process.env.NODE_ENV === 'production' && (process.env.JWT_SECRET.length < 32 || /change-this|change-me/.test(process.env.JWT_SECRET))) { console.error('In production JWT_SECRET must be a long random value (32+ characters).'); process.exit(1); }
const port = process.env.PORT || 5000;

connectDB()
  .then(async () => {
    await ensureUsernames();
    startMissedDoseJob();
    app.listen(port, () => console.log(`API running on http://localhost:${port}`));
  })
  .catch((e) => { console.error('Could not connect to MongoDB:', e.message); process.exit(1); });
