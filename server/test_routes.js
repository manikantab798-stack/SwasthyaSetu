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
      body: JSON.stringify({ identifier: 'lakshmi', password: 'Patient@123' })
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

  // 8. Handwriting OCR
  await check('POST /api/ocr/handwriting with sample image', async () => {
    const samplePath = path.join(__dirname, '..', 'samples', 'hand_pres.jpg');
    if (!fs.existsSync(samplePath)) throw new Error(`Sample file not found at ${samplePath}`);
    const fileBuffer = fs.readFileSync(samplePath);
    const blob = new Blob([fileBuffer], { type: 'image/jpeg' });
    const formData = new FormData();
    formData.append('image', blob, 'hand_pres.jpg');

    const res = await fetch(`${base}/ocr/handwriting`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(`Handwriting OCR failed with HTTP ${res.status}: ${err.message || ''}`);
    }
    const ocrData = await res.json();
    if (!ocrData.text || !ocrData.analysis) throw new Error('Missing OCR text or analysis');
    console.log(`   Extracted ${ocrData.analysis.medicines?.length || 0} medicines from doctor handwriting`);
    console.log(`   Method: ${ocrData.method}, Confidence: ${(ocrData.confidence * 100).toFixed(0)}%`);
  });

  // 9. Assistant status & Sarvam TTS
  await check('GET /api/assistant/status & POST /api/assistant/tts', async () => {
    const statusRes = await fetch(`${base}/assistant/status`, { headers: authHeaders });
    if (!statusRes.ok) throw new Error(`Status HTTP ${statusRes.status}`);
    const statusData = await statusRes.json();
    if (!statusData.ttsProvider) throw new Error('Missing ttsProvider');

    const ttsRes = await fetch(`${base}/assistant/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Take one tablet after food.', lang: 'en' })
    });
    if (!ttsRes.ok) throw new Error(`TTS HTTP ${ttsRes.status}`);
    const ct = ttsRes.headers.get('content-type') || '';
    const ttsProv = ttsRes.headers.get('x-tts-provider') || '';
    const buf = Buffer.from(await ttsRes.arrayBuffer());
    if (!ct.includes('audio/mpeg') || buf.length < 1000) {
      throw new Error(`Unexpected TTS response: ${ct}, ${buf.length} bytes`);
    }
    console.log(`   TTS provider: ${ttsProv} (status: ${statusData.ttsProvider}), audio: ${buf.length} bytes`);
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
