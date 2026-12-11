import 'dotenv/config';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import app from './src/app.js';
import { connectDB } from './src/config/db.js';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runTests() {
  await connectDB();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(5055, resolve));
  console.log('Test server started on http://localhost:5055');

  const base = 'http://localhost:5055/api';
  let passed = 0;
  let failed = 0;

  async function check(name, fn) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}:`, err.message);
      failed++;
    }
  }

  // 1. User login to get JWT
  let token = '';
  await check('POST /api/auth/login', async () => {
    const loginRes = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'lakshmi', password: 'demo123' })
    });
    if (!loginRes.ok) {
      const err = await loginRes.json();
      throw new Error(`Login failed with HTTP ${loginRes.status}: ${err.error || ''}`);
    }
    const data = await loginRes.json();
    token = data.token;
    if (!token) throw new Error('No JWT token returned');
    console.log(`   Logged in as ${data.user.name} (${data.user.role})`);
  });

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };

  // 2. OCR Config
  await check('GET /api/ocr/config', async () => {
    const res = await fetch(`${base}/ocr/config`, { headers: authHeaders });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (typeof data.hasVisionAi !== 'boolean') throw new Error('Missing hasVisionAi');
    console.log(`   OCR configured. Vision AI: ${data.hasVisionAi}, Engine: ${data.handwritingEngine}`);
  });

  // 3. Symptoms list
  await check('GET /api/symptoms', async () => {
    const res = await fetch(`${base}/symptoms`, { headers: authHeaders });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.symptoms) || data.symptoms.length === 0) throw new Error('Empty symptoms list');
    console.log(`   Found ${data.symptoms.length} symptoms in library`);
  });

  // 4. Symptoms triage
  await check('POST /api/symptoms/triage', async () => {
    const res = await fetch(`${base}/symptoms/triage`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ symptomIds: ['chest_pain', 'fever_mild'] })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data.severity !== 'emergency') throw new Error(`Expected emergency severity, got ${data.severity}`);
    console.log(`   Severity: ${data.severity}, Matched: ${data.count} conditions`);
  });

  // 5. Facilities list
  await check('GET /api/facilities', async () => {
    const res = await fetch(`${base}/facilities`, { headers: authHeaders });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.facilities) || data.facilities.length === 0) throw new Error('Empty facilities list');
    console.log(`   Found ${data.facilities.length} healthcare facilities in districts: ${data.districts.join(', ')}`);
  });

  // 6. Emergency ambulance dispatch
  await check('POST /api/facilities/dispatch', async () => {
    const res = await fetch(`${base}/facilities/dispatch`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        lat: 17.385,
        lng: 78.486,
        condition: 'Severe chest tightness',
        landmark: 'Near Bus Stand, Medak'
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.message || !data.whatsappUrl) throw new Error('Missing dispatch alert fields');
    console.log(`   Dispatch alert generated for 108: ${data.message.slice(0, 40)}...`);
  });

  // 7. Clinical Recommendations
  await check('GET /api/recommendations', async () => {
    const recRes = await fetch(`${base}/recommendations`, {
      headers: authHeaders
    });
    if (!recRes.ok) throw new Error(`Recommendations failed with HTTP ${recRes.status}`);
    const recData = await recRes.json();
    if (!Array.isArray(recData.recommendations)) throw new Error('Missing recommendations array');
    console.log(`   Adherence: ${recData.adherence}%, Recs: ${recData.recommendations.length}`);
  });

  // 8. Handwriting OCR: honest behaviour only (no fake prescriptions)
  await check('POST /api/ocr/handwriting reads only what the AI really sees', async () => {
    const samplePath = path.join(__dirname, '..', 'samples', 'hand_pres.jpg');
    if (!fs.existsSync(samplePath)) throw new Error(`Sample file not found at ${samplePath}`);
    // the lakshmi demo account must allow AI first
    await fetch(`${base}/auth/consent`, { method: 'PUT', headers: authHeaders, body: JSON.stringify({ ai: true }) });
    const formData = new FormData();
    formData.append('image', new Blob([fs.readFileSync(samplePath)], { type: 'image/jpeg' }), 'hand_pres.jpg');
    const res = await fetch(`${base}/ocr/handwriting`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: formData });
    const body = await res.json().catch(() => ({}));
    if (res.status === 503) { console.log('   No AI key configured: server correctly refused to invent a result.'); return; }
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${body.message || ''}`);
    const everything = JSON.stringify(body);
    if (/Sachin|White Tusk/i.test(everything)) throw new Error('Result contains a hardcoded sample record');
    if (!body.text || !body.analysis) throw new Error('Missing text or analysis');
    console.log(`   AI read ${body.analysis.medicines.length} medicines (${body.unverified} not found on the page), provider: ${body.provider}`);
  });

  await check('POST /api/ocr/handwriting requires AI consent', async () => {
    // a fresh patient who has not allowed AI must be refused
    const probe = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: 'radha', password: 'demo123' }) });
    if (!probe.ok) return console.log('   (skipped: no second demo account)');
    const { token: t2, user } = await probe.json();
    if (user.consent?.ai) return console.log('   (skipped: this account already allowed AI)');
    const fd = new FormData(); fd.append('image', new Blob(['x'], { type: 'image/jpeg' }), 'a.jpg');
    const res = await fetch(`${base}/ocr/handwriting`, { method: 'POST', headers: { Authorization: `Bearer ${t2}` }, body: fd });
    if (res.status !== 403) throw new Error(`Expected 403 without consent, got ${res.status}`);
  });

  console.log(`\n========================================`);
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`========================================\n`);

  server.close();
  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
